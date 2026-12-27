import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Link, useLocalSearchParams } from 'expo-router';
import { ApiError } from '@/api/client';
import { Avatar, Button, HandNote, Icon, IconButton, partyMotif, PosterArt, Progress, Screen, T, useActionSheet } from '@/components';
import { hasStarted } from '@/data/parties';
import { pickPhotos, refreshPartyCounts, uploadPhoto, type PickedPhoto } from '@/data/photos';
import { useInvitation } from '@/data/store';
import { withTerms } from '@/data/terms';
import type { Invitation } from '@/data/types';
import { AppOnly } from '@/screens/AppInvite';
import { MyNameField, useMyName } from '@/screens/MyName';
import { NotFound } from '@/screens/NotFound';
import { ErrorScreen, FormError, LoadingScreen } from '@/screens/StateViews';
import { colors, posterColors, shadow, stroke } from '@/theme';

/** 14 · Ajouter ses photos, depuis le lien de la soirée (sans compte). */
export default function AjoutPhotos() {
  const { code } = useLocalSearchParams<{ code: string }>();
  return (
    <AppOnly code={code} title="Les photos sont dans l’app">
      <AjoutPhotosPage />
    </AppOnly>
  );
}

function AjoutPhotosPage() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { data, loading, error, reload } = useInvitation(code);

  if (!data && loading) return <LoadingScreen />;
  if (!data && error === 'not_found') return <NotFound guest />;
  if (!data) return <ErrorScreen message={error ?? 'Invitation introuvable.'} onRetry={reload} />;
  return <Envoi code={code} invitation={data} />;
}

type Sending = { photo: PickedPhoto; state: 'waiting' | 'sending' | 'done' | 'failed' };

function Envoi({ code, invitation }: { code: string; invitation: Invitation }) {
  // Un invité qui a déjà répondu (ou l'organisateur) est reconnu : pas besoin de son prénom.
  const known = invitation.isHost || !!invitation.me;
  const me = useMyName();
  const { name } = me;
  const [queue, setQueue] = useState<Sending[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sheet = useActionSheet();

  const started = hasStarted(invitation.at);
  const thanks = invitation.messages[0]?.body;
  const done = queue.filter((s) => s.state === 'done').length;
  const failed = queue.filter((s) => s.state === 'failed').length;

  async function send(items: Sending[]) {
    setBusy(true);
    setError(null);
    let next = items;
    for (let i = 0; i < next.length; i++) {
      if (next[i].state === 'done') continue;
      next = next.map((s, j) => (j === i ? { ...s, state: 'sending' } : s));
      setQueue(next);
      try {
        await uploadPhoto(code, next[i].photo, name);
        next = next.map((s, j) => (j === i ? { ...s, state: 'done' } : s));
      } catch (e) {
        next = next.map((s, j) => (j === i ? { ...s, state: 'failed' } : s));
        setError(e instanceof ApiError ? e.message : 'Cette photo n’a pas pu être lue. Essaie avec une autre.');
        // Sans prénom, aucune ne passera : on s'arrête là.
        if (!known && !name.trim()) break;
      }
      setQueue(next);
    }
    setQueue(next);
    setBusy(false);
    refreshPartyCounts();
  }

  function choose() {
    if (!known && !name.trim()) {
      setError('Dis-nous ton prénom avant d’envoyer tes photos.');
      return;
    }
    withTerms(sheet.open, pick);
  }

  async function pick() {
    const picked = await pickPhotos();
    if (!picked.length) return;
    // Les photos déjà envoyées restent affichées, les nouvelles s'ajoutent à la suite.
    const items: Sending[] = [...queue, ...picked.map((photo) => ({ photo, state: 'waiting' as const }))];
    setQueue(items);
    send(items);
  }

  return (
    <Screen
      gap={14}
      footer={
        <View style={{ gap: 10 }}>
          <Button href={`/c/${code}/galerie`} shadowColor={colors.partyPink}>
            Voir toutes les photos
          </Button>
          {invitation.isHost ? null : (
            <Link href="/creer" style={styles.footerLink}>
              <T variant="captionStrong" color={colors.violet}>
                Toi aussi, organise ta soirée avec Kichill
              </T>
            </Link>
          )}
        </View>
      }
    >
      <View style={styles.host}>
        <IconButton icon="chevronLeft" label="Retour" href={`/c/${code}`} />
        <Avatar person={invitation.host} size={28} />
        <T variant="captionStrong" style={{ flex: 1 }}>
          {invitation.isHost ? 'Tes photos de la soirée' : `${invitation.host.name} te dit merci`}
        </T>
      </View>

      <View style={[styles.card, { backgroundColor: posterColors[invitation.color] }]}>
        <PosterArt motif={partyMotif(invitation.kind)} color={invitation.color} size={92} style={styles.shapes} />
        <T variant="posterTitle" accessibilityRole="header" style={styles.cardTitle}>
          {`Merci pour\n${invitation.title}`}
        </T>
        <T variant="body" style={{ marginTop: 10 }}>
          {thanks ?? 'Balance tes photos ici : tout le monde les retrouve dans la galerie de la soirée.'}
        </T>
      </View>

      {started ? (
        <>
          {known ? null : (
            <MyNameField me={me} />
          )}

          <Pressable
            onPress={choose}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Choisir des photos"
            style={({ pressed }) => [styles.drop, pressed && { opacity: 0.7 }]}
          >
            <View style={styles.dropIcon}>
              <Icon name="share" />
            </View>
            <T variant="bodyStrong">{busy ? 'Envoi en cours…' : 'Choisir des photos'}</T>
          </Pressable>

          {queue.length ? (
            <View accessibilityLabel="Envois en cours" style={styles.progressRow}>
              {queue.slice(-3).map((s, i) => (
                <Image
                  key={`${s.photo.uri}-${i}`}
                  source={{ uri: s.photo.uri }}
                  style={[styles.mini, s.state !== 'done' && { opacity: 0.45 }, s.state === 'failed' && styles.miniFailed]}
                />
              ))}
              <View style={{ flex: 1, gap: 6, paddingLeft: 4 }}>
                <T variant="captionStrong">
                  {`${done} sur ${queue.length} envoyée${done > 1 ? 's' : ''}${failed ? ` · ${failed} en échec` : ''}`}
                </T>
                <Progress value={done} max={queue.length} />
              </View>
            </View>
          ) : null}

          {failed && !busy ? (
            <Button variant="secondary" onPress={() => send(queue)}>
              Réessayer
            </Button>
          ) : null}

          <FormError message={error} />

          <HandNote rotate={-4} size={22} style={{ alignSelf: 'flex-end', marginRight: 6 }}>
            même les floues !
          </HandNote>
        </>
      ) : (
        <T variant="body" color={colors.inkMuted}>
          Les photos s’ajoutent une fois la soirée commencée. Reviens par ce lien le jour J !
        </T>
      )}
      {sheet.node}
    </Screen>
  );
}

const styles = StyleSheet.create({
  host: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  card: {
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 24,
    boxShadow: shadow.pop,
    padding: 16,
    overflow: 'hidden',
  },
  shapes: { position: 'absolute', right: 6, top: 4 },
  cardTitle: { fontSize: 28, lineHeight: 30, letterSpacing: -1, paddingRight: 70 },
  drop: {
    height: 120,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.ink,
    borderRadius: 20,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  dropIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.partyPink,
    borderWidth: stroke,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mini: { width: 52, height: 52, borderRadius: 12, borderWidth: stroke, borderColor: colors.ink, backgroundColor: colors.lilac },
  miniFailed: { borderColor: colors.danger, borderStyle: 'dashed' },
  footerLink: { alignSelf: 'center', paddingVertical: 4 },
});
