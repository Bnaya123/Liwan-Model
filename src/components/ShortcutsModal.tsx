import { Keyboard, X } from 'lucide-react';
import { STUDIO_COPY } from '../data/i18n';
import type { Language } from '../types/liwan';

interface ShortcutsModalProps {
  lang: Language;
  onClose: () => void;
}

export function ShortcutsModal({ lang, onClose }: ShortcutsModalProps) {
  const t = STUDIO_COPY[lang].shortcuts;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#181b20]/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.ariaLabel}
    >
      <div className="w-full max-w-xl bg-[#faf8f4] border border-[#181b20]/16 rounded-[2px] shadow-2xl overflow-hidden studio-surface">
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[#181b20]/12">
          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-[#b85d38]" />
            <h2 className="font-display text-xl font-bold text-[#181b20]">{t.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#5a606a] hover:text-[#181b20] cursor-pointer"
            aria-label={t.closeAria}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto studio-scroll">
          {t.groups.map((group) => (
            <div key={group.title} className="space-y-2">
              <h3 className="text-xs font-semibold text-[#181b20] tracking-wide">{group.title}</h3>
              <div className="divide-y divide-[#181b20]/8 border border-[#181b20]/10 bg-white rounded-[2px]">
                {group.items.map((item) => (
                  <div
                    key={item.keys}
                    className="flex items-center justify-between gap-4 px-3.5 py-2 text-xs"
                  >
                    <span className="text-[#4a505a]">{item.desc}</span>
                    <kbd
                      dir="ltr"
                      className="font-mono-tabular text-[11px] font-semibold text-[#181b20] bg-[#f4f1ea] border border-[#181b20]/18 px-2 py-0.5 rounded-[2px] whitespace-nowrap shrink-0"
                    >
                      {item.keys}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
