import { useCallback, useState } from 'react';
import { AppState, RefreshControl, StyleSheet, View } from 'react-native';
import { Link, useFocusEffect } from 'expo-router';
import { Chip, EventCard, IconButton, Screen, T } from '@/components';
import { countLabel, formatShort, placeLabel } from '@/data/format';
import { isUpcoming } from '@/data/parties';
import { useSession } from '@/data/session';
import { loadActivity, useActivity, useParties } from '@/data/store';
import type { User } from '@/data/types';
import { ErrorScreen, LoadingScreen } from '@/screens/StateViews';
import { WelcomeScreen } from '@/screens/WelcomeScreen';
import { colors, space } from '@/theme';

/** 1 · Mes soirées */
/** Rafraîchissement de la cloche tant que l'accueil est affiché. */
const ACTIVITY_REFRESH_MS = 30_000;

export default function Accueil() {
  const session = useSession();
  if (session.status === 'loading') return <LoadingScreen />;
  if (session.status === 'signedOut') return <WelcomeScreen />;
  return <MesSoirees user={session.user} />;
}

function MesSoirees({ user }: { user: User }) {
  const { data, loading, error, reload } = useParties();
  const activity = useActivity();
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');

  // La pastille de la cloche se met à jour à chaque retour sur l'accueil, quand l'app revient
  // au premier plan, et toutes les 30 s tant que l'accueil est affiché (sans push, sur le web).
  useFocusEffect(
    useCallback(() => {
      loadActivity();
      const timer = setInterval(loadActivity, ACTIVITY_REFRESH_MS);
      const sub = AppState.addEventListener('change', (state) => {
        if (state === 'active') loadActivity();
      });
      return () => {
        clearInterval(timer);
        sub.remove();
      };
    }, []),
  );

  if (!data && loading) return <LoadingScreen />;
  if (!data && error) return <ErrorScreen message={error} onRetry={reload} />;

  const parties = data ?? [];
  const upcoming = parties.filter((p) => isUpcoming(p));
  const past = parties.filter((p) => !isUpcoming(p)).reverse();
  const list = tab === 'upcoming' ? upcoming : past;

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={loading && !!data}
          onRefresh={() => {
            reload();
            loadActivity();
          }}
          tintColor={colors.ink}
        />
      }
    >
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <T variant="captionStrong" color={colors.inkMuted}>
            Salut {user.name}
          </T>
          <T variant="screenTitle" accessibilityRole="header" style={{ marginTop: 2 }}>
            Tes prochaines{'\n'}soirées
          </T>
        </View>
        <View style={styles.headerActions}>
          <IconButton icon="bell" label="Activité" href="/activite" badge={activity.data?.unread} />
        </View>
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
        const when = p.at ? formatShort(p.at) : 'Date en sondage';
        if (p.isHost) {
          const yes = p.guests.filter((g) => g.rsvp === 'yes');
          const answered = p.counts.yes + p.counts.maybe + p.counts.no;
          return (
            <EventCard
              key={p.id}
              href={`/soiree/${p.id}`}
              title={p.title}
              color={p.color}
              badge="Tu organises"
              when={when}
              where={placeLabel(p.place, p.city)}
              people={yes.slice(0, 2)}
              more={yes.length > 2 ? yes.length - 2 : undefined}
              countLabel={answered ? countLabel(p.counts.yes, p.counts.maybe) : 'Personne n’a encore répondu'}
              note={p.counts.yes >= 10 && i === 0 ? 'ça va être plein !' : undefined}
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
            badge={p.me?.rsvp === 'yes' ? 'Tu viens' : p.me?.rsvp === 'maybe' ? 'Peut-être' : p.me?.rsvp === 'no' ? 'Tu ne viens pas' : 'Sondage'}
            badgeTone="light"
            when={when}
            where={[p.place, p.me?.bring ? `tu ramènes : ${p.me.bring.toLowerCase()}` : null].filter(Boolean).join(' · ')}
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
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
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
