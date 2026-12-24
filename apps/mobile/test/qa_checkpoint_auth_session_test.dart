import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:neo_hris_mobile/core/providers.dart';
import 'package:neo_hris_mobile/core/storage/secure_token_store.dart';
import 'package:neo_hris_mobile/features/auth/application/auth_controller.dart';
import 'package:neo_hris_mobile/features/auth/domain/auth_contracts.dart';

class _Store implements TokenStore {
  String? token;
  final oldWriteStarted = Completer<void>();
  final allowOldWrite = Completer<void>();
  bool delayOldWrite = false;
  bool failWriteAfterPersisting = false;

  @override
  Future<void> clear() async => token = null;

  @override
  Future<String?> readRefreshToken() async => token;

  @override
  Future<void> saveRefreshToken(String token) async {
    if (delayOldWrite && token == 'mock-refresh-old') {
      oldWriteStarted.complete();
      await allowOldWrite.future;
    }
    this.token = token;
    if (failWriteAfterPersisting) throw StateError('Mock storage failure');
  }
}

class _Gateway implements AuthGateway {
  final logoutGate = Completer<void>();
  final logoutTokens = <String?>[];
  final refreshTokens = <String>[];
  final profileStarted = Completer<void>();
  Completer<Map<String, dynamic>>? profileGate;
  bool rejectCredentials = false;
  bool profileUnavailable = false;

  @override
  Future<AuthSession> login({
    required String companyCode,
    required String email,
    required String password,
  }) async {
    if (rejectCredentials) throw StateError('Mock credential rejection');
    final name = email.split('@').first;
    return AuthSession(
      accessToken: 'mock-access-$name',
      refreshToken: 'mock-refresh-$name',
      mustChangePassword: false,
    );
  }

  @override
  Future<Map<String, dynamic>> me({required String accessToken}) async {
    if (profileUnavailable) throw StateError('Mock profile unavailable');
    final gate = profileGate;
    if (gate != null) {
      profileGate = null;
      profileStarted.complete();
      return gate.future;
    }
    return {'user_id': 'mock-user', 'must_change_password': false};
  }

  @override
  Future<AuthSession> refresh(String refreshToken) async {
    refreshTokens.add(refreshToken);
    return const AuthSession(
      accessToken: 'mock-access-rotated',
      refreshToken: 'mock-refresh-rotated',
      mustChangePassword: false,
    );
  }

  @override
  Future<void> logout({required String? accessToken}) async {
    logoutTokens.add(accessToken);
    if (logoutTokens.length == 1) await logoutGate.future;
  }

  @override
  Future<void> changePassword({
    required String accessToken,
    required String currentPassword,
    required String newPassword,
  }) =>
      throw UnimplementedError();
}

Future<bool> _login(AuthController controller, String name) => controller.login(
      companyCode: 'demo',
      email: '$name@example.test',
      password: 'mock-input',
    );

void main() {
  test('secure store facades share ownership for the same injected backend', () {
    const backend = FlutterSecureStorage();
    expect(SecureTokenStore(storage: backend),
        same(SecureTokenStore(storage: backend)));
    expect(SecureTokenStore(), same(SecureTokenStore()));
  });

  test('F-11 delayed logout preserves a newer successful login', () async {
    final gateway = _Gateway();
    final store = _Store();
    final runtime = AuthRuntime();
    final controller = AuthController(gateway, store, runtime);
    addTearDown(controller.dispose);

    expect(await _login(controller, 'old'), isTrue);
    final logout = controller.logout();
    expect(await _login(controller, 'new'), isTrue);
    gateway.logoutGate.complete();
    await logout;

    expect(
      [controller.state.isAuthenticated, runtime.accessToken, store.token],
      [true, 'mock-access-new', 'mock-refresh-new'],
    );
  });

  test('expired logout revokes its original family after a newer login', () async {
    final gateway = _Gateway();
    final store = _Store();
    final runtime = AuthRuntime();
    final controller = AuthController(gateway, store, runtime);
    addTearDown(controller.dispose);

    expect(await _login(controller, 'old'), isTrue);
    final logout = controller.logout();
    expect(await _login(controller, 'new'), isTrue);
    final request = RequestOptions(path: '/auth/logout');
    gateway.logoutGate.completeError(DioException(
      requestOptions: request,
      response: Response(
        requestOptions: request,
        statusCode: 401,
        data: {'code': 'AUTH_TOKEN_EXPIRED'},
      ),
    ));
    await logout;

    expect(gateway.refreshTokens, ['mock-refresh-old']);
    expect(gateway.logoutTokens, ['mock-access-old', 'mock-access-rotated']);
    expect([runtime.accessToken, store.token],
        ['mock-access-new', 'mock-refresh-new']);
  });

  test('F-12 a disposed provider cannot overwrite recreated storage', () async {
    final store = _Store()..delayOldWrite = true;
    final gateway = _Gateway();
    final container = ProviderContainer(overrides: [
      secureTokenStoreProvider.overrideWithValue(store),
      authApiProvider.overrideWithValue(gateway),
    ]);
    addTearDown(container.dispose);
    final oldController = container.read(authControllerProvider.notifier);
    final staleLogin = _login(oldController, 'old');
    await store.oldWriteStarted.future;

    container.invalidate(authControllerProvider);
    final replacement = container.read(authControllerProvider.notifier);
    expect(identical(oldController, replacement), isFalse);
    final newerLogin = _login(replacement, 'new');
    await Future<void>.delayed(Duration.zero);
    expect(store.token, isNull, reason: 'The new write must wait for the old one.');
    store.allowOldWrite.complete();
    expect(await staleLogin, isFalse);
    expect(await newerLogin, isTrue);

    expect(
      [replacement.state.isAuthenticated, store.token],
      [true, 'mock-refresh-new'],
    );
  });

  test('F-13 failed profile fetch clears the partially installed session', () async {
    final gateway = _Gateway()..profileUnavailable = true;
    final store = _Store();
    final runtime = AuthRuntime();
    final controller = AuthController(gateway, store, runtime);
    addTearDown(controller.dispose);

    expect(await _login(controller, 'new'), isFalse);
    expect(
      [controller.state.isAuthenticated, runtime.accessToken, store.token],
      [false, null, null],
    );
  });

  test('replacing a mounted controller clears its separate runtime', () async {
    final store = _Store();
    final oldRuntime = AuthRuntime();
    final old = AuthController(_Gateway(), store, oldRuntime);
    addTearDown(old.dispose);
    expect(await _login(old, 'old'), isTrue);

    final newRuntime = AuthRuntime();
    final replacement = AuthController(_Gateway(), store, newRuntime);
    addTearDown(replacement.dispose);
    expect(oldRuntime.accessToken, isNull);
    expect(await _login(replacement, 'new'), isTrue);
    await old.handleUnauthorized();

    expect([newRuntime.accessToken, store.token],
        ['mock-access-new', 'mock-refresh-new']);
  });

  test('credential rejection before persistence clears the local session', () async {
    final gateway = _Gateway()..rejectCredentials = true;
    final store = _Store()..token = 'mock-refresh-old';
    final runtime = AuthRuntime()..accessToken = 'mock-access-old';
    final controller = AuthController(gateway, store, runtime);
    addTearDown(controller.dispose);

    expect(await _login(controller, 'new'), isFalse);
    expect([controller.state.accessToken, runtime.accessToken, store.token],
        [null, null, null]);
  });

  test('a storage failure after writing the token rolls back the write', () async {
    final store = _Store()..failWriteAfterPersisting = true;
    final runtime = AuthRuntime();
    final controller = AuthController(_Gateway(), store, runtime);
    addTearDown(controller.dispose);

    expect(await _login(controller, 'new'), isFalse);
    expect([controller.state.accessToken, runtime.accessToken, store.token],
        [null, null, null]);
  });

  test('a delayed profile failure cannot roll back a newer login', () async {
    final profileGate = Completer<Map<String, dynamic>>();
    final gateway = _Gateway()..profileGate = profileGate;
    final store = _Store();
    final runtime = AuthRuntime();
    final controller = AuthController(gateway, store, runtime);
    addTearDown(controller.dispose);

    final stale = _login(controller, 'old');
    await gateway.profileStarted.future;
    expect(await _login(controller, 'new'), isTrue);
    profileGate.completeError(StateError('Mock old profile unavailable'));

    expect(await stale, isFalse);
    expect(
      [controller.state.isAuthenticated, runtime.accessToken, store.token],
      [true, 'mock-access-new', 'mock-refresh-new'],
    );
  });
}
