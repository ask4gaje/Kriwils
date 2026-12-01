import * as DocumentPicker from 'expo-document-picker';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import { Banner, Icon } from '@/components/ui';
import { strings } from '@/strings';
import { font, radius, useTheme } from '@/theme/theme';

export const MAX_PDF_BYTES = 5 * 1024 * 1024;

export type PickedPdf = { name: string; size: number; uri: string; file?: Blob };

export const sizeLabel = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;

// Sumber PDF (Figma Kriwils 13 sampai 19): belum memilih, terpilih,
// mengunggah, dan pesan galat di bawah kotak berkas.
export function PdfSource({
  value,
  uploading,
  error,
  onPick,
  onTooBig,
}: {
  value: PickedPdf | null;
  uploading: boolean;
  error: string | null;
  onPick: (f: PickedPdf) => void;
  onTooBig: () => void;
}) {
  const t = useTheme();

  const choose = async () => {
    const res = await DocumentPicker.getDocumentAsync({
      type: 'application/pdf',
      // Salinan di cache ditolak expo-file-system di HP (tanpa izin READ), URI asli bisa dibaca.
      copyToCacheDirectory: false,
    });
    const asset = res.canceled ? null : res.assets[0];
    if (!asset) return;
    // Cek di app supaya berkas besar tidak diunggah sia-sia. IL tetap memeriksa ulang.
    if ((asset.size ?? 0) > MAX_PDF_BYTES) return onTooBig();
    onPick({ name: asset.name, size: asset.size ?? 0, uri: asset.uri, file: asset.file });
  };

  return (
    <View style={{ gap: 12 }}>
      <Text style={[s.hint, { color: t.secondaryLabel }]}>{strings.create.pdfPrivacy}</Text>
      <Pressable
        onPress={() => void choose()}
        disabled={uploading}
        accessibilityRole="button"
        accessibilityLabel={value ? strings.create.pdfChange : strings.create.pdfPick}
        accessibilityState={{ disabled: uploading, busy: uploading }}
        style={[s.drop, { backgroundColor: t.surface, borderColor: t.secondaryLabel }]}
      >
        {uploading ? (
          <>
            <ActivityIndicator color={t.tint} size="large" />
            <Text style={[s.name, { color: t.label }]}>{strings.create.pdfUploading}</Text>
            {value ? (
              <Text style={[s.hint, { color: t.secondaryLabel }]}>
                {`${value.name} · ${sizeLabel(value.size)}`}
              </Text>
            ) : null}
          </>
        ) : value ? (
          <>
            <Icon name="document-text-outline" size={32} color={t.tint} />
            <Text style={[s.name, { color: t.label }]}>{value.name}</Text>
            <Text style={[s.hint, { color: t.secondaryLabel }]}>{sizeLabel(value.size)}</Text>
            <Text style={[s.name, { color: t.tint }]}>{strings.create.pdfChange}</Text>
          </>
        ) : (
          <>
            <Icon name="cloud-upload-outline" size={32} color={t.tint} />
            <Text style={[s.pick, { color: t.tint }]}>{strings.create.pdfPick}</Text>
            <Text style={[s.hint, { color: t.secondaryLabel }]}>{strings.create.pdfLimit}</Text>
          </>
        )}
      </Pressable>
      {error ? <Banner text={error} /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  drop: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  pick: { fontFamily: font.w600, fontSize: 16, lineHeight: 24 },
  name: { fontFamily: font.w600, fontSize: 15, lineHeight: 22, textAlign: 'center' },
  hint: { fontSize: 13, lineHeight: 18 },
});
