import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Avatar, Button, Card, CardRow, Chip, HandNote, IconButton, Screen, T } from '@/components';
import { notify } from '@/data/notify';
import { useParty } from '@/data/store';
import type { Rsvp } from '@/data/types';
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

const STATUS: Record<Rsvp | 'poll', { label: string; bg: string }> = {
  yes: { label: 'Vient', bg: colors.lime },
  maybe: { label: 'Peut-être', bg: colors.surface },
  no: { label: 'Non', bg: colors.lilac },
  poll: { label: 'A voté', bg: colors.surface },
};

/** 6 · Liste des invités (vue hôte) */
export default function Invites() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: party, loading, error, reload } = useParty(id);
  const [filter, setFilter] = useState<Filter>('all');
  if (!party && loading) return <LoadingScreen />;
  if (!party && error === 'Introuvable.') return <NotFound />;
  if (!party) return <ErrorScreen message={error ?? 'Soirée introuvable.'} onRetry={reload} />;

  const counts: Record<Filter, number> = { all: party.guests.length, ...party.counts };
  const list = party.guests.filter((g) => filter === 'all' || g.rsvp === filter);

  return (
    <Screen
      gap={14}
      footer={
        counts.maybe > 0 ? (
          <Button
            icon="bell"
            shadowColor={posterColors[party.color]}
            onPress={() => notify('Relance envoyée', 'Les relances arrivent bientôt.')}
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

      {list.length ? (
        <Card style={{ borderRadius: 20 }}>
          {list.map((g, i) => (
            <CardRow key={g.id} last={i === list.length - 1} style={{ paddingVertical: 9 }}>
              <Avatar person={g} size={34} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <T variant="bodyStrong">{g.plusOnes ? `${g.name} +${g.plusOnes}` : g.name}</T>
                <T variant="small" color={colors.inkMuted} numberOfLines={1}>
                  {[g.plusOneNames.length ? `avec ${g.plusOneNames.join(', ')}` : null, g.note].filter(Boolean).join(' · ') || 'Pas de message'}
                </T>
              </View>
              <View style={[styles.pill, { backgroundColor: STATUS[g.rsvp ?? 'poll'].bg }]}>
                <T variant="smallBold">{STATUS[g.rsvp ?? 'poll'].label}</T>
              </View>
            </CardRow>
          ))}
        </Card>
      ) : (
        <T variant="body" color={colors.inkMuted}>
          Personne dans cette liste pour l’instant.
        </T>
      )}
    </Screen>
  );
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
