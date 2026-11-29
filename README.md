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

[Tentang](#tentang) · [Arsitektur](#arsitektur) · [Memulai](#memulai) · [Konfigurasi](#konfigurasi) · [Pengujian](#pengujian) · [Rilis dan Deploy](#rilis-dan-deploy)

</div>

---

## Tentang

Kriwils dipakai pengajar untuk membuat dan mengelola kuis, dan dipakai peserta untuk bergabung lewat kode tanpa akun.

| Bagian | Fitur |
|---|---|
| Gabung | masukkan kode dan nama, kerjakan, lalu lihat hasil |
| Buat | kuis dari topik, berkas PDF, topik kesehatan (Selaras), atau cerita destinasi (ExploreYuk) |
| Kuisku | daftar kuis, detail, statistik, dan hapus |
| Profil | akun, keluar, dan hapus akun |

## Arsitektur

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

### Struktur Repositori

```
.
app/      aplikasi Expo (React Native, TypeScript, Expo Router)
iacl/     integration layer (Go)
```

## Memulai

Prasyarat: [Node.js](https://nodejs.org/) 22, [Go](https://go.dev/dl/) 1.27, dan Expo Go atau *browser*.

```powershell
git clone https://github.com/ZulfaNurhuda/Kriwils.git
```

```powershell
cd Kriwils
```

Integration layer (dari folder `iacl/`):

```powershell
$env:CORE_BASE_URL = "<url>"
$env:UPSTREAM_HEALTH_BASE_URL = "<url>"
$env:UPSTREAM_TOURISM_BASE_URL = "<url>"
$env:HTTP_ADDR = ":6070"
go run ./cmd/il serve
```

Aplikasi (dari folder `app/`):

```powershell
npm ci
npx expo start
```

## Konfigurasi

| Variabel | Keterangan |
|---|---|
| `EXPO_PUBLIC_API_URL` | app: alamat IL, bawaan `http://localhost:6070` |
| `CORE_BASE_URL` | IL: alamat kriWHEELS (wajib) |
| `UPSTREAM_HEALTH_BASE_URL` | IL: alamat selaREST (wajib) |
| `UPSTREAM_TOURISM_BASE_URL` | IL: alamat exPORTyaks (wajib) |
| `UPSTREAM_HEALTH_API_KEY`, `UPSTREAM_TOURISM_API_KEY` | IL: API key layanan tetangga |
| `CONVERTER_URL` | IL: alamat konverter PDF |

Daftar lengkap variabel IL ada di [`iacl/deploy/vps/.env.example`](iacl/deploy/vps/.env.example). Kontrak API IL ada di [`iacl/api/openapi/il.yaml`](iacl/api/openapi/il.yaml). Setelah kontrak berubah, tipe klien dapat dibuat ulang dengan `npm run gen:api`.

## Pengujian

Aplikasi (dari `app/`):

```powershell
npm test
```

```powershell
npm run typecheck
```

IL (dari `iacl/`):

```powershell
go test ./...
```

## Rilis dan Deploy

Build rilis Android memakai profil di [`app/eas.json`](app/eas.json):

```powershell
npx eas-cli@latest build -p android --profile release
```

IL di-deploy ke VPS (`linux/arm64`). Salin `iacl/deploy/vps/.env.example` menjadi `.env` di folder yang sama, isi nilainya, lalu jalankan dari *root* repositori:

```powershell
docker compose -f iacl/deploy/vps/compose.yaml up -d --build
```

## Repositori Terkait

| Konteks | Aplikasi + IL | Layanan inti |
|---|---|---|
| Health & Wellbeing | [Selaras](https://github.com/ZulfaNurhuda/Selaras) | [selaREST](https://github.com/ZulfaNurhuda/selaREST) |
| Education | **Kriwils** (repo ini) | [kriWHEELS](https://github.com/ZulfaNurhuda/kriWHEELS) |
| Tourism | [ExploreYuk](https://github.com/ZulfaNurhuda/ExploreYuk) | [exPORTyaks](https://github.com/ZulfaNurhuda/exPORTyaks) |
