import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/providers.dart';

class ProfilePage extends ConsumerStatefulWidget {
  const ProfilePage({super.key});

  @override
  ConsumerState<ProfilePage> createState() => _ProfilePageState();
}

class _ProfilePageState extends ConsumerState<ProfilePage> {
  Map<String, dynamic>? _location;
  List<Map<String, dynamic>> _contacts = <Map<String, dynamic>>[];
  String? _message;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    final principal = ref.read(authControllerProvider).principal;
    final employee = principal?['employee'] as Map<String, dynamic>?;
    if (employee == null) {
      return;
    }
    try {
      final dio = ref.read(apiClientProvider).dio;
      final detail = await dio.get<Map<String, dynamic>>('/employees/${employee['id']}');
      final locationId = detail.data!['work_location_id'] as String?;
      final contacts = await dio.get<List<dynamic>>(
        '/employees/${employee['id']}/emergency-contacts',
      );
      Map<String, dynamic>? location;
      if (locationId != null) {
        final response = await dio.get<Map<String, dynamic>>('/work-locations/$locationId');
        location = response.data;
      }
      if (mounted) {
        setState(() {
          _location = location;
          _contacts = contacts.data!.cast<Map<String, dynamic>>();
        });
      }
    } catch (error) {
      if (mounted) {
        setState(() => _message = error.toString());
      }
    }
  }

  Future<void> _logout() async {
    await ref.read(authControllerProvider.notifier).logout();
    if (mounted) {
      context.go('/login');
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authControllerProvider);
    final principal = auth.principal;
    final employee = principal?['employee'] as Map<String, dynamic>?;

    return Scaffold(
      appBar: AppBar(title: const Text('Profil')),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: <Widget>[
            Text(
              employee?['full_name'] as String? ?? 'Karyawan',
              style: Theme.of(context).textTheme.titleLarge,
            ),
            Text(employee?['employee_no'] as String? ?? ''),
            const SizedBox(height: 8),
            Text('Peran: ${principal?['role'] ?? '—'}'),
            const SizedBox(height: 16),
            Card(
              child: ListTile(
                leading: const Icon(Icons.location_on),
                title: const Text('Lokasi kerja'),
                subtitle: Text(_location == null
                    ? 'Tidak ada lokasi kerja tertaut'
                    : '${_location!['name']} · ${_location!['timezone']}'),
              ),
            ),
            Card(
              child: Column(
                children: <Widget>[
                  const ListTile(
                    leading: Icon(Icons.contacts),
                    title: Text('Kontak darurat'),
                  ),
                  if (_contacts.isEmpty)
                    const Padding(
                      padding: EdgeInsets.only(bottom: 12),
                      child: Text('Belum ada kontak darurat.'),
                    )
                  else
                    ..._contacts.map(
                      (contact) => ListTile(
                        dense: true,
                        title: Text(contact['name'] as String),
                        subtitle: Text(
                          '${contact['phone']}${contact['relationship'] != null ? ' · ${contact['relationship']}' : ''}',
                        ),
                      ),
                    ),
                ],
              ),
            ),
            if (_message != null)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 8),
                child: Text(_message!),
              ),
            const SizedBox(height: 8),
            OutlinedButton(
              onPressed: () => context.go('/change-password'),
              child: const Text('Ubah password'),
            ),
            const SizedBox(height: 8),
            FilledButton.tonal(
              onPressed: _logout,
              child: const Text('Keluar'),
            ),
          ],
        ),
      ),
    );
  }
}
