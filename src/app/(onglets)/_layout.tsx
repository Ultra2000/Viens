import { Tabs } from 'expo-router/js-tabs';
import { TabBar } from '@/components/TabBar';
import { colors } from '@/theme';

/** Navigation de l'appli hôte : Soirées · Cadeaux · (+) · Souvenirs · Moi. */
export default function OngletsLayout() {
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.ground } }}
    >
      <Tabs.Screen name="index" options={{ title: 'Mes soirées' }} />
      <Tabs.Screen name="cadeaux" options={{ title: 'Cadeaux' }} />
      <Tabs.Screen name="souvenirs" options={{ title: 'Souvenirs' }} />
      <Tabs.Screen name="moi" options={{ title: 'Moi' }} />
    </Tabs>
  );
}
