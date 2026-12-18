import 'package:flutter/material.dart';

/// Home screen shell with the clock-in/clock-out action.
///
/// The button does not capture GPS or call the API yet; the attendance flow is
/// wired once the API contract and location handling are implemented.
class HomePage extends StatelessWidget {
  const HomePage({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Beranda')),
      body: SafeArea(
        child: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text('Today'),
              const SizedBox(height: 24),
              FilledButton.icon(
                onPressed: () {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(
                      content: Text('Clock action is not wired yet.'),
                    ),
                  );
                },
                icon: const Icon(Icons.login),
                label: const Text('Clock in / out'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
