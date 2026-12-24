import 'dart:async';

import 'package:dio/dio.dart';

import '../config/app_config.dart';

/// Supplies the short-lived access token held in memory.
typedef AccessTokenProvider = String? Function();

/// Performs a single refresh; must be single-flight at the caller.
typedef RefreshCallback = Future<String?> Function();

/// Invoked when the session is no longer valid.
typedef UnauthorizedCallback = Future<void> Function();

class ApiException implements Exception {
  ApiException({required this.message, this.statusCode, this.code});

  final String message;
  final int? statusCode;
  final String? code;

  factory ApiException.fromDio(DioException error) {
    final data = error.response?.data;
    final problem = data is Map<String, dynamic> ? data : const <String, dynamic>{};
    return ApiException(
      message: (problem['detail'] as String?) ??
          (problem['title'] as String?) ??
          'Permintaan gagal.',
      statusCode: error.response?.statusCode,
      code: problem['code'] as String?,
    );
  }

  @override
  String toString() => message;
}

/// Dio client for the HRIS API using the approved mobile JSON transport.
class ApiClient {
  ApiClient({
    required AppConfig config,
    AccessTokenProvider? accessTokenProvider,
    RefreshCallback? onRefresh,
    UnauthorizedCallback? onUnauthorized,
  })  : _accessTokenProvider = accessTokenProvider,
        _onRefresh = onRefresh,
        _onUnauthorized = onUnauthorized,
        dio = Dio(
          BaseOptions(
            baseUrl: config.apiBaseUrl,
            connectTimeout: const Duration(seconds: 20),
            receiveTimeout: const Duration(seconds: 20),
            headers: const <String, String>{
              'X-Auth-Transport': 'mobile',
              'Accept': 'application/json',
            },
          ),
        ) {
    dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) {
          final token = _accessTokenProvider?.call();
          if (token != null &&
              token.isNotEmpty &&
              !options.headers.containsKey('Authorization')) {
            options.headers['Authorization'] = 'Bearer $token';
          }
          handler.next(options);
        },
        onError: (error, handler) async {
          final options = error.requestOptions;
          final status = error.response?.statusCode;
          final code = _problemCode(error.response?.data);
          final isAuthCall = options.path == '/auth/login' ||
              options.path == '/auth/refresh' ||
              options.path == '/auth/logout';
          final retried = options.extra['retried'] == true;
          final token = _accessTokenProvider?.call();
          final requestToken = options.headers['Authorization'];
          if (status == 401 &&
              requestToken != (token == null ? null : 'Bearer $token')) {
            // A response from a superseded session must not refresh or clear
            // the session that replaced it.
            return handler.next(error);
          }

          if (status == 401 &&
              code == 'AUTH_TOKEN_EXPIRED' &&
              !retried &&
              !isAuthCall &&
              _onRefresh != null) {
            final token = await _refreshOnce();
            if (token != null && token == _accessTokenProvider?.call()) {
              options.extra['retried'] = true;
              options.headers['Authorization'] = 'Bearer $token';
              try {
                final response = await dio.fetch<dynamic>(options);
                return handler.resolve(response);
              } catch (_) {
                // Fall through to the original error.
              }
            }
          } else if (status == 401 && !isAuthCall && _onUnauthorized != null) {
            await _onUnauthorized();
          }
          handler.next(error);
        },
      ),
    );
  }

  final Dio dio;
  final AccessTokenProvider? _accessTokenProvider;
  final RefreshCallback? _onRefresh;
  final UnauthorizedCallback? _onUnauthorized;
  Future<String?>? _refreshFuture;

  /// Single-flight refresh: concurrent 401s share one refresh call.
  Future<String?> _refreshOnce() {
    final existing = _refreshFuture;
    if (existing != null) {
      return existing;
    }
    final refresh = _onRefresh;
    if (refresh == null) {
      return Future<String?>.value(null);
    }
    final future = () async {
      try {
        return await refresh();
      } finally {
        _refreshFuture = null;
      }
    }();
    _refreshFuture = future;
    return future;
  }

  static String? _problemCode(dynamic data) {
    if (data is Map<String, dynamic>) {
      return data['code'] as String?;
    }
    return null;
  }
}
