import { useCallback, useState } from 'react';
import { AppState, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { Link, useFocusEffect, useRouter } from 'expo-router';
import { Avatar, Button, Chip, EventCard, Icon, IconButton, Screen, T } from '@/components';
import { countLabel, formatShort, placeLabel } from '@/data/format';
import { useSession } from '@/data/session';
import { exchangeLabel, themeColor } from '@/data/gifts';
import { loadActivity, useActivity, useGiftExchanges, useParties } from '@/data/store';
import type { GiftExchange, Party, User } from '@/data/types';
import { ErrorScreen, LoadingScreen } from '@/screens/StateViews';
import { WelcomeScreen } from '@/screens/WelcomeScreen';
import { colors, posterColors, radius, space, stroke } from '@/theme';

function whenOf(p: Party) {
  return p.at ?? p.dateOptions?.at(-1)?.at ?? null;
}

function isUpcoming(p: Party) {
  const when = whenOf(p);
  return !when || new Date(when).getTime() >= Date.now() - 6 * 3600_000;
}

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
  const router = useRouter();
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
  const upcoming = parties.filter(isUpcoming);
  const past = parties.filter((p) => !isUpcoming(p)).reverse();
  const list = tab === 'upcoming' ? upcoming : past;

  return (
    <Screen
      footer={<Button icon="plus" href="/creer">Créer une soirée</Button>}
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
          <Pressable accessibilityRole="button" accessibilityLabel="Mon profil" onPress={() => router.push('/profil')}>
            <Avatar person={{ name: user.name, initials: user.initials, color: 'lime' }} size={44} />
          </Pressable>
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

      {tab === 'upcoming' ? <Tirages /> : null}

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

/** Mes tirages de cadeaux, et de quoi en lancer un. */
function Tirages() {
  const { data } = useGiftExchanges();
  const gifts = data ?? [];

  return (
    <View style={{ gap: 8, marginTop: space[2] }}>
      <T variant="section" accessibilityRole="header">Tirages de cadeaux</T>
      {gifts.map((g) => (
        <TirageRow key={g.id} gift={g} />
      ))}
      <Button variant="secondary" icon="gift" href="/tirage/creer">
        {gifts.length ? 'Nouveau tirage' : 'Organiser un tirage de cadeaux'}
      </Button>
    </View>
  );
}

function TirageRow({ gift }: { gift: GiftExchange }) {
  const seen = gift.participants.filter((p) => p.revealed).length;
  return (
    <Link href={`/tirage/${gift.id}`} asChild>
      <Pressable accessibilityRole="link" style={styles.gift}>
        <View style={[styles.giftIcon, { backgroundColor: posterColors[themeColor(gift.theme)] }]}>
          <Icon name="gift" size={22} />
        </View>
        <View style={{ flex: 1 }}>
          <T variant="label" numberOfLines={1}>
            {gift.title}
          </T>
          <T variant="small" color={colors.inkMuted} numberOfLines={1}>
            {`${seen} / ${gift.participants.length} ont vu leur tirage · ${exchangeLabel(gift)}`}
          </T>
        </View>
        <Icon name="chevronRight" size={18} strokeWidth={2} />
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  gift: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 56,
  },
  giftIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    borderWidth: stroke,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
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
