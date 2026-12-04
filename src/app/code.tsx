import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Circle } from 'react-native-svg';
import { Button, HandNote, Icon, IconButton, Screen, T, useRevealFocused } from '@/components';
import { formatDate } from '@/data/format';
import { useSession } from '@/data/session';
import { findInvitation } from '@/data/store';
import type { Invitation } from '@/data/types';
import { FormError } from '@/screens/StateViews';
import { colors, fonts, posterAccent, posterColors, radius, shadow, stroke } from '@/theme';

/** Longueur des codes d'invitation (api : Party::uniqueCode). */
const CODE_LENGTH = 5;

/** 23 · Rejoindre une soirée avec le code donné par l'hôte (à l'oral, par SMS…). */
export default function CodeDeSoiree() {
  const router = useRouter();
  const session = useSession();
  const revealFocused = useRevealFocused();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [found, setFound] = useState<{ code: string; invitation: Invitation } | null>(null);

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  async function search() {
    const value = code.trim().toLowerCase();
    setFound(null);
    if (!new RegExp(`^[a-z0-9]{${CODE_LENGTH}}$`).test(value)) {
      setError(`Le code fait ${CODE_LENGTH} caractères, lettres et chiffres.`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const invitation = await findInvitation(value);
      if (invitation) setFound({ code: value, invitation });
      else setError('Aucune soirée avec ce code. Vérifie-le auprès de l’hôte.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Une erreur est survenue.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen gap={14}>
      <View style={styles.header}>
        <IconButton icon="chevronLeft" label="Retour" onPress={close} />
        <T variant="screenTitle" style={styles.brand}>
          Viens
        </T>
      </View>

      <T variant="screenTitle" accessibilityRole="header" style={{ marginTop: 8 }}>
        {'Tu as un code\nde soirée ?'}
      </T>

      <View style={{ gap: 10 }}>
        <View style={styles.labelRow}>
          <T variant="label" nativeID="code-label">
            {`Code à ${CODE_LENGTH} caractères`}
          </T>
          <HandNote rotate={4} size={20}>
            donné par l’hôte
          </HandNote>
        </View>
        <TextInput
          value={code}
          onChangeText={(v) => {
            setCode(v.replace(/[^a-z0-9]/gi, '').toUpperCase());
            setError(null);
          }}
          onFocus={revealFocused}
          onSubmitEditing={search}
          maxLength={CODE_LENGTH}
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="off"
          spellCheck={false}
          returnKeyType="search"
          placeholder="MJZ8E"
          placeholderTextColor={colors.placeholder}
          accessibilityLabel={`Code à ${CODE_LENGTH} caractères`}
          aria-labelledby="code-label"
          style={styles.input}
        />
        <Button onPress={search} disabled={busy || !code}>
          {busy ? 'Un instant…' : 'Trouver la soirée'}
        </Button>
        <FormError message={error} />
      </View>

      {found ? (
        <FoundCard invitation={found.invitation} onPress={() => router.push(`/c/${found.code}`)} />
      ) : null}

      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.or}>
        <View style={styles.orLine} />
        <T variant="captionStrong" color={colors.inkMuted}>
          ou
        </T>
        <View style={styles.orLine} />
      </View>

      <Pressable
        accessibilityRole="link"
        onPress={() => (session.status === 'signedIn' ? router.push('/creer') : router.replace('/'))}
        style={({ pressed }) => [styles.organise, pressed && { opacity: 0.85 }]}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <T variant="bodyStrong" style={{ fontFamily: fonts.sansExtraBold }}>
            Organise ta soirée
          </T>
          <T variant="caption">Une affiche, un lien, et c’est parti. Gratuit.</T>
        </View>
        <Icon name="chevronRight" size={22} strokeWidth={2.2} />
      </Pressable>
    </Screen>
  );
}

/** La soirée trouvée : un bout d'affiche, qui invite, quand, et le lien vers l'invitation. */
function FoundCard({ invitation, onPress }: { invitation: Invitation; onPress: () => void }) {
  const details = [`${invitation.host.name} t’invite`, invitation.at ? formatDate(invitation.at) : 'Date en sondage'].join(
    ' · ',
  );
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`Soirée trouvée : ${invitation.title}, ${details}. Voir l’invitation`}
      onPress={onPress}
      style={({ pressed }) => [styles.found, pressed && { opacity: 0.9 }]}
    >
      <View style={[styles.poster, { backgroundColor: posterColors[invitation.color] }]}>
        <Svg width={96} height={104} viewBox="0 0 96 104" style={StyleSheet.absoluteFill} aria-hidden>
          <Circle cx={74} cy={16} r={30} fill={colors.ink} />
          <Circle cx={36} cy={78} r={16} fill={posterAccent[invitation.color]} stroke={colors.ink} strokeWidth={1.5} />
        </Svg>
      </View>
      <View style={styles.foundBody}>
        <T variant="smallBold" color={colors.inkMuted}>
          Soirée trouvée
        </T>
        <T variant="cardTitle" numberOfLines={1} style={{ fontSize: 22, lineHeight: 26 }}>
          {invitation.title}
        </T>
        <T variant="caption" color={colors.inkMuted} numberOfLines={1}>
          {details}
        </T>
        <T variant="label" color={colors.violet} style={{ marginTop: 4, fontFamily: fonts.sansExtraBold }}>
          Voir l’invitation
        </T>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 8 },
  brand: { fontSize: 28, lineHeight: 32 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  input: {
    height: 64,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 18,
    backgroundColor: colors.surface,
    paddingHorizontal: 18,
    fontFamily: fonts.display,
    fontSize: 30,
    letterSpacing: 8,
    color: colors.ink,
    boxShadow: shadow.pop,
  },
  found: {
    flexDirection: 'row',
    minHeight: 104,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 20,
    overflow: 'hidden',
  },
  poster: { width: 96, borderRightWidth: stroke, borderColor: colors.ink, overflow: 'hidden' },
  foundBody: { flex: 1, paddingHorizontal: 14, paddingVertical: 12, gap: 2 },
  or: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8 },
  orLine: { flex: 1, height: 1.5, backgroundColor: colors.line },
  organise: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.lime,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.lg,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
});
