import React, { useState } from 'react';
import { CricketMatch, InningsState, BallEvent } from '@/types';
import { formatOvers, calculateRunRate, calculateRequiredRunRate } from '@/lib/cricketData';
import { ChevronRight, Users } from 'lucide-react';
import { PlayingSquadModal } from './PlayingSquadModal';

interface MatchCardProps {
  match: CricketMatch;
  onSelect: (match: CricketMatch, initialView?: 'scorecard' | 'ball_by_ball') => void;
}

const shortPlayerName = (n: string) => {
  const p = String(n || '').trim().split(/\s+/);
  return p.length >= 3 ? `${p[0]} ${p[p.length - 1]}` : n;
};

const RAW_API_BASE =
  (import.meta as any).env?.VITE_API_URL ||
  (typeof window !== 'undefined' && window.location.hostname === 'localhost'
    ? 'http://localhost:5005'
    : 'https://rpl-api-w3x1.onrender.com');
const API_BASE = RAW_API_BASE.replace(/\/+$/, '').replace(/\/api$/, '');

const TEAM_LOGO_ALIASES: Record<string, string> = {
  "bachchan's blasters": "Bachan's Blasters.png",
  "cute chotta chetans": "Cute Chotta Cehtans.png",
  "fabulous falgunis": "Faboulous Falgunis.png",
  "fabulous falguni's": "Faboulous Falgunis.png",
  "bindaas briganza's": "Bindaas Briganzas.png",
  "beautiful barbie's": "Beautiful Barbies.png",
  "yamraj ke yoddha": "Yamraj Ke Yodha.png",
};

const getLocalLogoByName = (name?: string): string | null => {
  if (!name) return null;
  const trimmed = name.trim();
  if (!trimmed) return null;
  const file = TEAM_LOGO_ALIASES[trimmed.toLowerCase()] || `${trimmed}.png`;
  return `${API_BASE}/team-logos/${encodeURIComponent(file)}`;
};

const resolveLogoUrl = (url?: string | null, teamName?: string): string | null => {
  if (!url) return getLocalLogoByName(teamName);
  const trimmed = String(url).trim();
  if (!trimmed || trimmed.includes('drive.google.com')) return getLocalLogoByName(teamName);
  if (/^(https?:|data:|blob:)/i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/')) return `${API_BASE}${trimmed}`;
  return getLocalLogoByName(teamName);
};

const TeamEmblem: React.FC<{ color?: string; shortName?: string; logoUrl?: string | null }> = ({
  color,
  shortName,
  logoUrl,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const src = resolveLogoUrl(logoUrl, shortName);
  const safeColor = color || '#D97706';
  const safeText = (shortName || 'TM').slice(0, 2).toUpperCase();

  if (src && !imgFailed) {
    return (
      <img
        src={src}
        alt={shortName || 'Team'}
        onError={() => setImgFailed(true)}
        className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl object-cover bg-white shrink-0 shadow-2xs border border-slate-200"
      />
    );
  }

  return (
    <div
      className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center text-white text-[11px] sm:text-xs font-black shrink-0 shadow-2xs border border-black/10"
      style={{ backgroundColor: safeColor }}
    >
      {safeText}
    </div>
  );
};

export const MatchCard: React.FC<MatchCardProps> = ({ match, onSelect }) => {
  const [showPlaying9, setShowPlaying9] = useState(false);
  const innings1 = match.innings1;
  const innings2 = match.innings2;

  // Determine batting and bowling teams
  const team1 = innings1?.battingTeamId === match.teamA.id ? match.teamA : match.teamB;
  const team2 = innings1?.battingTeamId === match.teamA.id ? match.teamB : match.teamA;

  const currentInnings: InningsState | undefined =
    match.currentInningsNumber === 2 ? innings2 : innings1;
  const battingTeam = currentInnings?.battingTeamId === match.teamA.id ? match.teamA : match.teamB;

  const isTeam1Batting = match.status === 'live' && currentInnings?.battingTeamId === team1.id;
  const isTeam2Batting = match.status === 'live' && currentInnings?.battingTeamId === team2.id;

  const team1Score = innings1 && innings1.legalBallsBowled > 0
    ? `${innings1.totalRuns}/${innings1.totalWickets} (${formatOvers(innings1.legalBallsBowled)})`
    : innings1 && innings1.totalRuns > 0
    ? `${innings1.totalRuns}/${innings1.totalWickets} (0.0)`
    : match.status === 'upcoming'
    ? 'Yet to bat'
    : '0/0 (0.0)';

  const team2Score = innings2 && innings2.legalBallsBowled > 0
    ? `${innings2.totalRuns}/${innings2.totalWickets} (${formatOvers(innings2.legalBallsBowled)})`
    : innings2 && innings2.totalRuns > 0
    ? `${innings2.totalRuns}/${innings2.totalWickets} (0.0)`
    : match.status === 'live' && match.currentInningsNumber === 2
    ? '0/0 (0.0)'
    : 'Yet to bat';

  // Extract recent balls of current over (up to 6)
  const recentBalls: BallEvent[] = React.useMemo(() => {
    if (!currentInnings || match.status !== 'live') return [];
    if (currentInnings.currentOverBalls && currentInnings.currentOverBalls.length > 0) {
      return currentInnings.currentOverBalls;
    }
    if (currentInnings.balls && currentInnings.balls.length > 0) {
      return [...currentInnings.balls].slice(0, 6).reverse();
    }
    return [];
  }, [currentInnings, match.status]);

  // Extract active batsmen on crease (if live)
  const activeStriker = currentInnings?.batsmen?.find(
    (b) => b.isStriker || b.playerId === currentInnings.activeStrikerId
  );
  const activeNonStriker =
    currentInnings?.batsmen?.find((b) => b.playerId === currentInnings.activeNonStrikerId) ||
    [...(currentInnings?.batsmen || [])].reverse().find((b) => !b.isOut && b.balls > 0 && b.playerId !== activeStriker?.playerId);
  const activeBowler = currentInnings?.bowlers?.find(
    (bw) => bw.playerId === currentInnings.activeBowlerId
  ) || currentInnings?.bowlers?.[0];

  // Current Run Rate & Required Run Rate
  const crr = currentInnings ? calculateRunRate(currentInnings.totalRuns, currentInnings.legalBallsBowled) : '0.00';
  let rrr = '';
  if (match.status === 'live' && match.currentInningsNumber === 2 && match.target && innings2) {
    const runsNeeded = Math.max(0, match.target - innings2.totalRuns);
    const ballsRemaining = Math.max(0, match.oversPerSide * 6 - innings2.legalBallsBowled);
    rrr = calculateRequiredRunRate(runsNeeded, ballsRemaining);
  }

  // Status badge with clean light styling (no neon/dark/ai slop)
  const renderStatus = () => {
    switch (match.status) {
      case 'live':
        return (
          <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200/90 text-xs font-bold shadow-2xs">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600" />
            </span>
            <span>LIVE</span>
          </span>
        );
      case 'innings_break':
        return (
          <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold">
            Innings Break
          </span>
        );
      case 'completed':
        return (
          <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold">
            Finished
          </span>
        );
      case 'upcoming':
        return (
          <span className="px-2.5 py-0.5 rounded-full bg-amber-50/70 text-amber-900 border border-amber-200/70 text-xs font-semibold">
            Upcoming
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs font-medium">
            Match {match.matchNumber || 1}
          </span>
        );
    }
  };

  // Team Emblem: logo image with colored initials fallback
  const renderTeamEmblem = (color?: string, shortName?: string, logoUrl?: string | null) => (
    <TeamEmblem color={color} shortName={shortName} logoUrl={logoUrl} />
  );

  // Ball token renderer with clean sports palette
  const renderBallToken = (b: BallEvent, idx: number) => {
    let text = `${b.runsOffBat || 0}`;
    let badgeClass = 'bg-slate-100 text-slate-700 border-slate-200';

    if (b.isWicket) {
      text = 'W';
      badgeClass = 'bg-rose-100 text-rose-800 border-rose-300 font-black animate-pulse';
    } else if (b.runsOffBat === 6) {
      text = '6';
      badgeClass = 'bg-amber-100 text-amber-900 border-amber-300 font-black';
    } else if (b.runsOffBat === 4) {
      text = '4';
      badgeClass = 'bg-emerald-100 text-emerald-900 border-emerald-300 font-black';
    } else if (b.isExtra && b.extraType === 'wide') {
      text = 'Wd';
      badgeClass = 'bg-orange-50 text-orange-800 border-orange-200 text-[10px]';
    } else if (b.isExtra && b.extraType === 'noball') {
      text = 'Nb';
      badgeClass = 'bg-orange-50 text-orange-800 border-orange-200 text-[10px]';
    } else if (b.runsOffBat === 0 && !b.isExtra) {
      text = '•';
      badgeClass = 'bg-slate-100 text-slate-500 border-slate-200 font-bold';
    }

    return (
      <span
        key={b.id || idx}
        className={`inline-flex items-center justify-center w-5 h-5 sm:w-6 sm:h-6 rounded-full border text-[11px] font-mono font-bold shrink-0 ${badgeClass}`}
      >
        {text}
      </span>
    );
  };

  // Match context / summary line
  const getMatchContextLine = () => {
    if (match.resultSummary) {
      return match.resultSummary;
    }
    if (match.status === 'live' && innings2 && match.target) {
      const runsNeeded = Math.max(0, match.target - innings2.totalRuns);
      const ballsRemaining = Math.max(0, match.oversPerSide * 6 - innings2.legalBallsBowled);
      return `${team2.name || team2.name} need ${runsNeeded} runs in ${ballsRemaining} balls · Target ${match.target}`;
    }
    if (match.status === 'upcoming') {
      const scheduledAt = (match as any).scheduledAt;
      return scheduledAt
        ? new Date(scheduledAt).toLocaleString('en-IN', {
            day: '2-digit',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
          })
        : 'Match scheduled';
    }
    return match.matchNumber ? `RPL Season 9 Match ${match.matchNumber}` : 'RPL Season 9 Match';
  };

  const accentColor = battingTeam?.colorCode || team1?.colorCode || '#D97706';

  return (
    <div
      onClick={() => onSelect(match)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(match);
        }
      }}
      className="group relative bg-white hover:bg-amber-50/20 border border-slate-200/90 hover:border-amber-400/80 rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 transition-all duration-200 cursor-pointer shadow-xs hover:shadow-md active:scale-[0.99] select-none text-slate-900 overflow-hidden"
    >
      {/* 4px Left Team Accent Stripe */}
      <div
        className="absolute left-0 top-0 bottom-0 w-1 sm:w-1.5 transition-opacity"
        style={{ backgroundColor: accentColor }}
      />

      {/* ── Top Header Row: Stage / Venue & Status ── */}
      <div className="flex items-center justify-between gap-2 pb-2.5 sm:pb-3 border-b border-slate-100">
        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
          <span className="text-[11px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider truncate">
            Match #{match.matchNumber || 1} · {match.stage || 'League Match'} · {match.oversPerSide || 10} Overs
          </span>
          {(() => {
            const lg = String((match as any).league || (match.teamA as any)?.league || '').toLowerCase();
            const badge = lg.includes('women')
              ? { label: "Women's", cls: 'bg-pink-50 text-pink-700 border-pink-200' }
              : lg.includes('kac')
                ? { label: 'Kaccha-Pakka', cls: 'bg-sky-50 text-sky-700 border-sky-200' }
                : { label: 'Flagship', cls: 'bg-amber-50 text-amber-800 border-amber-200' };
            return (
              <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-black uppercase border shrink-0 ${badge.cls}`}>
                {badge.label}
              </span>
            );
          })()}
        </div>
        <div className="shrink-0">{renderStatus()}</div>
      </div>

      {/* ── Team Rows ── */}
      <div className="py-3 space-y-2.5">
        {/* Team 1 */}
        <div className="flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center space-x-2 sm:space-x-3 min-w-0">
            {renderTeamEmblem(team1.colorCode, team1.name, (team1 as any).logoUrl || (team1 as any).logo)}
            <div className="flex items-center space-x-1.5 truncate">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (team1.id) {
                    window.location.hash = `/squad?team=${encodeURIComponent(team1.id)}`;
                  }
                }}
                className="font-bold text-slate-900 text-sm sm:text-base tracking-tight truncate hover:text-amber-700 hover:underline transition-colors text-left cursor-pointer"
                title="View team squad"
              >
                {team1.name}
              </button>
              {isTeam1Batting && (
                <span className="text-[11px] text-amber-700 font-bold px-1.5 py-0.2 rounded-md bg-amber-100/80 shrink-0">
                  Batting
                </span>
              )}
            </div>
          </div>
          <div className="text-right shrink-0">
            <span className="font-mono tabular-nums font-black text-slate-900 text-sm sm:text-base">
              {team1Score}
            </span>
          </div>
        </div>

        {/* Team 2 */}
        <div className="flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center space-x-2 sm:space-x-3 min-w-0">
            {renderTeamEmblem(team2.colorCode, team2.name, (team2 as any).logoUrl || (team2 as any).logo)}
            <div className="flex items-center space-x-1.5 truncate">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (team2.id) {
                    window.location.hash = `/squad?team=${encodeURIComponent(team2.id)}`;
                  }
                }}
                className="font-bold text-slate-900 text-sm sm:text-base tracking-tight truncate hover:text-amber-700 hover:underline transition-colors text-left cursor-pointer"
                title="View team squad"
              >
                {team2.name}
              </button>
              {isTeam2Batting && (
                <span className="text-[11px] text-amber-700 font-bold px-1.5 py-0.2 rounded-md bg-amber-100/80 shrink-0">
                  Batting
                </span>
              )}
            </div>
          </div>
          <div className="text-right shrink-0">
            <span className="font-mono tabular-nums font-black text-slate-900 text-sm sm:text-base">
              {team2Score}
            </span>
            {match.target && match.status === 'live' && match.currentInningsNumber === 2 && (
              <div className="text-[10px] sm:text-[11px] text-amber-700 font-mono font-bold mt-0.5">
                Target {match.target}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Live Over Ball Tokens Strip (When match is live) ── */}
      {match.status === 'live' && recentBalls.length > 0 && (
        <div className="py-2 px-2.5 sm:px-3 rounded-xl bg-slate-50 border border-slate-150 mb-2 flex items-center justify-between gap-2 flex-wrap sm:flex-nowrap overflow-hidden">
          <div className="flex items-center space-x-1.5 shrink-0">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Over:
            </span>
            <div className="flex items-center space-x-1">
              {recentBalls.map((b, i) => renderBallToken(b, i))}
            </div>
          </div>
          <div className="text-[11px] font-mono text-slate-600 font-semibold shrink-0">
            CRR: <span className="font-bold text-slate-900">{crr}</span>
            {rrr ? <> · RRR: <span className="font-bold text-amber-700">{rrr}</span></> : null}
          </div>
        </div>
      )}

      {/* ── Active Crease Duo (Striker & Bowler) ── */}
      {match.status === 'live' && (activeStriker || activeBowler) && (
        <div className="pb-2 text-[11px] sm:text-xs text-slate-600 flex items-center justify-between gap-2 truncate font-medium">
          <div className="truncate">
            {activeStriker && (
              <span className="truncate">
                <span className="text-slate-900 font-bold">{shortPlayerName(activeStriker.name)}</span>
                <span className="font-mono text-slate-500"> {activeStriker.runs}*({activeStriker.balls})</span>
              </span>
            )}
            {activeNonStriker && (
              <span className="text-slate-400 hidden sm:inline">
                {' '}· {shortPlayerName(activeNonStriker.name)} <span className="font-mono text-slate-500">{activeNonStriker.runs}({activeNonStriker.balls})</span>
              </span>
            )}
          </div>
          {activeBowler && (
            <div className="shrink-0 text-slate-600 font-mono text-[10px] sm:text-[11px]">
              Bowl: <span className="font-bold text-slate-900">{shortPlayerName(activeBowler.name)}</span> ({formatOvers(activeBowler.legalBalls)}-{activeBowler.runsConceded}-{activeBowler.wickets})
            </div>
          )}
        </div>
      )}

      {/* ── Bottom Summary Row: Context & Scorecard Action ── */}
      <div className="pt-2 sm:pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs sm:text-[13px] text-slate-600">
        <div className="min-w-0 pr-2">
          <span className="line-clamp-1 font-medium text-slate-600 block">{getMatchContextLine()}</span>
          {match.status === 'completed' && (() => {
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
            return mvp ? (
              <span className="text-[11px] font-bold text-amber-800 block truncate mt-0.5">
                MVP: {shortPlayerName(mvp.name)} ({mvp.pts} pts)
              </span>
            ) : null;
          })()}
        </div>
        <div className="shrink-0 flex items-center space-x-3">
          {match.status === 'live' && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowPlaying9(true);
              }}
              className="flex items-center space-x-1 px-2.5 py-1 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold transition-colors text-xs cursor-pointer"
            >
              <Users className="w-3 h-3" />
              <span>Playing 9</span>
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(match, 'ball_by_ball');
            }}
            className="flex items-center text-slate-600 hover:text-amber-700 font-bold transition-colors text-xs cursor-pointer"
          >
            <span>Ball-by-Ball</span>
            <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
          </button>
          <span className="flex items-center text-amber-700 font-bold group-hover:text-amber-800 transition-colors text-xs">
            <span>Scorecard</span>
            <ChevronRight className="w-3.5 h-3.5 ml-0.5 group-hover:translate-x-0.5 transition-transform" />
          </span>
        </div>
      </div>
      {showPlaying9 && (
        <PlayingSquadModal match={match} onClose={() => setShowPlaying9(false)} />
      )}
    </div>
  );
};
