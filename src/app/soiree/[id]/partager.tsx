import { useEffect, useRef, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import type Svg from 'react-native-svg';
import { Button, EventPoster, IconButton, partyMotif, QrCode, T } from '@/components';
import { formatShort } from '@/data/format';
import { notify, shareLink } from '@/data/notify';
import { useParty } from '@/data/store';
import type { Party } from '@/data/types';
import { colors, radius, shadow, stroke } from '@/theme';

/** Le lien sans « https:// », comme on l'écrit à la main. */
function short(url: string) {
  return url.replace(/^https?:\/\//, '');
}

/** 22 · Partager l'invitation : aperçu, QR code, WhatsApp / SMS, copier le lien. */
export default function Partager() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { data: party } = useParty(id);

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace(`/soiree/${id}`);
  }

  return (
    <View style={styles.root}>
      <Pressable style={styles.backdrop} onPress={close} accessibilityRole="button" accessibilityLabel="Fermer" />
      {party ? <Sheet party={party} onClose={close} /> : null}
    </View>
  );
}

function Sheet({ party, onClose }: { party: Party; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const qr = useRef<Svg>(null);
  const [copied, setCopied] = useState(false);
  const link = party.shareUrl;
  const message = `${party.title} : tu viens ? ${link}`;

  // « Lien copié » revient à « Copier le lien » au bout de quelques secondes.
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 4000);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy() {
    const ok = await Clipboard.setStringAsync(link);
    if (ok) setCopied(true);
    else notify('Impossible de copier le lien', link);
  }

  async function open(url: string, fallback: string) {
    try {
      await Linking.openURL(url);
    } catch {
      notify(fallback);
    }
  }

  function whatsapp() {
    const text = encodeURIComponent(message);
    open(Platform.OS === 'web' ? `https://wa.me/?text=${text}` : `whatsapp://send?text=${text}`, 'WhatsApp n’est pas installé.');
  }

  function sms() {
    // iOS veut « sms:&body= », Android et le web « sms:?body= ».
    open(`sms:${Platform.OS === 'ios' ? '&' : '?'}body=${encodeURIComponent(message)}`, 'Impossible d’ouvrir les SMS.');
  }

  async function download() {
    try {
      if (Platform.OS === 'web') {
        const { toDataURL } = await import('qrcode');
        const url = await toDataURL(link, { width: 1024, margin: 2, color: { dark: colors.ink, light: '#FFFFFF' } });
        const a = globalThis.document.createElement('a');
        a.href = url;
        a.download = `qr-${party.code}.png`;
        a.click();
        return;
      }
      const base64 = await new Promise<string>((resolve) => qr.current!.toDataURL(resolve, { width: 1024, height: 1024 }));
      const { File, Paths } = await import('expo-file-system');
      const Sharing = await import('expo-sharing');
      const file = new File(Paths.cache, `qr-${party.code}.png`);
      file.create({ overwrite: true });
      await file.write(base64, { encoding: 'base64' });
      await Sharing.shareAsync(file.uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'QR code de l’invitation' });
    } catch (e) {
      notify('Impossible d’enregistrer le QR code', e instanceof Error ? e.message : undefined);
    }
  }

  return (
    <View
      accessibilityViewIsModal
      accessibilityLabel="Partager l’invitation"
      style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 14 }]}
    >
      <View style={styles.grip} />
      <ScrollView contentContainerStyle={{ gap: 12 }} bounces={false} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <T variant="screenTitle" accessibilityRole="header" style={{ fontSize: 24, lineHeight: 28 }}>
            Partager l’invitation
          </T>
          <IconButton icon="close" label="Fermer" onPress={onClose} />
        </View>

        <View style={{ gap: 6 }}>
          <T variant="small" color={colors.inkMuted}>Aperçu dans une conversation</T>
          <View style={styles.preview}>
            <EventPoster title={party.title} color={party.color} motif={partyMotif(party.kind)} height={96} titleSize={24} bare />
            <View style={styles.previewText}>
              <T variant="smallBold" numberOfLines={1} style={{ fontSize: 13 }}>
                {`${party.host.name} t’invite${party.at ? ` · ${formatShort(party.at)}` : ''}`}
              </T>
              <T variant="small" color={colors.inkMuted} numberOfLines={1}>
                {`${short(link).split('/')[0]} · Réponds en 1 clic, sans appli`}
              </T>
            </View>
          </View>
        </View>

        <View style={styles.qrCard}>
          <View style={styles.qrBox}>
            <QrCode ref={qr} value={link} size={104} label="QR code de l’invitation" />
          </View>
          <View style={{ flex: 1, gap: 6 }}>
            <T variant="label" style={{ fontFamily: 'DMSans_800ExtraBold' }}>QR code</T>
            <T variant="small" color={colors.inkMuted}>
              {`À scanner sur place, ou à imprimer sur la porte${party.place ? ` (${party.place})` : ''}.`}
            </T>
            <Pressable onPress={download} accessibilityRole="button" style={({ pressed }) => [styles.download, pressed && { opacity: 0.7 }]}>
              <T variant="captionStrong">Télécharger</T>
            </Pressable>
          </View>
        </View>

        <View style={styles.apps}>
          <AppButton label="WhatsApp" onPress={whatsapp} />
          <AppButton label="SMS" onPress={sms} />
          <AppButton label="Autres…" onPress={() => shareLink(party.title, link)} />
        </View>

        <Button icon={copied ? 'check' : undefined} onPress={copy} shadowColor={colors.partyPink}>
          {copied ? `Lien copié : ${short(link)}` : 'Copier le lien'}
        </Button>
      </ScrollView>
    </View>
  );
}

function AppButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Partager par ${label.replace('…', '')}`}
      style={({ pressed }) => [styles.app, pressed && { backgroundColor: colors.line }]}
    >
      <T variant="captionStrong">{label}</T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(23, 19, 42, 0.55)' },
  sheet: {
    maxHeight: '92%',
    backgroundColor: colors.ground,
    borderTopWidth: stroke,
    borderColor: colors.ink,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 12,
    paddingHorizontal: 20,
    gap: 12,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  grip: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: '#C9C3D9' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  preview: {
    alignSelf: 'flex-end',
    width: 270,
    maxWidth: '85%',
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 4,
    overflow: 'hidden',
  },
  previewText: { paddingHorizontal: 12, paddingVertical: 8, borderTopWidth: stroke, borderColor: colors.ink },
  qrCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 20,
    boxShadow: shadow.pop,
    padding: 12,
  },
  qrBox: { borderRadius: 8, overflow: 'hidden' },
  download: {
    alignSelf: 'flex-start',
    height: 36,
    paddingHorizontal: 12,
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: stroke,
    borderColor: colors.ink,
    backgroundColor: colors.lime,
  },
  apps: { flexDirection: 'row', gap: 8 },
  app: {
    flex: 1,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    borderWidth: stroke,
    borderColor: colors.ink,
    backgroundColor: colors.surface,
  },
});
