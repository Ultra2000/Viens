import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { IconButton, Screen, T } from '@/components';
import { useSession } from '@/data/session';
import { CodeSearch, OrDivider, OrganiseCard } from '@/screens/CodeSearch';

/** Rejoindre une soirée avec le code donné par l'hôte (à l'oral, par SMS…), depuis Mes soirées. */
export default function CodeDeSoiree() {
  const router = useRouter();
  const session = useSession();

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  return (
    <Screen gap={14}>
      <View style={styles.header}>
        <IconButton icon="chevronLeft" label="Retour" onPress={close} />
        <T variant="screenTitle" style={styles.brand}>
          Kichill
        </T>
      </View>

      <T variant="screenTitle" accessibilityRole="header" style={{ marginTop: 8 }}>
        {'Tu as un code\nde soirée ?'}
      </T>

      <CodeSearch />
      <OrDivider />
      <OrganiseCard onPress={() => router.push(session.status === 'signedIn' ? '/creer' : '/bienvenue')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 8 },
  brand: { fontSize: 28, lineHeight: 32 },
});
