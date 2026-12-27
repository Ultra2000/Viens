import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Avatar, Button, Card, CardRow, Chip, HandNote, Icon, IconButton, Screen, T, useActionSheet } from '@/components';
import { de } from '@/data/format';
import { guestSheet } from '@/data/moderation';
import { confirmAction, notify, shareMessage } from '@/data/notify';
import { isOver, noDateSuits } from '@/data/parties';
import { useRemind } from '@/data/remind';
import { approveGuest, remindGuests, removeGuest, unblockGuest, useParty } from '@/data/store';
import type { Guest, Rsvp } from '@/data/types';
import { colors, posterColors, radius, space, stroke } from '@/theme';
import { NotFound } from '@/screens/NotFound';
import { ErrorScreen, LoadingScreen } from '@/screens/StateViews';

type Filter = 'all' | Rsvp;

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Tous' },
  { id: 'yes', label: 'Oui' },
  { id: 'maybe', label: 'Peut-être' },
  { id: 'no', label: 'Non' },
];

const STATUS: Record<Rsvp | 'poll' | 'noDate', { label: string; bg: string }> = {
  yes: { label: 'Vient', bg: colors.lime },
  maybe: { label: 'Peut-être', bg: colors.surface },
  no: { label: 'Non', bg: colors.lilac },
  poll: { label: 'A voté', bg: colors.surface },
  noDate: { label: 'Aucune date', bg: colors.lilac },
};

/** 6 · Liste des invités (vue hôte) */
export default function Invites() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: party, loading, error, reload } = useParty(id);
  const [filter, setFilter] = useState<Filter>('all');
  const { remind, reminding } = useRemind();
  const [approving, setApproving] = useState<string | null>(null);
  const sheet = useActionSheet();
  if (!party && loading) return <LoadingScreen />;
  if (!party && error === 'Introuvable.') return <NotFound />;
  if (!party) return <ErrorScreen message={error ?? 'Soirée introuvable.'} onRetry={reload} />;

  // Une réponse par ligne : les accompagnants ne sont pas comptés ici.
  const answers = (r: Rsvp) => party.guests.filter((g) => g.rsvp === r).length;
  const counts: Record<Filter, number> = { all: party.guests.length, yes: answers('yes'), maybe: answers('maybe'), no: answers('no') };
  const list = party.guests.filter((g) => filter === 'all' || g.rsvp === filter);
  const partyId = party.id;
  const waiting = party.addressApproval ? party.guests.filter((g) => isComing(g) && !g.approved).length : 0;

  async function toggleApproval(g: Guest) {
    if (g.approved) {
      const ok = await confirmAction(
        `Retirer la validation ${de(g.name)} ?`,
        `${g.name} ne verra plus l’adresse dans l’invitation. Si elle a déjà été notée ou reçue par e-mail, on ne peut pas la reprendre.`,
        'Retirer',
      );
      if (!ok) return;
    }
    setApproving(g.id);
    try {
      await approveGuest(partyId, g.id, !g.approved);
    } catch (e) {
      notify('Impossible de modifier la validation', e instanceof Error ? e.message : undefined);
    } finally {
      setApproving(null);
    }
  }

  async function change(action: () => Promise<void>, failure: string) {
    try {
      await action();
    } catch (e) {
      notify(failure, e instanceof Error ? e.message : undefined);
    }
  }

  return (
    <Screen
      gap={14}
      footer={
        counts.maybe > 0 && !isOver(party) ? (
          <Button
            icon="send"
            shadowColor={posterColors[party.color]}
            disabled={reminding}
            onPress={() => remind(() => remindGuests(partyId, 'answer'), () => shareMessage(party.title, `${party.title} : tu viens, finalement ? Dis-moi oui ou non ici : ${party.shareUrl}`, party.shareUrl))}
          >
            {`Relancer ${counts.maybe > 1 ? `les ${counts.maybe}` : 'le'} peut-être`}
          </Button>
        ) : undefined
      }
    >
      <View style={styles.header}>
        <IconButton icon="chevronLeft" label="Retour" href={`/soiree/${party.id}`} />
        <View style={{ flex: 1 }}>
          <T variant="cardTitle" accessibilityRole="header">Invités</T>
          <T variant="caption" color={colors.inkMuted}>
            {party.title} · {party.guests.length} réponse{party.guests.length > 1 ? 's' : ''}
          </T>
        </View>
        {counts.yes >= 10 ? (
          <HandNote rotate={5} size={21} style={styles.note}>tout le monde est là</HandNote>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole="tablist"
        accessibilityLabel="Filtrer les invités"
        style={{ marginHorizontal: -space[5] }}
        contentContainerStyle={{ paddingHorizontal: space[5], gap: 6 }}
      >
        {FILTERS.map((f) => (
          <Chip key={f.id} role="tab" variant={filter === f.id ? 'selected' : 'default'} onPress={() => setFilter(f.id)}>
            {`${f.label} ${counts[f.id]}`}
          </Chip>
        ))}
      </ScrollView>

      {party.addressApproval ? (
        <T variant="small" color={colors.inkMuted}>
          {waiting
            ? `${waiting} réponse${waiting > 1 ? 's' : ''} à valider : l’adresse n’apparaît qu’aux invités que tu valides.`
            : 'Tu valides chaque réponse : l’adresse n’apparaît qu’aux invités validés.'}
        </T>
      ) : null}

      {list.length ? (
        <Card style={{ borderRadius: 20 }}>
          {list.map((g, i) => {
            const status = STATUS[g.rsvp ?? (noDateSuits(party, g) ? 'noDate' : 'poll')];
            return (
            <CardRow key={g.id} last={i === list.length - 1} style={{ paddingVertical: 9 }}>
              <Avatar person={g} size={34} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <T variant="bodyStrong">{g.plusOnes ? `${g.name} +${g.plusOnes}` : g.name}</T>
                <T variant="small" color={colors.inkMuted} numberOfLines={1}>
                  {[g.plusOneNames.length ? `avec ${g.plusOneNames.join(', ')}` : null, g.note].filter(Boolean).join(' · ') || 'Pas de message'}
                </T>
                {party.addressApproval && isComing(g) ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={g.approved ? `Retirer la validation ${de(g.name)}` : `Valider ${g.name} et lui montrer l’adresse`}
                    onPress={() => toggleApproval(g)}
                    disabled={approving === g.id}
                    hitSlop={6}
                    style={{ alignSelf: 'flex-start', marginTop: 2 }}
                  >
                    <T variant="smallBold" color={g.approved ? colors.inkMuted : colors.violet}>
                      {approving === g.id ? '…' : g.approved ? 'Validé · retirer' : 'Valider et montrer l’adresse'}
                    </T>
                  </Pressable>
                ) : null}
              </View>
              <View style={[styles.pill, { backgroundColor: status.bg }]}>
                <T variant="smallBold">{status.label}</T>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Actions pour ${g.name}`}
                hitSlop={12}
                onPress={() => sheet.open(guestSheet(g.name, (block) => change(() => removeGuest(partyId, g.id, block), 'Impossible de retirer cet invité')))}
              >
                <Icon name="more" size={20} strokeWidth={2.6} color={colors.inkMuted} />
              </Pressable>
            </CardRow>
            );
          })}
        </Card>
      ) : (
        <T variant="body" color={colors.inkMuted}>
          Personne dans cette liste pour l’instant.
        </T>
      )}

      {party.blocked.length ? (
        <View style={{ gap: 8 }}>
          <T variant="label">Bloqués</T>
          <Card style={{ borderRadius: 20 }}>
            {party.blocked.map((b, i) => (
              <CardRow key={b.id} last={i === party.blocked.length - 1} style={{ paddingVertical: 9 }}>
                <T variant="body" style={{ flex: 1 }}>{b.name}</T>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Débloquer ${b.name}`}
                  hitSlop={12}
                  onPress={() => change(() => unblockGuest(partyId, b.id), 'Impossible de débloquer')}
                >
                  <T variant="smallBold" color={colors.violet}>Débloquer</T>
                </Pressable>
              </CardRow>
            ))}
          </Card>
        </View>
      ) : null}
      {sheet.node}
    </Screen>
  );
}

/** Seuls ceux qui viennent ou hésitent peuvent recevoir l'adresse. */
function isComing(g: Guest) {
  return g.rsvp === 'yes' || g.rsvp === 'maybe';
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  note: { position: 'absolute', right: 0, top: -12 },
  pill: {
    borderRadius: radius.pill,
    borderWidth: stroke,
    borderColor: colors.ink,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
});
