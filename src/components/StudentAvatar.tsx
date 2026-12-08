import React from 'react';

export const PRESET_AVATARS: Array<{ id: string; label: string; bg: string; emoji: string }> = [
  { id: 'preset:owl', label: 'Night Scholar', bg: 'from-indigo-500 to-purple-600', emoji: '🦉' },
  { id: 'preset:dna', label: 'Bio Explorer', bg: 'from-emerald-500 to-teal-600', emoji: '🧬' },
  { id: 'preset:rocket', label: 'Physics Ace', bg: 'from-sky-500 to-indigo-600', emoji: '🚀' },
  { id: 'preset:atom', label: 'Chem Whiz', bg: 'from-amber-500 to-orange-600', emoji: '⚛️' },
  { id: 'preset:crown', label: 'Topper Crown', bg: 'from-yellow-500 to-amber-600', emoji: '👑' },
  { id: 'preset:tiger', label: 'Exam Fighter', bg: 'from-rose-500 to-pink-600', emoji: '🐯' },
  { id: 'preset:brain', label: 'Concept Master', bg: 'from-cyan-500 to-blue-600', emoji: '🧠' },
  { id: 'preset:bolt', label: '5s Speedster', bg: 'from-violet-500 to-fuchsia-600', emoji: '⚡' },
];

interface StudentAvatarProps {
  name: string;
  avatarUrl?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-14 w-14 text-lg',
  xl: 'h-20 w-20 text-2xl',
};

const COLOR_PALETTE = [
  'from-indigo-500 to-cyan-500',
  'from-emerald-500 to-teal-500',
  'from-rose-500 to-amber-500',
  'from-violet-500 to-indigo-500',
  'from-sky-500 to-blue-600',
];

export const StudentAvatar: React.FC<StudentAvatarProps> = ({
  name,
  avatarUrl,
  size = 'md',
  className = '',
}) => {
  const sizeClass = SIZE_MAP[size];

  if (avatarUrl && avatarUrl.startsWith('preset:')) {
    const preset = PRESET_AVATARS.find((p) => p.id === avatarUrl);
    if (preset) {
      return (
        <div
          className={`flex shrink-0 items-center justify-center rounded-full border-2 border-white/20 bg-gradient-to-br ${preset.bg} ${sizeClass} shadow-md ${className}`}
          title={name}
        >
          <span role="img" aria-label={preset.label}>
            {preset.emoji}
          </span>
        </div>
      );
    }
  }

  if (avatarUrl && (avatarUrl.startsWith('data:image/') || avatarUrl.startsWith('http'))) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        className={`shrink-0 rounded-full border-2 border-indigo-400/50 object-cover shadow-md ${sizeClass} ${className}`}
      />
    );
  }

  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('') || 'S';

  const paletteIdx =
    name.split('').reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % COLOR_PALETTE.length;

  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full border-2 border-white/15 bg-gradient-to-br ${COLOR_PALETTE[paletteIdx]} font-display font-bold text-white shadow-md ${sizeClass} ${className}`}
      title={name}
    >
      {initials}
    </div>
  );
};
