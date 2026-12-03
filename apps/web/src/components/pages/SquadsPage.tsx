import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Users,
  Search,
  Share2,
  MapPin,
  ShieldCheck,
  Loader2,
  X,
  ChevronRight,
  Copy,
  Check,
} from 'lucide-react';
import { Footer } from '@/components/layout/Footer';
import { fetchPublicSquads, PublicSquadPlayer, PublicSquadTeam } from '@/lib/api';
import { getDriveDirectImageUrl } from '@/lib/exportUtils';

interface SquadsPageProps {
  onBackToHome: () => void;
  onRegisterClick?: () => void;
  onCheckPassClick?: () => void;
}

const SPORT_TABS = [
  { id: 'cricket', label: 'Cricket', emoji: '🏏' },
  { id: 'football', label: 'Football', emoji: '⚽' },
  { id: 'table-tennis', label: 'Table Tennis', emoji: '🏓' },
  { id: 'carrom', label: 'Carrom', emoji: '🎯' },
] as const;

const CRICKET_LEAGUES = [
  { id: 'main', label: 'Main Cricket' },
  { id: 'womens', label: "Women's Cricket" },
  { id: 'kaccha-pakka', label: 'Kaccha-Pakka' },
] as const;

function getInitials(name: string): string {
  return String(name || 'P')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

function sortPlayersLeadershipFirst(players: PublicSquadPlayer[]): PublicSquadPlayer[] {
  return [...players].sort((a, b) => {
    if (a.isCaptain && !b.isCaptain) return -1;
    if (!a.isCaptain && b.isCaptain) return 1;
    if (a.isViceCaptain && !b.isViceCaptain) return -1;
    if (!a.isViceCaptain && b.isViceCaptain) return 1;
    return 0;
  });
}

const DUMMY_PREVIEW_TEAMS: PublicSquadTeam[] = [
  {
    id: 'preview-main-1',
    name: 'Aashray Strikers (Sample)',
    shortName: 'AST',
    colorCode: '#D97706',
    sportId: 'cricket',
    league: 'main',
    players: [
      { id: 'p1', name: 'Aarav Shah', role: 'All-Rounder', centre: 'Ghatkopar', isCaptain: true },
      { id: 'p2', name: 'Rohan Mehta', role: 'Batter', centre: 'Mulund', isViceCaptain: true },
      { id: 'p3', name: 'Kunal Doshi', role: 'Bowler • Off Spin', centre: 'Vile Parle' },
      { id: 'p4', name: 'Siddharth Sanghvi', role: 'All-Rounder', centre: 'Dadar' },
      { id: 'p5', name: 'Pranav Kothari', role: 'Wicketkeeper', centre: 'Borivali' },
    ],
  },
  {
    id: 'preview-main-2',
    name: 'Shrimad Royals (Sample)',
    shortName: 'SRL',
    colorCode: '#0891B2',
    sportId: 'cricket',
    league: 'main',
    players: [
      { id: 'p6', name: 'Dhruvit Shah', role: 'Batter', centre: 'Raj Nagar', isCaptain: true },
      { id: 'p7', name: 'Neelam Sanghvi', role: 'All-Rounder', centre: 'Pune', isViceCaptain: true },
      { id: 'p8', name: 'Param Vora', role: 'Bowler • Leg Spin', centre: 'Mumbai' },
      { id: 'p9', name: 'Viren Shah', role: 'Batter', centre: 'Kolkata' },
      { id: 'p10', name: 'Bhavya Shah', role: 'All-Rounder', centre: 'Anand' },
    ],
  },
];

export const SquadsPage: React.FC<SquadsPageProps> = ({
  onBackToHome,
  onRegisterClick,
  onCheckPassClick,
}) => {
  const [teams, setTeams] = useState<PublicSquadTeam[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedSport, setSelectedSport] = useState<string>('cricket');
  const [selectedLeague, setSelectedLeague] = useState<string>('main');
  const [searchQuery, setSearchQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const [copiedTeamId, setCopiedTeamId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchPublicSquads()
      .then((list) => {
        if (!active) return;
        setTeams(list);
      })
      .catch((err: any) => {
        if (!active) return;
        setError(err?.message || 'Unable to load squads right now.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const isPreviewMode = !loading && !error && teams.length === 0;
  const effectiveTeams = isPreviewMode ? DUMMY_PREVIEW_TEAMS : teams;

  const sportCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    effectiveTeams.forEach((t) => {
      const s = (t.sportId || 'cricket').toLowerCase();
      counts[s] = (counts[s] || 0) + 1;
    });
    return counts;
  }, [effectiveTeams]);

  const cricketLeagueCounts = useMemo(() => {
    const counts: Record<string, number> = { main: 0, womens: 0, 'kaccha-pakka': 0 };
    effectiveTeams
      .filter((t) => (t.sportId || 'cricket').toLowerCase() === 'cricket')
      .forEach((t) => {
        const lg = (t.league || 'main').toLowerCase();
        counts[lg] = (counts[lg] || 0) + 1;
      });
    return counts;
  }, [effectiveTeams]);

  const filteredTeams = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    return effectiveTeams
      .filter((t) => {
        const tSport = (t.sportId || 'cricket').toLowerCase();
        if (tSport !== selectedSport) return false;
        if (selectedSport === 'cricket') {
          const tLeague = (t.league || 'main').toLowerCase();
          if (tLeague !== selectedLeague) return false;
        }
        if (!term) return true;
        const teamMatch =
          t.name?.toLowerCase().includes(term) ||
          t.shortName?.toLowerCase().includes(term);
        const playerMatch = (t.players || []).some(
          (p) =>
            p.name?.toLowerCase().includes(term) ||
            p.centre?.toLowerCase().includes(term)
        );
        return teamMatch || playerMatch;
      })
      .map((t) => {
        const sorted = sortPlayersLeadershipFirst(t.players || []);
        if (!term) return { ...t, players: sorted, matchedCount: sorted.length };
        const teamMatch =
          t.name?.toLowerCase().includes(term) ||
          t.shortName?.toLowerCase().includes(term);
        if (teamMatch) return { ...t, players: sorted, matchedCount: sorted.length };
        const matchedPlayers = sorted.filter(
          (p) =>
            p.name?.toLowerCase().includes(term) ||
            p.centre?.toLowerCase().includes(term)
        );
        return { ...t, players: matchedPlayers, matchedCount: matchedPlayers.length };
      });
  }, [effectiveTeams, selectedSport, selectedLeague, searchQuery]);

  const totalPlayersInView = useMemo(
    () => filteredTeams.reduce((acc, t) => acc + (t.players?.length || 0), 0),
    [filteredTeams]
  );

  const handleCopyTeamSquad = (team: PublicSquadTeam) => {
    const leagueLabel =
      team.league === 'womens'
        ? "Women's Cricket"
        : team.league === 'kaccha-pakka'
        ? 'Kaccha-Pakka'
        : selectedSport === 'cricket'
        ? 'Main Cricket'
        : SPORT_TABS.find((s) => s.id === selectedSport)?.label || selectedSport;
    const lines = [
      `🏆 *${team.name}* (${leagueLabel})`,
      ...(team.players || []).map((p, i) => {
        const badge = p.isCaptain ? ' (C)' : p.isViceCaptain ? ' (VC)' : '';
        const rolePart = p.role ? ` — ${p.role}` : '';
        return `${i + 1}. ${p.name}${badge}${rolePart}`;
      }),
    ];
    navigator.clipboard.writeText(lines.join('\n')).catch(() => {});
    setCopiedTeamId(team.id);
    setTimeout(() => setCopiedTeamId((prev) => (prev === team.id ? null : prev)), 2000);
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator
        .share({
          title: 'RPL Season 9 — Official Teams & Squads',
          text: 'Check out the official teams and player squads for RPL Season 9!',
          url: window.location.href,
        })
        .catch(() => {});
    } else {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 selection:bg-amber-400 selection:text-slate-950 font-sans flex flex-col">
      {/* ── 1. Sticky Navigation Header (Matching Schedule & Rules Pages) ── */}
      <header className="bg-white/95 backdrop-blur-md border-b border-slate-200 sticky top-0 z-40 transition-shadow duration-200 shadow-2xs">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-3">
          {/* Left: Back button & brand */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToHome}
              className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-700 hover:text-amber-600 transition-colors cursor-pointer group"
            >
              <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
              <span>Back to Home</span>
            </button>
            <div className="h-4 w-px bg-slate-200 hidden sm:block" />
            <div className="hidden sm:flex items-center gap-2">
              <img
                src="/rpl-logo.png"
                alt="RPL Logo"
                className="h-6 w-auto object-contain drop-shadow-2xs"
              />
              <span className="text-xs font-black uppercase tracking-wider text-slate-900 font-display">
                Teams &amp; Squads
              </span>
            </div>
          </div>

          {/* Right: Quick actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-all cursor-pointer active:scale-95"
              title="Share Squads URL"
            >
              <Share2 className="w-3.5 h-3.5 text-slate-600" />
              <span className="hidden sm:inline">{copied ? 'Copied!' : 'Share'}</span>
            </button>

            {onRegisterClick && (
              <button
                type="button"
                onClick={onRegisterClick}
                className="py-1.5 px-3.5 sm:px-5 sm:py-2 rounded-full bg-gradient-to-r from-amber-500 via-orange-500 to-pink-500 hover:from-amber-400 hover:to-pink-400 text-white font-extrabold text-[11px] sm:text-xs uppercase tracking-wider shadow-sm hover:shadow-md active:scale-95 transition-all inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <span>Player Registration</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ── 2. Hero Section ── */}
      <section className="relative bg-white border-b border-slate-200 py-10 sm:py-14 px-4 overflow-hidden">
        <div className="absolute top-0 right-1/4 w-96 h-96 rounded-full bg-amber-400/10 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/4 w-96 h-96 rounded-full bg-orange-400/10 blur-3xl pointer-events-none" />

        <div className="max-w-4xl mx-auto text-center relative z-10">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-50 border border-amber-200/80 text-amber-900 text-xs font-bold uppercase tracking-widest mb-3 shadow-2xs">
            <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
            <span>Official Tournament Rosters</span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-slate-900 tracking-tight leading-tight mb-3">
            Official Teams &amp; <span className="text-gradient-vibrant">Squads</span>
          </h1>
          <p className="text-slate-600 text-sm sm:text-base font-medium max-w-2xl mx-auto leading-relaxed">
            Browse drafted squads across all RPL Season 9 sports and leagues, or search your name to find your team.
          </p>
        </div>
      </section>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">

        {/* Sport Tabs + League Sub-Pills + Search */}
        <div className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Sport Pills */}
            <div className="flex flex-wrap items-center gap-2">
              {SPORT_TABS.map((sport) => {
                const count = sportCounts[sport.id] || 0;
                const isActive = selectedSport === sport.id;
                return (
                  <button
                    key={sport.id}
                    type="button"
                    onClick={() => setSelectedSport(sport.id)}
                    className={`px-3.5 py-2 rounded-2xl text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer border ${
                      isActive
                        ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span>{sport.emoji}</span>
                    <span>{sport.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                        isActive ? 'bg-white/20 text-white' : 'bg-slate-200/80 text-slate-600'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search Input */}
            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search player or team name..."
                className="w-full pl-9 pr-8 py-2 rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white text-xs font-semibold text-slate-800 focus:outline-hidden focus:border-amber-500 transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Cricket League Sub-Pills */}
          {selectedSport === 'cricket' && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 mr-1">
                  League:
                </span>
                {CRICKET_LEAGUES.map((lg) => {
                  const isActive = selectedLeague === lg.id;
                  const count = cricketLeagueCounts[lg.id] || 0;
                  return (
                    <button
                      key={lg.id}
                      type="button"
                      onClick={() => setSelectedLeague(lg.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border flex items-center gap-1.5 ${
                        isActive
                          ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-amber-50'
                      }`}
                    >
                      <span>{lg.label}</span>
                      <span
                        className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                          isActive ? 'bg-white/25 text-white' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {!loading && (
                <span className="text-xs font-bold text-slate-500">
                  {filteredTeams.length} {filteredTeams.length === 1 ? 'Team' : 'Teams'} • {totalPlayersInView}{' '}
                  {totalPlayersInView === 1 ? 'Player' : 'Players'}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Squads Grid */}
        {isPreviewMode && (
          <div className="px-4 py-2.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-center justify-between gap-2">
            <span>
              👀 <strong>Layout Preview:</strong> Showing sample teams only (no database data). Official squads will appear automatically once created in Admin.
            </span>
          </div>
        )}
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-500">
            <Loader2 className="w-7 h-7 animate-spin text-amber-500" />
            <p className="text-sm font-semibold">Loading official squads...</p>
          </div>
        ) : error ? (
          <div className="p-8 rounded-3xl bg-rose-50 border border-rose-200 text-center space-y-2">
            <p className="text-sm font-bold text-rose-800">{error}</p>
          </div>
        ) : filteredTeams.length === 0 ? (
          <div className="p-12 rounded-3xl bg-white border border-slate-200 shadow-sm text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
              <Users className="w-6 h-6" />
            </div>
            <h3 className="text-base font-extrabold text-slate-900">
              {searchQuery.trim()
                ? 'No matching teams or players found'
                : 'Official squads will be announced soon'}
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {searchQuery.trim()
                ? 'Try clearing your search or switching to another sport/league tab.'
                : 'Teams for this category are not published yet. Check back after the auction!'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* 5. Quick "Jump to Team" Chips */}
            {filteredTeams.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 mr-1">
                  Teams:
                </span>
                {filteredTeams.map((team) => (
                  <button
                    key={`jump-${team.id}`}
                    type="button"
                    onClick={() => {
                      document.getElementById(`squad-team-${team.id}`)?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'start',
                      });
                    }}
                    className="px-2.5 py-1 rounded-xl bg-white hover:bg-amber-50 border border-slate-200 hover:border-amber-300 text-xs font-bold text-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: team.colorCode || '#D97706' }}
                    />
                    <span>{team.name}</span>
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredTeams.map((team) => {
              const accent = team.colorCode || '#D97706';
              const players = team.players || [];
              const isTeamCopied = copiedTeamId === team.id;
              return (
                <div
                  key={team.id}
                  id={`squad-team-${team.id}`}
                  className="rounded-3xl bg-white border border-slate-200 shadow-sm overflow-hidden flex flex-col scroll-mt-20"
                >
                  {/* Color Accent Bar */}
                  <div className="h-2 w-full" style={{ backgroundColor: accent }} />

                  {/* Team Header */}
                  <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-11 h-11 rounded-2xl flex items-center justify-center text-white font-black text-xs tracking-wider shrink-0 shadow-xs"
                        style={{ backgroundColor: accent }}
                      >
                        {team.shortName || getInitials(team.name)}
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-base sm:text-lg font-black text-slate-900 truncate">
                          {team.name}
                        </h2>
                        <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                          {team.league === 'womens'
                            ? "Women's Cricket"
                            : team.league === 'kaccha-pakka'
                            ? 'Kaccha-Pakka'
                            : selectedSport === 'cricket'
                            ? 'Main Cricket'
                            : SPORT_TABS.find((s) => s.id === selectedSport)?.label || selectedSport}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-xs font-extrabold">
                        {players.length} {players.length === 1 ? 'Player' : 'Players'}
                      </span>
                      {/* 4. Copy Squad Button */}
                      <button
                        type="button"
                        onClick={() => handleCopyTeamSquad(team)}
                        className="p-1.5 sm:px-2.5 sm:py-1 rounded-full bg-slate-100 hover:bg-amber-50 border border-slate-200 hover:border-amber-300 text-slate-700 hover:text-amber-900 text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                        title="Copy team squad for WhatsApp"
                      >
                        {isTeamCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span className="hidden sm:inline text-emerald-700">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Player Roster */}
                  <div className="p-3 sm:p-4 divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
                    {players.length === 0 ? (
                      <p className="py-6 text-center text-xs text-slate-400 font-medium">
                        No players drafted in this team yet.
                      </p>
                    ) : (
                      players.map((p, idx) => (
                        <div
                          key={p.id || `${team.id}-${idx}`}
                          className={`py-2.5 px-2 rounded-xl flex items-center justify-between gap-3 ${
                            p.isCaptain
                              ? 'bg-amber-50/70'
                              : p.isViceCaptain
                              ? 'bg-indigo-50/60'
                              : ''
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="text-[11px] font-mono font-bold text-slate-400 w-5 text-right shrink-0">
                              {idx + 1}.
                            </span>
                            <div className="w-8 h-8 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-[11px] font-extrabold text-slate-700 shrink-0 overflow-hidden">
                              {p.avatarUrl ? (
                                <img
                                  src={getDriveDirectImageUrl(p.avatarUrl)}
                                  alt={p.name}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                  onError={(e) => {
                                    e.currentTarget.style.display = 'none';
                                  }}
                                />
                              ) : (
                                getInitials(p.name)
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                                  {p.name}
                                </span>
                                {p.isCaptain && (
                                  <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-black">
                                    C
                                  </span>
                                )}
                                {p.isViceCaptain && (
                                  <span className="px-1.5 py-0.2 rounded bg-indigo-100 text-indigo-900 border border-indigo-300 text-[10px] font-black">
                                    VC
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 text-[11px] text-slate-500 font-medium flex-wrap">
                                {p.role && <span>{p.role}</span>}
                                {p.centre && (
                                  <span className="inline-flex items-center gap-0.5 text-slate-400">
                                    <MapPin className="w-2.5 h-2.5" />
                                    {p.centre}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
            </div>
          </div>
        )}
      </main>

      <Footer
        onRegisterClick={onRegisterClick}
        onCheckPassClick={onCheckPassClick}
      />
    </div>
  );
};
