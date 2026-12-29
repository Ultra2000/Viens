import { useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ApiError } from '@/api/client';
import { Avatar, Button, Icon, IconButton, Screen, T, useActionSheet, type SheetAction } from '@/components';
import { de } from '@/data/format';
import { useChat } from '@/data/chat';
import { chatRows, eventsSummary } from '@/data/chatRows';
import { blockAction, blockGuest, hideAction, hideAuthor, reportAction, reportContent } from '@/data/moderation';
import { notify } from '@/data/notify';
import { withTerms } from '@/data/terms';
import type { Chat, ChatMessage } from '@/data/types';
import { AppOnly } from '@/screens/AppInvite';
import { MutedNote } from '@/screens/MutedNote';
import { ErrorScreen, LoadingScreen } from '@/screens/StateViews';
import { colors, fonts, posterColors, radius, shadow, stroke } from '@/theme';

const MAX_OPTIONS = 6;

/** 20 · Discussion de la soirée (organisateur et invités qui ont répondu). */
export default function Discussion() {
  const { code } = useLocalSearchParams<{ code: string }>();
  return (
    <AppOnly code={code} title="La discussion est dans l’app">
      <DiscussionPage />
    </AppOnly>
  );
}

function DiscussionPage() {
  const { code, sondage } = useLocalSearchParams<{ code: string; sondage?: string }>();
  const router = useRouter();
  const chat = useChat(code);

  if (!chat.data && chat.loading) return <LoadingScreen />;
  if (!chat.data) {
    const notMember = chat.error?.startsWith('Réponds');
    return (
      <ErrorScreen
        message={chat.error ?? 'Discussion introuvable.'}
        onRetry={notMember ? () => router.replace(`/c/${code}`) : chat.refresh}
        title={notMember ? 'La discussion est réservée aux invités' : undefined}
        retryLabel={notMember ? 'Répondre à l’invitation' : undefined}
      />
    );
  }

  return <ChatView code={code} chat={chat.data} actions={chat} startWithPoll={sondage === '1'} />;
}

function ChatView({
  code,
  chat,
  actions,
  startWithPoll,
}: {
  code: string;
  chat: Chat;
  actions: ReturnType<typeof useChat>;
  startWithPoll: boolean;
}) {
  const router = useRouter();
  const [text, setText] = useState('');
  const [menu, setMenu] = useState(false);
  const [pollOpen, setPollOpen] = useState(startWithPoll);
  const [sending, setSending] = useState(false);
  /** Incrémenté après chacun de mes envois : la discussion descend tout en bas. */
  const [sent, setSent] = useState(0);
  const accent = posterColors[chat.color];
  const sheet = useActionSheet();

  function back() {
    if (router.canGoBack()) router.back();
    else router.replace(chat.partyId ? `/soiree/${chat.partyId}` : `/c/${code}`);
  }

  async function run(action: () => Promise<unknown>, failure: string) {
    try {
      await action();
    } catch (e) {
      notify(failure, e instanceof ApiError ? (Object.values(e.fields)[0]?.[0] ?? e.message) : undefined);
    }
  }

  function send() {
    if (text.trim() && !sending) withTerms(sheet.open, sendNow);
  }

  async function sendNow() {
    setSending(true);
    await run(async () => {
      await actions.send(text);
      setText('');
      setSent((n) => n + 1);
    }, 'Message non envoyé');
    setSending(false);
  }

  /** Ce que je peux faire de ce message : appui long, ou appui sur l'avatar. */
  function openActions(message: ChatMessage) {
    const { name } = message.author;
    const list: SheetAction[] = [];
    if (chat.me.isHost && message.kind !== 'event') {
      const pinned = chat.pinned?.id === message.id;
      list.push({ label: pinned ? 'Détacher' : 'Épingler en haut', run: () => run(() => actions.pin(message.id), 'Impossible d’épingler') });
    }
    if (chat.me.isHost || message.mine) {
      list.push({ label: 'Retirer le message', destructive: true, run: () => run(() => actions.remove(message.id), 'Impossible de retirer le message') });
    }
    if (!message.mine && message.kind !== 'event') {
      list.push(
        reportAction('message', (reason) =>
          run(async () => {
            await reportContent(code, 'message', message.id, reason);
            actions.reload();
            notify('Merci, c’est signalé', chat.me.isHost ? undefined : 'Ce message ne s’affiche plus pour toi.');
          }, 'Signalement non envoyé'),
        ),
      );
    }
    if (message.canHide && message.kind !== 'event') {
      list.push(
        hideAction(name, () =>
          run(async () => {
            await hideAuthor(code, 'message', message.id);
            actions.reload();
          }, 'Impossible de masquer cette personne'),
        ),
      );
    }
    if (chat.partyId && message.guestId) {
      const { partyId } = chat;
      const { guestId } = message;
      list.push(
        blockAction(name, () =>
          run(async () => {
            await blockGuest(partyId, guestId);
            actions.reload();
          }, 'Impossible de bloquer cette personne'),
        ),
      );
    }
    sheet.open({ title: message.mine ? 'Ton message' : `Message ${de(name)}`, actions: list });
  }

  return (
    <Screen
      gap={10}
      stickToBottom
      endKey={sent}
      header={
        <View style={styles.header}>
          <IconButton icon="chevronLeft" label="Retour" onPress={back} />
          <View style={[styles.tile, { backgroundColor: accent }]} />
          <View style={{ flex: 1 }}>
            <T variant="cardTitle" accessibilityRole="header" numberOfLines={1} style={{ fontSize: 20, lineHeight: 24 }}>
              {chat.title}
            </T>
            <T variant="small" color={colors.inkMuted}>{`Discussion · ${chat.people} personne${chat.people > 1 ? 's' : ''}`}</T>
            <MutedNote code={code} muted={chat.muted} onChanged={actions.reload} />
          </View>
        </View>
      }
      footer={
        <View style={{ gap: 8 }}>
          {pollOpen ? (
            <PollComposer
              onCancel={() => setPollOpen(false)}
              onSend={async (question, options) => {
                await actions.sendPoll(question, options);
                setPollOpen(false);
                setSent((n) => n + 1);
              }}
            />
          ) : null}
          {menu ? (
            <View style={styles.menu}>
              <MenuButton
                icon="poll"
                label="Sondage"
                onPress={() => {
                  setMenu(false);
                  setPollOpen(true);
                }}
              />
              <MenuButton
                icon="image"
                label="Photo"
                onPress={() => {
                  setMenu(false);
                  router.push(`/c/${code}/photos`);
                }}
              />
            </View>
          ) : null}
          <View style={styles.composer}>
            <Pressable
              onPress={() => setMenu((m) => !m)}
              accessibilityRole="button"
              accessibilityLabel="Ajouter un sondage ou une photo"
              accessibilityState={{ expanded: menu }}
              style={[styles.square, menu && { backgroundColor: colors.lime }]}
            >
              <Icon name={menu ? 'close' : 'plus'} strokeWidth={2.2} />
            </Pressable>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="Écris à tous…"
              placeholderTextColor={colors.placeholder}
              accessibilityLabel="Ton message"
              multiline
              rows={1}
              maxLength={1000}
              onSubmitEditing={send}
              submitBehavior={Platform.OS === 'web' ? 'blurAndSubmit' : undefined}
              style={styles.input}
            />
            <Pressable
              onPress={send}
              disabled={!text.trim() || sending}
              accessibilityRole="button"
              accessibilityLabel="Envoyer"
              style={[styles.square, styles.send, { boxShadow: `3px 3px 0px ${accent}` }, (!text.trim() || sending) && { opacity: 0.5 }]}
            >
              <Icon name="send" color={colors.surface} strokeWidth={2} />
            </Pressable>
          </View>
        </View>
      }
    >
      {chat.pinned ? (
        <Pressable
          onLongPress={chat.me.isHost ? () => openActions(chat.pinned!) : undefined}
          accessibilityLabel={`Épinglé par ${chat.host} : ${chat.pinned.body}`}
          style={styles.pinned}
        >
          <Icon name="pushpin" size={18} strokeWidth={2} />
          <View style={{ flex: 1 }}>
            <T variant="smallBold" style={{ fontSize: 11 }}>{`Épinglé par ${chat.host}`}</T>
            <T variant="captionStrong" numberOfLines={2}>{chat.pinned.body}</T>
          </View>
        </Pressable>
      ) : null}

      {chat.messages.length === 0 ? (
        <View style={styles.empty}>
          <T variant="bodyStrong">Lance la discussion !</T>
          <T variant="small" color={colors.inkSoft}>
            Covoiturage, courses de dernière minute, sondage pour la commande de minuit : tout le monde lit ici.
          </T>
        </View>
      ) : null}

      <View accessibilityRole="list" accessibilityLabel="Messages" style={{ gap: 10 }}>
        {chatRows(chat.messages).map((row) => {
          if ('events' in row) return <Events key={row.id} events={row.events} />;
          const m = row.message;
          return <Message key={row.id} message={m} onActions={() => openActions(m)} onVote={(optionId) => run(() => actions.vote(m.id, optionId), 'Vote non enregistré')} />;
        })}
      </View>
      {sheet.node}
    </Screen>
  );
}

/** Les réponses arrivées à la suite : résumées, et le détail d'un appui. */
function Events({ events }: { events: ChatMessage[] }) {
  const [open, setOpen] = useState(false);
  const summary = eventsSummary(events);
  const lines = open ? events.map((e) => e.body) : summary;
  const body = lines.map((line, i) => (
    <T key={i} variant="small" color={colors.inkMuted} style={{ textAlign: 'center' }}>{line}</T>
  ));

  if (events.length === 1) return <View style={styles.event}>{body}</View>;
  return (
    <Pressable
      onPress={() => setOpen((o) => !o)}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={lines.join('. ')}
      accessibilityHint={open ? 'Résumer les réponses' : 'Voir chaque réponse'}
      accessibilityState={{ expanded: open }}
      style={({ pressed }) => [styles.event, styles.events, pressed && { opacity: 0.7 }]}
    >
      <View style={{ flexShrink: 1 }}>{body}</View>
      <View style={{ transform: [{ rotate: open ? '-90deg' : '90deg' }] }}>
        <Icon name="chevronRight" size={14} strokeWidth={2.2} color={colors.inkMuted} />
      </View>
    </Pressable>
  );
}

function Message({ message, onActions, onVote }: { message: ChatMessage; onActions: () => void; onVote: (optionId: string) => void }) {
  if (message.kind === 'poll' && message.poll) {
    const poll = message.poll;
    return (
      <Pressable onLongPress={onActions} style={styles.poll}>
        <View style={styles.pollHead}>
          <T variant="smallBold" color={colors.inkMuted} style={{ fontSize: 11 }}>
            {message.mine ? 'Ton sondage' : `Sondage ${de(message.author.name)}`}
          </T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <T variant="small" color={colors.inkMuted} style={{ fontSize: 11 }}>{`${poll.total} vote${poll.total > 1 ? 's' : ''}`}</T>
            <Pressable onPress={onActions} hitSlop={12} accessibilityRole="button" accessibilityLabel="Actions pour ce sondage">
              <Icon name="more" size={18} strokeWidth={2.4} color={colors.inkMuted} />
            </Pressable>
          </View>
        </View>
        <T variant="bodyStrong" style={{ fontFamily: fonts.sansExtraBold, marginTop: 4, marginBottom: 8 }}>{message.body}</T>
        <View accessibilityRole="radiogroup" accessibilityLabel={message.body} style={{ gap: 6 }}>
          {poll.options.map((o) => {
            const share = poll.total ? o.votes / poll.total : 0;
            return (
              <Pressable
                key={o.id}
                onPress={() => onVote(o.id)}
                accessibilityRole="radio"
                accessibilityState={{ checked: o.mine }}
                accessibilityLabel={`${o.label}, ${o.votes} vote${o.votes > 1 ? 's' : ''}`}
                style={styles.option}
              >
                <View style={[styles.fill, { width: `${Math.round(share * 100)}%`, backgroundColor: o.mine ? colors.lime : colors.line }]} />
                <T variant={o.mine ? 'label' : 'caption'} style={o.mine ? { fontFamily: fonts.sansExtraBold } : { fontFamily: fonts.sansSemiBold }}>
                  {o.label}
                </T>
                <T variant="smallBold">{String(o.votes)}</T>
              </Pressable>
            );
          })}
        </View>
      </Pressable>
    );
  }

  if (message.mine) {
    return (
      <Pressable onLongPress={onActions} style={[styles.bubble, styles.mine]} accessibilityLabel={`Toi : ${message.body}`}>
        <T variant="body" color={colors.surface}>{message.body}</T>
      </Pressable>
    );
  }

  return (
    <View style={styles.theirs}>
      <Pressable onPress={onActions} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Actions pour le message ${de(message.author.name)}`}>
        <Avatar person={message.author} size={30} />
      </Pressable>
      <Pressable onLongPress={onActions} style={[styles.bubble, styles.other]} accessibilityLabel={`${message.author.name} : ${message.body}`}>
        <T variant="smallBold" color={colors.inkMuted} style={{ fontSize: 11 }}>
          {message.byHost ? `${message.author.name} · organise` : message.author.name}
        </T>
        <T variant="body">{message.body}</T>
      </Pressable>
    </View>
  );
}

function MenuButton({ icon, label, onPress }: { icon: 'poll' | 'image'; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.menuButton, pressed && { opacity: 0.7 }]}>
      <Icon name={icon} />
      <T variant="label">{label}</T>
    </Pressable>
  );
}

function PollComposer({ onSend, onCancel }: { onSend: (question: string, options: string[]) => Promise<void>; onCancel: () => void }) {
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [busy, setBusy] = useState(false);
  const filled = options.filter((o) => o.trim());
  const ready = question.trim().length > 0 && filled.length >= 2 && !busy;

  const sheet = useActionSheet();

  async function submit() {
    setBusy(true);
    try {
      await onSend(question, filled);
    } catch (e) {
      notify('Sondage non envoyé', e instanceof ApiError ? (Object.values(e.fields)[0]?.[0] ?? e.message) : undefined);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.pollComposer}>
      <View style={styles.pollHead}>
        <T variant="label">Nouveau sondage</T>
        <IconButton icon="close" label="Annuler le sondage" onPress={onCancel} />
      </View>
      <TextInput
        value={question}
        onChangeText={setQuestion}
        placeholder="Ta question (ex. On commande quoi à minuit ?)"
        placeholderTextColor={colors.placeholder}
        accessibilityLabel="Question du sondage"
        maxLength={120}
        style={styles.field}
      />
      {options.map((o, i) => (
        <TextInput
          key={i}
          value={o}
          onChangeText={(v) => setOptions(options.map((x, j) => (j === i ? v : x)))}
          placeholder={`Choix ${i + 1}`}
          placeholderTextColor={colors.placeholder}
          accessibilityLabel={`Choix ${i + 1}`}
          maxLength={60}
          style={styles.field}
        />
      ))}
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        {options.length < MAX_OPTIONS ? (
          <Button variant="ghost" icon="plus" onPress={() => setOptions([...options, ''])}>
            Un choix
          </Button>
        ) : null}
        <View style={{ flex: 1 }} />
        <Button variant="secondary" onPress={() => withTerms(sheet.open, submit)} disabled={!ready}>
          {busy ? 'Envoi…' : 'Lancer le sondage'}
        </Button>
      </View>
      {sheet.node}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tile: { width: 44, height: 44, borderRadius: 14, borderWidth: stroke, borderColor: colors.ink },
  pinned: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.lime,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  empty: {
    borderWidth: stroke,
    borderStyle: 'dashed',
    borderColor: colors.dashed,
    borderRadius: radius.xl,
    padding: 16,
    gap: 4,
  },
  event: {
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.line,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  events: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '90%', borderRadius: 16, paddingVertical: 6 },
  theirs: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, maxWidth: '82%' },
  bubble: { paddingHorizontal: 12, paddingVertical: 8 },
  other: {
    flexShrink: 1,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderBottomRightRadius: 16,
    borderBottomLeftRadius: 4,
  },
  mine: {
    alignSelf: 'flex-end',
    maxWidth: '75%',
    backgroundColor: colors.ink,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 4,
  },
  poll: {
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 18,
    boxShadow: shadow.pop,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  pollHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  option: {
    height: 38,
    borderRadius: 12,
    borderWidth: stroke,
    borderColor: colors.ink,
    backgroundColor: colors.surface,
    overflow: 'hidden',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  square: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: stroke,
    borderColor: colors.ink,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  send: { backgroundColor: colors.ink, borderWidth: 0 },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    maxHeight: 120,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 14,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    paddingTop: 11,
    paddingBottom: 11,
    fontFamily: fonts.sans,
    fontSize: 15,
    color: colors.ink,
  },
  menu: { flexDirection: 'row', gap: 8 },
  menuButton: {
    flex: 1,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 14,
    borderWidth: stroke,
    borderStyle: 'dashed',
    borderColor: colors.ink,
    backgroundColor: colors.surface,
  },
  pollComposer: {
    gap: 8,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 18,
    padding: 12,
  },
  field: {
    height: 44,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 12,
    backgroundColor: colors.ground,
    paddingHorizontal: 12,
    fontFamily: fonts.sans,
    fontSize: 15,
    color: colors.ink,
  },
});
