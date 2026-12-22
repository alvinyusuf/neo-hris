import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../core/providers.dart';
import '../features/auth/presentation/change_password_page.dart';
import '../features/auth/presentation/login_page.dart';
import '../features/home/presentation/home_page.dart';
import '../features/leave/presentation/leave_page.dart';
import '../features/profile/presentation/profile_page.dart';

class _RouterRefresh extends ChangeNotifier {
  void refresh() => notifyListeners();
}

/// Auth-gated route table: login, forced change, and the ESS shell.
final appRouterProvider = Provider<GoRouter>((ref) {
  final refresh = _RouterRefresh();
  ref.listen(authControllerProvider, (_, __) => refresh.refresh());
  ref.onDispose(refresh.dispose);

  return GoRouter(
    initialLocation: '/login',
    refreshListenable: refresh,
    redirect: (context, state) {
      final auth = ref.read(authControllerProvider);
      final location = state.matchedLocation;
      final onLogin = location == '/login';

      if (auth.bootstrapping) {
        return null;
      }
      if (!auth.isAuthenticated) {
        return onLogin ? null : '/login';
      }
      if (onLogin) {
        return auth.mustChangePassword ? '/change-password' : '/home';
      }
      if (auth.mustChangePassword && location != '/change-password') {
        return '/change-password';
      }
      return null;
    },
    routes: <RouteBase>[
      GoRoute(path: '/login', builder: (context, state) => const LoginPage()),
      GoRoute(
        path: '/change-password',
        builder: (context, state) => const ChangePasswordPage(),
      ),
      GoRoute(path: '/home', builder: (context, state) => const HomePage()),
      GoRoute(path: '/leave', builder: (context, state) => const LeavePage()),
      GoRoute(path: '/profile', builder: (context, state) => const ProfilePage()),
    ],
  );
});
