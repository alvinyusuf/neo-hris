import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/providers.dart';

class ChangePasswordPage extends ConsumerStatefulWidget {
  const ChangePasswordPage({super.key});

  @override
  ConsumerState<ChangePasswordPage> createState() => _ChangePasswordPageState();
}

class _ChangePasswordPageState extends ConsumerState<ChangePasswordPage> {
  final _formKey = GlobalKey<FormState>();
  final _currentController = TextEditingController();
  final _newController = TextEditingController();
  final _confirmController = TextEditingController();
  bool _pending = false;

  @override
  void dispose() {
    _currentController.dispose();
    _newController.dispose();
    _confirmController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) {
      return;
    }
    if (_newController.text != _confirmController.text) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Konfirmasi password tidak cocok.')),
      );
      return;
    }
    setState(() => _pending = true);
    final ok = await ref.read(authControllerProvider.notifier).changePassword(
          currentPassword: _currentController.text,
          newPassword: _newController.text,
        );
    if (!mounted) {
      return;
    }
    setState(() => _pending = false);
    if (ok) {
      context.go('/home');
    } else {
      final error = ref.read(authControllerProvider).error ?? 'Gagal mengubah password.';
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error)));
    }
  }

  @override
  Widget build(BuildContext context) {
    final mustChange = ref.watch(authControllerProvider).mustChangePassword;
    return Scaffold(
      appBar: AppBar(title: const Text('Ubah password')),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: Form(
            key: _formKey,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (mustChange)
                  const Padding(
                    padding: EdgeInsets.only(bottom: 16),
                    child: Text('Password wajib diganti sebelum melanjutkan.'),
                  ),
                TextFormField(
                  controller: _currentController,
                  obscureText: true,
                  decoration: const InputDecoration(labelText: 'Password saat ini'),
                  validator: (value) => (value == null || value.isEmpty) ? 'Wajib diisi' : null,
                ),
                const SizedBox(height: 16),
                TextFormField(
                  controller: _newController,
                  obscureText: true,
                  decoration: const InputDecoration(
                    labelText: 'Password baru',
                    helperText: 'Minimal 12 karakter.',
                  ),
                  validator: (value) =>
                      (value == null || value.length < 12) ? 'Minimal 12 karakter' : null,
                ),
                const SizedBox(height: 16),
                TextFormField(
                  controller: _confirmController,
                  obscureText: true,
                  decoration: const InputDecoration(labelText: 'Konfirmasi password baru'),
                  validator: (value) => (value == null || value.isEmpty) ? 'Wajib diisi' : null,
                ),
                const SizedBox(height: 24),
                FilledButton(
                  onPressed: _pending ? null : _submit,
                  child: Text(_pending ? 'Menyimpan…' : 'Simpan password'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
