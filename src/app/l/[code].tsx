import { useState } from 'react';
import { Linking, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { ApiError } from '@/api/client';
import { Button, EventPoster, Icon, Screen, T, wishlistMotif } from '@/components';
import { de } from '@/data/format';
import { money } from '@/data/money';
import { confirmAction, notify } from '@/data/notify';
import { releaseWish, reserveWish, useWishlistView } from '@/data/store';
import type { WishlistView } from '@/data/types';
import { occasionLabel, siteOf } from '@/data/wishes';
import { NotFound } from '@/screens/NotFound';
import { PublicBack } from '@/screens/PublicBack';
import { ErrorScreen, LoadingScreen } from '@/screens/StateViews';
import { colors, fonts, radius, shadow, stroke } from '@/theme';

function errorText(e: unknown) {
  if (e instanceof ApiError) return Object.values(e.fields)[0]?.[0] ?? e.message;
  return 'Une erreur est survenue.';
}

/**
 * Le lien d'une liste d'envies : kichill.com/l/<code>. Ouvert sans compte.
 * Chaque ami choisit le cadeau qu'il offre ; il devient « pris » pour les autres.
 */
export default function LienListe() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { data, loading, error, reload } = useWishlistView(code);

  if (!data && loading) return <LoadingScreen />;
  if (!data && error === 'not_found') return <NotFound guest wishlist />;
  if (!data) return <ErrorScreen message={error ?? 'Liste introuvable.'} onRetry={reload} />;
  return <Liste code={code} wishlist={data} loading={loading} reload={reload} />;
}

type Item = WishlistView['items'][number];

function Liste({ code, wishlist, loading, reload }: { code: string; wishlist: WishlistView; loading: boolean; reload: () => Promise<void> }) {
  const [busy, setBusy] = useState<string | null>(null);
  const owner = wishlist.owner.name;
  const mine = wishlist.items.filter((i) => i.mine);
  const free = wishlist.items.filter((i) => !i.taken).length;

  async function reserve(item: Item) {
    const ok = await confirmAction(
      `Tu offres « ${item.label} » ?`,
      `Il sera barré pour les autres. ${owner} verra qu’il est pris, pas par qui. Tu pourras annuler.`,
      'Je l’offre',
      false,
    );
    if (!ok) return;
    setBusy(item.id);
    try {
      await reserveWish(code, item.id);
    } catch (e) {
      notify('Pas possible', errorText(e));
      reload();
    } finally {
      setBusy(null);
    }
  }

  async function release(item: Item) {
    const ok = await confirmAction(
      `Tu n’offres plus « ${item.label} » ?`,
      'Il redeviendra libre pour les autres.',
      'Je ne l’offre plus',
    );
    if (!ok) return;
    setBusy(item.id);
    try {
      await releaseWish(code, item.id);
    } catch (e) {
      notify('Pas possible', errorText(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen gap={14} refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} tintColor={colors.ink} />}>
      <PublicBack mine={wishlist.isOwner} />
      <EventPoster
        title={wishlist.title}
        color={wishlist.color}
        motif={wishlistMotif(wishlist.occasion)}
        layout="stack"
        height={230}
        titleSize={38}
        isHeading
        pop
        note={`la liste ${de(owner)}`}
      />

      {wishlist.isOwner ? (
        <View style={[styles.banner, { backgroundColor: colors.lime }]}>
          <T variant="label">C’est ta liste : voici ce que voient tes amis.</T>
          <T variant="small">Tu vois ce qui est pris, jamais par qui.</T>
        </View>
      ) : (
        <View style={{ gap: 4 }}>
          {wishlist.occasionOn ? (
            <T variant="captionStrong" color={colors.inkMuted}>
              {`Le jour J : ${occasionLabel(wishlist.occasionOn)}`}
            </T>
          ) : null}
          <T variant="section">{`Choisis ce que tu offres à ${owner}`}</T>
          <T variant="body" color={colors.inkSoft}>
            {`Le cadeau sera barré pour les autres : pas de doublon. ${owner} verra qu’il est pris, pas par qui.`}
          </T>
        </View>
      )}

      {wishlist.note ? (
        <View style={styles.note}>
          <T variant="small" color={colors.inkMuted}>
            {`Le mot ${de(owner)}`}
          </T>
          <T variant="body">{wishlist.note}</T>
        </View>
      ) : null}

      {mine.length ? (
        <View style={[styles.banner, { backgroundColor: colors.surface }]}>
          <T variant="label">{mine.length > 1 ? `Tu offres ${mine.length} cadeaux` : 'Tu offres un cadeau'}</T>
          <T variant="small" color={colors.inkMuted}>
            {mine.map((i) => i.label).join(' · ')}
          </T>
        </View>
      ) : null}

      <View style={{ gap: 8 }}>
        <T variant="captionStrong" color={colors.inkMuted}>
          {wishlist.items.length === 0
            ? 'La liste est encore vide.'
            : free
              ? `${free} envie${free > 1 ? 's' : ''} encore libre${free > 1 ? 's' : ''} sur ${wishlist.items.length}`
              : 'Tout est déjà pris !'}
        </T>
        {wishlist.items.map((item) => (
          <WishCard
              currency={wishlist.currency}
            key={item.id}
            item={item}
            readOnly={wishlist.isOwner}
            busy={busy === item.id}
            onReserve={() => reserve(item)}
            onRelease={() => release(item)}
          />
        ))}
      </View>
    </Screen>
  );
}

function WishCard({
  item,
  currency,
  readOnly,
  busy,
  onReserve,
  onRelease,
}: {
  item: Item;
  currency: WishlistView['currency'];
  readOnly: boolean;
  busy: boolean;
  onReserve: () => void;
  onRelease: () => void;
}) {
  const takenByOther = item.taken && !item.mine;
  return (
    <View style={[styles.card, item.mine && styles.cardMine, takenByOther && styles.cardTaken]}>
      <View style={{ flex: 1, gap: 2 }}>
        <T
          variant="bodyStrong"
          style={[{ fontFamily: fonts.sansExtraBold }, takenByOther && { textDecorationLine: 'line-through', color: colors.inkMuted }]}
        >
          {item.label}
        </T>
        <View style={styles.meta}>
          {item.price ? (
            <T variant="small" color={colors.inkMuted}>
              {`~${money(item.price, currency)}`}
            </T>
          ) : null}
          {item.url ? (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`Voir ${item.label} sur ${siteOf(item.url)}`}
              onPress={() => Linking.openURL(item.url!)}
              hitSlop={6}
              style={styles.link}
            >
              <Icon name="link" size={13} color={colors.violet} strokeWidth={2.2} />
              <T variant="smallBold" color={colors.violet}>
                {siteOf(item.url)}
              </T>
            </Pressable>
          ) : null}
        </View>
      </View>

      {item.mine ? (
        <View style={{ alignItems: 'flex-end', gap: 4 }}>
          <View style={[styles.pill, { backgroundColor: colors.lime }]}>
            <T variant="smallBold">Tu l’offres</T>
          </View>
          {readOnly ? null : (
            <Pressable accessibilityRole="button" onPress={onRelease} disabled={busy} hitSlop={6}>
              <T variant="small" color={colors.inkMuted} style={{ textDecorationLine: 'underline' }}>
                {busy ? 'Un instant…' : 'Annuler'}
              </T>
            </Pressable>
          )}
        </View>
      ) : item.taken ? (
        <View style={styles.pill}>
          <T variant="smallBold">Pris</T>
        </View>
      ) : readOnly ? (
        <View style={styles.pill}>
          <T variant="smallBold">Libre</T>
        </View>
      ) : (
        <Button variant="secondary" icon="gift" onPress={onReserve} disabled={busy} style={{ minHeight: 40 }}>
          {busy ? '…' : 'Je l’offre'}
        </Button>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    gap: 2,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: stroke,
    borderColor: colors.ink,
  },
  note: {
    gap: 2,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.dashed,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.lg,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  cardMine: { boxShadow: shadow.popSm },
  cardTaken: { backgroundColor: colors.ground, borderColor: colors.inkMuted },
  meta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 10, rowGap: 2 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  pill: {
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
    backgroundColor: colors.surface,
  },
});
