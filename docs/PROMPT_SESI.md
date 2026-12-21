# Prompt pembuka sesi untuk Claude Code

Tempel salah satu teks di bawah di awal sesi Claude Code (dijalankan dari folder repo, cabang `migrasi-b`). Setiap sesi mengerjakan satu tahap atau satu fitur, lalu berhenti.

## Sesi pertama: Tahap 2

```
Baca CLAUDE.md, lalu docs/AGENT.md, docs/PHASE4_PLAN.md, docs/SYSTEM_DESIGN.md, docs/PRD.md, dan docs/UJI_RLS.md. Ringkas dalam 10 baris apa yang akan kamu kerjakan dan hal apa yang kamu butuhkan dari saya, tanpa mengubah apa pun.

Setelah saya jawab, kerjakan Tahap 2 (T2.1 sampai T2.7) mengikuti docs/AGENT.md. Saya meminta commit untuk setiap tugas yang gerbangnya hijau, sesuai pesan commit di docs/AGENT.md. Jangan push. Berhenti di setiap tugas bertanda Tinjau = Ya dan tunggu "lanjut". Berhenti sebelum db push dan tunggu persetujuan saya. Jangan membaca atau membuat berkas .env* selain .env.example.
```

## Sesi fitur (Tahap 3)

Ganti bagian dalam kurung.

```
Lanjutkan Phase 4. Baca docs/PROGRESS.md untuk melihat posisi terakhir, lalu baca bagian terkait di docs/PHASE4_PLAN.md, docs/SYSTEM_DESIGN.md, docs/PRD.md, dan docs/UJI_RLS.md.

Kerjakan [3.2 Karya] saja, mulai dari [T3.2.1]. Aturan commit, berhenti, dan tinjauan sama seperti docs/AGENT.md. Saya sudah menyiapkan [P2, P3]. Jangan mengerjakan fitur lain.
```

## Sesi pembersihan (Tahap 4)

```
Lanjutkan Phase 4 dari T4.1. Baca docs/PROGRESS.md dan docs/PHASE4_PLAN.md. Kerjakan Tahap 4 (cabut jalur lama) mengikuti docs/AGENT.md; berhenti di setiap tugas bertanda Tinjau = Ya. Setelah T4.3 buat tabel status AC-01 sampai AC-27 di docs/PROGRESS.md.
```

## Bila agen macet atau melenceng

```
Berhenti. Jangan ubah apa pun lagi. Tulis: (1) tugas yang sedang dikerjakan, (2) apa yang sudah kamu ubah (git status dan git diff --stat), (3) galat atau keraguanmu, (4) dua pilihan langkah berikutnya beserta risikonya.
```

## Hal yang harus saya lakukan sebagai manusia

- Siapkan prasyarat P1 sampai P7 di `docs/PHASE4_PLAN.md` sebelum tugas yang membutuhkannya.
- Baca ringkasan tinjauan di setiap titik berhenti; periksa terutama SQL, grant, policy, dan kode auth dan unggah file.
- Dorong ke GitHub sendiri (`git push`) bila ingin melihat Preview di Vercel.
- Jangan menempel kunci atau sandi ke sesi Claude Code.
