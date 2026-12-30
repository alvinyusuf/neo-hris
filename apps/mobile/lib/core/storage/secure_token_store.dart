import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../../features/auth/domain/auth_contracts.dart';

/// Persists the rotating refresh token in platform secure storage
/// (iOS Keychain / Android Keystore-backed storage).
///
/// The access token is intentionally NOT stored here: it lives in memory only.
/// Shared preferences and any plaintext store must never be used for tokens.
class SecureTokenStore implements TokenStore {
  factory SecureTokenStore({FlutterSecureStorage? storage}) =>
      storage == null
          ? _platformStore
          : (_injectedStores[storage] ??= SecureTokenStore._(storage));

  SecureTokenStore._(this._storage);

  static final _injectedStores = Expando<SecureTokenStore>();

  // All default providers target this same physical key. Keep one facade so
  // controller ownership and mutation ordering span provider recreation.
  static final _platformStore = SecureTokenStore._(
    const FlutterSecureStorage(
      aOptions: AndroidOptions(encryptedSharedPreferences: true),
      iOptions: IOSOptions(
        accessibility: KeychainAccessibility.first_unlock_this_device,
      ),
    ),
  );

  static const String _refreshTokenKey = 'auth.refresh_token';

  final FlutterSecureStorage _storage;

  @override
  Future<void> saveRefreshToken(String token) =>
      _storage.write(key: _refreshTokenKey, value: token);

  @override
  Future<String?> readRefreshToken() => _storage.read(key: _refreshTokenKey);

  @override
  Future<void> clear() => _storage.delete(key: _refreshTokenKey);
}
