import { useState } from 'react';
import { signOut } from 'firebase/auth';
import {
  Check,
  Copy,
  Crown,
  Hash,
  Lock,
  LogOut,
  Shield,
  Sparkles,
  Trash2,
  UserMinus,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import {
  createChannel,
  createServer,
  deleteChannel,
  joinServerByInvite,
  kickMember,
  reviewModApplication,
  seedPremadeChannels,
  setUserLevelXp,
  submitModApplication,
  updateMemberRole,
  updateServerSettings,
  updateUserProfile,
} from '../lib/disscordService';
import { soundEngine } from '../lib/soundEngine';
import {
  ASSETS,
  AVATAR_FRAMES,
  BANNER_THEMES,
  CLAN_COLOR_STYLES,
  CLAN_PRESETS,
  CUSTOM_CLAN_UNLOCK_LEVEL,
  getXpProgress,
  isCosmeticUnlocked,
  LIMITS,
  PRESTIGE_TIERS,
  PROFILE_TITLE_UNLOCK_LEVEL,
  type AvatarFrameId,
  type BannerThemeId,
  type Channel,
  type ClanColorId,
  type ModApplication,
  type Profile,
  type Server,
  type ServerMember,
  type ServerRole,
  type UserStatus,
} from '../types/disscord';
import { Avatar } from './Avatar';
import { ClanBadge, getBannerGradient, PrestigeBadge } from './ProfileFlair';

interface ServerModalProps {
  uid: string;
  isAppOwner: boolean;
  onClose: () => void;
  onSuccess: (serverId: string) => void;
}

export function ServerModal({ uid, isAppOwner, onClose, onSuccess }: ServerModalProps) {
  const [tab, setTab] = useState<'create' | 'join'>(isAppOwner ? 'create' : 'join');
  const [name, setName] = useState('');
  const [iconUrl, setIconUrl] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [inviteCode, setInviteCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeTab = isAppOwner ? tab : 'join';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      if (activeTab === 'create' && isAppOwner) {
        const id = await createServer(uid, name, iconUrl, isPublic);
        onSuccess(id);
      } else {
        const id = await joinServerByInvite(uid, inviteCode);
        onSuccess(id);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#313338] border border-white/10 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <h2 className="font-display text-lg font-semibold text-white">
            {activeTab === 'create' ? 'Create a Server' : 'Join a Server'}
          </h2>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[#B5BAC1] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isAppOwner ? (
          <div className="px-6 pt-4">
            <div className="flex items-center gap-1 p-1 bg-[#1E1F22] rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setTab('create');
                  setError(null);
                }}
                className={`flex-1 py-1.5 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  tab === 'create' ? 'bg-[#383A40] text-white' : 'text-[#949BA4] hover:text-white'
                }`}
              >
                Create New
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('join');
                  setError(null);
                }}
                className={`flex-1 py-1.5 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  tab === 'join' ? 'bg-[#383A40] text-white' : 'text-[#949BA4] hover:text-white'
                }`}
              >
                Join via Invite
              </button>
            </div>
          </div>
        ) : (
          <div className="px-6 pt-4">
            <p className="text-xs text-[#949BA4]">
              Enter an invite code to join a server. Only the Disscord owner can create new servers.
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-[#F23F43]/15 border border-[#F23F43]/30 text-xs text-[#F23F43]">
              {error}
            </div>
          )}

          {activeTab === 'create' ? (
            <>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#B5BAC1]">
                  Server Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={LIMITS.SERVER_NAME_MAX}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Midnight Crew"
                  className="w-full px-3 py-2 rounded-lg bg-[#1E1F22] text-sm text-white placeholder-[#80848E] border border-white/10 focus:outline-none focus:border-[#5865F2]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#B5BAC1]">
                  Server Icon URL (optional)
                </label>
                <input
                  type="url"
                  maxLength={LIMITS.AVATAR_URL_MAX}
                  value={iconUrl}
                  onChange={(e) => setIconUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-lg bg-[#1E1F22] text-sm text-white placeholder-[#80848E] border border-white/10 focus:outline-none focus:border-[#5865F2]"
                />
              </div>

              <label className="flex items-center justify-between p-3 rounded-lg bg-[#2B2D31] cursor-pointer">
                <div>
                  <span className="block text-sm font-medium text-white">Public Discovery</span>
                  <span className="block text-xs text-[#949BA4]">
                    Allow anyone in Disscord to browse this server
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                  className="w-4 h-4 accent-[#5865F2]"
                />
              </label>
            </>
          ) : (
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#B5BAC1]">
                Invite Code
              </label>
              <input
                type="text"
                required
                maxLength={LIMITS.INVITE_MAX}
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                placeholder="LOUNGE"
                className="w-full px-3 py-2 rounded-lg bg-[#1E1F22] text-sm font-mono uppercase text-white placeholder-[#80848E] border border-white/10 focus:outline-none focus:border-[#5865F2]"
              />
              <p className="text-xs text-[#949BA4]">
                Ask a friend for their server&apos;s invite code, or try LOUNGE.
              </p>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#B5BAC1] hover:text-white transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] disabled:opacity-60 text-sm font-medium text-white transition-colors cursor-pointer"
            >
              {loading ? 'Working...' : activeTab === 'create' ? 'Create Server' : 'Join Server'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ChannelModalProps {
  serverId: string;
  uid: string;
  nextPosition: number;
  initialType?: 'text' | 'voice';
  onClose: () => void;
  onCreated: (channelId: string) => void;
}

export function ChannelModal({
  serverId,
  uid,
  nextPosition,
  initialType = 'text',
  onClose,
  onCreated,
}: ChannelModalProps) {
  const [type, setType] = useState<'text' | 'voice'>(initialType);
  const [name, setName] = useState('');
  const [topic, setTopic] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const id = await createChannel(serverId, uid, name, type, topic, nextPosition);
      onCreated(id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create channel.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#313338] border border-white/10 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <h2 className="font-display text-lg font-semibold text-white">Create Channel</h2>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[#B5BAC1] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-[#F23F43]/15 border border-[#F23F43]/30 text-xs text-[#F23F43]">
              {error}
            </div>
          )}

          <div className="space-y-2">
            <label className="block text-xs font-medium text-[#B5BAC1]">Channel Type</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setType('text')}
                className={`flex items-center gap-2.5 p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                  type === 'text'
                    ? 'bg-[#383A40] border-[#5865F2] text-white'
                    : 'bg-[#2B2D31] border-transparent text-[#B5BAC1] hover:text-white'
                }`}
              >
                <Hash className="w-4 h-4 shrink-0" />
                <div>
                  <div className="text-sm font-medium">Text</div>
                  <div className="text-xs text-[#949BA4]">Chat &amp; reactions</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setType('voice')}
                className={`flex items-center gap-2.5 p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                  type === 'voice'
                    ? 'bg-[#383A40] border-[#5865F2] text-white'
                    : 'bg-[#2B2D31] border-transparent text-[#B5BAC1] hover:text-white'
                }`}
              >
                <Volume2 className="w-4 h-4 shrink-0" />
                <div>
                  <div className="text-sm font-medium">Voice</div>
                  <div className="text-xs text-[#949BA4]">Audio &amp; video call</div>
                </div>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#B5BAC1]">Channel Name</label>
            <input
              type="text"
              required
              maxLength={LIMITS.CHANNEL_NAME_MAX}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={type === 'text' ? 'new-channel' : 'Gaming Voice'}
              className="w-full px-3 py-2 rounded-lg bg-[#1E1F22] text-sm text-white placeholder-[#80848E] border border-white/10 focus:outline-none focus:border-[#5865F2]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#B5BAC1]">
              Topic (optional)
            </label>
            <input
              type="text"
              maxLength={LIMITS.TOPIC_MAX}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="What is this channel about?"
              className="w-full px-3 py-2 rounded-lg bg-[#1E1F22] text-sm text-white placeholder-[#80848E] border border-white/10 focus:outline-none focus:border-[#5865F2]"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#B5BAC1] hover:text-white transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] disabled:opacity-60 text-sm font-medium text-white transition-colors cursor-pointer"
            >
              {loading ? 'Creating...' : 'Create Channel'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface InviteModalProps {
  server: Server;
  onClose: () => void;
}

export function InviteModal({ server, onClose }: InviteModalProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(server.inviteCode).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#313338] border border-white/10 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <h2 className="font-display text-lg font-semibold text-white">
            Invite friends to {server.name}
          </h2>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[#B5BAC1] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-[#B5BAC1]">
            Share this invite code so friends can join <span className="text-white font-medium">{server.name}</span> from the + button on their server rail.
          </p>
          <div className="flex items-center gap-2 p-2 bg-[#1E1F22] border border-white/10 rounded-lg">
            <code className="flex-1 px-2 font-mono text-base font-semibold text-white tracking-wider">
              {server.inviteCode}
            </code>
            <button
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#5865F2] hover:bg-[#4752C4] text-xs font-medium text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface UserSettingsModalProps {
  profile: Profile;
  isAppOwner: boolean;
  onClose: () => void;
}

export function UserSettingsModal({
  profile,
  isAppOwner,
  onClose,
}: UserSettingsModalProps) {
  const [tab, setTab] = useState<'identity' | 'prestige' | 'decor'>('identity');
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [username, setUsername] = useState(profile.username);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl);
  const [status, setStatus] = useState<UserStatus>(profile.status);
  const [bio, setBio] = useState(profile.bio);
  const [prestige, setPrestige] = useState<number>(profile.prestige ?? 0);
  const [clanTag, setClanTag] = useState<string>(profile.clanTag ?? '');
  const [clanColor, setClanColor] = useState<ClanColorId>(profile.clanColor ?? 'blurple');
  const [avatarFrame, setAvatarFrame] = useState<AvatarFrameId>(profile.avatarFrame ?? 'none');
  const [bannerTheme, setBannerTheme] = useState<BannerThemeId>(profile.bannerTheme ?? 'slate');
  const [profileTitle, setProfileTitle] = useState<string>(profile.profileTitle ?? '');
  const [soundEnabled, setSoundEnabled] = useState(soundEngine.isEnabled());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const prog = getXpProgress(profile.xp ?? 0);
  const userLevel = prog.level;
  const isCustomClanUnlocked = isCosmeticUnlocked(
    CUSTOM_CLAN_UNLOCK_LEVEL,
    userLevel,
    isAppOwner
  );
  const isTitleUnlocked = isCosmeticUnlocked(
    PROFILE_TITLE_UNLOCK_LEVEL,
    userLevel,
    isAppOwner
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await updateUserProfile(
        profile.uid,
        {
          displayName,
          username,
          avatarUrl,
          status,
          bio,
          prestige,
          clanTag,
          clanColor,
          avatarFrame,
          bannerTheme,
          profileTitle,
        },
        { userLevel, isOwner: isAppOwner }
      );
      soundEngine.setEnabled(soundEnabled);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-[#313338] border border-white/10 rounded-xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 shrink-0">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              Profile &amp; Settings
            </h2>
            <p className="text-xs text-[#949BA4]">
              {isAppOwner
                ? 'Owner privileges · All prestige tiers, clans & decorations unlocked'
                : `Level ${userLevel} · Earn XP in chat to unlock prestige, clans & flair`}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close settings"
            className="p-1.5 rounded-lg text-[#B5BAC1] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-5 overflow-y-auto">
          {error && (
            <div className="p-3 rounded-lg bg-[#F23F43]/15 border border-[#F23F43]/30 text-xs text-[#F23F43]">
              {error}
            </div>
          )}

          {/* Live Profile Card Preview */}
          <div className="rounded-xl overflow-hidden border border-white/10 bg-[#232428]">
            <div className={`h-16 ${getBannerGradient(bannerTheme)}`} />
            <div className="px-4 pb-4 flex items-end gap-4 -mt-8">
              <Avatar
                src={avatarUrl}
                name={displayName || 'User'}
                size="lg"
                status={status}
                statusBg="border-[#232428]"
                frame={avatarFrame}
              />
              <div className="min-w-0 flex-1 pt-8 space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-display text-base font-semibold text-white truncate">
                    {displayName || 'Display Name'}
                  </span>
                  <ClanBadge tag={clanTag} color={clanColor} />
                  <PrestigeBadge prestige={prestige} showLabel />
                </div>
                <div className="text-xs text-[#949BA4] font-mono truncate">
                  @{username || 'username'}
                  {profileTitle ? ` · ${profileTitle}` : ''}
                </div>
                <div className="space-y-1 pt-1">
                  <div className="flex items-center justify-between text-[11px] font-mono text-[#B5BAC1]">
                    <span>Level {prog.level}</span>
                    <span>
                      {prog.current} / {prog.target} XP
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#1E1F22] overflow-hidden">
                    <div
                      className="h-full bg-[#5865F2] rounded-full transition-all"
                      style={{ width: `${Math.round((prog.current / prog.target) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Settings Tabs */}
          <div className="flex items-center gap-1 p-1 bg-[#1E1F22] rounded-lg">
            <button
              type="button"
              onClick={() => setTab('identity')}
              className={`flex-1 py-1.5 px-3 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                tab === 'identity' ? 'bg-[#383A40] text-white' : 'text-[#949BA4] hover:text-white'
              }`}
            >
              Identity
            </button>
            <button
              type="button"
              onClick={() => setTab('prestige')}
              className={`flex-1 py-1.5 px-3 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                tab === 'prestige' ? 'bg-[#383A40] text-white' : 'text-[#949BA4] hover:text-white'
              }`}
            >
              Prestige &amp; Clans
            </button>
            <button
              type="button"
              onClick={() => setTab('decor')}
              className={`flex-1 py-1.5 px-3 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                tab === 'decor' ? 'bg-[#383A40] text-white' : 'text-[#949BA4] hover:text-white'
              }`}
            >
              Decorations
            </button>
          </div>

          {tab === 'identity' && (
            <div className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#B5BAC1]">Display Name</label>
                  <input
                    type="text"
                    required
                    maxLength={LIMITS.DISPLAY_NAME_MAX}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#1E1F22] text-sm text-white border border-white/10 focus:outline-none focus:border-[#5865F2]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#B5BAC1]">Username</label>
                  <input
                    type="text"
                    required
                    minLength={LIMITS.USERNAME_MIN}
                    maxLength={LIMITS.USERNAME_MAX}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#1E1F22] text-sm font-mono text-white border border-white/10 focus:outline-none focus:border-[#5865F2]"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-[#B5BAC1]">
                  Choose Preset Avatar or Custom URL
                </label>
                <div className="flex items-center gap-2.5 flex-wrap">
                  {ASSETS.PRESET_AVATARS.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => setAvatarUrl(preset.url)}
                      title={preset.label}
                      className={`rounded-full p-0.5 transition-all cursor-pointer ${
                        avatarUrl === preset.url
                          ? 'ring-2 ring-[#5865F2] ring-offset-2 ring-offset-[#313338]'
                          : 'opacity-75 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={preset.url}
                        alt={preset.label}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-full object-cover"
                      />
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  maxLength={LIMITS.AVATAR_URL_MAX}
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  placeholder="https://... or select a preset above"
                  className="w-full px-3 py-2 rounded-lg bg-[#1E1F22] text-xs text-white border border-white/10 focus:outline-none focus:border-[#5865F2]"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#B5BAC1]">Presence Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as UserStatus)}
                    className="w-full px-3 py-2 rounded-lg bg-[#1E1F22] text-sm text-white border border-white/10 focus:outline-none focus:border-[#5865F2]"
                  >
                    <option value="online">Online</option>
                    <option value="idle">Idle</option>
                    <option value="dnd">Do Not Disturb</option>
                    <option value="offline">Appear Offline</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#B5BAC1]">Sound Effects</label>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !soundEnabled;
                      setSoundEnabled(next);
                      soundEngine.setEnabled(next);
                      if (next) soundEngine.playUnmute();
                    }}
                    className="w-full px-3 py-2 rounded-lg bg-[#1E1F22] text-sm text-white border border-white/10 flex items-center justify-between hover:bg-[#2B2D31] transition-colors cursor-pointer"
                  >
                    <span>{soundEnabled ? 'Sounds Enabled' : 'Sounds Muted'}</span>
                    {soundEnabled ? (
                      <Volume2 className="w-4 h-4 text-[#23A55A]" />
                    ) : (
                      <VolumeX className="w-4 h-4 text-[#949BA4]" />
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#B5BAC1]">Bio</label>
                <textarea
                  rows={2}
                  maxLength={LIMITS.BIO_MAX}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Tell everyone a little about yourself..."
                  className="w-full px-3 py-2 rounded-lg bg-[#1E1F22] text-sm text-white placeholder-[#80848E] border border-white/10 focus:outline-none focus:border-[#5865F2] resize-none"
                />
              </div>
            </div>
          )}

          {tab === 'prestige' && (
            <div className="space-y-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-[#B5BAC1]">Prestige Emblem</label>
                  <span className="text-[11px] font-mono text-[#949BA4]">
                    {isAppOwner ? 'Owner Bypass Active' : 'Unlocks every 5 levels'}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {PRESTIGE_TIERS.map((p) => {
                    const unlocked = isCosmeticUnlocked(p.minLevel, userLevel, isAppOwner);
                    const selected = prestige === p.tier;
                    return (
                      <button
                        key={p.tier}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => setPrestige(p.tier)}
                        className={`p-2.5 rounded-lg border text-left transition-colors ${
                          selected
                            ? 'bg-[#383A40] border-[#5865F2] text-white'
                            : unlocked
                            ? 'bg-[#2B2D31] border-white/5 text-[#DBDEE1] hover:border-white/20 cursor-pointer'
                            : 'bg-[#1E1F22] border-white/5 text-[#80848E] opacity-55 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className={`text-xs font-semibold flex items-center gap-1 ${p.colorClass}`}>
                            {p.tier > 0 && <Sparkles className="w-3 h-3" />}
                            <span>{p.label}</span>
                          </span>
                          {!unlocked && <Lock className="w-3 h-3 shrink-0" />}
                        </div>
                        <div className="text-[10px] font-mono text-[#949BA4] mt-0.5">
                          {p.tier === 0 ? 'Starter' : isAppOwner ? 'Unlocked' : `Lv ${p.minLevel}+`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-[#B5BAC1]">Clan Affiliation</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {CLAN_PRESETS.map((c) => {
                    const unlocked = isCosmeticUnlocked(c.minLevel, userLevel, isAppOwner);
                    const selected = clanTag === c.tag;
                    return (
                      <button
                        key={c.name}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => {
                          setClanTag(c.tag);
                          setClanColor(c.color);
                        }}
                        className={`p-2 rounded-lg border text-left transition-colors ${
                          selected
                            ? 'bg-[#383A40] border-[#5865F2] text-white'
                            : unlocked
                            ? 'bg-[#2B2D31] border-white/5 text-[#DBDEE1] hover:border-white/20 cursor-pointer'
                            : 'bg-[#1E1F22] border-white/5 text-[#80848E] opacity-55 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          {c.tag ? (
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold border ${CLAN_COLOR_STYLES[c.color]}`}
                            >
                              {c.tag}
                            </span>
                          ) : (
                            <span className="text-xs font-medium">None</span>
                          )}
                          {!unlocked && <Lock className="w-3 h-3 shrink-0" />}
                        </div>
                        <div className="text-[10px] text-[#949BA4] mt-1 truncate">
                          {unlocked ? c.name : `Lv ${c.minLevel}+`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#2B2D31] border border-white/5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-white">Custom Clan Tag</span>
                  <span className="text-[11px] font-mono text-[#949BA4]">
                    {isCustomClanUnlocked ? 'Unlocked' : `Unlocks Lv ${CUSTOM_CLAN_UNLOCK_LEVEL}`}
                  </span>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    disabled={!isCustomClanUnlocked}
                    maxLength={LIMITS.CLAN_TAG_MAX}
                    value={clanTag}
                    onChange={(e) =>
                      setClanTag(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                    }
                    placeholder="2-5 chars (e.g. GOAT)"
                    className="w-full px-3 py-2 rounded-lg bg-[#1E1F22] text-xs font-mono uppercase text-white placeholder-[#80848E] border border-white/10 focus:outline-none focus:border-[#5865F2] disabled:opacity-50"
                  />
                  <select
                    aria-label="Clan badge color"
                    disabled={!isCustomClanUnlocked || !clanTag}
                    value={clanColor}
                    onChange={(e) => setClanColor(e.target.value as ClanColorId)}
                    className="w-full px-3 py-2 rounded-lg bg-[#1E1F22] text-xs text-white border border-white/10 focus:outline-none focus:border-[#5865F2] disabled:opacity-50"
                  >
                    <option value="blurple">Blurple</option>
                    <option value="emerald">Emerald</option>
                    <option value="amber">Gold</option>
                    <option value="crimson">Crimson</option>
                    <option value="violet">Violet</option>
                    <option value="cyan">Cyan</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {tab === 'decor' && (
            <div className="space-y-5">
              <div className="space-y-2">
                <label className="block text-xs font-medium text-[#B5BAC1]">Avatar Frame</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {AVATAR_FRAMES.map((frame) => {
                    const unlocked = isCosmeticUnlocked(frame.minLevel, userLevel, isAppOwner);
                    const selected = avatarFrame === frame.id;
                    return (
                      <button
                        key={frame.id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => setAvatarFrame(frame.id)}
                        className={`p-2.5 rounded-lg border flex items-center gap-2.5 text-left transition-colors ${
                          selected
                            ? 'bg-[#383A40] border-[#5865F2] text-white'
                            : unlocked
                            ? 'bg-[#2B2D31] border-white/5 text-[#DBDEE1] hover:border-white/20 cursor-pointer'
                            : 'bg-[#1E1F22] border-white/5 text-[#80848E] opacity-55 cursor-not-allowed'
                        }`}
                      >
                        <Avatar src={avatarUrl} name={displayName || 'U'} size="sm" frame={frame.id} />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-medium truncate">{frame.label}</div>
                          <div className="text-[10px] font-mono text-[#949BA4]">
                            {unlocked ? (frame.id === 'none' ? 'Default' : 'Unlocked') : `Lv ${frame.minLevel}+`}
                          </div>
                        </div>
                        {!unlocked && <Lock className="w-3 h-3 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-[#B5BAC1]">Profile Banner</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {BANNER_THEMES.map((b) => {
                    const unlocked = isCosmeticUnlocked(b.minLevel, userLevel, isAppOwner);
                    const selected = bannerTheme === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => setBannerTheme(b.id)}
                        className={`rounded-lg border overflow-hidden text-left transition-colors ${
                          selected
                            ? 'border-[#5865F2] ring-1 ring-[#5865F2]'
                            : unlocked
                            ? 'border-white/10 hover:border-white/25 cursor-pointer'
                            : 'border-white/5 opacity-55 cursor-not-allowed'
                        }`}
                      >
                        <div className={`h-7 ${b.gradientClass}`} />
                        <div className="px-2.5 py-1.5 bg-[#2B2D31] flex items-center justify-between gap-1">
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-white truncate">{b.label}</div>
                            <div className="text-[10px] font-mono text-[#949BA4]">
                              {unlocked ? 'Unlocked' : `Lv ${b.minLevel}+`}
                            </div>
                          </div>
                          {!unlocked && <Lock className="w-3 h-3 text-[#949BA4] shrink-0" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-[#B5BAC1]">Custom Profile Title</label>
                  <span className="text-[11px] font-mono text-[#949BA4]">
                    {isTitleUnlocked ? 'Unlocked' : `Unlocks Lv ${PROFILE_TITLE_UNLOCK_LEVEL}`}
                  </span>
                </div>
                <input
                  type="text"
                  disabled={!isTitleUnlocked}
                  maxLength={LIMITS.PROFILE_TITLE_MAX}
                  value={profileTitle}
                  onChange={(e) => setProfileTitle(e.target.value)}
                  placeholder="Lobby Legend, Architect, Night Owl..."
                  className="w-full px-3 py-2 rounded-lg bg-[#1E1F22] text-sm text-white placeholder-[#80848E] border border-white/10 focus:outline-none focus:border-[#5865F2] disabled:opacity-50"
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-3 border-t border-white/10">
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-[#F23F43] hover:bg-[#F23F43]/10 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-[#B5BAC1] hover:text-white transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] disabled:opacity-60 text-sm font-medium text-white transition-colors cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

interface OwnerControlModalProps {
  server: Server;
  channels: Channel[];
  members: ServerMember[];
  modApplications: ModApplication[];
  profiles: Map<string, Profile>;
  currentUid: string;
  isAppOwner: boolean;
  onClose: () => void;
}

export function OwnerControlModal({
  server,
  channels,
  members,
  modApplications,
  profiles,
  currentUid,
  isAppOwner,
  onClose,
}: OwnerControlModalProps) {
  const [tab, setTab] = useState<'members' | 'apps' | 'channels' | 'server'>('members');
  const [serverName, setServerName] = useState(server.name);
  const [serverIcon, setServerIcon] = useState(server.iconUrl);
  const [isPublic, setIsPublic] = useState(server.isPublic);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  const pendingAppsCount = modApplications.filter((a) => a.status === 'pending').length;
  const sortedApps = [...modApplications].sort((a, b) => {
    if (a.status === 'pending' && b.status !== 'pending') return -1;
    if (a.status !== 'pending' && b.status === 'pending') return 1;
    return 0;
  });

  const handleReviewApp = async (targetUid: string, decision: 'accepted' | 'rejected') => {
    setBusy(targetUid);
    setError(null);
    setSavedBanner(null);
    try {
      await reviewModApplication(server.id, targetUid, decision);
      setSavedBanner(
        decision === 'accepted'
          ? 'Application accepted and member promoted to Moderator.'
          : 'Application declined.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to review application.');
    } finally {
      setBusy(null);
    }
  };

  const handleSaveServer = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('server');
    setError(null);
    setSavedBanner(null);
    try {
      await updateServerSettings(server.id, {
        name: serverName,
        iconUrl: serverIcon,
        isPublic,
      });
      setSavedBanner('Server settings updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update server.');
    } finally {
      setBusy(null);
    }
  };

  const handleRoleChange = async (targetUid: string, nextRole: ServerRole) => {
    setBusy(targetUid);
    setError(null);
    try {
      await updateMemberRole(server.id, targetUid, nextRole);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update role.');
    } finally {
      setBusy(null);
    }
  };

  const handleLevelAdjust = async (target: Profile, delta: number) => {
    setBusy(target.uid);
    setError(null);
    try {
      const currentLv = target.level ?? 1;
      const nextLv = Math.max(1, Math.min(LIMITS.MAX_LEVEL, currentLv + delta));
      await setUserLevelXp(target.uid, nextLv);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to adjust level.');
    } finally {
      setBusy(null);
    }
  };

  const handleKick = async (targetUid: string) => {
    setBusy(targetUid);
    setError(null);
    try {
      await kickMember(server.id, targetUid);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove member.');
    } finally {
      setBusy(null);
    }
  };

  const handleDeleteChannel = async (channelId: string) => {
    if (channels.length <= 1) {
      setError('Keep at least one channel in the server.');
      return;
    }
    setBusy(channelId);
    setError(null);
    try {
      await deleteChannel(server.id, channelId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete channel.');
    } finally {
      setBusy(null);
    }
  };

  const handleRestorePremadeChannels = async () => {
    setBusy('seed-channels');
    setError(null);
    setSavedBanner(null);
    try {
      const added = await seedPremadeChannels(server.id, currentUid);
      setSavedBanner(
        added > 0
          ? `Added ${added} premade channel${added === 1 ? '' : 's'} (#general, #general-2, etc.).`
          : 'All premade channels are already present.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to restore channels.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-[#313338] border border-white/10 rounded-xl overflow-hidden max-h-[88vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5">
            <Crown className="w-5 h-5 text-[#F0B232]" />
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                Owner Control Panel
              </h2>
              <p className="text-xs text-[#949BA4]">
                {server.name} · Full moderation &amp; level controls
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close owner panel"
            className="p-1.5 rounded-lg text-[#B5BAC1] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 pt-4 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-[#1E1F22] rounded-lg overflow-x-auto">
            <button
              type="button"
              onClick={() => setTab('members')}
              className={`flex-1 py-1.5 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'members' ? 'bg-[#383A40] text-white' : 'text-[#949BA4] hover:text-white'
              }`}
            >
              Members ({members.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('apps')}
              className={`flex-1 py-1.5 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'apps' ? 'bg-[#383A40] text-white' : 'text-[#949BA4] hover:text-white'
              }`}
            >
              Mod Apps {pendingAppsCount > 0 ? `(${pendingAppsCount})` : ''}
            </button>
            <button
              type="button"
              onClick={() => setTab('channels')}
              className={`flex-1 py-1.5 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'channels' ? 'bg-[#383A40] text-white' : 'text-[#949BA4] hover:text-white'
              }`}
            >
              Channels ({channels.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('server')}
              className={`flex-1 py-1.5 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'server' ? 'bg-[#383A40] text-white' : 'text-[#949BA4] hover:text-white'
              }`}
            >
              Settings
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-[#F23F43]/15 border border-[#F23F43]/30 text-xs text-[#F23F43]">
              {error}
            </div>
          )}
          {savedBanner && (
            <div className="p-3 rounded-lg bg-[#23A55A]/15 border border-[#23A55A]/30 text-xs text-[#23A55A]">
              {savedBanner}
            </div>
          )}

          {tab === 'members' && (
            <div className="divide-y divide-white/5 border border-white/10 rounded-xl bg-[#2B2D31] overflow-hidden">
              {members.map((m) => {
                const p = profiles.get(m.uid);
                const name = p?.displayName || m.uid;
                const level = p?.level ?? 1;
                const xp = p?.xp ?? 0;
                const isSelf = m.uid === currentUid;

                return (
                  <div
                    key={m.uid}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar src={p?.avatarUrl} name={name} size="sm" status={p?.status || 'offline'} statusBg="border-[#2B2D31]" />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-white truncate flex items-center gap-1.5">
                          <span>{name}</span>
                          {m.role === 'owner' && <Crown className="w-3.5 h-3.5 text-[#F0B232]" />}
                          {m.role === 'mod' && <Shield className="w-3.5 h-3.5 text-[#5865F2]" />}
                        </div>
                        <div className="text-xs font-mono text-[#949BA4]">
                          Lv {level} · {xp} XP
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {isAppOwner && p && (
                        <div className="flex items-center gap-1 bg-[#1E1F22] rounded-md p-0.5 border border-white/10">
                          <button
                            type="button"
                            disabled={busy === m.uid || level <= 1}
                            onClick={() => handleLevelAdjust(p, -1)}
                            title="Decrease Level"
                            className="px-2 py-1 text-xs font-mono text-[#B5BAC1] hover:text-white disabled:opacity-40 cursor-pointer"
                          >
                            -1
                          </button>
                          <span className="px-1.5 text-xs font-mono text-white">Lv {level}</span>
                          <button
                            type="button"
                            disabled={busy === m.uid}
                            onClick={() => handleLevelAdjust(p, 1)}
                            title="Increase Level"
                            className="px-2 py-1 text-xs font-mono text-[#B5BAC1] hover:text-white disabled:opacity-40 cursor-pointer"
                          >
                            +1
                          </button>
                        </div>
                      )}

                      {!isSelf && (
                        <>
                          <select
                            aria-label={`Role for ${name}`}
                            value={m.role}
                            disabled={busy === m.uid}
                            onChange={(e) => handleRoleChange(m.uid, e.target.value as ServerRole)}
                            className="px-2.5 py-1.5 rounded-md bg-[#1E1F22] text-xs text-white border border-white/10 focus:outline-none focus:border-[#5865F2]"
                          >
                            <option value="member">Member</option>
                            <option value="mod">Moderator</option>
                            <option value="owner">Co-Owner</option>
                          </select>

                          <button
                            type="button"
                            disabled={busy === m.uid}
                            onClick={() => handleKick(m.uid)}
                            title="Remove from Server"
                            className="p-1.5 rounded-md bg-[#1E1F22] hover:bg-[#F23F43] text-[#B5BAC1] hover:text-white transition-colors cursor-pointer"
                          >
                            <UserMinus className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'apps' && (
            <div className="space-y-3">
              {sortedApps.length === 0 ? (
                <div className="p-8 rounded-xl bg-[#2B2D31] border border-white/10 text-center text-sm text-[#949BA4]">
                  No moderator applications yet.
                </div>
              ) : (
                <div className="divide-y divide-white/5 border border-white/10 rounded-xl bg-[#2B2D31] overflow-hidden">
                  {sortedApps.map((app) => (
                    <div key={app.uid} className="p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar src={app.avatarUrl} name={app.displayName} size="sm" />
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-white truncate">
                              {app.displayName}
                            </div>
                            <div className="text-xs font-mono text-[#949BA4] truncate">
                              @{app.username} ·{' '}
                              <span
                                className={
                                  app.status === 'accepted'
                                    ? 'text-[#23A55A]'
                                    : app.status === 'rejected'
                                    ? 'text-[#F23F43]'
                                    : 'text-[#F0B232]'
                                }
                              >
                                {app.status.toUpperCase()}
                              </span>
                            </div>
                          </div>
                        </div>

                        {app.status === 'pending' && (
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={busy === app.uid}
                              onClick={() => handleReviewApp(app.uid, 'accepted')}
                              className="px-3 py-1.5 rounded-md bg-[#23A55A] hover:bg-[#1E8E4C] disabled:opacity-50 text-xs font-medium text-white transition-colors cursor-pointer"
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              disabled={busy === app.uid}
                              onClick={() => handleReviewApp(app.uid, 'rejected')}
                              className="px-3 py-1.5 rounded-md bg-[#1E1F22] hover:bg-[#F23F43] disabled:opacity-50 text-xs font-medium text-[#B5BAC1] hover:text-white transition-colors cursor-pointer"
                            >
                              Decline
                            </button>
                          </div>
                        )}
                      </div>

                      <p className="text-sm text-[#DBDEE1] leading-relaxed">{app.reason}</p>
                      {app.experience && (
                        <p className="text-xs text-[#949BA4]">
                          Experience: {app.experience}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'channels' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#949BA4]">
                  Manage text &amp; voice rooms in {server.name}.
                </span>
                <button
                  type="button"
                  disabled={busy === 'seed-channels'}
                  onClick={handleRestorePremadeChannels}
                  className="px-3 py-1.5 rounded-md bg-[#5865F2] hover:bg-[#4752C4] disabled:opacity-50 text-xs font-medium text-white transition-colors cursor-pointer"
                >
                  {busy === 'seed-channels' ? 'Restoring...' : 'Restore Premade Channels'}
                </button>
              </div>
              <div className="divide-y divide-white/5 border border-white/10 rounded-xl bg-[#2B2D31] overflow-hidden">
                {channels.map((ch) => (
                  <div
                    key={ch.id}
                    className="flex items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {ch.type === 'voice' ? (
                        <Volume2 className="w-4 h-4 text-[#949BA4] shrink-0" />
                      ) : (
                        <Hash className="w-4 h-4 text-[#949BA4] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-white truncate">{ch.name}</div>
                        {ch.topic && (
                          <div className="text-xs text-[#949BA4] truncate">{ch.topic}</div>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy === ch.id || channels.length <= 1}
                      onClick={() => handleDeleteChannel(ch.id)}
                      title="Delete Channel"
                      className="p-1.5 rounded-md bg-[#1E1F22] hover:bg-[#F23F43] text-[#B5BAC1] hover:text-white disabled:opacity-40 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'server' && (
            <form onSubmit={handleSaveServer} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#B5BAC1]">Server Name</label>
                <input
                  type="text"
                  required
                  maxLength={LIMITS.SERVER_NAME_MAX}
                  value={serverName}
                  onChange={(e) => setServerName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#1E1F22] text-sm text-white border border-white/10 focus:outline-none focus:border-[#5865F2]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#B5BAC1]">Icon URL</label>
                <input
                  type="text"
                  maxLength={LIMITS.AVATAR_URL_MAX}
                  value={serverIcon}
                  onChange={(e) => setServerIcon(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#1E1F22] text-sm text-white border border-white/10 focus:outline-none focus:border-[#5865F2]"
                />
              </div>

              <label className="flex items-center justify-between p-3 rounded-lg bg-[#2B2D31] cursor-pointer">
                <div>
                  <span className="block text-sm font-medium text-white">Public Server</span>
                  <span className="block text-xs text-[#949BA4]">
                    Visible in public discovery
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                  className="w-4 h-4 accent-[#5865F2]"
                />
              </label>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={busy === 'server'}
                  className="px-4 py-2 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] disabled:opacity-60 text-sm font-medium text-white transition-colors cursor-pointer"
                >
                  {busy === 'server' ? 'Saving...' : 'Save Server'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

interface ModApplicationModalProps {
  serverId: string;
  serverName: string;
  profile: Profile;
  existingApp: ModApplication | null;
  onClose: () => void;
}

export function ModApplicationModal({
  serverId,
  serverName,
  profile,
  existingApp,
  onClose,
}: ModApplicationModalProps) {
  const [reason, setReason] = useState(existingApp?.reason || '');
  const [experience, setExperience] = useState(existingApp?.experience || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const isPending = existingApp?.status === 'pending' || submitted;
  const isAccepted = existingApp?.status === 'accepted';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await submitModApplication(serverId, profile, reason, experience);
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit application.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#313338] border border-white/10 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-[#5865F2]" />
            <h2 className="font-display text-lg font-semibold text-white">
              Apply for Moderator
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[#B5BAC1] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {isAccepted ? (
            <div className="p-4 rounded-xl bg-[#23A55A]/15 border border-[#23A55A]/30 space-y-1">
              <div className="text-sm font-semibold text-[#23A55A]">Application Accepted</div>
              <p className="text-xs text-[#DBDEE1]">
                You are already a Moderator in {serverName}.
              </p>
            </div>
          ) : isPending ? (
            <div className="p-4 rounded-xl bg-[#F0B232]/15 border border-[#F0B232]/30 space-y-1.5">
              <div className="text-sm font-semibold text-[#F0B232]">Application Pending Review</div>
              <p className="text-xs text-[#DBDEE1]">
                Your application for {serverName} has been sent to the owner. You will get Moderator tools once accepted.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {existingApp?.status === 'rejected' && (
                <div className="p-3 rounded-lg bg-[#F23F43]/15 border border-[#F23F43]/30 text-xs text-[#F23F43]">
                  Your previous application was declined. You can update it and re-apply below.
                </div>
              )}

              {error && (
                <div className="p-3 rounded-lg bg-[#F23F43]/15 border border-[#F23F43]/30 text-xs text-[#F23F43]">
                  {error}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#B5BAC1]">
                  Why do you want to be a Moderator in {serverName}?
                </label>
                <textarea
                  required
                  rows={4}
                  minLength={LIMITS.MOD_REASON_MIN}
                  maxLength={LIMITS.MOD_REASON_MAX}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Share how you'll help keep chats friendly and welcoming..."
                  className="w-full px-3 py-2 rounded-lg bg-[#1E1F22] text-sm text-white placeholder-[#80848E] border border-white/10 focus:outline-none focus:border-[#5865F2] resize-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#B5BAC1]">
                  Past Experience (optional)
                </label>
                <input
                  type="text"
                  maxLength={LIMITS.MOD_EXPERIENCE_MAX}
                  value={experience}
                  onChange={(e) => setExperience(e.target.value)}
                  placeholder="Community servers, clubs, or group chats..."
                  className="w-full px-3 py-2 rounded-lg bg-[#1E1F22] text-sm text-white placeholder-[#80848E] border border-white/10 focus:outline-none focus:border-[#5865F2]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-medium text-[#B5BAC1] hover:text-white transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 py-2 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] disabled:opacity-60 text-sm font-medium text-white transition-colors cursor-pointer"
                >
                  {loading ? 'Submitting...' : 'Submit Application'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

