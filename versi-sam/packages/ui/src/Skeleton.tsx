import React from 'react';

export interface SkeletonProps {
  className?: string;
  label?: string;
}

export function Skeleton({
  className = 'h-6 w-full',
  label = 'Memuat data...',
}: SkeletonProps) {
  return (
    <div
      role="status"
      aria-label={label}
      className={[
        'rounded-2xl bg-[#E5DFD3] motion-safe:animate-pulse',
        className,
      ].join(' ')}
    />
  );
}
