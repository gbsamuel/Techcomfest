import React from 'react';

export type CardVariant = 'cream' | 'calm' | 'hero' | 'surface';

export interface CardProps extends React.HTMLAttributes<HTMLElement> {
  variant?: CardVariant;
  as?: 'section' | 'div' | 'article';
}

const VARIANT_CLASSES: Record<CardVariant, string> = {
  cream: 'border border-[#E2DDD2] bg-[#F4EFE6] text-[#17231E] shadow-sm',
  calm: 'border border-[#BBD4E8] bg-[#EAF3FA] text-[#163C59] shadow-sm',
  hero: 'bg-hero-grain text-[#FAF7F2] shadow-md',
  surface: 'border border-[#E5DFD3] bg-white text-[#17231E] shadow-sm',
};

export function Card({
  variant = 'cream',
  as = 'section',
  className = '',
  children,
  ...rest
}: CardProps) {
  const Tag = as;
  return (
    <Tag
      className={[
        'rounded-3xl p-6',
        VARIANT_CLASSES[variant],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {children}
    </Tag>
  );
}
