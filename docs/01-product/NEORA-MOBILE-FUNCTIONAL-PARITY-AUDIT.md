---
id: AUDIT-NEORA-MOBILE-001
type: product-brief
status: approved
owner: orchestrator
created: 2026-12-31
updated: 2026-12-31
tags: [neora, mobile, ess, ux, parity]
---

# Audit Paritas Fungsional Mobile ESS Neora

Founder menerima audit ini sebagai acuan kerja paritas fungsional Mobile Neora, termasuk inventaris layar, perbandingan Web, pemetaan V3, dan klasifikasi bukti. Cakupan penerimaan tercatat di [[TASK-UX-002#Penutupan founder]]. Verifikasi perangkat menyeluruh, kesiapan produksi, dan persetujuan implementasi berada di luar penerimaan ini.

## Tujuan, cakupan, dan bukti

**MVP FIRST — REFINEMENT LATER.** UX-01B menginventarisasi Android ESS milik Neora sebelum fondasi NDS. Pemeriksaan menggunakan sumber Flutter dan backend pada `e37e8b63d86b6df4761084ee75927d20eaaf4a4e`, merge [PR #5](https://github.com/alvinyusuf/neo-hris/pull/5). Lookup exact-SHA push [Actions 52916162592](https://github.com/alvinyusuf/neo-hris/actions/runs/52916162592) menemukan empat job sukses. Ini bukti CI historis untuk commit baseline. Audit ini tidak menjalankan aplikasi, emulator, perangkat, atau tes baru.

[[NEORA-MOBILE-FUNCTIONAL-PARITY-MATRIX]] merupakan inventaris tindakan dan bukti per ID. [[NEORA-MOBILE-REDESIGN-CONSTRAINTS]] mencatat pemetaan enam panel dari `assets/brand/neora/references/neora-android-ess-v3.png`, batas desain, dan kandidat NDS. PNG kanonis diperiksa langsung. Node, interaksi, dan token asli Figma tidak diperiksa. D-059–D-064, Android ESS V3, palet V0.2, target WCAG 2.2 AA, dan urutan penyempurnaan Web-first tetap berlaku.

## Pengguna dan inventaris layar

Pengguna utama adalah Employee yang terkait dengan data karyawan tenant. Login memuat principal yang diterbitkan backend. Rute ESS tidak mendefinisikan role grant baru, dan tidak menambahkan workflow approval atau administrasi dari Web.

| Rute | Widget di `apps/mobile/lib/features` | Fungsi dan masuk |
|---|---|---|
| `/login` | `auth/presentation/login_page.dart` · `LoginPage` | Tujuan awal tanpa sesi. Input kode perusahaan, email, password, dan pemulihan sesi jika tersedia. |
| `/change-password` | `auth/presentation/change_password_page.dart` · `ChangePasswordPage` | Redirect wajib apabila sesi memiliki flag, atau aksi sukarela dari Profil. |
| `/home` | `home/presentation/home_page.dart` · `HomePage` | Masuk setelah auth, sapa Employee, GPS IN/OUT, daftar maksimal 10 event, pull-to-refresh, tautan ikon Cuti dan Profil. |
| `/leave` | `leave/presentation/leave_page.dart` · `LeavePage` | Saldo, pemilihan jenis dan tanggal, pengajuan, riwayat, pembatalan PENDING milik sendiri sesuai scope, serta pull-to-refresh. Pembatalan APPROVED tidak tersedia di Mobile. |
| `/profile` | `profile/presentation/profile_page.dart` · `ProfilePage` | Identitas read-only, lokasi/zone, kontak darurat, ubah password, dan logout. |

Lima `GoRoute` di `apps/mobile/lib/routing/app_router.dart` adalah lima layar terimplementasi. Bootstrap di `main.dart` menunggu resolver sesi sebelum `runApp`. Date picker Material pada Cuti dan dialog izin lokasi Android adalah interaksi kondisional, bukan rute. Pengaturan izin sistem, launch window, dan keyboard dikendalikan platform. Baseline memakai ikon AppBar Beranda dan `context.go`. Riwayat kehadiran diwakili daftar event terakhir pada Beranda. Bottom navigation, halaman Welcome, pemulihan password mandiri, detail cuti terpisah, edit profil, dan rute riwayat kehadiran tersendiri tidak terimplementasi.

## Alur prioritas dan dependensi

| Alur | Dependensi dan batas fungsi |
|---|---|
| Startup, login, perubahan password, pemulihan | `appRouterProvider` mengamati `authControllerProvider`. AuthController memakai `AuthGateway`/`AuthApi`, `SecureTokenStore`, dan runtime generasi sesi. `ApiClient` berbasis Dio memakai bearer dan Mobile JSON refresh dengan pemilihan transport sesuai kontrak. D-057 menjaga successor dan jalur gangguan refresh sementara. |
| Beranda, izin Android dan presensi GPS | `HomePage` memegang state lokal dan menggunakan `Geolocator` lalu `apiClientProvider`. Aplikasi mengirim fix dan akurasi, backend ATT memutuskan quality gate, geofence, idempotensi, timestamp, zona waktu, dan proyeksi harian. Keberadaan API harian tidak berarti layar Mobile menampilkannya. |
| Cuti sendiri dan status hasil keputusan | `LeavePage` memakai state lokal dan endpoint LEV lewat Dio. Perhitungan hari kerja, reservasi, kondisi overlap dan saldo, serta otorisasi mutasi berada di backend. Keputusan Manager terjadi di Web pada alur demo yang diterima. |
| Profil dan logout | `ProfilePage` memakai principal dan read-only EMP/ORG serta AuthController untuk logout. Scope lokasi yang ditetapkan tetap terpisah dari daftar administratif. |

AUTH memiliki gateway dan controller tersendiri. Dalam ATT, LEV, dan EMP/ORG, widget memanggil klien API tanpa lapisan repository per fitur yang teramati. `appConfigProvider`, `apiClientProvider`, dan `secureTokenStoreProvider` berasal dari `core/providers.dart`. `pubspec.yaml` dan `main.dart` menunjukkan tema Material 3 yang ada. Dokumen ini tidak menetapkan arsitektur komponen baru.

## Pemetaan lintas platform

| Domain | Mobile | Web | Penilaian |
|---|---|---|---|
| Login dan gate password | MOB-PAR-002/003/005/006 | WEB-PAR-002/003/005 | Prinsip identitas, flag dan validasi sama. Perbedaan layout dan route normal setelah masuk tidak mengubah kontrak. |
| Rotasi, pulih, keluar | MOB-PAR-004/017 | WEB-PAR-003/006 | D-057 dan revokasi berlaku bersama. Penyimpanan aman dan transport JSON Mobile berbeda dari cookie HttpOnly dan CSRF Web. |
| Principal, profil dan lokasi | MOB-PAR-015/016 | WEB-PAR-010/011/013/020 | Nama/NIP dan data sumber selaras, scope Mobile self/assigned. Pengelolaan tenant dan daftar bawahan tidak ikut terbawa ke ESS. |
| GPS dan data kehadiran | MOB-PAR-007–010 | WEB-PAR-007/014 | GPS IN/OUT adalah tindakan Mobile. Waktu server dan semantik zona sama; Web menampilkan proyeksi harian dan identitas sesuai izin yang tidak tersedia sebagai proyeksi tenant pada Mobile. |
| Cuti, saldo, dan riwayat | MOB-PAR-011–014 | WEB-PAR-015–018 | Status dan saldo berasal dari server pada kedua klien. Mobile hanya menawarkan pengajuan dan pembatalan PENDING pada UI. Role dan scope API tetap menentukan izin; aksi approve/reject/approved-cancel merupakan permukaan Web. |
| Shell dan pekerjaan admin | MOB-PAR-001/007/015 | WEB-PAR-004/008/009/012/019–021 | Pola status, form dan navigasi dapat berbagi semantik. Dashboard tenant, provisioning, pengaturan, serta pengelolaan lokasi dan libur tetap spesifik Web. |

## Klasifikasi bukti dan keterbatasan

- **Historis otomatis:** workflow `.github/workflows/ci.yml:278,286` menjalankan `flutter analyze` (analisis statis) dan `flutter test` (suite default). Empat berkas di `apps/mobile/test` memeriksa auth state, controller, klien API dan checkpoint sesi dengan mock. `apps/mobile/integration_test/auth_flow_test.dart` memakai `testWidgets` sebagai tes integrasi perangkat. Eksekusi tes itu atau penerimaan emulator tidak terkonfirmasi oleh CI baseline. Bukti backend E2E menguji transport, izin, validasi, dan write rules dalam cakupannya, bukan UX perangkat.
- **UAT historis:** [[TASK-UAT-001#Step record]] berisi 13/13 langkah untuk skenario 2026-12-23 dengan perangkat Android fisik dan lingkungan penerimaan lokal `neo_hris_e2e`. Langkah Mobile 6–8 dan 10/12 membuktikan login setelah koreksi historis, perubahan password wajib, GPS IN/OUT, submit cuti serta pembacaan status/saldo. Approval Manager terjadi di Web.
- **Perangkat fisik historis:** [[TASK-QA-001#Final physical Android acceptance]] mendokumentasikan 7/7 langkah pada 2026-12-30, SHA `5139359`, Samsung SM-A266B Android 17, APK debug QA terpisah dan lingkungan test lokal sintetis dengan TLS QA. Bukti mencakup lokasi Precise yang diberikan, penolakan luar radius, GPS IN/OUT, status/saldo cuti, dan logout. Hal ini tidak memperluas bukti menjadi izin approximate, semua kondisi akurasi, semua variasi lifecycle, TLS hosted, atau kesiapan produksi.
- **Tetap perlu verifikasi:** Android Back, foreground/resume dan process restart fisik, dialog izin ditolak permanen, layanan lokasi mati, timeout GPS, keyboard/ukuran layar, text scale, TalkBack/fokus, kontras, reduced motion, dan detail recovery lintas kondisi jaringan. TC-MOB-003/006/007/008 tetap NOT RUN. Semua klasifikasi tetap mengikuti [[QA-SCENARIO-TRACEABILITY]].

## Daftar selisih Mobile

MOB-GAP-001 sampai MOB-GAP-007 seluruhnya berstatus **OPEN**. Bukti, klasifikasi, dan implikasi di bawah tetap berlaku. D-049 dan kontrak autentikasi Mobile yang disetujui tetap mengatur login dan transport. D-057 tetap mengatur pemulihan sesi. Remediasi dan adjudikasi kebijakan memerlukan otorisasi terpisah.

| ID | Bukti dan relasi | Klasifikasi dan dampak desain | Tindak lanjut atau keputusan |
|---|---|---|---|
| MOB-GAP-001 | PNG V3 memuat Welcome dan bottom navigation. `app_router.dart` mendaftarkan lima rute, `home_page.dart` memakai ikon AppBar. | Referensi saja atau selisih penyajian; selaras dengan D-060 serta tidak membuktikan penambahan scope. | Founder meninjau apakah Welcome diperlukan pada penyempurnaan terpisah. Pilih pola navigation yang menjaga redirect, parent destination dan akses berbasis sesi. |
| MOB-GAP-002 | [[MOBILE-ARCHITECTURE]] §4.1a menyebut company code opsional. D-049 dan `login_page.dart`/`auth_api.dart` mewajibkannya. §8.2 menyebut opsi header, sementara refresh Mobile aktual memakai JSON. | Selisih dokumen dan implementasi login/sesi. | D-049 dan transport yang disetujui tetap otoritatif. BA/SA dapat mengusulkan perbaikan dokumen secara terpisah. |
| MOB-GAP-003 | `home_page.dart:60–71` menyamakan pesan denied/deniedForever dan meminta fix high accuracy. Penanganan khusus layanan mati, timeout akuisisi dan approximate tidak terlihat. Manifest mendeklarasikan coarse dan fine. OQ-ATT-02 tetap terbuka. | State recovery spesifik tidak terimplementasi atau belum terverifikasi runtime. | Rancang panduan UI dari hasil izin aktual setelah verifikasi perangkat. Founder perlu mengadili copy yang terkait kebijakan akurasi bila aturan tambahan diusulkan. |
| MOB-GAP-004 | `home_page.dart:28–53,72–95` membaca event saja, menyimpan key dalam state widget, dan memuat ulang setelah sukses. [[MOBILE-ARCHITECTURE]] §7 dan §12 menggambarkan rekonsiliasi setelah kegagalan ambigu dan ringkasan harian. | Selisih dokumentasi terhadap jaminan retry dan data Beranda. Riwayat error diam-diam memakai daftar lama; jam ringkasan V3 tidak membuktikan endpoint harian digunakan. Terkait WEB-GAP-02/05. | Pertahankan deduplikasi server dan bukti reuse key dalam satu state. Konfirmasi kebutuhan UI rekonsiliasi atau data harian secara terpisah; hindari jaminan lintas restart. |
| MOB-GAP-005 | `leave_page.dart:193–203` menampilkan aksi pada setiap baris PENDING yang terlihat. Guard dan service LEV memeriksa pemilik; role non-Employee yang dapat memakai sesi bisa memiliki scope baca berbeda. | Selisih affordance dari izin API; WEB-GAP-03/07 terkait. Belum ada verifikasi runtime lintas role. | Prioritaskan kejelasan scope ESS dan jangan memberi izin baru. Founder meninjau dukungan eksplisit role tambahan atau rancangan affordance jika diperlukan. |
| MOB-GAP-006 | `profile_page.dart:30–57` membaca detail lokasi yang ditetapkan, sesuai guard/service ORG. Metadata API/OpenAPI mencantumkan subset grant. State kontak dan lokasi diset bersama setelah semua respons sukses. | WEB-GAP-01 adalah selisih metadata. Empty, loading dan error parsial Mobile belum terpisah dengan jelas; relasi UI ini teramati di kode. | Penyelarasan dokumentasi izin dan desain feedback parsial dapat diusulkan terpisah. Akses daftar lokasi tidak diperlukan. |
| MOB-GAP-007 | `main.dart` menunggu bootstrap; router mengamati auth state, tetapi source tidak menunjukkan kebijakan resume spesifik atau kontrak navigasi system Back lintas perangkat. | Celah bukti runtime, bukan klaim cacat. | Verifikasi Android Back, suspend/resume dan restart yang berbeda. Jangan memperluas persistensi atau menjanjikan state UI dipulihkan. |

Semua WEB-GAP-01 sampai WEB-GAP-08 tetap OPEN sesuai [[NEORA-WEB-FUNCTIONAL-PARITY-AUDIT]]. TC-ATT-018 (batas radius), TC-ATT-013 (OUT tanpa IN dan event berulang), TC-LEV-033 (tanggal efektif batal approved), dan TC-EMP-037 (konkurensi edit) tetap BLOCKED. Dua yang terakhir menyentuh perilaku lintas platform tetapi tidak membawa aksi admin ke Mobile. D-058 tetap mengatur scope Manager; audit tidak mengadili kebijakan terkait.

## Langkah berikut dan dokumen terkait

Gunakan ID matriks dan pemetaan V3 untuk memilih kandidat NDS setelah review founder. UX-02 menentukan token/varian, tipografi dan pola bersama secara terpisah, dengan urutan Web-first. Verifikasi runtime Mobile dan keputusan kebijakan terbuka mengikuti otorisasi tersendiri. D-070 menetapkan ekspor V3 sebagai referensi statis.

[[TASK-UX-002]] · [[TASK-UX-001]] · [[TASK-PRODUCT-002]] · [[NEORA-UX-PARITY-PLAN]] · [[NEORA-PRODUCT-IDENTITY]] · [[NEORA-COLOR-PALETTE]] · [[NEORA-DESIGN-REFERENCE]] · [[HRIS-MVP-demo]] · [[HRIS-basic-knowledge]] · [[MOBILE-ARCHITECTURE]] · [[FRONTEND-ARCHITECTURE]] · [[AUTHENTICATION-ARCHITECTURE]] · [[API-CONTRACT]] · [[PERMISSION-MATRIX]] · [[DECISION-REGISTER]] · [[BRD-ATTENDANCE]] · [[BRD-LEAVE]] · [[SRS-ATTENDANCE]] · [[SRS-LEAVE]] · [[SRS-EMPLOYEE]]

## Riwayat perubahan

| Tanggal | Perubahan | Penulis |
|---|---|---|
| 2026-12-31 | Mencatat inventaris Mobile, perbandingan Web, bukti, dan selisih UX-01B. | orchestrator |
| 2026-12-31 | Mencatat penerimaan founder dengan seluruh tujuh gap Mobile tetap OPEN. | orchestrator |
| 2026-12-31 | Menyelaraskan ketentuan aktif dengan D-070. | orchestrator |
