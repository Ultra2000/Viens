import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { T, TextField } from '@/components';
import { useSession } from '@/data/session';
import { colors } from '@/theme';
import { TermsNote } from './TermsNote';

/**
 * Le prénom avec lequel je réponds sur un lien : celui déjà donné, sinon celui de mon compte.
 * Il n'est demandé que si on ne le connaît pas.
 */
export function useMyName(given?: string) {
  const account = useSession().user?.name;
  const known = given || account || '';
  const [typed, setTyped] = useState<string | null>(null);
  return { name: typed ?? known, asking: typed !== null || !known, isNew: !known, setName: setTyped };
}

export function MyNameField({ me }: { me: ReturnType<typeof useMyName> }) {
  if (me.asking) {
    return (
      <View style={{ gap: 6 }}>
        <TextField
          label="Ton prénom"
          value={me.name}
          onChangeText={me.setName}
          placeholder="Ex. Sarah"
          autoCapitalize="words"
          autoComplete="given-name"
          textContentType="givenName"
          returnKeyType="done"
          maxLength={40}
        />
        {me.isNew ? <TermsNote doing="répondant" /> : null}
      </View>
    );
  }
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <T variant="body" style={{ flexShrink: 1 }}>
        Ton prénom : <T variant="bodyStrong">{me.name}</T>
      </T>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Changer de prénom"
        onPress={() => me.setName(me.name)}
        hitSlop={12}
      >
        <T variant="captionStrong" color={colors.violet}>Changer</T>
      </Pressable>
    </View>
  );
}
