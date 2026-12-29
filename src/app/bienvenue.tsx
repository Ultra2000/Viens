import { Redirect, useLocalSearchParams } from 'expo-router';
import { useSession } from '@/data/session';
import { LoadingScreen } from '@/screens/StateViews';
import { WelcomeScreen } from '@/screens/WelcomeScreen';

/** Sans compte : le prénom, puis la création d'une soirée (préremplie avec ?kind et ?color), ou d'une liste d'envies (?suite=liste). */
export default function Bienvenue() {
  const session = useSession();
  const { suite, kind, color } = useLocalSearchParams<{ suite?: string; kind?: string; color?: string }>();
  const wishlist = suite === 'liste';
  if (session.status === 'loading') return <LoadingScreen />;
  if (session.status === 'signedIn') return <Redirect href={wishlist ? '/liste/creer' : { pathname: '/creer', params: { kind, color } }} />;
  return <WelcomeScreen wishlist={wishlist} />;
}
