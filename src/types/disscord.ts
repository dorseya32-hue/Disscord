export type UserStatus = 'online' | 'idle' | 'dnd' | 'offline';
export type ServerRole = 'owner' | 'mod' | 'member';

export const OWNER_EMAIL = 'dorseya32@lakesideschool.org';

export type AvatarFrameId = 'none' | 'blurple' | 'emerald' | 'amber' | 'crimson' | 'prism';
export type BannerThemeId = 'slate' | 'indigo' | 'emerald' | 'sunset' | 'crimson' | 'aurora';
export type ClanColorId = 'none' | 'blurple' | 'emerald' | 'amber' | 'crimson' | 'violet' | 'cyan';

export interface Profile {
  uid: string;
  displayName: string;
  username: string;
  avatarUrl: string;
  status: UserStatus;
  bio: string;
  xp?: number;
  level?: number;
  prestige?: number;
  clanTag?: string;
  clanColor?: ClanColorId;
  avatarFrame?: AvatarFrameId;
  bannerTheme?: BannerThemeId;
  profileTitle?: string;
  updatedAt?: unknown;
}

export interface ServerMember {
  uid: string;
  role: ServerRole;
  inviteCode: string;
  joinedAt?: unknown;
}

export type ModApplicationStatus = 'pending' | 'accepted' | 'rejected';

export interface ModApplication {
  uid: string;
  displayName: string;
  username: string;
  avatarUrl: string;
  reason: string;
  experience: string;
  status: ModApplicationStatus;
  createdAt?: unknown;
  reviewedAt?: unknown;
}

export interface JoinedServer {
  serverId: string;
  name: string;
  iconUrl: string;
  joinedAt?: unknown;
}

export interface Server {
  id: string;
  name: string;
  iconUrl: string;
  ownerId: string;
  inviteCode: string;
  isPublic: boolean;
  createdAt?: unknown;
}

export interface Channel {
  id: string;
  name: string;
  type: 'text' | 'voice';
  topic: string;
  position: number;
  createdBy: string;
  createdAt?: unknown;
}

export interface ChatMessage {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar: string;
  content: string;
  reactions: Record<string, string[]>;
  editedAt?: unknown;
  createdAt?: unknown;
}

export interface VoiceParticipant {
  uid: string;
  displayName: string;
  avatarUrl: string;
  isMuted: boolean;
  isDeafened: boolean;
  isCameraOn: boolean;
  isScreenSharing: boolean;
  joinedAt?: unknown;
}

export interface DmThread {
  id: string;
  participantA: string;
  participantB: string;
  participantIds: string[];
  lastMessagePreview: string;
  lastMessageAt?: unknown;
}

export const LIMITS = {
  DISPLAY_NAME_MAX: 32,
  USERNAME_MIN: 2,
  USERNAME_MAX: 32,
  BIO_MAX: 160,
  SERVER_NAME_MAX: 50,
  CHANNEL_NAME_MAX: 40,
  TOPIC_MAX: 120,
  MESSAGE_MAX: 2000,
  INVITE_MIN: 4,
  INVITE_MAX: 16,
  AVATAR_URL_MAX: 500,
  MAX_REACTIONS: 20,
  MAX_XP: 1000000,
  MAX_LEVEL: 1000,
  MOD_REASON_MIN: 10,
  MOD_REASON_MAX: 500,
  MOD_EXPERIENCE_MAX: 300,
  CLAN_TAG_MIN: 2,
  CLAN_TAG_MAX: 5,
  PROFILE_TITLE_MAX: 24,
} as const;

export const XP_PER_MESSAGE = 20;
export const XP_PER_LEVEL = 100;
export const PROFILE_TITLE_UNLOCK_LEVEL = 6;
export const CUSTOM_CLAN_UNLOCK_LEVEL = 10;

export const PRESTIGE_TIERS = [
  { tier: 0, roman: '', label: 'None', minLevel: 1, colorClass: 'text-[#949BA4]' },
  { tier: 1, roman: 'I', label: 'Bronze I', minLevel: 5, colorClass: 'text-[#D9824C]' },
  { tier: 2, roman: 'II', label: 'Silver II', minLevel: 10, colorClass: 'text-[#CBD5E1]' },
  { tier: 3, roman: 'III', label: 'Gold III', minLevel: 15, colorClass: 'text-[#F0B232]' },
  { tier: 4, roman: 'IV', label: 'Obsidian IV', minLevel: 20, colorClass: 'text-[#A855F7]' },
  { tier: 5, roman: 'V', label: 'Mythic V', minLevel: 25, colorClass: 'text-[#38BDF8]' },
] as const;

export const CLAN_PRESETS: Array<{
  tag: string;
  name: string;
  color: ClanColorId;
  minLevel: number;
}> = [
  { tag: '', name: 'No Clan', color: 'none', minLevel: 1 },
  { tag: 'CHIL', name: 'Chill Squad', color: 'emerald', minLevel: 2 },
  { tag: 'BYTE', name: 'Byte Club', color: 'blurple', minLevel: 3 },
  { tag: 'LUNA', name: 'Luna Pact', color: 'violet', minLevel: 5 },
  { tag: 'NOVA', name: 'Nova Core', color: 'amber', minLevel: 8 },
  { tag: 'APEX', name: 'Apex Order', color: 'crimson', minLevel: 12 },
  { tag: 'VOID', name: 'Voidwalkers', color: 'cyan', minLevel: 15 },
];

export const CLAN_COLOR_STYLES: Record<ClanColorId, string> = {
  none: 'text-[#949BA4] border-white/15 bg-[#1E1F22]',
  blurple: 'text-[#8EA1E1] border-[#5865F2]/50 bg-[#5865F2]/15',
  emerald: 'text-[#3DD68C] border-[#23A55A]/50 bg-[#23A55A]/15',
  amber: 'text-[#F0B232] border-[#F0B232]/50 bg-[#F0B232]/15',
  crimson: 'text-[#FF6B6E] border-[#F23F43]/50 bg-[#F23F43]/15',
  violet: 'text-[#C084FC] border-[#A855F7]/50 bg-[#A855F7]/15',
  cyan: 'text-[#38BDF8] border-[#38BDF8]/50 bg-[#38BDF8]/15',
};

export const AVATAR_FRAMES: Array<{
  id: AvatarFrameId;
  label: string;
  minLevel: number;
  ringClass: string;
}> = [
  { id: 'none', label: 'Default', minLevel: 1, ringClass: '' },
  {
    id: 'blurple',
    label: 'Blurple Ring',
    minLevel: 2,
    ringClass: 'ring-2 ring-[#5865F2] ring-offset-2 ring-offset-[#2B2D31]',
  },
  {
    id: 'emerald',
    label: 'Cyber Emerald',
    minLevel: 4,
    ringClass: 'ring-2 ring-[#23A55A] ring-offset-2 ring-offset-[#2B2D31]',
  },
  {
    id: 'amber',
    label: 'Solar Gold',
    minLevel: 7,
    ringClass: 'ring-2 ring-[#F0B232] ring-offset-2 ring-offset-[#2B2D31]',
  },
  {
    id: 'crimson',
    label: 'Inferno Red',
    minLevel: 10,
    ringClass: 'ring-2 ring-[#F23F43] ring-offset-2 ring-offset-[#2B2D31]',
  },
  {
    id: 'prism',
    label: 'Prism Halo',
    minLevel: 15,
    ringClass:
      'ring-2 ring-[#38BDF8] ring-offset-2 ring-offset-[#2B2D31] shadow-[0_0_12px_rgba(56,189,248,0.55)]',
  },
];

export const BANNER_THEMES: Array<{
  id: BannerThemeId;
  label: string;
  minLevel: number;
  gradientClass: string;
}> = [
  {
    id: 'slate',
    label: 'Classic Slate',
    minLevel: 1,
    gradientClass: 'bg-gradient-to-r from-[#232428] to-[#2B2D31]',
  },
  {
    id: 'indigo',
    label: 'Midnight Blurple',
    minLevel: 2,
    gradientClass: 'bg-gradient-to-r from-[#3B44A8] via-[#5865F2] to-[#313338]',
  },
  {
    id: 'emerald',
    label: 'Cyber Forest',
    minLevel: 4,
    gradientClass: 'bg-gradient-to-r from-[#14532D] via-[#23A55A] to-[#1E293B]',
  },
  {
    id: 'sunset',
    label: 'Amber Dusk',
    minLevel: 6,
    gradientClass: 'bg-gradient-to-r from-[#7C2D12] via-[#D97706] to-[#F0B232]',
  },
  {
    id: 'crimson',
    label: 'Crimson Pulse',
    minLevel: 9,
    gradientClass: 'bg-gradient-to-r from-[#7F1D1D] via-[#DC2626] to-[#3B0764]',
  },
  {
    id: 'aurora',
    label: 'Aurora Prism',
    minLevel: 12,
    gradientClass: 'bg-gradient-to-r from-[#0EA5E9] via-[#6366F1] to-[#A855F7]',
  },
];

export function isCosmeticUnlocked(
  minLevel: number,
  userLevel = 1,
  isOwner = false
): boolean {
  if (isOwner) return true;
  return userLevel >= minLevel;
}

export function calcLevel(xp = 0): number {
  const safeXp = Math.max(0, Math.min(LIMITS.MAX_XP, xp));
  return Math.min(LIMITS.MAX_LEVEL, Math.floor(safeXp / XP_PER_LEVEL) + 1);
}

export function getXpProgress(xp = 0): { level: number; current: number; target: number } {
  const safeXp = Math.max(0, xp);
  return {
    level: calcLevel(safeXp),
    current: safeXp % XP_PER_LEVEL,
    target: XP_PER_LEVEL,
  };
}

export const USERNAME_REGEX = /^[a-zA-Z0-9_.]+$/;
export const INVITE_REGEX = /^[a-zA-Z0-9_-]+$/;
export const CLAN_TAG_REGEX = /^[A-Z0-9]{2,5}$/;

export const ASSETS = {
  DISSCORD_EMBLEM: '/src/assets/images/disscord_emblem_1796437292155.jpg',
  LOUNGE_ICON: '/src/assets/images/server_lounge_icon_1796437292653.jpg',
  PRESET_AVATARS: [
    {
      label: 'Astro',
      url: '/src/assets/images/avatar_astro_1796437292273.jpg',
    },
    {
      label: 'Scholar Cat',
      url: '/src/assets/images/avatar_cat_1796437293591.jpg',
    },
    {
      label: 'Producer',
      url: '/src/assets/images/avatar_visor_1796437302386.jpg',
    },
    {
      label: 'Disscord',
      url: '/src/assets/images/disscord_emblem_1796437292155.jpg',
    },
  ],
} as const;

export const QUICK_EMOJIS = ['👍', '😂', '🔥', '❤️', '👀', '🎉', '💀', '✨'];
