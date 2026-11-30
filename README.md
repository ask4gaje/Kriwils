<a id="readme-top"></a>

<div align="center">

<img src="app/assets/icon.png" alt="Logo Kriwils" width="120">

# Kriwils

Platform kuis berbasis AI: buat kuis dari topik, PDF, atau materi wisata dan kesehatan, lalu mainkan dengan kode.

Tugas Besar II3160 Teknologi Sistem Terintegrasi × II3140 Pengembangan Web dan Aplikasi Mobile, konteks **Education**

[![app](https://github.com/ZulfaNurhuda/Kriwils/actions/workflows/app.yml/badge.svg)](https://github.com/ZulfaNurhuda/Kriwils/actions/workflows/app.yml)
[![iacl](https://github.com/ZulfaNurhuda/Kriwils/actions/workflows/iacl.yml/badge.svg)](https://github.com/ZulfaNurhuda/Kriwils/actions/workflows/iacl.yml)
![Expo](https://img.shields.io/badge/Expo-SDK_58-000020?style=flat-square&logo=expo&logoColor=white)
![React_Native](https://img.shields.io/badge/React_Native-0.88-20232A?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Go](https://img.shields.io/badge/Go-1.27-00ADD8?style=flat-square&logo=go&logoColor=white)
[![Conventional Commits](https://img.shields.io/badge/Conventional_Commits-1.0.0-FE5196?style=flat-square&logo=conventionalcommits&logoColor=white)](https://www.conventionalcommits.org/en/v1.0.0/)

[📖 Tentang](#-tentang) · [🧭 Arsitektur](#-arsitektur) · [🚀 Memulai](#-memulai) · [🔧 Konfigurasi](#-konfigurasi) · [🧪 Pengujian](#-pengujian) · [🚢 Rilis dan Deploy](#-rilis-dan-deploy)

</div>

---

## 📖 Tentang

Kriwils dipakai pengajar untuk membuat dan mengelola kuis, dan dipakai peserta untuk bergabung lewat kode tanpa akun.

| Bagian | Fitur |
|---|---|
| Gabung | masukkan kode dan nama, kerjakan, lalu lihat hasil |
| Buat | kuis dari topik, berkas PDF, topik kesehatan (Selaras), atau cerita destinasi (ExploreYuk) |
| Kuisku | daftar kuis, detail, statistik, dan hapus |
| Profil | akun, keluar, dan hapus akun |

---

## 🧭 Arsitektur

```mermaid
flowchart LR
    subgraph Health
        A1[Selaras<br/>app] --> I1[Selaras<br/>IL] --> C1[(selaREST)]
    end
    subgraph Tourism
        A2[ExploreYuk<br/>app] --> I2[ExploreYuk<br/>IL] --> C2[(exPORTyaks)]
    end
    subgraph Education
        A3[Kriwils<br/>app] --> I3[Kriwils<br/>IL] --> C3[(kriWHEELS)]
    end
    I1 -.-> C2 & C3
    I2 -.-> C1 & C3
    I3 -.-> C1 & C2
    classDef here stroke-width:4px
    class A3,I3 here
```

Garis penuh adalah jalur milik konteks sendiri, garis putus-putus adalah integrasi lintas konteks. Aplikasi hanya memanggil *integration layer* (IL) miliknya, dan tiap layanan inti memiliki datanya sendiri.

IL repositori ini menangani sumber materi dari konteks lain dan konversi PDF lewat kontainer `converter` yang tidak punya akses keluar.

### 🌳 Struktur Repositori

```
.
├── .github/
│   └── workflows/        CI GitHub Actions
├── app/
│   ├── app/              layar dan navigasi (Expo Router)
│   ├── src/
│   │   ├── api/          klien API bertipe
│   │   ├── components/   komponen antarmuka
│   │   ├── lib/          utilitas kuis dan galat
│   │   ├── session/      sesi dan percobaan
│   │   └── theme/        tema
│   ├── assets/           ikon dan splash
│   └── __tests__/        uji komponen
└── iacl/
    ├── api/
    │   └── openapi/      kontrak API IL
    ├── cmd/
    │   └── il/           entry point
    ├── internal/
    │   ├── config/       konfigurasi
    │   ├── httpx/        utilitas HTTP
    │   ├── material/     materi kuis dari konteks lain
    │   ├── pdfquiz/      kuis dari PDF
    │   ├── server/       rute dan penerus
    │   └── source/       adapter sumber data
    ├── converter/        konverter PDF ke teks (Python)
    └── deploy/
        └── vps/          compose dan contoh env
```

---

## 🚀 Memulai

Prasyarat: [Node.js](https://nodejs.org/) 22, [Go](https://go.dev/dl/) 1.27, dan Expo Go atau *browser*.

### 1. Ambil kode

```bash
git clone https://github.com/ZulfaNurhuda/Kriwils.git
cd Kriwils
```

### 2. Jalankan *integration layer*

Terminal pertama, dari *root* repositori. IL mendengarkan di port `6070`.

<details open>
<summary><b>🐧 Linux / 🍎 macOS</b> (bash, zsh)</summary>

```bash
export CORE_BASE_URL="http://localhost:8080"
export UPSTREAM_HEALTH_BASE_URL="<url selaREST>/api/v1"
export UPSTREAM_TOURISM_BASE_URL="<url exPORTyaks>/api/v1"
export HTTP_ADDR=":6070"
cd iacl
go run ./cmd/il serve
```

</details>

<details>
<summary><b>🪟 Windows</b> (PowerShell 7)</summary>

```powershell
$env:CORE_BASE_URL = "http://localhost:8080"
$env:UPSTREAM_HEALTH_BASE_URL = "<url selaREST>/api/v1"
$env:UPSTREAM_TOURISM_BASE_URL = "<url exPORTyaks>/api/v1"
$env:HTTP_ADDR = ":6070"
cd iacl
go run ./cmd/il serve
```

</details>

### 3. Jalankan aplikasi

Terminal kedua, dari *root* repositori. Perintahnya sama di semua sistem operasi.

```bash
cd app
npm ci
npx expo start
```

Tekan `w` untuk membuka di *browser*, `a` untuk emulator Android, atau `i` untuk simulator iOS (khusus macOS).

---

## 🔧 Konfigurasi

| Variabel | Keterangan |
|---|---|
| `EXPO_PUBLIC_API_URL` | app: alamat IL, bawaan `http://localhost:6070` |
| `CORE_BASE_URL` | IL: alamat kriWHEELS (wajib) |
| `UPSTREAM_HEALTH_BASE_URL` | IL: alamat selaREST (wajib) |
| `UPSTREAM_TOURISM_BASE_URL` | IL: alamat exPORTyaks (wajib) |
| `UPSTREAM_HEALTH_API_KEY`, `UPSTREAM_TOURISM_API_KEY` | IL: API key layanan tetangga |
| `CONVERTER_URL` | IL: alamat konverter PDF |

Daftar lengkap variabel IL ada di [`iacl/deploy/vps/.env.example`](iacl/deploy/vps/.env.example). Kontrak API IL ada di [`iacl/api/openapi/il.yaml`](iacl/api/openapi/il.yaml). Setelah kontrak berubah, tipe klien dapat dibuat ulang dengan `npm run gen:api`.

---

## 🧪 Pengujian

Aplikasi (dari `app/`):

```bash
npm test
```

```bash
npm run typecheck
```

IL (dari `iacl/`):

```bash
go test ./...
```

---

## 🚢 Rilis dan Deploy

Build rilis Android memakai profil di [`app/eas.json`](app/eas.json):

```bash
npx eas-cli@latest build -p android --profile release
```

IL di-deploy ke VPS (`linux/arm64`). Salin contoh env, isi nilainya, lalu jalankan dari *root* repositori:

<details open>
<summary><b>🐧 Linux / 🍎 macOS</b> (bash, zsh)</summary>

```bash
cp iacl/deploy/vps/.env.example iacl/deploy/vps/.env
docker compose -f iacl/deploy/vps/compose.yaml up -d --build
```

</details>

<details>
<summary><b>🪟 Windows</b> (PowerShell 7)</summary>

```powershell
Copy-Item iacl/deploy/vps/.env.example iacl/deploy/vps/.env
docker compose -f iacl/deploy/vps/compose.yaml up -d --build
```

</details>

---

## 🔗 Repositori Terkait

| Konteks | Aplikasi + IL | Layanan inti |
|---|---|---|
| Health & Wellbeing | [Selaras](https://github.com/ZulfaNurhuda/Selaras) | [selaREST](https://github.com/ZulfaNurhuda/selaREST) |
| Education | **Kriwils** (repo ini) | [kriWHEELS](https://github.com/ZulfaNurhuda/kriWHEELS) |
| Tourism | [ExploreYuk](https://github.com/ZulfaNurhuda/ExploreYuk) | [exPORTyaks](https://github.com/ZulfaNurhuda/exPORTyaks) |

---

<div align="center">

[⬆ Kembali ke atas](#readme-top)

</div>
