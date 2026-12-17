import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Edit3, Save } from 'lucide-react';
import { CricketMatch, CricketTeam } from '@/types/cricket';
import { fetchCricketTeamsFromDb } from '@/lib/cricketApi';
import { RPL_TOURNAMENT_DATES, isAllowedTournamentDate } from '@/lib/dateUtils';
import { useEscapeKey } from '@/lib/useEscapeKey';

interface EditMatchScheduleModalProps {
  match: CricketMatch | null;
  onClose: () => void;
  onSave: (updatedMatch: CricketMatch) => void;
}

/**
 * Allows editing minor fixture details (Match #, Stage, Venue, Overs, Dec 25-27 Date & Time,
 * and Teams when upcoming with 0 balls bowled).
 */
export const EditMatchScheduleModal: React.FC<EditMatchScheduleModalProps> = ({
  match,
  onClose,
  onSave,
}) => {
  const [matchNumber, setMatchNumber] = useState<number>(1);
  const [stage, setStage] = useState<string>('League Match');
  const [venue, setVenue] = useState<string>('');
  const [oversPerSide, setOversPerSide] = useState<number>(6);
  const [tossWinnerId, setTossWinnerId] = useState<string>(match?.tossWinnerId || '');
  const [tossDecision, setTossDecision] = useState<'bat' | 'bowl'>(match?.tossDecision || 'bat');
  const [scheduledAt, setScheduledAt] = useState<string>('');
  const [allTeams, setAllTeams] = useState<CricketTeam[]>([]);
  const [teamAId, setTeamAId] = useState<string>('');
  const [teamBId, setTeamBId] = useState<string>('');

  useEscapeKey(Boolean(match), onClose);

  useEffect(() => {
    if (!match) return;
    setMatchNumber(match.matchNumber);
    setStage(match.stage || 'League Stage');
    setTossWinnerId(match.tossWinnerId || '');
    setTossDecision(match.tossDecision || 'bat');
    setVenue(match.venue || '');
    setOversPerSide(match.oversPerSide || 6);
    setScheduledAt(
      match.scheduledAt && isAllowedTournamentDate(match.scheduledAt)
        ? match.scheduledAt.replace(' ', 'T').slice(0, 16)
        : ''
    );
    setTeamAId(match.teamA.id);
    setTeamBId(match.teamB.id);

    fetchCricketTeamsFromDb().then((list) => {
      if (list) setAllTeams(list);
    });
  }, [match?.id]);

  if (!match) return null;

  const canEditTeams =
    match.status === 'upcoming' &&
    (!match.innings1?.balls || match.innings1.balls.length === 0);

  const matchSport = (match.teamA?.sportId || 'cricket').toLowerCase();
  const sportTeams = allTeams.filter(
    (t) => (t.sportId || 'cricket').toLowerCase() === matchSport
  );
  const teamPool = sportTeams.length > 0 ? sportTeams : [match.teamA, match.teamB];

  const handleSave = () => {
    const nextTeamA = canEditTeams
      ? teamPool.find((t) => t.id === teamAId) || match.teamA
      : match.teamA;
    const nextTeamB = canEditTeams
      ? teamPool.find((t) => t.id === teamBId) || match.teamB
      : match.teamB;

    if (canEditTeams && nextTeamA.id === nextTeamB.id) {
      alert('Team 1 and Team 2 must be different teams.');
      return;
    }

    const updated: CricketMatch = {
      ...match,
      matchNumber: Math.max(1, Number(matchNumber) || 1),
      stage: stage.trim() || 'League Match',
      venue: venue.trim() || match.venue,
      oversPerSide: Math.max(1, Math.min(50, Number(oversPerSide) || 6)),
      scheduledAt: scheduledAt || undefined,
      tossWinnerId: tossWinnerId || match.tossWinnerId,
      tossDecision: tossWinnerId ? tossDecision : match.tossDecision,
      teamA: nextTeamA,
      teamB: nextTeamB,
      ...(canEditTeams
        ? {
            innings1: {
              ...match.innings1,
              battingTeamId:
                match.innings1.battingTeamId === match.teamB.id ? nextTeamB.id : nextTeamA.id,
              bowlingTeamId:
                match.innings1.bowlingTeamId === match.teamB.id ? nextTeamB.id : nextTeamA.id,
            },
          }
        : {}),
    };

    onSave(updated);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.98 }}
          className="relative w-full max-w-lg bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden my-auto"
        >
          <div className="bg-slate-950 px-5 py-4 text-white flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center">
                <Edit3 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-black text-base tracking-tight">
                  Edit Match #{match.matchNumber}
                </h3>
                <p className="text-[11px] text-slate-300">
                  {match.teamA.name} vs {match.teamB.name}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Match Number
                </label>
                <input
                  type="number"
                  min={1}
                  value={matchNumber}
                  onChange={(e) => setMatchNumber(parseInt(e.target.value, 10) || 1)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Overs Per Side
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={oversPerSide}
                  onChange={(e) => setOversPerSide(parseInt(e.target.value, 10) || 6)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Stage
                </label>
                <select
                  value={stage}
                  onChange={(e) => setStage(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold text-xs bg-white"
                >
                  <option value="League Stage">League Stage</option>
                  <option value="Knockout Stage">Knockout Stage</option>
                </select>
              </div>

              <div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                      Toss Winner
                    </label>
                    <select
                      value={tossWinnerId}
                      onChange={(e) => setTossWinnerId(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl border border-slate-300 font-semibold text-xs bg-white"
                    >
                      <option value="">Not Decided</option>
                      <option value={match.teamA.id}>{match.teamA.name}</option>
                      <option value={match.teamB.id}>{match.teamB.name}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                      Toss Decision
                    </label>
                    <select
                      value={tossDecision}
                      onChange={(e) => setTossDecision(e.target.value as 'bat' | 'bowl')}
                      className="w-full px-2.5 py-2 rounded-xl border border-slate-300 font-semibold text-xs bg-white"
                    >
                      <option value="bat">Bat</option>
                      <option value="bowl">Bowl</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {canEditTeams && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                    Team 1
                  </label>
                  <select
                    value={teamAId}
                    onChange={(e) => setTeamAId(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-semibold text-xs"
                  >
                    {teamPool.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.name})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                    Team 2
                  </label>
                  <select
                    value={teamBId}
                    onChange={(e) => setTeamBId(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-semibold text-xs"
                  >
                    {teamPool.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.name})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                Match Date &amp; Time{' '}
                <span className="text-[10px] font-semibold text-amber-700 normal-case">
                  (Dec 25–27, 2026 only)
                </span>
              </label>
              <div className="space-y-1.5">
                <div className="grid grid-cols-3 gap-1.5">
                  {RPL_TOURNAMENT_DATES.map((d) => {
                    const selectedDate = scheduledAt.slice(0, 10);
                    const currentTime = scheduledAt.slice(11, 16) || '18:00';
                    const isSelected = selectedDate === d.value;
                    return (
                      <button
                        key={d.value}
                        type="button"
                        onClick={() =>
                          setScheduledAt(isSelected ? '' : `${d.value}T${currentTime}`)
                        }
                        className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-slate-900 text-amber-300 border-slate-900'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        {d.label.replace(' 2026', '')}
                      </button>
                    );
                  })}
                </div>
                {scheduledAt && (
                  <input
                    type="time"
                    value={scheduledAt.slice(11, 16) || '18:00'}
                    onChange={(e) => {
                      const datePart =
                        scheduledAt.slice(0, 10) || RPL_TOURNAMENT_DATES[0].value;
                      setScheduledAt(`${datePart}T${e.target.value || '18:00'}`);
                    }}
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-300 font-semibold text-xs"
                  />
                )}
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end space-x-2.5 border-t border-slate-100">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-sm flex items-center space-x-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Changes</span>
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
