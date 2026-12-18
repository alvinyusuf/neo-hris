import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'routing/app_router.dart';

void main() {
  runApp(const ProviderScope(child: NeoHrisMobileApp()));
}

class NeoHrisMobileApp extends ConsumerWidget {
  const NeoHrisMobileApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(appRouterProvider);

    return MaterialApp.router(
      title: 'Neo HRIS',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        colorSchemeSeed: const Color(0xFF2E5AAC),
        useMaterial3: true,
      ),
      routerConfig: router,
    );
  }
}
