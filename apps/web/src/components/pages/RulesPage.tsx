import React, { useState, useMemo, useEffect } from 'react';
import {
  ArrowLeft,
  Search,
  BookOpen,
  Lock,
  Share2,
  Check,
} from 'lucide-react';
import { Footer } from '@/components/layout/Footer';
import { fetchAuctionSpotlight } from '@/lib/api';
import {
  DEFAULT_RULES_BY_LEAGUE,
  RULES_LEAGUE_TABS,
  RulesContent,
  RulesLeagueId,
} from '@/lib/defaultRules';

interface RulesPageProps {
  onBackToHome: () => void;
  onRegisterClick?: () => void;
  onCheckPassClick?: () => void;
}

const renderRichText = (text: string) => {
  const parts = text.split(/(\*\*.*?\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-extrabold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
};

export const RulesPage: React.FC<RulesPageProps> = ({
  onBackToHome,
  onRegisterClick,
  onCheckPassClick,
}) => {
  const [rulesPublished, setRulesPublished] = useState<boolean>(true);
  const [customRules, setCustomRules] = useState<RulesContent | null>(null);
  const [selectedLeague, setSelectedLeague] = useState<RulesLeagueId>('main');
  const [searchQuery, setSearchQuery] = useState('');
  const [copied, setCopied] = useState(false);

  const isAdminPreview =
    typeof window !== 'undefined' && sessionStorage.getItem('rpl_admin_preview') === 'true';

  useEffect(() => {
    let active = true;
    const sync = () => {
      fetchAuctionSpotlight().then((res) => {
        if (!active) return;
        setRulesPublished(res.rulesPublished);
        if (res.rulesContent && Array.isArray(res.rulesContent.sections)) {
          setCustomRules(res.rulesContent as RulesContent);
        } else {
          setCustomRules(null);
        }
      });
    };
    sync();
    const timer = setInterval(sync, 5000);
    window.addEventListener('focus', sync);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('focus', sync);
    };
  }, []);

  const activeRules = useMemo<RulesContent>(() => {
    const fallback = DEFAULT_RULES_BY_LEAGUE[selectedLeague];
    if (!customRules) return fallback;
    if (customRules.leagues?.[selectedLeague]?.sections) {
      return customRules.leagues[selectedLeague] as RulesContent;
    }
    if (selectedLeague === 'main' && Array.isArray(customRules.sections)) {
      return customRules;
    }
    return fallback;
  }, [customRules, selectedLeague]);

  const filteredSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeRules.sections;
    return activeRules.sections.filter(
      (sec) =>
        sec.title.toLowerCase().includes(q) ||
        sec.bullets.some((b) => b.toLowerCase().includes(q)) ||
        (sec.example && sec.example.toLowerCase().includes(q))
    );
  }, [activeRules, searchQuery]);

  const handleShare = async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 selection:bg-amber-400 selection:text-slate-950 font-sans flex flex-col">
      {/* Sticky Navigation Header */}
      <header className="bg-white/95 backdrop-blur-md border-b border-slate-200 sticky top-0 z-40 shadow-2xs">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToHome}
            className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-700 hover:text-amber-600 transition-colors cursor-pointer group"
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
            <span>Back to Home</span>
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleShare}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Share'}</span>
            </button>
            <div className="flex items-center gap-2">
              <img
                src="/rpl-logo.png"
                alt="RPL Logo"
                className="h-6 w-auto object-contain drop-shadow-2xs"
              />
              <span className="hidden sm:inline text-xs font-black uppercase tracking-wider text-slate-900 font-display">
                Official Rules
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative bg-white border-b border-slate-200 py-10 sm:py-14 px-4 overflow-hidden">
        <div className="absolute top-0 right-1/4 w-96 h-96 rounded-full bg-amber-400/10 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/4 w-96 h-96 rounded-full bg-emerald-400/10 blur-3xl pointer-events-none" />

        <div className="max-w-4xl mx-auto text-center relative z-10">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold uppercase tracking-widest mb-3 shadow-2xs">
            <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
            <span>RPL CRICKET LEAGUE | SEASON 9</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold mb-3 tracking-tight font-display text-slate-900">
            Rules Made <span className="text-amber-600">Simple</span>
          </h1>

          <p className="text-slate-600 max-w-xl mx-auto text-xs sm:text-sm leading-relaxed font-medium">
            Short. Clear. Easy to follow on match day.
          </p>
        </div>
      </section>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6">
        {!rulesPublished && !isAdminPreview ? (
          <div className="p-10 sm:p-14 rounded-3xl bg-white border border-slate-200 text-center space-y-3 shadow-xs">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
              <Lock className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-extrabold text-slate-900 font-display">
              Official Rules Will Be Announced Soon
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
              The Organizing Committee is finalizing the Season 9 rulebook. Check back soon!
            </p>
          </div>
        ) : (
          <>
            {/* League Tabs */}
            <div className="flex flex-wrap items-center justify-center gap-2 p-1.5 rounded-2xl bg-white border border-slate-200 shadow-xs w-fit mx-auto">
              {RULES_LEAGUE_TABS.map((tab) => {
                const isActive = selectedLeague === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setSelectedLeague(tab.id);
                      setSearchQuery('');
                    }}
                    className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                      isActive
                        ? 'bg-slate-900 text-amber-400 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* 5-Stat Summary Bar */}
            {activeRules.summaryStats && activeRules.summaryStats.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {activeRules.summaryStats.map((st, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-2xl bg-white text-center shadow-xs border border-slate-200"
                  >
                    <div className="text-xl sm:text-2xl font-black text-amber-600 font-display">
                      {st.value}
                    </div>
                    <div className="text-[11px] font-bold text-slate-600 mt-0.5">
                      {st.label}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Search Bar */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search rules (e.g. female over, super over, retire, no ball)..."
                className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs sm:text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>

            {/* Rule Sections */}
            <div className="space-y-4">
              {filteredSections.length === 0 ? (
                <div className="p-8 rounded-3xl bg-white border border-slate-200 text-center text-xs text-slate-500">
                  No rules matched &ldquo;{searchQuery}&rdquo;.
                </div>
              ) : (
                filteredSections.map((sec) => (
                  <section
                    key={sec.id}
                    className="rounded-3xl bg-white border border-slate-200 shadow-xs overflow-hidden"
                  >
                    <div className="px-5 py-3 bg-slate-900 text-white">
                      <h2 className="text-xs sm:text-sm font-black uppercase tracking-wider font-display">
                        {sec.title}
                      </h2>
                    </div>
                    <div className="p-5 space-y-3">
                      <ul className="space-y-2 text-xs sm:text-sm text-slate-700 font-medium">
                        {sec.bullets.map((b, i) => (
                          <li key={i} className="flex items-start gap-2.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" />
                            <span>{renderRichText(b)}</span>
                          </li>
                        ))}
                      </ul>
                      {sec.example && (() => {
                        const isFemale = sec.id === 'female-over';
                        const isSuper = sec.id === 'super-over';
                        if (isFemale || isSuper) {
                          const steps = isFemale
                            ? ['20 in the over', '÷ 2 = 10', '- 5 (wicket)', '= 5 added', '20 + 5 = 25']
                            : ['20 in the over', '× 2 = 40', '- 5 (wicket)', '= 35 added', '20 + 35 = 55'];
                          const caption = isFemale
                            ? 'Example: Team has 20 runs before this over. In the female over, men score 20 and 1 man is out.'
                            : 'Example: Team has 20 runs before this over. In the Super Over, men score 20 and 1 man is out.';
                          return (
                            <div className="space-y-2 pt-1">
                              <p className="text-xs font-semibold text-slate-700">{caption}</p>
                              <div className={`grid grid-cols-2 sm:grid-cols-5 rounded-xl overflow-hidden text-white text-xs font-extrabold text-center shadow-xs ${
                                isFemale ? 'bg-amber-600' : 'bg-rose-600'
                              }`}>
                                {steps.map((step, i) => (
                                  <div
                                    key={i}
                                    className="px-2 py-2.5 border-b sm:border-b-0 sm:border-r border-white/20 last:border-0"
                                  >
                                    {step}
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        }
                        return (
                          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-xs font-medium">
                            {renderRichText(sec.example)}
                          </div>
                        );
                      })()}
                    </div>
                  </section>
                ))
              )}
            </div>

            {activeRules.askOrganisers && (
              <div className="p-4 sm:p-5 rounded-3xl bg-amber-50 border border-amber-200 text-amber-950 text-xs sm:text-sm font-medium shadow-2xs">
                {renderRichText(activeRules.askOrganisers)}
              </div>
            )}

            {activeRules.note && (
              <div className="p-4 sm:p-5 rounded-3xl bg-slate-900 text-white text-center shadow-sm border border-slate-800">
                <p className="text-sm sm:text-base font-extrabold tracking-wide text-amber-400 font-display">
                  {activeRules.note}
                </p>
              </div>
            )}
          </>
        )}
      </main>

      <Footer
        onRegisterClick={onRegisterClick || onBackToHome}
        onCheckPassClick={onCheckPassClick || onBackToHome}
      />
    </div>
  );
};
