import { useState } from 'react';
import {
  AVATAR_FRAMES,
  type AvatarFrameId,
  type UserStatus,
} from '../types/disscord';

interface AvatarProps {
  src?: string;
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  status?: UserStatus;
  statusBg?: string;
  frame?: AvatarFrameId;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-14 h-14 text-lg',
  xl: 'w-20 h-20 text-2xl',
};

const STATUS_COLORS: Record<UserStatus, string> = {
  online: 'bg-[#23A55A]',
  idle: 'bg-[#F0B232]',
  dnd: 'bg-[#F23F43]',
  offline: 'bg-[#80848E]',
};

const DOT_SIZES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'w-2 h-2 border',
  sm: 'w-2.5 h-2.5 border-2',
  md: 'w-3 h-3 border-2',
  lg: 'w-4 h-4 border-[3px]',
  xl: 'w-5 h-5 border-[3px]',
};

export function Avatar({
  src,
  name,
  size = 'md',
  status,
  statusBg = 'border-[#2B2D31]',
  frame = 'none',
  className = '',
}: AvatarProps) {
  const [failed, setFailed] = useState(false);

  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('') || '?';

  const frameClass =
    AVATAR_FRAMES.find((f) => f.id === frame)?.ringClass || '';

  return (
    <div className={`relative inline-flex shrink-0 select-none ${className}`}>
      <div
        className={`${SIZE_CLASSES[size]} ${frameClass} rounded-full overflow-hidden bg-[#5865F2] flex items-center justify-center font-display font-semibold text-white`}
      >
        {src && !failed ? (
          <img
            src={src}
            alt={name}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <span>{initials}</span>
        )}
      </div>
      {status && (
        <span
          aria-label={`Status: ${status}`}
          title={
            status === 'dnd'
              ? 'Do Not Disturb'
              : status.charAt(0).toUpperCase() + status.slice(1)
          }
          className={`absolute -bottom-0.5 -right-0.5 rounded-full ${DOT_SIZES[size]} ${STATUS_COLORS[status]} ${statusBg}`}
        />
      )}
    </div>
  );
}
