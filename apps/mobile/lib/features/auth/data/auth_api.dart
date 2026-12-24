import 'package:dio/dio.dart';

import '../../../core/network/api_client.dart';
import '../domain/auth_contracts.dart';

/// Authentication and ESS API calls. Transport is `X-Auth-Transport: mobile`
/// (set by [ApiClient]); refresh tokens travel in the JSON body only.
class AuthApi implements AuthGateway {
  AuthApi(this._client);

  final ApiClient _client;
  Dio get _dio => _client.dio;

  @override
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

  @override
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

  @override
  Future<Map<String, dynamic>> me({required String accessToken}) async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/auth/me',
      options: _authorization(accessToken),
    );
    return response.data!;
  }

  @override
  Future<void> logout({required String? accessToken}) async {
    if (accessToken == null) return;
    await _dio.post<void>(
      '/auth/logout',
      options: _authorization(accessToken),
    );
  }

  @override
  Future<void> changePassword({
    required String accessToken,
    required String currentPassword,
    required String newPassword,
  }) async {
    await _dio.post<void>(
      '/auth/change-password',
      options: _authorization(accessToken),
      data: <String, dynamic>{
        'current_password': currentPassword,
        'new_password': newPassword,
      },
    );
  }

  Options _authorization(String token) =>
      Options(headers: {'Authorization': 'Bearer $token'});
}
