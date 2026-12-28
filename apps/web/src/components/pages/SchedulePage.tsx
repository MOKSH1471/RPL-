import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Clock,
  Lock,
  Sparkles,
  ShieldCheck,
  Flame,
  Phone,
  MessageCircle,
  ExternalLink,
} from 'lucide-react';
import { Footer } from '@/components/layout/Footer';
import { fetchAuctionSpotlight, fetchPublicMatches, PublicScheduledMatch } from '@/lib/api';

interface SchedulePageProps {
  onBackToHome: () => void;
  onRegisterClick?: () => void;
  onCheckPassClick?: () => void;
}

const DUMMY_PREVIEW_MATCHES: PublicScheduledMatch[] = [
  {
    id: 'preview-m-1',
    matchNumber: 1,
    stage: 'League Match • Group A',
    scheduledAt: '2026-12-10T18:00:00',
    oversPerSide: 8,
    status: 'live',
    teamA: { id: 'p1', name: 'Aashray Strikers (Sample)', shortName: 'AST', sportId: 'cricket' },
    teamB: { id: 'p2', name: 'Shrimad Royals (Sample)', shortName: 'SHR', sportId: 'cricket' },
  },
  {
    id: 'preview-m-2',
    matchNumber: 2,
    stage: 'League Match • Group B',
    scheduledAt: '2026-12-10T20:00:00',
    oversPerSide: 8,
    status: 'upcoming',
    teamA: { id: 'p3', name: 'Mewar Mavericks (Sample)', shortName: 'MMV', sportId: 'cricket' },
    teamB: { id: 'p4', name: 'Surat Smashers (Sample)', shortName: 'SSM', sportId: 'cricket' },
  },
  {
    id: 'preview-m-3',
    matchNumber: 3,
    stage: 'League Match',
    scheduledAt: '2026-12-11T17:30:00',
    status: 'upcoming',
    teamA: { id: 'fb1', name: 'Aashray United FC (Sample)', shortName: 'AUF', sportId: 'football' },
    teamB: { id: 'fb2', name: 'Shrimad Warriors FC (Sample)', shortName: 'SWF', sportId: 'football' },
  },
  {
    id: 'preview-m-4',
    matchNumber: 4,
    stage: 'League Match',
    scheduledAt: '2026-12-11T19:00:00',
    status: 'completed',
    teamA: { id: 'tt1', name: 'Mewar Spinners (Sample)', shortName: 'MSP', sportId: 'table-tennis' },
    teamB: { id: 'tt2', name: 'Surat Smash TT (Sample)', shortName: 'STT', sportId: 'table-tennis' },
    resultSummary: 'Mewar Spinners won 3–1',
  },
  {
    id: 'preview-m-5',
    matchNumber: 5,
    stage: 'League Match',
    scheduledAt: '2026-12-12T16:00:00',
    status: 'upcoming',
    teamA: { id: 'cr1', name: 'Aashray Strikers Carrom (Sample)', shortName: 'ASC', sportId: 'carrom' },
    teamB: { id: 'cr2', name: 'Shrimad Queens Carrom (Sample)', shortName: 'SQC', sportId: 'carrom' },
  },
];

export const SchedulePage: React.FC<SchedulePageProps> = ({
  onBackToHome,
  onRegisterClick,
  onCheckPassClick,
}) => {
  const [schedulePublished, setSchedulePublished] = useState(false);
  const [matches, setMatches] = useState<PublicScheduledMatch[]>([]);
  const [selectedSport, setSelectedSport] = useState<string>('cricket');
  const [selectedLeague, setSelectedLeague] = useState<string>('all');
  const [selectedDay, setSelectedDay] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedTeamId, setSelectedTeamId] = useState<string>(() => {
    try {
      return localStorage.getItem('rpl_my_team_id') || 'all';
    } catch {
      return 'all';
    }
  });

  useEffect(() => {
    let active = true;
    const syncSchedule = () => {
      fetchAuctionSpotlight().then((res) => {
        if (!active) return;
        setSchedulePublished(res.schedulePublished);
        if (res.schedulePublished) {
          fetchPublicMatches().then((list) => {
            if (active) setMatches(list);
          });
        }
      });
    };

    syncSchedule();
    const timer = setInterval(() => {
      if (document.hidden) return;
      syncSchedule();
    }, 20000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') syncSchedule();
    };
    window.addEventListener('focus', syncSchedule);
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('focus', syncSchedule);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 selection:bg-amber-400 selection:text-slate-950 font-sans">
      {/* ── 1. Sticky Navigation Header (Light Theme) ── */}
      <header className="bg-white/95 backdrop-blur-md border-b border-slate-200 sticky top-0 z-40 transition-shadow duration-200 shadow-2xs">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-3">
          {/* Left: Back button */}
          <button
            type="button"
            onClick={onBackToHome}
            className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-700 hover:text-amber-600 transition-colors cursor-pointer group"
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
            <span>Back to Home</span>
          </button>

          {/* Right: Quick Switch + Brand */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={() => {
                window.location.hash = '/squad';
              }}
              className="px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-[11px] sm:text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap"
            >
              Teams &amp; Squads →
            </button>
            <button
              type="button"
              onClick={() => {
                window.location.href = '/scorecard';
              }}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 text-[11px] sm:text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap"
            >
              Live Scorecard →
            </button>
            <div className="hidden sm:flex items-center gap-2 pl-1">
              <img
                src="/rpl-logo.png"
                alt="RPL Logo"
                className="h-6 w-auto object-contain drop-shadow-2xs"
              />
              <span className="text-xs font-black uppercase tracking-wider text-slate-900 font-display">
                Schedule
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* ── 2. Hero Section ── */}
      <section className="relative bg-white border-b border-slate-200 py-10 sm:py-14 px-4 overflow-hidden">
        {/* Subtle ambient radiant lighting matching main page */}
        <div className="absolute top-0 right-1/4 w-96 h-96 rounded-full bg-amber-400/10 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/4 w-96 h-96 rounded-full bg-orange-400/10 blur-3xl pointer-events-none" />

        <div className="max-w-4xl mx-auto text-center relative z-10">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-50 border border-amber-200/80 text-amber-900 text-xs font-bold uppercase tracking-widest mb-3 shadow-2xs">
            <Calendar className="w-3.5 h-3.5 text-amber-600" />
            <span>SEASON FIXTURES &amp; TIMETABLE</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold mb-3 tracking-tight font-display text-slate-900">
            Tournament Match <span className="text-amber-600">Schedule</span>
          </h1>

          <p className="text-slate-600 max-w-xl mx-auto text-xs sm:text-sm leading-relaxed font-medium">
            Official timetable, arena schedules, and match progression for the Raj Premier League Championship.
          </p>
        </div>
      </section>

      {/* ── 3. Central Showdown Status Card (Original Content) ── */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
        {schedulePublished ? (() => {
          const isPreview = matches.length === 0;
          const effectiveMatches = isPreview ? DUMMY_PREVIEW_MATCHES : matches;
          return (
          <div className="space-y-6">
            <details className="rounded-2xl bg-white border border-amber-200/90 shadow-xs overflow-hidden group">
              <summary className="px-4 py-3 cursor-pointer flex items-center justify-between gap-2 text-xs sm:text-sm font-extrabold text-slate-900 select-none hover:bg-amber-50/50 transition-colors">
                <span>🍽️ Meal Timings &amp; Venues (All Days)</span>
                <span className="text-[11px] font-bold text-amber-700 group-open:hidden">Tap to view</span>
                <span className="text-[11px] font-bold text-amber-700 hidden group-open:inline">Hide</span>
              </summary>
              <div className="px-4 pb-4 pt-2 border-t border-amber-100 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs sm:text-sm text-slate-700">
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                  <strong className="text-slate-900">Breakfast:</strong> 07:45 – 08:45
                  <span className="block text-[11px] text-slate-500">At Bhojanalay of Shrimad Rajchandra Aatma Tatva Research Centre</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                  <strong className="text-slate-900">Lunch:</strong> 12:00 – 13:00
                  <span className="block text-[11px] text-slate-500">At Bhojanalay of Shrimad Rajchandra Aatma Tatva Research Centre</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 sm:col-span-2">
                  <strong className="text-slate-900">High Tea:</strong>{' '}
                  <span className="text-[11px] text-slate-600">
                    <strong>25 Dec:</strong> 15:30 (Shrimad Rajchandra Aatma Tatva Research Centre) &nbsp;|&nbsp;{' '}
                    <strong>26 &amp; 27 Dec:</strong> 15:30 – 17:00 (Courtyard of Shree Raj Educational Centre)
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                  <strong className="text-slate-900">Dinner:</strong> 17:45 – 18:45
                  <span className="block text-[11px] text-slate-500">At Bhojanalay of Shrimad Rajchandra Aatma Tatva Research Centre</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                  <strong className="text-slate-900">Midnight Snacks:</strong> 19:30 – 22:30
                  <span className="block text-[11px] text-slate-500">At courtyard of Shree Raj Educational Centre</span>
                </div>
              </div>
            </details>
            {isPreview && (
              <div className="px-4 py-2.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
                👀 <strong>Layout Preview:</strong> Showing sample fixtures only (no database matches). Official fixtures will appear automatically once scheduled in Admin.
              </div>
            )}
            <div className="sticky top-[56px] z-30 flex flex-wrap items-center justify-between gap-3 bg-white/95 backdrop-blur-md p-3 rounded-2xl border border-slate-200 shadow-sm">
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: 'cricket', label: 'Cricket', emoji: '🏏' },
                  { id: 'football', label: 'Football', emoji: '⚽' },
                  // { id: 'table-tennis', label: 'Table Tennis', emoji: '🏓' },
                  // { id: 'carrom', label: 'Carrom', emoji: '🎯' },
                ].map((sp) => {
                  const baseCount = effectiveMatches.filter((m) => (m.teamA?.sportId || 'cricket').toLowerCase() === sp.id).length;
                  const tbdCount = !isPreview && baseCount > 0
                    ? sp.id === 'cricket' ? 10 : sp.id === 'football' ? 1 : 0
                    : 0;
                  const count = baseCount + tbdCount;
                  const active = selectedSport === sp.id;
                  return (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => {
                        setSelectedSport(sp.id);
                        setSelectedLeague('all');
                        setSelectedTeamId('all');
                      }}
                      className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer border ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <span>{sp.emoji}</span>
                      <span>{sp.label}</span>
                      <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${active ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-600'}`}>
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {(() => {
                const sportTeamsMap = new Map<string, string>();
                effectiveMatches
                  .filter((m) => (m.teamA?.sportId || 'cricket').toLowerCase() === selectedSport)
                  .forEach((m) => {
                    if (m.teamA?.id && m.teamA?.name) sportTeamsMap.set(m.teamA.id, m.teamA.name);
                    if (m.teamB?.id && m.teamB?.name) sportTeamsMap.set(m.teamB.id, m.teamB.name);
                  });
                const sportTeams = Array.from(sportTeamsMap.entries()).sort((a, b) => a[1].localeCompare(b[1]));
                if (sportTeams.length === 0) return null;
                return (
                  <select
                    value={selectedTeamId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedTeamId(val);
                      try {
                        if (val === 'all') localStorage.removeItem('rpl_my_team_id');
                        else localStorage.setItem('rpl_my_team_id', val);
                      } catch {
                        // ignore storage errors
                      }
                    }}
                    aria-label="Filter schedule by team"
                    className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-400 cursor-pointer"
                  >
                    <option value="all">All Teams ({sportTeams.length})</option>
                    {sportTeams.map(([id, name]) => (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    ))}
                  </select>
                );
              })()}
            </div>

            {selectedSport === 'cricket' && (
              <div className="flex flex-wrap items-center gap-1.5 bg-white px-3 py-2.5 rounded-2xl border border-slate-200 shadow-xs">
                <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 mr-1">
                  League:
                </span>
                {[
                  { id: 'all', label: 'All Leagues' },
                  { id: 'main', label: 'Flagship Cricket' },
                  { id: 'womens', label: "Women's Cricket" },
                  { id: 'kaccha_pakka', label: 'Kaccha-Pakka' },
                ].map((lg) => {
                  const active = selectedLeague === lg.id;
                  return (
                    <button
                      key={lg.id}
                      type="button"
                      onClick={() => {
                        setSelectedLeague(lg.id);
                        setSelectedTeamId('all');
                      }}
                      className={`px-3 py-1 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-500 text-slate-950 font-black shadow-2xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {lg.label}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2.5 bg-white p-3 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'all', label: 'All Days' },
                  { id: '2026-12-25', label: '25 Dec' },
                  { id: '2026-12-26', label: '26 Dec' },
                  { id: '2026-12-27', label: '27 Dec' },
                ].map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setSelectedDay(d.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                      selectedDay === d.id
                        ? 'bg-slate-900 text-amber-300 shadow-2xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'live', label: 'Live' },
                  { id: 'upcoming', label: 'Upcoming' },
                  { id: 'completed', label: 'Completed' },
                ].map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setSelectedStatus(st.id)}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      selectedStatus === st.id
                        ? 'bg-amber-500 text-slate-950 shadow-2xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search team or match #"
                className="w-full sm:w-52 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>
            {(() => {
              const filtered = effectiveMatches.filter((m) => {
                if ((m.teamA?.sportId || 'cricket').toLowerCase() !== selectedSport) return false;
                if (selectedSport === 'cricket' && selectedLeague !== 'all') {
                  const mLeague = ((m.teamA as any)?.league || 'main').toLowerCase();
                  if (mLeague !== selectedLeague) return false;
                }
                if (selectedTeamId !== 'all' && m.teamA?.id !== selectedTeamId && m.teamB?.id !== selectedTeamId) {
                  return false;
                }
                return true;
              });
              // Inject TBD knockout fixtures as normal schedule cards (QF/SF times updated)
              const tbdExtras: any[] = [
                { id: 'tbd-36', matchNumber: 36, sportId: 'cricket', league: 'womens', stage: 'Semi Final', teamA: { name: 'A1' }, teamB: { name: 'B2' }, scheduledAt: '2026-12-26T17:30:00', oversPerSide: 6, status: 'upcoming', isTbd: true },
                { id: 'tbd-37', matchNumber: 37, sportId: 'cricket', league: 'womens', stage: 'Semi Final', teamA: { name: 'B1' }, teamB: { name: 'A2' }, scheduledAt: '2026-12-26T18:00:00', oversPerSide: 6, status: 'upcoming', isTbd: true },
                { id: 'tbd-45', matchNumber: 45, sportId: 'cricket', league: 'main', stage: 'Quarter Final', teamA: { name: 'QF 1 · A1' }, teamB: { name: 'B2' }, scheduledAt: '2026-12-27T13:00:00', oversPerSide: 6, status: 'upcoming', isTbd: true },
                { id: 'tbd-46', matchNumber: 46, sportId: 'cricket', league: 'main', stage: 'Quarter Final', teamA: { name: 'QF 2 · B1' }, teamB: { name: 'A2' }, scheduledAt: '2026-12-27T13:35:00', oversPerSide: 6, status: 'upcoming', isTbd: true },
                { id: 'tbd-47', matchNumber: 47, sportId: 'cricket', league: 'main', stage: 'Quarter Final', teamA: { name: 'QF 3 · C1' }, teamB: { name: 'L2' }, scheduledAt: '2026-12-27T14:10:00', oversPerSide: 6, status: 'upcoming', isTbd: true },
                { id: 'tbd-48', matchNumber: 48, sportId: 'cricket', league: 'main', stage: 'Quarter Final', teamA: { name: 'QF 4 · C2' }, teamB: { name: 'L1' }, scheduledAt: '2026-12-27T14:45:00', oversPerSide: 6, status: 'upcoming', isTbd: true },
                { id: 'tbd-49', matchNumber: 49, sportId: 'cricket', league: 'main', stage: 'Semi Final', teamA: { name: 'Winner QF1' }, teamB: { name: 'Winner QF3' }, scheduledAt: '2026-12-27T16:30:00', oversPerSide: 6, status: 'upcoming', isTbd: true },
                { id: 'tbd-50', matchNumber: 50, sportId: 'cricket', league: 'main', stage: 'Semi Final', teamA: { name: 'Winner QF2' }, teamB: { name: 'Winner QF4' }, scheduledAt: '2026-12-27T17:05:00', oversPerSide: 6, status: 'upcoming', isTbd: true },
                { id: 'tbd-52', matchNumber: 52, sportId: 'cricket', league: 'womens', stage: 'Final', teamA: { name: 'Winner SF1' }, teamB: { name: 'Winner SF2' }, scheduledAt: '2026-12-27T18:30:00', oversPerSide: 8, status: 'upcoming', isTbd: true },
                { id: 'tbd-53', matchNumber: 53, sportId: 'football', league: 'football', stage: 'Final', teamA: { name: 'A1' }, teamB: { name: 'A2' }, scheduledAt: '2026-12-27T18:30:00', status: 'upcoming', isTbd: true },
              ];
              const existingNums = new Set(filtered.map((m) => Number(m.matchNumber)));
              const visibleExtras = tbdExtras.filter((e) => {
                if (!e.isNostalgia && !e.isEvent && existingNums.has(Number(e.matchNumber))) return false;
                if (selectedTeamId !== 'all') return false;
                if (selectedSport !== e.sportId) return false;
                if (e.sportId === 'cricket' && selectedLeague !== 'all' && e.league !== 'all' && e.league !== selectedLeague) {
                  return false;
                }
                return true;
              });
              const q = searchQuery.trim().toLowerCase();
              const displayList = [...filtered, ...visibleExtras]
                .filter((m: any) => {
                  if (selectedDay !== 'all') {
                    const ds = String(m.scheduledAt || '');
                    if (!ds.startsWith(selectedDay)) return false;
                  }
                  if (selectedStatus !== 'all' && String(m.status || 'upcoming').toLowerCase() !== selectedStatus) {
                    return false;
                  }
                  if (q) {
                    const hay = `${m.matchNumber || ''} ${m.teamA?.name || ''} ${m.teamB?.name || ''} ${m.stage || ''} ${m.eventTitle || ''}`.toLowerCase();
                    if (!hay.includes(q)) return false;
                  }
                  return true;
                })
                .sort((a, b) => Number(a.matchNumber || 0) - Number(b.matchNumber || 0));

              if (displayList.length === 0) {
                return (
                  <div className="p-10 rounded-3xl bg-white border border-slate-200 text-center space-y-2 shadow-xs">
                    <Calendar className="w-8 h-8 text-amber-500 mx-auto" />
                    <h3 className="text-base font-extrabold text-slate-900">No matches scheduled yet</h3>
                    <p className="text-xs text-slate-500">Check back soon for upcoming fixtures in this sport.</p>
                  </div>
                );
              }
              return (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {displayList.map((m: any) => (
                    <div
                      key={m.id}
                      role={m.isTbd ? undefined : 'button'}
                      tabIndex={m.isTbd ? undefined : 0}
                      onClick={
                        m.isTbd
                          ? undefined
                          : () => {
                              window.location.href = `/scorecard?match=${encodeURIComponent(m.id)}`;
                            }
                      }
                      onKeyDown={
                        m.isTbd
                          ? undefined
                          : (e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                window.location.href = `/scorecard?match=${encodeURIComponent(m.id)}`;
                              }
                            }
                      }
                      className={`p-5 rounded-3xl bg-white border border-slate-200 shadow-xs transition-all space-y-3 ${
                        m.isTbd ? '' : 'hover:border-amber-400 hover:bg-amber-50/20 hover:shadow-md cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                          <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                            {(() => {
                              if (m.isNostalgia || m.isEvent) return m.stage;
                              const rawStage = String(m.stage || 'League Match');
                              const num = Number(m.matchNumber || 0);
                              const knockMap: Record<number, string> = {
                                36: 'Semi-Final 1',
                                37: 'Semi-Final 2',
                                52: 'Final',
                                45: 'Quarter-Final 1',
                                46: 'Quarter-Final 2',
                                47: 'Quarter-Final 3',
                                48: 'Quarter-Final 4',
                                49: 'Semi-Final 1',
                                50: 'Semi-Final 2',
                                53: 'Final',
                              };
                              const displayStage =
                                rawStage.toLowerCase().includes('knockout') && knockMap[num]
                                  ? knockMap[num]
                                  : rawStage;
                              return `Match #${m.matchNumber || '-'} • ${displayStage}`;
                            })()}
                          </span>
                          {!m.isNostalgia && !m.isEvent && (() => {
                            const sp = String(m.teamA?.sportId || m.sportId || 'cricket').toLowerCase();
                            const lg = String(m.league || m.teamA?.league || '').toLowerCase();
                            const badge =
                              sp === 'football' || lg === 'football'
                                ? { label: 'Football', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
                                : lg.includes('women')
                                  ? { label: "Women's", cls: 'bg-pink-50 text-pink-700 border-pink-200' }
                                  : lg.includes('kac')
                                    ? { label: 'Kaccha-Pakka', cls: 'bg-sky-50 text-sky-700 border-sky-200' }
                                    : { label: 'Flagship', cls: 'bg-amber-50 text-amber-800 border-amber-200' };
                            return (
                              <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-black uppercase border ${badge.cls}`}>
                                {badge.label}
                              </span>
                            );
                          })()}
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                            m.status === 'live'
                              ? 'bg-rose-100 text-rose-700 border border-rose-200'
                              : m.status === 'completed'
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                : 'bg-amber-100 text-amber-900 border border-amber-200'
                          }`}
                        >
                          {m.status || 'upcoming'}
                        </span>
                      </div>
                      {m.isNostalgia ? (
                        <div className="py-2 border-y border-slate-100 space-y-1 text-xs text-slate-700">
                          <div className="font-extrabold text-sm text-slate-900">90s Nostalgia Games (Male &amp; Female)</div>
                          <div className="font-medium text-slate-600">
                            Duck Race • Lemon &amp; Spoon • Skipping • Pick &amp; Drop • Three Legged Race
                          </div>
                        </div>
                      ) : m.isEvent ? (
                        <div className="py-2 border-y border-slate-100 space-y-1 text-xs text-slate-700">
                          <div className="font-extrabold text-sm text-slate-900">{m.eventTitle}</div>
                          <div className="font-medium text-slate-600">{m.eventSubtitle}</div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-3 py-2 border-y border-slate-100">
                          <span className="font-extrabold text-sm text-slate-900 truncate">
                            {m.teamA?.name || 'Team A'}
                          </span>
                          <span className="text-[11px] font-black text-amber-600 shrink-0">VS</span>
                          <span className="font-extrabold text-sm text-slate-900 truncate text-right">
                            {m.teamB?.name || 'Team B'}
                          </span>
                        </div>
                      )}
                      <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          {m.timeLabel || (m.scheduledAt ? new Date(m.scheduledAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : 'Time TBA')}
                        </span>
                        {m.oversPerSide && <span>{m.oversPerSide} Overs</span>}
                      </div>
                      {m.resultSummary && (
                        <p className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl">
                          {m.resultSummary}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
          );
        })() : (
        <>
        <div className="relative overflow-hidden rounded-3xl bg-white border border-amber-200/90 p-6 sm:p-10 md:p-12 shadow-xl shadow-amber-900/5">
          {/* Subtle Ambient Background Accents */}
          <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-amber-400/15 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-orange-400/15 blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col items-center text-center">
            {/* Clock Icon with Lock Badge */}
            <div className="relative mb-6">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-3xl bg-gradient-to-tr from-amber-400 to-orange-500 p-0.5 shadow-lg shadow-amber-500/25">
                <div className="w-full h-full bg-white rounded-[22px] flex items-center justify-center">
                  <Clock className="w-8 h-8 sm:w-10 sm:h-10 text-amber-600 animate-pulse" />
                </div>
              </div>
              <div className="absolute -bottom-1.5 -right-1.5 bg-slate-900 text-amber-300 p-1.5 rounded-xl border border-slate-700 shadow-sm">
                <Lock className="w-3.5 h-3.5" />
              </div>
            </div>

            {/* Status Badge */}
            <div className="inline-flex items-center space-x-2 px-3.5 py-1 rounded-full bg-amber-50 border border-amber-300/80 text-amber-900 font-extrabold text-xs uppercase tracking-wider mb-3">
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
              <span>Fixtures Dropping 25 Dec</span>
            </div>

            <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-slate-900 mb-3 max-w-2xl">
              Match Fixtures Go Live on 25th December
            </h2>

            <p className="text-slate-600 text-sm sm:text-base max-w-xl mx-auto leading-relaxed mb-8">
              The Squad Selection Showdown is complete! All 15 teams and squads are locked in — full group-stage and knockout match schedules will be unveiled here on 25th December.
            </p>

            {/* Step Roadmap Indicators */}
            <div className="w-full max-w-2xl grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 text-left">
              {/* Phase 1 */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <div className="flex items-center space-x-2 text-emerald-600 font-bold text-xs mb-1">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Phase 1 • Completed</span>
                </div>
                <h3 className="font-extrabold text-sm text-slate-900">Player Registration</h3>
                <p className="text-[11px] text-slate-500 mt-1">Entries closed across Cricket, Football &amp; Women&apos;s leagues.</p>
              </div>

              {/* Phase 2 */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <div className="flex items-center space-x-2 text-emerald-600 font-bold text-xs mb-1">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Phase 2 • Completed</span>
                </div>
                <h3 className="font-extrabold text-sm text-slate-900">Squad Selection Showdown</h3>
                <p className="text-[11px] text-slate-500 mt-1">Teams drafted and official squads locked.</p>
              </div>

              {/* Phase 3 */}
              <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 ring-2 ring-amber-400/40">
                <div className="flex items-center space-x-2 text-amber-700 font-extrabold text-xs mb-1">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <span>Phase 3 • Live on 25 Dec</span>
                </div>
                <h3 className="font-extrabold text-sm text-slate-900">Fixtures Go Live</h3>
                <p className="text-[11px] text-slate-600 mt-1">Complete match dates &amp; timings announced on 25th Dec.</p>
              </div>
            </div>
          </div>
        </div>

        {/* ── 4. Coordinator & Helpline Callout ── */}
        <div className="rounded-3xl bg-white border border-slate-200 p-6 sm:p-8 shadow-xs flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-1 text-center md:text-left">
            <h4 className="text-base sm:text-lg font-extrabold text-slate-900 font-display">
              Have Questions Regarding Matches or Schedule?
            </h4>
            <p className="text-xs sm:text-sm text-slate-600">
              Contact our organizing committee for fixtures, timings, and team drafting assistance.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 shrink-0">
            <a
              href="tel:+919321001499"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold tracking-wide shadow-xs transition-all hover:scale-105 active:scale-95"
            >
              <Phone className="w-4 h-4 text-slate-950 shrink-0" />
              <span>Call Helpline</span>
            </a>

            <a
              href="https://wa.me/919321001499"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold tracking-wide shadow-xs transition-all hover:scale-105 active:scale-95"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>WhatsApp</span>
              <ExternalLink className="w-3 h-3 opacity-80 shrink-0" />
            </a>

            <button
              onClick={onBackToHome}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-all cursor-pointer active:scale-95"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Main Site</span>
            </button>
          </div>
        </div>
        </>
        )}

      </main>

      {/* ── 5. Global Official Footer ── */}
      <Footer onRegisterClick={onRegisterClick} onCheckPassClick={onCheckPassClick} />

      <button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        aria-label="Scroll to top"
        className="fixed bottom-16 right-4 sm:right-6 z-40 px-3 py-2 rounded-full bg-slate-900/90 hover:bg-slate-800 text-amber-300 border border-slate-700 shadow-lg text-xs font-extrabold cursor-pointer transition-all"
      >
        ↑ Top
      </button>
    </div>
  );
};

export default SchedulePage;
