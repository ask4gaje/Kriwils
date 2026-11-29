import { Text as RNText, type TextProps } from 'react-native';

import { font } from '@/theme/theme';

// Text dengan font isi bawaan (Hanken Grotesk). Di Android font kustom tidak
// diwariskan dari sistem, jadi semua teks aplikasi memakai komponen ini.
// Gaya yang menyebut fontFamily sendiri (judul, angka skor) menimpa bawaan ini.
export function Text({ style, ...rest }: TextProps) {
  return <RNText {...rest} style={[{ fontFamily: font.w400 }, style]} />;
}
