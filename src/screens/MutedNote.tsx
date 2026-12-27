import { Pressable } from 'react-native';
import { T, useActionSheet } from '@/components';
import { showAuthor } from '@/data/moderation';
import { notify } from '@/data/notify';
import { colors } from '@/theme';

/** « Tu as masqué Tom · Réafficher », dans la discussion et la galerie. */
export function MutedNote({ code, muted, onChanged }: { code: string; muted: { id: string; name: string }[]; onChanged: () => void }) {
  const sheet = useActionSheet();
  if (!muted.length) return null;

  async function show(id: string) {
    try {
      await showAuthor(code, id);
      onChanged();
    } catch (e) {
      notify('Impossible de réafficher', e instanceof Error ? e.message : undefined);
    }
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        hitSlop={8}
        onPress={() =>
          muted.length === 1
            ? show(muted[0].id)
            : sheet.open({ title: 'Réafficher qui ?', actions: muted.map((m) => ({ label: m.name, run: () => show(m.id) })) })
        }
      >
        <T variant="small" color={colors.inkMuted}>
          {muted.length === 1 ? `Tu as masqué ${muted[0].name} · ` : `Tu as masqué ${muted.length} personnes · `}
          <T variant="smallBold" color={colors.violet}>Réafficher</T>
        </T>
      </Pressable>
      {sheet.node}
    </>
  );
}
