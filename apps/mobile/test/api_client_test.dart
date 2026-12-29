import 'dart:async';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:neo_hris_mobile/core/config/app_config.dart';
import 'package:neo_hris_mobile/core/network/api_client.dart';
import 'package:neo_hris_mobile/features/auth/data/auth_api.dart';

class _FakeAdapter implements HttpClientAdapter {
  _FakeAdapter(this.handler);

  final Future<ResponseBody> Function(RequestOptions options) handler;
  int calls = 0;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) {
    calls += 1;
    return handler(options);
  }

  @override
  void close({bool force = false}) {}
}

ResponseBody _json(int status, String body) {
  return ResponseBody.fromString(
    body,
    status,
    headers: <String, List<String>>{
      Headers.contentTypeHeader: <String>[Headers.jsonContentType],
    },
  );
}

void main() {
  test('delayed same-session expiry retries with the rotated token', () async {
    var token = 'T1';
    var refreshes = 0;
    final bStarted = Completer<void>();
    final bResponse = Completer<ResponseBody>();
    final generation = Object();
    final client = ApiClient(
      config: const AppConfig(apiBaseUrl: 'http://localhost:3001/api/v1'),
      sessionGenerationProvider: () => generation,
      accessTokenProvider: () => token,
      onRefresh: () async {
        refreshes++;
        return token = 'T2';
      },
    );
    final adapter = _FakeAdapter((options) async {
      if (options.headers['Authorization'] == 'Bearer T2') {
        return _json(200, '{"ok":true}');
      }
      expect(options.headers['Authorization'], 'Bearer T1');
      if (options.path == '/b') {
        bStarted.complete();
        return bResponse.future;
      }
      return _json(401, '{"code":"AUTH_TOKEN_EXPIRED"}');
    });
    client.dio.httpClientAdapter = adapter;

    final b = client.dio.get<dynamic>('/b');
    await bStarted.future;
    expect((await client.dio.get<dynamic>('/a')).statusCode, 200);
    bResponse.complete(_json(401, '{"code":"AUTH_TOKEN_EXPIRED"}'));
    expect((await b).statusCode, 200);
    expect(refreshes, 1);
    expect(adapter.calls, 4);
  });

  test('concurrent 401s share a single refresh and retry with the new token',
      () async {
    var refreshes = 0;
    var token = 'expired-token';
    final generation = Object();
    final client = ApiClient(
      config: const AppConfig(apiBaseUrl: 'http://localhost:3001/api/v1'),
      sessionGenerationProvider: () => generation,
      // Mirrors the app: the refresh updates the runtime token before retrying.
      accessTokenProvider: () => token,
      onRefresh: () async {
        refreshes += 1;
        await Future<void>.delayed(const Duration(milliseconds: 20));
        token = 'fresh-token';
        return token;
      },
      onUnauthorized: () async {},
    );

    client.dio.httpClientAdapter = _FakeAdapter((options) async {
      if (options.headers['Authorization'] == 'Bearer fresh-token') {
        return _json(200, '{"ok":true}');
      }
      return _json(401, '{"code":"AUTH_TOKEN_EXPIRED"}');
    });

    final responses = await Future.wait(<Future<Response<dynamic>>>[
      client.dio.get<dynamic>('/first'),
      client.dio.get<dynamic>('/second'),
    ]);

    expect(refreshes, 1);
    expect(responses.every((response) => response.statusCode == 200), isTrue);
  });

  test('a revoked session triggers onUnauthorized without a refresh', () async {
    var unauthorized = 0;
    var refreshes = 0;
    final generation = Object();
    final client = ApiClient(
      config: const AppConfig(apiBaseUrl: 'http://localhost:3001/api/v1'),
      sessionGenerationProvider: () => generation,
      accessTokenProvider: () => 'token',
      onRefresh: () async {
        refreshes += 1;
        return 'fresh';
      },
      onUnauthorized: () async {
        unauthorized += 1;
      },
    );
    client.dio.httpClientAdapter = _FakeAdapter(
        (options) async => _json(401, '{"code":"AUTH_SESSION_REVOKED"}'));

    await expectLater(
        client.dio.get<dynamic>('/me'), throwsA(isA<DioException>()));
    expect(refreshes, 0);
    expect(unauthorized, 1);
  });

  test('refresh service outage propagates 503 without replay or unauthorized',
      () async {
    final generation = Object();
    var refreshCalls = 0;
    var unauthorizedCalls = 0;
    late final ApiClient client;
    client = ApiClient(
      config: const AppConfig(apiBaseUrl: 'http://localhost:3001/api/v1'),
      sessionGenerationProvider: () => generation,
      accessTokenProvider: () => 'expired-token',
      onRefresh: () async {
        final session = await AuthApi(client).refresh('refresh-token');
        return session.accessToken;
      },
      onUnauthorized: () async {
        unauthorizedCalls++;
      },
    );
    final adapter = _FakeAdapter((options) async {
      if (options.path == '/auth/refresh') {
        refreshCalls++;
        return _json(503, '{"code":"AUTH_REFRESH_UNAVAILABLE"}');
      }
      return _json(401, '{"code":"AUTH_TOKEN_EXPIRED"}');
    });
    client.dio.httpClientAdapter = adapter;

    await expectLater(
      client.dio.get<dynamic>('/me'),
      throwsA(isA<DioException>().having(
        (error) => ApiException.fromDio(error).isRefreshUnavailable,
        'canonical refresh outage',
        isTrue,
      )),
    );
    expect(refreshCalls, 1);
    expect(adapter.calls, 2);
    expect(unauthorizedCalls, 0);
  });

  test('an old unauthorized response cannot clear the new session', () async {
    var generation = Object();
    var unauthorized = 0;
    final requestStarted = Completer<void>();
    final response = Completer<ResponseBody>();
    final client = ApiClient(
      config: const AppConfig(apiBaseUrl: 'http://localhost:3001/api/v1'),
      sessionGenerationProvider: () => generation,
      accessTokenProvider: () => 'identical-bearer',
      onUnauthorized: () async {
        unauthorized++;
      },
    );
    client.dio.httpClientAdapter = _FakeAdapter((options) {
      requestStarted.complete();
      return response.future;
    });

    final request = client.dio.get<dynamic>('/auth/me');
    final rejected = expectLater(request, throwsA(isA<DioException>()));
    await requestStarted.future;
    generation = Object();
    response.complete(_json(401, '{"code":"AUTH_SESSION_REVOKED"}'));
    await rejected;
    expect(unauthorized, 0);
  });

  test(
      'logout revokes the captured session without retrying against a newer one',
      () async {
    var unauthorized = 0;
    var refreshes = 0;
    final generation = Object();
    final client = ApiClient(
      config: const AppConfig(apiBaseUrl: 'http://localhost:3001/api/v1'),
      sessionGenerationProvider: () => generation,
      accessTokenProvider: () => 'new-token',
      onUnauthorized: () async {
        unauthorized++;
      },
      onRefresh: () async {
        refreshes++;
        return 'new-token';
      },
    );
    client.dio.httpClientAdapter = _FakeAdapter((options) async {
      expect(options.headers['Authorization'], 'Bearer old-token');
      return _json(401, '{"code":"AUTH_TOKEN_EXPIRED"}');
    });

    await expectLater(AuthApi(client).logout(accessToken: 'old-token'),
        throwsA(isA<DioException>()));
    expect(unauthorized, 0);
    expect(refreshes, 0);
  });

  test('a stale explicit protected bearer is rejected before dispatch',
      () async {
    var generation = Object();
    const token = 'identical-bearer';
    final client = ApiClient(
      config: const AppConfig(apiBaseUrl: 'http://localhost:3001/api/v1'),
      sessionGenerationProvider: () => generation,
      accessTokenProvider: () => token,
    );
    final adapter = _FakeAdapter((_) async => _json(200, '{}'));
    client.dio.httpClientAdapter = adapter;
    final request = AuthApi(client).me(accessToken: token);
    generation = Object();
    await expectLater(request, throwsA(isA<DioException>()));
    expect(adapter.calls, 0);
  });

  test(
      'replacement refresh does not wait for an old flight or replay old requests',
      () async {
    final oldGeneration = Object();
    var generation = oldGeneration;
    var token = 'old-token';
    var refreshes = 0;
    var unauthorized = 0;
    final oldRefreshStarted = Completer<void>();
    final oldRefresh = Completer<String?>();
    final oldDelayedStarted = Completer<void>();
    final oldDelayedResponse = Completer<ResponseBody>();
    final client = ApiClient(
      config: const AppConfig(apiBaseUrl: 'http://localhost:3001/api/v1'),
      sessionGenerationProvider: () => generation,
      accessTokenProvider: () => token,
      onRefresh: () async {
        refreshes++;
        if (identical(generation, oldGeneration)) {
          oldRefreshStarted.complete();
          return oldRefresh.future;
        }
        return token = 'replacement-rotated';
      },
      onUnauthorized: () async {
        unauthorized++;
      },
    );
    final adapter = _FakeAdapter((options) async {
      if (options.path == '/old-delayed') {
        expect(options.headers['Authorization'], 'Bearer old-token');
        oldDelayedStarted.complete();
        return oldDelayedResponse.future;
      }
      if (options.headers['Authorization'] == 'Bearer replacement-rotated') {
        expect(options.path, '/replacement');
        return _json(200, '{"ok":true}');
      }
      return _json(401, '{"code":"AUTH_TOKEN_EXPIRED"}');
    });
    client.dio.httpClientAdapter = adapter;
    final old = expectLater(
        client.dio.get<dynamic>('/old'), throwsA(isA<DioException>()));
    final delayed = expectLater(
        client.dio.get<dynamic>('/old-delayed'), throwsA(isA<DioException>()));
    await Future.wait([oldRefreshStarted.future, oldDelayedStarted.future]);
    generation = Object();
    token = 'replacement-token';
    try {
      expect((await client.dio.get<dynamic>('/replacement')).statusCode, 200);
      expect(oldRefresh.isCompleted, isFalse);
      expect(refreshes, 2);
    } finally {
      oldDelayedResponse.complete(_json(401, '{"code":"AUTH_TOKEN_EXPIRED"}'));
      oldRefresh.complete('old-rotated');
    }
    await Future.wait([old, delayed]);
    expect(unauthorized, 0);
    expect(adapter.calls, 4);
    expect(token, 'replacement-rotated');
  });
}
