import { View } from 'react-native';

import { Text } from '@/components/Text';
import { Button } from '@/components/ui';
import { useTheme } from '@/theme/theme';

// Konfirmasi di layar, bukan dialog peramban: dialog bisa diblokir sehingga
// tombol terasa tidak melakukan apa pun.
export function InlineConfirm({
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  busy,
}: {
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
}) {
  const t = useTheme();
  return (
    <View style={{ gap: 10 }}>
      <Text accessibilityLiveRegion="polite" style={{ color: t.label, textAlign: 'center' }}>
        {message}
      </Text>
      <Button title={confirmLabel} role="destructive" onPress={onConfirm} disabled={busy} />
      <Button title={cancelLabel} variant="outlined" onPress={onCancel} disabled={busy} />
    </View>
  );
}
