import { useState, type ReactElement, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type RefreshControlProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, maxContentWidth, space } from '@/theme';

export interface ScreenProps {
  children: ReactNode;
  /** L'action principale, fixée en bas d'écran (une par écran). */
  footer?: ReactNode;
  /** Écart vertical entre les blocs (défaut 16). */
  gap?: number;
  /** Tirer vers le bas pour recharger. */
  refreshControl?: ReactElement<RefreshControlProps>;
}

/**
 * Cadre commun : fond ground, marges de 20 px, contenu défilant
 * et action principale collée en bas. Centré sur grand écran (web).
 */
export function Screen({ children, footer, gap = space[4], refreshControl }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 14) + 14;
  // Hauteur réelle du pied (bouton seul, ou bouton + légende).
  const [footerH, setFooterH] = useState(56 + 14 + bottomPad);
  return (
    <View style={styles.root}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        refreshControl={refreshControl}
        contentContainerStyle={{
          paddingTop: insets.top + space[5],
          paddingBottom: footer ? footerH + space[4] : bottomPad,
        }}
      >
        <View style={[styles.column, { gap }]}>{children}</View>
      </ScrollView>
      {footer ? (
        <View
          style={[styles.footer, { paddingBottom: bottomPad }]}
          onLayout={(e) => setFooterH(e.nativeEvent.layout.height)}
        >
          <View style={styles.footerInner}>{footer}</View>
        </View>
      ) : null}
    </View>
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
    bottom: 0,
    paddingTop: 14,
    paddingHorizontal: space[5],
    backgroundColor: colors.ground,
  },
  footerInner: { width: '100%', maxWidth: maxContentWidth - space[5] * 2, alignSelf: 'center' },
});
