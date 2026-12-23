import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:neo_hris_mobile/main.dart' as app;

/// Device integration against the real backend.
/// Run with:
///   flutter test integration_test/auth_flow_test.dart -d <device> \
///     --dart-define=API_BASE_URL=http://127.0.0.1:3001/api/v1
void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('demo employee logs in against the real backend', (tester) async {
    await app.main();
    await tester.pump(const Duration(seconds: 2));

    await tester.enterText(find.widgetWithText(TextFormField, 'Kode perusahaan'), 'demo');
    await tester.enterText(find.widgetWithText(TextFormField, 'Email'), 'employee@demo.test');
    await tester.enterText(find.widgetWithText(TextFormField, 'Password'), 'DemoPassword!123');
    await tester.tap(find.widgetWithText(FilledButton, 'Masuk'));

    var reachedHome = false;
    for (var attempt = 0; attempt < 40; attempt += 1) {
      await tester.pump(const Duration(milliseconds: 500));
      if (find.textContaining('Halo,').evaluate().isNotEmpty) {
        reachedHome = true;
        break;
      }
    }

    expect(reachedHome, isTrue, reason: 'Expected the ESS home after login');
    expect(find.textContaining('Halo,'), findsOneWidget);
  });
}
