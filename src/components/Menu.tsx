import { useContext, useEffect, useState, type ReactNode } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { useRoute, useRouter, type Href } from 'expo-router';
import { BottomTabBarHeightContext } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from '@/data/session';
import { colors, maxContentWidth, stroke } from '@/theme';
import { Icon, type IconName } from './Icon';
import { T } from './T';

export type MenuTab = 'index' | 'cadeaux' | 'souvenirs' | 'moi';

/** Les onglets, dans l'ordre ; le bouton « Créer » se glisse au milieu. */
const TABS: { name: MenuTab; label: string; icon: IconName; href: Href }[] = [
  { name: 'index', label: 'Soirées', icon: 'calendar', href: '/' },
  { name: 'cadeaux', label: 'Cadeaux', icon: 'gift', href: '/cadeaux' },
  { name: 'souvenirs', label: 'Souvenirs', icon: 'image', href: '/souvenirs' },
  { name: 'moi', label: 'Moi', icon: 'user', href: '/moi' },
];

/**
 * Écrans sans menu : les formulaires qu'on ouvre pour une chose et qu'on referme
 * (un appui sur le menu ferait perdre la saisie), et l'accueil avant d'avoir un compte.
 */
const WITHOUT_MENU = new Set([
  'bienvenue',
  'connexion',
  'profil',
  'creer',
  'liste/creer',
  'tirage/creer',
  'cagnotte/creer',
  'soiree/[id]/modifier',
  'soiree/[id]/refaire',
  'soiree/[id]/message',
]);

/** L'onglet dont dépend un écran, à mettre en évidence. */
function sectionOf(route: string): MenuTab | null {
  if (/^(soiree|c)\//.test(route)) return 'index';
  if (/^(liste|l|tirage|t|cagnotte|k)\//.test(route)) return 'cadeaux';
  return null;
}

/**
 * Le menu du bas : Soirées · Cadeaux · (+) · Souvenirs · Moi. Le « + » ouvre « Créer… ».
 * Il dépasse en noir dans les onglets. Ailleurs (quiet), il reste dans la barre, en couleur :
 * le seul gros bouton noir du bas d'écran est alors l'action de la page.
 */
export function MenuBar({
  active,
  quiet,
  onPress,
  onLayout,
}: {
  active: MenuTab | null;
  quiet?: boolean;
  onPress: (tab: MenuTab, href: Href) => void;
  onLayout?: (e: LayoutChangeEvent) => void;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const items = TABS.map((tab) => {
    const on = tab.name === active;
    return (
      <Pressable
        key={tab.name}
        role="tab"
        aria-selected={on}
        accessibilityLabel={tab.label}
        onPress={() => onPress(tab.name, tab.href)}
        style={styles.item}
      >
        <Icon name={tab.icon} size={24} strokeWidth={on ? 2 : 1.8} color={on ? colors.ink : colors.inkMuted} />
        <T variant="small" color={on ? colors.ink : colors.inkMuted} style={[styles.label, on && styles.labelOn]}>
          {tab.label}
        </T>
      </Pressable>
    );
  });

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 10) }]} onLayout={onLayout}>
      <View role="tablist" style={styles.row}>
        {items.slice(0, 2)}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Créer"
          onPress={() => router.push('/nouveau')}
          hitSlop={quiet ? 6 : undefined}
          style={({ pressed }) => [quiet ? styles.createQuiet : styles.create, pressed && styles.createPressed]}
        >
          <Icon name="plus" size={quiet ? 22 : 28} strokeWidth={2.4} color={quiet ? colors.ink : colors.surface} />
        </Pressable>
        {items.slice(2)}
      </View>
    </View>
  );
}

/** Connecté, et pas en train de taper sur Android (voir useAndroidKeyboard). */
export function useMenuVisible() {
  const signedIn = useSession().status === 'signedIn';
  const keyboardOpen = useAndroidKeyboard();
  return signedIn && !keyboardOpen;
}

/** Le menu s'affiche-t-il sous cet écran ? Les onglets ont déjà le leur. */
export function useScreenMenu() {
  const visible = useMenuVisible();
  const inTabs = useContext(BottomTabBarHeightContext) !== undefined;
  const route = useRoute().name;
  return visible && !inTabs && !WITHOUT_MENU.has(route);
}

/** Un écran hors des onglets, avec le menu dessous quand on a un compte. */
export function WithMenu({ children }: { children: ReactNode }) {
  const router = useRouter();
  const shown = useScreenMenu();
  const route = useRoute().name;
  return (
    <View style={styles.frame}>
      <View style={{ flex: 1 }}>{children}</View>
      {shown ? <MenuBar quiet active={sectionOf(route)} onPress={(_tab, href) => router.dismissTo(href)} /> : null}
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
  frame: { flex: 1, backgroundColor: colors.ground },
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
  createQuiet: {
    width: 44,
    height: 44,
    marginTop: -3,
    borderRadius: 15,
    borderWidth: stroke,
    borderColor: colors.ink,
    backgroundColor: colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createPressed: { transform: [{ translateX: 2 }, { translateY: 2 }], boxShadow: 'none' },
});
