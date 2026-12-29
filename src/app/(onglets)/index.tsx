import { useCallback, useState } from 'react';
import { AppState, Platform, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { Link, useFocusEffect, type Href } from 'expo-router';
import { Chip, EventCard, IconButton, PastEventCard, partyMotif, Screen, T, type PosterMotif } from '@/components';
import { countLabel, formatDate, formatShort, placeLabel } from '@/data/format';
import { isUpcoming } from '@/data/parties';
import { useSession } from '@/data/session';
import { loadActivity, useActivity, useParties } from '@/data/store';
import type { Party, User } from '@/data/types';
import { AppHome } from '@/screens/AppHome';
import { HomeScreen } from '@/screens/HomeScreen';
import { PartyIdeas } from '@/screens/PartyIdeas';
import { ErrorScreen, LoadingScreen } from '@/screens/StateViews';
import { colors, space, stroke } from '@/theme';

/** 1 · Mes soirées */
/** Rafraîchissement de la cloche tant que l'accueil est affiché. */
const ACTIVITY_REFRESH_MS = 30_000;

export default function Accueil() {
  const session = useSession();
  if (session.status === 'loading') return <LoadingScreen />;
  if (session.status === 'signedOut') return Platform.OS === 'web' ? <HomeScreen /> : <AppHome />;
  return <MesSoirees user={session.user} />;
}

function MesSoirees({ user }: { user: User }) {
  const { data, loading, error, reload } = useParties();
  const activity = useActivity();
  const [chosen, setTab] = useState<'upcoming' | 'past'>('upcoming');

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

  // Tant qu'on ne sait pas : l'accueil d'un nouveau compte ne doit pas passer un instant chez quelqu'un qui a des soirées.
  if (!data) return error && !loading ? <ErrorScreen message={error} onRetry={reload} /> : <LoadingScreen />;

  const parties = data;
  /** Tout premier accueil : ni soirée à venir, ni soirée passée. */
  const brandNew = parties.length === 0;
  const tab = brandNew ? 'upcoming' : chosen;
  const upcoming = parties.filter((p) => isUpcoming(p));
  const past = parties.filter((p) => !isUpcoming(p)).reverse();
  const list = tab === 'upcoming' ? upcoming : past;
  const upcomingList = tab === 'upcoming' ? upcoming : [];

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
            {brandNew ? 'On fête quoi ?' : tab === 'past' ? 'Tes soirées\npassées' : 'Tes prochaines\nsoirées'}
          </T>
        </View>
        <View style={styles.headerActions}>
          <IconButton icon="bell" label="Activité" href="/activite" badge={activity.data?.unread} />
        </View>
      </View>

      {brandNew ? null : (
        <View accessibilityRole="tablist" style={styles.tabs}>
          <Chip role="tab" variant={tab === 'upcoming' ? 'selected' : 'default'} onPress={() => setTab('upcoming')}>
            {`À venir · ${upcoming.length}`}
          </Chip>
          <Chip role="tab" variant={tab === 'past' ? 'selected' : 'default'} onPress={() => setTab('past')}>
            {`Passées · ${past.length}`}
          </Chip>
        </View>
      )}

      {list.length === 0 ? (
        <T variant="body" color={colors.inkMuted} style={tab === 'past' && { paddingVertical: space[6] }}>
          {tab === 'past'
            ? 'Pas encore de soirée passée.'
            : brandNew
              ? 'Choisis un modèle : l’affiche est prête, et tu changes tout ce que tu veux.'
              : 'Rien de prévu pour l’instant. On fête quoi ?'}
        </T>
      ) : null}

      {tab === 'upcoming' && !upcoming.length ? <PartyIdeas /> : null}

      {brandNew ? (
        <PastEventCard
          title="Liste d’envies"
          color="pink"
          motif="gift"
          details="Chacun choisit quoi t’offrir"
          tag="Créer ma liste"
          tagHighlight
          href="/liste/creer"
        />
      ) : null}

      {tab === 'past'
        ? past.map((p, i) => <PastEventCard key={p.id} pop={i === 0} {...pastCard(p)} />)
        : null}

      {tab === 'past' && past.some((p) => p.isHost) ? (
        <Link href={{ pathname: '/nouveau', params: { choix: 'reprendre' } }} asChild>
          <Pressable accessibilityRole="link" style={styles.reuse}>
            <T variant="label" style={{ textAlign: 'center' }}>
              Reprendre une soirée pour en organiser une nouvelle
            </T>
          </Pressable>
        </Link>
      ) : null}

      {upcomingList.map((p, i) => {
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
              photo={p.cover}
              motif={partyMotif(p.kind)}
              badge="Tu organises"
              when={when}
              where={placeLabel(p.place, p.city)}
              people={yes.slice(0, 2)}
              more={yes.length > 2 ? yes.length - 2 : undefined}
              countLabel={
                answered
                  ? countLabel(p.counts.yes, p.counts.maybe)
                  : p.pollRespondents
                    ? `${p.pollRespondents} ${p.pollRespondents > 1 ? 'ont' : 'a'} répondu`
                    : 'Personne n’a encore répondu'
              }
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
            photo={p.cover}
            motif={partyMotif(p.kind)}
            posterHeight={104}
            badge={p.me?.rsvp === 'yes' ? 'Tu viens' : p.me?.rsvp === 'maybe' ? 'Peut-être' : p.me?.rsvp === 'no' ? 'Tu ne viens pas' : 'Sondage'}
            badgeTone="light"
            when={when}
            where={[p.place, p.me?.bring ? `tu ramènes : ${p.me.bring.toLowerCase()}` : null].filter(Boolean).join(' · ')}
            pop={i === 0}
          />
        );
      })}

      {upcomingList.length ? (
        <Link href="/code" asChild>
          <Pressable accessibilityRole="link" style={styles.reuse}>
            <T variant="label" style={{ textAlign: 'center' }}>
              Tu as un code de soirée ?
            </T>
          </Pressable>
        </Link>
      ) : null}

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

/** Une soirée passée : combien sont venus, et où en sont les photos. */
function pastCard(p: Party): {
  title: string;
  color: Party['color'];
  photo: Party['cover'];
  motif: PosterMotif;
  details: string;   tag: string;
  tagHighlight: boolean;
  href: Href;
} {
  const came = p.counts.yes;
  const details = [p.at ? formatDate(p.at) : null, came ? `${came} venu${came > 1 ? 's' : ''}` : null].filter(Boolean).join(' · ');
  const { count, album } = p.photos;
  const photos = `${count} photo${count > 1 ? 's' : ''}`;
  let tag = 'Pas encore de photo';
  let tagHighlight = false;
  if (album) tag = 'Album souvenir prêt';
  else if (count && p.isHost) {
    tag = `${photos} · album à créer`;
    tagHighlight = true;
  } else if (count) tag = photos;
  return { title: p.title, color: p.color, photo: p.cover, motif: partyMotif(p.kind), details, tag, tagHighlight, href: p.isHost ? `/soiree/${p.id}` : `/c/${p.code}` };
}

const styles = StyleSheet.create({
  reuse: {
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    borderWidth: stroke,
    borderStyle: 'dashed',
    borderColor: colors.ink,
  },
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
