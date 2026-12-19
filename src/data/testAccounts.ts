/**
 * Comptes pour essayer l'app à la main, créés par l'API en local :
 * php artisan db:seed --class=TestAccountsSeeder
 * Développement seulement : ces jetons n'existent sur aucun serveur en ligne.
 */
export type TestAccount = { name: string; role: string; token: string };

export const TEST_ACCOUNTS: TestAccount[] =
  __DEV__ && process.env.EXPO_PUBLIC_DEMO_TOKEN
    ? [
        { name: 'Camille', role: 'organise une crémaillère', token: 'kichill-test-camille' },
        { name: 'Tom', role: 'invité, soirée passée', token: 'kichill-test-tom' },
        { name: 'Lina', role: 'organise un sondage', token: 'kichill-test-lina' },
        { name: 'Sacha', role: 'compte vide', token: 'kichill-test-sacha' },
      ]
    : [];

/** Son jeton est fixe : se déconnecter ne doit pas l'effacer du serveur, sinon on ne pourrait plus y revenir. */
export function isTestToken(token: string | null) {
  return TEST_ACCOUNTS.some((a) => a.token === token);
}
