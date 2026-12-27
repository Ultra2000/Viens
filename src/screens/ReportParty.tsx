import { Pressable } from 'react-native';
import { T, useActionSheet } from '@/components';
import { reportContent, reportSheet } from '@/data/moderation';
import { notify } from '@/data/notify';
import { colors } from '@/theme';

/** « Signaler cette soirée », tout en bas de l'invitation : son titre, son texte ou sa photo. */
export function ReportParty({ code }: { code: string }) {
  const sheet = useActionSheet();

  async function report(reason: string) {
    try {
      await reportContent(code, 'party', '', reason);
      notify('Merci, c’est signalé', 'On regarde cette soirée.');
    } catch (e) {
      notify('Signalement non envoyé', e instanceof Error ? e.message : undefined);
    }
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        onPress={() => sheet.open(reportSheet('party', report))}
        hitSlop={8}
        style={{ alignSelf: 'center', minHeight: 32, justifyContent: 'center' }}
      >
        <T variant="small" color={colors.inkMuted} style={{ textDecorationLine: 'underline' }}>Signaler cette soirée</T>
      </Pressable>
      {sheet.node}
    </>
  );
}
