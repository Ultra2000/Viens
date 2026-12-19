import { useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ApiError } from '@/api/client';
import { AddField, Button, Card, CardRow, IconButton, Screen, Switch, T, TextField } from '@/components';
import { de, formatDate } from '@/data/format';
import { leadingIdea, paymentLabel } from '@/data/gifts';
import { currencyInfo, formatNumber, money, useMyCurrency } from '@/data/money';
import { confirmAction, shareMessage } from '@/data/notify';
import { addGiftIdea, deleteGiftIdea, updatePartyGift, useParty, type GiftPatch } from '@/data/store';
import type { Currency, Party, PartyGift } from '@/data/types';
import { CurrencyField } from '@/screens/CurrencyField';
import { NotFound } from '@/screens/NotFound';
import { ErrorScreen, FormError, LoadingScreen } from '@/screens/StateViews';
import { colors, fonts, posterColors, radius, shadow, stroke } from '@/theme';

function errorText(e: unknown) {
  if (e instanceof ApiError) return Object.values(e.fields)[0]?.[0] ?? e.message;
  return 'Une erreur est survenue.';
}

/** Lien https:// accepté tel quel ; on ajoute le préfixe s'il manque. */
function normalizeUrl(v: string) {
  const t = v.trim();
  if (!t) return null;
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
}

/** 10 · Cadeau commun — gérer (hôte) */
export default function CadeauCommun() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: party, loading, error, reload } = useParty(id);

  if (!party && loading) return <LoadingScreen />;
  if (!party && error === 'Introuvable.') return <NotFound />;
  if (!party || !party.gift) return <ErrorScreen message={error ?? 'Soirée introuvable.'} onRetry={reload} />;
  return party.gift.enabled ? (
    <Gerer party={party} gift={party.gift} loading={loading} reload={reload} />
  ) : (
    <Activer party={party} gift={party.gift} />
  );
}

function Header({ party }: { party: Party }) {
  const router = useRouter();
  return (
    <View style={styles.header}>
      <IconButton
        icon="chevronLeft"
        label="Retour"
        onPress={() => (router.canGoBack() ? router.back() : router.replace(`/soiree/${party.id}`))}
      />
      <View style={{ flex: 1 }}>
        <T variant="cardTitle" accessibilityRole="header">Cadeau commun</T>
        <T variant="caption" color={colors.inkMuted} numberOfLines={1}>
          {party.at ? `${party.title} · ${formatDate(party.at)}` : party.title}
        </T>
      </View>
    </View>
  );
}

type Reglage = { for: string; goal: string; url: string; currency: Currency };

/** Réglages communs à l'activation et à la modification. La devise ne change plus dès que quelqu'un participe. */
function Reglages({
  value,
  onChange,
  lockCurrency,
}: {
  value: Reglage;
  lockCurrency?: boolean;
  onChange: (v: Reglage) => void;
}) {
  return (
    <View style={{ gap: 12 }}>
      <TextField
        label="Pour qui ?"
        value={value.for}
        onChangeText={(v) => onChange({ ...value, for: v })}
        placeholder="Ex. Inès"
        autoCapitalize="words"
        maxLength={40}
      />
      <TextField
        label={`Objectif de la cagnotte (${currencyInfo(value.currency).symbol})`}
        value={value.goal}
        onChangeText={(v) => onChange({ ...value, goal: v.replace(/[^0-9]/g, '') })}
        placeholder={`Ex. ${formatNumber(currencyInfo(value.currency).goalExample)}`}
        keyboardType="number-pad"
        maxLength={9}
      />
      {lockCurrency ? null : <CurrencyField value={value.currency} onChange={(currency) => onChange({ ...value, currency })} />}
      <TextField
        label="Ton lien de paiement"
        value={value.url}
        onChangeText={(v) => onChange({ ...value, url: v })}
        placeholder={`Lien ${currencyInfo(value.currency).payment}`}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        maxLength={255}
      />
    </View>
  );
}

function toPatch(v: Reglage): GiftPatch {
  return { for: v.for.trim() || null, goal: Number.parseInt(v.goal, 10) || null, url: normalizeUrl(v.url), currency: v.currency };
}

/** Le cadeau n'est pas encore activé : on explique et on règle. */
function Activer({ party, gift }: { party: Party; gift: PartyGift }) {
  const mine = useMyCurrency();
  const [form, setForm] = useState<Reglage>({
    for: gift.for ?? '',
    goal: gift.goal ? String(gift.goal) : '',
    url: gift.url ?? party.kittyUrl ?? '',
    // Réactivé avec des participations : elles gardent leur devise.
    currency: gift.contributors || gift.accompliceUrl ? gift.currency : mine,
  });
  const [surprise, setSurprise] = useState(gift.surprise);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const accent = posterColors[party.color];

  async function activate() {
    setBusy(true);
    setError(null);
    try {
      await updatePartyGift(party.id, { enabled: true, surprise, ...toPatch(form) });
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }

  return (
    <Screen
      gap={16}
      footer={
        <View style={{ gap: 8 }}>
          <FormError message={error} />
          <Button icon="gift" onPress={activate} disabled={busy} shadowColor={accent}>
            {busy ? 'Activation…' : 'Activer le cadeau commun'}
          </Button>
          <T variant="small" color={colors.inkMuted} style={{ textAlign: 'center' }}>
            Les invités te paient directement. Kichill ne touche jamais à l’argent.
          </T>
        </View>
      }
    >
      <Header party={party} />
      <T variant="body" color={colors.inkSoft} style={{ lineHeight: 21 }}>
        Tes invités votent pour une idée de cadeau et disent combien ils mettent. Tu suis la cagnotte ici.
      </T>
      <Reglages value={form} onChange={setForm} lockCurrency={gift.contributors > 0} />
      <SurpriseCard who={form.for.trim()} value={surprise} onChange={setSurprise} />
    </Screen>
  );
}

function SurpriseCard({ who, value, onChange }: { who: string; value: boolean; onChange: (v: boolean) => void }) {
  const name = who || 'La personne fêtée';
  return (
    <View style={styles.surprise}>
      <View style={{ flex: 1, gap: 2 }}>
        <T variant="section" style={{ fontSize: 15 }}>Mode surprise</T>
        <T variant="small" style={{ fontFamily: fonts.sansMedium }}>
          {value
            ? `${name} voit la soirée, mais ni le cadeau ni la cagnotte.`
            : `Tout le monde voit le cadeau, ${who || 'la personne fêtée'} aussi.`}
        </T>
      </View>
      <Switch label="Mode surprise" value={value} onValueChange={onChange} />
    </View>
  );
}

/** Le cadeau est activé : cagnotte, idées et votes, lien des complices. */
function Gerer({ party, gift, loading, reload }: { party: Party; gift: PartyGift; loading: boolean; reload: () => Promise<void> }) {
  const [idea, setIdea] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Reglage>({
    for: gift.for ?? '',
    goal: gift.goal ? String(gift.goal) : '',
    url: gift.url ?? '',
    currency: gift.currency,
  });
  const accent = posterColors[party.color];

  const totalVotes = gift.ideas.reduce((n, i) => n + i.votes, 0);
  const maxVotes = Math.max(1, ...gift.ideas.map((i) => i.votes));
  const leader = leadingIdea(gift.ideas);
  const chosen = gift.ideas.find((i) => i.id === gift.chosenIdeaId) ?? null;
  const pct = gift.goal ? Math.min(100, Math.round((gift.raised / gift.goal) * 100)) : 0;
  const payment = paymentLabel(gift.url);
  const who = gift.for ?? 'la personne fêtée';

  async function run(key: string, fn: () => Promise<void>) {
    setBusy(key);
    setError(null);
    try {
      await fn();
      return true;
    } catch (e) {
      setError(errorText(e));
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function addIdea() {
    if (!idea.trim()) return;
    if (await run('idea', () => addGiftIdea(party.id, idea))) setIdea('');
  }

  async function removeIdea(id: string, label: string) {
    const ok = await confirmAction(`Retirer « ${label} » ?`, 'Les votes pour cette idée seront perdus.', 'Retirer');
    if (ok) await run(`del:${id}`, () => deleteGiftIdea(party.id, id));
  }

  async function saveSettings() {
    if (await run('settings', () => updatePartyGift(party.id, toPatch(form)))) setEditing(false);
  }

  async function disable() {
    const ok = await confirmAction(
      'Désactiver le cadeau commun ?',
      'Il disparaîtra des invitations. Les idées, votes et participations sont gardés si tu le réactives.',
      'Désactiver',
    );
    if (ok) await run('disable', () => updatePartyGift(party.id, { enabled: false }));
  }

  function shareAccomplices() {
    if (!gift.accompliceUrl) return;
    const message = `${party.title} : on se cotise pour le cadeau ${de(who)} ! Chut, c’est une surprise. Vote et participe ici : ${gift.accompliceUrl}`;
    return shareMessage(party.title, message, gift.accompliceUrl);
  }

  return (
    <Screen
      gap={14}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} tintColor={colors.ink} />}
      footer={
        chosen ? (
          <Button
            variant="secondary"
            onPress={() => run('choose', () => updatePartyGift(party.id, { chosenIdeaId: null }))}
            disabled={!!busy}
          >
            {busy === 'choose' ? '…' : `Choisi : ${chosen.label} · rouvrir les votes`}
          </Button>
        ) : leader ? (
          <Button
            icon="check"
            onPress={() => run('choose', () => updatePartyGift(party.id, { chosenIdeaId: Number(leader.id) }))}
            disabled={!!busy}
            shadowColor={colors.partyPink}
          >
            {busy === 'choose' ? 'Validation…' : `Valider : ${leader.label}`}
          </Button>
        ) : undefined
      }
    >
      <Header party={party} />

      <SurpriseCard
        who={gift.for ?? ''}
        value={gift.surprise}
        onChange={(v) => run('surprise', () => updatePartyGift(party.id, { surprise: v }))}
      />

      {gift.surprise && gift.accompliceUrl ? (
        <View style={[styles.linkCard, { backgroundColor: accent }]}>
          <T variant="smallBold">Lien des complices</T>
          <View style={styles.linkRow}>
            <View style={styles.linkBox}>
              <T variant="label" numberOfLines={1}>
                {gift.accompliceUrl.replace(/^https?:\/\//, '')}
              </T>
            </View>
            <Button variant="secondary" icon="share" onPress={shareAccomplices} style={{ borderRadius: radius.sm }}>
              Partager
            </Button>
          </View>
          <T variant="small" style={{ marginTop: 6 }}>
            {`À envoyer à tout le monde sauf ${who}. Ton lien habituel ne montre pas le cadeau.`}
          </T>
        </View>
      ) : null}

      <Card style={styles.kitty}>
        <View style={styles.between}>
          <T variant="captionStrong" style={{ fontFamily: fonts.sansBold }}>Cagnotte</T>
          <T variant="small" color={colors.inkMuted}>
            {gift.goal ? `objectif ${money(gift.goal, gift.currency)}` : 'pas d’objectif'}
          </T>
        </View>
        <T style={styles.amount}>{money(gift.raised, gift.currency)}</T>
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
        <View style={[styles.between, { marginTop: 10 }]}>
          <T variant="captionStrong">
            {`${gift.contributors} participant${gift.contributors > 1 ? 's' : ''}`}
          </T>
          <T variant="small" color={colors.inkMuted}>
            {gift.url ? (payment ? `Ton lien ${payment}` : 'Ton lien de paiement') : 'Pas de lien de paiement'}
          </T>
        </View>
      </Card>

      <View style={{ gap: 8 }}>
        <View style={styles.between}>
          <T variant="section" accessibilityRole="header">Idées et votes</T>
          <T variant="small" color={colors.inkMuted}>
            {`${totalVotes} vote${totalVotes > 1 ? 's' : ''}`}
          </T>
        </View>
        {gift.ideas.map((i) => {
          const isChosen = i.id === gift.chosenIdeaId;
          const isLeader = !chosen && leader?.id === i.id;
          return (
            <View key={i.id} style={[styles.idea, isChosen && { backgroundColor: colors.lime, boxShadow: shadow.popSm }]}>
              <View style={styles.between}>
                <T variant="label" style={{ flex: 1 }}>
                  {i.label}
                </T>
                {isChosen || isLeader ? (
                  <View style={styles.tag}>
                    <T variant="smallBold" style={{ fontSize: 11 }}>{isChosen ? 'choisi' : 'en tête'}</T>
                  </View>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Retirer ${i.label}`}
                  hitSlop={8}
                  onPress={() => removeIdea(i.id, i.label)}
                  disabled={!!busy}
                >
                  <T variant="label" color={colors.inkMuted}>
                    {busy === `del:${i.id}` ? '…' : '×'}
                  </T>
                </Pressable>
              </View>
              <View style={styles.voteRow}>
                <View style={styles.voteTrack}>
                  <View style={[styles.voteFill, { width: `${Math.round((i.votes / maxVotes) * 100)}%` }]} />
                </View>
                <T variant="smallBold" style={{ width: 56, textAlign: 'right' }}>
                  {`${i.votes} vote${i.votes > 1 ? 's' : ''}`}
                </T>
              </View>
            </View>
          );
        })}
        {gift.ideas.length < 10 ? (
          <AddField
            value={idea}
            onChangeText={setIdea}
            onAdd={addIdea}
            label="Proposer une idée"
            addLabel="Ajouter l’idée"
            placeholder={gift.ideas.length ? '+ Proposer une idée' : 'Ex. un appareil photo instantané'}
            maxLength={60}
          />
        ) : null}
      </View>

      <FormError message={error} />

      {editing ? (
        <Card style={{ padding: 14, gap: 12 }}>
          <Reglages value={form} onChange={setForm} lockCurrency={gift.contributors > 0} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button variant="secondary" onPress={saveSettings} disabled={!!busy} style={{ flex: 1 }}>
              {busy === 'settings' ? 'Enregistrement…' : 'Enregistrer'}
            </Button>
            <Button variant="ghost" onPress={() => setEditing(false)}>
              Annuler
            </Button>
          </View>
        </Card>
      ) : (
        <View style={styles.links}>
          <Pressable accessibilityRole="button" onPress={() => setEditing(true)} hitSlop={6}>
            <T variant="captionStrong" color={colors.violet}>Modifier les réglages</T>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={disable} hitSlop={6} disabled={!!busy}>
            <T variant="captionStrong" color={colors.danger}>
              {busy === 'disable' ? 'Désactivation…' : 'Désactiver'}
            </T>
          </Pressable>
        </View>
      )}

      {party.guests.some((g) => g.giftAmount) ? (
        <View style={{ gap: 8 }}>
          <T variant="section" accessibilityRole="header">Qui participe</T>
          <Card>
            {party.guests
              .filter((g) => g.giftAmount)
              .map((g, i, list) => (
                <CardRow key={g.id} last={i === list.length - 1}>
                  <T variant="label" style={{ flex: 1 }}>
                    {g.name}
                  </T>
                  <T variant="label">{money(g.giftAmount ?? 0, gift.currency)}</T>
                </CardRow>
              ))}
          </Card>
          <T variant="small" color={colors.inkMuted}>
            Montants déclarés par les invités : vérifie-les avec ton appli de paiement.
          </T>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  surprise: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.lime,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 20,
    boxShadow: shadow.pop,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  linkCard: { borderWidth: stroke, borderColor: colors.ink, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 14 },
  linkRow: { flexDirection: 'row', gap: 8, marginTop: 6 },
  linkBox: {
    flex: 1,
    height: 44,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  kitty: { paddingHorizontal: 16, paddingVertical: 14, borderRadius: 20 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  amount: { fontFamily: fonts.display, fontSize: 32, lineHeight: 36, letterSpacing: -1, color: colors.ink, marginTop: 2 },
  track: {
    height: 12,
    borderRadius: 6,
    borderWidth: stroke,
    borderColor: colors.ink,
    backgroundColor: colors.ground,
    marginTop: 8,
    overflow: 'hidden',
  },
  fill: { height: '100%', backgroundColor: colors.partyPink },
  idea: {
    gap: 6,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  tag: {
    backgroundColor: colors.lime,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 1,
  },
  voteRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  voteTrack: { flex: 1, height: 8, borderRadius: 4, backgroundColor: colors.line, overflow: 'hidden' },
  voteFill: { height: 8, borderRadius: 4, backgroundColor: colors.ink },
  links: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 },
});
