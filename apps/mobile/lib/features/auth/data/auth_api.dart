import 'package:dio/dio.dart';

import '../../../core/network/api_client.dart';

class AuthSession {
  const AuthSession({
    required this.accessToken,
    required this.refreshToken,
    required this.mustChangePassword,
  });

  final String accessToken;
  final String refreshToken;
  final bool mustChangePassword;
}

/// Authentication and ESS API calls. Transport is `X-Auth-Transport: mobile`
/// (set by [ApiClient]); refresh tokens travel in the JSON body only.
class AuthApi {
  AuthApi(this._client);

  final ApiClient _client;
  Dio get _dio => _client.dio;

  Future<AuthSession> login({
    required String companyCode,
    required String email,
    required String password,
  }) async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/auth/login',
      data: <String, dynamic>{
        'company_code': companyCode,
        'email': email,
        'password': password,
      },
    );
    final data = response.data!;
    return AuthSession(
      accessToken: data['access_token'] as String,
      refreshToken: data['refresh_token'] as String? ?? '',
      mustChangePassword: data['must_change_password'] == true,
    );
  }

  Future<AuthSession> refresh(String refreshToken) async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/auth/refresh',
      data: <String, dynamic>{'refresh_token': refreshToken},
    );
    final data = response.data!;
    return AuthSession(
      accessToken: data['access_token'] as String,
      refreshToken: data['refresh_token'] as String? ?? refreshToken,
      mustChangePassword: false,
    );
  }

  Future<Map<String, dynamic>> me() async {
    final response = await _dio.get<Map<String, dynamic>>('/auth/me');
    return response.data!;
  }

  Future<void> logout() async {
    await _dio.post<void>('/auth/logout');
  }

  Future<void> changePassword({
    required String currentPassword,
    required String newPassword,
  }) async {
    await _dio.post<void>(
      '/auth/change-password',
      data: <String, dynamic>{
        'current_password': currentPassword,
        'new_password': newPassword,
      },
    );
  }
}
