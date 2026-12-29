import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import {
  Keyboard,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type HostInstance,
  type KeyboardEvent,
  type RefreshControlProps,
  type ScrollViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomTabBarHeightContext } from 'expo-router/js-tabs';
import { colors, maxContentWidth, space } from '@/theme';
import { useScreenMenu, WithMenu } from './Menu';

export interface ScreenProps {
  children: ReactNode;
  /** L'action principale, fixée en bas d'écran (une par écran). */
  footer?: ReactNode;
  /** Écart vertical entre les blocs (défaut 16). */
  gap?: number;
  /** Tirer vers le bas pour recharger. */
  refreshControl?: ReactElement<RefreshControlProps>;
  /** Fixé en haut, hors du défilement (en-tête d'une discussion). */
  header?: ReactNode;
  /** Comme une messagerie : s'ouvre en bas et y reste quand du contenu arrive (si on y était). */
  stickToBottom?: boolean;
  /** Quand cette valeur change, on descend tout en bas (après un envoi de ma part). */
  endKey?: number;
  /** Par-dessus tout l'écran, sans défiler (confettis). */
  overlay?: ReactNode;
  /** Le contenu occupe au moins toute la hauteur : un bloc en flex prend la place libre. */
  fill?: boolean;
}

/** En deçà de cette distance du bas, on considère qu'on est « en bas ». */
const BOTTOM_SLACK = 80;

/** Marge laissée entre le champ actif et le haut du clavier (ou du pied). */
const FOCUS_MARGIN = 16;

/** Entre le contenu et le menu des onglets : son bouton « + » dépasse de 22 px au-dessus de la barre. */
const ABOVE_TABS = 32;

/** Entre le pied et le menu des autres écrans, où rien ne dépasse. */
const ABOVE_MENU = 14;

const ScreenContext = createContext<{ revealFocused: () => void }>({ revealFocused: () => {} });

/** Fait défiler l'écran pour que le champ en cours de saisie reste visible. */
export function useRevealFocused() {
  return useContext(ScreenContext).revealFocused;
}

// iOS annonce le clavier avant son animation ; Android, une fois affiché.
const SHOW = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
const HIDE = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

/**
 * Cadre commun : fond ground, marges de 20 px, contenu défilant
 * et action principale collée en bas. Centré sur grand écran (web).
 * Quand le clavier s'ouvre, le pied remonte au-dessus et le champ actif reste visible.
 */
export function Screen({ children, footer, gap = space[4], refreshControl, header, stickToBottom, endKey, overlay, fill }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const rootRef = useRef<HostInstance>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const scrollY = useRef(0);
  /** stickToBottom : on est en bas (vrai au départ, pour s'ouvrir sur les derniers messages). */
  const atBottom = useRef(true);
  const scrolledOnce = useRef(false);
  const keyboardTop = useRef<number | null>(null);
  // Hauteur du clavier qui recouvre cet écran (0 si fermé).
  const [overlap, setOverlap] = useState(0);
  const keyboardOpen = overlap > 0;
  // Dans un onglet, la barre d'onglets occupe déjà le bas (et sa zone de sécurité).
  const inTabs = (useContext(BottomTabBarHeightContext) ?? 0) > 0;
  const menu = useScreenMenu();
  // Clavier ouvert : la zone de sécurité du bas est déjà cachée dessous.
  const bottomPad = keyboardOpen ? 14 : inTabs ? ABOVE_TABS : menu ? ABOVE_MENU : Math.max(insets.bottom, 14) + 14;
  // Hauteur réelle du pied (bouton seul, ou bouton + légende).
  const [footerH, setFooterH] = useState(52 + 10 + bottomPad);
  // Lue au moment de défiler (hors rendu), d'où la ref.
  const hasFooter = !!footer;
  const footerHRef = useRef(0);
  useEffect(() => {
    footerHRef.current = hasFooter ? footerH : 0;
  }, [hasFooter, footerH]);

  const revealFocused = useCallback(() => {
    // Sur le web, le navigateur gère seul le clavier virtuel (et TextInput.State n'y existe pas).
    if (Platform.OS === 'web') return;
    const input = TextInput.State.currentlyFocusedInput();
    const limit = keyboardTop.current;
    if (!input || limit === null) return;
    input.measureInWindow((_x, y, _w, h) => {
      const visibleBottom = limit - footerHRef.current - FOCUS_MARGIN;
      const hidden = y + h - visibleBottom;
      if (hidden > 0) scrollRef.current?.scrollTo({ y: scrollY.current + hidden, animated: true });
    });
  }, []);

  useEffect(() => {
    const onShow = (e: KeyboardEvent) => {
      keyboardTop.current = e.endCoordinates.screenY;
      // Mesure dans la fenêtre : juste aussi pour les écrans présentés en feuille (modal).
      rootRef.current?.measureInWindow((_x, y, _w, h) => {
        Keyboard.scheduleLayoutAnimation(e);
        setOverlap(Math.max(0, y + h - e.endCoordinates.screenY));
        // Une fois la mise en page refaite, on ramène le champ actif en vue.
        setTimeout(revealFocused, Platform.OS === 'ios' ? e.duration + 20 : 60);
        if (stickToBottom) setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), Platform.OS === 'ios' ? e.duration + 20 : 60);
      });
    };
    const onHide = (e: KeyboardEvent) => {
      keyboardTop.current = null;
      Keyboard.scheduleLayoutAnimation(e);
      setOverlap(0);
    };
    const subs = [Keyboard.addListener(SHOW, onShow), Keyboard.addListener(HIDE, onHide)];
    return () => subs.forEach((s) => s.remove());
  }, [revealFocused, stickToBottom]);

  // Après mon propre envoi : en bas, une fois le pied et le contenu remis en page.
  useEffect(() => {
    if (!endKey) return;
    const timer = setTimeout(() => {
      atBottom.current = true;
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 120);
    return () => clearTimeout(timer);
  }, [endKey]);

  const context = useMemo(() => ({ revealFocused }), [revealFocused]);

  return (
    <ScreenContext.Provider value={context}>
      <WithMenu>
      <View ref={rootRef} style={styles.root}>
        {header ? (
          <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
            <View style={styles.headerInner}>{header}</View>
          </View>
        ) : null}
        <ScrollView
          ref={scrollRef}
          style={{ marginBottom: overlap }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          refreshControl={refreshControl}
          scrollEventThrottle={16}
          onScroll={(e) => {
            const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
            scrollY.current = contentOffset.y;
            atBottom.current = contentSize.height - layoutMeasurement.height - contentOffset.y < BOTTOM_SLACK;
          }}
          onContentSizeChange={() => {
            if (!stickToBottom || !atBottom.current) return;
            scrollRef.current?.scrollToEnd({ animated: scrolledOnce.current });
            scrolledOnce.current = true;
          }}
          contentContainerStyle={{
            flexGrow: fill ? 1 : undefined,
            paddingTop: header ? space[3] : insets.top + space[5],
            paddingBottom: footer ? footerH + space[4] : bottomPad,
          }}
        >
          <View style={[styles.column, { gap }, fill && { flexGrow: 1 }]}>{children}</View>
        </ScrollView>
        {footer ? (
          <View
            style={[styles.footer, { bottom: overlap, paddingBottom: bottomPad }]}
            onLayout={(e) => setFooterH(e.nativeEvent.layout.height)}
          >
            <View style={styles.footerInner}>{footer}</View>
          </View>
        ) : null}
        {overlay}
      </View>
      </WithMenu>
    </ScreenContext.Provider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ground },
  column: {
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: space[5],
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    paddingTop: 10,
    paddingHorizontal: space[5],
    backgroundColor: colors.ground,
  },
  header: {
    paddingHorizontal: space[5],
    paddingBottom: 12,
    borderBottomWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.ground,
  },
  headerInner: { width: '100%', maxWidth: maxContentWidth - space[5] * 2, alignSelf: 'center' },
  footerInner: { width: '100%', maxWidth: maxContentWidth - space[5] * 2, alignSelf: 'center' },
});
