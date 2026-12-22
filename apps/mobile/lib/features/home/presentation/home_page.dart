import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';
import 'package:go_router/go_router.dart';

import '../../../core/providers.dart';

class HomePage extends ConsumerStatefulWidget {
  const HomePage({super.key});

  @override
  ConsumerState<HomePage> createState() => _HomePageState();
}

class _HomePageState extends ConsumerState<HomePage> {
  bool _busy = false;
  String? _message;
  List<Map<String, dynamic>> _events = <Map<String, dynamic>>[];
  String? _pendingKey;
  String? _pendingType;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _loadEvents());
  }

  Future<void> _loadEvents() async {
    try {
      final response = await ref
          .read(apiClientProvider)
          .dio
          .get<Map<String, dynamic>>('/attendance/events', queryParameters: {'limit': 10});
      final data = (response.data!['data'] as List<dynamic>).cast<Map<String, dynamic>>();
      if (mounted) {
        setState(() => _events = data);
      }
    } catch (_) {
      // Keep the previous list; the clock result message stays authoritative.
    }
  }

  /// One idempotency key per logical operation; reused across retries.
  String _keyFor(String type) {
    if (_pendingKey != null && _pendingType == type) {
      return _pendingKey!;
    }
    _pendingKey = '$type-${DateTime.now().microsecondsSinceEpoch}';
    _pendingType = type;
    return _pendingKey!;
  }

  Future<void> _clock(String type) async {
    setState(() {
      _busy = true;
      _message = null;
    });
    try {
      var permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
      }
      if (permission == LocationPermission.denied ||
          permission == LocationPermission.deniedForever) {
        throw Exception('Izin lokasi diperlukan untuk mencatat kehadiran.');
      }

      final position = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(accuracy: LocationAccuracy.high),
      );
      final key = _keyFor(type);
      final response = await ref.read(apiClientProvider).dio.post<Map<String, dynamic>>(
            type == 'IN' ? '/attendance/clock-in' : '/attendance/clock-out',
            data: <String, dynamic>{
              'latitude': position.latitude,
              'longitude': position.longitude,
              'accuracy_m': position.accuracy,
            },
            options: Options(headers: <String, String>{'Idempotency-Key': key}),
          );

      _pendingKey = null;
      _pendingType = null;
      setState(() {
        _message =
            'Kehadiran ${response.data!['type']} tercatat pada ${response.data!['occurred_at']}.';
      });
      await _loadEvents();
    } catch (error) {
      if (error is DioException && error.response?.data is Map<String, dynamic>) {
        final problem = error.response!.data as Map<String, dynamic>;
        setState(() => _message = (problem['detail'] as String?) ?? 'Permintaan ditolak.');
      } else {
        setState(() => _message = error.toString());
      }
    } finally {
      if (mounted) {
        setState(() => _busy = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final principal = ref.watch(authControllerProvider).principal;
    final employee = principal?['employee'] as Map<String, dynamic>?;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Beranda'),
        actions: <Widget>[
          IconButton(
            onPressed: () => context.go('/leave'),
            icon: const Icon(Icons.event_available),
            tooltip: 'Cuti',
          ),
          IconButton(
            onPressed: () => context.go('/profile'),
            icon: const Icon(Icons.person),
            tooltip: 'Profil',
          ),
        ],
      ),
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: _loadEvents,
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: <Widget>[
              Text(
                'Halo, ${employee?['full_name'] ?? 'Karyawan'}',
                style: Theme.of(context).textTheme.titleLarge,
              ),
              const SizedBox(height: 4),
              Text(
                'Kehadiran hari ini',
                style: Theme.of(context).textTheme.bodyMedium,
              ),
              const SizedBox(height: 16),
              Row(
                children: <Widget>[
                  Expanded(
                    child: FilledButton.icon(
                      onPressed: _busy ? null : () => _clock('IN'),
                      icon: const Icon(Icons.login),
                      label: const Text('Clock in'),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: _busy ? null : () => _clock('OUT'),
                      icon: const Icon(Icons.logout),
                      label: const Text('Clock out'),
                    ),
                  ),
                ],
              ),
              if (_busy) const Padding(
                padding: EdgeInsets.only(top: 12),
                child: LinearProgressIndicator(),
              ),
              if (_message != null)
                Padding(
                  padding: const EdgeInsets.only(top: 12),
                  child: Text(_message!),
                ),
              const SizedBox(height: 24),
              Text('Riwayat terakhir', style: Theme.of(context).textTheme.titleMedium),
              const SizedBox(height: 8),
              if (_events.isEmpty)
                const Text('Belum ada event kehadiran.')
              else
                ..._events.map(
                  (event) => ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: Icon(event['type'] == 'IN' ? Icons.login : Icons.logout),
                    title: Text('${event['type']}'),
                    subtitle: Text('${event['occurred_at']}'),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
