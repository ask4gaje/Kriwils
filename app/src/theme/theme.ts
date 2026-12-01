// Identitas visual Kriwils: "layang-layang". Kobalt sebagai warna utama, magenta
// dan kuning layang sebagai aksen jenuh, langit biru-putih sebagai latar, dan
// empat warna jawaban A sampai D yang sama dengan empat segi logo. Judul dan
// angka skor Gabarito, isi Hanken Grotesk. Sumber kebenaran: file Figma
// TSTxPAWM, halaman "[Education] Design System".
import { Platform, useColorScheme } from 'react-native';

type Palette = {
  background: string;
  surface: string;
  surfaceAlt: string;
  label: string;
  secondaryLabel: string;
  separator: string;
  outline: string;
  tint: string;
  tintPressed: string; // tepi bawah keras tombol utama (bayangan tuts)
  tintSoft: string;
  onTint: string;
  onTintSoft: string;
  secondary: string; // magenta
  secondarySoft: string;
  onSecondarySoft: string;
  sun: string; // kuning layang
  onSun: string;
  sunSoft: string;
  onSunSoft: string;
  success: string;
  successSoft: string;
  onSuccessSoft: string;
  danger: string;
  dangerSoft: string;
  onDangerSoft: string;
  warning: string;
  // Warna jawaban A sampai D (selalu bersama huruf) dan warna teks di atasnya.
  answers: [string, string, string, string];
  onAnswers: [string, string, string, string];
  isDark: boolean;
};

export const palette: { light: Palette; dark: Palette } = {
  light: {
    background: '#F5F7FF',
    surface: '#FFFFFF',
    surfaceAlt: '#E6EAFB',
    label: '#101436',
    secondaryLabel: '#454B78',
    separator: '#CDD3F0',
    outline: '#6B72A6',
    tint: '#2B4BE0',
    tintPressed: '#1A2FA0',
    tintSoft: '#DCE2FF',
    onTint: '#FFFFFF',
    onTintSoft: '#0B1A6B',
    secondary: '#E0246A',
    secondarySoft: '#FFD9E6',
    onSecondarySoft: '#5A0A2A',
    sun: '#FFB800',
    onSun: '#2B1F00',
    sunSoft: '#FFEBB0',
    onSunSoft: '#4A3500',
    success: '#00805C',
    successSoft: '#D2F5E8',
    onSuccessSoft: '#06382A',
    danger: '#B3261E',
    dangerSoft: '#F9DEDC',
    onDangerSoft: '#410E0B',
    warning: '#FFB800',
    answers: ['#E0246A', '#2B4BE0', '#FFB800', '#00805C'],
    onAnswers: ['#FFFFFF', '#FFFFFF', '#2B1F00', '#FFFFFF'],
    isDark: false,
  },
  dark: {
    background: '#0B0F2C',
    surface: '#161B4A',
    surfaceAlt: '#21286B',
    label: '#EEF0FF',
    secondaryLabel: '#AEB6EE',
    separator: '#2E3680',
    outline: '#7F88CF',
    tint: '#9DB0FF',
    tintPressed: '#6F83E0',
    tintSoft: '#2438A8',
    onTint: '#0B1A6B',
    onTintSoft: '#DCE2FF',
    secondary: '#FF7FAD',
    secondarySoft: '#7A1840',
    onSecondarySoft: '#FFD9E6',
    sun: '#FFC93C',
    onSun: '#2B1F00',
    sunSoft: '#5A4300',
    onSunSoft: '#FFEBB0',
    success: '#4EDDA4',
    successSoft: '#0F4A36',
    onSuccessSoft: '#D2F5E8',
    danger: '#FF9A8F',
    dangerSoft: '#5A1A16',
    onDangerSoft: '#F9DEDC',
    warning: '#FFC93C',
    answers: ['#FF6B9C', '#7C95FF', '#FFC93C', '#3ED9A2'],
    onAnswers: ['#10143A', '#10143A', '#2B1F00', '#10143A'],
    isDark: true,
  },
};

export type Theme = Palette;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? palette.dark : palette.light;
}

// Target sentuh minimum Material 48dp.
export const MIN_TOUCH = 48;

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;

// Bentuk membulat besar agar ramah, kelipatan 4.
export const radius = { sm: 12, md: 16, lg: 20, xl: 28, pill: 999 } as const;

// Nama keluarga font dari @expo-google-fonts (dimuat di app/_layout.tsx).
// Di Android bobot ditentukan oleh nama keluarga, bukan fontWeight.
export const font = {
  display: 'Gabarito_800ExtraBold',
  displaySemi: 'Gabarito_700Bold',
  w400: 'HankenGrotesk_400Regular',
  w500: 'HankenGrotesk_500Medium',
  w600: 'HankenGrotesk_600SemiBold',
  w700: 'HankenGrotesk_700Bold',
} as const;

// Skala tipe dengan hierarki jelas. Bobot tebal memberi suara bermain, tetapi
// isi tetap 16/24.
export const type = {
  largeTitle: { fontFamily: font.display, fontSize: 30, lineHeight: 36, letterSpacing: -0.4 },
  title: { fontFamily: font.displaySemi, fontSize: 22, lineHeight: 28 },
  headline: { fontFamily: font.w600, fontSize: 16, lineHeight: 24, letterSpacing: 0.1 },
  body: { fontFamily: font.w400, fontSize: 16, lineHeight: 24, letterSpacing: 0.15 },
  callout: { fontFamily: font.w400, fontSize: 15, lineHeight: 22, letterSpacing: 0.2 },
  caption: { fontFamily: font.w600, fontSize: 13, lineHeight: 18, letterSpacing: 0.4 },
  score: { fontFamily: font.display, fontSize: 64, lineHeight: 68, letterSpacing: -1 },
} as const;

// Tema ini hampir tanpa bayangan lembut: kartu dibatasi garis tepi, hanya
// tombol utama dan blok jawaban memakai bayangan keras seperti tuts.
export const cardShadow = Platform.select({
  ios: {
    shadowColor: '#101436',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  android: { elevation: 1 },
  web: { boxShadow: '0 2px 8px rgba(16,20,54,0.06)' } as object,
  default: {},
});
