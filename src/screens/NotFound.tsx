import { View } from 'react-native';
import { Button, EventPoster, Screen, T } from '@/components';
import { colors } from '@/theme';

/** Lien inconnu ou soirée supprimée. */
export function NotFound({ guest }: { guest?: boolean }) {
  return (
    <Screen>
      <EventPoster title="Oups" color="lilac" height={150} titleSize={44} isHeading pop />
      <View style={{ gap: 8 }}>
        <T variant="section">Cette soirée est introuvable</T>
        <T variant="body" color={colors.inkSoft}>
          {guest
            ? 'Le lien est peut-être incomplet, ou la soirée a été annulée. Demande un nouveau lien à la personne qui t’a invité·e.'
            : 'Elle a peut-être été supprimée.'}
        </T>
      </View>
      {guest ? null : (
        <Button variant="secondary" href="/">
          Retour à mes soirées
        </Button>
      )}
    </Screen>
  );
}
