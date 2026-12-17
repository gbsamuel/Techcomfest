import React from 'react';

export interface EmptyStateProps {
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center rounded-3xl border border-dashed border-[#CFC7B8] bg-[#F4EFE6] px-6 py-10 text-center">
      <div
        className="flex h-14 w-14 items-center justify-center rounded-full bg-[#123B2E]/10 text-[#123B2E]"
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-7 w-7">
          <circle cx="12" cy="12" r="9" />
          <path strokeLinecap="round" d="M12 8v4l2.5 2.5" />
        </svg>
      </div>
      <h2 className="mt-4 text-lg font-bold text-[#123B2E]">{title}</h2>
      <p className="mt-1.5 max-w-md text-base text-[#42524B]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
