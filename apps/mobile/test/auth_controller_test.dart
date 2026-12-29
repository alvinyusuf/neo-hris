import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:neo_hris_mobile/core/providers.dart';
import 'package:neo_hris_mobile/features/auth/application/auth_controller.dart';
import 'package:neo_hris_mobile/features/auth/domain/auth_contracts.dart';

class _MemoryTokenStore implements TokenStore {
  String? token;
  Completer<void>? saveGate;
  Completer<void>? saveStarted;

  @override
  Future<void> clear() async {
    token = null;
  }

  @override
  Future<String?> readRefreshToken() async => token;

  @override
  Future<void> saveRefreshToken(String value) async {
    saveStarted?.complete();
    if (saveGate != null) {
      await saveGate!.future;
    }
    token = value;
  }
}

class _FakeGateway implements AuthGateway {
  Completer<AuthSession>? refreshCompleter;
  Completer<void>? refreshCalled;
  int refreshCalls = 0;
  int meCalls = 0;
  bool requiresPasswordChange = false;

  @override
  Future<AuthSession> login({
    required String companyCode,
    required String email,
    required String password,
  }) async {
    return AuthSession(
      accessToken: 'access-1',
      refreshToken: 'refresh-1',
      mustChangePassword: requiresPasswordChange,
    );
  }

  @override
  Future<AuthSession> refresh(String refreshToken) {
    refreshCalls += 1;
    refreshCalled?.complete();
    return (refreshCompleter ??= Completer<AuthSession>()).future;
  }

  @override
  Future<Map<String, dynamic>> me({required String accessToken}) async {
    meCalls += 1;
    if (requiresPasswordChange) {
      throw StateError('A password change is required.');
    }
    return <String, dynamic>{'user_id': 'u1', 'must_change_password': false};
  }

  @override
  Future<void> logout({required String? accessToken}) async {}

  @override
  Future<void> changePassword({
    required String accessToken,
    required String currentPassword,
    required String newPassword,
  }) async {
    requiresPasswordChange = false;
  }
}

DioException _unavailableRefresh() {
  final request = RequestOptions(path: '/auth/refresh');
  return DioException.badResponse(
    statusCode: 503,
    requestOptions: request,
    response: Response<Map<String, dynamic>>(
      requestOptions: request,
      statusCode: 503,
      data: {'code': 'AUTH_REFRESH_UNAVAILABLE'},
    ),
  );
}

void main() {
  test('bootstrap keeps secure storage and allows manual restore after 503',
      () async {
    final gateway = _FakeGateway()..refreshCalled = Completer<void>();
    final store = _MemoryTokenStore()..token = 'existing-refresh';
    final runtime = AuthRuntime();
    final controller = AuthController(gateway, store, runtime);

    final bootstrap = controller.bootstrap();
    await gateway.refreshCalled!.future;
    gateway.refreshCompleter!.completeError(_unavailableRefresh());
    await bootstrap;

    expect(gateway.refreshCalls, 1);
    expect(controller.state.restoreUnavailable, isTrue);
    expect(controller.state.bootstrapping, isFalse);
    expect(runtime.accessToken, isNull);
    expect(store.token, 'existing-refresh');

    gateway.refreshCalled = Completer<void>();
    gateway.refreshCompleter = Completer<AuthSession>();
    final retry = controller.bootstrap();
    await gateway.refreshCalled!.future;
    gateway.refreshCompleter!.complete(
      const AuthSession(
        accessToken: 'fresh-access',
        refreshToken: 'fresh-refresh',
        mustChangePassword: false,
      ),
    );
    await retry;

    expect(gateway.refreshCalls, 2);
    expect(controller.state.restoreUnavailable, isFalse);
    expect(controller.state.isAuthenticated, isTrue);
    expect(store.token, 'fresh-refresh');
  });

  test('active refresh preserves session and secure storage on 503', () async {
    final gateway = _FakeGateway()..refreshCalled = Completer<void>();
    final store = _MemoryTokenStore();
    final runtime = AuthRuntime();
    final controller = AuthController(gateway, store, runtime);
    await controller.login(companyCode: 'demo', email: 'a@b.c', password: 'x');
    final generation = runtime.sessionGeneration;

    final refresh = controller.refreshAccessToken();
    final failed = expectLater(refresh, throwsA(isA<DioException>()));
    await gateway.refreshCalled!.future;
    gateway.refreshCompleter!.completeError(_unavailableRefresh());
    await failed;

    expect(gateway.refreshCalls, 1);
    expect(identical(runtime.sessionGeneration, generation), isTrue);
    expect(controller.state.isAuthenticated, isTrue);
    expect(runtime.accessToken, 'access-1');
    expect(store.token, 'refresh-1');
  });

  test('first login defers profile loading until password change', () async {
    final gateway = _FakeGateway()..requiresPasswordChange = true;
    final runtime = AuthRuntime();
    final controller = AuthController(gateway, _MemoryTokenStore(), runtime);

    expect(await controller.login(companyCode: 'demo', email: 'a@b.c', password: 'x'), isTrue);
    expect(controller.state.mustChangePassword, isTrue);
    expect(controller.state.isAuthenticated, isFalse);
    expect(runtime.accessToken, 'access-1');
    expect(gateway.meCalls, 0);

    expect(await controller.changePassword(currentPassword: 'x', newPassword: 'y'), isTrue);
    expect(controller.state.mustChangePassword, isFalse);
    expect(controller.state.isAuthenticated, isTrue);
    expect(gateway.meCalls, 1);
  });

  test('login synchronizes runtime token and secure storage', () async {
    final store = _MemoryTokenStore();
    final runtime = AuthRuntime();
    final controller = AuthController(_FakeGateway(), store, runtime);

    expect(await controller.login(companyCode: 'demo', email: 'a@b.c', password: 'x'), isTrue);
    expect(runtime.accessToken, 'access-1');
    expect(store.token, 'refresh-1');
    expect(controller.state.isAuthenticated, isTrue);
  });

  test('logout clears runtime token and secure storage', () async {
    final store = _MemoryTokenStore()..token = 'refresh-1';
    final runtime = AuthRuntime()..accessToken = 'access-1';
    final controller = AuthController(_FakeGateway(), store, runtime);

    await controller.logout();
    expect(runtime.accessToken, isNull);
    expect(store.token, isNull);
    expect(controller.state.isAuthenticated, isFalse);
  });

  test('a refresh completing after logout does not restore the session', () async {
    final store = _MemoryTokenStore()..token = 'refresh-0';
    final runtime = AuthRuntime();
    final gateway = _FakeGateway()..refreshCalled = Completer<void>();
    final controller = AuthController(gateway, store, runtime);

    final refreshing = controller.refreshAccessToken();
    await gateway.refreshCalled!.future;
    await controller.logout();

    gateway.refreshCompleter!.complete(
      const AuthSession(
        accessToken: 'stale-access',
        refreshToken: 'stale-refresh',
        mustChangePassword: false,
      ),
    );

    expect(await refreshing, isNull);
    expect(runtime.accessToken, isNull);
    expect(store.token, isNull);
    expect(controller.state.accessToken, isNull);
  });

  test('logout during a secure-storage write does not restore the session', () async {
    final store = _MemoryTokenStore()
      ..token = 'refresh-0'
      ..saveGate = Completer<void>()
      ..saveStarted = Completer<void>();
    final gateway = _FakeGateway()
      ..refreshCompleter = (Completer<AuthSession>()
        ..complete(const AuthSession(
          accessToken: 'refreshed',
          refreshToken: 'refresh-1',
          mustChangePassword: false,
        )));
    final runtime = AuthRuntime();
    final controller = AuthController(gateway, store, runtime);

    final refreshing = controller.refreshAccessToken();
    await store.saveStarted!.future;
    final loggingOut = controller.logout();
    store.saveGate!.complete();
    await loggingOut;

    expect(await refreshing, isNull);
    expect(runtime.accessToken, isNull);
    expect(store.token, isNull);
  });

  test('unauthorized handling during a secure-storage write wins', () async {
    final store = _MemoryTokenStore()
      ..token = 'refresh-0'
      ..saveGate = Completer<void>()
      ..saveStarted = Completer<void>();
    final gateway = _FakeGateway()
      ..refreshCompleter = (Completer<AuthSession>()
        ..complete(const AuthSession(
          accessToken: 'refreshed',
          refreshToken: 'refresh-1',
          mustChangePassword: false,
        )));
    final runtime = AuthRuntime();
    final controller = AuthController(gateway, store, runtime);

    final refreshing = controller.refreshAccessToken();
    await store.saveStarted!.future;
    final clearing = controller.handleUnauthorized();
    store.saveGate!.complete();
    await clearing;

    expect(await refreshing, isNull);
    expect(runtime.accessToken, isNull);
    expect(store.token, isNull);
  });

  test('an old refresh completing after a newer login is ignored', () async {
    final store = _MemoryTokenStore()..token = 'refresh-0';
    final gateway = _FakeGateway()..refreshCalled = Completer<void>();
    final runtime = AuthRuntime();
    final controller = AuthController(gateway, store, runtime);

    final staleRefresh = controller.refreshAccessToken();
    await gateway.refreshCalled!.future;
    await controller.login(companyCode: 'demo', email: 'a@b.c', password: 'x');

    gateway.refreshCompleter!.complete(const AuthSession(
      accessToken: 'stale',
      refreshToken: 'stale-refresh',
      mustChangePassword: false,
    ));

    expect(await staleRefresh, isNull);
    expect(runtime.accessToken, 'access-1');
    expect(controller.state.accessToken, 'access-1');
    expect(store.token, 'refresh-1');
  });

  test('a pending refresh after provider disposal completes safely', () async {
    final store = _MemoryTokenStore()..token = 'refresh-0';
    final gateway = _FakeGateway()..refreshCalled = Completer<void>();
    final container = ProviderContainer(
      overrides: [
        secureTokenStoreProvider.overrideWithValue(store),
        authApiProvider.overrideWithValue(gateway),
      ],
    );
    final runtime = container.read(authRuntimeProvider);
    final controller = container.read(authControllerProvider.notifier);

    final refreshing = controller.refreshAccessToken();
    await gateway.refreshCalled!.future;
    container.dispose();

    gateway.refreshCompleter!.complete(const AuthSession(
      accessToken: 'stale',
      refreshToken: 'stale-refresh',
      mustChangePassword: false,
    ));

    expect(await refreshing, isNull);
    expect(runtime.accessToken, isNull);
  });

  test('provider disposal detaches runtime callbacks', () {
    final container = ProviderContainer(
      overrides: [
        secureTokenStoreProvider.overrideWithValue(_MemoryTokenStore()),
        authApiProvider.overrideWithValue(_FakeGateway()),
      ],
    );
    final runtime = container.read(authRuntimeProvider);
    container.read(authControllerProvider);
    expect(runtime.refresh, isNotNull);
    expect(runtime.unauthorized, isNotNull);

    container.dispose();
    expect(runtime.refresh, isNull);
    expect(runtime.unauthorized, isNull);
  });
}
