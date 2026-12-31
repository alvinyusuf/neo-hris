---
id: NEORA-WEB-REDESIGN-CONSTRAINTS
type: product-brief
status: approved
owner: ui-ux-designer
created: 2026-12-31
updated: 2026-12-31
tags: [hris, product, design, web]
---

# Batas Desain Ulang Web Neora

Founder menerima batas desain ulang ini sebagai bagian dari baseline kerja UX-01A. Rekomendasi tahap berikutnya memerlukan otorisasi terpisah. Lihat [[TASK-UX-001#Penutupan founder]].

## Masalah dan bukti

UX-01A menginventarisasi struktur dan pola antarmuka Web melalui inspeksi baca-saja di `apps/web/app` dan `apps/web/lib`, baseline `6fc6eb7`. Temuan di bawah merujuk ke kode. Tampilan aktual, penggunaan keyboard, pembaca layar, dan perilaku pada ukuran layar berbeda masih perlu diverifikasi dalam tahap yang diotorisasi.

## Pengguna

Desain Web mempertahankan akses sesuai empat peran MVP. Gunakan [[PERMISSION-MATRIX]] untuk cakupan objek dan kewenangan setiap peran.

## Hasil yang diharapkan

Jaga keterjangkauan alur Dashboard, Karyawan dan pembuatan akun, serta keputusan cuti. Pertahankan konteks, status, dan langkah pemulihan di setiap alur.

## Usulan

### Inventaris struktur dan pola

| Area | Teramati di sumber | Implikasi desain |
|---|---|---|
| Struktur utama | `(app)/layout.tsx` menampilkan Dashboard, Karyawan, Kehadiran, Cuti, dan Pengaturan berdasarkan permission. Identitas pengguna dan Keluar berada di header. | Pertahankan akses ke setiap tujuan dan aksi akun berdasarkan izin. Gunakan status lokasi yang jelas pada daftar maupun detail. |
| Sesi dan autentikasi | `login/page.tsx`, `change-password/page.tsx`, dan layout menangani login, ganti kata sandi, pemulihan sesi, serta logout. Layout menyembunyikan menu selama ganti kata sandi wajib. | Siapkan keadaan memuat, submit tertunda, gagal, pemulihan sesi, dan kembali ke login sesuai hasil yang berlaku. |
| Dashboard | `dashboard/page.tsx` memakai grid indikator dan membedakan memuat, gagal, akses ditolak, dan hasil ringkasan. | Bedakan kegagalan terhadap data sah dengan nilai nol. Siapkan pemulihan untuk kegagalan yang dapat dicoba kembali. |
| Karyawan | `employees/page.tsx` dan `employees/[id]/page.tsx` memisahkan daftar dan detail. Formulir penyuntingan karyawan dan pembuatan akun memiliki tujuan dan pembatasan masing-masing. Rute daftar memiliki loading dan error boundary. | Pertahankan hubungan daftar–detail dan pemisahan tujuan formulir. Rancang kondisi kosong, galat, muat lanjutan, dan umpan balik tindakan pada konteks yang relevan. |
| Cuti | `leave/page.tsx` memuat saldo, formulir pengajuan, dan riwayat dengan aksi menurut cakupan dan status. | Pertahankan saldo dan status berlabel, serta aksi yang sesuai izin dan kondisi. Catat keadaan persetujuan, penolakan, pembatalan, kegagalan, dan hasil. |
| Pola bersama dan responsivitas | `globals.css` menyediakan kelas kartu, stack, form-field, status-message, tabel dengan overflow lokal, ring fokus, serta reduced motion untuk skeleton. Header dapat membungkus. Grid Dashboard beradaptasi dengan ruang. | Dokumentasikan pola bersama NDS tanpa menyimpulkan kesesuaian aksesibilitas dari stylesheet. Verifikasi urutan fokus, zoom, reflow, dan jangkauan aksi pada tabel. |

### Gesekan yang terlihat dari kode

- Header masih memuat teks `Neoprism HRIS`. Teks tampilan dapat diperbarui dalam increment desain yang disetujui sesuai [[NEORA-PRODUCT-IDENTITY]].
- Status navigasi aktif memakai pencocokan rute persis. Detail Karyawan tidak memperoleh penanda section dari shell saat ini. Periksa orientasi pengguna pada alur daftar–detail dan akses langsung.
- Header luar membungkus, sedangkan daftar tautan di dalamnya menggunakan flex tanpa aturan pembungkus tersendiri. Uji potensi overflow pada viewport sempit dan zoom tinggi.
- Tombol keputusan cuti memanggil aksi langsung dari baris. Kode menyediakan umpan balik halaman. Uji keterlihatan hasil dan pengelolaan fokus pada tabel panjang sebelum menetapkan pola pemulihan atau pengamanan tindakan.

## Lingkup MVP

Pertahankan isolasi tenant, default-deny pada backend, kontrak sesi Web dan CSRF, login dengan kode perusahaan, email dan kata sandi, ganti kata sandi wajib, dan perilaku pemulihan D-057. Terapkan cakupan Manager D-058 serta aturan provisioning, kehadiran, dan cuti yang berlaku. Akses melalui tautan dan tampilan tombol mengikuti permission. Lihat [[NEORA-WEB-FUNCTIONAL-PARITY-MATRIX]] untuk bukti per layar.

Tata letak, tipografi, gaya, hierarki, navigasi visual, bahasa bantuan, dan presentasi keadaan dapat dieksplorasi setelah persetujuan. Pertahankan arti status, keterjangkauan aksi, dan penanganan hasil. Gunakan teks bersama warna untuk menyampaikan status.

## Pengecualian

Audit ini terbatas pada Web. Perubahan aplikasi, rancangan alternatif, penetapan token, dan eksekusi QA berada di luar UX-01A.

## Ukuran keberhasilan

Untuk UX-02, usulkan token serta pola navigasi, formulir, kartu, tabel, tombol, dan feedback berdasarkan [[NEORA-COLOR-PALETTE]] V0.2 dan D-060–D-064. Ukur kontras dan evaluasi fokus, keyboard, serta reflow terhadap target WCAG 2.2 AA yang telah disetujui. Kaitkan setiap keadaan dengan baris matriks.

Untuk UX-03, jika diotorisasi, gunakan fondasi yang telah ditinjau untuk menyiapkan desain Web prioritas dan keadaan pemulihannya. Tinjau alur per peran dan kesetaraan dengan matriks sebelum handoff implementasi. Gunakan data sintetis.

## Dependensi

Tinjauan founder terhadap hasil UX-01A dan otorisasi setiap tahap lanjutan. [[QA-SCENARIO-TRACEABILITY]] memuat disposisi bukti pengujian yang sudah ada.

## Risiko dan pertimbangan

Perubahan struktur navigasi atau aksi tabel dapat memengaruhi penemuan fitur, fokus, dan pemahaman hasil. Cakupan akses pengguna tetap mengikuti kontrak. Rujuk catatan konflik atau keterbatasan bukti di [[NEORA-WEB-FUNCTIONAL-PARITY-AUDIT]] sebelum merancang keadaan yang bergantung padanya.

## Pertanyaan terbuka

Perilaku reflow pada viewport sempit, fokus setelah tindakan, dan keterbacaan pesan pada daftar panjang menunggu verifikasi. Tipografi dan token antarmuka final ditunda ke UX-02.

## Keputusan yang diperlukan dari founder

Batas desain ulang telah diterima. Lingkup tahap lanjutan memerlukan persetujuan terpisah.

## Dokumen terkait

[[NEORA-WEB-FUNCTIONAL-PARITY-AUDIT]] · [[NEORA-WEB-FUNCTIONAL-PARITY-MATRIX]] · [[NEORA-UX-PARITY-PLAN]] · [[HRIS-MVP-demo]] · [[AUTHENTICATION-ARCHITECTURE]]

## Riwayat perubahan

| Tanggal | Perubahan | Penulis |
|---|---|---|
| 2026-12-31 | Mencatat batas desain ulang Web dari inspeksi sumber UX-01A. | ui-ux-designer |
| 2026-12-31 | Mencatat penerimaan founder atas batas desain ulang Web. | orchestrator |
