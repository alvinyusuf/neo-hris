import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../domain/auth_contracts.dart';

class AuthState {
  const AuthState({
    this.accessToken,
    this.principal,
    this.mustChangePassword = false,
    this.bootstrapping = true,
    this.restoreUnavailable = false,
    this.error,
  });

  final String? accessToken;
  final Map<String, dynamic>? principal;
  final bool mustChangePassword;
  final bool bootstrapping;
  final bool restoreUnavailable;
  final String? error;

  bool get isAuthenticated => accessToken != null && principal != null;

  AuthState copyWith({
    String? accessToken,
    Map<String, dynamic>? principal,
    bool? mustChangePassword,
    bool? bootstrapping,
    bool? restoreUnavailable,
    String? error,
  }) {
    return AuthState(
      accessToken: accessToken ?? this.accessToken,
      principal: principal ?? this.principal,
      mustChangePassword: mustChangePassword ?? this.mustChangePassword,
      bootstrapping: bootstrapping ?? this.bootstrapping,
      restoreUnavailable: restoreUnavailable ?? this.restoreUnavailable,
      error: error,
    );
  }
}

/// Breaks the provider cycle between the API client and the auth controller.
class AuthRuntime {
  String? accessToken;
  Object _sessionGeneration = Object();
  Object get sessionGeneration => _sessionGeneration;

  void invalidateSession() {
    _sessionGeneration = Object();
    accessToken = null;
  }

  Future<String?> Function()? refresh;
  Future<void> Function()? unauthorized;
}

/// Shared by controllers using the same token store. The weak key keeps this
/// queue scoped to the storage instance, independent of controller lifetime.
class _SessionMutations {
  static final _stores = Expando<_SessionMutations>();

  static _SessionMutations forStore(TokenStore store) =>
      _stores[store] ??= _SessionMutations();

  Object? owner;
  AuthRuntime? runtime;
  Future<void> _tail = Future<void>.value();

  Future<T> enqueue<T>(Future<T> Function() action) {
    final next = _tail.then((_) => action());
    _tail = next.then<void>((_) {}, onError: (Object _, StackTrace __) {});
    return next;
  }
}

/// Owns the in-memory access token and the secure refresh token.
///
/// Session mutations are serialized and guarded by an epoch. A refresh that
/// completes after logout/unauthorized/newer login can neither restore the old
/// session nor overwrite a newer one.
class AuthController extends StateNotifier<AuthState> {
  AuthController(this._api, this._store, this._runtime)
      : _mutations = _SessionMutations.forStore(_store),
        super(const AuthState()) {
    _mutations.runtime?.invalidateSession();
    _mutations.owner = _owner;
    _mutations.runtime = _runtime;
  }

  final AuthGateway _api;
  final TokenStore _store;
  final AuthRuntime _runtime;
  final _SessionMutations _mutations;
  final Object _owner = Object();

  int _epoch = 0;
  bool _refreshEnabled = true;

  bool _owns(int epoch) =>
      mounted && identical(_mutations.owner, _owner) && epoch == _epoch;

  @override
  void dispose() {
    if (_owns(_epoch)) {
      _mutations.owner = null;
      _mutations.runtime = null;
      _runtime.invalidateSession();
    }
    super.dispose();
  }

  Future<bool> _persistRefreshToken(String token, int epoch) =>
    _mutations.enqueue(() async {
      if (!_owns(epoch)) {
        return false;
      }
      try {
        await _store.saveRefreshToken(token);
      } catch (_) {
        // A platform write can fail after applying its mutation. Roll it back
        // before a replacement controller reads or writes this storage.
        await _store.clear();
        rethrow;
      }
      if (_owns(epoch)) {
        return true;
      }
      // The write started before supersession. Remove it while still holding
      // the queue, before a replacement controller can publish its own token.
      await _store.clear();
      return false;
    });

  Future<String?> _readRefreshToken(int epoch) => _mutations.enqueue(
      () async => _owns(epoch) ? await _store.readRefreshToken() : null);

  Future<void> _clearSession(int epoch, {String? error}) async {
    if (!_owns(epoch)) return;
    _refreshEnabled = false;
    _runtime.invalidateSession();
    // Enqueue before notifying listeners, which can initiate a new login.
    final clear = _mutations.enqueue(_store.clear);
    state = AuthState(bootstrapping: false, error: error);
    try {
      await clear;
    } catch (_) {
      if (_owns(epoch)) {
        state = const AuthState(
          bootstrapping: false,
          error: 'Gagal menghapus sesi dari penyimpanan aman.',
        );
      }
    }
  }

  Future<void> bootstrap() async {
    final epoch = _epoch;
    try {
      final refreshToken = await _readRefreshToken(epoch);
      if (!_owns(epoch)) return;
      if (refreshToken == null) {
        state = const AuthState(bootstrapping: false);
        return;
      }
      final session = await _api.refresh(refreshToken);
      if (!_owns(epoch)) {
        return;
      }
      if (!await _persistRefreshToken(session.refreshToken, epoch)) {
        return;
      }
      if (!_owns(epoch)) {
        return;
      }
      _runtime.accessToken = session.accessToken;
      state = AuthState(accessToken: session.accessToken, bootstrapping: false);
      final me = await _api.me(accessToken: session.accessToken);
      if (!_owns(epoch)) {
        return;
      }
      state = AuthState(
        accessToken: session.accessToken,
        principal: me,
        mustChangePassword: me['must_change_password'] == true,
        bootstrapping: false,
      );
    } catch (error) {
      if (_owns(epoch)) {
        if (_isRefreshUnavailable(error)) {
          state = state.copyWith(
            bootstrapping: false,
            restoreUnavailable: true,
          );
          return;
        }
        await handleUnauthorized();
      }
    }
  }

  Future<bool> login({
    required String companyCode,
    required String email,
    required String password,
  }) async {
    if (!_owns(_epoch)) return false;
    _epoch += 1;
    final epoch = _epoch;
    _refreshEnabled = false;
    _runtime.invalidateSession();
    state = const AuthState(bootstrapping: false);
    try {
      final session = await _api.login(
        companyCode: companyCode,
        email: email,
        password: password,
      );
      if (!_owns(epoch)) {
        return false;
      }
      if (!await _persistRefreshToken(session.refreshToken, epoch)) {
        return false;
      }
      if (!_owns(epoch)) {
        return false;
      }
      _runtime.accessToken = session.accessToken;
      state = AuthState(
        accessToken: session.accessToken,
        mustChangePassword: session.mustChangePassword,
        bootstrapping: false,
      );
      if (session.mustChangePassword) {
        // The restricted session can change the password before loading /auth/me.
        _refreshEnabled = true;
        return true;
      }
      final me = await _api.me(accessToken: session.accessToken);
      if (!_owns(epoch)) {
        return false;
      }
      _refreshEnabled = true;
      state = AuthState(
        accessToken: session.accessToken,
        principal: me,
        mustChangePassword: me['must_change_password'] == true,
        bootstrapping: false,
      );
      return true;
    } catch (error) {
      await _clearSession(epoch, error: _messageFor(error));
      return false;
    }
  }

  Future<String?> refreshAccessToken() async {
    final epoch = _epoch;
    try {
      if (!_refreshEnabled) return null;
      final refreshToken = await _readRefreshToken(epoch);
      if (!_owns(epoch) || refreshToken == null) return null;
      final session = await _api.refresh(refreshToken);
      if (!_owns(epoch)) {
        return null;
      }
      if (!await _persistRefreshToken(session.refreshToken, epoch)) {
        return null;
      }
      if (!_owns(epoch)) {
        return null;
      }
      _runtime.accessToken = session.accessToken;
      state = state.copyWith(accessToken: session.accessToken);
      return session.accessToken;
    } catch (error) {
      if (_isRefreshUnavailable(error)) rethrow;
      if (_owns(epoch)) {
        await handleUnauthorized();
      }
      return null;
    }
  }

  Future<void> handleUnauthorized() async {
    if (!_owns(_epoch)) return;
    _epoch += 1;
    await _clearSession(_epoch);
  }

  static bool _isRefreshUnavailable(Object error) =>
      error is DioException && ApiException.fromDio(error).isRefreshUnavailable;

  Future<void> logout() async {
    if (!_owns(_epoch)) return;
    final token = _runtime.accessToken;
    _epoch += 1;
    // Snapshot this session's storage before clear is queued. If remote logout
    // reports an expired token, revocation may use only this session's refresh
    // token, without publishing it or touching a replacement session.
    final refreshToken = token == null
        ? Future<String?>.value()
        : _mutations.enqueue(_store.readRefreshToken).catchError(
              (Object _) => null,
            );
    final clear = _clearSession(_epoch);
    try {
      await _api.logout(accessToken: token);
    } on DioException catch (error) {
      if (error.response?.statusCode == 401 &&
          ApiException.fromDio(error).code == 'AUTH_TOKEN_EXPIRED') {
        try {
          final captured = await refreshToken;
          if (captured != null) {
            final rotated = await _api.refresh(captured);
            await _api.logout(accessToken: rotated.accessToken);
          }
        } catch (_) {
          // Local sign-out still applies if the remote session cannot be revoked.
        }
      }
    } catch (_) {
      // Local state is cleared even when the network call fails.
    }
    await clear;
  }

  Future<bool> changePassword({
    required String currentPassword,
    required String newPassword,
  }) async {
    final epoch = _epoch;
    final token = _runtime.accessToken;
    if (!_owns(epoch) || token == null) return false;
    try {
      await _api.changePassword(
        accessToken: token,
        currentPassword: currentPassword,
        newPassword: newPassword,
      );
      if (!_owns(epoch)) return false;
      final me = await _api.me(accessToken: _runtime.accessToken ?? token);
      if (!_owns(epoch)) {
        return false;
      }
      state = state.copyWith(
        principal: me,
        mustChangePassword: me['must_change_password'] == true,
      );
      return true;
    } catch (error) {
      if (_owns(epoch)) {
        state = state.copyWith(error: _messageFor(error));
      }
      return false;
    }
  }

  String _messageFor(Object error) {
    if (error is DioException) {
      return ApiException.fromDio(error).message;
    }
    return error.toString();
  }
}
