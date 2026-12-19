import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, T } from '@/components';
import { de, formatAgo } from '@/data/format';
import type { PartyMessage, Person } from '@/data/types';
import { colors, fonts, radius, stroke } from '@/theme';

/**
 * « Le mot de l'orga » : les messages envoyés à tous, en haut de l'invitation.
 * Le plus récent est mis en avant ; les précédents se déplient.
 */
export function HostMessages({ host, messages, accent }: { host: Person; messages: PartyMessage[]; accent: string }) {
  const [open, setOpen] = useState(false);
  if (!messages.length) return null;
  const [latest, ...older] = messages;

  return (
    <View style={[styles.card, { boxShadow: `3px 3px 0px ${accent}` }]} accessibilityRole="summary">
      <View style={styles.head}>
        <Icon name="bell" size={18} />
        <T variant="smallBold" style={{ flex: 1 }}>
          {`Le mot ${de(host.name)}`}
        </T>
        <T variant="small" color={colors.inkMuted}>
          {formatAgo(latest.at)}
        </T>
      </View>
      <T variant="body" style={styles.body}>
        {latest.body}
      </T>

      {older.length ? (
        <>
          {open
            ? older.map((m) => (
                <View key={m.id} style={styles.older}>
                  <T variant="body" color={colors.inkSoft}>
                    {m.body}
                  </T>
                  <T variant="small" color={colors.inkMuted}>
                    {formatAgo(m.at)}
                  </T>
                </View>
              ))
            : null}
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: open }}
            onPress={() => setOpen((o) => !o)}
            hitSlop={8}
            style={{ alignSelf: 'flex-start' }}
          >
            <T variant="captionStrong" color={colors.violet}>
              {open ? 'Masquer les anciens messages' : `Voir les ${older.length} message${older.length > 1 ? 's' : ''} précédent${older.length > 1 ? 's' : ''}`}
            </T>
          </Pressable>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 8,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  body: { fontFamily: fonts.sansSemiBold, lineHeight: 21 },
  older: { gap: 2, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.line },
});
