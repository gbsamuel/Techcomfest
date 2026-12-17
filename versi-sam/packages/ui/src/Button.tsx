import React from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';
export type ButtonTone = 'default' | 'accent' | 'calm';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  tone?: ButtonTone;
  fullWidth?: boolean;
  showArrow?: boolean;
}

function getButtonClasses(variant: ButtonVariant, tone: ButtonTone): string {
  if (variant === 'primary') {
    if (tone === 'accent') {
      return 'bg-[#F5B83D] text-[#123B2E] hover:bg-[#EAA928] active:bg-[#DF9E1F]';
    }
    if (tone === 'calm') {
      return 'bg-[#1D4F73] text-[#FAF7F2] hover:bg-[#163C59] active:bg-[#113048]';
    }
    return 'bg-[#123B2E] text-[#FAF7F2] hover:bg-[#1B4E3E] active:bg-[#0D2C22]';
  }

  if (variant === 'secondary') {
    if (tone === 'calm') {
      return 'border border-[#1D4F73] bg-white text-[#163C59] hover:bg-[#EAF3FA]';
    }
    return 'border border-[#123B2E] bg-white text-[#123B2E] hover:bg-[#EFE9DD]';
  }

  // ghost
  if (tone === 'calm') {
    return 'bg-transparent text-[#163C59] hover:bg-[#EAF3FA]';
  }
  return 'bg-transparent text-[#123B2E] hover:bg-[#EAE3D5]';
}

export function Button({
  variant = 'primary',
  tone = 'default',
  fullWidth = false,
  showArrow = false,
  className = '',
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={[
        'inline-flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-full px-6 py-3 text-base font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123B2E] disabled:cursor-not-allowed disabled:opacity-55',
        getButtonClasses(variant, tone),
        fullWidth ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      <span>{children}</span>
      {showArrow && (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.2}
          className="h-5 w-5 shrink-0"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
        </svg>
      )}
    </button>
  );
}
