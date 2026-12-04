import { useEffect, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { Avatar, Icon, IconButton, Screen, T, type IconName } from '@/components';
import { formatAgo } from '@/data/format';
import { openNotificationSettings, registerForPush, usePushStatus } from '@/data/push';
import { loadActivity, markActivityRead, useActivity } from '@/data/store';
import type { ActivityItem } from '@/data/types';
import { ErrorScreen, LoadingScreen } from '@/screens/StateViews';
import { colors, radius, stroke } from '@/theme';

const KIND_ICON: Record<ActivityItem['kind'], IconName> = {
  rsvp: 'users',
  poll: 'calendar',
  gift: 'euro',
  draw: 'gift',
  photo: 'image',
  wish: 'heart',
};

/** Fil d'activité de l'organisateur : réponses, votes, participations, tirages, listes d'envies. */
export default function Activite() {
  const router = useRouter();
  const { data, loading, error, reload } = useActivity();
  // Les lignes non lues à l'ouverture restent en évidence tant que l'écran est affiché.
  const [freshIds, setFreshIds] = useState<Set<string> | null>(null);

  // À l'ouverture : on recharge, on retient ce qui était nouveau, puis on marque tout comme lu.
  useEffect(() => {
    let active = true;
    loadActivity().then((feed) => {
      if (!active || !feed) return;
      setFreshIds(new Set(feed.items.filter((i) => !i.read).map((i) => i.id)));
      if (feed.unread) markActivityRead();
    });
    return () => {
      active = false;
    };
  }, []);

  if (!data && loading) return <LoadingScreen />;
  if (!data) return <ErrorScreen message={error ?? 'Impossible de charger l’activité.'} onRetry={reload} />;

  const fresh = data.items.filter((i) => freshIds?.has(i.id));
  const older = data.items.filter((i) => !freshIds?.has(i.id));

  return (
    <Screen gap={14} refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} tintColor={colors.ink} />}>
      <View style={styles.header}>
        <IconButton icon="chevronLeft" label="Retour" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <T variant="cardTitle" accessibilityRole="header">Activité</T>
      </View>

      <PushPrompt />

      {data.items.length === 0 ? (
        <View style={{ gap: 6, paddingVertical: 24 }}>
          <T variant="section">Rien de neuf pour l’instant</T>
          <T variant="body" color={colors.inkMuted}>
            Ici, tu verras qui répond à tes invitations, qui vote, qui participe au cadeau et qui découvre son tirage.
          </T>
        </View>
      ) : null}

      {fresh.length ? <Group title="Nouveau" items={fresh} highlight /> : null}
      {older.length ? <Group title={fresh.length ? 'Plus tôt' : 'Récemment'} items={older} /> : null}
    </Screen>
  );
}

/** Proposer les notifications push, ou rappeler qu'elles sont coupées. */
function PushPrompt() {
  const status = usePushStatus();
  if (status !== 'undetermined' && status !== 'denied') return null;
  const denied = status === 'denied';
  return (
    <View style={styles.prompt}>
      <Icon name="bell" />
      <View style={{ flex: 1, gap: 2 }}>
        <T variant="label">{denied ? 'Notifications coupées' : 'Sois prévenu tout de suite'}</T>
        <T variant="small" color={colors.inkSoft}>
          {denied
            ? 'Réactive-les dans les réglages du téléphone pour savoir qui répond.'
            : 'Une notification quand un invité répond, vote ou participe au cadeau.'}
        </T>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => (denied ? openNotificationSettings() : registerForPush({ ask: true }))}
        style={({ pressed }) => [styles.promptButton, pressed && { opacity: 0.7 }]}
      >
        <T variant="smallBold" color={colors.surface}>{denied ? 'Réglages' : 'Activer'}</T>
      </Pressable>
    </View>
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
        {item.actor ? <Avatar person={item.actor} size={36} /> : <Icon name={KIND_ICON[item.kind]} />}
        <View style={styles.kind}>
          <Icon name={KIND_ICON[item.kind]} size={11} strokeWidth={2.4} />
        </View>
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
  prompt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.lime,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.lg,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  promptButton: { backgroundColor: colors.ink, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.partyPink },
});
