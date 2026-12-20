import { useState } from 'react';
import { BookOpen, FileText, X } from 'lucide-react';
import { STUDIO_COPY } from '../data/i18n';
import { GLOSSARY_ITEMS } from '../data/presets';
import type { Language } from '../types/liwan';

interface ResearchModalProps {
  lang: Language;
  onClose: () => void;
}

export function ResearchModal({ lang, onClose }: ResearchModalProps) {
  const [viewMode, setViewMode] = useState<'summary' | 'pdf'>('summary');
  const t = STUDIO_COPY[lang].research;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#181b20]/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.title}
    >
      <div className="w-full max-w-5xl bg-[#faf8f4] border border-[#181b20]/16 rounded-[2px] shadow-2xl overflow-hidden flex flex-col h-[86vh] studio-surface">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[#181b20]/10">
          <div>
            <h2 className="font-display text-xl font-bold text-[#181b20]">{t.title}</h2>
            <p className="text-xs text-[#636973] mt-0.5">{t.source}</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex bg-[#ece8df] p-0.5 rounded-[2px]">
              <button
                type="button"
                onClick={() => setViewMode('summary')}
                className={`flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-[2px] cursor-pointer whitespace-nowrap ${
                  viewMode === 'summary'
                    ? 'bg-[#181b20] text-[#faf8f4]'
                    : 'text-[#525862] hover:text-[#181b20]'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>{t.glossaryTab}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('pdf')}
                className={`flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-[2px] cursor-pointer whitespace-nowrap ${
                  viewMode === 'pdf'
                    ? 'bg-[#181b20] text-[#faf8f4]'
                    : 'text-[#525862] hover:text-[#181b20]'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{t.pdfTab}</span>
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-[#636973] hover:text-[#181b20] transition-colors cursor-pointer"
              aria-label={t.closeAria}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        {viewMode === 'summary' ? (
          <div className="p-6 overflow-y-auto studio-scroll space-y-6 flex-1">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <section className="space-y-2">
                <h3 className="font-display text-lg font-bold text-[#181b20]">
                  {t.contextHeading}
                </h3>
                <p className="text-sm text-[#4a505a] leading-relaxed">{t.contextBody}</p>
              </section>

              <section className="space-y-2">
                <h3 className="font-display text-lg font-bold text-[#181b20]">
                  {t.typologyHeading}
                </h3>
                <p className="text-sm text-[#4a505a] leading-relaxed">{t.typologyBody}</p>
              </section>
            </div>

            <section className="space-y-3 pt-4 border-t border-[#181b20]/10">
              <h3 className="font-display text-lg font-bold text-[#181b20]">
                {t.vocabularyHeading}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {GLOSSARY_ITEMS.map((item) => (
                  <div
                    key={item.translit}
                    className="p-3.5 bg-white border border-[#181b20]/12 rounded-[2px] space-y-1"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-semibold text-[#181b20]">{item.translit}</span>
                      <span className="text-xs text-[#8d4021] font-mono-tabular" dir="rtl">
                        {item.arabic}
                      </span>
                    </div>
                    <p className="text-xs text-[#545a64] leading-relaxed">
                      {lang === 'he' ? item.he : item.en}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        ) : (
          <div className="flex-1 bg-[#e8e4db]">
            <iframe
              src={`${import.meta.env.BASE_URL}assets/aistudio/IJARET_13_03_002_6e062718.pdf`}
              title={t.pdfTitle}
              className="w-full h-full border-0"
            />
          </div>
        )}
      </div>
    </div>
  );
}
