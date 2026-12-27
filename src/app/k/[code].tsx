import { useState } from 'react';
import { Linking, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { ApiError } from '@/api/client';
import { AvatarStack, Button, EventPoster, potMotif, Screen, T, TextField } from '@/components';
import { de } from '@/data/format';
import { paymentLabel } from '@/data/gifts';
import { currencyInfo, formatNumber, maxDigits, money, moneyTitle, payIcon, shortMoney } from '@/data/money';
import { notify } from '@/data/notify';
import { deadlineLabel, potProgress } from '@/data/pots';
import { contributePot, usePotView } from '@/data/store';
import type { PotView } from '@/data/types';
import { MyNameField, useMyName } from '@/screens/MyName';
import { NotFound } from '@/screens/NotFound';
import { PayNumber } from '@/screens/PayNumber';
import { PublicBack } from '@/screens/PublicBack';
import { ErrorScreen, FormError, LoadingScreen } from '@/screens/StateViews';
import { colors, fonts, radius, shadow, stroke } from '@/theme';

function errorText(e: unknown) {
  if (e instanceof ApiError) return Object.values(e.fields)[0]?.[0] ?? e.message;
  return 'Une erreur est survenue.';
}

/**
 * Le lien d'un cadeau commun : kichill.com/k/<code>. Ouvert sans compte.
 * Chacun donne son prénom, vote pour une idée et dit combien il met ; il paie l'organisateur par son lien.
 */
export default function LienCagnotte() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { data, loading, error, reload } = usePotView(code);

  if (!data && loading) return <LoadingScreen />;
  if (!data && error === 'not_found') return <NotFound guest pot />;
  if (!data) return <ErrorScreen message={error ?? 'Cadeau commun introuvable.'} onRetry={reload} />;
  return <Cagnotte code={code} pot={data} loading={loading} reload={reload} />;
}

function Cagnotte({ code, pot, loading, reload }: { code: string; pot: PotView; loading: boolean; reload: () => Promise<void> }) {
  const me = pot.me;
  const { currency } = pot;
  const { amounts, name: currencyName } = currencyInfo(currency);
  const initial = me?.amount ? (amounts.find((a) => a === me.amount) ?? 'autre') : amounts[1];
  const myName = useMyName();
  const { name } = myName;
  const [amount, setAmount] = useState<number | 'autre'>(initial);
  const [custom, setCustom] = useState(initial === 'autre' && me?.amount ? String(me.amount) : '');
  // Avant de rejoindre, le vote attend le bouton « Je participe ».
  const [pendingIdea, setPendingIdea] = useState<string | null>(null);
  const [changing, setChanging] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const organizer = pot.owner.name;
  const value = amount === 'autre' ? Number.parseInt(custom, 10) || 0 : amount;
  const chosen = pot.ideas.find((i) => i.id === pot.chosenIdeaId);
  const payment = paymentLabel(pot.url);
  const deadline = deadlineLabel(pot.deadlineOn);
  const showAmountPicker = !me?.amount || changing;

  async function run(key: string, body: Parameters<typeof contributePot>[1]) {
    setBusy(key);
    setError(null);
    try {
      await contributePot(code, body);
      return true;
    } catch (e) {
      setError(errorText(e));
      return false;
    } finally {
      setBusy(null);
    }
  }

  function vote(idea: PotView['ideas'][number]) {
    if (!me) {
      setPendingIdea(pendingIdea === idea.id ? null : idea.id);
      return;
    }
    run(`idea:${idea.id}`, { ideaId: idea.mine ? null : idea.id });
  }

  async function participate() {
    if (!value) return;
    if (!me && !name.trim()) {
      setError('Donne ton prénom pour participer.');
      return;
    }
    const body = me ? { amount: value } : { name: name.trim(), amount: value, ...(pendingIdea ? { ideaId: pendingIdea } : {}) };
    if (!(await run('amount', body))) return;
    setChanging(false);
    setPendingIdea(null);
  }

  async function pay(url: string) {
    try {
      await Linking.openURL(url);
    } catch {
      notify('Impossible d’ouvrir le lien', url);
    }
  }

  return (
    <Screen gap={14} refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} tintColor={colors.ink} />}>
      <PublicBack mine={pot.isOwner} />
      <EventPoster
        title={pot.title}
        color={pot.color}
        motif={potMotif(pot.occasion)}
        layout="stack"
        height={230}
        titleSize={38}
        isHeading
        pop
        note={`organisé par ${organizer}`}
      />

      {pot.isOwner ? (
        <View style={[styles.banner, { backgroundColor: colors.lime }]}>
          <T variant="label">C’est ton cadeau commun : voici ce que voient les autres.</T>
          <T variant="small">Ils voient qui participe, pas les montants. Toi aussi, tu peux participer.</T>
        </View>
      ) : (
        <View style={{ gap: 4 }}>
          {deadline ? (
            <T variant="captionStrong" color={colors.inkMuted}>
              {`On participe ${deadline}`}
            </T>
          ) : null}
          <T variant="section">{`On se cotise pour ${pot.for}`}</T>
          <T variant="body" color={colors.inkSoft}>
            {`Chut, c’est une surprise ! Vote pour le cadeau et dis combien tu mets. Tu envoies ta part à ${organizer}.`}
          </T>
        </View>
      )}

      {pot.note ? (
        <View style={styles.note}>
          <T variant="small" color={colors.inkMuted}>
            {`Le mot ${de(organizer)}`}
          </T>
          <T variant="body">{pot.note}</T>
        </View>
      ) : null}

      <View style={styles.card}>
        <View style={styles.between}>
          <T style={styles.amount}>{money(pot.raised, currency)}</T>
          <T variant="small" color={colors.inkMuted}>
            {pot.goal ? `sur ${money(pot.goal, currency)}` : 'réunis'}
          </T>
        </View>
        {pot.goal ? (
          <View
            style={styles.track}
            accessibilityRole="progressbar"
            accessibilityLabel="Cagnotte"
            accessibilityValue={{ min: 0, max: pot.goal, now: pot.raised }}
          >
            <View style={[styles.fill, { width: `${potProgress(pot)}%` }]} />
          </View>
        ) : null}
        <View style={[styles.between, { marginTop: 4 }]}>
          {pot.names.length ? <AvatarStack people={pot.names.slice(0, 5)} more={Math.max(0, pot.names.length - 5)} size={26} /> : <View />}
          <T variant="captionStrong">
            {pot.contributors
              ? `${pot.contributors} participant${pot.contributors > 1 ? 's' : ''}`
              : 'Sois le premier à participer !'}
          </T>
        </View>
      </View>

      {chosen ? (
        <View style={[styles.option, styles.optionOn]}>
          <T variant="label" style={{ flex: 1 }}>{`C’est décidé : ${chosen.label}`}</T>
        </View>
      ) : pot.ideas.length ? (
        <View style={{ gap: 8 }}>
          <T variant="label" accessibilityRole="header">Vote pour le cadeau</T>
          <View accessibilityRole="radiogroup" accessibilityLabel="Idées de cadeau" style={{ gap: 6 }}>
            {pot.ideas.map((i) => {
              const on = me ? i.mine : pendingIdea === i.id;
              return (
                <Pressable
                  key={i.id}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  disabled={!!busy}
                  onPress={() => vote(i)}
                  style={({ pressed }) => [styles.option, on && styles.optionOn, pressed && { opacity: 0.7 }]}
                >
                  <View style={[styles.dot, on && { backgroundColor: colors.ink }]} />
                  <T variant="label" style={{ flex: 1 }}>
                    {i.label}
                  </T>
                  <T variant="smallBold">{busy === `idea:${i.id}` ? '…' : `${i.votes} vote${i.votes > 1 ? 's' : ''}`}</T>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      {showAmountPicker ? (
        <View style={{ gap: 10 }}>
          <T variant="label" accessibilityRole="header">
            {moneyTitle(me?.amount ? 'Change ta participation' : 'Ta participation', currency)}
          </T>
          {!me ? (
            <MyNameField me={myName} />
          ) : null}
          <View style={styles.amounts} accessibilityRole="radiogroup" accessibilityLabel="Montant">
            {[...amounts, 'autre' as const].map((a) => {
              const on = amount === a;
              return (
                <Pressable
                  key={a}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  onPress={() => setAmount(a)}
                  style={[styles.pill, on && { backgroundColor: colors.ink }]}
                >
                  <T variant="label" color={on ? colors.surface : colors.ink}>
                    {a === 'autre' ? 'Autre' : shortMoney(a, currency)}
                  </T>
                </Pressable>
              );
            })}
          </View>
          {amount === 'autre' ? (
            <TextField
              label={`Montant en ${currencyName}`}
              value={custom}
              onChangeText={(v) => setCustom(v.replace(/[^0-9]/g, ''))}
              placeholder={`Ex. ${formatNumber(amounts[0] * 2.5)}`}
              keyboardType="number-pad"
              maxLength={maxDigits(currency)}
            />
          ) : null}
          <Button icon={payIcon(currency)} onPress={participate} disabled={!value || !!busy} shadowColor={colors.partyPink}>
            {busy === 'amount' ? 'Envoi…' : `Je participe${value ? ` ${money(value, currency)}` : ''}`}
          </Button>
          <T variant="small" color={colors.inkMuted} style={{ textAlign: 'center' }}>
            {`Tu paies directement ${organizer}. Kichill ne touche jamais à l’argent.`}
          </T>
          {changing ? (
            <Pressable accessibilityRole="button" onPress={() => setChanging(false)} style={{ alignSelf: 'center' }} hitSlop={6}>
              <T variant="captionStrong" color={colors.inkMuted}>Annuler</T>
            </Pressable>
          ) : null}
        </View>
      ) : (
        <View style={[styles.card, { backgroundColor: colors.lime }]}>
          <T variant="label">{`Tu participes : ${money(me?.amount ?? 0, currency)}`}</T>
          <T variant="small">
            {pot.payPhone
              ? `Envoie ta part à ${organizer} sur ce numéro${pot.url ? ', ou par son lien' : ''}.`
              : pot.url
              ? `Envoie ta part à ${organizer}${payment ? ` sur ${payment}` : ''}.`
              : `Vois avec ${organizer} comment lui envoyer ta part.`}
          </T>
          {pot.payPhone ? <PayNumber phone={pot.payPhone} network={pot.payNetwork} /> : null}
          {pot.url ? (
            <Button icon={payIcon(currency)} onPress={() => pay(pot.url!)} style={{ marginTop: 4 }}>
              {payment ? `Payer via ${payment}` : 'Ouvrir le lien de paiement'}
            </Button>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 16, flexWrap: 'wrap', marginTop: 4 }}>
            <Pressable accessibilityRole="button" onPress={() => setChanging(true)} hitSlop={6}>
              <T variant="captionStrong" color={colors.violet}>Changer le montant</T>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => run('cancel', { amount: 0 })} hitSlop={6} disabled={!!busy}>
              <T variant="captionStrong" color={colors.danger}>{busy === 'cancel' ? '…' : 'Je ne participe plus'}</T>
            </Pressable>
          </View>
        </View>
      )}

      <FormError message={error} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  banner: { gap: 2, borderWidth: stroke, borderColor: colors.ink, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10 },
  note: { gap: 2, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.inkMuted, borderRadius: 16, padding: 12 },
  card: {
    gap: 8,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 22,
    boxShadow: shadow.pop,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  amount: { fontFamily: fonts.display, fontSize: 32, lineHeight: 36, letterSpacing: -1, color: colors.ink },
  track: {
    height: 12,
    borderRadius: 6,
    borderWidth: stroke,
    borderColor: colors.ink,
    backgroundColor: colors.ground,
    overflow: 'hidden',
  },
  fill: { height: '100%', backgroundColor: colors.partyPink },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: stroke,
    borderColor: colors.ink,
    backgroundColor: colors.surface,
  },
  optionOn: { backgroundColor: colors.lime, boxShadow: shadow.popSm },
  dot: { width: 18, height: 18, borderRadius: 9, borderWidth: stroke, borderColor: colors.ink, backgroundColor: colors.surface },
  amounts: { flexDirection: 'row', gap: 8 },
  pill: {
    flex: 1,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: stroke,
    borderColor: colors.ink,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
