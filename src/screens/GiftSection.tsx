import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { ApiError } from '@/api/client';
import { Button, T, TextField } from '@/components';
import { paymentLabel } from '@/data/gifts';
import { currencyInfo, formatNumber, maxDigits, money, moneyTitle, payIcon, shortMoney } from '@/data/money';
import { notify } from '@/data/notify';
import { contributeGift } from '@/data/store';
import type { Invitation, InvitationGift } from '@/data/types';
import { colors, fonts, radius, shadow, stroke } from '@/theme';
import { PayNumber } from './PayNumber';
import { FormError } from './StateViews';

function errorText(e: unknown) {
  if (e instanceof ApiError) return Object.values(e.fields)[0]?.[0] ?? e.message;
  return 'Une erreur est survenue.';
}

/**
 * 11 · Cadeau commun — participer (invité).
 * Avec le mode surprise, n'apparaît qu'aux invités venus par le lien des complices.
 */
export function GiftSection({ code, invitation, gift }: { code: string; invitation: Invitation; gift: InvitationGift }) {
  const answered = !!invitation.me;
  // L'organisateur qui regarde son invitation : aperçu, il ne vote pas (il gère depuis « Cadeau commun »).
  const preview = invitation.isHost && !answered;
  const mine = gift.me;
  const { currency } = gift;
  const { amounts, name: currencyName } = currencyInfo(currency);
  const initial = mine?.amount ? (amounts.find((a) => a === mine.amount) ?? 'autre') : amounts[1];
  const [amount, setAmount] = useState<number | 'autre'>(initial);
  const [custom, setCustom] = useState(initial === 'autre' && mine?.amount ? String(mine.amount) : '');
  const [changing, setChanging] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const value = amount === 'autre' ? Number.parseInt(custom, 10) || 0 : amount;
  const pct = gift.goal ? Math.min(100, Math.round((gift.raised / gift.goal) * 100)) : 0;
  const chosen = gift.ideas.find((i) => i.id === gift.chosenIdeaId);
  const payment = paymentLabel(gift.url);
  const host = invitation.host.name;

  async function run(key: string, body: Parameters<typeof contributeGift>[1]) {
    setBusy(key);
    setError(null);
    try {
      await contributeGift(code, body);
      return true;
    } catch (e) {
      setError(errorText(e));
      return false;
    } finally {
      setBusy(null);
    }
  }

  /** Toucher une idée : voter, ou expliquer pourquoi ce n'est pas encore possible. */
  function vote(idea: InvitationGift['ideas'][number]) {
    if (preview) {
      notify('Aperçu de ton invitation', 'Ce sont tes invités qui votent ici. Toi, tu gères les idées depuis « Cadeau commun ».');
      return;
    }
    if (!answered) {
      notify('Réponds d’abord à l’invitation', 'Donne ton prénom et ta réponse plus bas, puis vote pour le cadeau.');
      return;
    }
    run(`idea:${idea.id}`, { ideaId: idea.mine ? null : idea.id });
  }

  async function participate() {
    if (!value) return;
    if (!(await run('amount', { amount: value }))) return;
    setChanging(false);
    // Le numéro s'affiche aussitôt, avec le lien s'il y en a un : à l'invité de choisir.
    if (gift.payPhone) return;
    if (gift.url) {
      try {
        await Linking.openURL(gift.url);
      } catch {
        notify('Impossible d’ouvrir le lien', gift.url);
      }
    } else {
      notify('C’est noté !', `Vois avec ${host} comment lui envoyer ta part.`);
    }
  }

  const showAmountPicker = answered && (!mine?.amount || changing);

  return (
    <View style={{ gap: 14 }}>
      <View style={styles.card}>
        {gift.surprise ? (
          <View style={styles.badgeRow}>
            <View style={styles.badge}>
              <T variant="smallBold" color={colors.surface} style={{ fontSize: 11 }}>
                Surprise
              </T>
            </View>
            <T variant="small" color={colors.inkMuted}>
              {`${gift.for ?? 'La personne fêtée'} ne voit pas cette partie`}
            </T>
          </View>
        ) : null}
        <T style={styles.title} accessibilityRole="header">
          {gift.for ? 'On se cotise pour son cadeau' : 'On se cotise pour un cadeau commun'}
        </T>
        <View style={styles.between}>
          <T variant="label">{gift.goal ? `${money(gift.raised, currency)} sur ${money(gift.goal, currency)}` : `${money(gift.raised, currency)} réunis`}</T>
          <T variant="small" color={colors.inkMuted}>
            {`${gift.contributors} participant${gift.contributors > 1 ? 's' : ''}`}
          </T>
        </View>
        {gift.goal ? (
          <View
            style={styles.track}
            accessibilityRole="progressbar"
            accessibilityLabel="Cagnotte"
            accessibilityValue={{ min: 0, max: gift.goal, now: gift.raised }}
          >
            <View style={[styles.fill, { width: `${pct}%` }]} />
          </View>
        ) : null}
      </View>

      {chosen ? (
        <View style={[styles.option, styles.optionOn]}>
          <T variant="label" style={{ flex: 1 }}>{`C’est décidé : ${chosen.label}`}</T>
        </View>
      ) : gift.ideas.length ? (
        <View style={{ gap: 8 }}>
          <T variant="label" accessibilityRole="header">Vote pour le cadeau</T>
          {preview ? (
            <T variant="small" color={colors.inkMuted}>
              Aperçu : tes invités votent ici. Tu gères les idées depuis « Cadeau commun ».
            </T>
          ) : !answered ? (
            <T variant="small" color={colors.inkMuted}>
              Réponds d’abord à l’invitation (plus bas) pour voter et participer.
            </T>
          ) : null}
          <View accessibilityRole="radiogroup" accessibilityLabel="Idées de cadeau" style={{ gap: 6 }}>
            {gift.ideas.map((i) => (
              <Pressable
                key={i.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: i.mine, disabled: !answered }}
                disabled={!!busy}
                onPress={() => vote(i)}
                style={({ pressed }) => [
                  styles.option,
                  i.mine && styles.optionOn,
                  !answered && { opacity: 0.6 },
                  pressed && { opacity: 0.7 },
                ]}
              >
                <View style={[styles.dot, i.mine && { backgroundColor: colors.ink }]} />
                <T variant="label" style={{ flex: 1 }}>
                  {i.label}
                </T>
                <T variant="smallBold">{busy === `idea:${i.id}` ? '…' : `${i.votes} vote${i.votes > 1 ? 's' : ''}`}</T>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {!answered ? (
        gift.ideas.length && !chosen ? null : (
          <T variant="body" color={colors.inkMuted}>
            {preview
              ? 'Aperçu : tes invités indiquent ici combien ils mettent.'
              : 'Réponds d’abord à l’invitation (plus bas) pour participer.'}
          </T>
        )
      ) : showAmountPicker ? (
        <View style={{ gap: 8 }}>
          <T variant="label" accessibilityRole="header">{moneyTitle('Ta participation', currency)}</T>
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
            {busy === 'amount'
              ? 'Envoi…'
              : `Participer${value ? ` ${money(value, currency)}` : ''}${payment && !gift.payPhone ? ` via ${payment}` : ''}`}
          </Button>
          <T variant="small" color={colors.inkMuted} style={{ textAlign: 'center' }}>
            {`Tu paies directement ${host}. Kichill ne touche jamais à l’argent.`}
          </T>
        </View>
      ) : (
        <View style={[styles.option, styles.optionOn, { height: undefined, paddingVertical: 12, flexDirection: 'column', alignItems: 'stretch', gap: 6 }]}>
          <T variant="label">{`Tu participes : ${money(mine?.amount ?? 0, currency)}`}</T>
          {gift.payPhone ? (
            <>
              <T variant="small">{`Envoie ta part à ${host} sur ce numéro${gift.url ? ', ou par son lien' : ''}.`}</T>
              <PayNumber phone={gift.payPhone} network={gift.payNetwork} />
            </>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 16, flexWrap: 'wrap' }}>
            {gift.url ? (
              <Pressable accessibilityRole="link" onPress={() => Linking.openURL(gift.url!)} hitSlop={6}>
                <T variant="captionStrong" color={colors.violet}>{payment ? `Payer via ${payment}` : 'Ouvrir le lien de paiement'}</T>
              </Pressable>
            ) : null}
            <Pressable accessibilityRole="button" onPress={() => setChanging(true)} hitSlop={6}>
              <T variant="captionStrong" color={colors.violet}>Changer</T>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => run('cancel', { amount: 0 })} hitSlop={6} disabled={!!busy}>
              <T variant="captionStrong" color={colors.danger}>{busy === 'cancel' ? '…' : 'Je ne participe plus'}</T>
            </Pressable>
          </View>
        </View>
      )}

      <FormError message={error} />
    </View>
  );
}

const styles = StyleSheet.create({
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
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  badge: { backgroundColor: colors.ink, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  title: { fontFamily: fonts.display, fontSize: 22, lineHeight: 25, letterSpacing: -0.5, color: colors.ink },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  track: {
    height: 10,
    borderRadius: 5,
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
