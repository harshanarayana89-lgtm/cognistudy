import React from 'react';

interface CogniLogoProps {
  size?: 'sm' | 'md' | 'lg';
  subtitle?: string;
}

export const CogniLogo: React.FC<CogniLogoProps> = ({ size = 'md', subtitle }) => {
  const heightClass =
    size === 'lg' ? 'h-11' : size === 'sm' ? 'h-7' : 'h-9';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <img
        src={`${import.meta.env.BASE_URL}cogni-logo.png`}
        alt="cogni"
        className={`${heightClass} w-auto object-contain mix-blend-screen`}
      />
      {subtitle && (
        <span className="hidden rounded-md border border-[#262934] bg-[#1A1D26] px-2 py-0.5 text-[11px] font-semibold text-zinc-300 sm:inline-block">
          {subtitle}
        </span>
      )}
    </div>
  );
};
