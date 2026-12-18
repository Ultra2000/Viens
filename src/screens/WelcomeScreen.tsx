import { useState } from 'react';
import { Linking, View } from 'react-native';
import { useRouter } from 'expo-router';
import { PRIVACY_URL } from '@/api/client';
import { Button, EventPoster, HandNote, IconButton, Screen, T, TextField } from '@/components';
import { signUpWithName } from '@/data/session';
import { colors } from '@/theme';
import { FormError } from './StateViews';

/**
 * « Organise ta soirée », avant d'avoir un compte : on demande juste un prénom,
 * puis on ouvre la création de la soirée.
 * Le compte est rattaché au téléphone ; l'e-mail viendra plus tard (profil).
 */
export function WelcomeScreen() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setBusy(true);
    setError(null);
    try {
      // La route /bienvenue ouvre alors la création (compte prêt).
      await signUpWithName(name.trim());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Une erreur est survenue.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      gap={20}
      footer={
        <Button onPress={start} disabled={!name.trim() || busy}>
          {busy ? 'Un instant…' : 'C’est parti'}
        </Button>
      }
    >
      <IconButton icon="chevronLeft" label="Retour" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      <EventPoster title="Kichill" color="pink" height={220} titleSize={64} note="qui chill ce soir ?" isHeading pop />
      <View style={{ gap: 8 }}>
        <T variant="screenTitle">Organise une soirée en deux minutes</T>
        <T variant="body" color={colors.inkSoft}>
          Une invitation à partager par lien. Tes potes répondent sans appli ni compte, et disent ce qu’ils ramènent.
        </T>
      </View>
      <TextField
        label="Ton prénom"
        value={name}
        onChangeText={setName}
        placeholder="Ex. Fréjus"
        autoComplete="given-name"
        textContentType="givenName"
        returnKeyType="go"
        onSubmitEditing={() => name.trim() && start()}
      />
      <FormError message={error} />
      <Button variant="ghost" onPress={() => router.push('/profil?mode=email')} style={{ alignSelf: 'flex-start', marginLeft: -8 }}>
        J’ai déjà un compte
      </Button>
      <HandNote rotate={-3} style={{ alignSelf: 'flex-end' }}>pas de mot de passe !</HandNote>
      <T variant="small" color={colors.inkMuted}>
        Ce qu’on garde, et pourquoi :{' '}
        <T variant="small" color={colors.violet} accessibilityRole="link" onPress={() => Linking.openURL(PRIVACY_URL)} style={{ textDecorationLine: 'underline' }}>
          confidentialité
        </T>
      </T>
    </Screen>
  );
}
