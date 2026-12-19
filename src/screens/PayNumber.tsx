import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, T } from '@/components';
import { notify } from '@/data/notify';
import { colors, fonts, radius, stroke } from '@/theme';

/** Le numéro Mobile Money de l'organisateur, à copier dans son appli de paiement. */
export function PayNumber({ phone, network }: { phone: string; network: string | null }) {
  const [copied, setCopied] = useState(false);

  // « Numéro copié » revient à « Copier » au bout de quelques secondes.
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 4000);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy() {
    // Sans espaces : les applis de paiement ne les acceptent pas toutes.
    const ok = await Clipboard.setStringAsync(phone.replace(/[^\d+]/g, '')).catch(() => false);
    if (ok) setCopied(true);
    else notify('Impossible de copier le numéro', phone);
  }

  return (
    <View style={styles.box}>
      <View>
        <T variant="small" color={colors.inkMuted}>{network ?? 'Mobile Money'}</T>
        <T style={styles.number} selectable>{phone}</T>
      </View>
      <Button variant="secondary" icon={copied ? 'check' : undefined} onPress={copy}>
        {copied ? 'Numéro copié' : 'Copier le numéro'}
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: 10,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.md,
    padding: 12,
  },
  number: { fontFamily: fonts.display, fontSize: 22, lineHeight: 28, color: colors.ink },
});
