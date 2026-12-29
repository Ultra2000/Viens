import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Icon, KichillLogo, PastEventCard, Screen, T, type IconName } from '@/components';
import { deviceCurrency, payIcon } from '@/data/money';
import { signInWithTestToken } from '@/data/session';
import { TEST_ACCOUNTS } from '@/data/testAccounts';
import { notify } from '@/data/notify';
import { colors, fonts, radius, stroke } from '@/theme';
import { CodeSearch, OrDivider, OrganiseCard } from './CodeSearch';
import { PartySteps } from './PartySteps';

const FEATURES: { icon: IconName; color: string; title: string; text: string }[] = [
  { icon: 'bag', color: colors.partyPink, title: 'Qui ramène quoi', text: 'Chacun choisit dans ta liste, fini les 15 paquets de chips.' },
  { icon: 'calendar', color: colors.lime, title: 'Sondage de dates', text: 'Tes potes cochent leurs dispos, la bonne date ressort.' },
  { icon: 'chat', color: colors.lilac, title: 'Discussion', text: 'Messages, sondages express et infos épinglées.' },
  { icon: 'gift', color: colors.tangerine, title: 'Tirage de cadeaux', text: 'Noël, bureau, coloc : chacun découvre à qui il offre.' },
  { icon: payIcon(deviceCurrency()), color: colors.lime, title: 'Cagnotte surprise', text: 'On vote, on se cotise, la personne fêtée ne voit rien.' },
  { icon: 'image', color: colors.partyPink, title: 'Photos et souvenirs', text: 'Après la fête, toutes les photos au même endroit.' },
];

/**
 * 23 · Accueil du site, avant d'avoir un compte (l'app a le sien : AppHome) : rejoindre une soirée avec un code,
 * ou en organiser une (on demande alors le prénom). Puis ce que fait l'app, à essayer sur place.
 */
export function HomeScreen() {
  const router = useRouter();
  const organise = () => router.push('/bienvenue');

  async function signInAs(token: string) {
    try {
      await signInWithTestToken(token);
    } catch (e) {
      notify('Compte de test indisponible', e instanceof Error ? e.message : undefined);
    }
  }

  return (
    <Screen gap={14}>
      <View style={styles.header}>
        <KichillLogo size={28} />
        <Pressable
          accessibilityRole="button"
          accessibilityHint="Retrouver tes soirées avec ton e-mail"
          onPress={() => router.push('/profil?mode=email')}
          style={({ pressed }) => [styles.mine, pressed && { opacity: 0.8 }]}
        >
          <T variant="label">Mes soirées</T>
        </Pressable>
      </View>

      <T variant="section" color={colors.inkSoft}>
        Organise tes soirées. Retrouve tes amis. Garde les souvenirs.
      </T>

      <T variant="screenTitle" accessibilityRole="header" style={styles.title}>
        {'Tu as un code\nde soirée ?'}
      </T>

      <CodeSearch />
      <OrDivider />
      <OrganiseCard onPress={organise} />

      <View style={{ marginTop: 22 }}>
        <PartySteps />
      </View>

      <View style={{ gap: 6, marginTop: 22 }}>
        <T variant="cardTitle" accessibilityRole="header" style={{ fontSize: 26, lineHeight: 28 }}>
          Tout ce que tu peux faire
        </T>
        <T variant="body" color={colors.inkMuted}>
          Pour la fête, et pour les cadeaux.
        </T>
      </View>
      {/* La liste d'envies, mise en avant : pleine largeur, en tête, et on peut la créer directement. */}
      <PastEventCard
        title="Liste d’envies"
        color="pink"
        motif="gift"
        details="Chacun choisit quoi t’offrir"
        tag="Créer ma liste"
        tagHighlight
        href={{ pathname: '/bienvenue', params: { suite: 'liste' } }}
        pop
      />
      <View style={styles.grid}>
        {FEATURES.map((f) => (
          <View key={f.title} style={styles.feature}>
            <View style={[styles.featureIcon, { backgroundColor: f.color }]}>
              <Icon name={f.icon} size={20} />
            </View>
            <T variant="bodyStrong" style={{ fontFamily: fonts.sansExtraBold, lineHeight: 18 }}>
              {f.title}
            </T>
            <T variant="small" color={colors.inkMuted} style={{ fontFamily: fonts.sans, lineHeight: 17 }}>
              {f.text}
            </T>
          </View>
        ))}
      </View>

      <View style={styles.cta}>
        <T variant="cardTitle" color={colors.surface} style={{ fontSize: 22, lineHeight: 24 }}>
          Ta prochaine soirée mérite mieux qu’un groupe WhatsApp.
        </T>
        <Pressable accessibilityRole="button" onPress={organise} style={({ pressed }) => [styles.ctaButton, pressed && { opacity: 0.85 }]}>
          <T variant="bodyStrong" style={{ fontFamily: fonts.sansExtraBold, fontSize: 16 }}>
            Créer ma soirée
          </T>
        </Pressable>
      </View>

      {TEST_ACCOUNTS.length ? (
        <View style={{ gap: 8 }}>
          <T variant="label">Comptes de test (développement)</T>
          {TEST_ACCOUNTS.map((a) => (
            <Button key={a.name} variant="secondary" onPress={() => signInAs(a.token)}>
              {`${a.name} · ${a.role}`}
            </Button>
          ))}
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8 },
  mine: {
    minHeight: 44,
    paddingHorizontal: 14,
    justifyContent: 'center',
    borderRadius: 14,
    borderWidth: stroke,
    borderColor: colors.ink,
    backgroundColor: colors.surface,
  },
  title: { fontSize: 34, lineHeight: 35, marginTop: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  feature: {
    width: '48%',
    flexGrow: 1,
    gap: 8,
    padding: 12,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 18,
  },
  featureIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: stroke,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cta: { marginTop: 10, gap: 12, padding: 18, borderRadius: 22, backgroundColor: colors.ink },
  ctaButton: {
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    borderWidth: stroke,
    borderColor: colors.surface,
    backgroundColor: colors.lime,
  },
});
