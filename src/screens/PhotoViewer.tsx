import { useState } from 'react';
import { Image, Linking, Modal, Platform, StyleSheet, View } from 'react-native';
import { Avatar, Button, IconButton, T, useActionSheet, type SheetAction } from '@/components';
import { de, formatAgo } from '@/data/format';
import { blockAction, blockGuest, hideAction, hideAuthor, reportAction, reportContent } from '@/data/moderation';
import { confirmAction, notify } from '@/data/notify';
import { savePhoto } from '@/data/savePhoto';
import type { PartyPhoto } from '@/data/types';
import { colors } from '@/theme';

/**
 * Une photo en grand, avec son auteur : l'enregistrer, la retirer (onRemove, si elle est à moi),
 * la signaler, masquer son auteur ; pour l'organisateur (partyId), bloquer son auteur.
 */
export function PhotoViewer({
  code,
  partyId,
  photo,
  onClose,
  onRemove,
  onChanged,
}: {
  code: string;
  partyId?: string | null;
  photo: PartyPhoto | null;
  onClose: () => void;
  onRemove?: (photo: PartyPhoto) => void;
  /** Après un signalement (goneId : cette photo) ou une personne masquée ou bloquée (à recharger). */
  onChanged: (goneId?: string) => void;
}) {
  return (
    <Modal visible={!!photo} animationType="fade" transparent onRequestClose={onClose}>
      {photo ? <Viewer key={photo.id} code={code} partyId={partyId} photo={photo} onClose={onClose} onRemove={onRemove} onChanged={onChanged} /> : null}
    </Modal>
  );
}

function Viewer({
  code,
  partyId,
  photo,
  onClose,
  onRemove,
  onChanged,
}: Omit<Parameters<typeof PhotoViewer>[0], 'photo'> & { photo: PartyPhoto }) {
  const sheet = useActionSheet({ inline: true });
  const [saving, setSaving] = useState<'no' | 'busy' | 'done'>('no');
  const { name } = photo.author;

  async function save() {
    setSaving('busy');
    try {
      const result = await savePhoto(photo);
      setSaving(result === 'saved' ? 'done' : 'no');
      if (result === 'denied') {
        const open = await confirmAction('Accès aux photos refusé', 'Autorise Kichill à ajouter des photos dans les réglages du téléphone.', 'Ouvrir les réglages', false, 'Plus tard');
        if (open) Linking.openSettings();
      }
    } catch {
      setSaving('no');
      notify('Photo non enregistrée', 'Vérifie ta connexion et réessaie.');
    }
  }

  async function run(action: () => Promise<unknown>, failure: string, done: () => void) {
    try {
      await action();
      done();
    } catch (e) {
      notify(failure, e instanceof Error ? e.message : undefined);
    }
  }

  const canRemove = !!onRemove && photo.mine;
  const others: SheetAction[] = [
    ...(photo.canReport
      ? [
          reportAction('photo', (reason) =>
            run(() => reportContent(code, 'photo', photo.id, reason), 'Signalement non envoyé', () => {
              notify('Merci, c’est signalé', partyId ? undefined : 'Cette photo ne s’affiche plus pour toi.');
              if (partyId) return;
              onClose();
              onChanged(photo.id);
            }),
          ),
        ]
      : []),
    ...(photo.canHide
      ? [
          hideAction(name, () =>
            run(() => hideAuthor(code, 'photo', photo.id), 'Impossible de masquer cette personne', () => {
              onClose();
              onChanged();
            }),
          ),
        ]
      : []),
    ...(partyId && photo.guestId
      ? [
          blockAction(name, () =>
            run(() => blockGuest(partyId, photo.guestId!), 'Impossible de bloquer cette personne', () => {
              onClose();
              onChanged();
            }),
          ),
        ]
      : []),
  ];

  return (
    <View style={styles.viewer}>
      <Image source={{ uri: photo.url }} style={styles.full} resizeMode="contain" accessibilityLabel={`Photo ${de(name)}`} />
      <View style={styles.bar}>
        <Avatar person={photo.author} size={32} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T variant="label" color={colors.surface} numberOfLines={1}>{name}</T>
          <T variant="small" color={colors.surface} numberOfLines={1}>{formatAgo(photo.at)}</T>
        </View>
        {canRemove && !others.length ? (
          <Button variant="secondary" onPress={() => onRemove(photo)} style={{ paddingHorizontal: 14 }}>
            Retirer
          </Button>
        ) : null}
        {others.length ? (
          <IconButton
            icon="more"
            label="Autres actions"
            onPress={() =>
              sheet.open({
                title: `Photo ${de(name)}`,
                actions: [...(canRemove ? [{ label: 'Retirer la photo', destructive: true, run: () => onRemove(photo) }] : []), ...others],
              })
            }
          />
        ) : null}
        <IconButton
          icon={saving === 'done' ? 'check' : 'download'}
          label={saving === 'done' ? 'Photo enregistrée' : saving === 'busy' ? 'Enregistrement…' : 'Enregistrer la photo'}
          onPress={saving === 'no' ? save : undefined}
        />
        <IconButton icon="close" label="Fermer" onPress={onClose} />
      </View>
      {saving === 'no' ? null : (
        <View style={styles.status} pointerEvents="none">
          <T variant="smallBold" accessibilityLiveRegion="polite">
            {saving === 'busy' ? 'Enregistrement…' : Platform.OS === 'web' ? 'Photo téléchargée' : 'Enregistrée dans tes photos'}
          </T>
        </View>
      )}
      {sheet.node}
    </View>
  );
}

const styles = StyleSheet.create({
  viewer: { flex: 1, backgroundColor: 'rgba(23,19,42,0.96)', justifyContent: 'center' },
  full: { flex: 1, margin: 12 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 32 },
  status: {
    position: 'absolute',
    bottom: 92,
    alignSelf: 'center',
    backgroundColor: colors.lime,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
});
