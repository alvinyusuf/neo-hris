import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Persists the rotating refresh token in platform secure storage
/// (iOS Keychain / Android Keystore-backed storage).
///
/// The access token is intentionally NOT stored here: it lives in memory only.
/// Shared preferences and any plaintext store must never be used for tokens.
class SecureTokenStore {
  SecureTokenStore({FlutterSecureStorage? storage})
      : _storage = storage ??
            const FlutterSecureStorage(
              aOptions: AndroidOptions(encryptedSharedPreferences: true),
              iOptions: IOSOptions(
                accessibility: KeychainAccessibility.first_unlock_this_device,
              ),
            );

  static const String _refreshTokenKey = 'auth.refresh_token';

  final FlutterSecureStorage _storage;

  Future<void> saveRefreshToken(String token) =>
      _storage.write(key: _refreshTokenKey, value: token);

  Future<String?> readRefreshToken() => _storage.read(key: _refreshTokenKey);

  Future<void> clear() => _storage.delete(key: _refreshTokenKey);
}
