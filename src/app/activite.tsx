import { useEffect, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { Avatar, Icon, IconButton, Screen, T, type IconName } from '@/components';
import { formatAgo } from '@/data/format';
import { SIGNED_OUT } from '@/api/client';
import { useSession } from '@/data/session';
import { loadActivity, markActivityRead, useActivity } from '@/data/store';
import type { ActivityItem } from '@/data/types';
import { PushPrompt } from '@/screens/GuestAccount';
import { ErrorScreen, LoadingScreen } from '@/screens/StateViews';
import { colors, radius, stroke } from '@/theme';

const KIND_ICON: Record<ActivityItem['kind'], IconName> = {
  report: 'flag',
  rsvp: 'users',
  poll: 'calendar',
  gift: 'gift',
  draw: 'gift',
  photo: 'image',
  wish: 'heart',
  message: 'send',
};

/** Fil d'activité du compte : ce qui se passe sur mes soirées, et les relances et messages des hôtes. */
export default function Activite() {
  const router = useRouter();
  const session = useSession();
  const { data, loading, error, reload } = useActivity();
  // Les lignes non lues à l'ouverture restent en évidence tant que l'écran est affiché.
  const [freshIds, setFreshIds] = useState<Set<string> | null>(null);

  // À l'ouverture : on recharge, on retient ce qui était nouveau, puis on marque tout comme lu.
  useEffect(() => {
    if (session.status !== 'signedIn') return;
    let active = true;
    loadActivity().then((feed) => {
      if (!active || !feed) return;
      setFreshIds(new Set(feed.items.filter((i) => !i.read).map((i) => i.id)));
      if (feed.unread) markActivityRead();
    });
    return () => {
      active = false;
    };
  }, [session.status]);

  if (session.status === 'signedOut') return <ErrorScreen message={SIGNED_OUT} onRetry={reload} />;
  if (!data && (loading || session.status === 'loading')) return <LoadingScreen />;
  if (!data) return <ErrorScreen message={error ?? 'Impossible de charger l’activité.'} onRetry={reload} />;

  const fresh = data.items.filter((i) => freshIds?.has(i.id));
  const older = data.items.filter((i) => !freshIds?.has(i.id));

  return (
    <Screen gap={14} refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} tintColor={colors.ink} />}>
      <View style={styles.header}>
        <IconButton icon="chevronLeft" label="Retour" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <T variant="cardTitle" accessibilityRole="header">Activité</T>
      </View>

      <PushPrompt
        why="Une notification quand un invité répond ou qu’un hôte te relance."
        whyDenied="Réactive-les dans les réglages du téléphone pour savoir qui répond et ne rater aucune relance."
      />

      {data.items.length === 0 ? (
        <View style={{ gap: 6, paddingVertical: 24 }}>
          <T variant="section">Rien de neuf pour l’instant</T>
          <T variant="body" color={colors.inkMuted}>
            Ici, tu verras qui répond à tes invitations, qui vote, qui participe au cadeau, et les relances de tes hôtes.
          </T>
        </View>
      ) : null}

      {fresh.length ? <Group title="Nouveau" items={fresh} highlight /> : null}
      {older.length ? <Group title={fresh.length ? 'Plus tôt' : 'Récemment'} items={older} /> : null}
    </Screen>
  );
}

function Group({ title, items, highlight }: { title: string; items: ActivityItem[]; highlight?: boolean }) {
  return (
    <View style={{ gap: 8 }}>
      <T variant="section" accessibilityRole="header">{title}</T>
      <View style={styles.list}>
        {items.map((item, i) => (
          <Row key={item.id} item={item} last={i === items.length - 1} highlight={highlight} />
        ))}
      </View>
    </View>
  );
}

function Row({ item, last, highlight }: { item: ActivityItem; last: boolean; highlight?: boolean }) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${item.title}, ${item.detail}, ${formatAgo(item.at)}`}
      onPress={() => router.push(item.href as Href)}
      style={({ pressed }) => [
        styles.row,
        !last && styles.divider,
        highlight && { backgroundColor: colors.ground },
        pressed && { opacity: 0.7 },
      ]}
    >
      <View>
        {item.actor ? (
          <>
            <Avatar person={item.actor} size={36} />
            <View style={styles.kind}>
              <Icon name={KIND_ICON[item.kind]} size={11} strokeWidth={2.4} />
            </View>
          </>
        ) : (
          <View style={styles.alone}>
            <Icon name={KIND_ICON[item.kind]} />
          </View>
        )}
      </View>
      <View style={{ flex: 1 }}>
        <T variant="label" numberOfLines={2}>
          {item.title}
        </T>
        <T variant="small" color={colors.inkMuted} numberOfLines={1}>
          {item.detail}
        </T>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        <T variant="small" color={colors.inkMuted}>
          {formatAgo(item.at)}
        </T>
        {highlight ? <View style={styles.dot} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  list: {
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10, minHeight: 58 },
  divider: { borderBottomWidth: stroke, borderBottomColor: colors.line },
  alone: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  kind: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.partyPink },
});
