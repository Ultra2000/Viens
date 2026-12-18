import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, EventPoster, HandNote, Screen, T, TextField } from '@/components';
import { signInWithDemoToken, signUpWithName } from '@/data/session';
import { colors } from '@/theme';
import { FormError } from './StateViews';

/**
 * Premier lancement : on demande juste un prénom.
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
      await signUpWithName(name.trim());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Une erreur est survenue.');
    } finally {
      setBusy(false);
    }
  }

  async function demo() {
    setError(null);
    try {
      await signInWithDemoToken();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Une erreur est survenue.');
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
      <Button variant="ghost" href="/code" style={{ alignSelf: 'flex-start', marginLeft: -8, marginTop: -16 }}>
        J’ai un code de soirée
      </Button>
      <HandNote rotate={-3} style={{ alignSelf: 'flex-end' }}>pas de mot de passe !</HandNote>
      {__DEV__ && process.env.EXPO_PUBLIC_DEMO_TOKEN ? (
        <Button variant="ghost" onPress={demo} style={{ alignSelf: 'flex-start', marginLeft: -8 }}>
          Dev · Compte démo (Fréjus)
        </Button>
      ) : null}
    </Screen>
  );
}
