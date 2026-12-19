import { Image, Modal, StyleSheet, View } from 'react-native';
import { Avatar, Button, IconButton, T } from '@/components';
import { de, formatAgo } from '@/data/format';
import type { PartyPhoto } from '@/data/types';
import { colors } from '@/theme';

/** Une photo en grand, avec son auteur. onRemove : affiche « Retirer » si la photo est à moi. */
export function PhotoViewer({
  photo,
  onClose,
  onRemove,
}: {
  photo: PartyPhoto | null;
  onClose: () => void;
  onRemove?: (photo: PartyPhoto) => void;
}) {
  return (
    <Modal visible={!!photo} animationType="fade" transparent onRequestClose={onClose}>
      {photo ? (
        <View style={styles.viewer}>
          <Image source={{ uri: photo.url }} style={styles.full} resizeMode="contain" accessibilityLabel={`Photo ${de(photo.author.name)}`} />
          <View style={styles.bar}>
            <Avatar person={photo.author} size={32} />
            <View style={{ flex: 1 }}>
              <T variant="label" color={colors.surface}>{photo.author.name}</T>
              <T variant="small" color={colors.surface}>{formatAgo(photo.at)}</T>
            </View>
            {onRemove && photo.mine ? (
              <Button variant="secondary" onPress={() => onRemove(photo)} style={{ paddingHorizontal: 14 }}>
                Retirer
              </Button>
            ) : null}
            <IconButton icon="close" label="Fermer" onPress={onClose} />
          </View>
        </View>
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  viewer: { flex: 1, backgroundColor: 'rgba(23,19,42,0.96)', justifyContent: 'center' },
  full: { flex: 1, margin: 12 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 32 },
});
