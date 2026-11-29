import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Kite, KriwilsLogo } from '@/components/Brand';
import { Text } from '@/components/Text';
import { strings } from '@/strings';
import { font, type, useTheme } from '@/theme/theme';

// Kerangka layar masuk dan daftar: logo, judul, formulir, lalu dua layang-layang
// di sudut kanan bawah sebagai hiasan (tidak menyentuh isi, tidak terbaca layar).
export function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const facets = { a: t.answers[0], b: t.answers[1], c: t.answers[2], d: t.answers[3] };
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: t.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={{ flex: 1 }}>
        <View style={styles.kites} pointerEvents="none">
          <View style={{ position: 'absolute', right: 6.5, bottom: 80 }}>
            <Kite width={120} height={144} facets={facets} line={t.label} rotate={12} />
          </View>
          <View style={{ position: 'absolute', right: 156, bottom: 37.5 }}>
            <Kite
              width={64}
              height={76}
              facets={{ a: facets.c, b: facets.a, c: facets.d, d: facets.b }}
              line={t.label}
              rotate={-14}
            />
          </View>
        </View>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingTop: insets.top + 32,
            paddingBottom: 220,
            paddingHorizontal: 24,
          }}
        >
          <View style={styles.brandRow}>
            <KriwilsLogo size={48} />
            <Text style={[styles.brand, { color: t.tint }]}>{strings.appName}</Text>
          </View>
          <View style={{ marginTop: 20, marginBottom: 20, gap: 6 }}>
            <Text
              accessibilityRole="header"
              style={[type.largeTitle, { color: t.label, fontSize: 38, lineHeight: 42 }]}
            >
              {title}
            </Text>
            <Text style={[type.body, { color: t.secondaryLabel }]}>{subtitle}</Text>
          </View>
          {children}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brand: { fontFamily: font.display, fontSize: 34.56, lineHeight: 43, letterSpacing: -0.5 },
  kites: { position: 'absolute', right: 0, bottom: 0, left: 0, height: 240 },
});
