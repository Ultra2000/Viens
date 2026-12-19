import { useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Avatar, Button, Card, CardRow, HandNote, IconButton, Screen, T } from '@/components';
import { de } from '@/data/format';
import { drawShareMessage, exchangeLabel, themeColor } from '@/data/gifts';
import { confirmAction, notify, shareMessage } from '@/data/notify';
import { useRemind } from '@/data/remind';
import { deleteGiftExchange, releaseDrawParticipant, remindDraw, useGiftExchange } from '@/data/store';
import type { GiftExchange } from '@/data/types';
import { NotFound } from '@/screens/NotFound';
import { ErrorScreen, LoadingScreen } from '@/screens/StateViews';
import { colors, posterColors, radius, shadow, stroke } from '@/theme';

/** 9 · Tirage de cadeaux — suivi (hôte) */
export default function SuiviTirage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error, reload } = useGiftExchange(id);

  if (!data && loading) return <LoadingScreen />;
  if (!data && error === 'Introuvable.') return <NotFound />;
  if (!data) return <ErrorScreen message={error ?? 'Tirage introuvable.'} onRetry={reload} />;
  return <Suivi gift={data} loading={loading} reload={reload} />;
}

function wishLabel(p: GiftExchange['participants'][number]) {
  if (!p.claimed) return 'Lien pas encore ouvert';
  if (p.wishesCount) return `Liste d’envies remplie (${p.wishesCount})`;
  return 'Pas encore d’envies';
}

function Suivi({ gift, loading, reload }: { gift: GiftExchange; loading: boolean; reload: () => Promise<void> }) {
  const router = useRouter();
  const { remind, reminding } = useRemind();
  const [deleting, setDeleting] = useState(false);
  const [releasing, setReleasing] = useState<string | null>(null);
  const accent = posterColors[themeColor(gift.theme)];
  const total = gift.participants.length;
  const revealed = gift.participants.filter((p) => p.revealed).length;
  const withWishes = gift.participants.filter((p) => p.wishesCount > 0).length;
  const me = gift.participants.find((p) => p.isHost);
  const late = gift.participants.filter((p) => !p.revealed && !p.isHost).map((p) => p.name);

  function share(names: string[] = []) {
    return shareMessage(gift.title, drawShareMessage(gift, names), gift.shareUrl);
  }

  /** Le lien perso d'un participant : il réserve son prénom, personne d'autre ne peut le prendre. */
  function sharePersonal(p: GiftExchange['participants'][number]) {
    const message = `${p.name}, ton tirage « ${gift.title} » t’attend ! C’est ton lien perso, ne le partage pas : ${p.personalUrl}`;
    return shareMessage(gift.title, message, p.personalUrl);
  }

  async function release(p: GiftExchange['participants'][number]) {
    const ok = await confirmAction(
      `Libérer le prénom ${de(p.name)} ?`,
      `À faire si quelqu’un l’a pris par erreur. ${p.name} pourra le reprendre, le plus sûr avec son lien perso.`,
      'Libérer',
    );
    if (!ok) return;
    setReleasing(p.id);
    try {
      await releaseDrawParticipant(gift.id, p.id);
    } catch (e) {
      notify('Impossible de libérer ce prénom', e instanceof Error ? e.message : undefined);
    } finally {
      setReleasing(null);
    }
  }

  async function remove() {
    const ok = await confirmAction(
      'Supprimer ce tirage ?',
      'Le lien ne marchera plus et personne ne pourra revoir son tirage.',
      'Supprimer',
    );
    if (!ok) return;
    setDeleting(true);
    try {
      await deleteGiftExchange(gift.id);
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
          {me ? (
            <Button variant="secondary" icon="gift" href={`/t/${gift.code}`}>
              Voir mon tirage
            </Button>
          ) : null}
          {late.length > 0 && revealed > 0 ? (
            <Button icon="send" onPress={() => remind(() => remindDraw(gift.id), () => share(late))} disabled={reminding} shadowColor={accent}>
              {late.length <= 2 ? `Relancer ${late.join(' et ')}` : `Relancer les ${late.length} retardataires`}
            </Button>
          ) : (
            <Button icon="share" onPress={() => share()} shadowColor={accent}>
              Partager le lien du tirage
            </Button>
          )}
        </View>
      }
    >
      <View style={styles.header}>
        <IconButton icon="chevronLeft" label="Retour" href="/" />
        <View style={{ flex: 1 }}>
          <T variant="cardTitle" accessibilityRole="header" numberOfLines={1}>
            {gift.title}
          </T>
          <T variant="caption" color={colors.inkMuted}>
            {`Tirage fait · ${exchangeLabel(gift)}`}
          </T>
        </View>
        <HandNote rotate={5}>chut !</HandNote>
      </View>

      <View style={[styles.linkCard, { backgroundColor: accent }]}>
        <T variant="smallBold">Un seul lien pour tout le groupe</T>
        <View style={styles.linkRow}>
          <View style={styles.linkBox}>
            <T variant="label" numberOfLines={1}>
              {gift.shareUrl.replace(/^https?:\/\//, '')}
            </T>
          </View>
          <Button variant="secondary" icon="share" onPress={() => share()} style={{ borderRadius: radius.sm }}>
            Partager
          </Button>
        </View>
        <T variant="small" style={{ marginTop: 6 }}>
          Chacun choisit son prénom et découvre son tirage.
        </T>
      </View>

      <View accessibilityLabel="Avancement" style={styles.stats}>
        <View style={[styles.stat, styles.statPop]} accessible accessibilityLabel={`${revealed} sur ${total} ont vu leur tirage`}>
          <T variant="stat">{`${revealed} / ${total}`}</T>
          <T variant="smallBold" style={{ marginTop: 4 }}>ont vu leur tirage</T>
        </View>
        <View style={styles.stat} accessible accessibilityLabel={`${withWishes} sur ${total} ont écrit leurs envies`}>
          <T variant="stat">{`${withWishes} / ${total}`}</T>
          <T variant="smallBold" style={{ marginTop: 4 }}>ont écrit leurs envies</T>
        </View>
      </View>

      <T variant="caption" color={colors.inkSoft} style={{ lineHeight: 19 }}>
        {me
          ? 'Tu vois qui a ouvert son lien, jamais qui offre à qui. Même toi, tu découvres ton tirage comme les autres. Le plus sûr : envoie à chacun son lien perso, personne ne pourra prendre son prénom.'
          : 'Tu vois qui a ouvert son lien, jamais qui offre à qui. Le plus sûr : envoie à chacun son lien perso, personne ne pourra prendre son prénom.'}
      </T>

      <Card>
        {gift.participants.map((p, i) => (
          <CardRow key={p.id} last={i === total - 1}>
            <Avatar person={p} size={34} />
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong">{p.isHost ? 'Toi' : p.name}</T>
              <T variant="small" color={colors.inkMuted}>
                {wishLabel(p)}
              </T>
              {p.isHost ? null : (
                <View style={styles.actions}>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Envoyer son lien perso à ${p.name}`} onPress={() => sharePersonal(p)} hitSlop={6}>
                    <T variant="smallBold" color={colors.violet}>Lien perso</T>
                  </Pressable>
                  {p.claimed ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Libérer le prénom ${de(p.name)}`}
                      onPress={() => release(p)}
                      disabled={releasing === p.id}
                      hitSlop={6}
                    >
                      <T variant="smallBold" color={colors.danger}>{releasing === p.id ? '…' : 'Libérer'}</T>
                    </Pressable>
                  ) : null}
                </View>
              )}
            </View>
            <View style={[styles.pill, p.revealed && { backgroundColor: colors.lime }]}>
              <T variant="smallBold">{p.revealed ? 'Vu' : 'Pas vu'}</T>
            </View>
          </CardRow>
        ))}
      </Card>

      {gift.exclusions.length ? (
        <T variant="small" color={colors.inkMuted}>
          {`Exclusions : ${gift.exclusions.map(([a, b]) => `${a} et ${b}`).join(' · ')}`}
        </T>
      ) : null}

      <Pressable accessibilityRole="button" onPress={remove} disabled={deleting} style={{ alignSelf: 'center', padding: 8 }}>
        <T variant="captionStrong" color={colors.danger}>
          {deleting ? 'Suppression…' : 'Supprimer le tirage'}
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
  stats: { flexDirection: 'row', gap: 8 },
  actions: { flexDirection: 'row', gap: 14, marginTop: 4 },
  stat: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  statPop: { backgroundColor: colors.lime, boxShadow: shadow.pop },
  pill: {
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
    backgroundColor: colors.surface,
  },
});
