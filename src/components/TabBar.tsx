import { useContext, useEffect } from 'react';
import { BottomTabBarHeightCallbackContext, type BottomTabBarProps } from 'expo-router/js-tabs';
import { MenuBar, useMenuVisible, type MenuTab } from './Menu';

/** Le menu des quatre onglets. Caché tant qu'on n'est pas connecté (écran de bienvenue). */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const reportHeight = useContext(BottomTabBarHeightCallbackContext);
  const visible = useMenuVisible();

  // Caché, il ne prend aucune place : les écrans gardent alors leur propre marge du bas.
  useEffect(() => {
    if (!visible) reportHeight?.(0);
  }, [visible, reportHeight]);

  if (!visible) return null;

  const focused = state.routes[state.index];

  function press(tab: MenuTab) {
    const key = state.routes.find((r) => r.name === tab)?.key;
    if (!key) return;
    const event = emitter.emit({ type: 'tabPress', target: key, canPreventDefault: true });
    if (key !== focused?.key && !event.defaultPrevented) navigateToTab(key);
  }

  return (
    <MenuBar
      active={(focused?.name as MenuTab) ?? null}
      onPress={press}
      onLayout={(e) => reportHeight?.(e.nativeEvent.layout.height)}
    />
  );
}
