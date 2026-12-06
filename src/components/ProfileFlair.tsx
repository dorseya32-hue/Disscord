import { Crown, MessageSquare, PhoneCall, Shield, Sparkles, Video, X } from 'lucide-react';
import {
  BANNER_THEMES,
  CLAN_COLOR_STYLES,
  getXpProgress,
  PRESTIGE_TIERS,
  type BannerThemeId,
  type ClanColorId,
  type Profile,
  type ServerRole,
} from '../types/disscord';
import { Avatar } from './Avatar';

export function getBannerGradient(theme?: BannerThemeId): string {
  return (
    BANNER_THEMES.find((b) => b.id === theme)?.gradientClass ||
    BANNER_THEMES[0].gradientClass
  );
}

export function PrestigeBadge({
  prestige,
  showLabel = false,
}: {
  prestige?: number;
  showLabel?: boolean;
}) {
  if (!prestige || prestige <= 0) return null;
  const info = PRESTIGE_TIERS.find((p) => p.tier === prestige);
  if (!info) return null;
  return (
    <span
      title={`Prestige ${info.label}`}
      className={`inline-flex items-center gap-0.5 text-[11px] font-mono font-semibold shrink-0 ${info.colorClass}`}
    >
      <Sparkles className="w-3 h-3" />
      <span>{showLabel ? info.label : info.roman}</span>
    </span>
  );
}

export function ClanBadge({
  tag,
  color = 'blurple',
}: {
  tag?: string;
  color?: ClanColorId;
}) {
  if (!tag) return null;
  const style = CLAN_COLOR_STYLES[color] || CLAN_COLOR_STYLES.blurple;
  return (
    <span
      title={`Clan [${tag}]`}
      className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold border leading-none shrink-0 ${style}`}
    >
      {tag}
    </span>
  );
}

interface ProfileCardModalProps {
  target: Profile;
  role?: ServerRole;
  isSelf: boolean;
  onClose: () => void;
  onEditProfile: () => void;
  onStartDm: (mode: 'none' | 'voice' | 'video') => void;
}

export function ProfileCardModal({
  target,
  role,
  isSelf,
  onClose,
  onEditProfile,
  onStartDm,
}: ProfileCardModalProps) {
  const prog = getXpProgress(target.xp ?? 0);
  const bannerClass = getBannerGradient(target.bannerTheme);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm bg-[#232428] border border-white/10 rounded-xl overflow-hidden shadow-xl"
      >
        <div className={`h-24 relative ${bannerClass}`}>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile"
            className="absolute top-3 right-3 p-1.5 rounded-lg bg-black/40 text-white/80 hover:text-white hover:bg-black/60 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pb-5">
          <div className="-mt-10 mb-3 flex items-end justify-between">
            <Avatar
              src={target.avatarUrl}
              name={target.displayName}
              size="xl"
              status={target.status}
              statusBg="border-[#232428]"
              frame={target.avatarFrame}
            />
            {isSelf ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditProfile();
                }}
                className="px-3 py-1.5 rounded-md bg-[#383A40] hover:bg-[#404249] text-xs font-medium text-white transition-colors cursor-pointer"
              >
                Customize Profile
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onStartDm('none');
                  }}
                  title="Private Message"
                  className="p-2 rounded-md bg-[#383A40] hover:bg-[#5865F2] text-white transition-colors cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onStartDm('voice');
                  }}
                  title="Voice Call"
                  className="p-2 rounded-md bg-[#383A40] hover:bg-[#23A55A] text-white transition-colors cursor-pointer"
                >
                  <PhoneCall className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onStartDm('video');
                  }}
                  title="Video Chat"
                  className="p-2 rounded-md bg-[#5865F2] hover:bg-[#4752C4] text-white transition-colors cursor-pointer"
                >
                  <Video className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          <div className="p-4 rounded-xl bg-[#1E1F22] space-y-3">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-display text-lg font-bold text-white">
                  {target.displayName}
                </h3>
                <ClanBadge tag={target.clanTag} color={target.clanColor} />
                <PrestigeBadge prestige={target.prestige} showLabel />
                {role === 'owner' && <Crown className="w-4 h-4 text-[#F0B232]" />}
                {role === 'mod' && <Shield className="w-4 h-4 text-[#5865F2]" />}
              </div>
              <div className="text-xs font-mono text-[#949BA4]">
                @{target.username}
                {target.profileTitle ? ` · ${target.profileTitle}` : ''}
              </div>
            </div>

            {target.bio && (
              <p className="text-xs text-[#DBDEE1] leading-relaxed border-t border-white/10 pt-2.5">
                {target.bio}
              </p>
            )}

            <div className="border-t border-white/10 pt-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-mono text-[#B5BAC1]">
                <span>Level {prog.level}</span>
                <span>
                  {prog.current} / {prog.target} XP
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[#2B2D31] overflow-hidden">
                <div
                  className="h-full bg-[#5865F2] rounded-full transition-all"
                  style={{ width: `${Math.round((prog.current / prog.target) * 100)}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
