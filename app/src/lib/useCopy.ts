import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';

// Menyalin teks dan menandai "tersalin" selama dua detik.
export function useCopy(): { copied: boolean; copy: (text: string) => void } {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  return {
    copied,
    copy: (text) => {
      Clipboard.setStringAsync(text)
        .then(() => setCopied(true))
        .catch(() => setCopied(false));
    },
  };
}
