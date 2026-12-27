import { useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ApiError, PRIVACY_URL, TERMS_URL } from '@/api/client';
import { Avatar, Button, Card, IconButton, Screen, T, TextField } from '@/components';
import { useMyCurrency } from '@/data/money';
import { confirmAction } from '@/data/notify';
import { unregisterPush } from '@/data/push';
import { deleteAccount, sendMagicLink, signOut, updateCurrency, updateName, useSession, verifyEmailCode } from '@/data/session';
import { resetStore } from '@/data/store';
import type { Currency, User } from '@/data/types';
import { CurrencyField } from '@/screens/CurrencyField';
import { FormError, LoadingScreen } from '@/screens/StateViews';
import { TermsNote } from '@/screens/TermsNote';
import { colors } from '@/theme';

/** Chiffres du code reçu par e-mail (api : MagicLink::CODE_LENGTH). */
const EMAIL_CODE_LENGTH = 8;

/**
 * Profil de l'organisateur : prénom, e-mail de secours, déconnexion.
 * Avec ?mode=email (ou sans session), sert aussi à se reconnecter, avec un code reçu par e-mail.
 * Dans l'onglet « Moi » (inTab), pas de bouton retour.
 */
export function ProfileScreen({ inTab }: { inTab?: boolean }) {
  const session = useSession();
  // Le formulaire s'initialise avec le profil : on attend que la session soit relue.
  if (session.status === 'loading') return <LoadingScreen />;
  return <ProfilForm user={session.status === 'signedIn' ? session.user : null} inTab={inTab} />;
}

function ProfilForm({ user, inTab }: { user: User | null; inTab?: boolean }) {
  const router = useRouter();
  const { mode } = useLocalSearchParams<{ mode?: string }>();

  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [savingName, setSavingName] = useState(false);
  const [sending, setSending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currency = useMyCurrency();

  async function saveCurrency(next: Currency) {
    setError(null);
    try {
      await updateCurrency(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Une erreur est survenue.');
    }
  }

  const loginOnly = !user || mode === 'email';
  const nameChanged = !!user && name.trim() !== user.name && name.trim().length > 0;
  const validEmail = /^\S+@\S+\.\S+$/.test(email.trim());

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  async function saveName() {
    setSavingName(true);
    setError(null);
    try {
      await updateName(name.trim());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Une erreur est survenue.');
    } finally {
      setSavingName(false);
    }
  }

  async function sendLink() {
    setSending(true);
    setError(null);
    try {
      await sendMagicLink(email.trim());
      setSentTo(email.trim());
      setCode('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Une erreur est survenue.');
    } finally {
      setSending(false);
    }
  }

  async function checkCode() {
    if (!sentTo) return;
    setChecking(true);
    setError(null);
    try {
      const me = await verifyEmailCode(sentTo, code);
      resetStore();
      if (loginOnly) {
        router.replace('/');
        return;
      }
      // Ce compte a pu rejoindre celui de l'e-mail, qui a son propre prénom.
      setName(me.name);
      setSentTo(null);
    } catch (e) {
      setError(e instanceof ApiError ? (e.field('code') ?? e.message) : 'Une erreur est survenue.');
    }
    setChecking(false);
  }

  async function logout() {
    // Avant de perdre la session : ce téléphone ne doit plus recevoir les notifications du compte.
    await unregisterPush();
    await signOut();
    resetStore();
    router.replace('/');
  }

  const [deleting, setDeleting] = useState(false);

  async function removeAccount() {
    const ok = await confirmAction(
      'Supprimer ton compte ?',
      'Tes soirées (avec leurs photos), tirages, listes d’envies et cadeaux communs seront effacés, pour tout le monde. Les invités de tes soirées à venir seront prévenus. Tes réponses aux soirées des autres restent dans leur liste d’invités. C’est définitif.',
      'Supprimer',
    );
    if (!ok) return;
    setDeleting(true);
    setError(null);
    try {
      await unregisterPush();
      await deleteAccount();
      resetStore();
      router.replace('/');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Une erreur est survenue.');
      setDeleting(false);
    }
  }

  const emailBlock = sentTo ? (
    <Card style={styles.sent}>
      <T variant="section">Regarde tes e-mails</T>
      <T variant="body" color={colors.inkSoft}>
        On a envoyé un code à {sentTo}. Tape-le ici, il est valable 30 minutes.
        {Platform.OS === 'web' && !user ? ' Tu peux aussi ouvrir le lien de l’e-mail.' : ''}
      </T>
      <View style={{ gap: 10, marginTop: 8 }}>
        <TextField
          label={`Code à ${EMAIL_CODE_LENGTH} chiffres`}
          value={code.replace(/^(\d{4})(\d)/, '$1 $2')}
          onChangeText={(v) => {
            setCode(v.replace(/\D/g, '').slice(0, EMAIL_CODE_LENGTH));
            setError(null);
          }}
          placeholder="1234 5678"
          keyboardType="number-pad"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          returnKeyType="done"
          onSubmitEditing={() => code.length === EMAIL_CODE_LENGTH && !checking && checkCode()}
        />
        <Button onPress={checkCode} disabled={code.length !== EMAIL_CODE_LENGTH || checking}>
          {checking ? 'Un instant…' : 'Valider le code'}
        </Button>
      </View>
      <Button
        variant="ghost"
        onPress={() => {
          setSentTo(null);
          setError(null);
        }}
        style={styles.ghost}
      >
        Changer d’adresse ou renvoyer un code
      </Button>
    </Card>
  ) : (
    <View style={{ gap: 10 }}>
      <TextField
        label="Ton e-mail"
        value={email}
        onChangeText={setEmail}
        placeholder="toi@exemple.fr"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="send"
        onSubmitEditing={() => validEmail && sendLink()}
      />
      <Button variant="secondary" icon="send" onPress={sendLink} disabled={!validEmail || sending}>
        {sending ? 'Envoi…' : 'Recevoir un code de connexion'}
      </Button>
    </View>
  );

  if (loginOnly) {
    return (
      <Screen gap={16}>
        <View style={styles.header}>
          {inTab ? null : <IconButton icon="chevronLeft" label="Retour" onPress={close} />}
          <T variant={inTab ? 'screenTitle' : 'cardTitle'} accessibilityRole="header">Se connecter</T>
        </View>
        <T variant="body" color={colors.inkSoft}>
          Pas de mot de passe : on t’envoie un code par e-mail pour retrouver tes soirées.
        </T>
        {emailBlock}
        <FormError message={error} />
        <TermsNote />
      </Screen>
    );
  }

  return (
    <Screen gap={18} footer={<Button variant="secondary" onPress={logout}>Me déconnecter</Button>}>
      <View style={styles.header}>
        {inTab ? null : <IconButton icon="chevronLeft" label="Retour" onPress={close} />}
        <T variant={inTab ? 'screenTitle' : 'cardTitle'} accessibilityRole="header">Mon profil</T>
      </View>

      <View style={styles.identity}>
        <Avatar person={{ name: user.name, initials: user.initials, color: 'lime' }} size={64} />
        <View style={{ flex: 1 }}>
          <T variant="section">{user.name}</T>
          <T variant="caption" color={colors.inkMuted}>
            {user.hasEmail ? user.email : 'Compte lié à ce téléphone'}
          </T>
        </View>
      </View>

      <View style={{ gap: 10 }}>
        <TextField label="Ton prénom" value={name} onChangeText={setName} maxLength={40} autoComplete="given-name" />
        {nameChanged ? (
          <Button variant="secondary" onPress={saveName} disabled={savingName}>
            {savingName ? 'Enregistrement…' : 'Enregistrer'}
          </Button>
        ) : null}
      </View>

      <View style={{ gap: 4 }}>
        <T variant="label">Ma devise</T>
        <CurrencyField value={currency} onChange={saveCurrency} label="Prix et cagnottes" />
        <T variant="small" color={colors.inkMuted}>
          Pour tes prochaines listes, cagnottes et tirages. Ceux qui existent gardent la leur.
        </T>
      </View>

      {user.hasEmail ? null : (
        <View style={{ gap: 8 }}>
          <T variant="section" accessibilityRole="header">Ne perds pas tes soirées</T>
          <T variant="body" color={colors.inkSoft}>
            Ajoute ton e-mail pour retrouver ton compte si tu changes de téléphone.
          </T>
          {emailBlock}
        </View>
      )}

      <FormError message={error} />

      <Button variant="ghost" onPress={() => Linking.openURL(PRIVACY_URL)} style={{ ...styles.ghost, marginTop: 8 }}>
        Confidentialité et données
      </Button>
      <Button variant="ghost" onPress={() => Linking.openURL(TERMS_URL)} style={{ ...styles.ghost, marginTop: -8 }}>
        Conditions d’utilisation
      </Button>

      <View style={styles.danger}>
        <T variant="section" accessibilityRole="header">Supprimer mon compte</T>
        <T variant="caption" color={colors.inkMuted}>
          Efface ton compte et tout ce que tu as créé. On ne peut pas revenir en arrière.
        </T>
        <Pressable
          accessibilityRole="button"
          onPress={removeAccount}
          disabled={deleting}
          hitSlop={6}
          style={({ pressed }) => [styles.dangerButton, (pressed || deleting) && { opacity: 0.6 }]}
        >
          <T variant="label" color={colors.danger}>
            {deleting ? 'Suppression…' : 'Supprimer mon compte'}
          </T>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  sent: { paddingVertical: 14, gap: 4 },
  ghost: { alignSelf: 'flex-start', marginLeft: -8 },
  danger: { gap: 6, marginTop: 24, paddingTop: 18, borderTopWidth: 1.5, borderColor: colors.line },
  dangerButton: {
    alignSelf: 'flex-start',
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    marginTop: 4,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.danger,
  },
});
