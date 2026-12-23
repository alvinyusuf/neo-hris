import 'package:flutter_test/flutter_test.dart';
import 'package:neo_hris_mobile/features/auth/application/auth_controller.dart';

void main() {
  group('AuthState', () {
    test('is unauthenticated until both token and principal exist', () {
      const withToken = AuthState(accessToken: 'token', bootstrapping: false);
      expect(withToken.isAuthenticated, isFalse);

      const withPrincipal = AuthState(
        principal: <String, dynamic>{'user_id': 'u1'},
        bootstrapping: false,
      );
      expect(withPrincipal.isAuthenticated, isFalse);

      const authenticated = AuthState(
        accessToken: 'token',
        principal: <String, dynamic>{'user_id': 'u1'},
        bootstrapping: false,
      );
      expect(authenticated.isAuthenticated, isTrue);
    });

    test('copyWith preserves unrelated fields and replaces the error', () {
      const initial = AuthState(
        accessToken: 'token',
        mustChangePassword: true,
        bootstrapping: false,
        error: 'old',
      );
      final updated = initial.copyWith(accessToken: 'next', error: null);

      expect(updated.accessToken, 'next');
      expect(updated.mustChangePassword, isTrue);
      expect(updated.principal, isNull);
      expect(updated.error, isNull);
    });

    test('copyWith can update the principal', () {
      const initial = AuthState(accessToken: 'token', bootstrapping: false);
      final updated = initial.copyWith(
        principal: <String, dynamic>{'role': 'EMPLOYEE'},
      );
      expect(updated.principal?['role'], 'EMPLOYEE');
      expect(updated.accessToken, 'token');
    });
  });
}
