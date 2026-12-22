import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../features/auth/application/auth_controller.dart';
import '../features/auth/data/auth_api.dart';
import 'config/app_config.dart';
import 'network/api_client.dart';
import 'storage/secure_token_store.dart';

final appConfigProvider = Provider<AppConfig>((ref) => AppConfig.fromEnvironment());

final secureTokenStoreProvider = Provider<SecureTokenStore>((ref) => SecureTokenStore());

final authControllerProvider =
    StateNotifierProvider<AuthController, AuthState>((ref) {
  return AuthController(
    ref.watch(authApiProvider),
    ref.watch(secureTokenStoreProvider),
  );
});

final apiClientProvider = Provider<ApiClient>((ref) {
  return ApiClient(
    config: ref.watch(appConfigProvider),
    accessTokenProvider: () => ref.read(authControllerProvider).accessToken,
    onRefresh: () => ref.read(authControllerProvider.notifier).refreshAccessToken(),
    onUnauthorized: () =>
        ref.read(authControllerProvider.notifier).handleUnauthorized(),
  );
});

final authApiProvider = Provider<AuthApi>((ref) => AuthApi(ref.watch(apiClientProvider)));
