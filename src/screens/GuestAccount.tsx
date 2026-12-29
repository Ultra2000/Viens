import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Icon, T } from '@/components';
import { openNotificationSettings, registerForPush, usePushStatus } from '@/data/push';
import { GUEST_ACCOUNTS, useSession } from '@/data/session';
import { colors, radius, stroke } from '@/theme';

/** Proposer les notifications push, ou rappeler qu'elles sont coupées. Rien à l'écran si tout est réglé. */
export function PushPrompt({ why, whyDenied }: { why: string; whyDenied: string }) {
  const status = usePushStatus();
  if (status !== 'undetermined' && status !== 'denied') return null;
  const denied = status === 'denied';
  return (
    <View style={styles.prompt}>
      <Icon name="bell" />
      <View style={{ flex: 1, gap: 2 }}>
        <T variant="label">{denied ? 'Notifications coupées' : 'Sois prévenu tout de suite'}</T>
        <T variant="small" color={colors.inkSoft}>{denied ? whyDenied : why}</T>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => (denied ? openNotificationSettings() : registerForPush({ ask: true }))}
        style={({ pressed }) => [styles.promptButton, pressed && { opacity: 0.7 }]}
      >
        <T variant="smallBold" color={colors.surface}>{denied ? 'Réglages' : 'Activer'}</T>
      </Pressable>
    </View>
  );
}

/** Les notifications d'une soirée où je suis invité. */
export function GuestPushPrompt() {
  return (
    <PushPrompt
      why="Une notification la veille, si la date ou le lieu change, et quand on t’écrit."
      whyDenied="Réactive-les dans les réglages du téléphone pour suivre la soirée."
    />
  );
}

/**
 * En bas de l'invitation : ce que répondre implique.
 * Dans l'app, un compte avec juste le prénom est créé à la première réponse : on le dit avant.
 */
export function AccountNote({ answered, webText }: { answered: boolean; webText?: string }) {
  const router = useRouter();
  const { status } = useSession();

  if (GUEST_ACCOUNTS && status === 'signedIn') {
    return answered ? (
      <Button variant="ghost" onPress={() => router.dismissTo('/')}>
        Voir mes soirées
      </Button>
    ) : null;
  }
  const text = GUEST_ACCOUNTS
    ? 'Ton prénom suffit : on crée ton compte avec, pour te prévenir et garder la soirée'
    : webText;
  return text ? (
    <T variant="small" color={colors.inkMuted} style={{ textAlign: 'center' }}>
      {text}
    </T>
  ) : null;
}

const styles = StyleSheet.create({
  prompt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.lime,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.lg,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  promptButton: { backgroundColor: colors.ink, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 8 },
});
