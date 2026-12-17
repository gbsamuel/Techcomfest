import React from 'react';

export interface PlaceholderPageProps {
  title: string;
  description: string;
  stageNote: string;
}

export function PlaceholderPage({ title, description, stageNote }: PlaceholderPageProps) {
  return (
    <section className="rounded-3xl border border-[#E5DFD3] bg-[#F4EFE6] p-6 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-[#395B4E]">
        {stageNote}
      </p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#123B2E]">
        {title}
      </h1>
      <p className="mt-3 text-base leading-relaxed text-[#2C3A34]">
        {description}
      </p>
    </section>
  );
}
