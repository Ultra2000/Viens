import { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, maxContentWidth, radius, stroke } from '@/theme';
import { T } from './T';

export interface SheetAction {
  label: string;
  destructive?: boolean;
  /** Le choix attendu, mis en avant. */
  primary?: boolean;
  /** La feuille reste ouverte (« Lire les conditions »). */
  stay?: boolean;
  /** Ce que fait le choix, une fois la feuille refermée… */
  run?: () => void;
  /** … ou la feuille suivante : une précision, une confirmation. */
  next?: Sheet;
}

export interface Sheet {
  title: string;
  text?: string;
  actions: SheetAction[];
}

/** Sur iOS, une alerte ouverte pendant que la feuille se referme ne s'affiche pas. */
const CLOSE_MS = Platform.OS === 'ios' ? 400 : 0;

/**
 * Une feuille de choix en bas de l'écran, la même partout (les alertes d'Android s'arrêtent à trois boutons).
 * inline : dans une fenêtre déjà ouverte (photo en grand), sans en ouvrir une deuxième.
 */
export function useActionSheet({ inline = false }: { inline?: boolean } = {}) {
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const close = () => setSheet(null);

  function pick(action: SheetAction) {
    if (action.next) {
      setSheet(action.next);
      return;
    }
    if (action.stay) {
      action.run?.();
      return;
    }
    close();
    if (action.run) setTimeout(action.run, inline ? 0 : CLOSE_MS);
  }

  const body = sheet ? <SheetBody sheet={sheet} onPick={pick} onClose={close} /> : null;
  const node = inline ? (
    sheet ? <View style={StyleSheet.absoluteFill}>{body}</View> : null
  ) : (
    <Modal visible={!!sheet} animationType="fade" transparent onRequestClose={close}>
      {body}
    </Modal>
  );

  return { open: (next: Sheet) => next.actions.length > 0 && setSheet(next), node };
}

function SheetBody({ sheet, onPick, onClose }: { sheet: Sheet; onPick: (action: SheetAction) => void; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.back}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Fermer" />
      <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]} accessibilityViewIsModal>
        <View style={{ gap: 4, paddingBottom: 6 }}>
          <T variant="cardTitle" accessibilityRole="header" style={{ fontSize: 20, lineHeight: 24 }}>{sheet.title}</T>
          {sheet.text ? <T variant="body" color={colors.inkSoft}>{sheet.text}</T> : null}
        </View>
        {sheet.actions.map((action) => (
          <SheetButton key={action.label} label={action.label} color={action.primary ? colors.surface : action.destructive ? colors.danger : colors.ink} primary={action.primary} onPress={() => onPick(action)} />
        ))}
        <SheetButton label="Annuler" color={colors.inkMuted} plain onPress={onClose} />
      </View>
    </View>
  );
}

function SheetButton({ label, color, plain, primary, onPress }: { label: string; color: string; plain?: boolean; primary?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.button, plain && { borderColor: 'transparent' }, pressed && { backgroundColor: colors.ground }, primary && { backgroundColor: colors.ink, opacity: pressed ? 0.8 : 1 }]}
    >
      <T variant="label" color={color} style={{ fontSize: 16, lineHeight: 22, textAlign: 'center' }}>{label}</T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  back: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(23,19,42,0.5)' },
  sheet: {
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingTop: 20,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderBottomWidth: 0,
    borderColor: colors.ink,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  button: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.md,
    borderWidth: stroke,
    borderColor: colors.ink,
    backgroundColor: colors.surface,
  },
});
