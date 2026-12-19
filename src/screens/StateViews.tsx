import type { ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Redirect, type Href } from 'expo-router';
import { SIGNED_OUT } from '@/api/client';
import { Button, Screen, T, WithMenu } from '@/components';
import { useSession } from '@/data/session';
import { colors } from '@/theme';

/** Écran pendant le premier chargement. */
export function LoadingScreen() {
  return (
    <WithMenu>
      <View style={{ flex: 1, backgroundColor: colors.ground, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.ink} size="large" accessibilityLabel="Chargement" />
      </View>
    </WithMenu>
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
  if (message === SIGNED_OUT) {
    return (
      <Screen>
        <View style={{ gap: 8, paddingTop: 40 }}>
          <T variant="section" accessibilityRole="header">Tu n’es pas connecté</T>
          <T variant="body" color={colors.inkSoft}>{message}</T>
        </View>
        <Button href="/profil?mode=email">Se connecter</Button>
        <Button variant="secondary" href="/">Retour à l’accueil</Button>
      </Screen>
    );
  }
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

/** Les écrans de création demandent un compte : sans lui, on passe d'abord par le prénom. */
export function AccountGate({ children, welcome = '/bienvenue' }: { children: ReactNode; welcome?: Href }) {
  const session = useSession();
  if (session.status === 'loading') return <LoadingScreen />;
  if (session.status === 'signedOut') return <Redirect href={welcome} />;
  return children;
}

/** Message d'erreur d'un formulaire : dans le pied de l'écran, pour rester visible. */
export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <T variant="captionStrong" color={colors.danger} accessibilityRole="alert">
      {message}
    </T>
  );
}
