import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../features/auth/application/auth_controller.dart';
import '../features/auth/data/auth_api.dart';
import '../features/auth/domain/auth_contracts.dart';
import 'config/app_config.dart';
import 'network/api_client.dart';
import 'storage/secure_token_store.dart';

final appConfigProvider = Provider<AppConfig>((ref) => AppConfig.fromEnvironment());

final secureTokenStoreProvider = Provider<TokenStore>((ref) => SecureTokenStore());

final authRuntimeProvider = Provider<AuthRuntime>((ref) => AuthRuntime());

final apiClientProvider = Provider<ApiClient>((ref) {
  final runtime = ref.watch(authRuntimeProvider);
  return ApiClient(
    config: ref.watch(appConfigProvider),
    sessionGenerationProvider: () => runtime.sessionGeneration,
    accessTokenProvider: () => runtime.accessToken,
    onRefresh: () => runtime.refresh?.call() ?? Future<String?>.value(null),
    onUnauthorized: () => runtime.unauthorized?.call() ?? Future<void>.value(),
  );
});

final authApiProvider = Provider<AuthGateway>((ref) => AuthApi(ref.watch(apiClientProvider)));

final authControllerProvider = StateNotifierProvider<AuthController, AuthState>((ref) {
  final controller = AuthController(
    ref.watch(authApiProvider),
    ref.watch(secureTokenStoreProvider),
    ref.watch(authRuntimeProvider),
  );
  final runtime = ref.watch(authRuntimeProvider);
  final refresh = controller.refreshAccessToken;
  final unauthorized = controller.handleUnauthorized;
  runtime.refresh = refresh;
  runtime.unauthorized = unauthorized;
  ref.onDispose(() {
    if (identical(runtime.refresh, refresh)) runtime.refresh = null;
    if (identical(runtime.unauthorized, unauthorized)) runtime.unauthorized = null;
  });
  return controller;
});
