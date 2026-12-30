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

  bool get isRefreshUnavailable =>
      statusCode == 503 && code == 'AUTH_REFRESH_UNAVAILABLE';

  factory ApiException.fromDio(DioException error) {
    final data = error.response?.data;
    final problem =
        data is Map<String, dynamic> ? data : const <String, dynamic>{};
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
    required Object Function() sessionGenerationProvider,
    AccessTokenProvider? accessTokenProvider,
    RefreshCallback? onRefresh,
    UnauthorizedCallback? onUnauthorized,
  })  : _sessionGenerationProvider = sessionGenerationProvider,
        _accessTokenProvider = accessTokenProvider,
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
          final generation = _sessionGenerationProvider();
          final originalGeneration =
              options.extra.putIfAbsent(_generationKey, () => generation);
          final token = _accessTokenProvider?.call();
          final bearer =
              token == null || token.isEmpty ? null : 'Bearer $token';
          final explicitBearer = options.headers['Authorization'];
          final retried = options.extra[_retriedKey] == true;
          if (!identical(originalGeneration, generation) ||
              (retried && bearer == null) ||
              (!retried &&
                  !_isSessionEndpoint(options.path) &&
                  explicitBearer != null &&
                  explicitBearer != bearer)) {
            return handler.reject(DioException(
              requestOptions: options,
              type: DioExceptionType.cancel,
              message: 'Authentication session was replaced.',
            ));
          }
          if (bearer != null && (retried || explicitBearer == null)) {
            options.headers['Authorization'] = bearer;
          }
          handler.next(options);
        },
        onError: (error, handler) async {
          final options = error.requestOptions;
          final status = error.response?.statusCode;
          final code = _problemCode(error.response?.data);
          final retried = options.extra[_retriedKey] == true;
          final Object? generation = options.extra[_generationKey];
          final token = _accessTokenProvider?.call();
          final requestToken = options.headers['Authorization'];
          if (status != 401 ||
              _isSessionEndpoint(options.path) ||
              generation == null ||
              !identical(generation, _sessionGenerationProvider()) ||
              token == null ||
              requestToken == null) {
            return handler.next(error);
          }

          if (code == 'AUTH_TOKEN_EXPIRED' && !retried) {
            try {
              // A delayed 401 may arrive after another request already
              // rotated the bearer within this same session.
              final refreshed = requestToken == 'Bearer $token'
                  ? await _refreshOnce(generation)
                  : token;
              if (refreshed != null &&
                  identical(generation, _sessionGenerationProvider())) {
                final current = _accessTokenProvider?.call();
                if (current == null) return handler.next(error);
                options.extra[_retriedKey] = true;
                options.headers['Authorization'] = 'Bearer $current';
                final response = await dio.fetch<dynamic>(options);
                return handler.resolve(response);
              }
            } on DioException catch (refreshError) {
              if (ApiException.fromDio(refreshError).isRefreshUnavailable) {
                return handler.next(refreshError);
              }
            } catch (_) {
              // Preserve the original HTTP failure.
            }
          } else if (requestToken == 'Bearer $token') {
            try {
              await _onUnauthorized?.call();
            } catch (_) {
              // Keep the HTTP failure visible even if cleanup fails.
            }
          }
          handler.next(error);
        },
      ),
    );
  }

  final Dio dio;
  static const _generationKey = 'hris.sessionGeneration';
  static const _retriedKey = 'hris.sessionRetried';
  final Object Function() _sessionGenerationProvider;
  final AccessTokenProvider? _accessTokenProvider;
  final RefreshCallback? _onRefresh;
  final UnauthorizedCallback? _onUnauthorized;
  final _refreshFlights = Map<Object, Future<String?>>.identity();

  /// Captures ownership synchronously for calls using an explicit bearer.
  Options protectedOptions(String token) => Options(
        headers: {'Authorization': 'Bearer $token'},
        extra: {_generationKey: _sessionGenerationProvider()},
      );

  static bool _isSessionEndpoint(String path) =>
      path == '/auth/login' ||
      path == '/auth/refresh' ||
      path == '/auth/logout';

  /// Single-flight refresh: concurrent 401s share one refresh call.
  Future<String?> _refreshOnce(Object generation) {
    final refresh = _onRefresh;
    if (refresh == null) {
      return Future<String?>.value(null);
    }
    return _refreshFlights.putIfAbsent(
      generation,
      () => Future<String?>.sync(refresh).whenComplete(() {
        _refreshFlights.remove(generation);
      }),
    );
  }

  static String? _problemCode(dynamic data) {
    if (data is Map<String, dynamic>) {
      return data['code'] as String?;
    }
    return null;
  }
}
