'use client';

import React, { useState } from 'react';

export interface AccordionItem {
  id: string;
  title: string;
  content: React.ReactNode;
}

export interface AccordionProps {
  items: AccordionItem[];
  defaultOpenId?: string | null;
}

export function Accordion({ items, defaultOpenId = null }: AccordionProps) {
  const [openId, setOpenId] = useState<string | null>(defaultOpenId);

  return (
    <div className="divide-y divide-[#DFD8CA] rounded-3xl border border-[#E2DDD2] bg-[#F4EFE6]">
      {items.map((item) => {
        const isOpen = openId === item.id;
        return (
          <div key={item.id}>
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpenId(isOpen ? null : item.id)}
              className="flex min-h-14 w-full items-center justify-between gap-4 px-5 py-4 text-left text-base font-bold text-[#123B2E] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#123B2E]"
            >
              <span>{item.title}</span>
              <span className="text-sm font-semibold text-[#42524B]" aria-hidden="true">
                {isOpen ? 'Tutup −' : 'Buka +'}
              </span>
            </button>
            {isOpen && (
              <div className="px-5 pb-5 text-base leading-relaxed text-[#2C3A34]">
                {item.content}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
