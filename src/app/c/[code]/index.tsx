import { useLocalSearchParams } from 'expo-router';
import { useInvitation } from '@/data/store';
import { InvitationScreen } from '@/screens/InvitationScreen';
import { NotFound } from '@/screens/NotFound';
import { SondageScreen } from '@/screens/SondageScreen';
import { ErrorScreen, LoadingScreen } from '@/screens/StateViews';

/**
 * Le lien partagé : viens.fr/c/<code>.
 * Ouvert sans compte. Tant que la date est en sondage, l'invité vote ;
 * ensuite, il répond à l'invitation.
 */
export default function LienInvitation() {
  // k : clé du lien des complices, qui montre le cadeau commun en mode surprise.
  const { code, k } = useLocalSearchParams<{ code: string; k?: string }>();
  const { data, loading, error, reload } = useInvitation(code, k);

  if (!data && loading) return <LoadingScreen />;
  if (!data && error === 'not_found') return <NotFound guest />;
  if (!data) return <ErrorScreen message={error ?? 'Invitation introuvable.'} onRetry={reload} />;
  if (!data.at && data.dateOptions?.length) return <SondageScreen code={code} invitation={data} />;
  return <InvitationScreen code={code} invitation={data} />;
}
