import { useLocalSearchParams } from 'expo-router';
import { useParty } from '@/data/store';
import { NotFound } from '@/screens/NotFound';
import { PhotoGalleryScreen } from '@/screens/PhotoGalleryScreen';
import { ErrorScreen, LoadingScreen } from '@/screens/StateViews';

/** 13 · Galerie photo de l'organisateur : il choisit les photos de l'album souvenir. */
export default function GalerieHote() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: party, loading, error, reload } = useParty(id);

  if (!party && loading) return <LoadingScreen />;
  if (!party && error === 'Introuvable.') return <NotFound />;
  if (!party) return <ErrorScreen message={error ?? 'Soirée introuvable.'} onRetry={reload} />;
  return <PhotoGalleryScreen code={party.code} partyId={party.id} />;
}
