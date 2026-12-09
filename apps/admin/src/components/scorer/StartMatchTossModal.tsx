import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Coins, Play, Sparkles } from 'lucide-react';
import { CricketMatch, LiveBatsman, LiveBowler } from '@/types/cricket';
import { useEscapeKey } from '@/lib/useEscapeKey';

interface StartMatchTossModalProps {
  match: CricketMatch | null;
  onCancel: () => void;
  onConfirmStart: (updatedMatch: CricketMatch) => void;
}

/**
 * Prompts the scorer to conduct the toss and pick opening batters/bowler
 * before transitioning an upcoming fixture (without a toss) into live scoring.
 */
export const StartMatchTossModal: React.FC<StartMatchTossModalProps> = ({
  match,
  onCancel,
  onConfirmStart,
}) => {
  const [tossWinnerId, setTossWinnerId] = useState<string>('');
  const [tossDecision, setTossDecision] = useState<'bat' | 'bowl'>('bat');
  const [strikerId, setStrikerId] = useState<string>('');
  const [nonStrikerId, setNonStrikerId] = useState<string>('');
  const [bowlerId, setBowlerId] = useState<string>('');
  const [isFlipping, setIsFlipping] = useState(false);

  useEscapeKey(Boolean(match), onCancel);

  useEffect(() => {
    if (!match) return;
    setTossWinnerId(match.teamA.id);
    setTossDecision('bat');
  }, [match?.id]);

  // Compute batting & bowling teams from toss selection
  const batTeam = !match
    ? null
    : (tossWinnerId === match.teamB.id && tossDecision === 'bat') ||
        (tossWinnerId === match.teamA.id && tossDecision === 'bowl')
      ? match.teamB
      : match.teamA;
  const bowlTeam = !match || !batTeam ? null : batTeam.id === match.teamA.id ? match.teamB : match.teamA;

  // Reset default openers whenever batting/bowling team changes
  useEffect(() => {
    if (!batTeam || !bowlTeam) return;
    setStrikerId(batTeam.players[0]?.id || 'p-1');
    setNonStrikerId(batTeam.players[1]?.id || batTeam.players[0]?.id || 'p-2');
    setBowlerId(
      bowlTeam.players[bowlTeam.players.length - 1]?.id || bowlTeam.players[0]?.id || 'b-1'
    );
  }, [batTeam?.id, bowlTeam?.id]);

  if (!match || !batTeam || !bowlTeam) return null;

  const handleFlipCoin = () => {
    setIsFlipping(true);
    setTimeout(() => {
      const winner = Math.random() < 0.5 ? match.teamA.id : match.teamB.id;
      setTossWinnerId(winner);
      setIsFlipping(false);
    }, 500);
  };

  const handleConfirm = () => {
    if (!tossWinnerId) {
      alert('Please select the toss winner.');
      return;
    }

    const sPlayer = batTeam.players.find((p) => p.id === strikerId) ||
      batTeam.players[0] || { id: 'p-1', name: `${batTeam.shortName} Batter 1`, role: 'Batter' as const };
    const nsPlayer = batTeam.players.find((p) => p.id === nonStrikerId) ||
      batTeam.players[1] || { id: 'p-2', name: `${batTeam.shortName} Batter 2`, role: 'Batter' as const };
    const bPlayer = bowlTeam.players.find((p) => p.id === bowlerId) ||
      bowlTeam.players[bowlTeam.players.length - 1] ||
      bowlTeam.players[0] || { id: 'b-1', name: `${bowlTeam.shortName} Bowler 1`, role: 'Bowler' as const };

    const initBatsmen: LiveBatsman[] = [
      {
        playerId: sPlayer.id,
        name: sPlayer.name,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        strikeRate: 0,
        isStriker: true,
        isOut: false,
      },
      ...(nsPlayer.id !== sPlayer.id
        ? [
            {
              playerId: nsPlayer.id,
              name: nsPlayer.name,
              runs: 0,
              balls: 0,
              fours: 0,
              sixes: 0,
              strikeRate: 0,
              isStriker: false,
              isOut: false,
            },
          ]
        : []),
    ];

    const initBowlers: LiveBowler[] = [
      {
        playerId: bPlayer.id,
        name: bPlayer.name,
        legalBalls: 0,
        maidens: 0,
        runsConceded: 0,
        wickets: 0,
        economy: 0,
        wides: 0,
        noballs: 0,
      },
    ];

    const updatedMatch: CricketMatch = {
      ...match,
      status: 'live',
      tossWinnerId,
      tossDecision,
      innings1: {
        ...match.innings1,
        battingTeamId: batTeam.id,
        bowlingTeamId: bowlTeam.id,
        activeStrikerId: sPlayer.id,
        activeNonStrikerId: nsPlayer.id,
        activeBowlerId: bPlayer.id,
        batsmen: initBatsmen,
        bowlers: initBowlers,
      },
    };

    onConfirmStart(updatedMatch);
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
          {/* Header */}
          <div className="bg-slate-950 px-5 py-4 text-white flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center">
                <Coins className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-black text-base tracking-tight">
                  Conduct Toss & Start Match #{match.matchNumber}
                </h3>
                <p className="text-[11px] text-slate-300">
                  {match.teamA.name} vs {match.teamB.name} • {match.stage} ({match.oversPerSide} ov)
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onCancel}
              className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center transition-colors text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 space-y-4 text-xs">
            {/* Toss Winner */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="font-extrabold uppercase text-slate-600 tracking-wider text-[11px]">
                  1. Who Won the Toss?
                </label>
                <button
                  type="button"
                  onClick={handleFlipCoin}
                  disabled={isFlipping}
                  className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold text-[11px] flex items-center space-x-1 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>{isFlipping ? 'Flipping...' : 'Flip Coin'}</span>
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[match.teamA, match.teamB].map((t) => {
                  const selected = tossWinnerId === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTossWinnerId(t.id)}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        selected
                          ? 'border-amber-500 bg-amber-50 text-slate-950 font-black shadow-2xs'
                          : 'border-slate-200 hover:border-slate-300 text-slate-700 font-bold'
                      }`}
                    >
                      <div className="text-xs truncate">{t.name}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5">{t.shortName}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Toss Decision */}
            <div className="space-y-2">
              <label className="block font-extrabold uppercase text-slate-600 tracking-wider text-[11px]">
                2. Elected To
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['bat', 'bowl'] as const).map((dec) => {
                  const selected = tossDecision === dec;
                  return (
                    <button
                      key={dec}
                      type="button"
                      onClick={() => setTossDecision(dec)}
                      className={`py-2.5 px-3 rounded-xl border font-extrabold uppercase tracking-wide text-xs transition-all cursor-pointer ${
                        selected
                          ? 'border-slate-900 bg-slate-900 text-amber-300'
                          : 'border-slate-200 hover:border-slate-300 text-slate-700'
                      }`}
                    >
                      {dec === 'bat' ? '🏏 Bat First' : '⚾ Bowl First'}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Opening Batters & Bowler */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="text-[11px] font-extrabold text-slate-700">
                3. Openers ({batTeam.shortName} batting • {bowlTeam.shortName} bowling)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">Striker</label>
                  <select
                    value={strikerId}
                    onChange={(e) => setStrikerId(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-semibold text-xs"
                  >
                    {batTeam.players.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">Non-Striker</label>
                  <select
                    value={nonStrikerId}
                    onChange={(e) => setNonStrikerId(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-semibold text-xs"
                  >
                    {batTeam.players.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">Opening Bowler</label>
                  <select
                    value={bowlerId}
                    onChange={(e) => setBowlerId(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-semibold text-xs"
                  >
                    {bowlTeam.players.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="pt-2 flex items-center justify-end space-x-2.5 border-t border-slate-100">
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-sm flex items-center space-x-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-slate-950" />
                <span>Confirm Toss & Start Scoring</span>
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
