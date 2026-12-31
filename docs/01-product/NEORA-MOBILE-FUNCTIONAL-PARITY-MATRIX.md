---
id: MATRIX-NEORA-MOBILE-001
type: test-report
status: approved
owner: BA
created: 2026-12-31
updated: 2026-12-31
tags: [neora, mobile, ess, ux, parity]
---

# Matriks Paritas Fungsional Mobile ESS

Founder menerima MOB-PAR-001 sampai MOB-PAR-017 sebagai inventaris acuan kerja, termasuk role, permission, scope, API, dependensi perangkat, keadaan interaksi, dan klasifikasi bukti. **MOB-PAR-001 — Welcome tetap REFERENCE ONLY.** Cakupan penerimaan mengikuti [[TASK-UX-002#Penutupan founder]].

## Tujuan dan cara membaca

Baseline `e37e8b63d86b6df4761084ee75927d20eaaf4a4e` diperiksa secara statis. Setiap ID menggabungkan satu baris pemetaan fungsi dan satu baris bukti, state, platform, serta batas desain. Path Flutter relatif ke `apps/mobile/lib/`. Seluruh API di bawah relatif ke base API, memakai transport Mobile yang dipilih klien dan bearer jika rute terlindung. Role pengguna utama adalah Employee; kewenangan aktual tetap ditentukan principal dan backend. Untuk nama izin, lihat `apps/api/src/modules/sys/auth/permissions.ts`; API dan policy mengikuti [[API-CONTRACT]], OpenAPI dan [[DECISION-REGISTER]].

## Pemetaan fungsi, source dan aturan

| ID dan modul | Surface, entry dan sumber | Aktor, permission dan prasyarat | Tindakan, hasil teramati, API dan aturan |
|---|---|---|---|
| MOB-PAR-001 · SYS | Welcome pada referensi V3; `routing/app_router.dart` | Calon pengguna tanpa sesi; izin N/A | Tidak ada rute Welcome atau aksi Mulai. Entry aktual `/login` setelah bootstrap; tidak ada endpoint onboarding publik yang dipanggil layar tersebut. |
| MOB-PAR-002 · SYS | Startup dan pemulihan manual `/login`; `main.dart`, `routing/app_router.dart`, `AuthController.bootstrap`, `LoginPage._restoreSession` | Perangkat mulai atau ulang buka sesi; token refresh tersimpan bila ada | Bootstrap sebelum `runApp`; POST `/auth/refresh` dengan token JSON dan GET `/auth/me` bila sesi dapat dipulihkan. Kosong/terminal menuju Login; 503 sementara mempertahankan kredensial dan menawarkan coba ulang; sesi wajib ganti password menuju route khusus. |
| MOB-PAR-003 · SYS | `/login`; `features/auth/presentation/login_page.dart`, `AuthController.login`, `AuthApi.login` | Publik, tiga input wajib dan perusahaan/akun valid | Isi kode perusahaan/email/password dan kirim POST `/auth/login` (D-049). Kata sandi selalu tersamar. Sesi normal memuat `/auth/me` lalu Home; flag wajib menuju perubahan password tanpa memuat principal normal. Backend menangani throttle, lockout dan penolakan kredensial. |
| MOB-PAR-004 · SYS | Selama request terlindung; `core/network/api_client.dart`, `AuthController.refreshAccessToken`/`handleUnauthorized` | Principal aktif; refresh hanya pada kondisi sesi/token yang relevan | Pada expiry yang dikenali, POST `/auth/refresh`, koordinasikan satu refresh per generasi, pakai successor dan retry sesuai alur. Respons lama tidak boleh mengganti/menghapus sesi baru. 503 diteruskan tanpa terminal logout, denial terminal mengakhiri sesi yang terkait. D-057 berlaku. |
| MOB-PAR-005 · SYS | `/change-password` wajib; `ChangePasswordPage._submit`, `AuthController.changePassword`, router | Sesi terbatas dengan `must_change_password` | Isi password lama, baru, konfirmasi; POST `/auth/change-password`, kemudian GET `/auth/me` dan Home saat berhasil. Form memeriksa kelengkapan, panjang password baru dan konfirmasi; backend menegakkan policy dan D-034. |
| MOB-PAR-006 · SYS | `/profile` → `/change-password`; `ProfilePage`, `ChangePasswordPage` | Sesi aktif, akses profil | Aksi Ubah password memakai form dan API yang sama, kembali ke Home saat berhasil. Perubahan password dengan sesi berbeda dari reset admin atau lupa password; kedua kemampuan terakhir tidak ada di UI ESS. |
| MOB-PAR-007 · SYS/EMP | `/home`; `features/home/presentation/home_page.dart`, `appRouterProvider` | Principal sesi normal; nama dari Employee link bila tersedia | Baca sapaan principal; ikon AppBar menuju `/leave` dan `/profile` dengan `context.go`. Tidak ada bottom nav atau hak API tambahan dari navigasi. Router menjaga redirect Login/Home/password wajib. |
| MOB-PAR-008 · ATT | `/home`; `HomePage._clock`, Geolocator dan manifest Android | Aksi clock, izin Android dan fix; kirim hanya jika lokasi diperoleh | Cek izin, minta izin bila denied, tangani denied atau deniedForever, lalu minta posisi high accuracy. Belum ada panggilan API pada langkah perolehan fix. FINE/COARSE terdaftar; keputusan izin dan ketepatan ada pada Android/plugin. |
| MOB-PAR-009 · ATT | `/home`; `HomePage._clock`/`_keyFor`, `apiClientProvider` | `attendance_event:clock:self`, Employee tertaut, lokasi dan fix | IN/OUT POST `/attendance/clock-in` atau `/attendance/clock-out` dengan latitude, longitude, accuracy dan header idempotensi. Key tipe yang sama digunakan ulang dalam state jika belum sukses, dibersihkan setelah sukses. ATT menentukan geofence, quality gate, zona (D-055), timestamp (D-056), dan idempotensi. |
| MOB-PAR-010 · ATT | `/home`; `HomePage._loadEvents` | `attendance_event:read:self`, data terkait principal | GET `/attendance/events?limit=10` saat membuka Home, pull-to-refresh dan setelah clock sukses. Tampilkan tipe dan `occurred_at` mentah, tanpa panggilan `/attendance/days` atau penghitungan summary. |
| MOB-PAR-011 · LEV | `/leave`; `LeavePage._load` dan pemilih jenis | Sesi aktif; izin baca tipe dan saldo self untuk Employee | GET `/leave/types`, `/leave/balances` dan `/leave/requests?limit=50` bersamaan. Jenis aktif untuk pengajuan; saldo tersedia berasal dari server. Client tidak menghitung ulang reservasi D-007/D-018. |
| MOB-PAR-012 · LEV | `/leave`; `LeavePage._pickDate`/`_date`/`_submit` | `leave_request:create`; link Employee serta tipe dan dua tanggal dipilih | Date picker Material 2020–2100; bentuk tanggal kalender `YYYY-MM-DD`, periksa field wajib; POST `/leave/requests`. Tidak ada input alasan opsional pada UI. Backend menguji rentang, hari kerja, overlap, saldo dan reservasi. |
| MOB-PAR-013 · LEV | `/leave`; `LeavePage._load` dan ListTile | `leave_request:read:own` untuk Employee | Baca daftar pertama maksimal 50 item dengan tanggal, hari kerja dan status. Reload melalui pull-to-refresh, masuk ulang atau mutasi sukses; tanpa route detail atau load-more. Manager approval berjalan di Web. |
| MOB-PAR-014 · LEV | `/leave`; `LeavePage._cancel` | Tombol visual untuk PENDING; `leave_request:cancel:own` dan ownership server untuk Employee | POST `/leave/requests/{id}/cancel` body kosong, reload saldo/riwayat; tanpa approval/reject/cancel-approved pada ESS. D-024 mengenai pembatalan approved tidak menjadi aksi baru di Mobile. |
| MOB-PAR-015 · EMP | `/profile`; `ProfilePage.build`, principal dari AuthController | Sesi aktif, identitas Employee bila tertaut | Tampilkan nama, NIP dan role dari principal; tidak memanggil mutasi. Perusahaan, departemen, status kerja atau edit informasi akun tidak menjadi field profil teramati. |
| MOB-PAR-016 · EMP/ORG | `/profile`; `ProfilePage._load` | Employee terkait, `employee:read:own` dan lokasi assigned jika ada | GET `/employees/{id}`, `/employees/{id}/emergency-contacts`, opsional `/work-locations/{id}` dari detail. Tampilkan lokasi/nama zona dan kontak read-only; akses lokasi detail dibatasi ke lokasi yang ditetapkan untuk ESS. |
| MOB-PAR-017 · SYS | `/profile`; `ProfilePage._logout`, `AuthController.logout` | Sesi lokal; bearer bila tersedia | Keluar mengakhiri state lokal, menghapus penyimpanan sesi dan mencoba POST `/auth/logout` untuk mencabut family asal; penanganan expiry dibatasi scope sesi. UI menuju Login, yang tidak membuktikan server berhasil jika offline. |

## State, platform, bukti dan batas desain per ID

**S** = SOURCE VERIFIED, **T** = EXISTING AUTOMATED TEST, **P** = HISTORICAL AUTOMATED PASS pada cakupan yang disebut, **U** = EXISTING UAT EVIDENCE, **D** = HISTORICAL PHYSICAL-DEVICE PASS, **R** = RUNTIME VERIFICATION REQUIRED, **B** = BLOCKED POLICY DECISION, **NI** = NOT IMPLEMENTED, **NA** = NOT APPLICABLE. Historis UAT dan perangkat QA mengikuti [[TASK-UAT-001#Step record]] dan [[TASK-QA-001#Final physical Android acceptance]]. Seluruh TC mempertahankan klasifikasi di [[QA-SCENARIO-TRACEABILITY]]. T hanya membuktikan keberadaan tes; pekerjaan ini tidak menjalankannya.

| ID | State dan dependency platform | Bukti dan klasifikasi | V3, constraint, dan keputusan/gap |
|---|---|---|---|
| MOB-PAR-001 | Welcome/Mulai dan onboarding tidak ada; platform launch window bukan layar tersebut. | S/NI; test Welcome N/A. | Welcome REFERENCE ONLY; pertahankan gate startup. Keputusan konten dan aksi Welcome terpisah, MOB-GAP-001. |
| MOB-PAR-002 | Bootstrap menunggu secure storage/API; login muncul tanpa sesi, retry pada status sementara; manfaat persistensi pada perangkat perlu diuji. | S/T/P `test/auth_controller_test.dart:96` (simulasi 503); R restart perangkat dan state pulih lengkap. | Login PARTIALLY REPRESENTED untuk recovery; pertahankan kredensial saat gangguan sementara. MOB-GAP-002/007. |
| MOB-PAR-003 | Field, kirim disable saat pending, snackbar error; SafeArea/scroll dan keyboard native. Tidak ada toggle visibilitas. | S/T/P `test/auth_controller_test.dart:154,171`; U #6; D TC-MOB-001; R lockout/throttle dan keyboard fisik menyeluruh. | Login IMPLEMENTED WITH PRESENTATION DIFFERENCES. Jaga field, masking, dan feedback generik tanpa memperluas reset; MOB-GAP-002. |
| MOB-PAR-004 | Memori bearer, refresh secure storage, retry dan invalidasi; gangguan jaringan sementara, expiry atau revocation. | S/T/P `test/api_client_test.dart:41,78,113,138,178`, `test/auth_controller_test.dart:133`; R pemulihan perangkat lintas lifecycle. | Recovery internal ABSENT FROM REFERENCE; pertahankan scope generasi dan semantik 503; MOB-GAP-002/007. |
| MOB-PAR-005 | Tiga field tersamar, pesan ketidakcocokan, pending dan snackbar; scroll/keyboard. | S/T/P auth E2E untuk gate dan pencabutan family; U #6–7, D TC-MOB-001. | Ubah password IMPLEMENTED WITH PRESENTATION DIFFERENCES; preserve gate. Tidak ada keputusan baru. |
| MOB-PAR-006 | Form yang sama, masuk sukarela dari Profil; kegagalan/redirect ketika selesai. | S/T; `integration_test/auth_flow_test.dart` ada, eksekusi integrasi pada CI baseline tidak dibuktikan. R alur sukarela pada perangkat. | Kontrol Profil dan form ada dalam V3; pertahankan beda ganti password dan reset. |
| MOB-PAR-007 | AppBar, identitas fallback, selected state bottom nav tidak ada; Back default router/platform belum diuji. | S/U #7 dan #10 untuk perpindahan alur; R Back, seleksi dan resume. | Home PARTIALLY REPRESENTED; bottom nav REFERENCE ONLY, MOB-GAP-001/007. |
| MOB-PAR-008 | Prompt OS saat diperlukan; denied dan deniedForever satu pesan. Acquisition accuracy high tidak menjamin pilihan precise, tidak ada jalur khusus Settings/timeout/service mati. | S/D Precise pada 2026-12-30; R denied, permanent, approximate, mati dan timeout; TC-MOB-003/008 NOT RUN. | Prompt dan pemulihan ABSENT FROM REFERENCE; jaga Android prompt serta granularity. MOB-GAP-003. |
| MOB-PAR-009 | Kedua tombol nonaktif saat sibuk; progress, hasil server atau error; fix baru saat pemanggilan ulang; memori key tidak dijamin lintas route/restart. | S/U #8; D TC-MOB-001/002; P backend geofence/accuracy/idempotensi pada cakupannya. B TC-ATT-018/013; R TC-MOB-006 NOT RUN untuk kriteria penuh. | Home PARTIALLY REPRESENTED; pertahankan server authority, outcome dan idempotensi. MOB-GAP-004. Kebijakan radius/OUT/event berulang menunggu founder. |
| MOB-PAR-010 | Riwayat tampak kosong jika awal/tiada data; gagal fetch mempertahankan daftar sebelumnya tanpa pesan khusus; ListView dan pull-to-refresh. | S/U #8–9 membuktikan event dan proyeksi Web, bukan seluruh state riwayat Android; R detail gagal/refresh. | Riwayat V3 terkait; jam harian ilustratif bukan summary Mobile. MOB-GAP-004. |
| MOB-PAR-011 | List saldo, tersedia dan kosong; permintaan paralel, kegagalan level layar, tanpa loading awal terpisah yang jelas. | S/U #10/12; D TC-MOB-004/005 pada status dan available; R gagal parsial. | Leave PARTIALLY REPRESENTED; pertahankan semantik saldo server dan reservasi. |
| MOB-PAR-012 | Pilih tanggal native, cancel picker, error wajib, busy saat kirim, reset dan refresh sukses; penolakan dari backend. | S/U #10; D TC-MOB-004; P API rentang/overlap tertentu TC-LEV-003; TC-LEV-002 tetap NOT RUN untuk kriteria penuh. | Cuti IMPLEMENTED WITH PRESENTATION DIFFERENCES untuk pengajuan; jaga tanggal lokal dan feedback. |
| MOB-PAR-013 | Riwayat kosong/berisi, status teks, refresh manual/masuk ulang; tidak ada approval di UI. | S/U #10/12; D TC-MOB-004/005; R pagination dan kondisi gagal/empty di perangkat. | Cuti PARTIALLY REPRESENTED; jangan menyiratkan full history atau role admin. |
| MOB-PAR-014 | Batalkan langsung dari baris tanpa dialog/busy terpisah; reload pada sukses, pesan gagal. | S/T/P cakupan parsial backend `leave.e2e-spec.ts:263`; TC-LEV-005/009/010 tetap NOT RUN penuh; R UI Mobile. B TC-LEV-033 hanya untuk approved, bukan PENDING own. | Cuti menampilkan Batal; bedakan status dan scope. MOB-GAP-005; tanggal efektif approved tetap di luar aksi Mobile. |
| MOB-PAR-015 | Fallback nama/peran dan NIP kosong jika data Employee tidak tersedia; read-only. | S/D identitas sintetis cocok pada perjalanan QA; R field parsial lain. | Profil IMPLEMENTED WITH PRESENTATION DIFFERENCES. Pertahankan principal dan keterbacaan nama/NIP/role. |
| MOB-PAR-016 | Kontak dan lokasi memakai default kosong sebelum hasil, dapat gagal bersama; tanpa retry dedicated. | S/T API `emp.e2e-spec.ts:478` dan `attendance.e2e-spec.ts:536` untuk scope lokasi; R variasi tampilan kontak/lokasi per perangkat. | Profil PARTIALLY REPRESENTED; tampilkan state data tanpa memperluas scope. MOB-GAP-006. |
| MOB-PAR-017 | Aksi Keluar langsung; clear lokal dan hasil revokasi backend berbeda ketika jaringan gagal. Secure storage dan router terkait. | S/T/P `test/auth_controller_test.dart:182,193` serta F-11; D logout 204 dan keluarga direvoke dalam QA 2026-12-30; TC-MOB-007 tetap NOT RUN lengkap. | Profil menampilkan Keluar; pertahankan clear lokal dan semantik family. R logout offline/back/restart. |

## Acuan dan batas hasil

[[TASK-UX-002]] · [[NEORA-MOBILE-FUNCTIONAL-PARITY-AUDIT]] · [[NEORA-MOBILE-REDESIGN-CONSTRAINTS]] · [[NEORA-WEB-FUNCTIONAL-PARITY-MATRIX]] · [[MOBILE-ARCHITECTURE]] · [[AUTHENTICATION-ARCHITECTURE]] · [[PERMISSION-MATRIX]] · [[SRS-ATTENDANCE]] · [[SRS-LEAVE]] · [[SRS-EMPLOYEE]]

## Riwayat perubahan

| Tanggal | Perubahan | Penulis |
|---|---|---|
| 2026-12-31 | Menyusun 17 pemetaan fungsi dan bukti dari sumber Mobile serta temuan BA, SA dan QA. | orchestrator |
| 2026-12-31 | Mencatat penerimaan founder atas 17 entri dan klasifikasi bukti yang ada. | orchestrator |
