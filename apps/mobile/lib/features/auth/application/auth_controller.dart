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
    this.error,
  });

  final String? accessToken;
  final Map<String, dynamic>? principal;
  final bool mustChangePassword;
  final bool bootstrapping;
  final String? error;

  bool get isAuthenticated => accessToken != null && principal != null;

  AuthState copyWith({
    String? accessToken,
    Map<String, dynamic>? principal,
    bool? mustChangePassword,
    bool? bootstrapping,
    String? error,
  }) {
    return AuthState(
      accessToken: accessToken ?? this.accessToken,
      principal: principal ?? this.principal,
      mustChangePassword: mustChangePassword ?? this.mustChangePassword,
      bootstrapping: bootstrapping ?? this.bootstrapping,
      error: error,
    );
  }
}

/// Breaks the provider cycle between the API client and the auth controller.
class AuthRuntime {
  String? accessToken;
  Future<String?> Function()? refresh;
  Future<void> Function()? unauthorized;
}

/// Owns the in-memory access token and the secure refresh token.
///
/// Session mutations are serialized and guarded by an epoch. A refresh that
/// completes after logout/unauthorized/newer login can neither restore the old
/// session nor overwrite a newer one.
class AuthController extends StateNotifier<AuthState> {
  AuthController(this._api, this._store, this._runtime) : super(const AuthState());

  final AuthGateway _api;
  final TokenStore _store;
  final AuthRuntime _runtime;

  int _epoch = 0;
  Future<void> _mutationQueue = Future<void>.value();

  @override
  void dispose() {
    _epoch += 1;
    super.dispose();
  }

  /// Serializes secure-storage mutations so a stale write cannot land after a
  /// newer clear/login.
  Future<void> _enqueue(Future<void> Function() action) {
    final next = _mutationQueue.then((_) => action());
    _mutationQueue = next.catchError((_) {});
    return next;
  }

  Future<bool> _persistRefreshToken(String token, int epoch) async {
    var applied = false;
    await _enqueue(() async {
      if (epoch != _epoch) {
        return;
      }
      await _store.saveRefreshToken(token);
      applied = epoch == _epoch;
    });
    return applied;
  }

  Future<void> _clearStoredSession() => _enqueue(_store.clear);

  Future<void> bootstrap() async {
    final epoch = _epoch;
    final refreshToken = await _store.readRefreshToken();
    if (refreshToken == null) {
      if (epoch == _epoch && mounted) {
        state = const AuthState(bootstrapping: false);
      }
      return;
    }
    try {
      final session = await _api.refresh(refreshToken);
      if (epoch != _epoch) {
        return;
      }
      if (!await _persistRefreshToken(session.refreshToken, epoch)) {
        return;
      }
      if (!mounted || epoch != _epoch) {
        return;
      }
      _runtime.accessToken = session.accessToken;
      state = AuthState(accessToken: session.accessToken, bootstrapping: false);
      final me = await _api.me();
      if (!mounted || epoch != _epoch) {
        return;
      }
      state = AuthState(
        accessToken: session.accessToken,
        principal: me,
        mustChangePassword: me['must_change_password'] == true,
        bootstrapping: false,
      );
    } catch (_) {
      if (epoch == _epoch) {
        await handleUnauthorized();
      }
    }
  }

  Future<bool> login({
    required String companyCode,
    required String email,
    required String password,
  }) async {
    _epoch += 1;
    final epoch = _epoch;
    try {
      final session = await _api.login(
        companyCode: companyCode,
        email: email,
        password: password,
      );
      if (epoch != _epoch) {
        return false;
      }
      if (!await _persistRefreshToken(session.refreshToken, epoch)) {
        return false;
      }
      if (!mounted || epoch != _epoch) {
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
        return true;
      }
      final me = await _api.me();
      if (!mounted || epoch != _epoch) {
        return false;
      }
      state = AuthState(
        accessToken: session.accessToken,
        principal: me,
        mustChangePassword: me['must_change_password'] == true,
        bootstrapping: false,
      );
      return true;
    } catch (error) {
      if (mounted && epoch == _epoch) {
        state = AuthState(bootstrapping: false, error: _messageFor(error));
      }
      return false;
    }
  }

  Future<String?> refreshAccessToken() async {
    final epoch = _epoch;
    final refreshToken = await _store.readRefreshToken();
    if (refreshToken == null) {
      return null;
    }
    try {
      final session = await _api.refresh(refreshToken);
      if (epoch != _epoch) {
        return null;
      }
      if (!await _persistRefreshToken(session.refreshToken, epoch)) {
        return null;
      }
      if (!mounted || epoch != _epoch) {
        return null;
      }
      _runtime.accessToken = session.accessToken;
      state = state.copyWith(accessToken: session.accessToken);
      return session.accessToken;
    } catch (_) {
      if (epoch == _epoch) {
        await handleUnauthorized();
      }
      return null;
    }
  }

  Future<void> handleUnauthorized() async {
    _epoch += 1;
    _runtime.accessToken = null;
    if (mounted) {
      state = const AuthState(bootstrapping: false);
    }
    await _clearStoredSession();
  }

  Future<void> logout() async {
    _epoch += 1;
    try {
      await _api.logout();
    } catch (_) {
      // Local state is cleared even when the network call fails.
    } finally {
      _runtime.accessToken = null;
      if (mounted) {
        state = const AuthState(bootstrapping: false);
      }
      await _clearStoredSession();
    }
  }

  Future<bool> changePassword({
    required String currentPassword,
    required String newPassword,
  }) async {
    final epoch = _epoch;
    try {
      await _api.changePassword(
        currentPassword: currentPassword,
        newPassword: newPassword,
      );
      final me = await _api.me();
      if (!mounted || epoch != _epoch) {
        return false;
      }
      state = state.copyWith(
        principal: me,
        mustChangePassword: me['must_change_password'] == true,
      );
      return true;
    } catch (error) {
      if (mounted) {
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
