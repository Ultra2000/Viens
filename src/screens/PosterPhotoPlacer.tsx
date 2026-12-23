import { useRef, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Chip, EventPoster, fillFrame, IconButton, T, type PosterMotif } from '@/components';
import type { PosterCover } from '@/data/types';
import { colors, maxContentWidth, posterColors, radius, space, stroke, type PosterColor } from '@/theme';

/** La partie de la photo à montrer, en % (50 : au centre). */
export type PhotoPlace = Pick<PosterCover, 'x' | 'y'>;

export interface PosterPhotoPlacerProps {
  visible: boolean;
  photo: PosterCover;
  title: string;
  color: PosterColor;
  motif: PosterMotif;
  onClose: () => void;
  onPlace: (place: PhotoPlace) => void;
}

const CENTER: PhotoPlace = { x: 50, y: 50 };
/** Un geste au lecteur d'écran déplace la photo d'autant. */
const STEP = 10;
const ACTIONS = [
  { name: 'up', label: 'Montrer plus haut' },
  { name: 'down', label: 'Montrer plus bas' },
  { name: 'left', label: 'Montrer plus à gauche' },
  { name: 'right', label: 'Montrer plus à droite' },
];

/** Feuille « Placer la photo » : on la fait glisser au doigt, sur l'invitation ou sur la carte de la liste. */
export function PosterPhotoPlacer({ visible, onClose, ...props }: PosterPhotoPlacerProps) {
  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      {/* Monté à chaque ouverture : repart de la place enregistrée. */}
      {visible ? <Sheet onClose={onClose} {...props} /> : null}
    </Modal>
  );
}

function Sheet({ photo, title, color, motif, onClose, onPlace }: Omit<PosterPhotoPlacerProps, 'visible'>) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [place, setPlace] = useState<PhotoPlace>({ x: photo.x, y: photo.y });
  const placed = { ...photo, ...place };
  const centered = Math.round(place.x) === CENTER.x && Math.round(place.y) === CENTER.y;

  return (
    <View style={styles.root}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Fermer sans déplacer la photo" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]} accessibilityViewIsModal>
        <View style={styles.head}>
          <T variant="section" accessibilityRole="header" style={{ flex: 1 }}>Placer la photo</T>
          {centered ? null : <Chip onPress={() => setPlace(CENTER)}>Recentrer</Chip>}
          <IconButton icon="close" label="Fermer" onPress={onClose} />
        </View>
        <T variant="caption" color={colors.inkMuted}>
          Fais-la glisser avec le doigt. L’invitation en montre plus que la liste : regarde les deux.
        </T>

        <View style={{ gap: 6 }}>
          <T variant="label">Sur l’invitation</T>
          <Draggable photo={placed} onMove={setPlace} label="Photo sur l’invitation">
            {/* La taille de la vraie invitation, un peu moins haute sur un petit écran. */}
            <EventPoster title={title} color={color} photo={placed} motif={motif} layout="stack" height={height < 760 ? 160 : 240} titleSize={32} />
          </Draggable>
        </View>
        <View style={{ gap: 6 }}>
          <T variant="label">Dans la liste des soirées</T>
          <Draggable photo={placed} onMove={setPlace} label="Photo dans la liste">
            <EventPoster title={title} color={color} photo={placed} motif={motif} />
          </Draggable>
        </View>

        <Button onPress={() => onPlace({ x: Math.round(place.x), y: Math.round(place.y) })} shadowColor={posterColors[color]}>
          C’est bon
        </Button>
      </View>
    </View>
  );
}

const clamp = (v: number) => Math.min(100, Math.max(0, v));

/** L'affiche suit le doigt. Là où la photo ne dépasse pas, le geste règle quand même l'autre affiche. */
function Draggable({ photo, onMove, label, children }: { photo: PosterCover; onMove: (place: PhotoPlace) => void; label: string; children: React.ReactNode }) {
  const [frame, setFrame] = useState({ width: 0, height: 0 });
  const start = useRef({ pageX: 0, pageY: 0, x: 0, y: 0 });

  function drag(pageX: number, pageY: number) {
    const fill = fillFrame(photo, frame);
    if (!fill) return;
    const reachX = fill.overX > 24 ? fill.overX : frame.width;
    const reachY = fill.overY > 24 ? fill.overY : frame.height;
    onMove({
      x: clamp(start.current.x - ((pageX - start.current.pageX) / reachX) * 100),
      y: clamp(start.current.y - ((pageY - start.current.pageY) / reachY) * 100),
    });
  }

  return (
    <View
      accessible
      accessibilityLabel={label}
      accessibilityHint="Quatre actions pour la déplacer"
      accessibilityActions={ACTIONS}
      onAccessibilityAction={({ nativeEvent: { actionName: a } }) =>
        onMove({
          x: clamp(photo.x + (a === 'right' ? STEP : a === 'left' ? -STEP : 0)),
          y: clamp(photo.y + (a === 'down' ? STEP : a === 'up' ? -STEP : 0)),
        })
      }
      onLayout={(e) => setFrame({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={({ nativeEvent: { pageX, pageY } }) => {
        start.current = { pageX, pageY, x: photo.x, y: photo.y };
      }}
      onResponderMove={({ nativeEvent: { pageX, pageY } }) => drag(pageX, pageY)}
      style={Platform.OS === 'web' ? webDrag : null}
    >
      {children}
    </View>
  );
}

/** Sur le web : la main, et le doigt ne fait pas défiler la page. */
const webDrag = { cursor: 'grab', touchAction: 'none', userSelect: 'none' } as unknown as ViewStyle;

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: 'rgba(23,19,42,0.5)' },
  sheet: {
    width: '100%',
    maxWidth: maxContentWidth,
    backgroundColor: colors.ground,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: stroke,
    borderBottomWidth: 0,
    borderColor: colors.ink,
    paddingHorizontal: space[5],
    paddingTop: 16,
    gap: 14,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
