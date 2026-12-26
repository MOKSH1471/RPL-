import React, { useState, useEffect, useRef } from 'react';
import {
  CricketMatch,
  InningsState,
  BallEvent,
  WicketType,
  MatchActionLogEntry,
} from '@/types/cricket';
import { syncMatchToDb } from '@/lib/cricketApi';
import { ScorerHeader } from './ScorerHeader';
import { ScorerKeypad } from './ScorerKeypad';
import { WicketModal } from './WicketModal';
import { ChangeBowlerModal } from './ChangeBowlerModal';
import { ChangeBatsmanModal } from './ChangeBatsmanModal';
import { MatchScorecardView } from './MatchScorecardView';
import { OverTimeline } from './OverTimeline';
import { InningsTimerBar } from './InningsTimerBar';
import { ArrowLeft, AlertTriangle, RotateCcw, Trophy } from 'lucide-react';

interface WomensScorerPageProps {
  initialMatch: CricketMatch;
  onBackToHub: () => void;
  isScorecardAdmin?: boolean;
}

function appendActionLog(
  prev: CricketMatch,
  action: MatchActionLogEntry['action'],
  detail: string
): MatchActionLogEntry[] {
  const inn = prev.currentInningsNumber === 1 ? prev.innings1 : prev.innings2;
  const balls = inn?.legalBallsBowled || 0;
  const ov = `${Math.floor(balls / 6)}.${balls % 6}`;
  const score = `${inn?.totalRuns ?? 0}/${inn?.totalWickets ?? 0}`;
  let by = 'scorer';
  try {
    const raw = localStorage.getItem('rpl_admin_user');
    if (raw) {
      const parsed = JSON.parse(raw);
      by = parsed?.username || parsed?.name || 'scorer';
    }
  } catch {
    // ignore
  }
  const entry: MatchActionLogEntry = {
    ts: new Date().toISOString(),
    by,
    action,
    inn: prev.currentInningsNumber,
    over: ov,
    score,
    detail,
  };
  return [...(prev.actionLog || []), entry].slice(-200);
}

const shortName = (n: string) => {
  const p = String(n || '').trim().split(/\s+/);
  return p.length >= 3 ? `${p[0]} ${p[p.length - 1]}` : n;
};

const isMale = (gender?: string) => {
  const g = (gender || '').toLowerCase();
  return g === 'male' || g === 'm';
};

export const WomensScorerPage: React.FC<WomensScorerPageProps> = ({
  initialMatch,
  onBackToHub,
  isScorecardAdmin = false,
}) => {
  const [match, setMatch] = useState<CricketMatch>(initialMatch);
  const [activeTab, setActiveTab] = useState<'scorer' | 'scorecard' | 'log'>('scorer');
  const [isWicketModalOpen, setIsWicketModalOpen] = useState(false);
  const [pendingExtraWicket, setPendingExtraWicket] = useState<'none' | 'wide' | 'noball'>('none');
  const [isBowlerModalOpen, setIsBowlerModalOpen] = useState(false);
  const [isBatsmanModalOpen, setIsBatsmanModalOpen] = useState(false);
  const [ruleWarning, setRuleWarning] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const isFirstMount = useRef(true);

  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
    const timer = setTimeout(() => {
      syncMatchToDb(match)
        .then(() => setSyncError(null))
        .catch((err) => {
          setSyncError(err?.message || 'Cloud sync failed');
        });
    }, 250);
    return () => clearTimeout(timer);
  }, [match]);

  const innKey = match.currentInningsNumber === 1 ? 'innings1' : 'innings2';
  const currentInnings: InningsState = (match[innKey] || match.innings1) as InningsState;
  const battingTeam = currentInnings.battingTeamId === match.teamA.id ? match.teamA : match.teamB;
  const bowlingTeam = currentInnings.bowlingTeamId === match.teamA.id ? match.teamA : match.teamB;

  const currentOverNum = Math.floor(currentInnings.legalBallsBowled / 6);
  const currentOverType: 'normal' | 'super' =
    currentInnings.specialOvers?.[currentOverNum] === 'super' ? 'super' : 'normal';
  const usedSuperOverEntry = Object.entries(currentInnings.specialOvers || {}).find(
    ([ov, t]) => t === 'super' && Number(ov) !== currentOverNum
  );

  const activeBowler = currentInnings.bowlers.find((b) => b.playerId === currentInnings.activeBowlerId);
  const activeBowlerPlayer = bowlingTeam.players.find((p) => p.id === currentInnings.activeBowlerId);
  const striker = currentInnings.batsmen.find((b) => b.playerId === currentInnings.activeStrikerId);
  const nonStriker = currentInnings.batsmen.find((b) => b.playerId === currentInnings.activeNonStrikerId);
  const strikerPlayer = battingTeam.players.find((p) => p.id === currentInnings.activeStrikerId);

  // Rule warnings (non-blocking)
  useEffect(() => {
    const warnings: string[] = [];
    // Rule 4: Male bowler max 1 over
    if (activeBowlerPlayer && isMale(activeBowlerPlayer.gender)) {
      const legalBalls = activeBowler?.legalBalls || 0;
      if (legalBalls >= 6) {
        warnings.push(`${shortName(activeBowlerPlayer.name)} (Male) has already bowled 1 over (max 1 in Women's League).`);
      }
      // Rule 7: Male cannot bowl Super Over
      if (currentOverType === 'super') {
        warnings.push(`Super Over must be bowled by a female player — ${shortName(activeBowlerPlayer.name)} is male.`);
      }
    }
    // Rule 5: Male batter No. 4 or below only
    const top3Ids = currentInnings.batsmen.slice(0, 3).map((b) => b.playerId);
    if (strikerPlayer && isMale(strikerPlayer.gender) && top3Ids.includes(strikerPlayer.id)) {
      warnings.push(`Male batter (${shortName(strikerPlayer.name)}) must bat at No. 4 or below.`);
    }
    // Rule 3: 1st-over bowler in 1st innings cannot open batting in 2nd innings (and vice versa)
    if (match.currentInningsNumber === 2 && match.innings1) {
      const inn1FirstBall = [...(match.innings1.balls || [])].reverse()[0];
      const inn1FirstBowlerId = inn1FirstBall?.bowlerId;
      const inn2Openers = currentInnings.batsmen.slice(0, 2).map((b) => b.playerId);
      if (inn1FirstBowlerId && inn2Openers.includes(inn1FirstBowlerId)) {
        warnings.push(`1st-over bowler from Innings 1 cannot open batting in Innings 2.`);
      }
    }
    setRuleWarning(warnings[0] || null);
  }, [
    activeBowlerPlayer?.id,
    activeBowler?.legalBalls,
    currentOverType,
    strikerPlayer?.id,
    match.currentInningsNumber,
  ]);

  const handleSetOverType = (type: 'normal' | 'super') => {
    if (currentInnings.currentOverBalls.length > 0) return;
    if (type === 'super' && usedSuperOverEntry) return;
    setMatch((prev) => {
      const k = prev.currentInningsNumber === 1 ? 'innings1' : 'innings2';
      const inn = { ...prev[k]! };
      const ov = Math.floor(inn.legalBallsBowled / 6);
      inn.specialOvers = { ...(inn.specialOvers || {}), [ov]: type };
      return {
        ...prev,
        [k]: inn,
        actionLog: appendActionLog(prev, 'OVER_TYPE_CHANGED', `Over ${ov + 1} set to ${type}`),
      };
    });
  };

  /**
   * Women's League Ball Calculation (Rules 6 & 8):
   * - Normal over: runsOffBat + 1 bat-touch bonus (no doubling)
   * - Super Over: (runsOffBat * 2) + 1 bat-touch bonus; -5 on wicket (from bonus)
   * - Last Man Standing: allowed (10 wickets = all out)
   */
  const recordBall = ({
    runsOffBat = 0,
    isLegalDelivery = true,
    isExtra = false,
    extraType = 'none' as BallEvent['extraType'],
    extraRuns = 0,
    isWicket = false,
    wicketType = 'none' as WicketType,
    dismissedPlayerId,
    dismissedPlayerName,
    fielderName,
    newBatsmanId,
    isBatTouch = false,
    batTouchRanRuns = 0,
  }: {
    runsOffBat?: number;
    isLegalDelivery?: boolean;
    isExtra?: boolean;
    extraType?: BallEvent['extraType'];
    extraRuns?: number;
    isWicket?: boolean;
    wicketType?: WicketType;
    dismissedPlayerId?: string;
    dismissedPlayerName?: string;
    fielderName?: string;
    newBatsmanId?: string;
    isBatTouch?: boolean;
    batTouchRanRuns?: number;
  }) => {
    setMatch((prev) => {
      const k = prev.currentInningsNumber === 1 ? 'innings1' : 'innings2';
      const inn: InningsState = { ...prev[k]! };
      if (isWicket && wicketType === 'retired_hurt') {
        isLegalDelivery = false;
      }
      if (!(inn as any).startedAt) {
        (inn as any).startedAt = Date.now();
      }
      const ovNum = Math.floor(inn.legalBallsBowled / 6);
      const ovType = inn.specialOvers?.[ovNum] === 'super' ? 'super' : 'normal';

      const baseBatRuns = isBatTouch ? batTouchRanRuns : runsOffBat;
      const batTouchBonus =
        isBatTouch || (!isExtra && runsOffBat > 0 && runsOffBat < 4)
          ? ovType === 'super'
            ? 2
            : 1
          : 0;
      const superMultiplier = ovType === 'super' ? 2 : 1;
      const effectiveBatRuns = baseBatRuns * superMultiplier;
      const effectiveExtraRuns = extraRuns * superMultiplier;
      const superDoubleBonus = ovType === 'super' ? baseBatRuns + extraRuns : 0;
      const wicketPenalty = isWicket && ovType === 'super' && wicketType !== 'retired_hurt' ? -5 : 0;
      const bonusDelta = batTouchBonus + superDoubleBonus + wicketPenalty;

      const totalBallRuns = effectiveBatRuns + effectiveExtraRuns + batTouchBonus + wicketPenalty;

      let commentary = '';
      if (isWicket) {
        commentary = `Wicket: ${dismissedPlayerName || 'Batter'} (${wicketType.replace('_', ' ')}${fielderName ? ` by ${fielderName}` : ''})`;
      } else if (isBatTouch) {
        commentary = batTouchRanRuns > 0 ? `Bat touch + ${batTouchRanRuns} (${1 + batTouchRanRuns * superMultiplier} runs)` : 'Bat touch (+1 run)';
      } else if (isExtra) {
        commentary = `${extraType.toUpperCase()} (+${extraRuns + runsOffBat})`;
      } else {
        commentary = runsOffBat === 0 ? 'Dot ball' : runsOffBat === 4 ? 'FOUR' : runsOffBat === 6 ? 'SIX' : `${runsOffBat} run${runsOffBat > 1 ? 's' : ''}`;
      }

      const ballEvent: BallEvent = {
        id: `ball-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        inningsNumber: prev.currentInningsNumber,
        overNumber: ovNum,
        ballInOver: isLegalDelivery ? (inn.legalBallsBowled % 6) + 1 : inn.legalBallsBowled % 6,
        legalBallNumber: isLegalDelivery ? inn.legalBallsBowled + 1 : inn.legalBallsBowled,
        bowlerId: inn.activeBowlerId,
        bowlerName: activeBowler?.name || 'Bowler',
        strikerId: inn.activeStrikerId,
        strikerName: striker?.name || 'Striker',
        nonStrikerId: inn.activeNonStrikerId || '',
        nonStrikerName: nonStriker?.name || '',
        runsOffBat: isBatTouch ? 1 + batTouchRanRuns : baseBatRuns,
        bonusRuns: bonusDelta,
        isExtra,
        extraType,
        extraRuns,
        totalBallRuns,
        isLegalDelivery,
        isWicket,
        wicketType,
        dismissedPlayerId,
        dismissedPlayerName,
        fielderName,
        commentary,
        timestamp: Date.now(),
      };

      inn.totalRuns += totalBallRuns;
      if (isWicket && wicketType !== 'retired_hurt') inn.totalWickets += 1;
      if (isLegalDelivery) inn.legalBallsBowled += 1;
      inn.extras = {
        ...inn.extras,
        wides: inn.extras.wides + (extraType === 'wide' ? extraRuns : 0),
        noballs: inn.extras.noballs + (extraType === 'noball' ? extraRuns : 0),
        byes: inn.extras.byes + (extraType === 'bye' ? extraRuns : 0),
        legbyes: inn.extras.legbyes + (extraType === 'legbye' ? extraRuns : 0),
        bonus: (inn.extras.bonus || 0) + bonusDelta,
        total: inn.extras.total + extraRuns + bonusDelta,
      };
      if (!(isWicket && wicketType === 'retired_hurt')) {
        inn.currentOverBalls = isLegalDelivery && inn.legalBallsBowled % 6 === 0 ? [] : [...inn.currentOverBalls, ballEvent];
        inn.balls = [ballEvent, ...(inn.balls || [])];
      }

      // Update batter (runs = base runs off bat only; +1 bat touch & super over extra go to bonus)
      const updatedBatsmen = inn.batsmen.map((b) => {
        if (b.playerId !== inn.activeStrikerId) return b;
        const nextBalls = b.balls + (isLegalDelivery || extraType === 'noball' ? 1 : 0);
        const nextRuns = b.runs + baseBatRuns;
        return {
          ...b,
          runs: nextRuns,
          balls: nextBalls,
          fours: b.fours + (runsOffBat === 4 ? 1 : 0),
          sixes: b.sixes + (runsOffBat === 6 ? 1 : 0),
          strikeRate: nextBalls > 0 ? (nextRuns / nextBalls) * 100 : 0,
        };
      });

      if (isWicket && dismissedPlayerId) {
        const idx = updatedBatsmen.findIndex((b) => b.playerId === dismissedPlayerId);
        if (idx !== -1) {
          updatedBatsmen[idx] = {
            ...updatedBatsmen[idx],
            isOut: wicketType !== 'retired_hurt',
            dismissalText: `${wicketType.replace('_', ' ')}${fielderName ? ` c ${fielderName}` : ''} b ${activeBowler?.name || ''}`,
          };
        }
        inn.fallOfWickets = [
          ...(inn.fallOfWickets || []),
          {
            wicketNumber: inn.totalWickets,
            score: inn.totalRuns,
            overDisplay: `${Math.floor(inn.legalBallsBowled / 6)}.${inn.legalBallsBowled % 6}`,
            playerOutName: dismissedPlayerName || 'Batter',
          } as any,
        ];
        // Last Man Standing: if no new batsman available, leave non-striker empty so striker bats alone
        if (newBatsmanId) {
          const incoming = battingTeam.players.find((p) => p.id === newBatsmanId);
          if (incoming && !updatedBatsmen.some((b) => b.playerId === incoming.id)) {
            updatedBatsmen.push({
              playerId: incoming.id,
              name: incoming.name,
              runs: 0,
              balls: 0,
              fours: 0,
              sixes: 0,
              strikeRate: 0,
              isOut: false,
              isStriker: dismissedPlayerId === inn.activeStrikerId,
            });
          }
          if (dismissedPlayerId === inn.activeStrikerId) inn.activeStrikerId = newBatsmanId;
          else inn.activeNonStrikerId = newBatsmanId;
        } else {
          if (dismissedPlayerId === inn.activeStrikerId) {
            inn.activeStrikerId = inn.activeNonStrikerId;
            inn.activeNonStrikerId = '';
          } else {
            inn.activeNonStrikerId = '';
          }
        }
      }
      inn.batsmen = updatedBatsmen;

      // Update bowler (runsConceded = base bat runs + extras; +1 bat touch & super over go to bonusConceded)
      inn.bowlers = inn.bowlers.map((bw) => {
        if (bw.playerId !== inn.activeBowlerId) return bw;
        const nextLegal = bw.legalBalls + (isLegalDelivery ? 1 : 0);
        const nextRuns = bw.runsConceded + baseBatRuns + extraRuns;
        const nextWkts = bw.wickets + (isWicket && wicketType !== 'run_out' && wicketType !== 'retired_hurt' ? 1 : 0);
        return {
          ...bw,
          legalBalls: nextLegal,
          runsConceded: nextRuns,
          bonusConceded: (bw.bonusConceded || 0) + bonusDelta,
          wickets: nextWkts,
          wides: bw.wides + (extraType === 'wide' ? extraRuns : 0),
          noballs: bw.noballs + (extraType === 'noball' ? extraRuns : 0),
          economy: nextLegal > 0 ? (nextRuns / nextLegal) * 6 : 0,
        };
      });

      // Rotate strike on odd ran runs (only if there is a non-striker — Last Man Standing guard)
      const runsForRotate = isBatTouch ? batTouchRanRuns : runsOffBat;
      if (inn.activeNonStrikerId && !isWicket && runsForRotate % 2 !== 0) {
        const tmp = inn.activeStrikerId;
        inn.activeStrikerId = inn.activeNonStrikerId;
        inn.activeNonStrikerId = tmp;
      }
      if (isLegalDelivery && inn.legalBallsBowled % 6 === 0) {
        if (inn.activeNonStrikerId) {
          const tmp = inn.activeStrikerId;
          inn.activeStrikerId = inn.activeNonStrikerId;
          inn.activeNonStrikerId = tmp;
        }
        // Prompt scorer to pick the next bowler at end of over (even for Last Man Standing)
        if (inn.legalBallsBowled < prev.oversPerSide * 6) {
          setTimeout(() => setIsBowlerModalOpen(true), 100);
        }
      }

      const maxBalls = prev.oversPerSide * 6;
      const isAllOut = inn.totalWickets >= 10;
      const isOversDone = inn.legalBallsBowled >= maxBalls;
      let status = prev.status;
      let resultSummary = prev.resultSummary;
      if (prev.currentInningsNumber === 2 && prev.target && inn.totalRuns >= prev.target) {
        status = 'completed';
        resultSummary = `${battingTeam.name} won by ${10 - inn.totalWickets} wickets!`;
      } else if (isAllOut || isOversDone) {
        inn.isCompleted = true;
        if (prev.currentInningsNumber === 2 && prev.target) {
          status = 'completed';
          const diff = prev.target - 1 - inn.totalRuns;
          resultSummary = diff > 0 ? `${bowlingTeam.name} won by ${diff} runs!` : 'Match Tied!';
        }
      }

      return {
        ...prev,
        status,
        resultSummary,
        [k]: inn,
        actionLog: appendActionLog(prev, isWicket ? 'WICKET' : 'BALL_SCORED', commentary),
      };
    });
  };

  const handleUndo = () => {
    const balls = currentInnings.balls || [];
    if (balls.length === 0) return;
    setMatch((prev) => {
      const k = prev.currentInningsNumber === 1 ? 'innings1' : 'innings2';
      const inn: InningsState = { ...prev[k]! };
      const [last, ...rest] = inn.balls;
      if (!last) return prev;

      inn.balls = rest;
      inn.totalRuns -= last.totalBallRuns;
      if (last.isWicket && last.wicketType !== 'retired_hurt') {
        inn.totalWickets = Math.max(0, inn.totalWickets - 1);
        if (inn.fallOfWickets?.length) inn.fallOfWickets = inn.fallOfWickets.slice(0, -1);
      }
      if (last.isLegalDelivery) inn.legalBallsBowled = Math.max(0, inn.legalBallsBowled - 1);
      const targetOverNumber = Math.floor(inn.legalBallsBowled / 6);
      const reconstructedOver: BallEvent[] = [];
      for (const b of rest) {
        if (b.overNumber === targetOverNumber) {
          reconstructedOver.unshift(b);
        } else if (b.overNumber < targetOverNumber) {
          break;
        }
      }
      inn.currentOverBalls = reconstructedOver;
      inn.isCompleted = false;
      if (last.bowlerId) inn.activeBowlerId = last.bowlerId;

      // Revert extras & bonus
      const bonusDelta = last.bonusRuns || 0;
      const extraRuns = last.extraRuns || 0;
      inn.extras = {
        ...inn.extras,
        wides: Math.max(0, inn.extras.wides - (last.extraType === 'wide' ? extraRuns : 0)),
        noballs: Math.max(0, inn.extras.noballs - (last.extraType === 'noball' ? extraRuns : 0)),
        byes: Math.max(0, inn.extras.byes - (last.extraType === 'bye' ? extraRuns : 0)),
        legbyes: Math.max(0, inn.extras.legbyes - (last.extraType === 'legbye' ? extraRuns : 0)),
        bonus: (inn.extras.bonus || 0) - bonusDelta,
        total: inn.extras.total - extraRuns - bonusDelta,
      };

      // Revert batter
      inn.batsmen = inn.batsmen.map((b) => {
        if (last.isWicket && b.playerId === last.dismissedPlayerId) {
          return { ...b, isOut: false, dismissalText: undefined };
        }
        if (b.playerId !== last.strikerId) return b;
        const nextBalls = Math.max(0, b.balls - (last.isLegalDelivery || last.extraType === 'noball' ? 1 : 0));
        const nextRuns = Math.max(0, b.runs - (last.runsOffBat || 0));
        return {
          ...b,
          runs: nextRuns,
          balls: nextBalls,
          fours: Math.max(0, b.fours - (last.runsOffBat === 4 ? 1 : 0)),
          sixes: Math.max(0, b.sixes - (last.runsOffBat === 6 ? 1 : 0)),
          strikeRate: nextBalls > 0 ? (nextRuns / nextBalls) * 100 : 0,
        };
      });

      // Revert bowler
      inn.bowlers = inn.bowlers.map((bw) => {
        if (bw.playerId !== last.bowlerId) return bw;
        const nextLegal = Math.max(0, bw.legalBalls - (last.isLegalDelivery ? 1 : 0));
        const nextRuns = Math.max(0, bw.runsConceded - (last.runsOffBat || 0) - extraRuns);
        const nextWkts = Math.max(0, bw.wickets - (last.isWicket && last.wicketType !== 'run_out' && last.wicketType !== 'retired_hurt' ? 1 : 0));
        return {
          ...bw,
          legalBalls: nextLegal,
          runsConceded: nextRuns,
          bonusConceded: (bw.bonusConceded || 0) - bonusDelta,
          wickets: nextWkts,
          wides: Math.max(0, bw.wides - (last.extraType === 'wide' ? extraRuns : 0)),
          noballs: Math.max(0, bw.noballs - (last.extraType === 'noball' ? extraRuns : 0)),
          economy: nextLegal > 0 ? (nextRuns / nextLegal) * 6 : 0,
        };
      });

      // Restore striker
      if (last.strikerId) {
        if (last.strikerId !== inn.activeStrikerId && inn.activeNonStrikerId === last.strikerId) {
          inn.activeNonStrikerId = inn.activeStrikerId;
          inn.activeStrikerId = last.strikerId;
        }
      }

      // If undone all the way back to 0 balls, guarantee zero stray runs anywhere
      if (rest.length === 0) {
        inn.totalRuns = 0;
        inn.totalWickets = 0;
        inn.legalBallsBowled = 0;
        inn.currentOverBalls = [];
        inn.fallOfWickets = [];
        inn.extras = { wides: 0, noballs: 0, byes: 0, legbyes: 0, bonus: 0, total: 0 };
        inn.batsmen = inn.batsmen.map((b) => ({
          ...b,
          runs: 0,
          balls: 0,
          fours: 0,
          sixes: 0,
          strikeRate: 0,
          isOut: false,
          dismissalText: undefined,
        }));
        inn.bowlers = inn.bowlers.map((bw) => ({
          ...bw,
          legalBalls: 0,
          maidens: 0,
          runsConceded: 0,
          bonusConceded: 0,
          wickets: 0,
          wides: 0,
          noballs: 0,
          economy: 0,
        }));
      }

      return {
        ...prev,
        status: prev.status === 'completed' ? 'live' : prev.status,
        resultSummary: undefined,
        [k]: inn,
        actionLog: appendActionLog(prev, 'BALL_UNDONE', `Undid: ${last.commentary}`),
      };
    });
  };

  const handleSwitchInnings = () => {
    if (match.currentInningsNumber === 1) {
      if (!confirm(`End 1st Innings? Target for ${bowlingTeam.name} will be ${match.innings1.totalRuns + 1}.`)) return;
      const p1 = bowlingTeam.players[0];
      const p2 = bowlingTeam.players[1];
      const bw = battingTeam.players[0];
      const inn2: InningsState = {
        inningsNumber: 2,
        battingTeamId: bowlingTeam.id,
        bowlingTeamId: battingTeam.id,
        totalRuns: 0,
        totalWickets: 0,
        legalBallsBowled: 0,
        extras: { wides: 0, noballs: 0, byes: 0, legbyes: 0, bonus: 0, total: 0 },
        currentOverBalls: [],
        balls: [],
        batsmen: [p1, p2].filter(Boolean).map((p, i) => ({
          playerId: p.id, name: p.name, runs: 0, balls: 0, fours: 0, sixes: 0, strikeRate: 0, isOut: false, isStriker: i === 0,
        })),
        bowlers: bw ? [{ playerId: bw.id, name: bw.name, legalBalls: 0, maidens: 0, runsConceded: 0, wickets: 0, wides: 0, noballs: 0, economy: 0 }] : [],
        activeStrikerId: p1?.id || '',
        activeNonStrikerId: p2?.id || '',
        activeBowlerId: bw?.id || '',
        fallOfWickets: [],
        isCompleted: false,
      };
      setMatch((prev) => ({
        ...prev,
        currentInningsNumber: 2,
        target: prev.innings1.totalRuns + 1,
        innings2: inn2,
        actionLog: appendActionLog(prev, 'INNINGS_ENDED', `1st innings ended at ${prev.innings1.totalRuns}/${prev.innings1.totalWickets}`),
      }));
    } else {
      setMatch((prev) => ({ ...prev, currentInningsNumber: 1 }));
    }
  };

  const handleManualEndMatch = () => {
    const summary = `${battingTeam.name} finished at ${currentInnings.totalRuns}/${currentInnings.totalWickets}.`;
    if (!confirm(`End match now?\n${summary}`)) return;
    setMatch((prev) => ({
      ...prev,
      status: 'completed',
      resultSummary: summary,
      actionLog: appendActionLog(prev, 'MATCH_COMPLETED', summary),
    }));
  };

  const availableBatsmen = battingTeam.players.filter(
    (p) => !currentInnings.batsmen.some((b) => b.playerId === p.id && b.isOut) && p.id !== currentInnings.activeStrikerId && p.id !== currentInnings.activeNonStrikerId
  );

  return (
    <div className="space-y-4 font-sans">

        {syncError && (
          <div className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold">
            {syncError}
          </div>
        )}

        {ruleWarning && (
          <div className="px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs font-bold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{ruleWarning}</span>
          </div>
        )}

        <ScorerHeader
          match={match}
          onBackToHome={onBackToHub}
          onOpenNewMatchModal={() => {}}
          onSwitchInnings={handleSwitchInnings}
          onManualEndMatch={handleManualEndMatch}
        />

        <InningsTimerBar
          limitMinutes={15}
          inningsNumber={match.currentInningsNumber}
          startedAt={(currentInnings as any).startedAt}
          isCompleted={currentInnings.isCompleted}
        />

        {match.status === 'completed' && (
          <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-emerald-50 to-amber-50/60 border border-emerald-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shadow-xs shrink-0">
                <Trophy className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-black uppercase tracking-wider">
                    Match Completed
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500">Official Result</span>
                </div>
                <h2 className="text-lg sm:text-xl font-black text-slate-950 mt-0.5">
                  {match.resultSummary || 'Match Finished'}
                </h2>
                <p className="text-xs text-slate-600 font-medium mt-0.5">
                  {match.teamA.name}: {match.innings1.totalRuns}/{match.innings1.totalWickets} ({Math.floor(match.innings1.legalBallsBowled / 6)}.{match.innings1.legalBallsBowled % 6} ov)
                  {match.innings2 && (
                    <> • {match.teamB.name}: {match.innings2.totalRuns}/{match.innings2.totalWickets} ({Math.floor(match.innings2.legalBallsBowled / 6)}.{match.innings2.legalBallsBowled % 6} ov)</>
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('scorecard')}
                className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-bold text-xs cursor-pointer shadow-xs"
              >
                View Scorecard
              </button>
              {!isScorecardAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('Reopen match scoring in live mode?')) {
                      setMatch((prev) => ({ ...prev, status: 'live' }));
                    }
                  }}
                  className="px-3 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 font-semibold text-xs border border-slate-200 cursor-pointer"
                >
                  Reopen Match
                </button>
              )}
            </div>
          </div>
        )}

        <div className="grid grid-cols-3 gap-1 p-1 bg-white rounded-xl border border-slate-200 text-xs font-bold text-slate-600">
          <button type="button" onClick={() => setActiveTab('scorer')} className={`py-2 rounded-lg cursor-pointer ${activeTab === 'scorer' ? 'bg-amber-500 text-slate-950 font-black' : 'hover:bg-slate-50'}`}>Live Scorer</button>
          <button type="button" onClick={() => setActiveTab('scorecard')} className={`py-2 rounded-lg cursor-pointer ${activeTab === 'scorecard' ? 'bg-amber-500 text-slate-950 font-black' : 'hover:bg-slate-50'}`}>Full Scorecard</button>
          <button type="button" onClick={() => setActiveTab('log')} className={`py-2 rounded-lg cursor-pointer ${activeTab === 'log' ? 'bg-amber-500 text-slate-950 font-black' : 'hover:bg-slate-50'}`}>Ball Log ({currentInnings.balls?.length || 0})</button>
        </div>

        {activeTab === 'scorer' && (
          <div className="space-y-4">
            {/* Batting & Bowling Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-2xs space-y-2">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">Batting</span>
                  <button type="button" onClick={() => setIsBatsmanModalOpen(true)} className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-bold cursor-pointer">
                    Change Batter
                  </button>
                </div>
                <div className="space-y-1.5 text-xs">
                  {[striker, nonStriker].filter(Boolean).map((bt) => {
                    if (!bt) return null;
                    const isSt = bt.playerId === currentInnings.activeStrikerId;
                    return (
                      <div key={bt.playerId} className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">
                          {shortName(bt.name)}{isSt && <span className="text-amber-500 ml-1">*</span>}
                        </span>
                        <span className="font-mono font-bold text-slate-700">
                          {bt.runs} <span className="text-slate-400">({bt.balls})</span>
                        </span>
                      </div>
                    );
                  })}
                  {!striker && !nonStriker && (
                    <div className="text-slate-400 text-[11px]">No batters selected</div>
                  )}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-2xs space-y-2">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">Bowler</span>
                  <button type="button" onClick={() => setIsBowlerModalOpen(true)} className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer">
                    Change
                  </button>
                </div>
                {activeBowler ? (
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-900">{shortName(activeBowler.name)}</span>
                    <span className="font-mono font-bold text-slate-700">
                      {activeBowler.wickets}/{activeBowler.runsConceded}{' '}
                      <span className="text-slate-400">({Math.floor(activeBowler.legalBalls / 6)}.{activeBowler.legalBalls % 6} ov)</span>
                    </span>
                  </div>
                ) : (
                  <div className="text-slate-400 text-[11px]">No bowler selected</div>
                )}
              </div>
            </div>

            {/* Over Type (Normal / Male Over / Super Over — no Female Over ÷2 or -5 in Women's League) */}
            <div className="bg-white rounded-2xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-700">
                Over {currentOverNum + 1} Type:
                {activeBowlerPlayer && isMale(activeBowlerPlayer.gender) && currentOverType === 'normal' && (
                  <span className="ml-2 px-2 py-0.5 rounded bg-sky-100 text-sky-900 text-[10px] font-black">
                    Male Over Active (max 1 over)
                  </span>
                )}
                {currentOverType === 'super' && (
                  <span className="ml-2 px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-black">
                    Super Over (×2 + 1 Touch, -5/wkt)
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={currentInnings.currentOverBalls.length > 0}
                  onClick={() => handleSetOverType('normal')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${currentOverType === 'normal' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}
                >
                  Normal
                </button>
                <span className={`px-3 py-1 rounded-lg text-xs font-bold border ${activeBowlerPlayer && isMale(activeBowlerPlayer.gender) ? 'bg-sky-500 text-white border-sky-600' : 'bg-sky-50 text-sky-800 border-sky-200'}`}>
                  Male Over
                </span>
                <button
                  type="button"
                  disabled={currentInnings.currentOverBalls.length > 0 || Boolean(usedSuperOverEntry)}
                  onClick={() => handleSetOverType('super')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-40 ${currentOverType === 'super' ? 'bg-amber-500 text-slate-950 font-black' : 'bg-amber-50 text-amber-800 border border-amber-200'}`}
                >
                  Super Over (×2){usedSuperOverEntry ? ` · Used Ov ${Number(usedSuperOverEntry[0]) + 1}` : ''}
                </button>
              </div>
            </div>

            <OverTimeline
              currentOverBalls={currentInnings.currentOverBalls || []}
              legalBallsBowled={currentInnings.legalBallsBowled || 0}
            />

            {match.currentInningsNumber === 1 && (currentInnings.isCompleted || currentInnings.legalBallsBowled >= match.oversPerSide * 6 || currentInnings.totalWickets >= 10) && (
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-amber-950">
                  1st Innings complete ({currentInnings.totalRuns}/{currentInnings.totalWickets} in {match.oversPerSide}.0 ov). Target: {currentInnings.totalRuns + 1}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={`pen-plus-${n}`}
                      type="button"
                      onClick={() => {
                        setMatch((prev) => {
                          const inn = { ...prev.innings1 };
                          inn.totalRuns += n;
                          inn.extras = { ...inn.extras, penalty: ((inn.extras as any).penalty || 0) + n, total: inn.extras.total + n } as any;
                          return { ...prev, innings1: inn, actionLog: appendActionLog(prev, 'PENALTY_RUNS', `Penalty (+${n}) at innings end`) };
                        });
                      }}
                      className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                    >
                      +{n}
                    </button>
                  ))}
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={`pen-minus-${n}`}
                      type="button"
                      onClick={() => {
                        setMatch((prev) => {
                          const inn = { ...prev.innings1 };
                          inn.totalRuns -= n;
                          inn.extras = { ...inn.extras, penalty: ((inn.extras as any).penalty || 0) - n, total: inn.extras.total - n } as any;
                          return { ...prev, innings1: inn, actionLog: appendActionLog(prev, 'PENALTY_RUNS', `Penalty (-${n}) at innings end`) };
                        });
                      }}
                      className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer"
                    >
                      -{n}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={handleSwitchInnings}
                    className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black cursor-pointer"
                  >
                    Start 2nd Innings
                  </button>
                </div>
              </div>
            )}

            {/* Keypad — Bat Touch ALWAYS enabled in Women's League */}
            <ScorerKeypad
              onScoreRun={(runs) => recordBall({ runsOffBat: runs, isLegalDelivery: true })}
              onQuickExtra={(extraType, extraRuns, batRuns = 0, isBatTouch = false) =>
                recordBall({
                  runsOffBat: batRuns,
                  isLegalDelivery: extraType === 'bye' || extraType === 'legbye',
                  isExtra: true,
                  extraType,
                  extraRuns,
                  isBatTouch,
                })
              }
              onOpenWicketModal={() => setIsWicketModalOpen(true)}
            onOpenExtraWicket={(type) => {
              setPendingExtraWicket(type);
              setIsWicketModalOpen(true);
            }}
              onRotateStrike={() => {
                if (!currentInnings.activeNonStrikerId) return;
                setMatch((prev) => {
                  const k = prev.currentInningsNumber === 1 ? 'innings1' : 'innings2';
                  const inn = { ...prev[k]! };
                  const tmp = inn.activeStrikerId;
                  inn.activeStrikerId = inn.activeNonStrikerId;
                  inn.activeNonStrikerId = tmp;
                  return { ...prev, [k]: inn };
                });
              }}
              onUndoLastBall={handleUndo}
              onPenaltyRuns={(runs: number, reason?: string) => {
                setMatch((prev) => {
                  const k = prev.currentInningsNumber === 1 ? 'innings1' : 'innings2';
                  const inn: InningsState = { ...prev[k]! };
                  inn.totalRuns += runs;
                  inn.extras = {
                    ...inn.extras,
                    penalty: ((inn.extras as any).penalty || 0) + runs,
                    total: inn.extras.total + runs,
                  } as any;
                  const label = `Penalty (${runs > 0 ? `+${runs}` : runs})${reason ? `: ${reason}` : ''}`;
                  const penBall: BallEvent = {
                    id: `pen-${Date.now()}`,
                    inningsNumber: prev.currentInningsNumber,
                    overNumber: Math.floor(inn.legalBallsBowled / 6),
                    ballInOver: inn.legalBallsBowled % 6,
                    legalBallNumber: inn.legalBallsBowled,
                    bowlerId: inn.activeBowlerId,
                    bowlerName: activeBowler?.name || 'Bowler',
                    strikerId: inn.activeStrikerId,
                    strikerName: striker?.name || 'Striker',
                    nonStrikerId: inn.activeNonStrikerId || '',
                    nonStrikerName: nonStriker?.name || '',
                    runsOffBat: 0,
                    isExtra: true,
                    extraType: 'none',
                    extraRuns: runs,
                    totalBallRuns: runs,
                    isLegalDelivery: false,
                    isWicket: false,
                    wicketType: 'none',
                    isPenalty: true,
                    commentary: label,
                    timestamp: Date.now(),
                  } as BallEvent;
                  inn.balls = [penBall, ...(inn.balls || [])];
                  inn.currentOverBalls = [...(inn.currentOverBalls || []), penBall];
                  return {
                    ...prev,
                    [k]: inn,
                    actionLog: appendActionLog(prev, 'PENALTY_RUNS', label),
                  };
                });
              }}
              canUndo={(currentInnings.balls?.length || 0) > 0}
              disabled={
                match.status === 'completed' ||
                currentInnings.totalWickets >= 10 ||
                currentInnings.isCompleted ||
                currentInnings.legalBallsBowled >= match.oversPerSide * 6
              }
              isOverEnd={currentInnings.currentOverBalls.length === 0 && currentInnings.legalBallsBowled > 0}
              isMaleToFemale={true}
              onBatTouch={(ranRuns = 0) =>
                recordBall({ runsOffBat: 1 + ranRuns, isLegalDelivery: true, isBatTouch: true, batTouchRanRuns: ranRuns })
              }
            />
          </div>
        )}

        {activeTab === 'scorecard' && (
          <MatchScorecardView match={match} />
        )}

        {activeTab === 'log' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Delivery Audit Trail ({currentInnings.balls?.length || 0})
            </h3>
            {(currentInnings.balls || []).length === 0 ? (
              <div className="text-xs text-slate-400 text-center py-4">No deliveries bowled yet.</div>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {(currentInnings.balls || []).map((b) => (
                  <div key={b.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-slate-400 w-8 shrink-0">
                        {b.overNumber}.{b.ballInOver}
                      </span>
                      <span className="font-semibold text-slate-800">
                        {shortName(b.bowlerName)} to {shortName(b.strikerName)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-2 pl-10 sm:pl-0">
                      <span className="text-slate-600 font-medium">{b.commentary}</span>
                      <span className="px-2 py-0.5 rounded font-mono font-bold text-[11px] bg-slate-100 text-slate-800 whitespace-nowrap shrink-0">
                        {b.commentary?.startsWith('Bat touch')
                          ? `+${b.totalBallRuns}`
                          : b.bonusRuns && b.bonusRuns !== 0
                          ? `${b.runsOffBat} (${b.bonusRuns > 0 ? `+${b.bonusRuns}` : b.bonusRuns})`
                          : b.totalBallRuns < 0
                          ? `${b.totalBallRuns}`
                          : `+${b.totalBallRuns}`}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-4 border-t border-slate-200 space-y-2">
              <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-600">
                Action Log ({match.actionLog?.length || 0})
              </h4>
              {(match.actionLog || []).length === 0 ? (
                <div className="text-xs text-slate-400 text-center py-4">No actions logged yet.</div>
              ) : (
                <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50/50 text-xs">
                  {[...(match.actionLog || [])].reverse().map((e, i) => (
                    <div key={`${e.ts}-${i}`} className="px-3 py-2 flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-800 shrink-0">{e.action}</span>
                      <span className="flex-1 text-slate-700 truncate">{e.detail}</span>
                      <span className="text-[10px] font-mono text-slate-400 shrink-0">Inn {e.inn} · {e.over}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

      <WicketModal
        isOpen={isWicketModalOpen}
        onClose={() => {
          setIsWicketModalOpen(false);
          setPendingExtraWicket('none');
        }}
        striker={{ id: striker?.playerId || '', name: striker?.name || 'Striker' }}
        nonStriker={{ id: nonStriker?.playerId || '', name: nonStriker?.name || 'Non-striker' }}
        availableBatsmen={availableBatsmen}
        fieldingPlayers={bowlingTeam.players}
        onConfirmWicket={({ wicketType, dismissedPlayerId, fielderName, newBatsmanId, runsScored }) => {
          const extraKind = pendingExtraWicket;
          setPendingExtraWicket('none');
          setIsWicketModalOpen(false);
          const dismissedName = dismissedPlayerId === striker?.playerId ? striker?.name : nonStriker?.name;
          recordBall({
            runsOffBat: runsScored,
            isExtra: extraKind !== 'none',
            extraType: extraKind,
            extraRuns: extraKind !== 'none' ? 1 : 0,
            isWicket: true,
            wicketType,
            dismissedPlayerId,
            dismissedPlayerName: dismissedName,
            fielderName,
            newBatsmanId,
            isLegalDelivery: extraKind === 'none',
          });
        }}
      />

      <ChangeBowlerModal
        isOpen={isBowlerModalOpen}
        onClose={() => setIsBowlerModalOpen(false)}
        bowlingTeamPlayers={bowlingTeam.players || []}
        currentBowlerId={currentInnings.activeBowlerId}
        bowlerRecords={currentInnings.bowlers || []}
        isOverEndPrompt={currentInnings.currentOverBalls.length === 0 && currentInnings.legalBallsBowled > 0}
        oversPerSide={match.oversPerSide}
        onSelectBowler={(bowlerId) => {
          setIsBowlerModalOpen(false);
          const p = bowlingTeam.players.find((x) => x.id === bowlerId);
          if (!p) return;
          setMatch((prev) => {
            const k = prev.currentInningsNumber === 1 ? 'innings1' : 'innings2';
            const inn = { ...prev[k]! };
            if (!inn.bowlers.some((b) => b.playerId === p.id)) {
              inn.bowlers = [...inn.bowlers, { playerId: p.id, name: p.name, legalBalls: 0, maidens: 0, runsConceded: 0, wickets: 0, wides: 0, noballs: 0, economy: 0 }];
            }
            inn.activeBowlerId = p.id;
            return { ...prev, [k]: inn, actionLog: appendActionLog(prev, 'BOWLER_CHANGED', `Bowler set to ${p.name}`) };
          });
        }}
      />

      <ChangeBatsmanModal
        isOpen={isBatsmanModalOpen}
        onClose={() => setIsBatsmanModalOpen(false)}
        battingTeamPlayers={battingTeam.players || []}
        currentStriker={striker}
        currentNonStriker={nonStriker}
        inningsBatsmen={currentInnings.batsmen || []}
        onSelectBatsman={({ target, playerId }) => {
          setIsBatsmanModalOpen(false);
          const p = battingTeam.players.find((x) => x.id === playerId);
          if (!p) return;
          setMatch((prev) => {
            const k = prev.currentInningsNumber === 1 ? 'innings1' : 'innings2';
            const inn = { ...prev[k]! };
            const oldId = target === 'striker' ? inn.activeStrikerId : inn.activeNonStrikerId;
            let updatedBatsmen = inn.batsmen.map((b) =>
              b.playerId === oldId && !b.isOut && !b.dismissalText
                ? { ...b, dismissalText: 'Swapped' }
                : b
            );
            if (!updatedBatsmen.some((b) => b.playerId === p.id)) {
              updatedBatsmen = [...updatedBatsmen, { playerId: p.id, name: p.name, runs: 0, balls: 0, fours: 0, sixes: 0, strikeRate: 0, isOut: false, isStriker: target === 'striker' }];
            } else {
              updatedBatsmen = updatedBatsmen.map((b) =>
                b.playerId === p.id && b.dismissalText === 'Swapped' ? { ...b, dismissalText: undefined } : b
              );
            }
            inn.batsmen = updatedBatsmen;
            if (target === 'striker') inn.activeStrikerId = p.id;
            else inn.activeNonStrikerId = p.id;
            return { ...prev, [k]: inn, actionLog: appendActionLog(prev, 'BATTER_CHANGED', `${target} changed to ${p.name}`) };
          });
        }}
      />
    </div>
  );
};
