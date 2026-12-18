import 'package:dio/dio.dart';

import '../config/app_config.dart';

/// Supplies the short-lived access token held in memory.
typedef AccessTokenProvider = Future<String?> Function();

/// Invoked when the API rejects the session (e.g. HTTP 401).
typedef UnauthorizedCallback = Future<void> Function();

/// Thin wrapper around [Dio] with an authentication interceptor skeleton.
///
/// No secrets are embedded here. The access token is provided at runtime and
/// the refresh-token flow will be added once the API contract is wired.
class ApiClient {
  ApiClient({
    required AppConfig config,
    AccessTokenProvider? accessTokenProvider,
    UnauthorizedCallback? onUnauthorized,
  }) : _dio = Dio(
          BaseOptions(
            baseUrl: config.apiBaseUrl,
            connectTimeout: const Duration(seconds: 20),
            receiveTimeout: const Duration(seconds: 20),
          ),
        ) {
    _dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) async {
          final token = await accessTokenProvider?.call();
          if (token != null && token.isNotEmpty) {
            options.headers['Authorization'] = 'Bearer $token';
          }
          handler.next(options);
        },
        onError: (error, handler) async {
          if (error.response?.statusCode == 401) {
            await onUnauthorized?.call();
          }
          handler.next(error);
        },
      ),
    );
  }

  final Dio _dio;

  Dio get dio => _dio;
}
