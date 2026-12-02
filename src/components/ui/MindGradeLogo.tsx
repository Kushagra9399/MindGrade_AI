import React from 'react';
import { cn } from '../../utils/cn';

interface MindGradeLogoProps {
  className?: string;
  iconSize?: number;
  showWordmark?: boolean;
  wordmarkClassName?: string;
}

export const MindGradeLogo: React.FC<MindGradeLogoProps> = ({
  className,
  iconSize = 84,
  showWordmark = true,
  wordmarkClassName,
}) => {
  const gradientId = React.useId();

  return (
    <div className={cn('inline-flex flex-col items-center select-none', className)}>
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="MindGrade Logo"
        className="drop-shadow-xs"
      >
        <defs>
          <linearGradient id={`${gradientId}-ring`} x1="10" y1="10" x2="90" y2="90" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#4F46E5" />
            <stop offset="55%" stopColor="#6D28D9" />
            <stop offset="100%" stopColor="#9333EA" />
          </linearGradient>
          <linearGradient id={`${gradientId}-check`} x1="36" y1="48" x2="66" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#4F46E5" />
            <stop offset="100%" stopColor="#6366F1" />
          </linearGradient>
        </defs>

        {/* Outer Gradient Ring */}
        <circle
          cx="50"
          cy="50"
          r="43"
          stroke={`url(#${gradientId}-ring)`}
          strokeWidth="4.4"
        />

        {/* Three Triangle Vertices (Nodes) */}
        <circle cx="32" cy="37" r="5.2" fill="#4F46E5" />
        <circle cx="68" cy="37" r="5.2" fill="#9333EA" />
        <circle cx="50" cy="69" r="5.2" fill="#4F46E5" />

        {/* Dashed Connecting Triangle */}
        <polygon
          points="32,37 68,37 50,69"
          stroke="#CBD5E1"
          strokeWidth="3.2"
          strokeDasharray="5 4"
          strokeLinejoin="round"
        />

        {/* Bold Rounded Checkmark */}
        <path
          d="M38.5 50L48 60L63.5 40"
          stroke={`url(#${gradientId}-check)`}
          strokeWidth="7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {showWordmark && (
        <span
          className={cn(
            'mt-3.5 text-3xl sm:text-4xl font-black tracking-tight leading-none bg-gradient-to-r from-[#4F46E5] via-[#6D28D9] to-[#9333EA] bg-clip-text text-transparent',
            wordmarkClassName
          )}
        >
          MindGrade
        </span>
      )}
    </div>
  );
};
