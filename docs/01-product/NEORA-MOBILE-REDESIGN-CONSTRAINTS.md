---
id: NEORA-MOBILE-REDESIGN-CONSTRAINTS
type: product-brief
status: approved
owner: ui-ux-designer
created: 2026-12-31
updated: 2026-12-31
tags: [hris, product, design, mobile]
---

# Batas Desain Ulang Mobile ESS Neora

Founder menerima pemetaan enam tampilan V3, batas desain ulang Mobile, dan kandidat masukan NDS sebagai bagian dari baseline kerja UX-01B. Kandidat NDS tetap menjadi masukan untuk UX-02, termasuk tipografi, token antarmuka akhir, varian komponen, dan arsitektur sistem desain. Pekerjaan tahap berikutnya memerlukan otorisasi terpisah. Lihat [[TASK-UX-002#Penutupan founder]].

## Masalah dan bukti

UX-01B membandingkan ekspor kanonis `assets/brand/neora/references/neora-android-ess-v3.png` yang diperiksa langsung dengan rute dan widget di `apps/mobile/lib` pada baseline `e37e8b6`. Papan V3 menyebut data ilustratif. PNG merekam enam tampilan statis. Verifikasi interaksi, keadaan lain, dan perilaku perangkat dilakukan pada aplikasi native.

## Pengguna

Karyawan menggunakan Mobile ESS untuk autentikasi, kehadiran GPS, cuti, dan informasi akun. Cakupan dan kewenangan mengikuti [[HRIS-MVP-demo]] dan [[PERMISSION-MATRIX]].

## Hasil yang diharapkan

Jaga kesetaraan fungsional sambil menyiapkan spesifikasi desain yang mengurangi jarak vertikal berlebih, menempatkan formulir dalam jangkauan ibu jari, dan mendukung keyboard serta safe area.

## Usulan

### Pemetaan enam tampilan Android ESS V3

| Tampilan | Terlihat di PNG | Implementasi pada baseline | Klasifikasi dan batas |
|---|---|---|---|
| Welcome | Simbol tiga figur, NEORA, pengantar dan Mulai. | `app_router.dart` membuka `/login`. Belum ada rute Welcome. | **REFERENCE ONLY.** Pertahankan arahan penggunaan ikon asli pada desain Welcome yang diotorisasi. Tentukan hubungan dengan pemulihan sesi dan login saat tahap desain. |
| Login | Wordmark, kode perusahaan, email, password, Masuk, keterangan bantuan administrator. | `/login`, `LoginPage`, form tiga kredensial, proses tertunda, SnackBar gagal, pemulihan sesi. | **IMPLEMENTED WITH PRESENTATION DIFFERENCES.** Keterangan bantuan di PNG merupakan referensi. Recovery sementara **IMPLEMENTED BUT ABSENT FROM REFERENCE**. |
| Ubah password | Pesan keamanan, password saat ini dan baru, konfirmasi, Simpan password. | `/change-password`, `ChangePasswordPage`, pemeriksaan konfirmasi dan keadaan tertunda. Router mengunci alur wajib. Profil juga menyediakan akses perubahan sukarela. | **IMPLEMENTED WITH PRESENTATION DIFFERENCES.** Pertahankan pesan wajib untuk kondisi yang berlaku serta jalur sukarela. UI reset/lupa password bukan bagian dari implementasi. |
| Beranda / kehadiran | Sapaan, kartu kehadiran dengan contoh jam, hari dan GPS, Clock in/out, riwayat, navigasi bawah. | `/home`, `HomePage`, kontrol GPS, riwayat maksimal 10 event dengan timestamp server, akses Cuti dan Profil lewat AppBar. | **PARTIALLY REPRESENTED.** Tidak ada jam ringkasan harian di bagian Beranda. Navigasi bawah **REFERENCE ONLY**. Prompt dan keadaan gagal izin **IMPLEMENTED BUT ABSENT FROM REFERENCE**. |
| Cuti | Saldo tahunan, pemilih jenis dan tanggal, Kirim pengajuan, riwayat dan tombol Batalkan untuk contoh Pending. | `/leave`, `LeavePage`, saldo per jenis/tahun, pemilih tanggal, pengajuan, riwayat dan pembatalan. | **PARTIALLY REPRESENTED.** Pertahankan ragam saldo, hari kerja, status dan cakupan pembatalan pending milik sendiri. Respons keyboard dan picker aktual **NOT VERIFIED**. |
| Profil | Nama, nomor, peran, lokasi, zona waktu, kontak darurat, Ubah password, Keluar. | `/profile`, `ProfilePage`, identitas principal, lokasi dan zona waktu bila tersedia, kontak bagi karyawan tertaut, perubahan password dan logout. | **IMPLEMENTED WITH PRESENTATION DIFFERENCES.** Data kondisional tidak memakai nilai contoh sebagai default. Keadaan galat parsial belum lengkap. |

### Kendala perilaku native untuk spesifikasi lanjutan

- Pertahankan pengguliran formulir dengan keyboard terbuka. Periksa bidang aktif, tombol submit, urutan fokus, perpindahan fokus, penutupan keyboard, dan visibilitas validasi pada layar kecil maupun lanskap.
- Periksa safe area atas/bawah dan inset keyboard pada navigasi gestur atau tombol sistem. Pastikan konten, CTA, dialog, picker tanggal, serta feedback dapat dijangkau tanpa tertutup.
- Jaga jangkauan ibu jari dan target sentuh. Kurangi ruang kosong pada form sambil menjaga label, grup input, dan tindakan tetap terbaca saat ukuran teks sistem diperbesar.
- Tentukan perilaku tombol/gestur Back saat keyboard, picker, dan layar terbuka. Pertahankan pengalihan ganti password wajib dan cegah akses ke layar ESS melalui Back setelah logout atau sesi berakhir.
- Periksa resume setelah berpindah ke pengaturan perangkat, dialog izin, atau meninggalkan aplikasi di tengah permintaan. Pertahankan status sesi dan pemulihan yang berlaku tanpa menampilkan data dari sesi lain atau mengirim ulang tindakan karena perubahan lifecycle.
- Rancang umpan balik untuk memuat, kosong, input tidak valid, pengiriman, sukses, gagal, offline/timeout, akses ditolak dan sesi tidak tersedia. Istilah status perlu berbentuk teks dan terbaca pembaca layar. Pisahkan kegagalan GPS menurut keadaan yang tersedia di kontrak, termasuk penolakan izin, layanan nonaktif, akurasi, geofence, dan jaringan.
- Periksa urutan baca TalkBack, label kontrol dan ikon, pengumuman perubahan keadaan, kontras, pembesaran teks, scroll riwayat, serta posisi setelah aksi atau pemulihan. Pola `SafeArea`, `SingleChildScrollView`, dan `ListView` yang terlihat di kode menjadi masukan inspeksi. Hasil perangkat masih belum diverifikasi.
- Hormati pengaturan reduced motion. Uji status tanpa bergantung pada warna dan pertahankan batas kontras sesuai fungsi kontrol. WCAG 2.2 AA adalah target yang disetujui dan perlu diterjemahkan ke semantik, fokus, dan ukuran target native.

### Kandidat komponen NDS

| Cakupan | Kandidat |
|---|---|
| Fondasi visual bersama | V0.2 untuk warna merek terverifikasi. Peran warna antarmuka/semantik usulan, tipografi, spacing, dan grid/layout menjadi kandidat untuk UX-02. |
| Pola semantik bersama | Label, field dan password, validasi, aksi utama/sekunder/destruktif, kartu, rangkuman attendance/cuti, status teks, loading/skeleton, empty, pesan galat/sukses, konfirmasi, dan pemulihan sesi. |
| Komponen khusus Web | Navigasi area admin, tabel tenant dan pagination, serta aksi approval dengan scope peran Web. |
| Komponen khusus Mobile | Gerbang izin Android, feedback perolehan fix dan permintaan clock GPS, state saat kembali dari pengaturan perangkat. |
| Komponen adaptasi platform | Navigasi, AppBar atau bottom nav yang ditinjau, scroll/tabel versus daftar, picker tanggal, form dengan inset keyboard, feedback native dan TalkBack, serta Back/resume. |
| Memerlukan bukti atau keputusan | Posisi Welcome, pemetaan recovery GPS ke keadaan platform, summary harian, penempatan feedback izin/sesi, dan verifikasi state kosong, gagal, fokus dan aksesibilitas native. |

## Lingkup MVP

Jaga Web-first, **MVP FIRST — REFINEMENT LATER**, serta [[NEORA-WEB-REDESIGN-CONSTRAINTS]] sebagai masukan lintas platform. Pertahankan kode perusahaan, transport Mobile JSON dan bearer, sesi dan penyimpanan aman, ganti password, izin backend dan tenant isolation, D-057, geofence dan idempotensi GPS, timestamp server, zona waktu, saldo dan lifecycle cuti, validasi dan error API, akses profil self/assigned, dan perilaku audit server. Hierarki layar, susunan form, spacing, navigasi, tipografi, dan penempatan feedback dapat ditinjau terpisah tanpa mengubah aturan tersebut. Varian invers merek tidak mengotorisasi dark mode. Tipografi, token, varian, dan arsitektur implementasi tetap di luar keputusan audit.

## Pengecualian

Tahap ini meliputi inspeksi dan dokumentasi. Desain final, token baru, perubahan kode, pengujian runtime, serta penambahan fitur berada di luar lingkup.

## Ukuran keberhasilan

Setiap tampilan V3 memiliki rujukan implementasi atau status referensi dan batas yang jelas. Pada tahap yang diotorisasi, tautkan pola NDS ke matriks audit dan nilai aksesibilitas terhadap target WCAG 2.2 AA.

## Dependensi

Gunakan aset dan [[NEORA-COLOR-PALETTE]] V0.2, keputusan D-060–D-064, hasil audit Web, dan bukti [[QA-SCENARIO-TRACEABILITY]] yang sudah tersedia.

## Risiko dan pertimbangan

Contoh statis menyembunyikan variasi sesi, izin, data dan keadaan interaksi. Spesifikasi yang mengasumsikan satu saldo, satu zona waktu, atau tindakan selalu tersedia akan mengurangi informasi yang diperlukan.

## Pertanyaan terbuka

Tentukan di tahap desain posisi Welcome dalam alur sesi, adaptasi navigasi bawah, serta perilaku setiap keadaan native yang belum diverifikasi.

## Keputusan yang diperlukan dari founder

Batas paritas Mobile telah diterima. Lingkup pekerjaan desain lanjutan memerlukan persetujuan terpisah.

## Dokumen terkait

[[TASK-UX-002]] · [[NEORA-MOBILE-FUNCTIONAL-PARITY-AUDIT]] · [[NEORA-MOBILE-FUNCTIONAL-PARITY-MATRIX]] · [[NEORA-DESIGN-REFERENCE]] · [[NEORA-UX-PARITY-PLAN]] · [[NEORA-WEB-REDESIGN-CONSTRAINTS]] · [[MOBILE-ARCHITECTURE]]

## Riwayat perubahan

| Tanggal | Perubahan | Penulis |
|---|---|---|
| 2026-12-31 | Mendokumentasikan pemetaan V3 terhadap baseline Flutter dan batas desain native Mobile ESS. | ui-ux-designer |
| 2026-12-31 | Mencatat penerimaan founder atas pemetaan V3, batas desain, dan kandidat masukan NDS. | orchestrator |
| 2026-12-31 | Menyelaraskan ketentuan aktif dengan D-070. | orchestrator |
