import React from 'react';
import { CricketMatch } from '@/types';
import { extractTournamentLeaders } from '@/lib/cricketData';
import { Flame, Target, Trophy, Zap, Award } from 'lucide-react';

interface LeadersStatsProps {
  matches: CricketMatch[];
}

const shortPlayerName = (n: string) => {
  const p = String(n || '').trim().split(/\s+/);
  return p.length >= 3 ? `${p[0]} ${p[p.length - 1]}` : n;
};

export const LeadersStats: React.FC<LeadersStatsProps> = ({ matches }) => {
  const { topBatsmen, topBowlers } = extractTournamentLeaders(matches);

  const extra = React.useMemo(() => {
    let totalRuns = 0;
    let totalWickets = 0;
    let totalSixes = 0;
    let totalFours = 0;
    let highestTeam = null as { team: string; score: string; runs: number } | null;

    const sixesMap = new Map<string, { name: string; team: string; val: number }>();
    const foursMap = new Map<string, { name: string; team: string; val: number }>();
    const srMap = new Map<string, { name: string; team: string; runs: number; balls: number }>();
    const ecoMap = new Map<string, { name: string; team: string; runs: number; balls: number }>();
    const fieldMap = new Map<string, { name: string; team: string; val: number }>();
    let bestInnings = null as { name: string; team: string; runs: number; balls: number; notOut: boolean } | null;
    let bestBowling = null as { name: string; team: string; wickets: number; runs: number } | null;

    matches.forEach((m) => {
      [m.innings1, m.innings2].filter(Boolean).forEach((inn) => {
        if (!inn) return;
        const batTeam = inn.battingTeamId === m.teamA.id ? m.teamA.name : m.teamB.name;
        const bowlTeam = inn.bowlingTeamId === m.teamA.id ? m.teamA.name : m.teamB.name;
        totalRuns += inn.totalRuns || 0;
        totalWickets += inn.totalWickets || 0;

        if (!highestTeam || (inn.totalRuns || 0) > highestTeam.runs) {
          highestTeam = {
            team: batTeam,
            score: `${inn.totalRuns || 0}/${inn.totalWickets || 0}`,
            runs: inn.totalRuns || 0,
          };
        }

        (inn.batsmen || []).forEach((b: any) => {
          const bName = b.name || b.playerName || 'Batter';
          totalSixes += b.sixes || 0;
          totalFours += b.fours || 0;
          const key = `${bName}__${batTeam}`;
          if ((b.sixes || 0) > 0) {
            const prev = sixesMap.get(key) || { name: bName, team: batTeam, val: 0 };
            prev.val += b.sixes || 0;
            sixesMap.set(key, prev);
          }
          if ((b.fours || 0) > 0) {
            const prev = foursMap.get(key) || { name: bName, team: batTeam, val: 0 };
            prev.val += b.fours || 0;
            foursMap.set(key, prev);
          }
          const prevSr = srMap.get(key) || { name: bName, team: batTeam, runs: 0, balls: 0 };
          prevSr.runs += b.runs || 0;
          prevSr.balls += b.balls || 0;
          srMap.set(key, prevSr);

          const dis = String(b.dismissalText || '').trim();
          if (dis) {
            const cMatch = dis.match(/(?:^|\s)(?:c|st)\s+(.+?)\s+b\s+/i);
            const roMatch = dis.match(/^run\s*out\s*\(([^)]+)\)/i);
            const fielder = (cMatch?.[1] || roMatch?.[1] || '').trim();
            if (fielder && !/^sub$/i.test(fielder)) {
              const fKey = `${fielder}__${bowlTeam}`;
              const prevF = fieldMap.get(fKey) || { name: fielder, team: bowlTeam, val: 0 };
              prevF.val += 1;
              fieldMap.set(fKey, prevF);
            }
          }

          if (
            !bestInnings ||
            (b.runs || 0) > bestInnings.runs ||
            ((b.runs || 0) === bestInnings.runs && (b.balls || 0) < bestInnings.balls)
          ) {
            bestInnings = {
              name: bName,
              team: batTeam,
              runs: b.runs || 0,
              balls: b.balls || 0,
              notOut: !b.isOut,
            };
          }
        });

        (inn.bowlers || []).forEach((bw: any) => {
          const bwName = bw.name || bw.playerName || 'Bowler';
          const balls = bw.legalBallsBowled ?? (bw.overs ? Math.floor(bw.overs) * 6 + Math.round((bw.overs % 1) * 10) : 0);
          const key = `${bwName}__${bowlTeam}`;
          const prevEco = ecoMap.get(key) || { name: bwName, team: bowlTeam, runs: 0, balls: 0 };
          prevEco.runs += bw.runsConceded || 0;
          prevEco.balls += balls;
          ecoMap.set(key, prevEco);

          if (
            balls > 0 &&
            (!bestBowling ||
              (bw.wickets || 0) > bestBowling.wickets ||
              ((bw.wickets || 0) === bestBowling.wickets && (bw.runsConceded || 0) < bestBowling.runs))
          ) {
            bestBowling = {
              name: bwName,
              team: bowlTeam,
              wickets: bw.wickets || 0,
              runs: bw.runsConceded || 0,
            };
          }
        });
      });
    });

    const topSixes = Array.from(sixesMap.values()).sort((a, b) => b.val - a.val).slice(0, 5);
    const topFours = Array.from(foursMap.values()).sort((a, b) => b.val - a.val).slice(0, 5);
    const topSr = Array.from(srMap.values())
      .filter((p) => p.balls >= 10)
      .map((p) => ({ ...p, sr: (p.runs / p.balls) * 100 }))
      .sort((a, b) => b.sr - a.sr)
      .slice(0, 5);
    const topEco = Array.from(ecoMap.values())
      .filter((p) => p.balls >= 6)
      .map((p) => ({ ...p, eco: (p.runs / p.balls) * 6 }))
      .sort((a, b) => a.eco - b.eco)
      .slice(0, 5);
    const topFielders = Array.from(fieldMap.values()).sort((a, b) => b.val - a.val).slice(0, 5);

    return {
      totalRuns,
      totalWickets,
      totalSixes,
      totalFours,
      highestTeam,
      topSixes,
      topFours,
      topSr,
      topEco,
      topFielders,
      bestInnings,
      bestBowling,
    };
  }, [matches]);

  if (topBatsmen.length === 0 && topBowlers.length === 0) {
    return (
      <div className="bg-white/90 backdrop-blur-sm rounded-3xl border border-slate-200 p-8 text-center shadow-xs">
        <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto mb-3">
          <Flame className="w-6 h-6" />
        </div>
        <h4 className="font-extrabold text-slate-900 text-base">No Tournament Stats Recorded Yet</h4>
        <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
          Player batting averages and bowling figures will calculate automatically as balls and innings are scored from the Admin Scorer.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* ── Tournament Totals Strip ── */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: 'Total Runs', value: extra.totalRuns.toLocaleString('en-IN') },
          { label: 'Total Wickets', value: extra.totalWickets.toLocaleString('en-IN') },
          { label: 'Total Sixes', value: extra.totalSixes.toLocaleString('en-IN') },
          { label: 'Total Fours', value: extra.totalFours.toLocaleString('en-IN') },
          {
            label: 'Highest Team',
            value: extra.highestTeam ? `${extra.highestTeam.score} (${extra.highestTeam.team})` : '—',
          },
        ].map((item) => (
          <div
            key={item.label}
            className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-2xs text-center"
          >
            <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
              {item.label}
            </div>
            <div className="text-base sm:text-lg font-mono font-black text-slate-900 mt-0.5">
              {item.value}
            </div>
          </div>
        ))}
      </div>

      {/* ── Highlights: Highest Score & Best Bowling ── */}
      {(extra.bestInnings || extra.bestBowling) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {extra.bestInnings && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center border border-amber-200">
                  <Trophy className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                    Highest Individual Score
                  </div>
                  <div className="font-bold text-sm text-slate-900">
                    {shortPlayerName(extra.bestInnings.name)}{' '}
                    <span className="text-[11px] font-mono text-slate-400">({extra.bestInnings.team})</span>
                  </div>
                </div>
              </div>
              <div className="font-mono font-black text-lg text-amber-700">
                {extra.bestInnings.runs}
                {extra.bestInnings.notOut ? '*' : ''}{' '}
                <span className="text-xs text-slate-400">({extra.bestInnings.balls})</span>
              </div>
            </div>
          )}

          {extra.bestBowling && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center border border-indigo-200">
                  <Award className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                    Best Bowling Figures
                  </div>
                  <div className="font-bold text-sm text-slate-900">
                    {shortPlayerName(extra.bestBowling.name)}{' '}
                    <span className="text-[11px] font-mono text-slate-400">({extra.bestBowling.team})</span>
                  </div>
                </div>
              </div>
              <div className="font-mono font-black text-lg text-indigo-700">
                {extra.bestBowling.wickets}/{extra.bestBowling.runs}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
      {/* ── Orange Cap (Leading Run Scorers) ── */}
      <div className="bg-white/95 backdrop-blur-sm rounded-3xl border border-slate-200 p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center border border-orange-200">
              <Flame className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Top Run Scorers</h3>
              <p className="text-[11px] text-slate-500">Tournament Leaderboard</p>
            </div>
          </div>
          <span className="text-xs font-mono font-bold text-orange-600">Runs</span>
        </div>

        {topBatsmen.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400">No runs scored yet</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {topBatsmen.map((player) => (
              <div key={player.rank} className="py-2.5 flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <span
                    className={`w-5 text-center font-mono font-black text-xs ${
                      player.rank === 1 ? 'text-amber-500' : 'text-slate-400'
                    }`}
                  >
                    #{player.rank}
                  </span>
                  <div>
                    <div className="font-bold text-slate-900 text-sm flex items-center space-x-1.5">
                      <span>{shortPlayerName(player.playerName)}</span>
                      <span className="text-[10px] text-slate-400 font-mono">({player.teamShort})</span>
                    </div>
                    <div className="text-[11px] text-slate-500">{player.secondaryStat}</div>
                  </div>
                </div>
                <div className="font-mono font-black text-base text-slate-900">
                  {player.statValue}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Purple Cap (Leading Wicket Takers) ── */}
      <div className="bg-white/95 backdrop-blur-sm rounded-3xl border border-slate-200 p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center border border-purple-200">
              <Target className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Top Wicket Takers</h3>
              <p className="text-[11px] text-slate-500">Tournament Leaderboard</p>
            </div>
          </div>
          <span className="text-xs font-mono font-bold text-purple-600">Wkts</span>
        </div>

        {topBowlers.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400">No wickets taken yet</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {topBowlers.map((player) => (
              <div key={player.rank} className="py-2.5 flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <span
                    className={`w-5 text-center font-mono font-black text-xs ${
                      player.rank === 1 ? 'text-purple-600' : 'text-slate-400'
                    }`}
                  >
                    #{player.rank}
                  </span>
                  <div>
                    <div className="font-bold text-slate-900 text-sm flex items-center space-x-1.5">
                      <span>{shortPlayerName(player.playerName)}</span>
                      <span className="text-[10px] text-slate-400 font-mono">({player.teamShort})</span>
                    </div>
                    <div className="text-[11px] text-slate-500">{player.secondaryStat}</div>
                  </div>
                </div>
                <div className="font-mono font-black text-base text-purple-600">
                  {player.statValue}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>

      {/* ── Boundary & Efficiency Leaderboards ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
        {[
          {
            title: 'Most Sixes (6s)',
            unit: '6s',
            rows: extra.topSixes.map((p) => ({ name: p.name, team: p.team, val: String(p.val) })),
            empty: 'No sixes hit yet',
          },
          {
            title: 'Most Fours (4s)',
            unit: '4s',
            rows: extra.topFours.map((p) => ({ name: p.name, team: p.team, val: String(p.val) })),
            empty: 'No fours hit yet',
          },
          {
            title: 'Best Strike Rate (min 10b)',
            unit: 'SR',
            rows: extra.topSr.map((p) => ({ name: p.name, team: p.team, val: p.sr.toFixed(1) })),
            empty: 'Need 10+ balls faced',
          },
          {
            title: 'Best Economy (min 1 ov)',
            unit: 'Eco',
            rows: extra.topEco.map((p) => ({ name: p.name, team: p.team, val: p.eco.toFixed(2) })),
            empty: 'Need 1+ over bowled',
          },
          {
            title: 'Most Catches & Dismissals',
            unit: 'Dis',
            rows: extra.topFielders.map((p) => ({ name: p.name, team: p.team, val: String(p.val) })),
            empty: 'No fielding dismissals yet',
          },
        ].map((board) => (
          <div
            key={board.title}
            className="bg-white/95 backdrop-blur-sm rounded-3xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-3"
          >
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <div className="w-7 h-7 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center border border-amber-200">
                  <Zap className="w-3.5 h-3.5" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">{board.title}</h3>
              </div>
              <span className="text-[11px] font-mono font-bold text-amber-700">{board.unit}</span>
            </div>
            {board.rows.length === 0 ? (
              <div className="py-4 text-center text-xs text-slate-400">{board.empty}</div>
            ) : (
              <div className="divide-y divide-slate-100">
                {board.rows.map((r, i) => (
                  <div key={`${shortPlayerName(r.name)}-${i}`} className="py-2 flex items-center justify-between">
                    <div className="flex items-center space-x-2.5">
                      <span className={`w-5 text-center font-mono font-black text-xs ${i === 0 ? 'text-amber-500' : 'text-slate-400'}`}>
                        #{i + 1}
                      </span>
                      <span className="font-bold text-slate-900 text-xs sm:text-sm">{shortPlayerName(r.name)}</span>
                      <span className="text-[10px] text-slate-400 font-mono">({r.team})</span>
                    </div>
                    <span className="font-mono font-black text-sm text-slate-900">{r.val}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
