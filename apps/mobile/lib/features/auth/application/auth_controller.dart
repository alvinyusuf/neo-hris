import 'package:flutter_riverpod/flutter_riverpod.dart';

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
/// Access tokens are never persisted; refresh tokens never leave secure storage
/// except when sent to the API.
class AuthController extends StateNotifier<AuthState> {
  AuthController(this._api, this._store, this._runtime) : super(const AuthState());

  final AuthGateway _api;
  final TokenStore _store;
  final AuthRuntime _runtime;

  /// Incremented on logout/unauthorized; a refresh that started earlier must
  /// not restore a terminated session when it completes.
  int _epoch = 0;

  Future<void> bootstrap() async {
    final refreshToken = await _store.readRefreshToken();
    if (refreshToken == null) {
      state = const AuthState(bootstrapping: false);
      return;
    }
    try {
      final session = await _api.refresh(refreshToken);
      await _store.saveRefreshToken(session.refreshToken);
      _runtime.accessToken = session.accessToken;
      state = AuthState(accessToken: session.accessToken, bootstrapping: false);
      final me = await _api.me();
      state = AuthState(
        accessToken: session.accessToken,
        principal: me,
        mustChangePassword: me['must_change_password'] == true,
        bootstrapping: false,
      );
    } catch (_) {
      await _store.clear();
      state = const AuthState(bootstrapping: false);
    }
  }

  Future<bool> login({
    required String companyCode,
    required String email,
    required String password,
  }) async {
    try {
      final session = await _api.login(
        companyCode: companyCode,
        email: email,
        password: password,
      );
      await _store.saveRefreshToken(session.refreshToken);
      _runtime.accessToken = session.accessToken;
      state = AuthState(
        accessToken: session.accessToken,
        mustChangePassword: session.mustChangePassword,
        bootstrapping: false,
      );
      final me = await _api.me();
      state = AuthState(
        accessToken: session.accessToken,
        principal: me,
        mustChangePassword: me['must_change_password'] == true,
        bootstrapping: false,
      );
      return true;
    } catch (error) {
      state = AuthState(bootstrapping: false, error: error.toString());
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
        return null; // Logout/unauthorized happened while the refresh was in flight.
      }
      await _store.saveRefreshToken(session.refreshToken);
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
    await _store.clear();
    state = const AuthState(bootstrapping: false);
  }

  Future<void> logout() async {
    _epoch += 1;
    try {
      await _api.logout();
    } catch (_) {
      // Local state is cleared even when the network call fails.
    } finally {
      _runtime.accessToken = null;
      await _store.clear();
      state = const AuthState(bootstrapping: false);
    }
  }

  Future<bool> changePassword({
    required String currentPassword,
    required String newPassword,
  }) async {
    try {
      await _api.changePassword(
        currentPassword: currentPassword,
        newPassword: newPassword,
      );
      final me = await _api.me();
      state = state.copyWith(
        principal: me,
        mustChangePassword: me['must_change_password'] == true,
      );
      return true;
    } catch (error) {
      state = state.copyWith(error: error.toString());
      return false;
    }
  }
}
