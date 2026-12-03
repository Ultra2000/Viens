import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ApiError } from '@/api/client';
import { Button, Card, CardRow, Chip, IconButton, Screen, T, TextField } from '@/components';
import { formatAgo } from '@/data/format';
import { confirmAction } from '@/data/notify';
import { deletePartyMessage, sendPartyMessage, useParty } from '@/data/store';
import type { Party, PartyMessage } from '@/data/types';
import { NotFound } from '@/screens/NotFound';
import { ErrorScreen, FormError, LoadingScreen } from '@/screens/StateViews';
import { colors, posterColors } from '@/theme';

const MAX_LENGTH = 500;

/** Envoyer un message à tous les invités (vue hôte). */
export default function MessageATous() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: party, loading, error, reload } = useParty(id);

  if (!party && loading) return <LoadingScreen />;
  if (!party && error === 'Introuvable.') return <NotFound />;
  if (!party) return <ErrorScreen message={error ?? 'Soirée introuvable.'} onRetry={reload} />;
  return <Formulaire party={party} />;
}

function Formulaire({ party }: { party: Party }) {
  const router = useRouter();
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const accent = posterColors[party.color];

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace(`/soiree/${party.id}`);
  }

  async function send() {
    setBusy(true);
    setError(null);
    try {
      await sendPartyMessage(party.id, body);
      setBody('');
    } catch (e) {
      setError(e instanceof ApiError ? (e.field('body') ?? e.message) : 'Une erreur est survenue.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(message: PartyMessage) {
    const ok = await confirmAction('Supprimer ce message ?', 'Il disparaîtra de la page d’invitation.', 'Supprimer');
    if (!ok) return;
    setDeleting(message.id);
    setError(null);
    try {
      await deletePartyMessage(party.id, message.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Une erreur est survenue.');
    } finally {
      setDeleting(null);
    }
  }

  return (
    <Screen
      gap={16}
      footer={
        <Button icon="send" onPress={send} disabled={!body.trim() || busy} shadowColor={accent}>
          {busy ? 'Envoi…' : 'Envoyer à tous'}
        </Button>
      }
    >
      <View style={styles.header}>
        <IconButton icon="chevronLeft" label="Retour" onPress={close} />
        <View style={{ flex: 1 }}>
          <T variant="cardTitle" accessibilityRole="header">Message à tous</T>
          <T variant="caption" color={colors.inkMuted} numberOfLines={1}>
            {party.title}
          </T>
        </View>
      </View>

      <View style={{ gap: 6 }}>
        <TextField
          label="Ton message"
          value={body}
          onChangeText={setBody}
          placeholder="Ex. On commence à 21h finalement !"
          maxLength={MAX_LENGTH}
          multiline
        />
        <View style={styles.hintRow}>
          <T variant="small" color={colors.inkMuted} style={{ flex: 1 }}>
            Affiché en haut de l’invitation, pour tous ceux qui ont le lien. Garde l’adresse et les codes pour le champ
            « Adresse exacte ».
          </T>
          <T variant="small" color={body.length > MAX_LENGTH - 50 ? colors.danger : colors.inkMuted}>
            {body.length}/{MAX_LENGTH}
          </T>
        </View>
      </View>

      <FormError message={error} />

      {party.messages.length ? (
        <View style={{ gap: 8 }}>
          <T variant="section" accessibilityRole="header">Déjà envoyés</T>
          <Card>
            {party.messages.map((m, i) => (
              <CardRow key={m.id} last={i === party.messages.length - 1}>
                <View style={{ flex: 1, gap: 2 }}>
                  <T variant="body">{m.body}</T>
                  <T variant="small" color={colors.inkMuted}>
                    {formatAgo(m.at)}
                  </T>
                </View>
                <Chip onPress={() => remove(m)}>{deleting === m.id ? '…' : 'Supprimer'}</Chip>
              </CardRow>
            ))}
          </Card>
        </View>
      ) : (
        <T variant="body" color={colors.inkMuted}>
          Pas encore de message. Un changement d’heure, un truc à apporter, un rappel la veille : c’est ici.
        </T>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  hintRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
});
