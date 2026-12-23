import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/providers.dart';

class LeavePage extends ConsumerStatefulWidget {
  const LeavePage({super.key});

  @override
  ConsumerState<LeavePage> createState() => _LeavePageState();
}

class _LeavePageState extends ConsumerState<LeavePage> {
  List<Map<String, dynamic>> _types = <Map<String, dynamic>>[];
  List<Map<String, dynamic>> _balances = <Map<String, dynamic>>[];
  List<Map<String, dynamic>> _requests = <Map<String, dynamic>>[];
  String? _leaveTypeId;
  DateTime? _start;
  DateTime? _end;
  bool _busy = false;
  String? _message;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    try {
      final dio = ref.read(apiClientProvider).dio;
      final results = await Future.wait(<Future<dynamic>>[
        dio.get<Map<String, dynamic>>('/leave/types'),
        dio.get<Map<String, dynamic>>('/leave/balances'),
        dio.get<Map<String, dynamic>>('/leave/requests', queryParameters: <String, dynamic>{'limit': 50}),
      ]);
      if (!mounted) {
        return;
      }
      setState(() {
        _types = (results[0].data['data'] as List<dynamic>).cast<Map<String, dynamic>>();
        _balances = (results[1].data['data'] as List<dynamic>).cast<Map<String, dynamic>>();
        _requests = (results[2].data['data'] as List<dynamic>).cast<Map<String, dynamic>>();
      });
    } catch (error) {
      if (mounted) {
        setState(() => _message = error.toString());
      }
    }
  }

  String _date(DateTime value) =>
      '${value.year.toString().padLeft(4, '0')}-${value.month.toString().padLeft(2, '0')}-${value.day.toString().padLeft(2, '0')}';

  Future<void> _pickDate({required bool isStart}) async {
    final picked = await showDatePicker(
      context: context,
      initialDate: DateTime.now(),
      firstDate: DateTime(2020),
      lastDate: DateTime(2100),
    );
    if (picked != null) {
      setState(() {
        if (isStart) {
          _start = picked;
        } else {
          _end = picked;
        }
      });
    }
  }

  Future<void> _submit() async {
    if (_leaveTypeId == null || _start == null || _end == null) {
      setState(() => _message = 'Lengkapi jenis dan tanggal cuti.');
      return;
    }
    setState(() {
      _busy = true;
      _message = null;
    });
    try {
      await ref.read(apiClientProvider).dio.post<Map<String, dynamic>>(
        '/leave/requests',
        data: <String, dynamic>{
          'leave_type_id': _leaveTypeId,
          'start_date': _date(_start!),
          'end_date': _date(_end!),
        },
      );
      setState(() {
        _leaveTypeId = null;
        _start = null;
        _end = null;
        _message = 'Pengajuan cuti dikirim.';
      });
      await _load();
    } catch (error) {
      setState(() => _message = error.toString());
    } finally {
      if (mounted) {
        setState(() => _busy = false);
      }
    }
  }

  Future<void> _cancel(String id) async {
    try {
      await ref.read(apiClientProvider).dio.post<Map<String, dynamic>>(
        '/leave/requests/$id/cancel',
        data: <String, dynamic>{},
      );
      await _load();
    } catch (error) {
      setState(() => _message = error.toString());
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Cuti')),
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: _load,
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: <Widget>[
              Text('Saldo', style: Theme.of(context).textTheme.titleMedium),
              const SizedBox(height: 8),
              if (_balances.isEmpty)
                const Text('Belum ada saldo cuti.')
              else
                ..._balances.map(
                  (balance) => ListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text('${(balance['leave_type'] as Map<String, dynamic>?)?['name'] ?? 'Cuti'}'),
                    subtitle: Text('Tahun ${balance['leave_year']}'),
                    trailing: Text('Tersedia ${balance['available_days']}'),
                  ),
                ),
              const Divider(height: 32),
              Text('Ajukan cuti', style: Theme.of(context).textTheme.titleMedium),
              const SizedBox(height: 8),
              DropdownButtonFormField<String>(
                value: _leaveTypeId,
                decoration: const InputDecoration(labelText: 'Jenis cuti'),
                items: _types
                    .where((type) => type['is_active'] == true)
                    .map(
                      (type) => DropdownMenuItem<String>(
                        value: type['id'] as String,
                        child: Text(type['name'] as String),
                      ),
                    )
                    .toList(),
                onChanged: (value) => setState(() => _leaveTypeId = value),
              ),
              const SizedBox(height: 12),
              Row(
                children: <Widget>[
                  Expanded(
                    child: OutlinedButton(
                      onPressed: () => _pickDate(isStart: true),
                      child: Text(_start == null ? 'Tanggal mulai' : _date(_start!)),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: OutlinedButton(
                      onPressed: () => _pickDate(isStart: false),
                      child: Text(_end == null ? 'Tanggal selesai' : _date(_end!)),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              FilledButton(
                onPressed: _busy ? null : _submit,
                child: Text(_busy ? 'Mengirim…' : 'Kirim pengajuan'),
              ),
              if (_message != null)
                Padding(
                  padding: const EdgeInsets.only(top: 12),
                  child: Text(_message!),
                ),
              const Divider(height: 32),
              Text('Riwayat', style: Theme.of(context).textTheme.titleMedium),
              const SizedBox(height: 8),
              if (_requests.isEmpty)
                const Text('Belum ada pengajuan.')
              else
                ..._requests.map(
                  (request) => ListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text('${request['start_date']} → ${request['end_date']}'),
                    subtitle: Text('${request['working_days']} hari kerja · ${request['status']}'),
                    trailing: request['status'] == 'PENDING'
                        ? IconButton(
                            onPressed: () => _cancel(request['id'] as String),
                            icon: const Icon(Icons.close),
                            tooltip: 'Batalkan',
                          )
                        : null,
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
