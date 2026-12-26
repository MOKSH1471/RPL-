import React from 'react';
import { CricketMatch } from '@/types';
import { extractTournamentLeaders } from '@/lib/cricketData';
import { Flame, Target, Trophy, Zap, Award, X } from 'lucide-react';

interface LeadersStatsProps {
  matches: CricketMatch[];
}

const shortPlayerName = (n: string) => {
  const p = String(n || '').trim().split(/\s+/);
  return p.length >= 3 ? `${p[0]} ${p[p.length - 1]}` : n;
};

export const LeadersStats: React.FC<LeadersStatsProps> = ({ matches }) => {
  const [subTab, setSubTab] = React.useState<'batting' | 'bowling' | 'fielding'>('batting');
  const [mvpModalOpen, setMvpModalOpen] = React.useState(false);
  const { topBatsmen, topBowlers } = extractTournamentLeaders(matches);

  const extra = React.useMemo(() => {
    let totalRuns = 0;
    let totalWickets = 0;
    let totalSixes = 0;
    let totalFours = 0;
    let totalBowlBalls = 0;
    let totalBowlRuns = 0;
    let totalMaidens = 0;
    let totalFieldDismissals = 0;
    let highestTeam = null as { team: string; score: string; runs: number } | null;

    const sixesMap = new Map<string, { name: string; team: string; val: number }>();
    const foursMap = new Map<string, { name: string; team: string; val: number }>();
    const srMap = new Map<string, { name: string; team: string; runs: number; balls: number }>();
    const ecoMap = new Map<string, { name: string; team: string; runs: number; balls: number }>();
    const dotMap = new Map<string, { name: string; team: string; val: number }>();
    const fieldMap = new Map<string, { name: string; team: string; val: number }>();
    let totalCatches = 0;
    let totalRunOuts = 0;
    let totalStumpings = 0;
    const mvpMap = new Map<string, { name: string; team: string; pts: number; matches: number }>();
    let bestInnings = null as { name: string; team: string; runs: number; balls: number; notOut: boolean } | null;
    let bestBowling = null as { name: string; team: string; wickets: number; runs: number } | null;

    matches.forEach((m) => {
      const seenInMatch = new Set<string>();
      const addMvpPts = (playerName: string, team: string, pts: number) => {
        if (!playerName || pts === 0) return;
        const mKey = `${playerName.trim().toLowerCase()}__${team}`;
        const prev = mvpMap.get(mKey) || { name: playerName, team, pts: 0, matches: 0 };
        prev.pts += pts;
        if (!seenInMatch.has(mKey)) {
          prev.matches += 1;
          seenInMatch.add(mKey);
        }
        mvpMap.set(mKey, prev);
      };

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
          addMvpPts(bName, batTeam, (b.runs || 0) + (b.fours || 0) + (b.sixes || 0) * 2);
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
          const runsConceded = bw.runsConceded ?? bw.runs ?? 0;
          const balls = bw.legalBallsBowled ?? bw.legalBalls ?? (bw.overs ? Math.floor(bw.overs) * 6 + Math.round((bw.overs % 1) * 10) : 0);
          totalMaidens += bw.maidens || 0;
          totalBowlRuns += runsConceded;
          totalBowlBalls += balls;
          addMvpPts(bwName, bowlTeam, (bw.wickets || 0) * 20 + (bw.maidens || 0) * 10);
          const key = `${bwName}__${bowlTeam}`;
          const prevEco = ecoMap.get(key) || { name: bwName, team: bowlTeam, runs: 0, balls: 0 };
          prevEco.runs += runsConceded;
          prevEco.balls += balls;
          ecoMap.set(key, prevEco);

          if (
            balls > 0 &&
            (!bestBowling ||
              (bw.wickets || 0) > bestBowling.wickets ||
              ((bw.wickets || 0) === bestBowling.wickets && runsConceded < bestBowling.runs))
          ) {
            bestBowling = {
              name: bwName,
              team: bowlTeam,
              wickets: bw.wickets || 0,
              runs: runsConceded,
            };
          }
        });
        (inn.balls || []).forEach((ball: any) => {
          const isLegal = !ball.isWide && !ball.isNoBall && ball.extraType !== 'wide' && ball.extraType !== 'noball';
          const isDot = isLegal && (ball.runsOffBat ?? ball.runs ?? 0) === 0 && !ball.isWicket;
          if (isDot && ball.bowlerName) {
            const dName = String(ball.bowlerName).trim();
            const dKey = `${dName}__${bowlTeam}`;
            const prevD = dotMap.get(dKey) || { name: dName, team: bowlTeam, val: 0 };
            prevD.val += 1;
            dotMap.set(dKey, prevD);
          }
          if (ball.isWicket) {
            const wt = String(ball.wicketType || ball.dismissalType || '').toLowerCase();
            if (wt.includes('catch') || wt.includes('caught')) totalCatches += 1;
            else if (wt.includes('run')) totalRunOuts += 1;
            else if (wt.includes('stump')) totalStumpings += 1;
            if (ball.fielderName) {
              totalFieldDismissals += 1;
              addMvpPts(String(ball.fielderName).trim(), bowlTeam, 10);
            }
          }
        });
      });
    });

    const topMvps = Array.from(mvpMap.values()).sort((a, b) => b.pts - a.pts).slice(0, 25);
    const tournamentMvp = topMvps[0] || null;
    const topDots = Array.from(dotMap.values()).sort((a, b) => b.val - a.val).slice(0, 5);
    const boundaryPct = totalRuns > 0 ? ((totalFours * 4 + totalSixes * 6) / totalRuns) * 100 : 0;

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
      totalBowlBalls,
      totalBowlRuns,
      totalMaidens,
      totalFieldDismissals,
      totalCatches,
      totalRunOuts,
      totalStumpings,
      boundaryPct,
      highestTeam,
      topSixes,
      topFours,
      topSr,
      topEco,
      topDots,
      topFielders,
      bestInnings,
      bestBowling,
      tournamentMvp,
      topMvps,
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
      {/* ── Highlights: Tournament MVP (Top 25 Modal) & Best Bowling ── */}
      {(extra.tournamentMvp || extra.bestBowling) && (() => {
        const highlightCount =
          (extra.tournamentMvp ? 1 : 0) +
          (extra.bestBowling ? 1 : 0);
        const gridCols =
          highlightCount >= 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1';
        return (
        <div className={`grid ${gridCols} gap-4`}>
          {extra.tournamentMvp && (
            <div className="bg-gradient-to-br from-amber-50 to-white rounded-2xl border border-amber-300 p-4 shadow-2xs space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center border border-amber-400 shrink-0">
                    <Trophy className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-black uppercase tracking-wider text-amber-700">
                      Tournament MVP
                    </div>
                    <div className="font-bold text-sm text-slate-900">
                      {shortPlayerName(extra.tournamentMvp.name)}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500">
                      {extra.tournamentMvp.team}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="font-mono font-black text-base text-amber-700 whitespace-nowrap">
                    {extra.tournamentMvp.pts}{' '}
                    <span className="text-[11px] font-bold text-slate-500">
                      pts · {extra.tournamentMvp.matches}m
                    </span>
                  </div>
                  {extra.topMvps.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setMvpModalOpen(true)}
                      className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-800 text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap"
                      title="View Top 25 Tournament MVPs"
                    >
                      Top 25
                    </button>
                  )}
                </div>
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
        );
      })()}

      {/* ── Stats Sub-Tabs: Batting / Bowling / Fielding ── */}
      <div className="flex flex-wrap items-center justify-center gap-2 p-1.5 rounded-2xl bg-white border border-slate-200 shadow-2xs w-fit mx-auto">
        {([
          { id: 'batting', label: 'Batting' },
          { id: 'bowling', label: 'Bowling' },
          { id: 'fielding', label: 'Fielding' },
        ] as const).map((t) => {
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-4 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                active
                  ? 'bg-slate-900 text-amber-400 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {subTab === 'batting' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { label: 'Total Runs', value: extra.totalRuns.toLocaleString('en-IN') },
              { label: 'Total Sixes', value: extra.totalSixes.toLocaleString('en-IN') },
              { label: 'Total Fours', value: extra.totalFours.toLocaleString('en-IN') },
              { label: 'Boundary %', value: `${extra.boundaryPct.toFixed(1)}%` },
              {
                label: 'Highest Team',
                value: extra.highestTeam ? `${extra.highestTeam.score} (${extra.highestTeam.team})` : '—',
              },
            ].map((item) => (
              <div key={item.label} className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-2xs text-center">
                <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">{item.label}</div>
                <div className="text-base sm:text-lg font-mono font-black text-slate-900 mt-0.5">{item.value}</div>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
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
                        <span className={`w-5 text-center font-mono font-black text-xs ${player.rank === 1 ? 'text-amber-500' : 'text-slate-400'}`}>#{player.rank}</span>
                        <div>
                          <div className="font-bold text-slate-900 text-sm flex items-center space-x-1.5">
                            <span>{shortPlayerName(player.playerName)}</span>
                            <span className="text-[10px] text-slate-400 font-mono">({player.teamShort})</span>
                          </div>
                          <div className="text-[11px] text-slate-500">{player.secondaryStat}</div>
                        </div>
                      </div>
                      <div className="font-mono font-black text-base text-slate-900">{player.statValue}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {[
              { title: 'Most Sixes (6s)', unit: '6s', rows: extra.topSixes.map((p) => ({ name: p.name, team: p.team, val: String(p.val) })), empty: 'No sixes hit yet' },
              { title: 'Most Fours (4s)', unit: '4s', rows: extra.topFours.map((p) => ({ name: p.name, team: p.team, val: String(p.val) })), empty: 'No fours hit yet' },
              { title: 'Best Strike Rate (min 10b)', unit: 'SR', rows: extra.topSr.map((p) => ({ name: p.name, team: p.team, val: p.sr.toFixed(1) })), empty: 'Need 10+ balls faced' },
            ].map((board) => (
              <div key={board.title} className="bg-white/95 backdrop-blur-sm rounded-3xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-3">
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
                          <span className={`w-5 text-center font-mono font-black text-xs ${i === 0 ? 'text-amber-500' : 'text-slate-400'}`}>#{i + 1}</span>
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
      )}

      {subTab === 'bowling' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Total Wickets', value: extra.totalWickets.toLocaleString('en-IN') },
              { label: 'Total Overs', value: `${Math.floor(extra.totalBowlBalls / 6)}.${extra.totalBowlBalls % 6}` },
              { label: 'Runs Conceded', value: extra.totalBowlRuns.toLocaleString('en-IN') },
              { label: 'Total Maidens', value: extra.totalMaidens.toLocaleString('en-IN') },
            ].map((item) => (
              <div key={item.label} className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-2xs text-center">
                <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">{item.label}</div>
                <div className="text-base sm:text-lg font-mono font-black text-slate-900 mt-0.5">{item.value}</div>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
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
                        <span className={`w-5 text-center font-mono font-black text-xs ${player.rank === 1 ? 'text-purple-600' : 'text-slate-400'}`}>#{player.rank}</span>
                        <div>
                          <div className="font-bold text-slate-900 text-sm flex items-center space-x-1.5">
                            <span>{shortPlayerName(player.playerName)}</span>
                            <span className="text-[10px] text-slate-400 font-mono">({player.teamShort})</span>
                          </div>
                          <div className="text-[11px] text-slate-500">{player.secondaryStat}</div>
                        </div>
                      </div>
                      <div className="font-mono font-black text-base text-purple-600">{player.statValue}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white/95 backdrop-blur-sm rounded-3xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                <div className="flex items-center space-x-2">
                  <div className="w-7 h-7 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center border border-amber-200">
                    <Zap className="w-3.5 h-3.5" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">Best Economy (min 1 ov)</h3>
                </div>
                <span className="text-[11px] font-mono font-bold text-amber-700">Eco</span>
              </div>
              {extra.topEco.length === 0 ? (
                <div className="py-4 text-center text-xs text-slate-400">Need 1+ over bowled</div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {extra.topEco.map((p, i) => (
                    <div key={`${shortPlayerName(p.name)}-${i}`} className="py-2 flex items-center justify-between">
                      <div className="flex items-center space-x-2.5">
                        <span className={`w-5 text-center font-mono font-black text-xs ${i === 0 ? 'text-amber-500' : 'text-slate-400'}`}>#{i + 1}</span>
                        <span className="font-bold text-slate-900 text-xs sm:text-sm">{shortPlayerName(p.name)}</span>
                        <span className="text-[10px] text-slate-400 font-mono">({p.team})</span>
                      </div>
                      <span className="font-mono font-black text-sm text-slate-900">{p.eco.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white/95 backdrop-blur-sm rounded-3xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                <div className="flex items-center space-x-2">
                  <div className="w-7 h-7 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center border border-amber-200">
                    <Zap className="w-3.5 h-3.5" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">Most Dot Balls</h3>
                </div>
                <span className="text-[11px] font-mono font-bold text-amber-700">Dots</span>
              </div>
              {extra.topDots.length === 0 ? (
                <div className="py-4 text-center text-xs text-slate-400">No dot balls recorded yet</div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {extra.topDots.map((p, i) => (
                    <div key={`${shortPlayerName(p.name)}-${i}`} className="py-2 flex items-center justify-between">
                      <div className="flex items-center space-x-2.5">
                        <span className={`w-5 text-center font-mono font-black text-xs ${i === 0 ? 'text-amber-500' : 'text-slate-400'}`}>#{i + 1}</span>
                        <span className="font-bold text-slate-900 text-xs sm:text-sm">{shortPlayerName(p.name)}</span>
                        <span className="text-[10px] text-slate-400 font-mono">({p.team})</span>
                      </div>
                      <span className="font-mono font-black text-sm text-slate-900">{p.val}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {subTab === 'fielding' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Total Dismissals', value: extra.totalFieldDismissals.toLocaleString('en-IN') },
              { label: 'Catches', value: String(extra.totalCatches) },
              { label: 'Run Outs', value: String(extra.totalRunOuts) },
              { label: 'Stumpings', value: String(extra.totalStumpings) },
            ].map((item) => (
              <div key={item.label} className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-2xs text-center">
                <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">{item.label}</div>
                <div className="text-base sm:text-lg font-mono font-black text-slate-900 mt-0.5">{item.value}</div>
              </div>
            ))}
          </div>
          <div className="bg-white/95 backdrop-blur-sm rounded-3xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <div className="w-7 h-7 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center border border-amber-200">
                  <Award className="w-3.5 h-3.5" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">Most Catches &amp; Dismissals</h3>
              </div>
              <span className="text-[11px] font-mono font-bold text-amber-700">Dis</span>
            </div>
            {extra.topFielders.length === 0 ? (
              <div className="py-4 text-center text-xs text-slate-400">No fielding dismissals yet</div>
            ) : (
              <div className="divide-y divide-slate-100">
                {extra.topFielders.map((p, i) => (
                  <div key={`${shortPlayerName(p.name)}-${i}`} className="py-2 flex items-center justify-between">
                    <div className="flex items-center space-x-2.5">
                      <span className={`w-5 text-center font-mono font-black text-xs ${i === 0 ? 'text-amber-500' : 'text-slate-400'}`}>#{i + 1}</span>
                      <span className="font-bold text-slate-900 text-xs sm:text-sm">{shortPlayerName(p.name)}</span>
                      <span className="text-[10px] text-slate-400 font-mono">({p.team})</span>
                    </div>
                    <span className="font-mono font-black text-sm text-slate-900">{p.val}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Tournament MVP Top 25 Modal ── */}
      {mvpModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setMvpModalOpen(false)}
        >
          <div
            className="bg-white rounded-3xl border border-amber-200 shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-gradient-to-r from-amber-50 to-white border-b border-amber-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center border border-amber-400">
                  <Trophy className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm">Tournament MVP — Top 25</h3>
                  <p className="text-[11px] text-slate-500">Ranked by cumulative MVP points</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMvpModalOpen(false)}
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto px-5 py-3 divide-y divide-slate-100">
              {extra.topMvps.map((p, i) => (
                <div key={`${p.name}-${i}`} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`w-7 font-mono font-black text-xs shrink-0 ${i === 0 ? 'text-amber-600' : i < 3 ? 'text-amber-500' : 'text-slate-400'}`}>
                      #{i + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 text-xs sm:text-sm truncate">
                        {shortPlayerName(p.name)}
                      </div>
                      <div className="text-[10px] font-mono text-slate-400 truncate">
                        {p.team} · {p.matches}m
                      </div>
                    </div>
                  </div>
                  <div className="font-mono font-black text-sm text-amber-700 whitespace-nowrap shrink-0">
                    {p.pts} <span className="text-[10px] font-normal text-slate-400">pts</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
