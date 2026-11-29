import { StyleSheet, TextInput, View } from 'react-native';

import { Text } from '@/components/Text';
import { font, radius, useTheme } from '@/theme/theme';

const LENGTH = 6;

// Kode kuis 6 karakter ditampilkan sebagai kotak per karakter. Isian aslinya
// adalah satu TextInput transparan di atas kotak-kotak itu, jadi papan ketik,
// tempel, dan pembaca layar bekerja seperti kolom teks biasa.
export function CodeBoxes({
  label,
  value,
  onChangeText,
  placeholder,
  error,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  error?: boolean;
}) {
  const t = useTheme();
  const chars = value.split('');
  return (
    <View>
      <View style={styles.row} pointerEvents="none" accessible={false}>
        {Array.from({ length: LENGTH }, (_, i) => {
          const active = chars.length < LENGTH && i === chars.length;
          return (
            <View
              key={i}
              style={[
                styles.box,
                {
                  backgroundColor: t.surfaceAlt,
                  borderColor: active ? t.tint : t.separator,
                  borderWidth: active ? 2 : 1,
                },
              ]}
            >
              <Text style={[styles.char, { color: t.tint }]}>{chars[i] ?? ''}</Text>
            </View>
          );
        })}
      </View>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        accessibilityLabel={label}
        placeholder={placeholder}
        placeholderTextColor="transparent"
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={8}
        caretHidden
        style={styles.input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 5 },
  box: {
    width: 42,
    height: 56,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  char: { fontFamily: font.displaySemi, fontSize: 28, lineHeight: 34 },
  input: { ...(StyleSheet.absoluteFill as object), opacity: 0.02, fontSize: 28 },
});
