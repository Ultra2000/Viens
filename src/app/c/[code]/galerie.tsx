import { useLocalSearchParams } from 'expo-router';
import { PhotoGalleryScreen } from '@/screens/PhotoGalleryScreen';

/** Les photos de la soirée, vues avec le lien (invité, sans compte). */
export default function GalerieInvite() {
  const { code } = useLocalSearchParams<{ code: string }>();
  return <PhotoGalleryScreen code={code} />;
}
