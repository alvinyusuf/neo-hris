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

/// Contract used by AuthController; implemented by AuthApi.
abstract class AuthGateway {
  Future<AuthSession> login({
    required String companyCode,
    required String email,
    required String password,
  });

  Future<AuthSession> refresh(String refreshToken);

  Future<Map<String, dynamic>> me({required String accessToken});

  Future<void> logout({required String? accessToken});

  Future<void> changePassword({
    required String accessToken,
    required String currentPassword,
    required String newPassword,
  });
}

/// Contract used by AuthController; implemented by SecureTokenStore.
abstract class TokenStore {
  Future<void> saveRefreshToken(String token);

  Future<String?> readRefreshToken();

  Future<void> clear();
}
