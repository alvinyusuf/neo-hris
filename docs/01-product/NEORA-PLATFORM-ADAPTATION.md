---
id: NEORA-PLATFORM-ADAPTATION
type: product-brief
status: approved
owner: ui-ux-designer
created: 2026-12-31
updated: 2026-12-31
tags: [hris, ux, nds, platform]
---

# Adaptasi NDS untuk Web dan Android

## Masalah dan bukti

Audit Web dan Android mengidentifikasi kebutuhan interaksi yang berbeda. Fondasi NDS menyamakan makna status, peran token, hirarki tindakan, dan penggunaan aset melalui adaptasi komponen sesuai platform.

## Pengguna

Tim desain produk dan reviewer yang menilai rancangan bagi empat peran MVP di Web serta karyawan Mobile ESS.

## Hasil yang diharapkan

Urutan Web-first dipertahankan. Setiap adaptasi menjaga tugas, akses, dan konteks dari audit yang diterima.

## Spesifikasi adaptasi yang disetujui

| Pola | Web HR | Android ESS |
|---|---|---|
| Form dan aksi | Tab/Shift+Tab, fokus terlihat, label field dan pesan terkait. Enter mengikuti perilaku submit form yang ada. Uji zoom dan reflow tanpa kehilangan aksi. | Keyboard sesuai input, alur berikutnya/selesai, scroll saat IME terbuka, CTA dalam jangkauan ibu jari, safe area, teks sistem besar dan target sentuh. |
| Navigasi | Landmark, skip link, tujuan sesuai permission, konteks aktif untuk detail serta akses URL langsung. | AppBar dan navigasi native. Salinan V3 dengan navigasi bawah bersifat referensi. Pertahankan guard sesi dan verifikasi Back, resume, serta pengalihan yang berlaku. |
| Data | Tabel semantik dengan header dan aksi per baris. Overflow lokal jika kolom membutuhkan ruang. | List bergulir, label dan metadata item lengkap, aksi berlabel, tarik untuk menyegarkan hanya bila didukung alur. |
| Feedback | Status inline/bagian/halaman, pengumuman perubahan, fokus dan tindakan pemulihan relevan. | Feedback dekat sumber, TalkBack, dukungan gerak terbatas, dialog dan picker native, penanganan kembali dari pengaturan izin jika alur disetujui. |
| Sesi dan akses | Visibilitas menu bukan otorisasi. Bedakan sesi terganggu dan akses ditolak. Pertahankan CSRF, guard autentikasi, dan retry sesuai aturan. | Pertahankan penyimpanan aman, batas reauth, revokasi, dan perilaku saat resume. Keadaan GPS dan jaringan tetap mengikuti hasil aplikasi dan sistem. |

### Komposisi terbatas untuk tinjauan

| Contoh | Susunan komponen | Keadaan dan jejak audit |
|---|---|---|
| Dashboard Web | NDS-C14, C04, C09, C11, C15 | Grid ringkasan empat indikator tersedia atau nol sah, memuat, gagal, ditolak. WEB-PAR-007. |
| Karyawan dan provisioning Web | NDS-C14, C06, C02, C01, C08, C16 | Daftar dan detail terkait, filter dan muat lanjutan, formulir akun dengan hasil pengiriman. D-058 dan cakupan Employee-only tetap berlaku. WEB-PAR-008/010/012. |
| Keputusan cuti Web | NDS-C06, C07, C01, C08 | Contoh row dengan eligibility yang telah diketahui, pending, sukses, dan konflik. Pertahankan WEB-GAP-03/07 serta otorisasi backend; contoh ini tidak menyimpulkan eligibility target dari affordance menu. WEB-PAR-015/017/018. |
| Form login dan ganti password Android | NDS-C13, C14, C02, C01, C08, C15 | Tampilkan IME, inset, field fokus, validasi, pending, dan hasil. Pisahkan wajib dan sukarela. Welcome sebagai referensi bersyarat. MOB-PAR-001/003/005/006. |
| Beranda dan cuti Android | NDS-C04, C06, C07, C01, C03, C08, C11 | Contoh kartu dan daftar untuk GPS/riwayat, saldo per jenis, tanggal dan pembatalan yang sah. MOB-PAR-008–014. |
| Profil Android | NDS-C14, C04, C06, C01, C08 | Identitas, kondisi data parsial, ganti password dan Keluar. MOB-PAR-015–017. |

Kode komponen ringkas `Cxx` merujuk ke `NDS-Cxx` di [[NEORA-COMPONENT-CATALOG]]. Implementasikan komposisi dari komponen reusable dan periksa hasil render sesuai D-070. Buat contoh terpisah untuk viewport lebar/sempit di Web dan tinggi/pendek dengan IME pada Android. Gunakan data sintetis, label keadaan, dan anotasi ID paritas. Komposisi ini merupakan contoh fondasi, bukan spesifikasi layar final.

## Lingkup MVP

Pertahankan empat peran, default-deny, isolasi tenant, kontrak sesi, GPS, saldo, persetujuan dan jejak QA yang sudah berlaku.

## Pengecualian

Perubahan aplikasi, rute Welcome, integrasi aset, definisi desain layar akhir, dan verifikasi runtime memerlukan otorisasi sesuai tahap.

## Ukuran keberhasilan

Contoh dapat dirakit dari instance komponen, mempertahankan tata urut dan status, serta memiliki rujukan ke audit. Validasi WCAG 2.2 AA, zoom, keyboard, TalkBack, serta perilaku perangkat pada tahap yang diotorisasi.

## Dependensi

[[NEORA-COMPONENT-CATALOG]], [[NEORA-DESIGN-TOKENS]], dan keputusan D-060–D-064.

## Risiko dan pertimbangan

Satu komposisi visual untuk semua perangkat dapat menyembunyikan konteks aksi atau menghasilkan overflow. Uji keterjangkauan dan fokus per platform tanpa mengubah arti keadaan.

## Pertanyaan terbuka

Pola navigasi Android, perilaku Back/resume, dan komposisi viewport kecil perlu ditinjau bersama hasil pengujian yang berwenang.

## Keputusan yang diperlukan dari founder

D-068 menyetujui spesifikasi adaptasi NDS V0.1. Verifikasi dilakukan pada browser, Android dan teknologi bantu sesuai increment yang berlaku. UX-03 memerlukan otorisasi terpisah.

## Dokumen terkait

[[NEORA-WEB-REDESIGN-CONSTRAINTS]] · [[NEORA-MOBILE-REDESIGN-CONSTRAINTS]] · [[NEORA-WEB-FUNCTIONAL-PARITY-MATRIX]] · [[NEORA-MOBILE-FUNCTIONAL-PARITY-MATRIX]] · [[TASK-UX-003]]

## Riwayat perubahan

| Tanggal | Perubahan | Penulis |
|---|---|---|
| 2026-12-31 | Mendokumentasikan adaptasi platform dan contoh komposisi UX-02. | ui-ux-designer |
| 2026-12-31 | Mencatat persetujuan founder atas spesifikasi desain NDS V0.1 dan batas verifikasi. | orchestrator |
| 2026-12-31 | Menyelaraskan ketentuan aktif dengan D-070. | orchestrator |
