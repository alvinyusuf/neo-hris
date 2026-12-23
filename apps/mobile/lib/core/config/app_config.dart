/// Runtime configuration for the mobile app.
///
/// Values come from `--dart-define` at build time. No tenant identifier is
/// stored or sent by the client; tenant context is resolved server-side from
/// the authenticated principal.
class AppConfig {
  const AppConfig({required this.apiBaseUrl});

  /// Base URL of the HRIS API (e.g. the hosted demo or a local HTTPS endpoint).
  final String apiBaseUrl;

  static const String _apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'https://localhost:8443',
  );

  factory AppConfig.fromEnvironment() =>
      const AppConfig(apiBaseUrl: _apiBaseUrl);
}
