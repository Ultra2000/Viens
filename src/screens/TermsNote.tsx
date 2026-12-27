import { Linking } from 'react-native';
import { PRIVACY_URL, TERMS_URL } from '@/api/client';
import { T } from '@/components';
import { colors } from '@/theme';

/** « En continuant, tu acceptes les conditions… », là où on donne son prénom ou son e-mail pour la première fois. */
export function TermsNote({ doing = 'continuant' }: { doing?: string }) {
  const link = (label: string, url: string) => (
    <T variant="small" color={colors.violet} accessibilityRole="link" onPress={() => Linking.openURL(url)} style={{ textDecorationLine: 'underline' }}>
      {label}
    </T>
  );
  return (
    <T variant="small" color={colors.inkMuted}>
      {`En ${doing}, tu acceptes les `}
      {link('conditions d’utilisation', TERMS_URL)}
      {'. Ce qu’on garde, et pourquoi : '}
      {link('confidentialité', PRIVACY_URL)}.
    </T>
  );
}
