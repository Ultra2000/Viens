import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Icon, KichillLogo, PosterArt, Screen, T, useActionSheet } from '@/components';
import { notify } from '@/data/notify';
import { signInWithTestToken } from '@/data/session';
import { TEST_ACCOUNTS } from '@/data/testAccounts';
import { colors, fonts, radius, stroke } from '@/theme';
import { PosterDeck } from './PosterDeck';

/**
 * L'accueil de l'app, avant d'avoir un compte : tout tient sur un écran, sans défiler.
 * Le site garde sa page de présentation (HomeScreen) : là-bas, on découvre Kichill.
 */
export function AppHome() {
  const router = useRouter();
  const { height } = useWindowDimensions();
  const small = height < 700;

  return (
    <Screen
      fill
      gap={small ? 12 : 16}
      footer={
        <View style={{ gap: 8 }}>
          <Button onPress={() => router.push('/bienvenue')}>Organiser une soirée</Button>
          <Button variant="secondary" onPress={() => router.push('/code')}>
            J’ai un code de soirée
          </Button>
          <Button variant="ghost" onPress={() => router.push('/profil?mode=email')} style={{ marginBottom: -12 }}>
            J’ai déjà un compte
          </Button>
        </View>
      }
    >
      <View style={styles.header}>
        <KichillLogo size={small ? 26 : 30} />
        <TestAccounts />
      </View>

      <T variant="screenTitle" accessibilityRole="header" style={small ? styles.titleSmall : styles.title}>
        {'Organise tes soirées.\nRetrouve tes amis.\nGarde les souvenirs.'}
      </T>

      <PosterDeck onPick={({ kind, color }) => router.push({ pathname: '/bienvenue', params: { kind, color } })} />

      <Pressable
        accessibilityRole="link"
        onPress={() => router.push({ pathname: '/bienvenue', params: { suite: 'liste' } })}
        style={({ pressed }) => [styles.wish, pressed && { opacity: 0.85 }]}
      >
        <View style={styles.wishArt}>
          <PosterArt motif="gift" color="pink" size={46} />
        </View>
        <View style={{ flex: 1 }}>
          <T variant="bodyStrong" style={{ fontFamily: fonts.sansExtraBold }}>
            Crée ta liste d’envies
          </T>
          <T variant="small" color={colors.inkMuted}>
            Chacun choisit quoi t’offrir
          </T>
        </View>
        <Icon name="chevronRight" size={20} strokeWidth={2.2} />
      </Pressable>
    </Screen>
  );
}

/** En développement seulement : entrer avec un des comptes de test. */
function TestAccounts() {
  const sheet = useActionSheet();
  if (!TEST_ACCOUNTS.length) return null;

  async function signInAs(token: string) {
    try {
      await signInWithTestToken(token);
    } catch (e) {
      notify('Compte de test indisponible', e instanceof Error ? e.message : undefined);
    }
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        hitSlop={10}
        onPress={() =>
          sheet.open({
            title: 'Comptes de test',
            text: 'Visible en développement seulement.',
            actions: TEST_ACCOUNTS.map((a) => ({ label: `${a.name} · ${a.role}`, run: () => signInAs(a.token) })),
          })
        }
      >
        <T variant="small" color={colors.inkMuted}>Comptes de test</T>
      </Pressable>
      {sheet.node}
    </>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 36 },
  title: { fontSize: 32, lineHeight: 35 },
  titleSmall: { fontSize: 25, lineHeight: 28 },
  wish: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    paddingRight: 14,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  wishArt: {
    width: 64,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    borderRightWidth: stroke,
    borderColor: colors.ink,
    backgroundColor: colors.partyPink,
  },
});
