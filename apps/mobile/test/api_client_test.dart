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
  test('concurrent 401s share a single refresh and retry with the new token', () async {
    var refreshes = 0;
    var token = 'expired-token';
    final client = ApiClient(
      config: const AppConfig(apiBaseUrl: 'http://localhost:3001/api/v1'),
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
    final client = ApiClient(
      config: const AppConfig(apiBaseUrl: 'http://localhost:3001/api/v1'),
      accessTokenProvider: () => 'token',
      onRefresh: () async {
        refreshes += 1;
        return 'fresh';
      },
      onUnauthorized: () async {
        unauthorized += 1;
      },
    );
    client.dio.httpClientAdapter =
        _FakeAdapter((options) async => _json(401, '{"code":"AUTH_SESSION_REVOKED"}'));

    await expectLater(client.dio.get<dynamic>('/me'), throwsA(isA<DioException>()));
    expect(refreshes, 0);
    expect(unauthorized, 1);
  });

  test('an old unauthorized response cannot clear the new session', () async {
    var token = 'old-token';
    var unauthorized = 0;
    final requestStarted = Completer<void>();
    final response = Completer<ResponseBody>();
    final client = ApiClient(
      config: const AppConfig(apiBaseUrl: 'http://localhost:3001/api/v1'),
      accessTokenProvider: () => token,
      onUnauthorized: () async { unauthorized++; },
    );
    client.dio.httpClientAdapter = _FakeAdapter((options) {
      requestStarted.complete();
      return response.future;
    });

    final request = client.dio.get<dynamic>('/auth/me');
    final rejected = expectLater(request, throwsA(isA<DioException>()));
    await requestStarted.future;
    token = 'new-token';
    response.complete(_json(401, '{"code":"AUTH_SESSION_REVOKED"}'));
    await rejected;
    expect(unauthorized, 0);
  });

  test('logout revokes the captured session without retrying against a newer one', () async {
    var unauthorized = 0;
    var refreshes = 0;
    final client = ApiClient(
      config: const AppConfig(apiBaseUrl: 'http://localhost:3001/api/v1'),
      accessTokenProvider: () => 'new-token',
      onUnauthorized: () async { unauthorized++; },
      onRefresh: () async { refreshes++; return 'new-token'; },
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
}
