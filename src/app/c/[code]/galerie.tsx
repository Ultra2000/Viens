import { useLocalSearchParams } from 'expo-router';
import { AppOnly } from '@/screens/AppInvite';
import { PhotoGalleryScreen } from '@/screens/PhotoGalleryScreen';

/** Les photos de la soirée, vues avec le lien (invité, sans compte). */
export default function GalerieInvite() {
  const { code } = useLocalSearchParams<{ code: string }>();
  return (
    <AppOnly code={code} title="Les photos sont dans l’app">
      <PhotoGalleryScreen code={code} />
    </AppOnly>
  );
}
