import { useContext, useEffect, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { BottomTabBarHeightCallbackContext, type BottomTabBarProps } from 'expo-router/js-tabs';
import { useSession } from '@/data/session';
import { colors, maxContentWidth, stroke } from '@/theme';
import { Icon, type IconName } from './Icon';
import { T } from './T';

/** Les onglets, dans l'ordre ; le bouton « Créer » se glisse au milieu. */
const TABS: { name: string; label: string; icon: IconName }[] = [
  { name: 'index', label: 'Soirées', icon: 'calendar' },
  { name: 'cadeaux', label: 'Cadeaux', icon: 'gift' },
  { name: 'souvenirs', label: 'Souvenirs', icon: 'image' },
  { name: 'moi', label: 'Moi', icon: 'user' },
];

/**
 * Barre du bas de l'appli hôte : Soirées · Cadeaux · (+) · Souvenirs · Moi.
 * Le « + » ouvre le menu « Créer… ». Cachée tant qu'on n'est pas connecté (écran de bienvenue).
 */
export function TabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const router = useRouter();
  const session = useSession();
  const reportHeight = useContext(BottomTabBarHeightCallbackContext);
  const keyboardOpen = useAndroidKeyboard();
  const hidden = session.status !== 'signedIn' || keyboardOpen;

  // Cachée, elle ne prend aucune place : les écrans gardent alors leur propre marge du bas.
  useEffect(() => {
    if (hidden) reportHeight?.(0);
  }, [hidden, reportHeight]);

  if (hidden) return null;

  const focusedKey = state.routes[state.index]?.key;

  function press(key: string) {
    const event = emitter.emit({ type: 'tabPress', target: key, canPreventDefault: true });
    if (key !== focusedKey && !event.defaultPrevented) navigateToTab(key);
  }

  const items = TABS.map((tab) => {
    const route = state.routes.find((r) => r.name === tab.name);
    if (!route) return null;
    const focused = route.key === focusedKey;
    return (
      <Pressable
        key={tab.name}
        role="tab"
        aria-selected={focused}
        accessibilityLabel={tab.label}
        onPress={() => press(route.key)}
        style={styles.item}
      >
        <Icon name={tab.icon} size={24} strokeWidth={focused ? 2 : 1.8} color={focused ? colors.ink : colors.inkMuted} />
        <T variant="small" color={focused ? colors.ink : colors.inkMuted} style={[styles.label, focused && styles.labelOn]}>
          {tab.label}
        </T>
      </Pressable>
    );
  });

  return (
    <View
      style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}
      onLayout={(e) => reportHeight?.(e.nativeEvent.layout.height)}
    >
      <View role="tablist" style={styles.row}>
        {items.slice(0, 2)}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Créer"
          onPress={() => router.push('/nouveau')}
          style={({ pressed }) => [styles.create, pressed && { transform: [{ translateX: 2 }, { translateY: 2 }], boxShadow: 'none' }]}
        >
          <Icon name="plus" size={28} strokeWidth={2.4} color={colors.surface} />
        </Pressable>
        {items.slice(2)}
      </View>
    </View>
  );
}

/**
 * Sur Android, le clavier pousse la barre vers le haut : on la cache le temps de la saisie.
 * Sur iOS, il passe par-dessus.
 */
function useAndroidKeyboard() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const subs = [
      Keyboard.addListener('keyboardDidShow', () => setOpen(true)),
      Keyboard.addListener('keyboardDidHide', () => setOpen(false)),
    ];
    return () => subs.forEach((s) => s.remove());
  }, []);
  return open;
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.surface,
    borderTopWidth: stroke,
    borderColor: colors.ink,
    paddingTop: 10,
  },
  row: {
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-start',
  },
  item: { width: 64, minHeight: 44, alignItems: 'center', gap: 3 },
  label: { fontSize: 11, lineHeight: 14 },
  labelOn: { fontFamily: 'DMSans_700Bold' },
  create: {
    width: 60,
    height: 60,
    marginTop: -32,
    borderRadius: 20,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: `3px 3px 0px ${colors.partyPink}`,
  },
});
