'use client';

import React, { useEffect } from 'react';

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
}

export function Sheet({
  open,
  onClose,
  title,
  description,
  children,
}: SheetProps) {
  useEffect(() => {
    if (!open) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#123B2E]/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheet-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full overflow-y-auto rounded-t-3xl border border-[#E2DDD2] bg-[#FAF7F2] p-6 shadow-xl sm:max-w-lg sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="sheet-title" className="text-xl font-bold text-[#123B2E]">
              {title}
            </h2>
            {description && (
              <p className="mt-1 text-base text-[#42524B]">{description}</p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-12 min-w-12 shrink-0 items-center justify-center rounded-full border border-[#CFC7B8] bg-white px-4 text-sm font-semibold text-[#123B2E] hover:bg-[#EFE9DD]"
          >
            Tutup
          </button>
        </div>

        <div className="mt-5">{children}</div>
      </div>
    </div>
  );
}
