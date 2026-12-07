import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, IconButton, type IconName, T } from '@/components';
import { formatShort } from '@/data/format';
import { isOver, isUpcoming } from '@/data/parties';
import { useParties } from '@/data/store';
import type { Party } from '@/data/types';
import { colors, posterColors, radius, shadow, stroke } from '@/theme';

type Choice = 'reprendre' | 'cadeau';

/** 19 · Menu du bouton + : une soirée, en reprendre une, une liste d'envies, un tirage, un cadeau commun. */
export default function Nouveau() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { choix } = useLocalSearchParams<{ choix?: string }>();
  const [open, setOpen] = useState<Choice | null>(choix === 'cadeau' || choix === 'reprendre' ? choix : null);
  const { data } = useParties();

  const mine = (data ?? []).filter((p) => p.isHost);
  // Reprendre : mes soirées passées, la plus récente d'abord.
  const past = mine.filter((p) => isOver(p)).reverse();
  // Un cadeau commun s'ajoute à une soirée à venir qui n'en a pas encore.
  const withoutGift = mine.filter((p) => isUpcoming(p) && !p.gift?.enabled);

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  /** Le menu laisse la place à l'écran choisi. */
  function go(href: Href) {
    router.replace(href);
  }

  return (
    <View style={styles.root}>
      <Pressable style={styles.backdrop} onPress={close} accessibilityRole="button" accessibilityLabel="Fermer le menu" />
      <View
        accessibilityViewIsModal
        accessibilityLabel="Créer"
        style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 14 }]}
      >
        <View style={styles.grip} />
        <ScrollView contentContainerStyle={{ gap: 10 }} bounces={false} showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <T variant="screenTitle" accessibilityRole="header" style={{ fontSize: 24, lineHeight: 28 }}>
              Créer…
            </T>
            <IconButton icon="close" label="Fermer" onPress={close} />
          </View>

          <Option
            icon="calendar"
            title="Une soirée"
            text="Affiche, réponses, qui ramène quoi"
            main
            onPress={() => go('/creer')}
          />
          <Option
            icon="redo"
            iconBg={colors.lilac}
            title="Reprendre une ancienne soirée"
            text="Mêmes invités, même thème"
            expanded={open === 'reprendre'}
            onPress={() => setOpen(open === 'reprendre' ? null : 'reprendre')}
          />
          {open === 'reprendre' ? (
            <PartyPicker
              parties={past}
              empty="Pas encore de soirée passée à reprendre."
              onPick={(p) => go(`/soiree/${p.id}/refaire`)}
            />
          ) : null}
          <Option
            icon="heart"
            iconBg={colors.partyPink}
            title="Une liste d’envies"
            text="Pour ton anniv : chacun choisit quoi t’offrir"
            onPress={() => go('/liste/creer')}
          />
          <Option
            icon="draw"
            iconBg={colors.tangerine}
            title="Un tirage de cadeaux"
            text="Noël, bureau, coloc…"
            onPress={() => go('/tirage/creer')}
          />
          <Option
            icon="gift"
            iconBg={colors.lime}
            title="Un cadeau commun"
            text="Pour une de tes soirées, ou sans soirée"
            expanded={open === 'cadeau'}
            onPress={() => setOpen(open === 'cadeau' ? null : 'cadeau')}
          />
          {open === 'cadeau' ? (
            <PartyPicker
              parties={withoutGift}
              empty="Aucune soirée à venir sans cadeau commun."
              onPick={(p) => go(`/soiree/${p.id}/cadeau`)}
              first={{
                title: 'Sans soirée',
                text: 'Un départ, une naissance… on se cotise par un lien',
                onPress: () => go('/cagnotte/creer'),
              }}
            />
          ) : null}
        </ScrollView>
      </View>
    </View>
  );
}

function Option({
  icon,
  iconBg = colors.surface,
  title,
  text,
  main,
  expanded,
  onPress,
}: {
  icon: IconName;
  iconBg?: string;
  title: string;
  text: string;
  main?: boolean;
  /** Ce choix déplie une liste de soirées (undefined : il ouvre directement un écran). */
  expanded?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={expanded === undefined ? undefined : { expanded }}
      onPress={onPress}
      style={({ pressed }) => [styles.option, main && styles.optionMain, pressed && { opacity: 0.85 }]}
    >
      <View style={[styles.optionIcon, { backgroundColor: iconBg }]}>
        <Icon name={icon} size={22} />
      </View>
      <View style={{ flex: 1 }}>
        <T variant="bodyStrong" style={{ fontFamily: 'DMSans_800ExtraBold', fontSize: main ? 16 : 15 }}>
          {title}
        </T>
        <T variant="small" color={main ? colors.ink : colors.inkMuted}>
          {text}
        </T>
      </View>
      {expanded === undefined ? null : (
        <View style={{ transform: [{ rotate: expanded ? '90deg' : '0deg' }] }}>
          <Icon name="chevronRight" size={18} strokeWidth={2} />
        </View>
      )}
    </Pressable>
  );
}

/** Choisir la soirée concernée, sous le choix déplié (avec, en tête, un choix sans soirée). */
function PartyPicker({
  parties,
  empty,
  onPick,
  first,
}: {
  parties: Party[];
  empty: string;
  onPick: (p: Party) => void;
  first?: { title: string; text: string; onPress: () => void };
}) {
  const head = first ? (
    <Pressable
      accessibilityRole="button"
      onPress={first.onPress}
      style={({ pressed }) => [styles.pick, pressed && { backgroundColor: colors.line }]}
    >
      <View style={[styles.dot, { backgroundColor: colors.lime }]} />
      <View style={{ flex: 1 }}>
        <T variant="label">{first.title}</T>
        <T variant="small" color={colors.inkMuted}>
          {first.text}
        </T>
      </View>
      <Icon name="chevronRight" size={18} strokeWidth={2} />
    </Pressable>
  ) : null;
  if (!parties.length) {
    return (
      <View style={styles.picker}>
        {head}
        <T variant="small" color={colors.inkMuted} style={[{ padding: 12 }, head ? styles.pickDivider : null]}>
          {empty}
        </T>
      </View>
    );
  }
  return (
    <View style={styles.picker}>
      {head}
      {parties.map((p, i) => (
        <Pressable
          key={p.id}
          accessibilityRole="button"
          onPress={() => onPick(p)}
          style={({ pressed }) => [styles.pick, (i > 0 || head) && styles.pickDivider, pressed && { backgroundColor: colors.line }]}
        >
          <View style={[styles.dot, { backgroundColor: posterColors[p.color] }]} />
          <View style={{ flex: 1 }}>
            <T variant="label" numberOfLines={1}>
              {p.title}
            </T>
            <T variant="small" color={colors.inkMuted}>
              {p.at ? formatShort(p.at) : 'Date en sondage'}
            </T>
          </View>
          <Icon name="chevronRight" size={18} strokeWidth={2} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(23, 19, 42, 0.55)' },
  sheet: {
    maxHeight: '92%',
    backgroundColor: colors.ground,
    borderTopWidth: stroke,
    borderColor: colors.ink,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 12,
    paddingHorizontal: 20,
    gap: 10,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  grip: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: '#C9C3D9' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.lg,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  optionMain: { backgroundColor: colors.partyPink, boxShadow: shadow.pop, paddingVertical: 14, marginBottom: 4 },
  optionIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    borderWidth: stroke,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  picker: {
    marginLeft: 20,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  pick: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 10, minHeight: 52 },
  pickDivider: { borderTopWidth: 1, borderColor: colors.line },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: stroke, borderColor: colors.ink },
});
