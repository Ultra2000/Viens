import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque/800ExtraBold';
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_500Medium } from '@expo-google-fonts/dm-sans/500Medium';
import { DMSans_600SemiBold } from '@expo-google-fonts/dm-sans/600SemiBold';
import { DMSans_700Bold } from '@expo-google-fonts/dm-sans/700Bold';
import { DMSans_800ExtraBold } from '@expo-google-fonts/dm-sans/800ExtraBold';
import { Caveat_700Bold } from '@expo-google-fonts/caveat/700Bold';

import { usePushNotifications } from '@/data/push';
import { restoreSession } from '@/data/session';
import { loadActivity, loadParties } from '@/data/store';
import { colors } from '@/theme';

SplashScreen.preventAutoHideAsync();

/** Une notification est arrivée app ouverte : la cloche et « Mes soirées » se mettent à jour. */
function refreshAfterNotification() {
  loadActivity();
  loadParties();
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    BricolageGrotesque_800ExtraBold,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
    DMSans_800ExtraBold,
    Caveat_700Bold,
  });

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);

  useEffect(() => {
    restoreSession();
  }, []);

  usePushNotifications(!!(loaded || error), refreshAfterNotification);

  if (!loaded && !error) return null;

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.ground },
        }}
      >
        <Stack.Screen name="(onglets)" options={{ title: 'Mes soirées' }} />
        <Stack.Screen
          name="nouveau"
          options={{
            title: 'Créer',
            presentation: 'transparentModal',
            animation: 'fade',
            contentStyle: { backgroundColor: 'transparent' },
          }}
        />
        <Stack.Screen name="creer" options={{ title: 'Nouvelle soirée', presentation: 'modal' }} />
        <Stack.Screen name="soiree/[id]/index" options={{ title: 'Ma soirée' }} />
        <Stack.Screen name="soiree/[id]/invites" options={{ title: 'Invités' }} />
        <Stack.Screen name="soiree/[id]/modifier" options={{ title: 'Modifier la soirée', presentation: 'modal' }} />
        <Stack.Screen name="soiree/[id]/cadeau" options={{ title: 'Cadeau commun' }} />
        <Stack.Screen name="soiree/[id]/apporter" options={{ title: 'Qui ramène quoi' }} />
        <Stack.Screen name="soiree/[id]/photos" options={{ title: 'Photos' }} />
        <Stack.Screen name="soiree/[id]/refaire" options={{ title: 'Nouvelle soirée' }} />
        <Stack.Screen
          name="soiree/[id]/partager"
          options={{
            title: 'Partager l’invitation',
            presentation: 'transparentModal',
            animation: 'fade',
            contentStyle: { backgroundColor: 'transparent' },
          }}
        />
        <Stack.Screen name="soiree/[id]/message" options={{ title: 'Message à tous', presentation: 'modal' }} />
        <Stack.Screen name="c/[code]/index" options={{ title: 'Invitation' }} />
        <Stack.Screen name="c/[code]/photos" options={{ title: 'Ajouter mes photos' }} />
        <Stack.Screen name="c/[code]/galerie" options={{ title: 'Photos' }} />
        <Stack.Screen name="c/[code]/album" options={{ title: 'Album souvenir' }} />
        <Stack.Screen name="c/[code]/discussion" options={{ title: 'Discussion' }} />
        <Stack.Screen name="tirage/creer" options={{ title: 'Tirage de cadeaux', presentation: 'modal' }} />
        <Stack.Screen name="liste/creer" options={{ title: 'Liste d’envies', presentation: 'modal' }} />
        <Stack.Screen name="liste/[id]" options={{ title: 'Ma liste d’envies' }} />
        <Stack.Screen name="l/[code]" options={{ title: 'Liste d’envies' }} />
        <Stack.Screen name="cagnotte/creer" options={{ title: 'Cadeau commun', presentation: 'modal' }} />
        <Stack.Screen name="cagnotte/[id]" options={{ title: 'Cadeau commun' }} />
        <Stack.Screen name="k/[code]" options={{ title: 'Cadeau commun' }} />
        <Stack.Screen name="tirage/[id]" options={{ title: 'Suivi du tirage' }} />
        <Stack.Screen name="t/[code]" options={{ title: 'Ton tirage' }} />
        <Stack.Screen name="activite" options={{ title: 'Activité' }} />
        <Stack.Screen name="profil" options={{ title: 'Mon profil', presentation: 'modal' }} />
        <Stack.Screen name="connexion" options={{ title: 'Connexion' }} />
        <Stack.Screen name="code" options={{ title: 'Code de soirée' }} />
        <Stack.Screen name="bienvenue" options={{ title: 'Bienvenue' }} />
      </Stack>
    </SafeAreaProvider>
  );
}
