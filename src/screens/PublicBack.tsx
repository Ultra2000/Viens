import { useCanGoBack, useRouter } from 'expo-router';
import { IconButton } from '@/components';

/**
 * Retour sur les pages ouvertes par un lien (invitation, liste d'envies, tirage, cagnotte) :
 * visible si on vient d'un autre écran, ou si la page est à moi (aperçu). Rien pour un invité arrivé par le lien.
 */
export function PublicBack({ mine }: { mine?: boolean }) {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  if (!canGoBack && !mine) return null;
  return (
    <IconButton icon="chevronLeft" label="Retour" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
  );
}
