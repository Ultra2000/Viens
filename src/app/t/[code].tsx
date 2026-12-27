import { useEffect, useRef, useState, type ReactElement } from 'react';
import { Pressable, RefreshControl, StyleSheet, View, type RefreshControlProps } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { ApiError } from '@/api/client';
import { AddField, Avatar, Card, CardRow, GiftArt, giftMotif, HandNote, Icon, PosterArt, Screen, T } from '@/components';
import { de } from '@/data/format';
import { drawSubtitle, themeColor } from '@/data/gifts';
import { confirmAction } from '@/data/notify';
import { claimDraw, revealDraw, saveWishes, useDraw } from '@/data/store';
import type { GiftDraw } from '@/data/types';
import { NotFound } from '@/screens/NotFound';
import { PublicBack } from '@/screens/PublicBack';
import { ErrorScreen, FormError, LoadingScreen } from '@/screens/StateViews';
import { colors, fonts, posterColors, radius, shadow, stroke } from '@/theme';

function errorText(e: unknown) {
  if (e instanceof ApiError) return Object.values(e.fields)[0]?.[0] ?? e.message;
  return 'Une erreur est survenue.';
}

/**
 * Le lien de groupe d'un tirage : kichill.com/t/<code>. Ouvert sans compte.
 * On choisit d'abord son prénom, puis on découvre son tirage et on écrit ses envies.
 */
export default function LienTirage() {
  // p : la clé du lien personnel d'un participant.
  const { code, p } = useLocalSearchParams<{ code: string; p?: string }>();
  const { data, loading, error, reload } = useDraw(code);
  const [claiming, setClaiming] = useState(!!p);
  const [claimError, setClaimError] = useState<string | null>(null);
  const tried = useRef(false);

  // Lien personnel : le prénom est réservé tout de suite, sans passer par la liste.
  useEffect(() => {
    if (!p || !data || tried.current) return;
    tried.current = true;
    claimDraw(code, { key: p })
      .catch((e) => setClaimError(errorText(e)))
      .finally(() => setClaiming(false));
  }, [code, p, data]);

  if ((!data && loading) || (claiming && !claimError)) return <LoadingScreen />;
  if (!data && error === 'not_found') return <NotFound guest draw />;
  if (!data) return <ErrorScreen message={error ?? 'Tirage introuvable.'} onRetry={reload} />;

  const refresh = <RefreshControl refreshing={loading} onRefresh={reload} tintColor={colors.ink} />;
  return data.me ? (
    <MonTirage code={code} draw={data} refresh={refresh} />
  ) : (
    <QuiEsTu code={code} draw={data} refresh={refresh} initialError={claimError} />
  );
}

type Props = { code: string; draw: GiftDraw; refresh: ReactElement<RefreshControlProps>; initialError?: string | null };

/** Avant tout : « C'est moi » dans la liste des participants. */
function QuiEsTu({ code, draw, refresh, initialError = null }: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(initialError);

  async function pick(p: GiftDraw['participants'][number]) {
    const ok = await confirmAction(
      `Tu es bien ${p.name} ?`,
      'Ce prénom sera réservé à ce téléphone. Les autres ne pourront plus le choisir. Choisir le prénom de quelqu’un d’autre gâcherait sa surprise.',
      'C’est moi',
      false,
    );
    if (!ok) return;
    setBusy(p.id);
    setError(null);
    try {
      await claimDraw(code, { participantId: p.id });
    } catch (e) {
      setError(errorText(e));
      setBusy(null);
    }
  }

  return (
    <Screen gap={14} refreshControl={refresh}>
      <View style={styles.hostRow}>
        <PublicBack />
        <Avatar person={draw.host} size={28} />
        <T variant="captionStrong">{`${draw.host.name} organise · ${drawSubtitle(draw)}`}</T>
      </View>

      <View style={[styles.cover, { backgroundColor: posterColors[themeColor(draw.theme)] }]}>
        <PosterArt motif={giftMotif(draw.theme)} color={themeColor(draw.theme)} size={104} style={styles.coverArt} />
        <T variant="cardTitle" style={styles.coverTitle} accessibilityRole="header">
          {draw.title}
        </T>
      </View>

      <View style={{ gap: 4 }}>
        <T variant="screenTitle">Qui es-tu ?</T>
        <T variant="body" color={colors.inkSoft}>
          Choisis ton prénom pour découvrir à qui tu offres un cadeau. Personne d’autre ne le verra.
        </T>
      </View>

      <Card>
        {draw.participants.map((p, i) => (
          <Pressable
            key={p.id}
            accessibilityRole="button"
            accessibilityLabel={p.claimed ? `${p.name}, déjà choisi` : `C’est moi, ${p.name}`}
            accessibilityState={{ disabled: p.claimed || !!busy }}
            disabled={p.claimed || !!busy}
            onPress={() => pick(p)}
          >
            <CardRow last={i === draw.participants.length - 1}>
              <Avatar person={p} size={34} />
              <T variant="bodyStrong" style={{ flex: 1 }} color={p.claimed ? colors.inkMuted : colors.ink}>
                {p.name}
              </T>
              {p.claimed ? (
                <T variant="small" color={colors.inkMuted}>déjà pris</T>
              ) : (
                <View style={styles.meChip}>
                  <T variant="smallBold">{busy === p.id ? '…' : 'C’est moi'}</T>
                </View>
              )}
            </CardRow>
          </Pressable>
        ))}
      </Card>

      <FormError message={error} />

      {draw.participants.some((x) => x.claimed) ? (
        <T variant="small" color={colors.inkMuted}>
          {`Ton prénom est marqué « déjà pris » alors que ce n’est pas toi ? Demande ton lien perso à ${draw.host.name} : il te le rend.`}
        </T>
      ) : null}

      <T variant="small" color={colors.inkMuted} style={{ textAlign: 'center' }}>
        Pas d’appli ni de compte à créer
      </T>
    </Screen>
  );
}

/** 8 · Découvrir son tirage (participant) */
function MonTirage({ code, draw, refresh }: Props) {
  const me = draw.me!;
  const [opening, setOpening] = useState(false);
  const [wish, setWish] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recipient = me.recipient;

  async function open() {
    setOpening(true);
    setError(null);
    try {
      await revealDraw(code);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setOpening(false);
    }
  }

  async function save(wishes: string[]) {
    setSaving(true);
    setError(null);
    try {
      await saveWishes(code, wishes);
      return true;
    } catch (e) {
      setError(errorText(e));
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function addWish() {
    const w = wish.trim();
    if (!w || saving) return;
    if (await save([...me.wishes, w])) setWish('');
  }

  return (
    <Screen gap={16} refreshControl={refresh}>
      <PublicBack />
      <View style={{ gap: 2 }}>
        <T variant="captionStrong" color={colors.inkMuted}>
          {drawSubtitle(draw)}
        </T>
        <T variant="screenTitle" accessibilityRole="header">
          {`${me.name}, voici\nton tirage`}
        </T>
      </View>

      {recipient ? (
        <View style={styles.revealed} accessible accessibilityLabel={`Tu offres un cadeau à ${recipient.name}`}>
          <View style={styles.revealedShapes} aria-hidden>
            <View style={styles.bigDot} />
            <View style={[styles.smallDot, { backgroundColor: colors.partyPink }]} />
          </View>
          <T variant="label">Tu offres un cadeau à…</T>
          <View style={styles.recipientRow}>
            <Avatar person={recipient} size={56} />
            <T style={styles.recipientName} numberOfLines={1} adjustsFontSizeToFit>
              {recipient.name}
            </T>
          </View>
        </View>
      ) : (
        <View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ouvrir mon tirage"
            onPress={open}
            disabled={opening}
            style={({ pressed }) => [
              styles.closed,
              { backgroundColor: posterColors[themeColor(draw.theme)] },
              pressed && { transform: [{ translateX: 2 }, { translateY: 2 }], boxShadow: shadow.popSm },
            ]}
          >
            <GiftArt width={350} height={230} size={110} centered />
            <T variant="section" style={styles.closedLabel}>
              {opening ? 'Ouverture…' : 'Appuie pour ouvrir'}
            </T>
          </Pressable>
          <HandNote rotate={-4} style={{ alignSelf: 'flex-end', marginTop: 8, marginRight: 6 }}>
            regarde seul·e !
          </HandNote>
        </View>
      )}

      {recipient ? (
        <View style={{ gap: 8 }}>
          <T variant="label" accessibilityRole="header">{`Les envies ${de(recipient.name)}`}</T>
          {recipient.wishes.length ? (
            <Card>
              {recipient.wishes.map((w, i) => (
                <CardRow key={w} last={i === recipient.wishes.length - 1}>
                  <T variant="label">{w}</T>
                </CardRow>
              ))}
            </Card>
          ) : (
            <T variant="body" color={colors.inkMuted}>
              {`${recipient.name} n’a pas encore écrit d’envies. Reviens voir un peu plus tard (tire vers le bas pour actualiser).`}
            </T>
          )}
        </View>
      ) : null}

      <View style={{ gap: 8 }}>
        <T variant="label" nativeID="label-envies">
          Ta liste d’envies{' '}
          <T variant="body" color={colors.inkMuted} style={{ fontFamily: fonts.sansMedium }}>
            (la personne qui te tire la verra)
          </T>
        </T>
        <AddField
          value={wish}
          onChangeText={setWish}
          onAdd={addWish}
          label="Ajouter une envie"
          addLabel="Ajouter l’envie"
          placeholder="Ex. une plante, un jeu de société…"
          maxLength={60}
        />
        {me.wishes.length ? (
          <View style={styles.wishes}>
            {me.wishes.map((w) => (
              <Pressable
                key={w}
                accessibilityRole="button"
                accessibilityLabel={`Retirer ${w}`}
                disabled={saving}
                onPress={() => save(me.wishes.filter((x) => x !== w))}
                style={styles.wish}
              >
                <T variant="smallBold" style={{ fontSize: 13 }}>
                  {w}
                </T>
                <View style={{ transform: [{ rotate: '45deg' }] }}>
                  <Icon name="plus" size={14} strokeWidth={2.4} />
                </View>
              </Pressable>
            ))}
          </View>
        ) : (
          <T variant="small" color={colors.inkMuted}>
            Donne quelques idées : ça aide beaucoup ton Père Noël secret !
          </T>
        )}
      </View>

      <FormError message={error} />

      <T variant="small" color={colors.inkMuted} style={{ textAlign: 'center' }}>
        Garde le secret · pas d’appli ni de compte à créer
      </T>
    </Screen>
  );
}

const styles = StyleSheet.create({
  coverArt: { position: 'absolute', right: 6, top: 4 },
  hostRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cover: {
    height: 110,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 22,
    boxShadow: shadow.pop,
    overflow: 'hidden',
  },
  coverTitle: { position: 'absolute', left: 16, right: 110, bottom: 12 },
  meChip: {
    backgroundColor: colors.lime,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  closed: {
    height: 230,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 26,
    boxShadow: `5px 5px 0px ${colors.ink}`,
    overflow: 'hidden',
  },
  closedLabel: { position: 'absolute', left: 0, right: 0, bottom: 20, textAlign: 'center' },
  revealed: {
    height: 230,
    backgroundColor: colors.lime,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 26,
    boxShadow: `5px 5px 0px ${colors.ink}`,
    overflow: 'hidden',
    padding: 20,
  },
  revealedShapes: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  bigDot: { position: 'absolute', right: -16, top: -26, width: 112, height: 112, borderRadius: 56, backgroundColor: colors.ink },
  smallDot: {
    position: 'absolute',
    right: 54,
    bottom: 14,
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: stroke,
    borderColor: colors.ink,
  },
  recipientRow: { position: 'absolute', left: 20, right: 20, bottom: 20, flexDirection: 'row', alignItems: 'center', gap: 12 },
  recipientName: { flexShrink: 1, fontFamily: fonts.display, fontSize: 48, lineHeight: 52, letterSpacing: -1.5, color: colors.ink },
  wishes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  wish: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    borderWidth: stroke,
    borderColor: colors.ink,
    backgroundColor: colors.lilac,
  },
});
