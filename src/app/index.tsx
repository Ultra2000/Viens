import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Link } from 'expo-router';
import { Avatar, Button, Chip, EventCard, Screen, T } from '@/components';
import { countLabel, formatShort } from '@/data/format';
import { me } from '@/data/mock';
import { useParties } from '@/data/store';
import type { Party } from '@/data/types';
import { colors, space } from '@/theme';

function isUpcoming(p: Party) {
  const when = p.at ?? p.dateOptions?.at(-1)?.at;
  return !when || new Date(when).getTime() >= Date.now() - 6 * 3600_000;
}

/** 1 · Mes soirées */
export default function MesSoirees() {
  const parties = useParties().filter((p) => p.isHost || p.me);
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
  const upcoming = parties.filter(isUpcoming);
  const past = parties.filter((p) => !isUpcoming(p));
  const list = tab === 'upcoming' ? upcoming : past;

  return (
    <Screen footer={<Button icon="plus" href="/creer">Créer une soirée</Button>}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <T variant="captionStrong" color={colors.inkMuted}>
            Salut {me.name}
          </T>
          <T variant="screenTitle" accessibilityRole="header" style={{ marginTop: 2 }}>
            Tes prochaines{'\n'}soirées
          </T>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Mon profil">
          <Avatar person={me} size={44} />
        </Pressable>
      </View>

      <View accessibilityRole="tablist" style={styles.tabs}>
        <Chip role="tab" variant={tab === 'upcoming' ? 'selected' : 'default'} onPress={() => setTab('upcoming')}>
          {`À venir · ${upcoming.length}`}
        </Chip>
        <Chip role="tab" variant={tab === 'past' ? 'selected' : 'default'} onPress={() => setTab('past')}>
          Passées
        </Chip>
      </View>

      {list.length === 0 ? (
        <T variant="body" color={colors.inkMuted} style={{ paddingVertical: space[6] }}>
          {tab === 'past' ? 'Pas encore de soirée passée.' : 'Rien de prévu pour l’instant. Lance la prochaine !'}
        </T>
      ) : null}

      {list.map((p, i) => {
        const yes = p.guests.filter((g) => g.rsvp === 'yes');
        const maybe = p.guests.filter((g) => g.rsvp === 'maybe').length;
        const when = p.at ? formatShort(p.at) : 'Date en sondage';
        if (p.isHost) {
          return (
            <EventCard
              key={p.id}
              href={`/soiree/${p.id}`}
              title={p.title}
              color={p.color}
              badge="Tu organises"
              when={when}
              where={[p.place, p.city].filter(Boolean).join(' · ')}
              people={yes.slice(0, 2)}
              more={yes.length > 2 ? yes.length - 2 : undefined}
              countLabel={p.guests.length ? countLabel(yes.length, maybe) : 'Personne n’a encore répondu'}
              note={yes.length >= 10 && i === 0 ? 'ça va être plein !' : undefined}
              pop={i === 0}
            />
          );
        }
        return (
          <EventCard
            key={p.id}
            href={`/c/${p.code}`}
            title={p.title}
            color={p.color}
            posterHeight={104}
            badge={p.me?.rsvp === 'yes' ? 'Tu viens' : p.me?.rsvp === 'maybe' ? 'Peut-être' : 'Tu ne viens pas'}
            badgeTone="light"
            when={when}
            where={[p.place, p.me?.bring ? `tu ramènes : ${p.me.bring}` : null].filter(Boolean).join(' · ')}
            pop={i === 0}
          />
        );
      })}

      {__DEV__ ? (
        <View style={styles.demo}>
          <T variant="small" color={colors.inkMuted}>
            Démo · liens d’invitation reçus
          </T>
          <View style={{ flexDirection: 'row', gap: 16 }}>
            <Link href="/c/k7x2">
              <T variant="captionStrong" color={colors.violet}>Crémaillère</T>
            </Link>
            <Link href="/c/r4cl">
              <T variant="captionStrong" color={colors.violet}>Sondage raclette</T>
            </Link>
          </View>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingTop: 8 },
  tabs: { flexDirection: 'row', gap: 8 },
  demo: {
    gap: 6,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.dashed,
  },
});
