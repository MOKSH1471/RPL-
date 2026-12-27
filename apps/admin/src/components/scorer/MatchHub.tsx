import React, { useState } from 'react';
import {
  Trophy,
  Plus,
  Play,
  RotateCcw,
  Calendar,
  MapPin,
  Clock,
  Swords,
  ChevronRight,
  Activity,
  ShieldCheck,
  CheckCircle2,
  Trash2,
  FileText,
  Edit3,
} from 'lucide-react';
import { CricketMatch } from '@/types/cricket';
import { getDriveDirectImageUrl } from '@/lib/exportUtils';
import { formatOvers } from '@/lib/cricketMockData';
import { useEscapeKey } from '@/lib/useEscapeKey';

interface MatchHubProps {
  matches: CricketMatch[];
  activeMatchId?: string;
  isScorecardAdmin?: boolean;
  onSelectMatch: (match: CricketMatch) => void;
  onOpenScheduleWizard: () => void;
  onResetMatch: (matchId: string) => void;
  onDeleteMatch: (matchId: string) => void;
  onEditMatch?: (match: CricketMatch) => void;
}

// Season 9 TBD knockout placeholders (QF #45-#48 & SF #49-#50 updated Dec 27)
const KNOCKOUT_PLACEHOLDERS = [
  { id: 'tbd-36', matchNumber: 36, sport: 'cricket', league: 'womens', stage: 'Semi Final', label: 'A1 vs B2', time: '26 Dec · 5:30 PM', overs: 6 },
  { id: 'tbd-37', matchNumber: 37, sport: 'cricket', league: 'womens', stage: 'Semi Final', label: 'B1 vs A2', time: '26 Dec · 6:00 PM', overs: 6 },
  { id: 'tbd-45', matchNumber: 45, sport: 'cricket', league: 'main', stage: 'Quarter Final', label: 'QF 1 · A1 vs B2', time: '27 Dec · 1:00 PM', overs: 6 },
  { id: 'tbd-46', matchNumber: 46, sport: 'cricket', league: 'main', stage: 'Quarter Final', label: 'QF 2 · B1 vs A2', time: '27 Dec · 1:35 PM', overs: 6 },
  { id: 'tbd-47', matchNumber: 47, sport: 'cricket', league: 'main', stage: 'Quarter Final', label: 'QF 3 · C1 vs L2', time: '27 Dec · 2:10 PM', overs: 6 },
  { id: 'tbd-48', matchNumber: 48, sport: 'cricket', league: 'main', stage: 'Quarter Final', label: 'QF 4 · C2 vs L1', time: '27 Dec · 2:45 PM', overs: 6 },
  { id: 'tbd-49', matchNumber: 49, sport: 'cricket', league: 'main', stage: 'Semi Final', label: 'SF 1 · Winner QF1 vs Winner QF3', time: '27 Dec · 3:20 PM', overs: 6 },
  { id: 'tbd-50', matchNumber: 50, sport: 'cricket', league: 'main', stage: 'Semi Final', label: 'SF 2 · Winner QF2 vs Winner QF4', time: '27 Dec · 3:55 PM', overs: 6 },
  { id: 'tbd-52', matchNumber: 52, sport: 'cricket', league: 'womens', stage: 'Final', label: "Women's Final · Winner SF1 vs SF2", time: '27 Dec · 5:45 PM', overs: 8 },
  { id: 'tbd-53', matchNumber: 53, sport: 'football', league: 'football', stage: 'Final', label: 'Football Final · A1 vs A2', time: '27 Dec · 6:30 PM', overs: 0 },
  { id: 'tbd-54', matchNumber: 54, sport: 'cricket', league: 'main', stage: 'Final', label: 'Main Final · Winner SF1 vs SF2', time: '27 Dec · 7:00 PM', overs: 8 },
];

const readHiddenTbd = (): string[] => {
  try {
    const raw = localStorage.getItem('rpl_tbd_knockouts_hidden');
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const MatchHub: React.FC<MatchHubProps> = ({
  matches,
  activeMatchId,
  isScorecardAdmin = false,
  onSelectMatch,
  onOpenScheduleWizard,
  onResetMatch,
  onDeleteMatch,
  onEditMatch,
}) => {
  const [matchToDelete, setMatchToDelete] = useState<CricketMatch | null>(null);
  const [leagueFilter, setLeagueFilter] = useState<'all' | 'main' | 'womens' | 'kaccha-pakka'>('all');

  useEscapeKey(Boolean(matchToDelete), () => setMatchToDelete(null));

  const getMatchLeague = (m: CricketMatch) => m.teamA?.league || m.teamB?.league || 'main';
  const formatLeagueLabel = (league: string) => {
    if (league === 'womens') return "Women's";
    if (league === 'kaccha-pakka') return 'Kaccha-Pakka';
    return 'Main';
  };

  const hasCricketMatches = matches.some(
    (m) => String((m.teamA as any)?.sportId || (m as any).sportId || (m as any).sport_id || 'cricket').toLowerCase() === 'cricket'
  );
  const filteredMatches = (
    !hasCricketMatches || leagueFilter === 'all'
      ? [...matches]
      : matches.filter((m) => getMatchLeague(m) === leagueFilter)
  ).sort((a, b) => Number(a.matchNumber || 0) - Number(b.matchNumber || 0));

  const [hiddenTbdIds, setHiddenTbdIds] = React.useState<string[]>(() => readHiddenTbd());
  const removeTbdKnockout = (id: string) => {
    setHiddenTbdIds((prev) => {
      const next = prev.includes(id) ? prev : [...prev, id];
      try {
        localStorage.setItem('rpl_tbd_knockouts_hidden', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };
  const visibleTbdKnockouts = KNOCKOUT_PLACEHOLDERS.filter((k) => {
    if (hiddenTbdIds.includes(k.id)) return false;
    if (hasCricketMatches && k.sport !== 'cricket') return false;
    if (hasCricketMatches && leagueFilter !== 'all') return k.league === leagueFilter;
    if (!hasCricketMatches && matches.length > 0) return k.sport === 'football';
    return true;
  });

  const liveCount = filteredMatches.filter((m) => m.status === 'live').length;
  const completedCount = filteredMatches.filter((m) => m.status === 'completed').length;
  const upcomingCount =
    filteredMatches.filter((m) => m.status === 'upcoming').length + visibleTbdKnockouts.length;

  return (
    <div className="space-y-6 text-slate-900 font-sans">
      {/* ── Top Header & Stats Strip ── */}
      <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-black text-[10px] uppercase tracking-wider">
              {isScorecardAdmin ? 'Ground Scorer' : 'Admin & Scorer'}
            </span>
            <span className="text-xs font-bold text-slate-500">Live Match Operations</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-950 tracking-tight mt-1">
            RPL Matches & Live Scorer
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {isScorecardAdmin
              ? 'Select an upcoming or live match fixture to conduct the toss and manage live ball-by-ball scoring'
              : 'Schedule tournament fixtures, conduct tosses, and manage ball-by-ball live scoring'}
          </p>
        </div>
      </div>

      {/* ── Match Status Metrics ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
            Total Matches
          </span>
          <span className="text-2xl font-black text-slate-900 font-mono mt-1 block">
            {filteredMatches.length + visibleTbdKnockouts.length}
          </span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-amber-200 shadow-2xs">
          <div className="flex items-center space-x-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[10px] uppercase font-bold text-amber-800 tracking-wider">
              Live Scoring
            </span>
          </div>
          <span className="text-2xl font-black text-emerald-600 font-mono mt-1 block">
            {liveCount}
          </span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
            Upcoming
          </span>
          <span className="text-2xl font-black text-cyan-600 font-mono mt-1 block">
            {upcomingCount}
          </span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
            Completed
          </span>
          <span className="text-2xl font-black text-slate-700 font-mono mt-1 block">
            {completedCount}
          </span>
        </div>
      </div>

      {/* ── Matches Listing ── */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-extrabold text-lg text-slate-900">Tournament Match Cards</h3>
          <span className="text-xs text-slate-500 font-semibold">
            {matches.length} {matches.length === 1 ? 'match' : 'matches'} listed
          </span>
        </div>

        {matches.length === 0 ? (
          <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-12 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 mx-auto flex items-center justify-center">
              <Swords className="w-7 h-7" />
            </div>
            <div>
              <h4 className="font-black text-base text-slate-900">No Matches Scheduled Yet</h4>
              <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
                {isScorecardAdmin
                  ? 'No tournament fixtures are currently scheduled. The Tournament Committee will schedule upcoming matches.'
                  : 'Click the "Schedule New Match" button above to pick teams, set overs, and perform the toss.'}
              </p>
            </div>
            {!isScorecardAdmin && (
              <button
                type="button"
                onClick={onOpenScheduleWizard}
                className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-xs transition-all cursor-pointer inline-flex items-center space-x-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Schedule First Match</span>
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {hasCricketMatches && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 bg-white border border-slate-200/80 p-1.5 rounded-2xl shadow-2xs">
                {[
                  { id: 'all' as const, label: 'All Leagues' },
                  { id: 'main' as const, label: 'Main Cricket' },
                  { id: 'womens' as const, label: "Women's" },
                  { id: 'kaccha-pakka' as const, label: 'Kaccha-Pakka' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setLeagueFilter(opt.id)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      leagueFilter === opt.id
                        ? 'bg-slate-900 text-amber-300 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <span className="text-xs font-bold text-slate-400">
                Showing {filteredMatches.length} of {matches.length} matches
              </span>
            </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredMatches.map((match) => {
              const currentInnings =
                match.currentInningsNumber === 1
                  ? match.innings1
                  : match.innings2 || match.innings1;
              const battingTeam =
                currentInnings.battingTeamId === match.teamA.id ? match.teamA : match.teamB;
              const bowlingTeam =
                currentInnings.battingTeamId === match.teamA.id ? match.teamB : match.teamA;
              const isMatchActive = match.id === activeMatchId;

              const tossWinner =
                match.tossWinnerId === match.teamA.id ? match.teamA : match.teamB;

              return (
                <div
                  key={match.id}
                  className={`bg-white rounded-3xl border p-5 transition-all shadow-xs hover:shadow-md flex flex-col justify-between ${
                    isMatchActive
                      ? 'border-amber-400 ring-2 ring-amber-400/20'
                      : 'border-slate-200'
                  }`}
                >
                  <div className="space-y-4">
                    {/* Header Strip */}
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100 text-xs text-slate-500">
                      <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                        <span className="font-extrabold text-slate-900">Match #{match.matchNumber}</span>
                        <span>•</span>
                        <span>{match.stage}</span>
                        <span>•</span>
                        <span className="font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                          {match.oversPerSide} Ov
                        </span>
                        <span
                          className={`font-bold px-2 py-0.5 rounded text-[10px] ${
                            getMatchLeague(match) === 'womens'
                              ? 'bg-pink-50 text-pink-700 border border-pink-200'
                              : getMatchLeague(match) === 'kaccha-pakka'
                              ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {formatLeagueLabel(getMatchLeague(match))}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-semibold text-[10px] whitespace-nowrap">
                          {match.scheduledAt
                            ? new Date(match.scheduledAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
                            : 'Time TBA'}
                        </span>
                        {match.status === 'live' && (
                          <>
                            <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 font-bold text-[10px] whitespace-nowrap">
                              {match.currentInningsNumber === 2 ? '2nd Innings' : '1st Innings'}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold text-[10px] whitespace-nowrap flex items-center space-x-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                              <span>LIVE</span>
                            </span>
                          </>
                        )}
                        {match.status === 'upcoming' && (
                          <span className="px-2.5 py-0.5 rounded-md bg-cyan-50 border border-cyan-200 text-cyan-800 font-extrabold text-[10px] whitespace-nowrap flex items-center space-x-1">
                            <Clock className="w-3 h-3 text-cyan-600" />
                            <span>UPCOMING</span>
                          </span>
                        )}
                        {match.status === 'completed' && (
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold text-[10px] whitespace-nowrap">
                            COMPLETED
                          </span>
                        )}

                        {!isScorecardAdmin && match.status !== 'completed' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setMatchToDelete(match);
                            }}
                            className="p-1 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                            title="Delete Match"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Team VS Display */}
                    <div className="grid grid-cols-5 items-center py-1">
                      {/* Team A */}
                      <div className="col-span-2 flex items-center space-x-3">
                        <div
                          className="w-10 h-10 rounded-2xl flex items-center justify-center font-black text-white text-sm shadow-xs shrink-0"
                          style={{ backgroundColor: match.teamA.colorCode }}
                        >
                          {match.teamA.logoUrl ? (
                            <img src={getDriveDirectImageUrl(match.teamA.logoUrl)} alt={match.teamA.name} className="w-full h-full object-cover rounded-2xl" />
                          ) : (
                            match.teamA.shortName || match.teamA.name.slice(0, 2).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-extrabold text-sm text-slate-900 truncate">
                            {match.teamA.name}
                          </h4>
                          <span className="text-[11px] text-slate-500">
                            {match.teamA.players.length} players
                          </span>
                        </div>
                      </div>

                      {/* VS Center */}
                      <div className="col-span-1 text-center">
                        <span className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 inline-flex items-center justify-center font-black text-xs text-slate-400">
                          VS
                        </span>
                      </div>

                      {/* Team B */}
                      <div className="col-span-2 flex items-center justify-end space-x-3 text-right">
                        <div className="min-w-0">
                          <h4 className="font-extrabold text-sm text-slate-900 truncate">
                            {match.teamB.name}
                          </h4>
                          <span className="text-[11px] text-slate-500">
                            {match.teamB.players.length} players
                          </span>
                        </div>
                        <div
                          className="w-10 h-10 rounded-2xl flex items-center justify-center font-black text-white text-sm shadow-xs shrink-0"
                          style={{ backgroundColor: match.teamB.colorCode }}
                        >
                          {match.teamB.logoUrl ? (
                            <img src={getDriveDirectImageUrl(match.teamB.logoUrl)} alt={match.teamB.name} className="w-full h-full object-cover rounded-2xl" />
                          ) : (
                            match.teamB.shortName || match.teamB.name.slice(0, 2).toUpperCase()
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Score or Toss Result Banner */}
                    {match.status === 'upcoming' ? (
                      <div className="p-3.5 rounded-2xl bg-cyan-50/70 border border-cyan-200/80 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-cyan-800 font-bold flex items-center space-x-1.5">
                            <Clock className="w-3.5 h-3.5 text-cyan-600" />
                            <span>Fixture Scheduled</span>
                          </span>
                          <span className="font-extrabold text-[11px] text-cyan-900 bg-cyan-100/80 px-2 py-0.5 rounded-md">
                            {match.tossWinnerId ? 'Toss Decided' : 'Toss Pending'}
                          </span>
                        </div>

                        <div className="pt-1.5 border-t border-cyan-200/50 flex items-center justify-between text-xs">
                          <span className="text-slate-600 font-medium">
                            {match.teamA.shortName || match.teamA.name.slice(0, 2).toUpperCase()} vs {match.teamB.name}
                          </span>
                          <span className="font-bold text-slate-800">
                            {match.oversPerSide} Overs Per Side
                          </span>
                        </div>
                        {(match.status as string) === 'completed' && match.resultSummary && (
                          <div className="pt-1.5 border-t border-slate-200/60 space-y-0.5">
                            <div className="text-xs font-extrabold text-emerald-700">
                              {match.resultSummary}
                            </div>
                            {(() => {
                              const ptsMap = new Map<string, { name: string; pts: number }>();
                              const addInn = (inn: any) => {
                                if (!inn) return;
                                for (const b of inn.batsmen || []) {
                                  const p = (b.runs || 0) + (b.fours || 0) + (b.sixes || 0) * 2;
                                  if (p > 0) {
                                    const cur = ptsMap.get(b.playerId) || { name: b.name, pts: 0 };
                                    cur.pts += p;
                                    ptsMap.set(b.playerId, cur);
                                  }
                                }
                                for (const bw of inn.bowlers || []) {
                                  const p = (bw.wickets || 0) * 20 + (bw.maidens || 0) * 10;
                                  if (p > 0) {
                                    const cur = ptsMap.get(bw.playerId) || { name: bw.name, pts: 0 };
                                    cur.pts += p;
                                    ptsMap.set(bw.playerId, cur);
                                  }
                                }
                                for (const ball of inn.balls || []) {
                                  if (ball.isWicket && ball.fielderName) {
                                    const fName = String(ball.fielderName).trim();
                                    const existing = Array.from(ptsMap.values()).find((v) => v.name === fName);
                                    if (existing) existing.pts += 10;
                                    else ptsMap.set(`fielder-${fName}`, { name: fName, pts: 10 });
                                  }
                                }
                              };
                              addInn(match.innings1);
                              addInn(match.innings2);
                              const mvp = Array.from(ptsMap.values()).sort((a, b) => b.pts - a.pts)[0];
                              if (!mvp) return null;
                              const parts = String(mvp.name || '').trim().split(/\s+/);
                              const shortMvp = parts.length >= 3 ? `${parts[0]} ${parts[parts.length - 1]}` : mvp.name;
                              return (
                                <div className="text-[11px] font-bold text-amber-800">
                                  MVP: {shortMvp} ({mvp.pts} pts)
                                </div>
                              );
                            })()}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-500 font-semibold">Toss Result:</span>
                          <span className="font-bold text-amber-800">
                            {tossWinner.name} won &amp; elected to {match.tossDecision}
                          </span>
                        </div>

                        <div className="space-y-1 pt-1 border-t border-slate-200/60">
                          {(() => {
                            const inn1Team = match.innings1.battingTeamId === match.teamA.id ? match.teamA : match.teamB;
                            const inn2Team = inn1Team.id === match.teamA.id ? match.teamB : match.teamA;
                            return (
                              <>
                                <div className="flex items-baseline justify-between">
                                  <span className="text-xs font-bold text-slate-700">{inn1Team.name}:</span>
                                  <div className="flex items-baseline space-x-2">
                                    <span className="font-mono font-black text-base text-slate-950">
                                      {match.innings1.totalRuns}/{match.innings1.totalWickets}
                                    </span>
                                    <span className="font-mono text-[11px] text-slate-500 font-semibold">
                                      ({formatOvers(match.innings1.legalBallsBowled)}/{match.oversPerSide} ov)
                                    </span>
                                  </div>
                                </div>
                                <div className="flex items-baseline justify-between">
                                  <span className="text-xs font-bold text-slate-700">{inn2Team.name}:</span>
                                  <div className="flex items-baseline space-x-2">
                                    <span className="font-mono font-black text-base text-slate-950">
                                      {match.innings2 ? `${match.innings2.totalRuns}/${match.innings2.totalWickets}` : '0/0'}
                                    </span>
                                    <span className="font-mono text-[11px] text-slate-500 font-semibold">
                                      ({match.innings2 ? formatOvers(match.innings2.legalBallsBowled) : '0.0'}/{match.oversPerSide} ov)
                                    </span>
                                  </div>
                                </div>
                              </>
                            );
                          })()}
                        </div>
                        {(match.status as string) === 'completed' && match.resultSummary && (
                          <div className="pt-1.5 border-t border-slate-200/60 space-y-0.5">
                            <div className="text-xs font-extrabold text-emerald-700">
                              {match.resultSummary}
                            </div>
                            {(() => {
                              const ptsMap = new Map<string, { name: string; pts: number }>();
                              const addInn = (inn: any) => {
                                if (!inn) return;
                                for (const b of inn.batsmen || []) {
                                  const p = (b.runs || 0) + (b.fours || 0) + (b.sixes || 0) * 2;
                                  if (p > 0) {
                                    const cur = ptsMap.get(b.playerId) || { name: b.name, pts: 0 };
                                    cur.pts += p;
                                    ptsMap.set(b.playerId, cur);
                                  }
                                }
                                for (const bw of inn.bowlers || []) {
                                  const p = (bw.wickets || 0) * 20 + (bw.maidens || 0) * 10;
                                  if (p > 0) {
                                    const cur = ptsMap.get(bw.playerId) || { name: bw.name, pts: 0 };
                                    cur.pts += p;
                                    ptsMap.set(bw.playerId, cur);
                                  }
                                }
                                for (const ball of inn.balls || []) {
                                  if (ball.isWicket && ball.fielderName) {
                                    const fName = String(ball.fielderName).trim();
                                    const existing = Array.from(ptsMap.values()).find((v) => v.name === fName);
                                    if (existing) existing.pts += 10;
                                    else ptsMap.set(`fielder-${fName}`, { name: fName, pts: 10 });
                                  }
                                }
                              };
                              addInn(match.innings1);
                              addInn(match.innings2);
                              const mvp = Array.from(ptsMap.values()).sort((a, b) => b.pts - a.pts)[0];
                              if (!mvp) return null;
                              const parts = String(mvp.name || '').trim().split(/\s+/);
                              const shortMvp = parts.length >= 3 ? `${parts[0]} ${parts[parts.length - 1]}` : mvp.name;
                              return (
                                <div className="text-[11px] font-bold text-amber-800">
                                  MVP: {shortMvp} ({mvp.pts} pts)
                                </div>
                              );
                            })()}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="text-[11px] text-slate-400 flex items-center space-x-1 truncate">

                    </div>
                  </div>

                  {/* Card Actions */}
                  <div className="pt-4 mt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="flex items-center space-x-1">
                      {/* Reset Match: Hidden on completed matches, available on live/upcoming to restart miscommunicated games */}
                      {match.status !== 'completed' && (
                        <button
                          type="button"
                          onClick={() => onResetMatch(match.id)}
                          className="p-2 rounded-xl text-slate-400 hover:text-amber-600 hover:bg-amber-50 text-xs font-semibold transition-colors cursor-pointer border border-transparent hover:border-amber-200"
                          title="Reset Match Score to 0-0"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {/* Edit Match Schedule: Hidden for scorecard admins AND on completed matches */}
                      {!isScorecardAdmin && match.status !== 'completed' && onEditMatch && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditMatch(match);
                          }}
                          className="p-2 rounded-xl text-slate-400 hover:text-slate-900 hover:bg-slate-100 text-xs font-semibold transition-colors cursor-pointer border border-transparent hover:border-slate-200"
                          title="Edit Match Details & Schedule"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {/* Delete Match: Strictly hidden for scorecard admins AND on completed matches */}
                      {!isScorecardAdmin && match.status !== 'completed' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setMatchToDelete(match);
                          }}
                          className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 text-xs font-semibold transition-colors cursor-pointer border border-transparent hover:border-red-200"
                          title="Delete Match Completely"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {(() => {
                      const liveMatch = matches.find((m) => m.status === 'live' && m.id !== match.id);
                      const isBlockedByLive = match.status === 'upcoming' && Boolean(liveMatch);
                      return (
                    <button
                      type="button"
                      disabled={isBlockedByLive}
                      title={
                        isBlockedByLive
                          ? `Match #${liveMatch?.matchNumber ?? ''} is already live. Complete it before starting another match.`
                          : undefined
                      }
                      onClick={() => {
                        if (isBlockedByLive) return;
                        onSelectMatch(match);
                      }}
                      className={`flex-1 py-2.5 px-4 rounded-xl font-black text-xs shadow-xs transition-all flex items-center justify-center space-x-1.5 ${
                        isBlockedByLive
                          ? 'bg-slate-200 text-slate-400 border border-slate-300 cursor-not-allowed'
                          : match.status === 'completed'
                          ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 cursor-pointer active:scale-95'
                          : match.status === 'upcoming'
                          ? 'bg-slate-900 hover:bg-slate-800 text-amber-300 border border-amber-400/30 cursor-pointer active:scale-95'
                          : 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer active:scale-95'
                      }`}
                    >
                      {match.status === 'completed' ? (
                        <>
                          <FileText className="w-3.5 h-3.5 text-slate-600" />
                          <span>View Full Scorecard</span>
                        </>
                      ) : isBlockedByLive ? (
                        <span>Another Match is Live</span>
                      ) : (
                        <>
                          <Play className={`w-3.5 h-3.5 ${match.status === 'upcoming' ? 'fill-amber-300 text-amber-300' : 'fill-slate-950'}`} />
                          <span>{match.status === 'upcoming' ? 'Open & Start Scoring' : 'Open Live Scorer'}</span>
                        </>
                      )}
                    </button>
                      );
                    })()}
                  </div>
                </div>
              );
            })}
            </div>
          </div>
        )}
      </div>

      {/* ── TBD Knockout Dummy Cards (deletable once real match is scheduled) ── */}
      {visibleTbdKnockouts.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-black text-violet-900 uppercase tracking-wider">
              Knockout Fixtures — TBD ({visibleTbdKnockouts.length})
            </h4>
            <span className="text-[11px] font-bold text-slate-400">
              Delete after scheduling real match
            </span>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {visibleTbdKnockouts.map((k) => (
              <div
                key={k.id}
                className="bg-violet-50/50 border border-dashed border-violet-300 rounded-2xl p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-black uppercase">
                    <span className="text-slate-700">Match #{k.matchNumber}</span>
                    <span className="px-2 py-0.5 rounded-full bg-violet-100 text-violet-800 border border-violet-200">
                      {k.stage}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-white text-slate-600 border border-slate-200">
                      {k.league === 'womens' ? "Women's" : k.league === 'football' ? 'Football' : 'Main'}
                    </span>
                    {k.overs > 0 && <span className="text-amber-700">{k.overs} Ov</span>}
                  </div>
                  <p className="text-sm font-extrabold text-slate-900 truncate">{k.label}</p>
                  <p className="text-[11px] font-semibold text-slate-500">{k.time}</p>
                </div>
                <button
                  type="button"
                  onClick={() => removeTbdKnockout(k.id)}
                  className="p-2 rounded-xl bg-white hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-slate-200 hover:border-rose-200 transition-colors cursor-pointer shrink-0"
                  title="Delete dummy knockout card"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Delete Match Confirmation Modal */}
      {matchToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-slate-200 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto border border-red-100">
              <Trash2 className="w-7 h-7" />
            </div>

            <div className="space-y-1">
              <span className="text-[10px] uppercase font-black text-red-600 tracking-wider">
                Permanent Action
              </span>
              <h4 className="font-black text-lg text-slate-900">
                Delete Match #{matchToDelete.matchNumber}?
              </h4>
              <p className="text-xs text-slate-600 pt-1">
                Are you sure you want to delete{' '}
                <strong>
                  {matchToDelete.teamA.name} vs {matchToDelete.teamB.name}
                </strong>
                ? This fixture and its score will be removed.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setMatchToDelete(null)}
                className="py-2.5 px-4 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-100 cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = matchToDelete.id;
                  setMatchToDelete(null);
                  onDeleteMatch(id);
                }}
                className="py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black text-xs shadow-md transition-all cursor-pointer active:scale-95"
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
