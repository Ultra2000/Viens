import { ActivityIndicator, View } from 'react-native';
import { Button, Screen, T } from '@/components';
import { colors } from '@/theme';

/** Écran pendant le premier chargement. */
export function LoadingScreen() {
  return (
    <View style={{ flex: 1, backgroundColor: colors.ground, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator color={colors.ink} size="large" accessibilityLabel="Chargement" />
    </View>
  );
}

/** Écran quand le chargement a échoué, avec un bouton pour réessayer. */
export function ErrorScreen({
  message,
  onRetry,
  title = 'Oups, ça n’a pas chargé',
  retryLabel = 'Réessayer',
}: {
  message: string;
  onRetry: () => void;
  title?: string;
  retryLabel?: string;
}) {
  return (
    <Screen>
      <View style={{ gap: 8, paddingTop: 40 }}>
        <T variant="section" accessibilityRole="header">{title}</T>
        <T variant="body" color={colors.inkSoft}>{message}</T>
      </View>
      <Button variant="secondary" onPress={onRetry}>{retryLabel}</Button>
    </Screen>
  );
}

/** Message d'erreur sous un formulaire. */
export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <T variant="captionStrong" color={colors.danger} accessibilityRole="alert">
      {message}
    </T>
  );
}
