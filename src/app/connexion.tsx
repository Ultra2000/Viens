import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Screen, T } from '@/components';
import { useSession, verifyMagicLink } from '@/data/session';
import { resetStore } from '@/data/store';
import { LoadingScreen } from '@/screens/StateViews';
import { colors } from '@/theme';

/** Arrivée depuis le lien magique reçu par e-mail : /connexion?token=… */
export default function Connexion() {
  const router = useRouter();
  const { token } = useLocalSearchParams<{ token?: string }>();
  const session = useSession();
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    verifyMagicLink(token)
      .then(() => {
        if (cancelled) return;
        resetStore();
        router.replace('/');
      })
      .catch((e) => {
        if (!cancelled) setFailure(e instanceof Error ? e.message : 'Lien invalide.');
      });
    return () => {
      cancelled = true;
    };
  }, [token, router]);

  // Page du site écrite d'avance : l'adresse n'est lue qu'une fois l'app démarrée. Pas de « Lien expiré » avant.
  const error = session.status === 'loading' ? null : (failure ?? (token ? null : 'Ce lien de connexion est incomplet.'));
  if (!error) return <LoadingScreen />;

  return (
    <Screen
      gap={12}
      footer={
        <Button onPress={() => router.replace('/profil?mode=email')}>Recevoir un nouveau lien</Button>
      }
    >
      <View style={{ gap: 8, paddingTop: 24 }}>
        <T variant="screenTitle" accessibilityRole="header">Lien expiré</T>
        <T variant="body" color={colors.inkSoft}>
          {error} Un lien de connexion ne sert qu’une fois et reste valable 30 minutes.
        </T>
      </View>
    </Screen>
  );
}
