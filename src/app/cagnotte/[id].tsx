import { useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ApiError } from '@/api/client';
import { AddField, Avatar, Button, Card, CardRow, HandNote, IconButton, Screen, T, TextField } from '@/components';
import { leadingIdea, paymentLabel } from '@/data/gifts';
import { currencyInfo, formatNumber, money } from '@/data/money';
import { confirmAction, shareMessage } from '@/data/notify';
import { deadlineLabel, MAX_POT_IDEAS, potProgress, potShareMessage } from '@/data/pots';
import { addPotIdea, deletePot, deletePotIdea, updatePot, usePot } from '@/data/store';
import type { Pot } from '@/data/types';
import { normalizeUrl } from '@/data/wishes';
import { CurrencyField } from '@/screens/CurrencyField';
import { NotFound } from '@/screens/NotFound';
import { ErrorScreen, FormError, LoadingScreen } from '@/screens/StateViews';
import { colors, fonts, posterColors, radius, shadow, stroke } from '@/theme';

function errorText(e: unknown) {
  if (e instanceof ApiError) return Object.values(e.fields)[0]?.[0] ?? e.message;
  return 'Une erreur est survenue.';
}

/** Un cadeau commun sans soirée, côté organisateur : le lien, la cagnotte, les votes, qui met combien. */
export default function GererCagnotte() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error, reload } = usePot(id);

  if (!data && loading) return <LoadingScreen />;
  if (!data && error === 'Introuvable.') return <NotFound pot />;
  if (!data) return <ErrorScreen message={error ?? 'Cadeau commun introuvable.'} onRetry={reload} />;
  return <Gerer pot={data} loading={loading} reload={reload} />;
}

function Gerer({ pot, loading, reload }: { pot: Pot; loading: boolean; reload: () => Promise<void> }) {
  const router = useRouter();
  const [idea, setIdea] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ goal: pot.goal ? String(pot.goal) : '', url: pot.url ?? '', currency: pot.currency });
  const accent = posterColors[pot.color];

  const totalVotes = pot.ideas.reduce((n, i) => n + i.votes, 0);
  const maxVotes = Math.max(1, ...pot.ideas.map((i) => i.votes));
  const leader = leadingIdea(pot.ideas);
  const chosen = pot.ideas.find((i) => i.id === pot.chosenIdeaId) ?? null;
  const payment = paymentLabel(pot.url);
  const deadline = deadlineLabel(pot.deadlineOn);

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

  function share() {
    return shareMessage(pot.title, potShareMessage(pot), pot.shareUrl);
  }

  async function addIdea() {
    if (!idea.trim()) return;
    if (await run('idea', () => addPotIdea(pot.id, idea))) setIdea('');
  }

  async function removeIdea(ideaId: string, label: string) {
    const ok = await confirmAction(`Retirer « ${label} » ?`, 'Les votes pour cette idée seront perdus.', 'Retirer');
    if (ok) await run(`del:${ideaId}`, () => deletePotIdea(pot.id, ideaId));
  }

  async function saveSettings() {
    const patch = { goal: Number.parseInt(form.goal, 10) || null, url: normalizeUrl(form.url), currency: form.currency };
    if (await run('settings', () => updatePot(pot.id, patch))) setEditing(false);
  }

  async function remove() {
    const ok = await confirmAction(
      'Supprimer ce cadeau commun ?',
      'Le lien ne marchera plus, et les votes et participations seront perdus.',
      'Supprimer',
    );
    if (!ok) return;
    if (await run('delete', () => deletePot(pot.id))) router.replace('/cadeaux');
  }

  return (
    <Screen
      gap={14}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} tintColor={colors.ink} />}
      footer={
        <View style={{ gap: 10 }}>
          {chosen ? (
            <Button
              variant="secondary"
              onPress={() => run('choose', () => updatePot(pot.id, { chosenIdeaId: null }))}
              disabled={!!busy}
            >
              {busy === 'choose' ? '…' : `Choisi : ${chosen.label} · rouvrir les votes`}
            </Button>
          ) : leader ? (
            <Button
              variant="secondary"
              icon="check"
              onPress={() => run('choose', () => updatePot(pot.id, { chosenIdeaId: Number(leader.id) }))}
              disabled={!!busy}
            >
              {busy === 'choose' ? 'Validation…' : `Valider : ${leader.label}`}
            </Button>
          ) : null}
          <Button icon="share" onPress={share} shadowColor={accent}>
            Partager le lien
          </Button>
        </View>
      }
    >
      <View style={styles.header}>
        <IconButton
          icon="chevronLeft"
          label="Retour"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/cadeaux'))}
        />
        <View style={{ flex: 1 }}>
          <T variant="cardTitle" accessibilityRole="header" numberOfLines={2}>
            {pot.title}
          </T>
          <T variant="caption" color={colors.inkMuted} numberOfLines={1}>
            {[`Cadeau commun pour ${pot.for}`, deadline].filter(Boolean).join(' · ')}
          </T>
        </View>
        <HandNote rotate={5}>chut !</HandNote>
      </View>

      <View style={[styles.linkCard, { backgroundColor: accent }]}>
        <T variant="smallBold">Le lien à envoyer</T>
        <View style={styles.linkRow}>
          <View style={styles.linkBox}>
            <T variant="label" numberOfLines={1}>
              {pot.shareUrl.replace(/^https?:\/\//, '')}
            </T>
          </View>
          <Button variant="secondary" icon="share" onPress={share} style={{ borderRadius: radius.sm }}>
            Partager
          </Button>
        </View>
        <T variant="small" style={{ marginTop: 6 }}>
          {`À tout le monde sauf ${pot.for} : c’est une surprise. Pas besoin de compte pour participer.`}
        </T>
      </View>

      <Card style={styles.kitty}>
        <View style={styles.between}>
          <T variant="captionStrong" style={{ fontFamily: fonts.sansBold }}>Cagnotte</T>
          <T variant="small" color={colors.inkMuted}>
            {pot.goal ? `objectif ${money(pot.goal, pot.currency)}` : 'pas d’objectif'}
          </T>
        </View>
        <T style={styles.amount}>{money(pot.raised, pot.currency)}</T>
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
        <View style={[styles.between, { marginTop: 10 }]}>
          <T variant="captionStrong">
            {pot.contributors ? `${pot.contributors} participant${pot.contributors > 1 ? 's' : ''}` : 'Personne pour l’instant'}
          </T>
          <T variant="small" color={colors.inkMuted}>
            {pot.url ? (payment ? `Ton lien ${payment}` : 'Ton lien de paiement') : 'Pas de lien de paiement'}
          </T>
        </View>
      </Card>

      {pot.note ? (
        <View style={styles.note}>
          <T variant="small" color={colors.inkMuted}>
            Ton petit mot
          </T>
          <T variant="body">{pot.note}</T>
        </View>
      ) : null}

      <View style={{ gap: 8 }}>
        <View style={styles.between}>
          <T variant="section" accessibilityRole="header">Idées et votes</T>
          <T variant="small" color={colors.inkMuted}>
            {`${totalVotes} vote${totalVotes > 1 ? 's' : ''}`}
          </T>
        </View>
        {pot.ideas.length === 0 ? (
          <T variant="small" color={colors.inkMuted}>
            Propose quelques idées : chacun votera pour sa préférée.
          </T>
        ) : null}
        {pot.ideas.map((i) => {
          const isChosen = i.id === pot.chosenIdeaId;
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
        {pot.ideas.length < MAX_POT_IDEAS ? (
          <AddField
            value={idea}
            onChangeText={setIdea}
            onAdd={addIdea}
            label="Proposer une idée"
            addLabel="Ajouter l’idée"
            placeholder={pot.ideas.length ? '+ Proposer une idée' : 'Ex. un appareil photo instantané'}
            maxLength={60}
          />
        ) : null}
      </View>

      <View style={{ gap: 8 }}>
        <T variant="section" accessibilityRole="header">
          {pot.participants.length ? `Qui participe · ${pot.participants.length}` : 'Qui participe'}
        </T>
        {pot.participants.length ? (
          <>
            <Card>
              {pot.participants.map((p, i) => (
                <CardRow key={p.id} last={i === pot.participants.length - 1}>
                  <Avatar person={p} size={32} />
                  <View style={{ flex: 1 }}>
                    <T variant="label">{p.name}</T>
                    {p.idea ? (
                      <T variant="small" color={colors.inkMuted} numberOfLines={1}>
                        {`a voté : ${p.idea}`}
                      </T>
                    ) : null}
                  </View>
                  <T variant="label" color={p.amount ? colors.ink : colors.inkMuted}>
                    {p.amount ? money(p.amount, pot.currency) : '—'}
                  </T>
                </CardRow>
              ))}
            </Card>
            <T variant="small" color={colors.inkMuted}>
              Montants déclarés : vérifie-les avec ton appli de paiement.
            </T>
          </>
        ) : (
          <T variant="small" color={colors.inkMuted}>
            Envoie le lien : chacun donne son prénom et dit combien il met.
          </T>
        )}
      </View>

      <FormError message={error} />

      {editing ? (
        <Card style={{ padding: 14, gap: 12 }}>
          <TextField
            label={`Objectif (${currencyInfo(form.currency).symbol})`}
            value={form.goal}
            onChangeText={(v) => setForm({ ...form, goal: v.replace(/[^0-9]/g, '') })}
            placeholder={`Ex. ${formatNumber(currencyInfo(form.currency).goalExample)}`}
            keyboardType="number-pad"
            maxLength={9}
          />
          {pot.contributors ? null : (
            <CurrencyField value={form.currency} onChange={(currency) => setForm({ ...form, currency })} />
          )}
          <TextField
            label="Ton lien de paiement"
            value={form.url}
            onChangeText={(v) => setForm({ ...form, url: v })}
            placeholder={`Lien ${currencyInfo(form.currency).payment}`}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            maxLength={255}
          />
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
            <T variant="captionStrong" color={colors.violet}>Objectif et lien de paiement</T>
          </Pressable>
          <Pressable accessibilityRole="link" onPress={() => router.push(`/k/${pot.code}`)} hitSlop={6}>
            <T variant="captionStrong" color={colors.violet}>Voir comme les autres</T>
          </Pressable>
        </View>
      )}

      <Pressable accessibilityRole="button" onPress={remove} disabled={!!busy} style={{ alignSelf: 'center', padding: 8 }}>
        <T variant="captionStrong" color={colors.danger}>
          {busy === 'delete' ? 'Suppression…' : 'Supprimer le cadeau commun'}
        </T>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  linkCard: { borderWidth: stroke, borderColor: colors.ink, borderRadius: 20, boxShadow: shadow.pop, paddingHorizontal: 16, paddingVertical: 14 },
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
  note: { gap: 2, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.inkMuted, borderRadius: 16, padding: 12 },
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
