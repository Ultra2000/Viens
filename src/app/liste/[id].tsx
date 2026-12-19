import { useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Card, CardRow, HandNote, Icon, IconButton, Progress, Screen, T } from '@/components';
import { confirmAction, notify, shareMessage } from '@/data/notify';
import { addWishItem, deleteWishItem, deleteWishlist, updateWishItem, useWishlist } from '@/data/store';
import type { WishItem, Wishlist } from '@/data/types';
import { MAX_WISH_ITEMS, occasionLabel, wishDetails, wishShareMessage } from '@/data/wishes';
import { NotFound } from '@/screens/NotFound';
import { ErrorScreen, LoadingScreen } from '@/screens/StateViews';
import { WishItemForm } from '@/screens/WishItemForm';
import { colors, posterColors, radius, shadow, stroke } from '@/theme';

/** Ma liste d'envies : la partager, voir ce qui est pris (jamais par qui), ajouter ou retirer des envies. */
export default function MaListe() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error, reload } = useWishlist(id);

  if (!data && loading) return <LoadingScreen />;
  if (!data && error === 'Introuvable.') return <NotFound wishlist />;
  if (!data) return <ErrorScreen message={error ?? 'Liste introuvable.'} onRetry={reload} />;
  return <Gestion wishlist={data} loading={loading} reload={reload} />;
}

function Gestion({ wishlist, loading, reload }: { wishlist: Wishlist; loading: boolean; reload: () => Promise<void> }) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const accent = posterColors[wishlist.color];
  const total = wishlist.items.length;
  const taken = wishlist.items.filter((i) => i.taken).length;

  function share() {
    return shareMessage(wishlist.title, wishShareMessage(wishlist), wishlist.shareUrl);
  }

  async function removeItem(item: WishItem) {
    const ok = await confirmAction(
      `Retirer « ${item.label} » ?`,
      item.taken
        ? 'Quelqu’un a déjà prévu de te l’offrir. Pense à le prévenir si tu le retires.'
        : 'Il disparaîtra de la liste de tes amis.',
      'Retirer',
    );
    if (!ok) return;
    try {
      await deleteWishItem(wishlist.id, item.id);
      setEditing(null);
    } catch (e) {
      notify('Impossible de retirer cette envie', e instanceof Error ? e.message : undefined);
    }
  }

  async function remove() {
    const ok = await confirmAction(
      'Supprimer cette liste ?',
      'Le lien ne marchera plus, et tes amis ne verront plus ce qu’ils ont prévu de t’offrir.',
      'Supprimer',
    );
    if (!ok) return;
    setDeleting(true);
    try {
      await deleteWishlist(wishlist.id);
      router.dismissTo('/');
    } catch (e) {
      notify('Impossible de supprimer', e instanceof Error ? e.message : undefined);
      setDeleting(false);
    }
  }

  return (
    <Screen
      gap={14}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} tintColor={colors.ink} />}
      footer={
        <View style={{ gap: 8 }}>
          <Button variant="secondary" icon="link" href={`/l/${wishlist.code}`}>
            Voir comme mes amis
          </Button>
          <Button icon="share" onPress={share} shadowColor={accent}>
            Partager ma liste
          </Button>
        </View>
      }
    >
      <View style={styles.header}>
        <IconButton icon="chevronLeft" label="Retour" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <View style={{ flex: 1 }}>
          <T variant="cardTitle" accessibilityRole="header" numberOfLines={1}>
            {wishlist.title}
          </T>
          <T variant="caption" color={colors.inkMuted}>
            {wishlist.occasionOn ? `Liste d’envies · ${occasionLabel(wishlist.occasionOn)}` : 'Liste d’envies'}
          </T>
        </View>
        <HandNote rotate={5}>chut !</HandNote>
      </View>

      <View style={[styles.linkCard, { backgroundColor: accent }]}>
        <T variant="smallBold">Le lien à envoyer à tes amis</T>
        <View style={styles.linkRow}>
          <View style={styles.linkBox}>
            <T variant="label" numberOfLines={1}>
              {wishlist.shareUrl.replace(/^https?:\/\//, '')}
            </T>
          </View>
          <Button variant="secondary" icon="share" onPress={share} style={{ borderRadius: radius.sm }}>
            Partager
          </Button>
        </View>
        <T variant="small" style={{ marginTop: 6 }}>
          Pas besoin de compte : chacun choisit ce qu’il t’offre, c’est barré pour les autres.
        </T>
      </View>

      <View style={styles.stat} accessible accessibilityLabel={`${taken} cadeaux pris sur ${total}`}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
          <T variant="stat">{`${taken} / ${total}`}</T>
          <T variant="smallBold">{taken > 1 ? 'cadeaux pris' : 'cadeau pris'}</T>
        </View>
        <Progress value={taken} max={Math.max(total, 1)} small color={colors.partyPink} />
      </View>

      <T variant="caption" color={colors.inkSoft} style={{ lineHeight: 19 }}>
        Tu vois ce qui est pris, jamais par qui : la surprise reste entière.
      </T>

      {wishlist.note ? (
        <View style={styles.note}>
          <T variant="small" color={colors.inkMuted}>
            Ton petit mot
          </T>
          <T variant="body">{wishlist.note}</T>
        </View>
      ) : null}

      <View style={{ gap: 8 }}>
        <T variant="section" accessibilityRole="header">
          {`Tes envies · ${total}`}
        </T>
        {total ? (
          <Card>
            {wishlist.items.map((item, i) =>
              editing === item.id ? (
                <View key={item.id} style={{ padding: 8 }}>
                  <WishItemForm
                    initial={item}
                    currency={wishlist.currency}
                    submitLabel="Enregistrer"
                    onSubmit={async (patch) => {
                      await updateWishItem(wishlist.id, item.id, patch);
                      setEditing(null);
                    }}
                    onCancel={() => setEditing(null)}
                    onDelete={() => removeItem(item)}
                  />
                </View>
              ) : (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.label}, ${item.taken ? 'pris' : 'pas encore pris'}. Modifier`}
                  onPress={() => {
                    setAdding(false);
                    setEditing(item.id);
                  }}
                >
                  <CardRow last={i === total - 1}>
                    <View style={{ flex: 1 }}>
                      <T variant="bodyStrong">{item.label}</T>
                      {wishDetails(item, wishlist.currency) ? (
                        <T variant="small" color={colors.inkMuted}>
                          {wishDetails(item, wishlist.currency)}
                        </T>
                      ) : null}
                    </View>
                    <View style={[styles.pill, item.taken && { backgroundColor: colors.lime }]}>
                      <T variant="smallBold">{item.taken ? 'Pris' : 'Libre'}</T>
                    </View>
                    <Icon name="edit" size={16} />
                  </CardRow>
                </Pressable>
              ),
            )}
          </Card>
        ) : (
          <T variant="body" color={colors.inkMuted}>
            Ta liste est vide. Ajoute une envie pour que tes amis puissent choisir.
          </T>
        )}

        {adding ? (
          <WishItemForm
            currency={wishlist.currency}
            submitLabel="Ajouter"
            onSubmit={async (item) => {
              await addWishItem(wishlist.id, item);
            }}
            onCancel={() => setAdding(false)}
          />
        ) : total < MAX_WISH_ITEMS ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setEditing(null);
              setAdding(true);
            }}
            style={styles.add}
          >
            <Icon name="plus" size={18} />
            <T variant="label">Ajouter une envie</T>
          </Pressable>
        ) : null}
      </View>

      <Pressable accessibilityRole="button" onPress={remove} disabled={deleting} style={{ alignSelf: 'center', padding: 8 }}>
        <T variant="captionStrong" color={colors.danger}>
          {deleting ? 'Suppression…' : 'Supprimer la liste'}
        </T>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  linkCard: {
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 14,
    boxShadow: shadow.pop,
  },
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
  stat: {
    gap: 8,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  note: {
    gap: 2,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.dashed,
  },
  pill: {
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
    backgroundColor: colors.surface,
  },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    borderRadius: radius.lg,
    borderWidth: stroke,
    borderStyle: 'dashed',
    borderColor: colors.ink,
  },
});
