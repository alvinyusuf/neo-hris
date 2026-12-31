---
id: QA-REPORT-NEORA-DESIGN-001
type: test-report
status: approved
owner: BA
created: 2026-12-31
updated: 2026-12-31
tags: [hris, ux, validation]
---

# Rencana Validasi Fondasi Desain Neora

## Cakupan pengujian

UX-02 TASK-UX-003 menelusuri komponen yang disetujui D-067 terhadap matriks paritas Web dan Mobile ESS. Urutan validasi Web lebih dulu, kemudian Mobile. D-068 menyetujui persyaratan evaluasi NDS V0.1. Kolom terakhir berisi skenario penerimaan yang direncanakan. Status semua skenario tersebut **belum dijalankan**. ID, bukti historis dan disposisi asli diwarisi dari matriks dan [[QA-SCENARIO-TRACEABILITY]].

## Lingkungan

Pemeriksaan dokumentasi pada baseline audit. Validasi implementasi memerlukan build yang diotorisasi dan dicatat SHA-nya, browser/viewport representatif, serta Android fisik dengan keyboard, TalkBack dan ukuran teks yang diperbesar. Gunakan akun dan data sintetis pada lingkungan terisolasi. Gunakan screenshot referensi sebagai masukan visual sesuai tingkat verifikasinya.

## Ringkasan pengujian

### Web

| ID matriks | Komponen yang disetujui | Invarian | Skenario penerimaan tertunda |
|---|---|---|---|
| WEB-PAR-001 | NDS-C05, NDS-C13 | Entry kembali menuju Login | Buka URL akar tanpa sesi. Pastikan tidak ada perubahan entry atau redirect. |
| WEB-PAR-002 | NDS-C01, NDS-C02, NDS-C08 | Kode perusahaan, email dan password; kegagalan generik | Periksa label yang persisten, keyboard, focus dan pengumuman kesalahan. |
| WEB-PAR-003 | NDS-C05, NDS-C09, NDS-C11 | Bootstrap, 503 dan pemulihan D-057; gate password | Periksa loading, pesan retry dan redirect. Verifikasi cakupan sesi termasuk akses URL langsung. |
| WEB-PAR-004 | NDS-C05, NDS-C14 | Menu per peran dan keadaan aktif | Gunakan empat principal uji. Rekam visibilitas dan perilaku URL langsung; tahan keputusan pada WEB-GAP yang terkait. |
| WEB-PAR-005 | NDS-C01, NDS-C02, NDS-C08 | Form password dan gate wajib | Periksa error field, urutan focus, redirect dan pembatasan sampai sukses. |
| WEB-PAR-006 | NDS-C01, NDS-C08, NDS-C11 | Pencabutan family dan akhir sesi | Periksa pending, kegagalan dan redirect; uji ulang akses terlindung setelah sukses. |
| WEB-PAR-007 | NDS-C04, NDS-C09, NDS-C10, NDS-C14 | Empat hitungan tenant serta keadaan nol | Periksa loading, nol, error dan akses per peran; pembaca layar harus mengaitkan label dan nilai. |
| WEB-PAR-008 | NDS-C02, NDS-C06, NDS-C09, NDS-C10, NDS-C16 | Daftar, filter, cursor dan D-058 own-only | Audit filter/pagination dengan data lintas tenant dan role; jaga posisi focus serta sebutkan hasil kosong. |
| WEB-PAR-009 | NDS-C01, NDS-C02, NDS-C08 | Pembuatan identitas karyawan | Periksa validasi, konflik dan fokus setelah kirim. Pisahkan alur provisioning. |
| WEB-PAR-010 | NDS-C04, NDS-C06, NDS-C09, NDS-C11 | Detail own/team/tenant sesuai D-058 | Akses URL langsung dengan empat peran. Cek data sendiri, bawahan langsung, non-bawahan dan tenant asing. |
| WEB-PAR-011 | NDS-C02, NDS-C03, NDS-C08 | Edit detail dan pilihan referensi | Cek field relasi dan error; lifecycle D-030 dan konflik edit OQ-EMP-07 tetap terbuka. |
| WEB-PAR-012 | NDS-C01, NDS-C02, NDS-C08 | Provisioning HR untuk Employee | Pastikan temporary password tidak muncul kembali dan gate ganti password dipertahankan. |
| WEB-PAR-013 | NDS-C01, NDS-C02, NDS-C06, NDS-C12 | Baca, tambah dan hapus kontak sesuai scope | Periksa fokus setelah mutasi dan akses diri/administrator. Dialog hanya usulan desain. |
| WEB-PAR-014 | NDS-C06, NDS-C07, NDS-C08, NDS-C10 | Event dan daily summary, nama/NIP berdasarkan hak | Bandingkan dua proyeksi dan akses own versus tenant; rendering status memiliki teks. |
| WEB-PAR-015 | NDS-C04, NDS-C06, NDS-C07, NDS-C10 | Jenis, saldo, status dan scope baca | Cocokkan angka dengan API; cek kosong, gagal, dan perbedaan visibilitas menu. |
| WEB-PAR-016 | NDS-C01, NDS-C03, NDS-C08 | Ajukan cuti dengan semantik tanggal dan reservasi | Validasi tanggal/tipe, proses, pesan gagal, dan pengumuman sukses. |
| WEB-PAR-017 | NDS-C01, NDS-C06, NDS-C07, NDS-C12 | Approve/reject dengan scope direct report atau fallback | Gunakan permintaan tepat; verifikasi larangan keputusan sendiri, konflik status dan saldo. |
| WEB-PAR-018 | NDS-C01, NDS-C06, NDS-C07, NDS-C12 | Pembatalan PENDING own dan APPROVED admin | Periksa scope, saldo dan status. Tahan keputusan tanggal efektif APPROVED (OQ-LEV-02). |
| WEB-PAR-019 | NDS-C01, NDS-C02, NDS-C03, NDS-C08 | Profil perusahaan dan default hanya CA | Periksa batas peran, label kontrol, perubahan valid dan gagal. |
| WEB-PAR-020 | NDS-C02, NDS-C03, NDS-C08 | Identitas lokasi dan attendance policy terpisah | Cek kontrol, izin dan field M-07; pertahankan pemisahan tanggung jawab. |
| WEB-PAR-021 | NDS-C01, NDS-C03, NDS-C06, NDS-C08 | Baca/tambah/hapus hari libur | Audit akses CA/HR dan dampak hari kerja; selesaikan selisih menu secara terpisah. |

### Mobile ESS

| ID matriks | Komponen yang disetujui | Invarian | Skenario penerimaan tertunda |
|---|---|---|---|
| MOB-PAR-001 | NDS-C05, NDS-C13, NDS-C15 | Welcome tetap REFERENCE ONLY | Gunakan master V0.2 bila desain Welcome mendapat otorisasi terpisah; pertahankan gate sesi. |
| MOB-PAR-002 | NDS-C05, NDS-C09, NDS-C11 | Arah startup, secure storage dan retry | Periksa restore normal/kosong/503 dan pemulihan perangkat. |
| MOB-PAR-003 | NDS-C01, NDS-C02, NDS-C08, NDS-C15 | Login tiga field dan feedback | Periksa thumb reach, keyboard, scroll, safe area dan pesan generik. |
| MOB-PAR-004 | NDS-C08, NDS-C11 | Refresh aktif D-057 dan isolasi generasi | Periksa expiry, revokasi, delayed 401 dan 503; kredensial tetap aman pada gangguan sementara. |
| MOB-PAR-005 | NDS-C01, NDS-C02, NDS-C08, NDS-C15 | Ganti password wajib | Periksa tiga field tersamar, konfirmasi, keyboard/safe area dan redirect terjaga. |
| MOB-PAR-006 | NDS-C01, NDS-C02, NDS-C08 | Ganti password sukarela dari Profil | Periksa aksi dan error tanpa menambah reset kata sandi. |
| MOB-PAR-007 | NDS-C05, NDS-C14, NDS-C15 | Beranda dan akses Cuti/Profil | Periksa fokus, tombol Back, resume dan keterjangkauan; tab usulan tidak mengubah route gate. |
| MOB-PAR-008 | NDS-C01, NDS-C08, NDS-C11 | GPS dan izin perangkat | Periksa denied, permanently denied, GPS nonaktif, timeout dan copy pemulihan dengan perangkat. |
| MOB-PAR-009 | NDS-C01, NDS-C07, NDS-C08, NDS-C09 | Clock-in/out dan hasil server | Periksa akurasi/geofence, retry dengan key, busy dan pesan. OQ-ATT-03/04 tetap terbuka. |
| MOB-PAR-010 | NDS-C06, NDS-C08, NDS-C10 | Riwayat keterbatasan 10 event | Periksa kosong, refresh dan kegagalan fetch. Jangan menyiratkan ringkasan harian. |
| MOB-PAR-011 | NDS-C03, NDS-C04, NDS-C08, NDS-C10 | Jenis dan saldo cuti | Periksa nilai, gagal parsial, kosong dan pembacaan melalui TalkBack. |
| MOB-PAR-012 | NDS-C01, NDS-C03, NDS-C08 | Pengajuan dan date picker | Periksa urutan tanggal, error, pending dan perubahan saldo dari server. |
| MOB-PAR-013 | NDS-C06, NDS-C07, NDS-C10 | Riwayat dan status cuti | Periksa pembaruan status, kosong/gagal dan label selain warna. |
| MOB-PAR-014 | NDS-C01, NDS-C06, NDS-C07, NDS-C12 | Batalkan PENDING milik sendiri | Periksa target, hasil reload dan kegagalan; konfirmasi hanya usulan. |
| MOB-PAR-015 | NDS-C04, NDS-C14 | Identitas Profil dari principal | Periksa label, fallback identitas, keterbacaan NIP dan skala teks. |
| MOB-PAR-016 | NDS-C04, NDS-C06, NDS-C08, NDS-C10 | Kontak baca-saja dan lokasi ditugaskan | Periksa data parsial, state kosong/gagal dan batas ESS. Tahan perubahan kontrak lokasi. |
| MOB-PAR-017 | NDS-C01, NDS-C08, NDS-C11 | Logout lokal dan revokasi family | Periksa sukses, offline, Back, restart dan sesi baru setelah logout. |

### Pemeriksaan aksesibilitas dan kriteria rilis desain

| ID | Pemeriksaan usulan | Verifikasi setelah ada desain atau aplikasi yang dapat diuji |
|---|---|---|
| NDS-V01 | Kontras dan status | WCAG 2.2 AA adalah target yang disetujui D-063. Rasio solid yang dihitung tercatat di [[NEORA-DESIGN-TOKENS]]. Uji pasangan aktual, komposit, nonteks esensial, dan label status selain warna. |
| NDS-V02 | Keyboard dan focus Web | Uji Tab, Shift+Tab, Enter, Space dan Escape sesuai kontrol. Focus harus terlihat, urut dan dapat kembali setelah dialog. Uji focus yang tidak tertutup di viewport kecil. |
| NDS-V03 | Nama dan umpan balik | Kaitkan label, helper, pesan error dan nilai. Gunakan pembaca layar untuk actionable controls, loading, sukses, kesalahan dan keadaan kosong. |
| NDS-V04 | Reflow dan sentuhan | Cek zoom/reflow Web dan skala teks Android, target sentuh, safe area dan keyboard. Jalankan Login/ganti password dengan keyboard terbuka dan tanpa kehilangan akses tombol. |
| NDS-V05 | Paritas dan bukti | Kaitkan setiap pola dengan ID matriks dan bukti yang mendukung. Tahan pola yang mengandaikan kebijakan terbuka atau aset belum disetujui. Reviewer memeriksa semua temuan sebelum pengajuan ke founder. |
| NDS-V06 | Target, perilaku dialog, dan preferensi gerak | 2.5.8 mensyaratkan 24 × 24 CSS px atau pengecualian spacing, equivalent control, inline, user-agent, atau essential. Gunakan target desain Android 48 × 48 dp sesuai [panduan ukuran sentuh Android](https://support.google.com/accessibility/android/answer/7101858). Verifikasi penamaan aksi destruktif, fokus masuk/kembali, Enter/Escape/Back sesuai platform, dan alternatif statis untuk reduced motion. |

Tes penerapan mencakup 1.4.3, 1.4.11, 1.4.4, 1.4.10, 2.4.3, 2.4.7, 2.4.11, 3.3.1, 3.3.2, dan 4.1.3. Untuk Web, inspeksi reflow saat 320 CSS px untuk konten yang mengalir dan text resize 200%; tabel dua dimensi dapat memakai area scroll lokal jika diperlukan. Fokus tidak boleh seluruhnya tertutup oleh konten yang dibuat aplikasi. Android diuji terpisah pada text scaling, IME, safe area, TalkBack, dan target native. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

### Hasil pemeriksaan desain yang dilakukan

| Bukti | Hasil dan batas |
|---|---|
| Perhitungan rasio | QA mengulang sampel sRGB. Teks sekunder V0.2 `#64748B` gagal dengan Ice/Info 4.33/4.25. Usulan `#475569` lulus 6.90/6.76. Border dekoratif gagal untuk batas esensial; usulan `#64748B` lulus sebagai batas pada empat surface terang. Status berpasangan lulus 4.79–6.92. |
| Inspeksi spesifikasi | C01/C02/C07/C08 memisahkan pending, disabled, read-only, error, dan status berlabel. C09/C10/C11 membedakan loading, empty, denial dan recovery. Komposisi dan hasil per platform masih perlu inspeksi visual/semantik. |
| Bukti historis NDS-A03 | MCP Starter membatasi inspeksi. Authoring dan verifikasi tidak dilakukan. D-070 menutup isu akses dan menggantikan persyaratannya. |
| Pending runtime | Browser dan Flutter, keyboard, pembaca layar, Android Back/resume, zoom/text scaling, dan kondisi fisik perangkat belum diuji dalam UX-02. |

Temuan desain NDS-A01 (kontras secondary di Ice/Info) dan NDS-A02 (pemisah sebagai boundary kontrol) memiliki alternatif terukur. NDS-A03 ditutup oleh D-070. Temuan ini tidak mengubah WEB-GAP atau MOB-GAP.

## Bukti pelaksanaan

Bukti uji Web untuk increment awal D-070 tercatat di [[TASK-UX-003]]. Tabel bukti di atas merekam pemeriksaan statis sebelum D-070.

Founder menyetujui hasil visual playground yang dirender pada 2026-12-31. Penerimaan berlaku untuk fondasi Web NDS V0.1 dan komponen awal. Cakupan regresi autentikasi, verifikasi aksesibilitas, desain ulang aplikasi, dan keputusan rilis dicatat terpisah.

| Pemeriksaan kandidat akhir | Hasil |
|---|---|
| NDS-V02 dan V04, slice Web | PASS untuk Tab, Shift+Tab, aktivasi keyboard, fokus yang terlihat di screenshot, dan reflow 320 CSS px dengan teks 200%. |
| NDS-V03, browser | PASS untuk nama aksesibel, asosiasi label/helper/error, disabled/read-only, dan pembaruan status loading di live region. |
| NDS-V03, pembaca layar aktual | NOT RUN. Keluaran pembaca layar tidak dapat diamati dalam sesi verifikasi. D-071 menempatkan pemeriksaan ini pada [[NEORA-DESIGN-VALIDATION#Final QA & Accessibility Acceptance]]. |
| NDS-V05, regresi | Chromium Web 13/13 dan API pendukung 25/25 PASS. Bukti dan cakupan ada di [[TASK-UX-003#Verifikasi kandidat akhir (2026-12-31)]]. |
| NDS-V06, slice Web | PASS untuk target kontrol dan reduced motion sesuai tes komponen yang berlaku. |

## Temuan

Temuan desain mengikuti [[NEORA-WEB-REDESIGN-CONSTRAINTS]] dan [[NEORA-MOBILE-REDESIGN-CONSTRAINTS]]. Pertahankan ketertelusuran untuk selisih akses menu Web versus aksi/API, nomenklatur izin, batas lifecycle karyawan, referensi Welcome/navigasi Mobile, pemulihan sesi dan GPS, riwayat/summary, pembatalan, dan lokasi profil. Jangan memutakhirkan status gap hanya karena suatu pola diusulkan.

## Final QA & Accessibility Acceptance

**NDS-V03 manual: NOT RUN. Pemilik: QA.** Jadwalkan setelah halaman aplikasi yang didesain ulang selesai diimplementasikan dan sebelum penerimaan aksesibilitas akhir. Gunakan software yang berjalan dan pembaca layar aktual pada kombinasi browser dan pembaca layar yang dicatat, dengan data sintetis dan peran relevan dalam alur yang berubah.

- Pastikan nama, role, state, dan nilai kontrol utama dapat dipahami saat navigasi. Cek asosiasi label, petunjuk, dan error pada field yang relevan.
- Pastikan loading, sukses, error, keadaan kosong, dan pemulihan dapat dipahami dengan pembaca layar. Verifikasi fokus tetap dapat diikuti ketika state berubah.
- Catat halaman, alur, kombinasi browser dan pembaca layar, langkah, keluaran aktual, dan disposisi tiap skenario. Selesaikan temuan penghambat sebelum penerimaan akhir.

D-071 mengubah waktu verifikasi manual untuk increment awal. Target WCAG 2.2 AA dan prasyarat produksi tetap berlaku.

## Area belum diuji atau terblokir

TC-ATT-013, TC-ATT-018, TC-LEV-033 dan TC-EMP-037 tetap BLOCKED. TC-MOB-003/006/007/008 tetap NOT RUN untuk kriteria penuh. WEB-GAP-01–08 dan MOB-GAP-001–007 tetap OPEN. D-057 dan D-058 tetap berlaku. Master asli telah diterima (D-060); validasi keyboard, safe area, role, kondisi offline, error dan kontrol menunggu pemeriksaan yang relevan. UAT 13/13 dan perangkat fisik 7/7 tetap pada cakupan sejarah masing-masing.

## Risiko sisa

Bukti backend tidak memberi bukti presentasi atau aksesibilitas UI. Bukti satu alur perangkat tidak memberi cakupan penuh untuk state alternatif. Usulan pola visual dapat menyiratkan perubahan izin, data, status atau keputusan apabila terlepas dari matriks.

## Rekomendasi

Gunakan [[NEORA-DESIGN-SYSTEM-FOUNDATION]] dan [[TASK-UX-003]] untuk gate D-070. Catat lingkungan, hasil aktual, screenshot aplikasi yang berjalan, pemeriksaan keyboard/fokus, aksesibilitas, reflow, keadaan interaksi, hasil regresi paritas, temuan reviewer, dan penerimaan founder. UX-03 mengikuti otorisasinya sendiri.

## Dokumen terkait

[[NEORA-WEB-FUNCTIONAL-PARITY-MATRIX]] · [[NEORA-MOBILE-FUNCTIONAL-PARITY-MATRIX]] · [[NEORA-DESIGN-REFERENCE]] · [[NEORA-COLOR-PALETTE]] · [[NEORA-UX-PARITY-PLAN]] · [[TASK-QA-001]] · [[TASK-UAT-001]]

## Riwayat perubahan

| Tanggal | Perubahan | Penulis |
|---|---|---|
| 2026-12-31 | Menautkan 38 baris paritas ke komponen usulan dan skenario validasi. | BA |
| 2026-12-31 | Mencatat validator kontras, target AA, batas Figma, dan status QA yang dipertahankan. | orchestrator |
| 2026-12-31 | Mencatat persetujuan founder atas spesifikasi desain NDS V0.1 dan batas verifikasi. | orchestrator |
| 2026-12-31 | Menyelaraskan ketentuan aktif dengan D-070. | orchestrator |
| 2026-12-31 | Mencatat penerimaan visual founder, verifikasi kandidat akhir, dan cakupan pembaca layar NOT RUN. | orchestrator |
| 2026-12-31 | Assigned the outstanding manual NDS-V03 check to Final QA & Accessibility Acceptance. | orchestrator |
