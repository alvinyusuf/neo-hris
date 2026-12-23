import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:neo_hris_mobile/main.dart' as app;

/// Device integration against the real backend.
/// Run with:
///   flutter test integration_test/auth_flow_test.dart -d <device> \
///     --dart-define=API_BASE_URL=http://127.0.0.1:3001/api/v1
Future<bool> _waitFor(WidgetTester tester, Finder finder, {int attempts = 40}) async {
  for (var attempt = 0; attempt < attempts; attempt += 1) {
    await tester.pump(const Duration(milliseconds: 500));
    if (finder.evaluate().isNotEmpty) {
      return true;
    }
  }
  return false;
}

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('authentication lifecycle on device', (tester) async {
    await app.main();
    await tester.pump(const Duration(seconds: 2));

    // 1. Invalid credentials.
    await tester.enterText(find.widgetWithText(TextFormField, 'Kode perusahaan'), 'demo');
    await tester.enterText(find.widgetWithText(TextFormField, 'Email'), 'employee@demo.test');
    await tester.enterText(find.widgetWithText(TextFormField, 'Password'), 'WrongPassword!123');
    await tester.tap(find.widgetWithText(FilledButton, 'Masuk'));
    expect(
      await _waitFor(tester, find.textContaining('Invalid credentials')),
      isTrue,
      reason: 'Expected the invalid-credential message',
    );

    // 2. Valid login reaches the ESS home.
    await tester.enterText(find.widgetWithText(TextFormField, 'Password'), 'DemoPassword!123');
    await tester.tap(find.widgetWithText(FilledButton, 'Masuk'));
    expect(
      await _waitFor(tester, find.textContaining('Halo,')),
      isTrue,
      reason: 'Expected the ESS home after login',
    );

    // 3. Profile screen exposes the ESS identity.
    await tester.tap(find.byIcon(Icons.person));
    await tester.pump(const Duration(seconds: 1));
    expect(find.text('Profil'), findsOneWidget);
    expect(find.textContaining('Demo Employee'), findsOneWidget);

    // 4. Logout returns to the login screen.
    await tester.tap(find.widgetWithText(FilledButton, 'Keluar'));
    expect(
      await _waitFor(tester, find.text('Masuk')),
      isTrue,
      reason: 'Expected the login screen after logout',
    );
  });
}
