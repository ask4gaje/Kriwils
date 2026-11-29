import Svg, { Path, Polygon } from 'react-native-svg';

import { Text } from '@/components/Text';
import { font, useTheme } from '@/theme/theme';
import { View } from 'react-native';

type Facets = { a: string; b: string; c: string; d: string };

// Layang-layang belah ketupat dengan empat segi: b (kiri atas), a (kanan atas),
// d (kiri bawah), c (kanan bawah), sama dengan urutan warna jawaban A sampai D.
export function Kite({
  width,
  height,
  facets,
  line,
  tail = true,
  rotate = 0,
}: {
  width: number;
  height: number;
  facets: Facets;
  line: string;
  tail?: boolean;
  rotate?: number;
}) {
  return (
    // `rotate` memakai konvensi Figma (positif = berlawanan arah jarum jam),
    // sedangkan transform RN searah jarum jam, jadi tandanya dibalik di sini.
    <View aria-hidden pointerEvents="none" style={{ transform: [{ rotate: `${-rotate}deg` }] }}>
      <Svg width={width} height={height} viewBox="0 0 100 120">
        <Polygon points="50,2 8,44 50,44" fill={facets.b} />
        <Polygon points="50,2 92,44 50,44" fill={facets.a} />
        <Polygon points="8,44 50,86 50,44" fill={facets.d} />
        <Polygon points="92,44 50,86 50,44" fill={facets.c} />
        <Path d="M50 2V86M8 44H92" stroke={line} strokeWidth={2} strokeLinecap="round" />
        {tail ? (
          <Path
            d="M50 86C38 94 62 100 50 108C44 112 56 116 50 120"
            stroke={line}
            strokeWidth={3}
            strokeLinecap="round"
            fill="none"
          />
        ) : null}
      </Svg>
    </View>
  );
}

// Logo Kriwils: layang-layang dengan warna jawaban tema saat ini.
export function KriwilsLogo({ size = 44 }: { size?: number }) {
  const t = useTheme();
  return (
    <View accessible accessibilityLabel="Kriwils" style={{ width: size, height: size }}>
      <Kite
        width={size}
        height={size}
        facets={{ a: t.answers[0], b: t.answers[1], c: t.answers[2], d: t.answers[3] }}
        line={t.label}
        tail={false}
      />
    </View>
  );
}

// Lencana huruf jawaban: belah ketupat berisi huruf A sampai D, supaya arti
// jawaban tidak hanya bergantung pada warna.
export function AnswerBadge({
  letter,
  background,
  color,
  size = 36,
}: {
  letter: string;
  background: string;
  color: string;
  size?: number;
}) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} viewBox="0 0 36 36" style={{ position: 'absolute' }}>
        <Polygon points="18,1 35,18 18,35 1,18" fill={background} />
      </Svg>
      <Text style={{ fontFamily: font.displaySemi, fontSize: 20, lineHeight: 26, color }}>
        {letter}
      </Text>
    </View>
  );
}

// Ikon "spark" dari Figma: bintang empat titik bergaris tebal, bukan glyph Ionicons.
export function Spark({ size = 22, color }: { size?: number; color: string }) {
  return (
    <View aria-hidden pointerEvents="none" style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 22 22">
        <Path
          d="M 11 3.67 L 12.65 8.43 L 17.42 10.08 L 12.65 11.73 L 11 16.5 L 9.35 11.73 L 4.58 10.08 L 9.35 8.43 Z"
          stroke={color}
          strokeWidth={2.4}
          strokeLinejoin="round"
          fill="none"
        />
      </Svg>
    </View>
  );
}
