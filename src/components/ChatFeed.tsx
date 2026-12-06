import { useEffect, useRef, useState } from 'react';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  type Timestamp,
} from 'firebase/firestore';
import { AlertTriangle, Edit2, Hash, Plus, Send, Smile, Trash2 } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  deleteMessage,
  editMessage,
  sendMessage,
  toggleReaction,
} from '../lib/disscordService';
import { soundEngine } from '../lib/soundEngine';
import { checkSpam, type SentRecord } from '../lib/spamDetector';
import {
  LIMITS,
  QUICK_EMOJIS,
  type ChatMessage,
  type Profile,
  type ServerRole,
} from '../types/disscord';
import { Avatar } from './Avatar';
import { ClanBadge, PrestigeBadge } from './ProfileFlair';

interface ChatFeedProps {
  messagesPath: string;
  dmThreadPath?: string;
  channelTitle: string;
  channelSubtitle?: string;
  currentUser: Profile;
  authorLevels?: Map<string, number>;
  authorRoles?: Map<string, ServerRole>;
  authorProfiles?: Map<string, Profile>;
  onSelectAuthor?: (profile: Profile) => void;
  canDeleteAll?: boolean;
  isDeafened?: boolean;
  isSpamExempt?: boolean;
}

function formatTime(ts: unknown): string {
  if (!ts || typeof ts !== 'object' || !('toDate' in ts)) return 'now';
  const date = (ts as Timestamp).toDate();
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function getSeconds(ts: unknown): number {
  if (!ts || typeof ts !== 'object' || !('seconds' in ts)) return 0;
  return (ts as Timestamp).seconds;
}

export function ChatFeed({
  messagesPath,
  dmThreadPath,
  channelTitle,
  channelSubtitle,
  currentUser,
  authorLevels,
  authorRoles,
  authorProfiles,
  onSelectAuthor,
  canDeleteAll = false,
  isDeafened = false,
  isSpamExempt = false,
}: ChatFeedProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [pickerForId, setPickerForId] = useState<string | null>(null);
  const [composerEmojiOpen, setComposerEmojiOpen] = useState(false);
  const [spamWarning, setSpamWarning] = useState<string | null>(null);
  const [cooldownUntil, setCooldownUntil] = useState<number>(0);
  const [cooldownSeconds, setCooldownSeconds] = useState<number>(0);

  const bottomRef = useRef<HTMLDivElement>(null);
  const prevCountRef = useRef<number>(0);
  const initialLoadRef = useRef<boolean>(true);
  const recentSentRef = useRef<SentRecord[]>([]);

  useEffect(() => {
    setLoading(true);
    initialLoadRef.current = true;
    prevCountRef.current = 0;

    const q = query(
      collection(db, messagesPath),
      orderBy('createdAt', 'desc'),
      limit(60)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const docs = snapshot.docs.map((d) => d.data() as ChatMessage).reverse();
        if (!initialLoadRef.current && docs.length > prevCountRef.current) {
          const newest = docs[docs.length - 1];
          if (newest && newest.authorId !== currentUser.uid && !isDeafened) {
            soundEngine.playMessagePop();
          }
        }
        initialLoadRef.current = false;
        prevCountRef.current = docs.length;
        setMessages(docs);
        setLoading(false);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, messagesPath);
      }
    );

    return unsubscribe;
  }, [messagesPath, currentUser.uid, isDeafened]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, messagesPath]);

  useEffect(() => {
    if (cooldownUntil <= Date.now()) {
      setCooldownSeconds(0);
      return;
    }
    const updateTick = () => {
      const rem = Math.ceil((cooldownUntil - Date.now()) / 1000);
      if (rem <= 0) {
        setCooldownSeconds(0);
        setCooldownUntil(0);
        setSpamWarning(null);
      } else {
        setCooldownSeconds(rem);
      }
    };
    updateTick();
    const id = window.setInterval(updateTick, 500);
    return () => window.clearInterval(id);
  }, [cooldownUntil]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || sending) return;

    const now = Date.now();
    if (!isSpamExempt && cooldownUntil > now) {
      return;
    }

    const spamCheck = checkSpam(draft, recentSentRef.current, isSpamExempt);
    if (!spamCheck.allowed) {
      setSpamWarning(spamCheck.reason || 'Message blocked by spam detector.');
      if (spamCheck.cooldownMs) {
        setCooldownUntil(now + spamCheck.cooldownMs);
      }
      return;
    }

    const text = draft;
    recentSentRef.current = [
      ...recentSentRef.current.filter((r) => now - r.ts < 30000),
      { text: text.trim(), ts: now },
    ];
    setSpamWarning(null);
    setDraft('');
    setSending(true);
    try {
      await sendMessage(messagesPath, currentUser, text, dmThreadPath);
    } finally {
      setSending(false);
    }
  };

  const handleSaveEdit = async (msg: ChatMessage) => {
    if (!editDraft.trim()) return;
    const content = editDraft;
    setEditingId(null);
    await editMessage(messagesPath, msg.id, content, currentUser);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#313338]">
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-1">
        {loading ? (
          <div className="space-y-4 py-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-start gap-3 animate-pulse">
                <div className="w-10 h-10 rounded-full bg-[#383A40] shrink-0" />
                <div className="space-y-2 flex-1">
                  <div className="h-3.5 w-32 bg-[#383A40] rounded" />
                  <div className="h-3.5 w-2/3 bg-[#383A40] rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <>
            <div className="pt-4 pb-6 mb-4 border-b border-white/10">
              <div className="w-14 h-14 rounded-full bg-[#383A40] flex items-center justify-center mb-3">
                <Hash className="w-7 h-7 text-[#F2F3F5]" />
              </div>
              <h2 className="font-display text-2xl font-bold text-white">
                Welcome to {channelTitle}
              </h2>
              <p className="text-sm text-[#949BA4] mt-1">
                {channelSubtitle || `This is the start of ${channelTitle}.`}
              </p>
            </div>

            {messages.length === 0 ? (
              <div className="py-8 text-center text-sm text-[#949BA4]">
                No messages yet. Say hello to get the conversation rolling.
              </div>
            ) : (
              messages.map((msg, idx) => {
                const prev = idx > 0 ? messages[idx - 1] : null;
                const isCompact =
                  prev !== null &&
                  prev.authorId === msg.authorId &&
                  Math.abs(getSeconds(msg.createdAt) - getSeconds(prev.createdAt)) < 300;

                const isOwn = msg.authorId === currentUser.uid;
                const authorLevel = authorLevels?.get(msg.authorId);
                const authorRole = authorRoles?.get(msg.authorId);
                const authorProfile = authorProfiles?.get(msg.authorId);
                const reactionEntries = Object.entries(msg.reactions || {}).filter(
                  ([, users]) => Array.isArray(users) && users.length > 0
                );

                return (
                  <div
                    key={msg.id}
                    className={`group relative flex items-start gap-4 px-2 py-1 -mx-2 rounded-md hover:bg-[#2E3035] transition-colors ${
                      isCompact ? 'mt-0.5' : 'mt-3.5 pt-1.5'
                    }`}
                  >
                    {isCompact ? (
                      <div className="w-10 shrink-0 text-[10px] font-mono text-[#80848E] opacity-0 group-hover:opacity-100 text-right pt-1 select-none">
                        {formatTime(msg.createdAt)}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => authorProfile && onSelectAuthor?.(authorProfile)}
                        className="mt-0.5 cursor-pointer rounded-full focus:outline-none"
                      >
                        <Avatar
                          src={authorProfile?.avatarUrl || msg.authorAvatar}
                          name={authorProfile?.displayName || msg.authorName}
                          size="md"
                          frame={authorProfile?.avatarFrame}
                        />
                      </button>
                    )}

                    <div className="flex-1 min-w-0">
                      {!isCompact && (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => authorProfile && onSelectAuthor?.(authorProfile)}
                            className="font-medium text-sm text-white hover:underline cursor-pointer"
                          >
                            {msg.authorName}
                          </button>
                          <ClanBadge
                            tag={authorProfile?.clanTag}
                            color={authorProfile?.clanColor}
                          />
                          <PrestigeBadge prestige={authorProfile?.prestige} />
                          {authorRole === 'owner' && (
                            <span className="text-[11px] font-medium text-[#F0B232]">
                              Owner
                            </span>
                          )}
                          {authorRole === 'mod' && (
                            <span className="text-[11px] font-medium text-[#5865F2]">
                              Mod
                            </span>
                          )}
                          {typeof authorLevel === 'number' && (
                            <span className="text-[11px] font-mono text-[#949BA4]">
                              Lv {authorLevel}
                            </span>
                          )}
                          <span className="text-[11px] font-mono text-[#80848E]">
                            {formatTime(msg.createdAt)}
                          </span>
                        </div>
                      )}

                      {editingId === msg.id ? (
                        <div className="mt-1 space-y-1.5">
                          <input
                            type="text"
                            autoFocus
                            maxLength={LIMITS.MESSAGE_MAX}
                            value={editDraft}
                            onChange={(e) => setEditDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleSaveEdit(msg);
                              } else if (e.key === 'Escape') {
                                setEditingId(null);
                              }
                            }}
                            className="w-full px-3 py-2 rounded-lg bg-[#383A40] text-sm text-white focus:outline-none focus:ring-1 focus:ring-[#5865F2]"
                          />
                          <div className="text-[11px] text-[#949BA4]">
                            Escape to cancel · Enter to save
                          </div>
                        </div>
                      ) : (
                        <p className="text-[15px] leading-[1.45] text-[#DBDEE1] whitespace-pre-wrap break-words">
                          {msg.content}
                          {Boolean(msg.editedAt) && (
                            <span className="text-[10px] text-[#949BA4] ml-1.5">
                              (edited)
                            </span>
                          )}
                        </p>
                      )}

                      {reactionEntries.length > 0 && (
                        <div className="flex items-center flex-wrap gap-1.5 mt-1.5">
                          {reactionEntries.map(([emoji, users]) => {
                            const reacted = users.includes(currentUser.uid);
                            return (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() =>
                                  toggleReaction(
                                    messagesPath,
                                    msg.id,
                                    emoji,
                                    currentUser.uid,
                                    msg.reactions || {}
                                  )
                                }
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs border transition-colors cursor-pointer ${
                                  reacted
                                    ? 'bg-[#5865F2]/20 border-[#5865F2]/60 text-white'
                                    : 'bg-[#2B2D31] border-white/10 text-[#B5BAC1] hover:border-white/20'
                                }`}
                              >
                                <span>{emoji}</span>
                                <span className="font-mono text-[11px]">{users.length}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Hover message toolbar */}
                    <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity absolute right-2 -top-3 bg-[#313338] border border-white/10 rounded-lg flex items-center p-0.5 shadow-sm z-10">
                      <button
                        type="button"
                        onClick={() =>
                          setPickerForId(pickerForId === msg.id ? null : msg.id)
                        }
                        title="Add Reaction"
                        className="p-1.5 rounded text-[#B5BAC1] hover:text-white hover:bg-[#383A40] transition-colors cursor-pointer"
                      >
                        <Smile className="w-4 h-4" />
                      </button>
                      {isOwn && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(msg.id);
                            setEditDraft(msg.content);
                          }}
                          title="Edit Message"
                          className="p-1.5 rounded text-[#B5BAC1] hover:text-white hover:bg-[#383A40] transition-colors cursor-pointer"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                      )}
                      {(isOwn || canDeleteAll) && (
                        <button
                          type="button"
                          onClick={() => deleteMessage(messagesPath, msg.id)}
                          title="Delete Message"
                          className="p-1.5 rounded text-[#B5BAC1] hover:text-[#F23F43] hover:bg-[#383A40] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {pickerForId === msg.id && (
                      <div className="absolute right-2 top-6 z-20 bg-[#2B2D31] border border-white/10 rounded-lg p-1.5 flex items-center gap-1 shadow-lg">
                        {QUICK_EMOJIS.map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => {
                              setPickerForId(null);
                              toggleReaction(
                                messagesPath,
                                msg.id,
                                emoji,
                                currentUser.uid,
                                msg.reactions || {}
                              );
                            }}
                            className="w-7 h-7 rounded hover:bg-[#383A40] flex items-center justify-center text-base transition-colors cursor-pointer"
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </>
        )}
      </div>

      {/* Message Composer */}
      <div className="px-4 pb-5 pt-2 shrink-0 relative">
        {(spamWarning || cooldownSeconds > 0) && (
          <div className="mb-2 px-3 py-2 rounded-lg bg-[#F23F43]/15 border border-[#F23F43]/35 text-xs text-[#F23F43] flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>{spamWarning || 'Spam cooldown active.'}</span>
            </span>
            {cooldownSeconds > 0 && (
              <span className="font-mono font-semibold shrink-0">{cooldownSeconds}s</span>
            )}
          </div>
        )}

        {composerEmojiOpen && (
          <div className="absolute right-6 bottom-20 z-20 bg-[#2B2D31] border border-white/10 rounded-lg p-2 flex items-center gap-1 shadow-lg">
            {QUICK_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  setDraft((prev) => `${prev}${emoji}`);
                  setComposerEmojiOpen(false);
                }}
                className="w-8 h-8 rounded hover:bg-[#383A40] flex items-center justify-center text-lg transition-colors cursor-pointer"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={handleSend}
          className="flex items-center gap-2 bg-[#383A40] rounded-lg px-3.5 py-2.5"
        >
          <button
            type="button"
            onClick={() => setComposerEmojiOpen((v) => !v)}
            title="Insert quick emoji"
            className="p-1 text-[#B5BAC1] hover:text-white transition-colors cursor-pointer"
          >
            <Plus className="w-5 h-5" />
          </button>
          <input
            type="text"
            maxLength={LIMITS.MESSAGE_MAX}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={`Message ${channelTitle}`}
            className="flex-1 bg-transparent text-sm text-[#F2F3F5] placeholder-[#949BA4] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setComposerEmojiOpen((v) => !v)}
            title="Emoji"
            className="p-1 text-[#B5BAC1] hover:text-white transition-colors cursor-pointer"
          >
            <Smile className="w-5 h-5" />
          </button>
          <button
            type="submit"
            disabled={!draft.trim() || sending}
            title="Send"
            className="p-1.5 rounded-md bg-[#5865F2] hover:bg-[#4752C4] disabled:opacity-40 text-white transition-colors cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
