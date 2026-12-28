import React, { useState } from 'react';
import { TeamStanding } from '@/lib/cricketData';
import { Trophy, ChevronRight } from 'lucide-react';

interface StandingsTableProps {
  standings: TeamStanding[];
  matches?: any[];
  onSelectMatch?: (match: any) => void;
}

export const StandingsTable: React.FC<StandingsTableProps> = ({ standings, matches = [], onSelectMatch }) => {
  const [expandedTeamId, setExpandedTeamId] = useState<string | null>(null);
  return (
    <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-slate-200/90 p-3 sm:p-5 shadow-xs space-y-3 sm:space-y-4 text-slate-900 overflow-hidden">
      <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
        <div>
          <h3 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center space-x-1.5 sm:space-x-2">
            <Trophy className="w-4 h-4 text-amber-600 shrink-0" />
            <span>RPL Points Table</span>
          </h3>
          <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
            Updated automatically as matches conclude
          </p>
        </div>
      </div>

      {standings.length === 0 ? (
        <div className="py-8 text-center text-xs text-slate-400">
          No team standings available yet.
        </div>
      ) : (
        <div className="space-y-4">
          {(() => {
            const groupByTeamId = new Map<string, string>();
            for (const m of matches || []) {
              if (m?.teamA?.id && (m.teamA.groupName || m.teamA.group_name)) {
                groupByTeamId.set(m.teamA.id, m.teamA.groupName || m.teamA.group_name);
              }
              if (m?.teamB?.id && (m.teamB.groupName || m.teamB.group_name)) {
                groupByTeamId.set(m.teamB.id, m.teamB.groupName || m.teamB.group_name);
              }
            }
            const groups = new Map<string, TeamStanding[]>();
            for (const t of standings) {
              const g =
                (t as any).groupName ||
                (t as any).group_name ||
                groupByTeamId.get(t.teamId) ||
                'All Teams';
              if (!groups.has(g)) groups.set(g, []);
              groups.get(g)!.push(t);
            }
            const sortedGroups = Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b));
            return sortedGroups.map(([groupName, groupTeams]) => (
              <div key={groupName} className="space-y-1.5">
                {sortedGroups.length > 1 || groupName !== 'All Teams' ? (
                  <div className="text-xs font-extrabold uppercase tracking-wider text-amber-800 px-1">
                    {groupName}
                  </div>
                ) : null}
                <div className="rounded-xl border border-slate-200 overflow-hidden">
                  <table className="w-full text-left text-xs sm:text-sm table-fixed">
                    <colgroup>
                      <col className="w-6 sm:w-8" />
                      <col className="w-auto" />
                      <col className="w-7 sm:w-9" />
                      <col className="w-7 sm:w-9" />
                      <col className="w-7 sm:w-9" />
                      <col className="w-13 sm:w-16" />
                      <col className="w-8 sm:w-12" />
                      <col className="hidden sm:table-column sm:w-20" />
                    </colgroup>
                    <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold text-[10px] sm:text-xs border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-1 text-center">#</th>
                        <th className="py-2.5 px-1.5 sm:px-2">Team</th>
                        <th className="py-2.5 px-1 text-center font-semibold">P</th>
                        <th className="py-2.5 px-1 text-center font-semibold text-emerald-700">W</th>
                        <th className="py-2.5 px-1 text-center font-semibold text-rose-600">L</th>
                        <th className="py-2.5 px-1 text-center font-semibold">NRR</th>
                        <th className="py-2.5 px-1 text-center font-bold text-amber-700">Pts</th>
                        <th className="py-2.5 px-2 text-center hidden sm:table-cell">Form</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {groupTeams.map((team, idx) => {
                        const isExpanded = expandedTeamId === team.teamId;
                        const teamMatches = matches.filter(
                          (m) => m.status === 'completed' && (m.teamA.id === team.teamId || m.teamB.id === team.teamId)
                        );
                        return (
                          <React.Fragment key={team.teamId}>
                            <tr
                              onClick={() => setExpandedTeamId(isExpanded ? null : team.teamId)}
                              className="hover:bg-amber-50/20 transition-colors cursor-pointer"
                            >
                  <td className="py-2.5 px-1 text-center font-mono font-bold text-slate-400 text-xs">
                    {idx + 1}
                  </td>
                  <td className="py-2.5 px-1.5 sm:px-2 truncate">
                    <div className="flex items-center space-x-1.5 sm:space-x-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full shrink-0"
                        style={{ backgroundColor: team.colorCode || '#F59E0B' }}
                      />
                      <span className="font-bold text-slate-900 truncate text-xs sm:text-sm text-left">
                        {team.teamName}
                      </span>
                    </div>
                  </td>
                  <td className="py-2.5 px-1 text-center font-mono text-slate-600 text-xs">{team.played}</td>
                  <td className="py-2.5 px-1 text-center font-mono font-bold text-emerald-700 text-xs">{team.won}</td>
                  <td className="py-2.5 px-1 text-center font-mono text-rose-600 text-xs">{team.lost}</td>
                  <td className="py-2.5 px-1 text-center font-mono text-slate-600 text-[11px] sm:text-xs">{team.nrr}</td>
                  <td className="py-2.5 px-1 text-center font-mono font-black text-amber-700 text-xs sm:text-sm">
                    {team.points}
                  </td>
                  <td className="py-2.5 px-2 text-center hidden sm:table-cell">
                    {team.form.length === 0 ? (
                      <span className="text-slate-300 font-mono text-xs">-</span>
                    ) : (
                      <div className="flex items-center justify-center space-x-1">
                        {team.form.map((res, i) => (
                          <span
                            key={i}
                            className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full text-[9px] sm:text-[10px] font-black flex items-center justify-center ${
                              res === 'W'
                                ? 'bg-emerald-100 text-emerald-700 border border-emerald-300'
                                : 'bg-rose-100 text-rose-700 border border-rose-300'
                            }`}
                          >
                            {res}
                          </span>
                        ))}
                      </div>
                    )}
                  </td>
                </tr>
                            {isExpanded && (
                              <tr className="bg-slate-50/80">
                                <td colSpan={8} className="p-3">
                                  {teamMatches.length === 0 ? (
                                    <div className="text-xs text-slate-400 text-center py-1">No completed matches yet.</div>
                                  ) : (
                                    <table className="w-full text-left text-[11px] bg-white rounded-lg border border-slate-200/80 overflow-hidden">
                                      <thead className="bg-slate-100/80 text-slate-500 uppercase font-bold text-[10px] border-b border-slate-200/80">
                                        <tr>
                                          <th className="py-1.5 px-2.5">Opposition</th>
                                          <th className="py-1.5 px-2">Description</th>
                                          <th className="py-1.5 px-2">Date</th>
                                          <th className="py-1.5 px-2">Result</th>
                                          <th className="py-1.5 px-2 text-right">NRR Change</th>
                                          <th className="py-1.5 px-2 w-6"></th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-slate-100">
                                        {teamMatches.map((m) => {
                                          const opp = m.teamA.id === team.teamId ? m.teamB : m.teamA;
                                          let resolvedWinnerId = m.winnerTeamId;
                                          if (!resolvedWinnerId && m.resultSummary) {
                                            const rs = m.resultSummary.toLowerCase();
                                            if (m.teamA?.name && rs.startsWith(`${m.teamA.name.toLowerCase()} won`)) {
                                              resolvedWinnerId = m.teamA.id;
                                            } else if (m.teamB?.name && rs.startsWith(`${m.teamB.name.toLowerCase()} won`)) {
                                              resolvedWinnerId = m.teamB.id;
                                            }
                                          }
                                          const won = resolvedWinnerId === team.teamId;
                                          const marginMatch = String(m.resultSummary || '').match(/won\s+(by\s+.+?)!?$/i);
                                          const displayResult = marginMatch
                                            ? `${won ? 'Won' : 'Lost'} ${marginMatch[1]}`
                                            : m.resultSummary || (won ? 'Won' : 'Lost');
                                          const dateStr = m.scheduledAt
                                            ? new Date(m.scheduledAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })
                                            : '—';
                                          const innFor = m.innings1?.battingTeamId === team.teamId ? m.innings1 : m.innings2;
                                          const innAg = m.innings1?.battingTeamId === opp.id ? m.innings1 : m.innings2;
                                          let nrrStr = '—';
                                          if (innFor && innAg && innFor.legalBallsBowled > 0 && innAg.legalBallsBowled > 0) {
                                            const maxBalls = (m.oversPerSide || 6) * 6;
                                            const ballsFor = innFor.totalWickets >= 9 ? maxBalls : innFor.legalBallsBowled;
                                            const ballsAg = innAg.totalWickets >= 9 ? maxBalls : innAg.legalBallsBowled;
                                            const diff = (innFor.totalRuns / (ballsFor / 6)) - (innAg.totalRuns / (ballsAg / 6));
                                            nrrStr = `${diff >= 0 ? '+' : ''}${diff.toFixed(3)}`;
                                          }
                                          return (
                                            <tr
                                              key={m.id}
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                onSelectMatch?.(m);
                                              }}
                                              className="hover:bg-amber-50/40 cursor-pointer transition-colors"
                                            >
                                              <td className="py-2 px-2.5 font-bold text-slate-900">{opp.name}</td>
                                              <td className="py-2 px-2 text-slate-500">Match #{m.matchNumber}</td>
                                              <td className="py-2 px-2 text-slate-500 whitespace-nowrap">{dateStr}</td>
                                              <td className={`py-2 px-2 font-bold ${won ? 'text-emerald-700' : 'text-rose-600'}`}>
                                                {displayResult}
                                              </td>
                                              <td className="py-2 px-2 text-right font-mono font-semibold text-slate-700">{nrrStr}</td>
                                              <td className="py-2 px-2 text-right text-slate-400">
                                                <ChevronRight className="w-3.5 h-3.5 inline" />
                                              </td>
                                            </tr>
                                          );
                                        })}
                                      </tbody>
                                    </table>
                                  )}
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ));
          })()}
        </div>
      )}
    </div>
  );
};
