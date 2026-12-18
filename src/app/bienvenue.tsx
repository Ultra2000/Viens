import { Redirect } from 'expo-router';
import { useSession } from '@/data/session';
import { LoadingScreen } from '@/screens/StateViews';
import { WelcomeScreen } from '@/screens/WelcomeScreen';

/** « Organise ta soirée » sans compte : le prénom, puis la création. */
export default function Bienvenue() {
  const session = useSession();
  if (session.status === 'loading') return <LoadingScreen />;
  if (session.status === 'signedIn') return <Redirect href="/creer" />;
  return <WelcomeScreen />;
}
