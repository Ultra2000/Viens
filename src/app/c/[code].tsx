import { useLocalSearchParams } from 'expo-router';
import { usePartyByCode } from '@/data/store';
import { InvitationScreen } from '@/screens/InvitationScreen';
import { NotFound } from '@/screens/NotFound';
import { SondageScreen } from '@/screens/SondageScreen';

/**
 * Le lien partagé : viens.fr/c/<code>.
 * Ouvert sans compte. Tant que la date est en sondage, l'invité vote ;
 * ensuite, il répond à l'invitation.
 */
export default function LienInvitation() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const party = usePartyByCode(code);
  if (!party) return <NotFound guest />;
  if (!party.at && party.dateOptions?.length) return <SondageScreen party={party} />;
  return <InvitationScreen party={party} />;
}
