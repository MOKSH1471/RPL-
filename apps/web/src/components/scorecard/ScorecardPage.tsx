import React, { useState, useEffect, useRef } from 'react';
import { CricketMatch } from '@/types';
import { fetchScorecardMatches, calculateStandings } from '@/lib/cricketData';
import { MatchCard } from './MatchCard';
import { MatchDetailsModal } from './MatchDetailsModal';
import { StandingsTable } from './StandingsTable';
import { LeadersStats } from './LeadersStats';
import { BoundaryStrikeAnimation } from '@/components/ui/SixerStrikeAnimation';
import { WicketStrikeAnimation } from '@/components/ui/WicketStrikeAnimation';
import {
  Search,
  RefreshCw,
  ArrowLeft,
  Clock,
  Trophy,
  X,
} from 'lucide-react';

interface ScorecardPageProps {
  onBackToHome: () => void;
}

type TabType = 'matches' | 'table' | 'mvp' | 'stats';
type FilterStatus = 'all' | 'live' | 'upcoming' | 'completed';

export const ScorecardPage: React.FC<ScorecardPageProps> = ({ onBackToHome }) => {
  const [matches, setMatches] = useState<CricketMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<TabType>('matches');
  const [expandedMvpMatchId, setExpandedMvpMatchId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('live');
  const [showBoundaryAnimation, setShowBoundaryAnimation] = useState(false);
  const [boundaryRuns, setBoundaryRuns] = useState<4 | 6>(6);
  const [boundaryAnimKey, setBoundaryAnimKey] = useState(0);
  const [showWicketAnimation, setShowWicketAnimation] = useState(false);
  const [wicketAnimKey, setWicketAnimKey] = useState(0);
  const lastSeenLiveBallsRef = useRef<Record<string, string>>({});
  const isInitialLiveMountRef = useRef(true);

  useEffect(() => {
    const liveMatches = matches.filter((m) => m.status === 'live');
    if (liveMatches.length === 0) return;

    if (isInitialLiveMountRef.current) {
      for (const m of liveMatches) {
        const inn = m.currentInningsNumber === 1 ? m.innings1 : m.innings2;
        const latestBall = inn?.balls?.[0];
        if (latestBall) lastSeenLiveBallsRef.current[m.id] = latestBall.id;
      }
      isInitialLiveMountRef.current = false;
      return;
    }

    for (const m of liveMatches) {
      const inn = m.currentInningsNumber === 1 ? m.innings1 : m.innings2;
      const latestBall = inn?.balls?.[0];
      if (latestBall && latestBall.id !== lastSeenLiveBallsRef.current[m.id]) {
        lastSeenLiveBallsRef.current[m.id] = latestBall.id;
        // Only play on the list page when the details modal is closed (modal plays its own)
        if (!document.querySelector('[data-match-modal-open="true"]')) {
          if (latestBall.isWicket || (latestBall.wicketType && latestBall.wicketType !== 'none')) {
            setShowBoundaryAnimation(false);
            setWicketAnimKey((k) => k + 1);
            setShowWicketAnimation(true);
          } else if (latestBall.runsOffBat === 6) {
            setShowWicketAnimation(false);
            setBoundaryRuns(6);
            setBoundaryAnimKey((k) => k + 1);
            setShowBoundaryAnimation(true);
          } else if (latestBall.runsOffBat === 4) {
            setShowWicketAnimation(false);
            setBoundaryRuns(4);
            setBoundaryAnimKey((k) => k + 1);
            setShowBoundaryAnimation(true);
          }
        }
      }
    }
  }, [matches]);
  const [selectedSport, setSelectedSport] = useState<string>('cricket');
  const [selectedLeague, setSelectedLeague] = useState<string>('all');
  const [selectedTeamId, setSelectedTeamId] = useState<string>(() => {
    try {
      return localStorage.getItem('rpl_my_team_id') || 'all';
    } catch {
      return 'all';
    }
  });
  const [selectedMatch, setSelectedMatch] = useState<CricketMatch | null>(null);
  const [selectedMatchView, setSelectedMatchView] = useState<'scorecard' | 'ball_by_ball'>('scorecard');
  const [selectedNonCricketMatch, setSelectedNonCricketMatch] = useState<CricketMatch | null>(null);
  const [lastSyncTime, setLastSyncTime] = useState<string>('Just now');

  const selectedMatchIdRef = useRef<string | null>(null);
  selectedMatchIdRef.current = selectedMatch ? selectedMatch.id : null;

  useEffect(() => {
    try {
      const hashQuery = window.location.hash.split('?')[1] || '';
      const params = new URLSearchParams(hashQuery || window.location.search);
      const matchId = params.get('match');
      if (matchId && matches.length > 0 && !selectedMatch) {
        const found = matches.find((m) => m.id === matchId);
        if (found) setSelectedMatch(found);
      }
    } catch {
      // ignore URL parse errors
    }
  }, [matches]);

  // Load matches from database & local cache
  const loadMatches = async (showRefreshIndicator = false) => {
    if (showRefreshIndicator) setIsRefreshing(true);
    try {
      const data = await fetchScorecardMatches();
      setMatches(data);

      // Keep open modal in sync with live ball delivery
      if (selectedMatchIdRef.current) {
        const active = data.find((m) => m.id === selectedMatchIdRef.current);
        if (active) setSelectedMatch(active);
      }
      setLastSyncTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    } catch (err) {
      console.error('Error fetching live matches:', err);
    } finally {
      setLoading(false);
      if (showRefreshIndicator) {
        setTimeout(() => setIsRefreshing(false), 400);
      }
    }
  };

  // 1. Initial load
  useEffect(() => {
    loadMatches();
  }, []);

  // 2. Real-time BroadcastChannel sync from Admin Scorer (0ms instantaneous latency!)
  useEffect(() => {
    if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return;

    const channel = new BroadcastChannel('rpl_cricket_live_sync');
    channel.onmessage = (event) => {
      const { type, match, matches: incomingMatches } = event.data || {};

      if (type === 'MATCH_UPDATED' && match && match.id) {
        setMatches((prev) => {
          const idx = prev.findIndex((m) => m.id === match.id);
          if (idx >= 0) {
            return prev.map((m) => (m.id === match.id ? match : m));
          }
          return [match, ...prev];
        });

        setSelectedMatch((curr) => {
          if (curr && curr.id === match.id) {
            return match;
          }
          return curr;
        });

        setLastSyncTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      } else if (type === 'MATCHES_LIST_UPDATED' && Array.isArray(incomingMatches)) {
        setMatches(incomingMatches);
        if (selectedMatchIdRef.current) {
          const found = incomingMatches.find((m) => m.id === selectedMatchIdRef.current);
          if (found) setSelectedMatch(found);
        }
      }
    };

    return () => {
      channel.close();
    };
  }, []);

  // 3. Real-time Server-Sent Events (SSE) listener (cross-port instant sync)
  useEffect(() => {
    if (typeof window === 'undefined' || !('EventSource' in window)) return;

    let es: EventSource | null = null;
    try {
      es = new EventSource('/api/cricket/matches/stream');
      es.onmessage = (event) => {
        try {
          const streamMatches = JSON.parse(event.data);
          if (Array.isArray(streamMatches)) {
            setMatches(streamMatches);
            if (selectedMatchIdRef.current) {
              const active = streamMatches.find((m: any) => m.id === selectedMatchIdRef.current);
              if (active) setSelectedMatch(active);
            }
            setLastSyncTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
          }
        } catch (err) {
          console.error('Error parsing SSE match stream:', err);
        }
      };
    } catch (e) {
      console.warn('SSE connection failed, falling back to polling:', e);
    }

    return () => {
      if (es) es.close();
    };
  }, []);

  // 4. Storage event listener (cross-tab fallback sync)
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'rpl_cricket_active_match' || e.key === 'rpl_cricket_matches_list') {
        loadMatches(false);
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  // 5. Background network poll to server (every 8s if match is live, else 20s; paused in hidden tabs)
  useEffect(() => {
    const hasLiveMatch = matches.some((m) => m.status === 'live' || m.status === 'innings_break');
    const intervalMs = hasLiveMatch ? 8000 : 20000;

    const interval = setInterval(() => {
      if (document.hidden) return;
      loadMatches(false);
    }, intervalMs);

    return () => clearInterval(interval);
  }, [matches]);

  // Filter by Sport & Cricket League
  const sportMatches = matches.filter((m) => {
    const mSport = ((m.teamA as any)?.sportId || 'cricket').toLowerCase();
    if (mSport !== selectedSport) return false;
    if (selectedSport === 'cricket' && selectedLeague !== 'all') {
      const mLeague = ((m.teamA as any)?.league || 'main').toLowerCase();
      if (mLeague !== selectedLeague) return false;
    }
    return true;
  });

  const isSportPreview = sportMatches.length === 0 && selectedSport !== 'cricket';
  const previewForSport: CricketMatch[] = isSportPreview
    ? [
        {
          id: `preview-${selectedSport}-1`,
          tournamentName: 'RPL Season 9',
          matchNumber: 1,
          stage: 'League Match',
          venue: 'RPL Arena',
          oversPerSide: 8,
          status: 'live',
          currentInningsNumber: 1,
          teamA: {
            id: 'p-a',
            name: selectedSport === 'football' ? 'Aashray United FC (Sample)' : selectedSport === 'table-tennis' ? 'Mewar Spinners (Sample)' : 'Aashray Strikers Carrom (Sample)',
            shortName: selectedSport === 'football' ? 'AUF' : selectedSport === 'table-tennis' ? 'MSP' : 'ASC',
            colorCode: '#D97706',
            players: [],
          },
          teamB: {
            id: 'p-b',
            name: selectedSport === 'football' ? 'Shrimad Warriors FC (Sample)' : selectedSport === 'table-tennis' ? 'Surat Smash TT (Sample)' : 'Shrimad Queens Carrom (Sample)',
            shortName: selectedSport === 'football' ? 'SWF' : selectedSport === 'table-tennis' ? 'STT' : 'SQC',
            colorCode: '#2563EB',
            players: [],
          },
          tossWinnerId: 'p-a',
          tossDecision: 'bat',
          innings1: {
            inningsNumber: 1,
            battingTeamId: 'p-a',
            bowlingTeamId: 'p-b',
            totalRuns: 0,
            totalWickets: 0,
            legalBallsBowled: 0,
            extras: { wides: 0, noballs: 0, byes: 0, legbyes: 0, total: 0 },
            activeStrikerId: '',
            activeNonStrikerId: '',
            activeBowlerId: '',
            batsmen: [],
            bowlers: [],
            balls: [],
            currentOverBalls: [],
            fallOfWickets: [],
            isCompleted: false,
          },
          streamOverlayToken: 'preview',
        } as CricketMatch,
      ]
    : [];
  const effectiveSportMatches = isSportPreview ? previewForSport : sportMatches;

  useEffect(() => {
    setSelectedTeamId('all');
  }, [selectedSport, selectedLeague]);

  const existingMatchNums = new Set(matches.map((m) => Number(m.matchNumber)));
  const tbdKnockoutMatches: any[] = [
    { id: 'tbd-36', matchNumber: 36, stage: 'Semi Final', oversPerSide: 6, status: 'upcoming', scheduledAt: '2026-12-26T17:30:00', league: 'womens', teamA: { id: 'tbd-36a', name: 'A1', sportId: 'cricket', league: 'womens', colorCode: '#db2777' }, teamB: { id: 'tbd-36b', name: 'B2', sportId: 'cricket', league: 'womens', colorCode: '#db2777' } },
    { id: 'tbd-37', matchNumber: 37, stage: 'Semi Final', oversPerSide: 6, status: 'upcoming', scheduledAt: '2026-12-26T18:00:00', league: 'womens', teamA: { id: 'tbd-37a', name: 'B1', sportId: 'cricket', league: 'womens', colorCode: '#db2777' }, teamB: { id: 'tbd-37b', name: 'A2', sportId: 'cricket', league: 'womens', colorCode: '#db2777' } },
    { id: 'tbd-45', matchNumber: 45, stage: 'Quarter Final', oversPerSide: 6, status: 'upcoming', scheduledAt: '2026-12-27T12:30:00', league: 'main', teamA: { id: 'tbd-45a', name: 'A1', sportId: 'cricket', league: 'main', colorCode: '#d97706' }, teamB: { id: 'tbd-45b', name: 'B2', sportId: 'cricket', league: 'main', colorCode: '#d97706' } },
    { id: 'tbd-46', matchNumber: 46, stage: 'Quarter Final', oversPerSide: 6, status: 'upcoming', scheduledAt: '2026-12-27T13:15:00', league: 'main', teamA: { id: 'tbd-46a', name: 'B1', sportId: 'cricket', league: 'main', colorCode: '#d97706' }, teamB: { id: 'tbd-46b', name: 'A2', sportId: 'cricket', league: 'main', colorCode: '#d97706' } },
    { id: 'tbd-47', matchNumber: 47, stage: 'Quarter Final', oversPerSide: 6, status: 'upcoming', scheduledAt: '2026-12-27T14:00:00', league: 'main', teamA: { id: 'tbd-47a', name: 'C1', sportId: 'cricket', league: 'main', colorCode: '#d97706' }, teamB: { id: 'tbd-47b', name: 'L2', sportId: 'cricket', league: 'main', colorCode: '#d97706' } },
    { id: 'tbd-48', matchNumber: 48, stage: 'Quarter Final', oversPerSide: 6, status: 'upcoming', scheduledAt: '2026-12-27T14:45:00', league: 'main', teamA: { id: 'tbd-48a', name: 'C2', sportId: 'cricket', league: 'main', colorCode: '#d97706' }, teamB: { id: 'tbd-48b', name: 'L1', sportId: 'cricket', league: 'main', colorCode: '#d97706' } },
    { id: 'tbd-49', matchNumber: 49, stage: 'Semi Final', oversPerSide: 6, status: 'upcoming', scheduledAt: '2026-12-27T15:30:00', league: 'main', teamA: { id: 'tbd-49a', name: 'Winner QF1', sportId: 'cricket', league: 'main', colorCode: '#d97706' }, teamB: { id: 'tbd-49b', name: 'Winner QF3', sportId: 'cricket', league: 'main', colorCode: '#d97706' } },
    { id: 'tbd-50', matchNumber: 50, stage: 'Semi Final', oversPerSide: 6, status: 'upcoming', scheduledAt: '2026-12-27T16:15:00', league: 'main', teamA: { id: 'tbd-50a', name: 'Winner QF2', sportId: 'cricket', league: 'main', colorCode: '#d97706' }, teamB: { id: 'tbd-50b', name: 'Winner QF4', sportId: 'cricket', league: 'main', colorCode: '#d97706' } },
    { id: 'tbd-52', matchNumber: 52, stage: 'Final', oversPerSide: 8, status: 'upcoming', scheduledAt: '2026-12-27T17:45:00', league: 'womens', teamA: { id: 'tbd-52a', name: 'Winner SF1', sportId: 'cricket', league: 'womens', colorCode: '#db2777' }, teamB: { id: 'tbd-52b', name: 'Winner SF2', sportId: 'cricket', league: 'womens', colorCode: '#db2777' } },
    { id: 'tbd-53', matchNumber: 53, stage: 'Final', oversPerSide: 0, status: 'upcoming', scheduledAt: '2026-12-27T18:30:00', league: 'football', teamA: { id: 'tbd-53a', name: 'A1', sportId: 'football', league: 'football', colorCode: '#059669' }, teamB: { id: 'tbd-53b', name: 'A2', sportId: 'football', league: 'football', colorCode: '#059669' } },
  ].filter((k) => {
    if (existingMatchNums.has(k.matchNumber)) return false;
    if (selectedTeamId !== 'all') return false;
    if (filterStatus === 'live' || filterStatus === 'completed') return false;
    if (k.teamA.sportId !== selectedSport) return false;
    if (selectedSport === 'cricket' && selectedLeague !== 'all' && k.league !== selectedLeague) return false;
    return true;
  });

  // Filter matches based on search query, status chip & team filter
  const filteredMatches = [...effectiveSportMatches.filter((m) => {
    if (selectedTeamId !== 'all' && m.teamA?.id !== selectedTeamId && m.teamB?.id !== selectedTeamId) {
      return false;
    }
    if (filterStatus === 'live' && m.status !== 'live' && m.status !== 'innings_break') {
      return false;
    }
    if (filterStatus === 'upcoming' && m.status !== 'upcoming') {
      return false;
    }
    if (filterStatus === 'completed' && m.status !== 'completed') {
      return false;
    }

    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (m.teamA?.name && m.teamA.name.toLowerCase().includes(q)) ||
      (m.teamB?.name && m.teamB.name.toLowerCase().includes(q)) ||
      (m.teamA?.name && m.teamA.name.toLowerCase().includes(q)) ||
      (m.teamB?.name && m.teamB.name.toLowerCase().includes(q)) ||
      (m.venue && m.venue.toLowerCase().includes(q)) ||
      (m.stage && m.stage.toLowerCase().includes(q))
    );
  }), ...tbdKnockoutMatches].sort((a, b) => {
    if (filterStatus === 'completed') {
      const ta = new Date((a as any).updatedAt || (a as any).updated_at || (a as any).scheduledAt || 0).getTime();
      const tb = new Date((b as any).updatedAt || (b as any).updated_at || (b as any).scheduledAt || 0).getTime();
      if (tb !== ta) return tb - ta;
      return Number(b.matchNumber || 0) - Number(a.matchNumber || 0);
    }
    return Number(a.matchNumber || 0) - Number(b.matchNumber || 0);
  });

  const liveMatches = matches.filter(
    (m) => m.status === 'live' || m.status === 'innings_break'
  );
  const isKnockoutMatch = (m: any) => {
    const s = String(m?.stage || '').toLowerCase();
    return (
      s.includes('knockout') ||
      s.includes('quarter') ||
      s.includes('semi') ||
      s.includes('final')
    );
  };
  const leagueMatchesForTable = effectiveSportMatches.filter((m) => !isKnockoutMatch(m));
  const knockoutMatchesForTable = effectiveSportMatches
    .filter((m) => isKnockoutMatch(m))
    .sort((a, b) => Number(a.matchNumber || 0) - Number(b.matchNumber || 0));
  const leagueSportMatches = sportMatches.filter((m) => !isKnockoutMatch(m));
  const standings = calculateStandings(leagueMatchesForTable);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 selection:bg-amber-400 selection:text-slate-950 font-sans flex flex-col">
      {/* ── Sticky Navigation Header (Matching Squads & Schedule) ── */}
      <header className="bg-white/95 backdrop-blur-md border-b border-slate-200 sticky top-0 z-40 transition-shadow duration-200 shadow-2xs">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToHome}
            className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-700 hover:text-amber-600 transition-colors cursor-pointer group"
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
            <span>Back to Home</span>
          </button>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => {
                window.location.href = '/schedule';
              }}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 text-[11px] sm:text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap"
            >
              Schedule →
            </button>
            <button
              type="button"
              onClick={() => {
                window.location.href = '/squad';
              }}
              className="px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-[11px] sm:text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap"
            >
              Teams &amp; Squads →
            </button>
            <div className="flex items-center gap-2">
              <img
                src="/rpl-logo.png"
                alt="RPL Logo"
                className="h-6 w-auto object-contain drop-shadow-2xs"
              />
              <span className="hidden sm:inline text-xs font-black uppercase tracking-wider text-slate-900 font-display">
                Live Scorecard
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* ── Hero Section ── */}
      <section className="relative bg-white border-b border-slate-200 py-10 sm:py-12 px-4 overflow-hidden">
        <div className="absolute top-0 right-1/4 w-96 h-96 rounded-full bg-amber-400/10 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/4 w-96 h-96 rounded-full bg-orange-400/10 blur-3xl pointer-events-none" />
        <div className="max-w-4xl mx-auto text-center relative z-10 space-y-2">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold uppercase tracking-widest shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Ball-by-Ball Live</span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-slate-900 tracking-tight leading-tight">
            Tournament <span className="text-gradient-vibrant">Scorecard</span>
          </h1>
          <p className="text-slate-600 text-sm sm:text-base font-medium max-w-2xl mx-auto">
            Real-time live scores updated ball-by-ball from the Admin Scorer.
          </p>
          <div className="pt-2 flex items-center justify-center gap-2">
            <span className="text-[11px] text-slate-500 font-mono">
              Synced: {lastSyncTime}
            </span>
            <button
              type="button"
              onClick={() => loadMatches(true)}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-all flex items-center space-x-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-amber-600' : 'text-slate-500'}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </section>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">

      {/* ── Sports Navigation & Filter Bar (No Horizontal Scrolling) ── */}
      <div className="sticky top-[56px] z-30 bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 p-2.5 sm:p-3.5 shadow-sm mb-6 space-y-3">
        {/* Sport Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pb-2 border-b border-slate-100">
          {[
            { id: 'cricket', label: 'Cricket', emoji: '🏏' },
            { id: 'football', label: 'Football', emoji: '⚽' },
            // { id: 'table-tennis', label: 'Table Tennis', emoji: '🏓' },
            // { id: 'carrom', label: 'Carrom', emoji: '🎯' },
          ].map((sp) => {
            const baseCount = matches.filter((m) => ((m.teamA as any)?.sportId || 'cricket').toLowerCase() === sp.id).length;
            const tbdCount = baseCount > 0 ? (sp.id === 'cricket' ? 10 : sp.id === 'football' ? 1 : 0) : 0;
            const count = baseCount + tbdCount;
            const isActive = selectedSport === sp.id;
            return (
              <button
                key={sp.id}
                type="button"
                onClick={() => {
                  setSelectedSport(sp.id);
                  setSelectedLeague(activeTab === 'table' ? 'main' : 'all');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer border ${
                  isActive
                    ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <span>{sp.emoji}</span>
                <span>{sp.label}</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${isActive ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-600'}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Cricket League Sub-Pills */}
        {selectedSport === 'cricket' && (
          <div className="flex flex-wrap items-center gap-1.5 pb-2 border-b border-slate-100">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 mr-1">
              League:
            </span>
            {[
              ...(activeTab === 'table' ? [] : [{ id: 'all', label: 'All Leagues' }]),
              { id: 'main', label: 'Flagship Cricket' },
              { id: 'womens', label: "Women's Cricket" },
              { id: 'kaccha-pakka', label: 'Kaccha-Pakka' },
            ].map((lg) => {
              const isActive = selectedLeague === lg.id;
              return (
                <button
                  key={lg.id}
                  type="button"
                  onClick={() => setSelectedLeague(lg.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer border ${
                    isActive
                      ? 'bg-amber-500 text-white border-amber-500 shadow-2xs'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-amber-50'
                  }`}
                >
                  {lg.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Main Tab Switcher (3-Column Grid) */}
        <div className="grid grid-cols-4 gap-1 sm:gap-1.5 p-1 bg-slate-100/80 rounded-xl">
          <button
            type="button"
            onClick={() => setActiveTab('matches')}
            className={`py-1.5 sm:py-2 px-1 rounded-lg text-xs sm:text-sm font-bold tracking-tight transition-all cursor-pointer flex items-center justify-center space-x-1 ${
              activeTab === 'matches'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>Matches</span>
            {liveMatches.length > 0 && (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('table');
              if (selectedLeague === 'all') setSelectedLeague('main');
            }}
            className={`py-1.5 sm:py-2 px-1 rounded-lg text-xs sm:text-sm font-bold tracking-tight transition-all cursor-pointer text-center truncate ${
              activeTab === 'table'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span className="hidden sm:inline">Points </span>Table
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('mvp')}
            className={`px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'mvp'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            Match MVP
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('stats')}
            className={`py-1.5 sm:py-2 px-1 rounded-lg text-xs sm:text-sm font-bold tracking-tight transition-all cursor-pointer text-center ${
              activeTab === 'stats'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Stats
          </button>
        </div>

        {/* Secondary Bar for Matches Tab: Filters + Compact Search (Clean wrapping, no scrollbars) */}
        {activeTab === 'matches' && (
          <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
            {/* Filter Chips (flex-wrap: no horizontal scrollbar) */}
            <div className="flex flex-wrap items-center gap-1.5 py-0.5">
              <button
                type="button"
                onClick={() => setFilterStatus('all')}
                className={`px-2.5 sm:px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
                  filterStatus === 'all'
                    ? 'bg-amber-500 text-slate-950 font-black shadow-2xs'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                All ({matches.length})
              </button>

              <button
                type="button"
                onClick={() => setFilterStatus('live')}
                className={`px-2.5 sm:px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors flex items-center space-x-1.5 whitespace-nowrap ${
                  filterStatus === 'live'
                    ? 'bg-emerald-600 text-white font-black shadow-2xs'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span>Live ({liveMatches.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setFilterStatus('upcoming')}
                className={`px-2.5 sm:px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
                  filterStatus === 'upcoming'
                    ? 'bg-slate-800 text-white font-black shadow-2xs'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                Upcoming
              </button>

              <button
                type="button"
                onClick={() => setFilterStatus('completed')}
                className={`px-2.5 sm:px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
                  filterStatus === 'completed'
                    ? 'bg-slate-800 text-white font-black shadow-2xs'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                Results
              </button>
            </div>

            {/* Team Filter + Compact Search Bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto shrink-0">
              {(() => {
                const sportTeamsMap = new Map<string, string>();
                effectiveSportMatches.forEach((m) => {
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
                    aria-label="Filter matches by team"
                    className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 focus:outline-hidden focus:border-amber-500 focus:ring-1 focus:ring-amber-500 cursor-pointer"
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

              <div className="relative w-full sm:w-56 shrink-0">
                <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-slate-400">
                  <Search className="w-3.5 h-3.5" />
                </div>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search team or venue..."
                  className="w-full pl-8 pr-14 py-1.5 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400 focus:outline-hidden focus:border-amber-500 focus:bg-white focus:ring-1 focus:ring-amber-500 font-medium"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-[11px] text-slate-400 hover:text-slate-700 font-bold"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── Main Tab Content ── */}
      <div className="max-w-3xl mx-auto">
        {/* TAB 1: MATCHES */}
        {activeTab === 'matches' && (
          <div className="space-y-3 sm:space-y-4">
            {/* Match Cards List */}
            {loading ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-400 text-xs sm:text-sm">
                <RefreshCw className="w-5 h-5 animate-spin text-amber-500 mx-auto mb-2" />
                <span>Loading real-time match data...</span>
              </div>
            ) : filteredMatches.length === 0 ? (
              <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-slate-200 p-8 sm:p-10 text-center shadow-xs space-y-2.5">
                <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
                  <Clock className="w-6 h-6" />
                </div>
                <h3 className="font-display font-extrabold text-base sm:text-lg text-slate-900">
                  {searchQuery ? 'No Matches Found' : 'No Matches Scheduled Yet'}
                </h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                  {searchQuery
                    ? 'No matches match your search query. Try searching for a different team or venue.'
                    : 'As soon as an admin or scorer creates or scores a match in the Admin Scorer portal, it will immediately appear here with live ball-by-ball updates.'}
                </p>
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="text-xs font-bold text-amber-600 hover:text-amber-700 underline cursor-pointer"
                  >
                    Clear search filter
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {filteredMatches.map((match) =>
                  selectedSport === 'cricket' ? (
                    <MatchCard
                      key={match.id}
                      match={match}
                      onSelect={(m, view = 'scorecard') => {
                        setSelectedMatchView(view);
                        setSelectedMatch(m);
                      }}
                    />
                  ) : (
                    <div
                      key={match.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedNonCricketMatch(match)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedNonCricketMatch(match);
                        }
                      }}
                      className="bg-white rounded-2xl border border-slate-200 hover:border-amber-400 hover:bg-amber-50/20 p-4 sm:p-5 shadow-2xs hover:shadow-md transition-all cursor-pointer space-y-3"
                    >
                      <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <span>
                          {match.stage || 'League Match'} •{' '}
                          {selectedSport === 'football'
                            ? '20m / Half'
                            : selectedSport === 'table-tennis'
                              ? 'Best of 3 Sets • Singles'
                              : 'Singles • 25 Pts Target'}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                            match.status === 'live'
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                              : 'bg-amber-100 text-amber-900 border border-amber-200'
                          }`}
                        >
                          {match.status === 'live' ? '● LIVE' : match.status || 'UPCOMING'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-4 py-2 border-y border-slate-100">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {String(match.id || '').startsWith('tbd-') ? (
                            <span
                              className="w-8 h-8 rounded-xl text-white font-black text-xs flex items-center justify-center shrink-0"
                              style={{ backgroundColor: match.teamA.colorCode || '#059669' }}
                            >
                              {match.teamA.name}
                            </span>
                          ) : (
                            <img
                              src={`${((import.meta as any).env?.VITE_API_URL || (typeof window !== 'undefined' && window.location.hostname === 'localhost' ? 'http://localhost:5005' : 'https://rpl-api-w3x1.onrender.com')).replace(/\/+$/, '').replace(/\/api$/, '')}/team-logos/${encodeURIComponent(String(match.teamA.name || '').toLowerCase() === "nandu's nawabs" ? 'Natkhat Nandus.png' : `${match.teamA.name}.png`)}`}
                              alt={match.teamA.name}
                              className="w-8 h-8 rounded-xl object-cover bg-white border border-slate-200 shrink-0 shadow-2xs"
                            />
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (match.teamA.id) {
                                window.location.hash = `/squad?team=${encodeURIComponent(match.teamA.id)}`;
                              }
                            }}
                            className="font-extrabold text-sm text-slate-900 hover:text-amber-700 hover:underline truncate text-left cursor-pointer transition-colors"
                            title="View team squad"
                          >
                            {match.teamA.name}
                          </button>
                        </div>
                        <div className="font-mono font-black text-base text-slate-900 shrink-0">
                          {match.status === 'upcoming'
                            ? 'VS'
                            : selectedSport === 'football'
                              ? '2 – 1'
                              : selectedSport === 'table-tennis'
                                ? '2 – 1'
                                : '18 – 12'}
                        </div>
                        <div className="flex items-center gap-2.5 min-w-0 justify-end">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (match.teamB.id) {
                                window.location.hash = `/squad?team=${encodeURIComponent(match.teamB.id)}`;
                              }
                            }}
                            className="font-extrabold text-sm text-slate-900 hover:text-amber-700 hover:underline truncate text-right cursor-pointer transition-colors"
                            title="View team squad"
                          >
                            {match.teamB.name}
                          </button>
                          {String(match.id || '').startsWith('tbd-') ? (
                            <span
                              className="w-8 h-8 rounded-xl text-white font-black text-xs flex items-center justify-center shrink-0"
                              style={{ backgroundColor: match.teamB.colorCode || '#059669' }}
                            >
                              {match.teamB.name}
                            </span>
                          ) : (
                            <img
                              src={`${((import.meta as any).env?.VITE_API_URL || (typeof window !== 'undefined' && window.location.hostname === 'localhost' ? 'http://localhost:5005' : 'https://rpl-api-w3x1.onrender.com')).replace(/\/+$/, '').replace(/\/api$/, '')}/team-logos/${encodeURIComponent(String(match.teamB.name || '').toLowerCase() === "nandu's nawabs" ? 'Natkhat Nandus.png' : `${match.teamB.name}.png`)}`}
                              alt={match.teamB.name}
                              className="w-8 h-8 rounded-xl object-cover bg-white border border-slate-200 shrink-0 shadow-2xs"
                            />
                          )}
                        </div>
                      </div>
                      <div className="text-xs font-semibold text-slate-500 flex items-center justify-between">
                        <span>
                          {match.status === 'upcoming'
                            ? match.scheduledAt
                              ? new Date(match.scheduledAt).toLocaleString('en-IN', {
                                  day: '2-digit',
                                  month: 'short',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : 'Time TBA'
                            : selectedSport === 'football'
                              ? "2nd Half • 32'"
                              : selectedSport === 'table-tennis'
                                ? 'Sets: 11-8, 9-11, 11-6'
                                : 'Board 5 of 8'}
                        </span>
                        <span>
                          {match.resultSummary ||
                            (match.status === 'upcoming'
                              ? 'Upcoming'
                              : match.status === 'completed'
                                ? 'Completed'
                                : 'In Progress')}
                        </span>
                      </div>
                    </div>
                  )
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: TABLE */}
        {activeTab === 'mvp' && (
          <div className="space-y-3">
            {sportMatches.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-400">
                No matches available yet.
              </div>
            ) : (
              sportMatches.map((m) => {
                const playerPts = new Map<string, { name: string; team: string; pts: number; summary: string[]; breakdown: string[] }>();
                const addInnings = (inn: any, batTeamName: string, bowlTeamName: string) => {
                  if (!inn) return;
                  for (const b of inn.batsmen || []) {
                    if (b.balls === 0 && b.runs === 0) continue;
                    const rPts = b.runs || 0;
                    const fPts = b.fours || 0;
                    const sPts = (b.sixes || 0) * 2;
                    const pts = rPts + fPts + sPts;
                    const cur = playerPts.get(b.playerId) || { name: b.name, team: batTeamName, pts: 0, summary: [] as string[], breakdown: [] as string[] };
                    cur.pts += pts;
                    cur.summary.push(`${b.runs}(${b.balls})`);
                    cur.breakdown.push(`Batting: ${rPts} runs (+${rPts}) + ${b.fours || 0}×4s (+${fPts}) + ${b.sixes || 0}×6s (+${sPts}) = ${pts} pts`);
                    playerPts.set(b.playerId, cur);
                  }
                  for (const bw of inn.bowlers || []) {
                    if (bw.legalBalls === 0 && bw.wickets === 0) continue;
                    const wPts = (bw.wickets || 0) * 20;
                    const mPts = (bw.maidens || 0) * 10;
                    const pts = wPts + mPts;
                    const cur = playerPts.get(bw.playerId) || { name: bw.name, team: bowlTeamName, pts: 0, summary: [] as string[], breakdown: [] as string[] };
                    cur.pts += pts;
                    cur.summary.push(`${bw.wickets}/${bw.runsConceded}`);
                    cur.breakdown.push(`Bowling: ${bw.wickets || 0}×wkts (+${wPts}) + ${bw.maidens || 0}×maidens (+${mPts}) = ${pts} pts`);
                    playerPts.set(bw.playerId, cur);
                  }
                  const fieldingCounts = new Map<string, number>();
                  for (const ball of inn.balls || []) {
                    if (ball.isWicket && ball.fielderName) {
                      const fName = String(ball.fielderName).trim();
                      fieldingCounts.set(fName, (fieldingCounts.get(fName) || 0) + 1);
                    }
                  }
                  for (const [fName, count] of fieldingCounts.entries()) {
                    const fPts = count * 10;
                    const existingEntry = Array.from(playerPts.entries()).find(([, v]) => v.name === fName);
                    if (existingEntry) {
                      existingEntry[1].pts += fPts;
                      existingEntry[1].breakdown.push(`Fielding: ${count}×dismissal (+${fPts}) = ${fPts} pts`);
                    } else {
                      playerPts.set(`fielder-${fName}`, {
                        name: fName,
                        team: bowlTeamName,
                        pts: fPts,
                        summary: [`${count} field`],
                        breakdown: [`Fielding: ${count}×dismissal (+${fPts}) = ${fPts} pts`],
                      });
                    }
                  }
                };
                if (m.innings1) {
                  const t1 = m.innings1.battingTeamId === m.teamA.id ? m.teamA.name : m.teamB.name;
                  const t2 = m.innings1.battingTeamId === m.teamA.id ? m.teamB.name : m.teamA.name;
                  addInnings(m.innings1, t1, t2);
                }
                if (m.innings2) {
                  const t1 = m.innings2.battingTeamId === m.teamA.id ? m.teamA.name : m.teamB.name;
                  const t2 = m.innings2.battingTeamId === m.teamA.id ? m.teamB.name : m.teamA.name;
                  addInnings(m.innings2, t1, t2);
                }
                const top = Array.from(playerPts.values()).sort((a, b) => b.pts - a.pts)[0];
                const shortName = (n: string) => {
                  const p = String(n || '').trim().split(/\s+/);
                  return p.length >= 3 ? `${p[0]} ${p[p.length - 1]}` : n;
                };
                const isExpanded = expandedMvpMatchId === m.id;
                return (
                  <div key={m.id} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-2">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Match #{m.matchNumber} • {m.teamA.name} vs {m.teamB.name}
                        </div>
                        {top ? (
                          <div className="mt-1 flex items-center gap-2 flex-wrap">
                            <span className="font-extrabold text-sm text-slate-900">{shortName(top.name)}</span>
                            <span className="text-xs font-semibold text-slate-500">({top.team})</span>
                            <span className="text-xs font-mono text-slate-600">• {top.summary.join(' | ')}</span>
                          </div>
                        ) : (
                          <div className="mt-1 text-xs text-slate-400">No stats recorded yet</div>
                        )}
                      </div>
                      {top && (
                        <button
                          type="button"
                          onClick={() => setExpandedMvpMatchId(isExpanded ? null : m.id)}
                          className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 font-mono font-black text-xs shrink-0 cursor-pointer transition-colors"
                          title="Click to view points breakdown"
                        >
                          {top.pts} PTS {isExpanded ? '▲' : '▼'}
                        </button>
                      )}
                    </div>
                    {isExpanded && top && (
                      <div className="pt-2 border-t border-slate-100 text-xs text-slate-600 space-y-1 font-mono">
                        {top.breakdown.map((line, i) => (
                          <div key={i}>{line}</div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {activeTab === 'table' && (
          <div className="space-y-4">
            <StandingsTable
              standings={standings}
              matches={leagueSportMatches}
              onSelectMatch={(m) => {
                setSelectedMatch(m);
              }}
            />

            {knockoutMatchesForTable.length > 0 && (
              <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-slate-200/90 p-3 sm:p-5 shadow-xs space-y-3 sm:space-y-4 text-slate-900 overflow-hidden">
                <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                  <div>
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center space-x-1.5 sm:space-x-2">
                      <Trophy className="w-4 h-4 text-rose-600 shrink-0" />
                      <span>Knockout Stage</span>
                    </h3>
                    <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                      Knockout matches do not affect the league points table
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold text-[10px] sm:text-xs border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-2.5">#</th>
                        <th className="py-2.5 px-2">Stage</th>
                        <th className="py-2.5 px-2">Matchup</th>
                        <th className="py-2.5 px-2 text-right">Status / Result</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {knockoutMatchesForTable.map((m, idx) => {
                        const isCompleted = m.status === 'completed';
                        const isLive = m.status === 'live' || m.status === 'innings_break';
                        const rawStage = String(m.stage || '');
                        const lowerStage = rawStage.toLowerCase();
                        const hasSpecificStage =
                          lowerStage.includes('quarter') ||
                          lowerStage.includes('semi') ||
                          lowerStage.includes('final');
                        const displayStage = hasSpecificStage
                          ? rawStage
                          : knockoutMatchesForTable.length === 3
                            ? idx < 2
                              ? `Semi-Final ${idx + 1}`
                              : 'Final'
                            : idx < 4
                              ? `Quarter-Final ${idx + 1}`
                              : idx < 6
                                ? `Semi-Final ${idx - 3}`
                                : 'Final';
                        return (
                          <tr
                            key={m.id}
                            onClick={() => setSelectedMatch(m)}
                            className="hover:bg-amber-50/25 transition-colors cursor-pointer"
                          >
                            <td className="py-2.5 px-2.5 font-mono font-bold text-slate-400 text-xs whitespace-nowrap">
                              M{m.matchNumber}
                            </td>
                            <td className="py-2.5 px-2 text-[11px] sm:text-xs font-semibold text-slate-700 whitespace-nowrap">
                              {displayStage}
                            </td>
                            <td className="py-2.5 px-2 font-bold text-slate-900">
                              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                                <span className="inline-flex items-center gap-1">
                                  <span
                                    className="w-2 h-2 rounded-full shrink-0"
                                    style={{ backgroundColor: m.teamA?.colorCode || '#F59E0B' }}
                                  />
                                  <span>{m.teamA?.name || 'TBD'}</span>
                                </span>
                                <span className="text-slate-400 font-normal text-[11px]">vs</span>
                                <span className="inline-flex items-center gap-1">
                                  <span
                                    className="w-2 h-2 rounded-full shrink-0"
                                    style={{ backgroundColor: m.teamB?.colorCode || '#0891B2' }}
                                  />
                                  <span>{m.teamB?.name || 'TBD'}</span>
                                </span>
                              </div>
                            </td>
                            <td className="py-2.5 px-2 text-right whitespace-nowrap">
                              {isCompleted ? (
                                <span className="text-emerald-700 font-bold text-[11px] sm:text-xs">
                                  {m.resultSummary || 'Completed'}
                                </span>
                              ) : isLive ? (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-200">
                                  LIVE
                                </span>
                              ) : (
                                <span className="text-slate-400 text-[11px] sm:text-xs">Upcoming</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: STATS */}
        {activeTab === 'stats' && (
          <div className="space-y-4">
            <LeadersStats matches={effectiveSportMatches} />
          </div>
        )}
      </div>

      {/* ── Comprehensive Scorecard Detail Modal ── */}
      <MatchDetailsModal
        match={selectedMatch}
        initialView={selectedMatchView}
        onClose={() => setSelectedMatch(null)}
      />

      {/* ── Non-Cricket Match Detail Modal ── */}
      {selectedNonCricketMatch && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedNonCricketMatch(null)}
        >
          <div
            className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-black uppercase tracking-wider text-amber-600">
                  {selectedSport === 'football'
                    ? 'Football Match'
                    : selectedSport === 'table-tennis'
                      ? 'Table Tennis Match'
                      : 'Carrom Match'}
                </p>
                <h3 className="text-base font-extrabold text-slate-900">
                  {selectedNonCricketMatch.stage || 'League Match'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNonCricketMatch(null)}
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    if (selectedNonCricketMatch.teamA.id) {
                      window.location.hash = `/squad?team=${encodeURIComponent(selectedNonCricketMatch.teamA.id)}`;
                    }
                  }}
                  className="font-extrabold text-sm text-slate-900 hover:text-amber-700 hover:underline text-left cursor-pointer"
                >
                  {selectedNonCricketMatch.teamA.name}
                </button>
                <span className="font-mono font-black text-lg text-slate-900 shrink-0">
                  {selectedSport === 'football'
                    ? '2 – 1'
                    : selectedSport === 'table-tennis'
                      ? '2 – 1'
                      : '18 – 12'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (selectedNonCricketMatch.teamB.id) {
                      window.location.hash = `/squad?team=${encodeURIComponent(selectedNonCricketMatch.teamB.id)}`;
                    }
                  }}
                  className="font-extrabold text-sm text-slate-900 hover:text-amber-700 hover:underline text-right cursor-pointer"
                >
                  {selectedNonCricketMatch.teamB.name}
                </button>
              </div>

              <div className="space-y-2 text-xs text-slate-600 font-semibold">
                {selectedSport === 'football' && (
                  <>
                    <div className="flex justify-between py-1.5 border-b border-slate-100">
                      <span>Half / Clock</span>
                      <span className="font-bold text-slate-900">2nd Half • 32&apos;</span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-slate-100">
                      <span>Format</span>
                      <span className="font-bold text-slate-900">20m / Half • 7-a-side</span>
                    </div>
                  </>
                )}
                {selectedSport === 'table-tennis' && (
                  <>
                    <div className="flex justify-between py-1.5 border-b border-slate-100">
                      <span>Set Scores</span>
                      <span className="font-bold text-slate-900 font-mono">11-8, 9-11, 11-6</span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-slate-100">
                      <span>Format</span>
                      <span className="font-bold text-slate-900">Best of 3 Sets • Singles</span>
                    </div>
                  </>
                )}
                {selectedSport === 'carrom' && (
                  <>
                    <div className="flex justify-between py-1.5 border-b border-slate-100">
                      <span>Board Progress</span>
                      <span className="font-bold text-slate-900">Board 5 of 8</span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-slate-100">
                      <span>Target</span>
                      <span className="font-bold text-slate-900">25 Points</span>
                    </div>
                  </>
                )}
                <div className="flex justify-between py-1.5">
                  <span>Venue</span>
                  <span className="font-bold text-slate-900">{selectedNonCricketMatch.venue || 'RPL Arena'}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      </main>

      {showBoundaryAnimation && (
        <BoundaryStrikeAnimation
          key={boundaryAnimKey}
          runs={boundaryRuns}
          onComplete={() => setShowBoundaryAnimation(false)}
        />
      )}

      {showWicketAnimation && (
        <WicketStrikeAnimation
          key={wicketAnimKey}
          onComplete={() => setShowWicketAnimation(false)}
        />
      )}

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
