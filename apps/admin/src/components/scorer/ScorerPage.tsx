import React, { useState, useEffect } from 'react';
import {
  Trophy,
  ArrowLeft,
  RotateCcw,
  SlidersHorizontal,
  FileSpreadsheet,
  Activity,
  History,
  LayoutGrid,
  Plus,
  Play,
  AlertCircle,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  CricketMatch,
  BallEvent,
  ExtraType,
  WicketType,
  InningsState,
  LiveBatsman,
} from '@/types/cricket';
import {
  loadSavedMatch,
  saveMatchToStorage,
  resetMatchInStorage,
  resetExistingMatch,
  formatOvers,
  loadMatchesList,
  saveMatchesList,
  createInitialMatch,
} from '@/lib/cricketMockData';
import {
  fetchCricketMatchesFromDb,
  syncMatchToDb,
  deleteMatchFromDb,
  fetchAuctionSpotlightState,
  saveSchedulePublished,
  saveScorecardPublished,
} from '@/lib/cricketApi';
import { ScorerHeader } from './ScorerHeader';
import { CreaseCard } from './CreaseCard';
import { OverTimeline } from './OverTimeline';
import { ScorerKeypad } from './ScorerKeypad';
import { WicketModal } from './WicketModal';
import { ChangeBowlerModal } from './ChangeBowlerModal';
import { ChangeBatsmanModal } from './ChangeBatsmanModal';
import { MatchScorecardView } from './MatchScorecardView';
import { NewMatchModal } from './NewMatchModal';
import { MatchHub } from './MatchHub';
import { MatchSchedulingWizard } from './MatchSchedulingWizard';
import { StartMatchTossModal } from './StartMatchTossModal';
import { EditMatchScheduleModal } from './EditMatchScheduleModal';
import {
  OverSpecialType,
  calculateSpecialOverAdjustment,
  shouldRetireAt36,
} from '@/lib/season9Rules';
import { MatchActionLogEntry } from '@/types/cricket';
import { WomensScorerPage } from './WomensScorerPage';
import { InningsTimerBar } from './InningsTimerBar';
// import { KacchaPakkaScorerPage } from './KacchaPakkaScorerPage'; // Re-enable when revisiting Kaccha-Pakka scoring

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
    // ignore storage errors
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

interface ScorerPageProps {
  onBackToHome: () => void;
  isScorecardAdmin?: boolean;
  initialView?: 'scoring' | 'hub' | 'wizard';
}

const shortPlayerName = (n: string) => {
  const p = String(n || '').trim().split(/\s+/);
  return p.length >= 3 ? `${p[0]} ${p[p.length - 1]}` : n;
};

export const ScorerPage: React.FC<ScorerPageProps> = ({
  onBackToHome,
  isScorecardAdmin = false,
  initialView = 'hub',
}) => {
  const [match, setMatch] = useState<CricketMatch>(() => loadSavedMatch());
  const [matchesList, setMatchesList] = useState<CricketMatch[]>(() => loadMatchesList());
  const [hasLoadedFromDb, setHasLoadedFromDb] = useState(false);
  const [viewMode, setViewMode] = useState<'scoring' | 'hub' | 'wizard'>(initialView);
  const [hubSportFilter, setHubSportFilter] = useState<'all' | 'cricket' | 'football' | 'table-tennis' | 'carrom'>('cricket');
  const [schedulePublished, setSchedulePublished] = useState<boolean>(false);
  const [scorecardPublished, setScorecardPublished] = useState<boolean>(false);
  const [pendingTossMatch, setPendingTossMatch] = useState<CricketMatch | null>(null);
  const [editingMatchSchedule, setEditingMatchSchedule] = useState<CricketMatch | null>(null);

  useEffect(() => {
    fetchAuctionSpotlightState().then((st) => {
      setSchedulePublished(st.schedulePublished);
      setScorecardPublished(st.scorecardPublished);
    });
  }, []);

  const handleToggleSchedulePublished = async () => {
    const next = !schedulePublished;
    setSchedulePublished(next);
    const saved = await saveSchedulePublished(next);
    setSchedulePublished(saved);
  };

  const handleToggleScorecardPublished = async () => {
    const next = !scorecardPublished;
    setScorecardPublished(next);
    const saved = await saveScorecardPublished(next);
    setScorecardPublished(saved);
  };
  const [activeTab, setActiveTab] = useState<'scorer' | 'scorecard' | 'log'>('scorer');

  // Prevent scorecard admins from accessing the fixture wizard directly
  useEffect(() => {
    if (isScorecardAdmin && viewMode === 'wizard') {
      setViewMode('hub');
    }
  }, [isScorecardAdmin, viewMode]);

  // Modals state
  const [isWicketModalOpen, setIsWicketModalOpen] = useState(false);
  const [pendingExtraWicket, setPendingExtraWicket] = useState<'none' | 'wide' | 'noball'>('none');
  const [isChangeBowlerOpen, setIsChangeBowlerOpen] = useState(false);
  const [isChangeBatsmanOpen, setIsChangeBatsmanOpen] = useState(false);
  const [changeBatsmanTarget, setChangeBatsmanTarget] = useState<'striker' | 'nonStriker'>('striker');
  const [isOverEndPrompt, setIsOverEndPrompt] = useState(false);
  const [isOverEndPenaltyPrompt, setIsOverEndPenaltyPrompt] = useState(false);
  const [ballLogInnings, setBallLogInnings] = useState<1 | 2>(1);

  useEffect(() => {
    setBallLogInnings(match.currentInningsNumber === 2 ? 2 : 1);
  }, [match.id, match.currentInningsNumber]);

  const recordPenaltyRuns = (delta: number) => {
    setMatch((prev) => {
      const innKey = prev.currentInningsNumber === 1 ? 'innings1' : 'innings2';
      const inn = { ...prev[innKey]! };
      const overIdx = Math.max(0, Math.floor((inn.legalBallsBowled - 1) / 6));
      const label = `PEN ${delta > 0 ? '+' : ''}${delta}`;
      const penaltyBall: any = {
        id: `pen_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        overNumber: overIdx,
        ballInOver: 6,
        bowlerId: inn.activeBowlerId || '',
        strikerId: inn.activeStrikerId || '',
        nonStrikerId: inn.activeNonStrikerId || '',
        runsOffBat: 0,
        extraRuns: delta,
        totalBallRuns: delta,
        isLegalDelivery: false,
        isWicket: false,
        isPenalty: true,
        displayLabel: label,
        commentary: `Over-end Penalty (${delta > 0 ? '+' : ''}${delta} runs)`,
        timestamp: new Date().toISOString(),
      };
      inn.balls = [penaltyBall, ...inn.balls];
      if ((inn.currentOverBalls || []).length > 0) {
        inn.currentOverBalls = [...inn.currentOverBalls, penaltyBall];
      }
      inn.totalRuns = (inn.totalRuns || 0) + delta;
      inn.extras = {
        ...inn.extras,
        penalty: ((inn.extras as any).penalty || 0) + delta,
        total: (inn.extras.total || 0) + delta,
      } as any;
      if (inn.activeBowlerId) {
        inn.bowlers = inn.bowlers.map((b) =>
          b.playerId === inn.activeBowlerId
            ? { ...b, bonusConceded: ((b as any).bonusConceded || 0) + delta }
            : b
        );
      }
      return { ...prev, [innKey]: inn };
    });
  };
  const [isNewMatchModalOpen, setIsNewMatchModalOpen] = useState(false);
  const [syncAuthError, setSyncAuthError] = useState<string | null>(null);

  // Listen to background sync authentication status
  useEffect(() => {
    const handleAuthError = (e: any) => {
      setSyncAuthError(e.detail?.message || 'Scorer session expired. Please re-authenticate to sync to cloud.');
    };
    const handleSyncSuccess = () => {
      setSyncAuthError(null);
    };

    window.addEventListener('rpl_sync_auth_error', handleAuthError);
    window.addEventListener('rpl_sync_success', handleSyncSuccess);

    return () => {
      window.removeEventListener('rpl_sync_auth_error', handleAuthError);
      window.removeEventListener('rpl_sync_success', handleSyncSuccess);
    };
  }, []);

  // Initial load from Database (source of truth when online; falls back to localStorage only when offline)
  useEffect(() => {
    fetchCricketMatchesFromDb().then((dbMatches) => {
      if (dbMatches !== null) {
        setMatchesList(dbMatches);
        saveMatchesList(dbMatches);
        if (dbMatches.length > 0) {
          setMatch((current) => dbMatches.find((m) => m.id === current.id) || dbMatches[0]);
        } else {
          const fresh = createInitialMatch();
          setMatch(fresh);
          saveMatchToStorage(fresh);
        }
      } else {
        const localMatches = loadMatchesList();
        if (localMatches && localMatches.length > 0) {
          setMatchesList(localMatches);
        }
      }
      setHasLoadedFromDb(true);
    });
  }, []);

  const prevSyncStatusRef = React.useRef<{ id: string; status: string } | null>(null);

  // Auto persist whenever match updates (syncs to LocalStorage AND MySQL Database)
  useEffect(() => {
    if (!hasLoadedFromDb) return;
    if (!matchesList.some((m) => m.id === match.id)) return;
    saveMatchToStorage(match);
    const prevSync = prevSyncStatusRef.current;
    const isAlreadyCompletedView =
      isScorecardAdmin &&
      match.status === 'completed' &&
      prevSync?.id === match.id &&
      prevSync?.status === 'completed';
    // Scorecard admins viewing an already-completed match should not overwrite DB,
    // BUT transitioning live -> completed MUST ALWAYS sync the final ball & result!
    if (!isAlreadyCompletedView) {
      syncMatchToDb(match);
    }
    prevSyncStatusRef.current = { id: match.id, status: match.status };
    setMatchesList((prev) => {
      const idx = prev.findIndex((m) => m.id === match.id);
      if (idx >= 0) {
        const updated = prev.map((m) => (m.id === match.id ? match : m));
        saveMatchesList(updated);
        return updated;
      }
      return prev;
    });
  }, [match]);

  // Auto-complete match if in 2nd innings and target was already reached or balls/wickets exhausted
  useEffect(() => {
    if (match.status === 'completed') return;

    if (match.currentInningsNumber === 2 && match.innings2) {
      const inn = match.innings2;
      const target = match.target || (match.innings1 ? match.innings1.totalRuns + 1 : 0);
      const maxLegalBalls = match.oversPerSide * 6;

      if (target > 0 && inn.totalRuns >= target) {
        const chasingTeam = inn.battingTeamId === match.teamA.id ? match.teamA : match.teamB;
        const maxWickets = 8;
        const wicketsRem = Math.max(0, maxWickets - inn.totalWickets);
        const winSummary = `${chasingTeam.name} won by ${wicketsRem} wicket${wicketsRem === 1 ? '' : 's'}!`;

        setMatch((prev) => ({
          ...prev,
          status: 'completed',
          winnerTeamId: chasingTeam.id,
          resultSummary: winSummary,
          innings2: prev.innings2 ? { ...prev.innings2, isCompleted: true } : prev.innings2,
        }));
      } else if (inn.legalBallsBowled >= maxLegalBalls || inn.totalWickets >= 10) {
        const defendingTeam = inn.bowlingTeamId === match.teamA.id ? match.teamA : match.teamB;
        let winSummary = '';
        let winnerId: string | undefined = undefined;

        if (target > 0 && inn.totalRuns < target - 1) {
          const runsDef = target - 1 - inn.totalRuns;
          winSummary = `${defendingTeam.name} won by ${runsDef} run${runsDef === 1 ? '' : 's'}!`;
          winnerId = defendingTeam.id;
        } else if (target > 0 && inn.totalRuns === target - 1) {
          winSummary = 'Match Tied!';
        } else {
          winSummary = 'Innings completed.';
        }

        setMatch((prev) => ({
          ...prev,
          status: 'completed',
          winnerTeamId: winnerId,
          resultSummary: winSummary,
          innings2: prev.innings2 ? { ...prev.innings2, isCompleted: true } : prev.innings2,
        }));
      }
    }
  }, [match]);

  const currentInnings =
    match.currentInningsNumber === 1 ? match.innings1 : match.innings2 || match.innings1;
  const battingTeam =
    currentInnings.battingTeamId === match.teamA.id ? match.teamA : match.teamB;
  const bowlingTeam =
    currentInnings.bowlingTeamId === match.teamA.id ? match.teamA : match.teamB;

  const striker =
    currentInnings.batsmen.find((b) => b.playerId === currentInnings.activeStrikerId) ||
    currentInnings.batsmen.find((b) => b.isStriker);
  const nonStriker =
    currentInnings.batsmen.find((b) => b.playerId === currentInnings.activeNonStrikerId) ||
    currentInnings.batsmen.find((b) => !b.isStriker && !b.isOut && b.playerId !== currentInnings.activeStrikerId);
  const activeBowler = currentInnings.bowlers.find(
    (b) => b.playerId === currentInnings.activeBowlerId
  );

  // Available batsmen who have not batted yet, are not currently at the crease, and are not already out
  const unavailablePlayerIds = new Set(
    currentInnings.batsmen
      .filter(
        (b) =>
          b.isOut ||
          b.balls > 0 ||
          b.runs > 0 ||
          b.playerId === currentInnings.activeStrikerId ||
          b.playerId === currentInnings.activeNonStrikerId
      )
      .map((b) => b.playerId)
  );
  if (currentInnings.activeStrikerId) unavailablePlayerIds.add(currentInnings.activeStrikerId);
  if (currentInnings.activeNonStrikerId) unavailablePlayerIds.add(currentInnings.activeNonStrikerId);

  const freshBatsmen = battingTeam.players.filter((p) => !unavailablePlayerIds.has(p.id));
  const retiredAt36Players = battingTeam.players.filter((p) =>
    currentInnings.batsmen.some((b) => b.playerId === p.id && b.isRetiredAt36 && !b.isOut)
  );
  // Retired-at-36 batters can return only once all other batters are out/unavailable
  const availableBatsmen = (freshBatsmen.length > 0 ? freshBatsmen : retiredAt36Players).filter((p) => {
    const stat = currentInnings?.batsmen?.find((b) => b.playerId === p.id);
    return !stat?.isOut;
  });

  const currentOverNumberUI = Math.floor(currentInnings.legalBallsBowled / 6);
  const currentOverType: OverSpecialType =
    currentInnings.specialOvers?.[currentOverNumberUI] || 'normal';
  const usedFemaleOverEntry = Object.entries(currentInnings.specialOvers || {}).find(
    ([ov, t]) => t === 'female' && Number(ov) !== currentOverNumberUI
  );

  useEffect(() => {
    if (!currentInnings || currentInnings.currentOverBalls.length > 0 || usedFemaleOverEntry) return;
    const bowlerGender = (bowlingTeam.players.find((p) => p.id === activeBowler?.playerId)?.gender || '').toLowerCase();
    if (bowlerGender === 'female' && currentOverType === 'normal') {
      handleSetCurrentOverType('female');
    } else if (bowlerGender !== 'female' && currentOverType === 'female') {
      handleSetCurrentOverType('normal');
    }
  }, [activeBowler?.playerId, currentOverNumberUI]);
  const usedSuperOverEntry = Object.entries(currentInnings.specialOvers || {}).find(
    ([ov, t]) => t === 'super' && Number(ov) !== currentOverNumberUI
  );

  const handleSetCurrentOverType = (overType: OverSpecialType) => {
    if (currentInnings.currentOverBalls.length > 0) return;
    setMatch((prev) => {
      const innKey = prev.currentInningsNumber === 1 ? 'innings1' : 'innings2';
      const inn = { ...prev[innKey]! };
      const ov = Math.floor(inn.legalBallsBowled / 6);
      inn.specialOvers = {
        ...(inn.specialOvers || {}),
        [ov]: overType,
      };
      return {
        ...prev,
        [innKey]: inn,
        actionLog: appendActionLog(
          prev,
          'OVER_TYPE_CHANGED',
          `Over ${ov + 1} set to ${overType}`
        ),
      };
    });
  };

  // Strike Rotation Helper
  const handleRotateStrike = () => {
    setMatch((prev) => {
      const innKey = prev.currentInningsNumber === 1 ? 'innings1' : 'innings2';
      const inn = { ...prev[innKey]! };
      const maxBalls = prev.oversPerSide * 6;

      // Hard stop: Cannot bowl once max overs are reached or all 10 wickets have fallen
      if (
        inn.legalBallsBowled >= maxBalls ||
        inn.totalWickets >= 10 ||
        inn.isCompleted ||
        prev.status === 'completed'
      ) {
        return prev;
      }
      const prevStriker = inn.activeStrikerId;
      const prevNonStriker = inn.activeNonStrikerId;
      inn.activeStrikerId = prevNonStriker;
      inn.activeNonStrikerId = prevStriker;
      inn.batsmen = inn.batsmen.map((b) => {
        if (b.playerId === prevNonStriker) return { ...b, isStriker: true };
        if (b.playerId === prevStriker) return { ...b, isStriker: false };
        return b;
      });

      return {
        ...prev,
        [innKey]: inn,
      };
    });
  };

  // Change or Substitute Batsman at Crease
  const handleSelectBatsman = ({
    target,
    playerId,
    playerName,
  }: {
    target: 'striker' | 'nonStriker';
    playerId: string;
    playerName: string;
  }) => {
    setMatch((prev) => {
      const innKey = prev.currentInningsNumber === 1 ? 'innings1' : 'innings2';
      const inn = { ...prev[innKey]! };

      // Protection: cannot re-select an already dismissed batsman
      if (inn.batsmen.some((b) => b.playerId === playerId && b.isOut)) {
        alert('Cannot select a batsman who has already been dismissed!');
        return prev;
      }

      let updatedBatsmen = [...inn.batsmen];
      const outgoingId = target === 'striker' ? inn.activeStrikerId : inn.activeNonStrikerId;
      if (outgoingId && outgoingId !== playerId) {
        updatedBatsmen = updatedBatsmen.map((b) =>
          b.playerId === outgoingId && !b.isOut && !b.isRetiredAt36
            ? { ...b, isRetiredAt36: true, isStriker: false, dismissalText: 'Swapped' }
            : b
        );
      }
      const existingIdx = updatedBatsmen.findIndex((b) => b.playerId === playerId);

      if (target === 'striker') {
        inn.activeStrikerId = playerId;
        updatedBatsmen = updatedBatsmen.map((b) => ({
          ...b,
          isStriker: b.playerId === playerId,
        }));
        if (existingIdx !== -1) {
          updatedBatsmen[existingIdx] = {
            ...updatedBatsmen[existingIdx],
            isStriker: true,
            isOut: false,
            isRetiredAt36: false,
            dismissalText: undefined,
          };
        } else {
          updatedBatsmen.push({
            playerId,
            name: playerName,
            runs: 0,
            balls: 0,
            fours: 0,
            sixes: 0,
            strikeRate: 0,
            isStriker: true,
            isOut: false,
          });
        }
      } else {
        inn.activeNonStrikerId = playerId;
        if (existingIdx !== -1) {
          updatedBatsmen[existingIdx] = {
            ...updatedBatsmen[existingIdx],
            isStriker: false,
            isOut: false,
            isRetiredAt36: false,
            dismissalText: undefined,
          };
        } else {
          updatedBatsmen.push({
            playerId,
            name: playerName,
            runs: 0,
            balls: 0,
            fours: 0,
            sixes: 0,
            strikeRate: 0,
            isStriker: false,
            isOut: false,
          });
        }
      }

      inn.batsmen = updatedBatsmen;
      return {
        ...prev,
        [innKey]: inn,
        actionLog: appendActionLog(prev, 'BATTER_CHANGED', 'Batter changed at crease'),
      };
    });
  };

  // Main Ball Delivery Engine (Clean, Factual Cricket Logic)
  const recordBallDelivery = ({
    runsOffBat = 0,
    isExtra = false,
    extraType = 'none' as ExtraType,
    extraRuns = 0,
    isLegalDelivery = true,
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
    isExtra?: boolean;
    extraType?: ExtraType;
    extraRuns?: number;
    isLegalDelivery?: boolean;
    isWicket?: boolean;
    wicketType?: WicketType;
    dismissedPlayerId?: string;
    dismissedPlayerName?: string;
    fielderName?: string;
    newBatsmanId?: string;
    isBatTouch?: boolean;
    batTouchRanRuns?: number;
  }) => {
    if (isWicket && wicketType === 'retired_hurt') {
      isLegalDelivery = false;
    }
    setMatch((prev) => {
      const innKey = prev.currentInningsNumber === 1 ? 'innings1' : 'innings2';
      const inn = { ...prev[innKey]! };

      const currentOverNumber = Math.floor(inn.legalBallsBowled / 6);
      const ballInCurrentOver = inn.currentOverBalls.length + 1;
      const overType = inn.specialOvers?.[currentOverNumber] || 'normal';
      const strikerPlayer = battingTeam.players.find((p) => p.id === inn.activeStrikerId);
      const isFemaleStriker = ['female', 'f'].includes((strikerPlayer?.gender || '').toLowerCase());
      const bowlerPlayer = bowlingTeam.players.find((p) => p.id === inn.activeBowlerId);
      const isFemaleBowler = ['female', 'f'].includes((bowlerPlayer?.gender || '').toLowerCase());
      const isMaleToFemale = !isFemaleBowler && isFemaleStriker;
      const runMultiplier = isBatTouch
        ? overType === 'super'
          ? 2
          : 1
        : overType === 'super' || isMaleToFemale
        ? 2
        : overType === 'female' && !isFemaleStriker
        ? 0.5
        : 1;
      const effectiveRunsOffBat = runsOffBat * runMultiplier;
      const effectiveExtraRuns =
        (extraType === 'wide' || extraType === 'noball') && isMaleToFemale && overType !== 'super'
          ? extraRuns
          : extraRuns * runMultiplier;
      const m2fBatTouch =
        isFemaleStriker && ((isBatTouch && extraType === 'noball') || (!isBatTouch && runsOffBat > 0 && runsOffBat < 4))
          ? overType === 'super'
            ? 2
            : 1
          : 0;
      const totalBallRuns = effectiveRunsOffBat + effectiveExtraRuns + m2fBatTouch;

      // Factual delivery log description
      let logText = '';
      if (isWicket) {
        const extraPrefix = extraType === 'wide' ? 'Wide + ' : extraType === 'noball' ? 'No Ball + ' : '';
        logText = `${extraPrefix}Wicket: ${dismissedPlayerName || striker?.name} (${wicketType}${
          fielderName ? ` by ${fielderName}` : ''
        })`;
      } else if (extraType === 'wide') {
        logText = `Wide ball (+${extraRuns} extra)`;
      } else if (extraType === 'noball') {
        logText = `No ball (+${extraRuns} extra, ${runsOffBat} runs off bat)`;
      } else if (extraType === 'bye') {
        logText = `Bye (+${extraRuns} runs)`;
      } else if (extraType === 'legbye') {
        logText = `Leg bye (+${extraRuns} runs)`;
      } else if (isBatTouch) {
        logText = batTouchRanRuns > 0 ? `Bat touch + ${batTouchRanRuns} (${1 + batTouchRanRuns} runs)` : `Bat touch (+1 run)`;
      } else if (runsOffBat === 4) {
        logText = `FOUR runs`;
      } else if (runsOffBat === 6) {
        logText = `SIX runs`;
      } else if (runsOffBat === 0) {
        logText = `Dot ball`;
      } else {
        logText = `${runsOffBat} run${runsOffBat > 1 ? 's' : ''}`;
      }

      const ballEvent: BallEvent = {
        id: `ball-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        inningsNumber: prev.currentInningsNumber,
        overNumber: currentOverNumber,
        ballInOver: ballInCurrentOver,
        legalBallNumber: inn.legalBallsBowled + (isLegalDelivery ? 1 : 0),
        isLegalDelivery,
        bowlerId: inn.activeBowlerId,
        bowlerName: activeBowler?.name || 'Bowler',
        strikerId: inn.activeStrikerId,
        strikerName: striker?.name || 'Striker',
        nonStrikerId: inn.activeNonStrikerId,
        nonStrikerName: nonStriker?.name || 'Non-Striker',
        runsOffBat,
        bonusRuns: (overType === 'super' || isMaleToFemale ? (!isBatTouch ? runsOffBat : 0) : 0) + m2fBatTouch,
        isExtra,
        extraType,
        extraRuns,
        totalBallRuns,
        isWicket,
        wicketType,
        dismissedPlayerId,
        dismissedPlayerName,
        fielderName,
        commentary: logText,
        timestamp: Date.now(),
      };

      let retiredOnThisBall = false;

      // 1. Update Innings Totals
      inn.totalRuns += totalBallRuns;
      if (isWicket && wicketType !== 'retired_hurt') {
        inn.totalWickets += 1;
        if (overType === 'female' || overType === 'super') {
          const outPlayer = battingTeam.players.find((p) => p.id === (dismissedPlayerId || inn.activeStrikerId));
          const isOutWoman = ['female', 'f'].includes((outPlayer?.gender || '').toLowerCase());
          const isBowlerWoman = ['female', 'f'].includes((activeBowler?.gender || '').toLowerCase());
          const wicketPenalty = calculateSpecialOverAdjustment({
            overType,
            runsScored: 0,
            menWickets: isOutWoman ? 0 : 1,
            womanWickets: isOutWoman ? 1 : 0,
            isMaleToFemale: !isBowlerWoman && isOutWoman,
          });
          if (wicketPenalty !== 0) {
            inn.totalRuns = inn.totalRuns + wicketPenalty;
            ballEvent.totalBallRuns += wicketPenalty;
            ballEvent.specialOverAdjustment = wicketPenalty;
          }
        }
      }
      if (isLegalDelivery) inn.legalBallsBowled += 1;

      // Extras Breakdown
      inn.extras = { ...inn.extras };
      const hasBonusDoubling = overType === 'super' || (!isBatTouch && isMaleToFemale);
      const maleToFemaleBatTouchBonus = isFemaleStriker && !isBatTouch && runsOffBat > 0 && runsOffBat < 4 ? (overType === 'super' ? 2 : 1) : 0;
      const superOverBatBonus = (hasBonusDoubling ? runsOffBat : 0) + maleToFemaleBatTouchBonus;
      const superOverBonusDelta = superOverBatBonus + (overType === 'super' ? (ballEvent.specialOverAdjustment || 0) : 0);
      if (extraType === 'wide') inn.extras.wides += effectiveExtraRuns;
      if (extraType === 'noball') inn.extras.noballs += effectiveExtraRuns;
      if (extraType === 'bye') inn.extras.byes += effectiveExtraRuns;
      if (extraType === 'legbye') inn.extras.legbyes += effectiveExtraRuns;
      if (superOverBonusDelta !== 0) inn.extras.bonus = (inn.extras.bonus || 0) + superOverBonusDelta;
      inn.extras.total += effectiveExtraRuns + superOverBonusDelta;

      // 2. Update Active Striker Batsman
      const updatedBatsmen = [...inn.batsmen];
      const strikerIdx = updatedBatsmen.findIndex((b) => b.playerId === inn.activeStrikerId);
      if (strikerIdx !== -1) {
        const b = { ...updatedBatsmen[strikerIdx] };
        b.runs += hasBonusDoubling ? runsOffBat : effectiveRunsOffBat;
        if (extraType !== 'wide') b.balls += 1;
        if (runsOffBat === 4) b.fours += 1;
        if (runsOffBat === 6) b.sixes += 1;
        b.strikeRate = b.balls > 0 ? (b.runs / b.balls) * 100 : 0;

        if (isWicket && dismissedPlayerId === b.playerId) {
          if (wicketType === 'retired_hurt') {
            b.isOut = false;
            b.isRetiredAt36 = true;
            b.isStriker = false;
            b.dismissalText = 'Retired Hurt';
          } else {
            b.isOut = true;
            b.isStriker = false;
            b.dismissalText = `${wicketType}${fielderName ? ` c ${fielderName}` : ''} b ${activeBowler?.name || ''}`;
          }
        } else if (!b.isOut && !b.isRetiredAt36 && !b.hasRetiredAt36Once) {
          const playerObj = battingTeam.players.find((p) => p.id === b.playerId);
          const isWoman = (playerObj?.gender || '').toLowerCase() === 'female';
          if (shouldRetireAt36({ stage: prev.stage, isWoman, runs: b.runs, oversPerSide: prev.oversPerSide })) {
            b.isRetiredAt36 = true;
            b.hasRetiredAt36Once = true;
            b.isStriker = false;
            b.dismissalText = 'Retired (36+)';
            inn.activeStrikerId = '';
            retiredOnThisBall = true;
          }
        }
        updatedBatsmen[strikerIdx] = b;
      }

      // If non-striker was run out
      if (isWicket && dismissedPlayerId === inn.activeNonStrikerId) {
        const nsIdx = updatedBatsmen.findIndex((b) => b.playerId === inn.activeNonStrikerId);
        if (nsIdx !== -1) {
          updatedBatsmen[nsIdx] = {
            ...updatedBatsmen[nsIdx],
            isOut: true,
            dismissalText: `run out (${fielderName || 'throw'})`,
          };
        }
      }

      // Ensure any dismissed batsman is always marked isOut: true
      if (isWicket && dismissedPlayerId) {
        const disIdx = updatedBatsmen.findIndex((b) => b.playerId === dismissedPlayerId);
        if (disIdx !== -1) {
          updatedBatsmen[disIdx] = {
            ...updatedBatsmen[disIdx],
            isOut: true,
            dismissalText: updatedBatsmen[disIdx].dismissalText || `${wicketType}${fielderName ? ` c ${fielderName}` : ''} b ${activeBowler?.name || ''}`,
          };
        }
      }

      // If wicket fell and new batsman is selected
      if (isWicket && newBatsmanId) {
        const incomingPlayer = battingTeam.players.find((p) => p.id === newBatsmanId);
        if (incomingPlayer) {
          const isIncomingStriker = dismissedPlayerId === inn.activeStrikerId;
          const existingIncomingIdx = updatedBatsmen.findIndex((b) => b.playerId === incomingPlayer.id);
          if (existingIncomingIdx !== -1) {
            updatedBatsmen[existingIncomingIdx] = {
              ...updatedBatsmen[existingIncomingIdx],
              isStriker: isIncomingStriker,
              isOut: false,
              isRetiredAt36: false,
              dismissalText: undefined,
            };
          } else {
            const newLiveBatsman: LiveBatsman = {
              playerId: incomingPlayer.id,
              name: incomingPlayer.name,
              runs: 0,
              balls: 0,
              fours: 0,
              sixes: 0,
              strikeRate: 0,
              isStriker: isIncomingStriker,
              isOut: false,
            };
            updatedBatsmen.push(newLiveBatsman);
          }

          if (isIncomingStriker) {
            inn.activeStrikerId = incomingPlayer.id;
          } else {
            inn.activeNonStrikerId = incomingPlayer.id;
          }
        }
      }

      // Record Fall of Wickets for EVERY wicket (1st through 10th All-Out)
      if (isWicket && wicketType !== 'retired_hurt') {
        inn.fallOfWickets = [
          ...(inn.fallOfWickets || []),
          {
            wicketNumber: inn.totalWickets,
            score: inn.totalRuns,
            overDisplay: formatOvers(inn.legalBallsBowled),
            playerOutName: dismissedPlayerName || striker?.name || 'Batsman',
          },
        ];

        // Clear crease if all 10 wickets are down
        if (inn.totalWickets >= 10) {
          inn.activeStrikerId = '';
          inn.activeNonStrikerId = '';
        }
      }

      inn.batsmen = updatedBatsmen;

      // 3. Update Active Bowler
      const updatedBowlers = [...inn.bowlers];
      let bowlerIdx = updatedBowlers.findIndex((b) => b.playerId === inn.activeBowlerId);
      if (bowlerIdx === -1 && activeBowler) {
        updatedBowlers.push({ ...activeBowler });
        bowlerIdx = updatedBowlers.length - 1;
      }

      if (bowlerIdx !== -1) {
        const b = { ...updatedBowlers[bowlerIdx] };
        if (isLegalDelivery) b.legalBalls += 1;
        const bowlerRuns =
          (hasBonusDoubling ? runsOffBat : effectiveRunsOffBat) +
          (['wide', 'noball'].includes(extraType) ? effectiveExtraRuns : 0);
        b.runsConceded += bowlerRuns;
        b.bonusConceded = (b.bonusConceded || 0) + superOverBonusDelta;
        if (isWicket && wicketType !== 'run_out' && wicketType !== 'retired_hurt') b.wickets += 1;
        if (extraType === 'wide') b.wides += 1;
        if (extraType === 'noball') b.noballs += 1;
        b.economy = b.legalBalls > 0 ? (b.runsConceded / b.legalBalls) * 6 : 0;
        updatedBowlers[bowlerIdx] = b;
      }
      inn.bowlers = updatedBowlers;

      // 4. Over timeline & Ball history
      if (!(inn as any).startedAt) (inn as any).startedAt = Date.now();
      if (!(isWicket && wicketType === 'retired_hurt')) {
        inn.balls = [ballEvent, ...inn.balls];
        inn.currentOverBalls = [...inn.currentOverBalls, ballEvent];
      }

      // 5. Strike Rotation logic on Odd Runs (including Run-Out with odd runs)
      const runsToRotate = runsOffBat + (['bye', 'legbye'].includes(extraType) ? extraRuns : 0);
      const shouldRotateOnWicket = isWicket && wicketType === 'run_out' && runsToRotate % 2 !== 0;
      const shouldRotate = isBatTouch
        ? batTouchRanRuns % 2 !== 0
        : (runsToRotate % 2 !== 0 && !isWicket) || shouldRotateOnWicket;
      if (shouldRotate) {
        const prevStriker = inn.activeStrikerId;
        const prevNonStriker = inn.activeNonStrikerId;
        inn.activeStrikerId = prevNonStriker;
        inn.activeNonStrikerId = prevStriker;
        inn.batsmen = inn.batsmen.map((b) => {
          if (b.playerId === prevNonStriker) return { ...b, isStriker: true };
          if (b.playerId === prevStriker) return { ...b, isStriker: false };
          return b;
        });
      }

      // 6. Check Over Completion (6 legal balls)
      if (isLegalDelivery && inn.legalBallsBowled % 6 === 0 && inn.legalBallsBowled > 0) {
        // Check if this completed over was a maiden (0 runs off bat, 0 wides, 0 no-balls)
        const isMaiden = inn.currentOverBalls.every(
          (b) => b.runsOffBat === 0 && b.extraType !== 'wide' && b.extraType !== 'noball'
        );
        if (isMaiden && bowlerIdx !== -1) {
          inn.bowlers[bowlerIdx].maidens += 1;
        }
        // Swap strike at end of over
        const endPrevStriker = inn.activeStrikerId;
        const endPrevNonStriker = inn.activeNonStrikerId;
        inn.activeStrikerId = endPrevNonStriker;
        inn.activeNonStrikerId = endPrevStriker;
        inn.batsmen = inn.batsmen.map((b) => {
          if (b.playerId === endPrevNonStriker) return { ...b, isStriker: true };
          if (b.playerId === endPrevStriker) return { ...b, isStriker: false };
          return b;
        });

        // Reset current over ball indicators
        if (overType === 'female') {
          if (inn.totalRuns % 1 !== 0) inn.totalRuns = Math.ceil(inn.totalRuns);
          inn.batsmen = inn.batsmen.map((bt) =>
            bt.runs % 1 !== 0 ? { ...bt, runs: Math.ceil(bt.runs) } : bt
          );
          inn.bowlers = inn.bowlers.map((bw) => {
            if (bw.runsConceded % 1 === 0) return bw;
            const rounded = Math.ceil(bw.runsConceded);
            return {
              ...bw,
              runsConceded: rounded,
              economy: bw.legalBalls > 0 ? (rounded / bw.legalBalls) * 6 : 0,
            };
          });
        }
        inn.currentOverBalls = [];

        // Prompt next bowler if overs remain
        if (inn.legalBallsBowled < prev.oversPerSide * 6 && !inn.isCompleted) {
          setIsOverEndPrompt(true);
          setIsChangeBowlerOpen(true);
        }
      }

      // Open Change Batter modal targeting whichever crease slot is actually empty AFTER strike rotation / over end
      if (retiredOnThisBall && !inn.isCompleted) {
        const finalTarget: 'striker' | 'nonStriker' = !inn.activeStrikerId
          ? 'striker'
          : !inn.activeNonStrikerId
            ? 'nonStriker'
            : 'striker';
        setChangeBatsmanTarget(finalTarget);
        setIsChangeBatsmanOpen(true);
      }

      // 7. Check 2nd Innings Target Completion & Match End
      if (prev.currentInningsNumber === 2) {
        const targetToWin = prev.target || (prev.innings1 ? prev.innings1.totalRuns + 1 : 0);
        const maxLegalBalls = prev.oversPerSide * 6;

        // A) Chasing team crosses target -> Batting team WINS!
        if (targetToWin > 0 && inn.totalRuns >= targetToWin) {
          inn.isCompleted = true;
          const maxWickets = 8;
          const wicketsRemaining = Math.max(0, maxWickets - inn.totalWickets);
          const winSummary = `${battingTeam.name} won by ${wicketsRemaining} wicket${wicketsRemaining === 1 ? '' : 's'}!`;
          return {
            ...prev,
            status: 'completed',
            winnerTeamId: battingTeam.id,
            resultSummary: winSummary,
            [innKey]: inn,
          };
        }

        // B) All overs bowled or all 10 wickets out -> Defending team WINS or TIE!
        if (inn.legalBallsBowled >= maxLegalBalls || inn.totalWickets >= 10) {
          inn.isCompleted = true;
          if (targetToWin > 0 && inn.totalRuns < targetToWin - 1) {
            const runsDefended = targetToWin - 1 - inn.totalRuns;
            const winSummary = `${bowlingTeam.name} won by ${runsDefended} run${runsDefended === 1 ? '' : 's'}!`;
            return {
              ...prev,
              status: 'completed',
              winnerTeamId: bowlingTeam.id,
              resultSummary: winSummary,
              [innKey]: inn,
            };
          } else if (targetToWin > 0 && inn.totalRuns === targetToWin - 1) {
            return {
              ...prev,
              status: 'completed',
              resultSummary: 'Match Tied!',
              [innKey]: inn,
            };
          }
        }
      } else {
        // 1st Innings: Check if all overs bowled or 10 wickets down
        const maxLegalBalls = prev.oversPerSide * 6;
        if (inn.legalBallsBowled >= maxLegalBalls || inn.totalWickets >= 10) {
          inn.isCompleted = true;
        }
      }

      return {
        ...prev,
        [innKey]: inn,
        actionLog: appendActionLog(
          prev,
          isWicket ? 'WICKET' : 'BALL_SCORED',
          isWicket
            ? `Wicket (${wicketType}): ${dismissedPlayerName || dismissedPlayerId || 'batter'}`
            : ballEvent.commentary
        ),
      };
    });
  };

  // Instant 1-Click Undo Handler (Full State Reversal)
  const handleUndoLastBall = () => {
    if (currentInnings.balls.length === 0) return;

    setMatch((prev) => {
      const innKey = prev.currentInningsNumber === 1 ? 'innings1' : 'innings2';
      const inn = { ...prev[innKey]! };

      const [lastBall, ...remainingBalls] = inn.balls;
      if (!lastBall) return prev;

      if ((lastBall as any).isPenalty) {
        inn.balls = remainingBalls;
        inn.currentOverBalls = (inn.currentOverBalls || []).filter((b) => b.id !== lastBall.id);
        inn.totalRuns = (inn.totalRuns || 0) - (lastBall.totalBallRuns || 0);
        inn.extras = {
          ...inn.extras,
          penalty: ((inn.extras as any).penalty || 0) - (lastBall.totalBallRuns || 0),
          total: (inn.extras.total || 0) - (lastBall.totalBallRuns || 0),
        } as any;
        if (lastBall.bowlerId) {
          inn.bowlers = inn.bowlers.map((b) =>
            b.playerId === lastBall.bowlerId
              ? { ...b, bonusConceded: ((b as any).bonusConceded || 0) - (lastBall.totalBallRuns || 0) }
              : b
          );
        }
        return { ...prev, [innKey]: inn };
      }

      const undoOverType = inn.specialOvers?.[lastBall.overNumber] || 'normal';
      const undoStrikerPlayer = battingTeam.players.find((p) => p.id === lastBall.strikerId);
      const isUndoFemaleStriker = (undoStrikerPlayer?.gender || '').toLowerCase() === 'female';
      const undoBowlerPlayer = bowlingTeam.players.find((p) => p.id === lastBall.bowlerId);
      const isUndoFemaleBowler = (undoBowlerPlayer?.gender || '').toLowerCase() === 'female';
      const isUndoMaleToFemale = !isUndoFemaleBowler && isUndoFemaleStriker;
      const isUndoBatTouch = lastBall.commentary?.includes('Bat touch');
      const undoMultiplier = isUndoBatTouch
        ? 1
        : undoOverType === 'super' || isUndoMaleToFemale
        ? 2
        : undoOverType === 'female' && !isUndoFemaleStriker
        ? 0.5
        : 1;
      const effectiveUndoRunsOffBat = lastBall.runsOffBat * undoMultiplier;
      const effectiveUndoExtraRuns = lastBall.extraRuns * undoMultiplier;

      // 1. Revert Innings Totals
      inn.totalRuns = inn.totalRuns - lastBall.totalBallRuns;
      if (lastBall.isWicket) inn.totalWickets = Math.max(0, inn.totalWickets - 1);
      if (lastBall.isLegalDelivery) inn.legalBallsBowled = Math.max(0, inn.legalBallsBowled - 1);
      inn.isCompleted = false;

      // 2. Revert Extras
      inn.extras = { ...inn.extras };
      const undoHasBonusDoubling = !isUndoBatTouch && (undoOverType === 'super' || isUndoMaleToFemale);
      const undoMaleToFemaleBatTouchBonus = isUndoFemaleStriker && !isUndoBatTouch && lastBall.runsOffBat > 0 ? 1 : 0;
      const undoSuperOverBatBonus = (undoHasBonusDoubling ? lastBall.runsOffBat : 0) + undoMaleToFemaleBatTouchBonus;
      const undoSuperOverBonusDelta = undoSuperOverBatBonus + (undoOverType === 'super' ? (lastBall.specialOverAdjustment || 0) : 0);
      if (lastBall.isExtra) {
        if (lastBall.extraType === 'wide') inn.extras.wides = Math.max(0, inn.extras.wides - effectiveUndoExtraRuns);
        if (lastBall.extraType === 'noball') inn.extras.noballs = Math.max(0, inn.extras.noballs - effectiveUndoExtraRuns);
        if (lastBall.extraType === 'bye') inn.extras.byes = Math.max(0, inn.extras.byes - effectiveUndoExtraRuns);
        if (lastBall.extraType === 'legbye') inn.extras.legbyes = Math.max(0, inn.extras.legbyes - effectiveUndoExtraRuns);
      }
      if (undoSuperOverBonusDelta !== 0) inn.extras.bonus = (inn.extras.bonus || 0) - undoSuperOverBonusDelta;
      inn.extras.total = inn.extras.total - effectiveUndoExtraRuns - undoSuperOverBonusDelta;

      // 3. Pop Fall of Wickets milestone if this ball caused a wicket
      if (lastBall.isWicket && inn.fallOfWickets && inn.fallOfWickets.length > 0) {
        inn.fallOfWickets = inn.fallOfWickets.slice(0, -1);
      }

      // 4. Reconstruct Current Over Balls accurately
      const targetOverNumber = Math.floor(inn.legalBallsBowled / 6);
      const ballsThisOver: BallEvent[] = [];
      for (const b of remainingBalls) {
        if (b.overNumber === targetOverNumber) {
          ballsThisOver.unshift(b);
        } else {
          break;
        }
      }
      inn.currentOverBalls = ballsThisOver;
      inn.balls = remainingBalls;

      // 5. Revert Batsmen
      const updatedBatsmen = [...inn.batsmen];
      const strikerIdx = updatedBatsmen.findIndex((b) => b.playerId === lastBall.strikerId);
      if (strikerIdx !== -1) {
        const b = { ...updatedBatsmen[strikerIdx] };
        b.runs = Math.max(0, b.runs - (undoHasBonusDoubling ? lastBall.runsOffBat : effectiveUndoRunsOffBat));
        if (lastBall.extraType !== 'wide') b.balls = Math.max(0, b.balls - 1);
        if (lastBall.runsOffBat === 4) b.fours = Math.max(0, b.fours - 1);
        if (lastBall.runsOffBat === 6) b.sixes = Math.max(0, b.sixes - 1);
        b.strikeRate = b.balls > 0 ? (b.runs / b.balls) * 100 : 0;
        if (b.isRetiredAt36 && b.runs < 36) {
          b.isRetiredAt36 = false;
          b.hasRetiredAt36Once = false;
          b.dismissalText = undefined;
        }
        updatedBatsmen[strikerIdx] = b;
      }

      // If non-striker or striker was out, restore them
      if (lastBall.isWicket) {
        const dismissedId = lastBall.dismissedPlayerId || lastBall.strikerId;
        const disIdx = updatedBatsmen.findIndex((b) => b.playerId === dismissedId);
        if (disIdx !== -1) {
          updatedBatsmen[disIdx] = {
            ...updatedBatsmen[disIdx],
            isOut: false,
            dismissalText: undefined,
          };
        }

        // Remove incoming batsman who was introduced on this wicket if they have not batted
        inn.batsmen = updatedBatsmen.filter((b) => {
          if (b.playerId === lastBall.strikerId || b.playerId === lastBall.nonStrikerId) return true;
          if (b.balls > 0 || b.runs > 0 || b.isOut) return true;
          return false;
        });
      } else {
        inn.batsmen = updatedBatsmen;
      }

      // 6. Restore Crease Positions (Striker, Non-Striker, Bowler)
      inn.activeStrikerId = lastBall.strikerId;
      inn.activeNonStrikerId = lastBall.nonStrikerId;
      inn.activeBowlerId = lastBall.bowlerId;

      inn.batsmen = inn.batsmen.map((b) => ({
        ...b,
        isStriker: b.playerId === lastBall.strikerId,
      }));

      // 7. Revert Bowler Stats
      const updatedBowlers = [...inn.bowlers];
      const bowlerIdx = updatedBowlers.findIndex((b) => b.playerId === lastBall.bowlerId);
      if (bowlerIdx !== -1) {
        const b = { ...updatedBowlers[bowlerIdx] };
        if (lastBall.isLegalDelivery) b.legalBalls = Math.max(0, b.legalBalls - 1);
        if (lastBall.extraType === 'wide') b.wides = Math.max(0, (b.wides || 0) - 1);
        if (lastBall.extraType === 'noball') b.noballs = Math.max(0, (b.noballs || 0) - 1);
        const bowlerRuns =
          (undoHasBonusDoubling ? lastBall.runsOffBat : effectiveUndoRunsOffBat) +
          (['wide', 'noball'].includes(lastBall.extraType) ? effectiveUndoExtraRuns : 0);
        b.runsConceded = Math.max(0, b.runsConceded - bowlerRuns);
        b.bonusConceded = (b.bonusConceded || 0) - undoSuperOverBonusDelta;
        if (lastBall.isWicket && lastBall.wicketType !== 'run_out') {
          b.wickets = Math.max(0, b.wickets - 1);
        }
        b.economy = b.legalBalls > 0 ? (b.runsConceded / b.legalBalls) * 6 : 0;
        updatedBowlers[bowlerIdx] = b;
      }
      inn.bowlers = updatedBowlers;

      // Clear any specialOver selections for future overs after undoing back
      if (inn.specialOvers) {
        const newCurrentOverIdx = Math.floor(inn.legalBallsBowled / 6);
        const cleanedSpecial = { ...inn.specialOvers };
        let changed = false;
        for (const k of Object.keys(cleanedSpecial)) {
          if (Number(k) > newCurrentOverIdx) {
            delete cleanedSpecial[Number(k)];
            changed = true;
          }
        }
        if (changed) {
          inn.specialOvers = cleanedSpecial;
        }
      }

      // 8. Revert match status if it was concluded by this ball
      const revertedStatus = prev.status === 'completed' ? 'live' : prev.status;

      return {
        ...prev,
        status: revertedStatus,
        winnerTeamId: revertedStatus === 'live' ? undefined : prev.winnerTeamId,
        resultSummary: revertedStatus === 'live' ? undefined : prev.resultSummary,
        [innKey]: inn,
        actionLog: appendActionLog(
          prev,
          'BALL_UNDONE',
          `Undid: ${lastBall.commentary || 'last ball'}`
        ),
      };
    });
  };

  // Switch or Conclude Innings (Respects Toss & 1st Innings Reality)
  const handleSwitchInnings = () => {
    if (match.currentInningsNumber === 1) {
      const inn1BatTeam = match.innings1.battingTeamId === match.teamA.id ? match.teamA : match.teamB;
      const inn1BowlTeam = match.innings1.bowlingTeamId === match.teamA.id ? match.teamA : match.teamB;
      const inn2BatTeam = inn1BowlTeam;
      const inn2BowlTeam = inn1BatTeam;

      if (
        !confirm(
          `Conclude 1st Innings? ${inn1BatTeam.name} scored ${match.innings1.totalRuns}/${match.innings1.totalWickets}. Target for ${inn2BatTeam.name} will be ${match.innings1.totalRuns + 1}.`
        )
      ) {
        return;
      }

      const p1 = inn2BatTeam.players[0] || { id: 'p1', name: 'Opening Batter 1', role: 'Batter' };
      const p2 = inn2BatTeam.players[1] || p1;
      const openingBowler =
        inn2BowlTeam.players.find((p) => p.role === 'Bowler') ||
        inn2BowlTeam.players[inn2BowlTeam.players.length - 1] ||
        inn2BowlTeam.players[0] ||
        { id: 'b1', name: 'Opening Bowler', role: 'Bowler' };

      const newInnings2: InningsState = {
        inningsNumber: 2,
        battingTeamId: inn2BatTeam.id,
        bowlingTeamId: inn2BowlTeam.id,
        totalRuns: 0,
        totalWickets: 0,
        legalBallsBowled: 0,
        extras: { wides: 0, noballs: 0, byes: 0, legbyes: 0, total: 0 },
        activeStrikerId: p1.id,
        activeNonStrikerId: p2.id,
        activeBowlerId: openingBowler.id,
        batsmen: [
          {
            playerId: p1.id,
            name: p1.name,
            runs: 0,
            balls: 0,
            fours: 0,
            sixes: 0,
            strikeRate: 0,
            isStriker: true,
            isOut: false,
          },
          {
            playerId: p2.id,
            name: p2.name,
            runs: 0,
            balls: 0,
            fours: 0,
            sixes: 0,
            strikeRate: 0,
            isStriker: false,
            isOut: false,
          },
        ],
        bowlers: [
          {
            playerId: openingBowler.id,
            name: openingBowler.name,
            legalBalls: 0,
            maidens: 0,
            runsConceded: 0,
            wickets: 0,
            economy: 0,
            wides: 0,
            noballs: 0,
          },
        ],
        balls: [],
        currentOverBalls: [],
        fallOfWickets: [],
        isCompleted: false,
      };

      setMatch((prev) => ({
        ...prev,
        currentInningsNumber: 2,
        target: prev.innings1.totalRuns + 1,
        innings2: newInnings2,
      }));
    } else {
      setMatch((prev) => ({
        ...prev,
        currentInningsNumber: 1,
      }));
    }
  };

  // Manual Match Declaration / Conclusion
  const handleManualEndMatch = () => {
    const isSecondInnings = match.currentInningsNumber === 2;
    const target = match.target || (match.innings1 ? match.innings1.totalRuns + 1 : 0);
    let summary = '';

    if (isSecondInnings && target > 0) {
      if (currentInnings.totalRuns >= target) {
        const maxWickets = 8;
        const wicketsRem = Math.max(0, maxWickets - currentInnings.totalWickets);
        summary = `${battingTeam.name} won by ${wicketsRem} wicket${wicketsRem === 1 ? '' : 's'}!`;
      } else if (currentInnings.totalRuns === target - 1) {
        summary = 'Match Tied!';
      } else {
        const runsRem = target - 1 - currentInnings.totalRuns;
        summary = `${bowlingTeam.name} won by ${runsRem} run${runsRem === 1 ? '' : 's'}!`;
      }
    } else {
      summary = `${battingTeam.name} concluded innings at ${currentInnings.totalRuns}/${currentInnings.totalWickets}.`;
    }

    if (window.confirm(`Declare / End Match now?\n\nResult: ${summary}`)) {
      setMatch((prev) => ({
        ...prev,
        status: 'completed',
        resultSummary: summary,
        innings1: prev.innings1 ? { ...prev.innings1, isCompleted: true } : prev.innings1,
        innings2: prev.innings2 ? { ...prev.innings2, isCompleted: true } : prev.innings2,
      }));
    }
  };

  // Cancel / Abandon Match
  const handleCancelMatch = () => {
    if (window.confirm('Cancel / Abandon this match?\nThis will mark the match as Abandoned / Cancelled.')) {
      setMatch((prev) => ({
        ...prev,
        status: 'completed',
        resultSummary: 'Match Abandoned / Cancelled',
      }));
    }
  };

  const handleResetSingleMatch = (matchId: string) => {
    const target = matchesList.find((m) => m.id === matchId) || (match.id === matchId ? match : null);
    if (!target) return;
    if (target.status === 'completed') {
      alert('Completed matches cannot be reset.');
      return;
    }
    if (window.confirm(`Reset "${target.teamA.name} vs ${target.teamB.name}" score to 0-0?`)) {
      const fresh = resetExistingMatch(target);
      if (match.id === matchId) {
        setMatch(fresh);
        saveMatchToStorage(fresh);
      }
      setMatchesList((prev) => {
        const updated = prev.map((m) => (m.id === matchId ? fresh : m));
        saveMatchesList(updated);
        return updated;
      });
      syncMatchToDb(fresh);
    }
  };

  const handleDeleteMatch = (matchId: string) => {
    deleteMatchFromDb(matchId);
    setMatchesList((prev) => {
      const remaining = prev.filter((m) => m.id !== matchId);
      saveMatchesList(remaining);
      return remaining;
    });

    if (match.id === matchId) {
      const remaining = matchesList.filter((m) => m.id !== matchId);
      if (remaining.length > 0) {
        setMatch(remaining[0]);
        saveMatchToStorage(remaining[0]);
      } else {
        const empty = createInitialMatch();
        empty.id = `match-template-${Date.now()}`;
        setMatch(empty);
        saveMatchToStorage(empty);
      }
      setViewMode('hub');
    }
  };

  return (
    <div className="space-y-6 pb-20 text-slate-900 font-sans selection:bg-amber-400 selection:text-slate-950">
      {/* Scorer Navigation Card */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm px-5 py-3.5 flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center space-x-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-extrabold text-sm tracking-tight text-slate-900">
                RPL Match Scorer
              </span>
              <span
                className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
                  viewMode === 'scoring' && match.status === 'completed'
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {viewMode === 'scoring'
                  ? match.status === 'completed'
                    ? 'Completed'
                    : 'Live'
                  : viewMode === 'wizard'
                  ? 'Wizard'
                  : 'Hub'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode('hub')}
              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center space-x-1.5 transition-colors cursor-pointer ${
                viewMode === 'hub'
                  ? 'bg-slate-900 text-amber-300 border-slate-900'
                  : 'border-slate-200 hover:bg-slate-50 text-slate-700'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Matches Hub</span>
            </button>

            {!isScorecardAdmin && (
              <button
                type="button"
                onClick={handleToggleSchedulePublished}
                className={`px-2.5 sm:px-3 py-1.5 rounded-lg border text-[11px] sm:text-xs font-bold flex items-center space-x-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                  schedulePublished
                    ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-600 border-slate-200'
                }`}
                title="Toggle whether live/upcoming scheduled matches are shown on public /schedule page (OFF keeps default static schedule)"
              >
                {schedulePublished ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span>/schedule: {schedulePublished ? 'LIVE' : 'OFF'}</span>
              </button>
            )}

            {!isScorecardAdmin && (
              <button
                type="button"
                onClick={handleToggleScorecardPublished}
                className={`px-2.5 sm:px-3 py-1.5 rounded-lg border text-[11px] sm:text-xs font-bold flex items-center space-x-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                  scorecardPublished
                    ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-600 border-slate-200'
                }`}
                title="Toggle whether live scorecards are shown on public /scorecard page (OFF shows Unlocks Post-Auction)"
              >
                {scorecardPublished ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span>/scorecard: {scorecardPublished ? 'LIVE' : 'OFF'}</span>
              </button>
            )}

            {!isScorecardAdmin && (
              <button
                type="button"
                onClick={() => setViewMode('wizard')}
                className={`px-2.5 sm:px-3 py-1.5 rounded-lg border text-[11px] sm:text-xs font-black flex items-center space-x-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                  viewMode === 'wizard'
                    ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-xs'
                    : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
                }`}
              >
                <Plus className="w-3.5 h-3.5 stroke-[3]" />
                <span>Schedule Match</span>
              </button>
            )}

            {viewMode === 'scoring' && (
              <button
                type="button"
                onClick={() => setIsNewMatchModalOpen(true)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center space-x-1.5 cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
                <span className="hidden sm:inline">Settings</span>
              </button>
            )}
          </div>
      </div>

      {/* Cloud Sync Warning Banner */}
      {syncAuthError && (
        <div className="bg-amber-500 text-slate-950 px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center justify-between border border-amber-600 shadow-sm animate-in fade-in">
          <div className="flex flex-wrap items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-slate-950" />
            <span>{syncAuthError}</span>
          </div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-3 py-1 rounded-lg bg-slate-950 text-white text-[11px] font-bold hover:bg-slate-800 transition-colors ml-4 shrink-0"
          >
            Re-login
          </button>
        </div>
      )}

      {/* Main Content Container */}
      <main className="space-y-6">
        {/* VIEW 1: MATCH SCHEDULING WIZARD */}
        {viewMode === 'wizard' && (
          <MatchSchedulingWizard
            onCancel={() => setViewMode('hub')}
            onMatchCreated={(newM) => {
              syncMatchToDb(newM);
              setMatchesList((prev) => {
                const updated = [newM, ...prev.filter((m) => m.id !== newM.id)];
                saveMatchesList(updated);
                return updated;
              });
              setMatch(newM);
              saveMatchToStorage(newM);
              // If match is scheduled as upcoming, exit cleanly back to Match Hub
              if (newM.status === 'upcoming') {
                setViewMode('hub');
              } else {
                setViewMode('scoring');
              }
            }}
            nextMatchNumber={matchesList.length + 1}
          />
        )}

        {/* VIEW 2: MATCH HUB */}
        {viewMode === 'hub' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-1.5 bg-white p-2.5 rounded-2xl border border-slate-200 shadow-xs">
              {[
                { id: 'cricket' as const, label: '🏏 Cricket' },
                { id: 'football' as const, label: '⚽ Football' },
                { id: 'table-tennis' as const, label: '🏓 Table Tennis' },
                { id: 'carrom' as const, label: '🎯 Carrom' },
              ].map((sp) => {
                const baseCount = matchesList.filter(
                  (m) => (m.teamA?.sportId || 'cricket').toLowerCase() === sp.id
                ).length;
                const tbdCount =
                  sp.id === 'cricket' ? 10 : sp.id === 'football' ? 1 : 0;
                const count = baseCount + (baseCount > 0 ? tbdCount : 0);
                const active = hubSportFilter === sp.id;
                return (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => setHubSportFilter(sp.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span>{sp.label}</span>
                    <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${active ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-600'}`}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

          <MatchHub
            matches={
              hubSportFilter === 'all'
                ? matchesList
                : matchesList.filter((m) => (m.teamA?.sportId || 'cricket').toLowerCase() === hubSportFilter)
            }
            activeMatchId={match.id}
            isScorecardAdmin={isScorecardAdmin}
            onSelectMatch={(selected) => {
              // Only prompt Toss & Openers for upcoming matches that haven't had a toss yet
              if (selected.status === 'upcoming' && !selected.tossWinnerId) {
                setPendingTossMatch(selected);
                return;
              }
              const matchToLoad =
                selected.status === 'upcoming'
                  ? { ...selected, status: 'live' as const }
                  : selected;
              setMatch(matchToLoad);
              if (selected.status === 'upcoming') {
                syncMatchToDb(matchToLoad);
              }
              if (selected.status === 'completed') {
                setActiveTab('scorecard');
              } else {
                setActiveTab('scorer');
              }
              setViewMode('scoring');
            }}
            onOpenScheduleWizard={() => setViewMode('wizard')}
            onResetMatch={handleResetSingleMatch}
            onDeleteMatch={handleDeleteMatch}
            onEditMatch={(m) => setEditingMatchSchedule(m)}
          />
          </div>
        )}

        {/* VIEW 3: LIVE BALL-BY-BALL SCORER */}
        {viewMode === 'scoring' && (match.teamA?.league === 'womens' || match.teamB?.league === 'womens' || (match as any).league === 'womens') && (
          <WomensScorerPage
            initialMatch={match}
            onBackToHub={() => setViewMode('hub')}
            isScorecardAdmin={isScorecardAdmin}
          />
        )}
        {/* Kaccha-Pakka custom scorer temporarily disabled — will revisit later
        {viewMode === 'scoring' && (match.teamA?.league === 'kaccha-pakka' || match.teamB?.league === 'kaccha-pakka' || (match as any).league === 'kaccha-pakka') && (
          <KacchaPakkaScorerPage
            initialMatch={match}
            onBackToHub={() => setViewMode('hub')}
            isScorecardAdmin={isScorecardAdmin}
          />
        )}
        */}
        {viewMode === 'scoring' &&
          !(match.teamA?.league === 'womens' || match.teamB?.league === 'womens' || (match as any).league === 'womens') && (
          <>
            {/* Match Header with Live Scoreboard */}
            <ScorerHeader
              match={match}
              onBackToHome={() => setViewMode('hub')}
              onOpenNewMatchModal={() => setIsNewMatchModalOpen(true)}
              onSwitchInnings={handleSwitchInnings}
              onManualEndMatch={handleManualEndMatch}
              onCancelMatch={isScorecardAdmin ? undefined : handleCancelMatch}
            />

            <InningsTimerBar
              limitMinutes={15}
              inningsNumber={match.currentInningsNumber}
              startedAt={(currentInnings as any).startedAt}
              isCompleted={currentInnings.isCompleted}
            />

            {/* Match Completed Victory / Result Announcement Banner */}
            {match.status === 'completed' && (
              <div className="bg-gradient-to-r from-amber-50 via-emerald-50 to-amber-50 border-2 border-emerald-500/50 rounded-2xl p-4 sm:p-5 shadow-xs text-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-in fade-in duration-300">
                <div className="flex items-center space-x-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center shadow-xs shrink-0">
                    <Trophy className="w-6 h-6 stroke-[2.5]" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-600 text-white">
                        Match Completed
                      </span>
                      <span className="text-xs font-semibold text-slate-600">
                        Official Result
                      </span>
                    </div>
                    <h2 className="text-lg sm:text-xl font-black text-slate-950 mt-0.5">
                      {match.resultSummary || 'Match Finished'}
                    </h2>
                    <p className="text-xs text-slate-600 font-medium mt-0.5">
                      {match.teamA.name}: {match.innings1.totalRuns}/{match.innings1.totalWickets} ({formatOvers(match.innings1.legalBallsBowled)} ov)
                      {match.innings2 && (
                        <> • {match.teamB.name}: {match.innings2.totalRuns}/{match.innings2.totalWickets} ({formatOvers(match.innings2.legalBallsBowled)} ov)</>
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex items-center space-x-2 self-end sm:self-center shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveTab('scorecard')}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-bold text-xs flex items-center space-x-1.5 transition-colors cursor-pointer shadow-xs"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>View Scorecard</span>
                  </button>

                  {!isScorecardAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm('Reopen match scoring in live mode?')) {
                          setMatch((prev) => ({ ...prev, status: 'live' }));
                        }
                      }}
                      className="px-3 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 font-semibold text-xs border border-slate-200 transition-colors cursor-pointer"
                      title="Resume live scoring if concluded prematurely"
                    >
                      <span>Reopen Match</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* View Switcher: Scorer Keypad vs Scorecard vs Ball Log */}
        <div className="flex rounded-xl bg-white border border-slate-200 p-1 text-xs font-bold text-slate-600 shadow-2xs">
          {!(match.status === 'completed' && isScorecardAdmin) && (
            <button
              type="button"
              onClick={() => setActiveTab('scorer')}
              className={`flex-1 py-2 rounded-lg flex items-center justify-center space-x-1.5 transition-colors cursor-pointer ${
                activeTab === 'scorer'
                  ? 'bg-amber-500 text-slate-950 font-black shadow-xs'
                  : 'hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>Live Scorer</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('scorecard')}
            className={`flex-1 py-2 rounded-lg flex items-center justify-center space-x-1.5 transition-colors cursor-pointer ${
              activeTab === 'scorecard'
                ? 'bg-amber-500 text-slate-950 font-black shadow-xs'
                : 'hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Full Scorecard</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('log')}
            className={`flex-1 py-2 rounded-lg flex items-center justify-center space-x-1.5 transition-colors cursor-pointer ${
              activeTab === 'log'
                ? 'bg-amber-500 text-slate-950 font-black shadow-xs'
                : 'hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Ball Log ({(match.innings1?.balls.length || 0) + (match.innings2?.balls.length || 0)})</span>
          </button>
        </div>

        {/* Tab 1: Live Scorer Console */}
        {activeTab === 'scorer' && (
          <div className="space-y-3">
            {/* Active Batsmen and Bowler Figures */}
            <CreaseCard
              striker={striker}
              nonStriker={nonStriker}
              activeBowler={activeBowler}
              bowlerRole={(() => {
                const p = bowlingTeam.players.find((pl) => pl.id === activeBowler?.playerId);
                return p?.bowlingStyle || p?.role;
              })()}
              onRotateStrike={handleRotateStrike}
              onOpenChangeBowlerModal={() => {
                setIsOverEndPrompt(false);
                setIsChangeBowlerOpen(true);
              }}
              onOpenChangeBatsmanModal={(target) => {
                const resolvedTarget = !currentInnings.activeStrikerId
                  ? 'striker'
                  : !currentInnings.activeNonStrikerId
                    ? 'nonStriker'
                    : target;
                setChangeBatsmanTarget(resolvedTarget);
                setIsChangeBatsmanOpen(true);
              }}
            />

            {/* Season 9 Special Over Selector (Normal / Female Over / Super Over) */}
            {match.status !== 'completed' && (
              <div className="bg-white rounded-2xl border border-slate-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
                <div className="flex items-center space-x-2 text-xs">
                  <span className="font-extrabold text-slate-800">
                    Over {currentOverNumberUI + 1} Type:
                  </span>
                  {currentOverType === 'super' && (
                    <span className="px-2 py-0.5 rounded-md bg-amber-100 border border-amber-300 text-amber-900 font-bold text-[10px]">
                      Super Over Active (×2, -5/wkt)
                    </span>
                  )}
                  {currentOverType === 'female' && (
                    <span className="px-2 py-0.5 rounded-md bg-pink-100 border border-pink-300 text-pink-900 font-bold text-[10px]">
                      Female Over Active (÷2, -5/male wkt)
                    </span>
                  )}
                  {(battingTeam.players.find((p) => p.id === striker?.playerId)?.gender || '').toLowerCase() === 'female' &&
                    (bowlingTeam.players.find((p) => p.id === activeBowler?.playerId)?.gender || '').toLowerCase() !== 'female' && (
                    <span className="px-2 py-0.5 rounded-md bg-purple-100 border border-purple-300 text-purple-900 font-bold text-[10px]">
                      Male → Female Rules Active (×2 + 1 Bat Touch)
                    </span>
                  )}
                  {currentInnings.currentOverBalls.length > 0 && (
                    <span className="text-[11px] text-slate-400 font-medium">
                      (Locked once over starts)
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={currentInnings.currentOverBalls.length > 0}
                    onClick={() => handleSetCurrentOverType('normal')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                      currentOverType === 'normal'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    } ${currentInnings.currentOverBalls.length > 0 ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
                  >
                    Normal
                  </button>
                  <button
                    type="button"
                    disabled={
                      currentInnings.currentOverBalls.length > 0 ||
                      Boolean(usedFemaleOverEntry) ||
                      (bowlingTeam.players.find((p) => p.id === activeBowler?.playerId)?.gender || '').toLowerCase() !== 'female'
                    }
                    onClick={() => handleSetCurrentOverType('female')}
                    title={
                      (bowlingTeam.players.find((p) => p.id === activeBowler?.playerId)?.gender || '').toLowerCase() !== 'female'
                        ? 'Female Over is only available when a female player is bowling'
                        : usedFemaleOverEntry
                        ? `Female Over already used in Over ${Number(usedFemaleOverEntry[0]) + 1}`
                        : 'Halves runs & -5 per man wicket'
                    }
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                      currentOverType === 'female'
                        ? 'bg-pink-600 text-white border-pink-600'
                        : 'bg-pink-50 text-pink-800 border-pink-200 hover:bg-pink-100'
                    } ${
                      currentInnings.currentOverBalls.length > 0 ||
                      usedFemaleOverEntry ||
                      (bowlingTeam.players.find((p) => p.id === activeBowler?.playerId)?.gender || '').toLowerCase() !== 'female'
                        ? 'opacity-50 cursor-not-allowed'
                        : 'cursor-pointer'
                    }`}
                  >
                    Female Over (÷2){usedFemaleOverEntry ? ` • Used Ov ${Number(usedFemaleOverEntry[0]) + 1}` : ''}
                  </button>
                  {(() => {
                    const isFemaleBowlerActive =
                      (bowlingTeam.players.find((p) => p.id === activeBowler?.playerId)?.gender || '').toLowerCase() === 'female';
                    const superDisabled = currentInnings.currentOverBalls.length > 0 || Boolean(usedSuperOverEntry) || isFemaleBowlerActive;
                    return (
                      <button
                        type="button"
                        disabled={superDisabled}
                        onClick={() => handleSetCurrentOverType('super')}
                        title={
                          isFemaleBowlerActive
                            ? 'Female Over cannot be used as the Super Over'
                            : usedSuperOverEntry
                            ? `Super Over already used in Over ${Number(usedSuperOverEntry[0]) + 1}`
                            : 'Doubles runs & -5 per wicket'
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                          currentOverType === 'super'
                            ? 'bg-amber-500 text-slate-950 border-amber-500'
                            : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
                        } ${superDisabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                      >
                        Super Over (×2){usedSuperOverEntry ? ` • Used Ov ${Number(usedSuperOverEntry[0]) + 1}` : ''}
                      </button>
                    );
                  })()}
                </div>
              </div>
            )}

            {/* Over Delivery Strip */}
            <OverTimeline
              currentOverBalls={currentInnings.currentOverBalls}
              legalBallsBowled={currentInnings.legalBallsBowled}
            />

            {/* Rapid Scoring Keypad or Match Concluded Card */}
            {match.status === 'completed' ? (
              <div className="bg-white rounded-2xl border-2 border-emerald-500/40 p-6 text-center shadow-xs space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto shadow-2xs">
                  <Trophy className="w-7 h-7 stroke-[2.5]" />
                </div>
                <div>
                  <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 font-extrabold text-[11px] uppercase tracking-wider">
                    Match Concluded
                  </span>
                  <h3 className="text-xl sm:text-2xl font-black text-slate-900 mt-2">
                    {match.resultSummary || 'Match Finished'}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
                    Target was {match.target || (match.innings1 ? match.innings1.totalRuns + 1 : 0)} runs • {battingTeam.name} scored {currentInnings.totalRuns}/{currentInnings.totalWickets} in {formatOvers(currentInnings.legalBallsBowled)} overs
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('scorecard')}
                    className="px-5 py-2.5 rounded-xl bg-slate-900 text-amber-300 font-extrabold text-xs flex items-center space-x-2 shadow-xs hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>View Full Scorecard</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setViewMode('hub')}
                    className="px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-extrabold text-xs flex items-center space-x-2 shadow-xs hover:bg-amber-600 transition-colors cursor-pointer"
                  >
                    <LayoutGrid className="w-4 h-4" />
                    <span>Matches Hub</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm('Reopen match to continue live scoring?')) {
                        setMatch((prev) => ({ ...prev, status: 'live' }));
                      }
                    }}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs border border-slate-200 transition-colors cursor-pointer"
                  >
                    <span>Reopen Match</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                {match.currentInningsNumber === 1 &&
              (currentInnings.isCompleted ||
                currentInnings.legalBallsBowled >= match.oversPerSide * 6 ||
                currentInnings.totalWickets >= 10) && (
                <div className="bg-gradient-to-r from-amber-50 to-orange-50 border-2 border-amber-400 rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-800">
                      1st Innings Concluded
                    </span>
                    <h3 className="text-xl font-black text-slate-950 mt-0.5">
                      {battingTeam.name} scored {currentInnings.totalRuns}/{currentInnings.totalWickets} ({formatOvers(currentInnings.legalBallsBowled)} ov)
                    </h3>
                    <p className="text-xs text-slate-600 mt-1">
                      Target for {bowlingTeam.name}:{' '}
                      <strong className="text-slate-900 font-extrabold">
                        {currentInnings.totalRuns + 1} runs
                      </strong>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={currentInnings.balls.length === 0}
                      onClick={handleUndoLastBall}
                      className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-bold text-xs shadow-2xs transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Undo
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsOverEndPenaltyPrompt(true)}
                      className="px-3.5 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-900 border border-rose-300 font-bold text-xs shadow-2xs transition-all cursor-pointer"
                    >
                      ± Penalty
                    </button>
                    <button
                      type="button"
                      onClick={handleSwitchInnings}
                      className="px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm shadow-md transition-all cursor-pointer flex items-center space-x-2 shrink-0 active:scale-95"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>Start 2nd Innings</span>
                    </button>
                  </div>
                </div>
              )}

              <ScorerKeypad
                onOpenExtraWicket={(type) => {
                  setPendingExtraWicket(type);
                  setIsWicketModalOpen(true);
                }}
                disabled={
                  currentInnings.isCompleted ||
                  currentInnings.legalBallsBowled >= match.oversPerSide * 6 ||
                  currentInnings.totalWickets >= 10
                }
                isOverEnd={currentInnings.currentOverBalls.length === 0 && currentInnings.legalBallsBowled > 0}
                onPenaltyRuns={recordPenaltyRuns}
                isMaleToFemale={
                  (battingTeam.players.find((p) => p.id === currentInnings.activeStrikerId)?.gender || '').toLowerCase() === 'female'
                }
                onBatTouch={(ranRuns = 0) =>
                  recordBallDelivery({
                    runsOffBat: 1 + ranRuns,
                    isLegalDelivery: true,
                    isBatTouch: true,
                    batTouchRanRuns: ranRuns,
                  })
                }
                onScoreRun={(runs) =>
                  recordBallDelivery({ runsOffBat: runs, isLegalDelivery: true })
                }
                onQuickExtra={(type, extraRuns = 1, runsOffBat = 0, isBatTouch = false) =>
                  recordBallDelivery({
                    runsOffBat,
                    isExtra: true,
                    extraType: type,
                    extraRuns,
                    isLegalDelivery: type === 'bye' || type === 'legbye',
                    isBatTouch,
                  })
                }
                onOpenWicketModal={() => setIsWicketModalOpen(true)}
                onUndoLastBall={handleUndoLastBall}
                onRotateStrike={handleRotateStrike}
                canUndo={currentInnings.balls.length > 0}
              />
              </>
            )}
          </div>
        )}

        {/* Tab 2: Full Scorecard */}
        {activeTab === 'scorecard' && <MatchScorecardView match={match} />}

        {/* Tab 3: Delivery Audit Log */}
        {activeTab === 'log' && (() => {
          const hasSecondInnings = Boolean(match.innings2);
          const activeLogInningsNum: 1 | 2 = hasSecondInnings ? ballLogInnings : 1;
          const logInnings = (activeLogInningsNum === 2 && match.innings2) ? match.innings2 : (match.innings1 || currentInnings);
          const inn1TeamName = match.innings1?.battingTeamId === match.teamA.id ? match.teamA.name : match.teamB.name;
          const inn2TeamName = match.innings2?.battingTeamId === match.teamA.id ? match.teamA.name : match.teamB.name;
          return (
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Delivery Audit Trail
              </h3>
              {hasSecondInnings && match.innings1 && match.innings2 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setBallLogInnings(1)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      activeLogInningsNum === 1
                        ? 'bg-amber-500 text-slate-950 border-amber-500'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    1st Inns • {inn1TeamName} ({match.innings1.totalRuns}/{match.innings1.totalWickets})
                  </button>
                  <button
                    type="button"
                    onClick={() => setBallLogInnings(2)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      activeLogInningsNum === 2
                        ? 'bg-amber-500 text-slate-950 border-amber-500'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    2nd Inns • {inn2TeamName} ({match.innings2.totalRuns}/{match.innings2.totalWickets})
                  </button>
                </div>
              )}
            </div>
            {logInnings.balls.length === 0 ? (
              <div className="text-center py-10 text-slate-400 text-xs">
                No deliveries recorded yet.
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                {(() => {
                  const penaltyBalls = logInnings.balls.filter((b: any) => b.isPenalty);
                  const overGroups: { overNum: number; balls: typeof logInnings.balls }[] = [];
                  for (const b of logInnings.balls) {
                    if ((b as any).isPenalty) continue;
                    const last = overGroups[overGroups.length - 1];
                    if (last && last.overNum === b.overNumber) {
                      last.balls.push(b);
                    } else {
                      overGroups.push({ overNum: b.overNumber, balls: [b] });
                    }
                  }
                  return (
                    <>
                      {penaltyBalls.map((pb: any) => (
                        <div key={pb.id} className="rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2 flex items-center justify-between">
                          <span className="font-extrabold text-rose-900">Innings Penalty</span>
                          <span className="font-mono font-black text-rose-800">
                            {pb.totalBallRuns > 0 ? `+${pb.totalBallRuns}` : pb.totalBallRuns} runs
                          </span>
                        </div>
                      ))}
                      {overGroups.map((grp) => {
                    const overRuns = grp.balls.reduce((s, b) => s + (b.totalBallRuns || 0), 0);
                    const overType = (logInnings as any).specialOvers?.[grp.overNum];
                    const bowlerName = grp.balls[0]?.bowlerName || '';
                    const bowlerStat = logInnings.bowlers?.find((bw) => bw.name === bowlerName);
                    const outUpToOver = new Set(
                      logInnings.balls.filter((b: any) => b.overNumber <= grp.overNum && b.isWicket).map((b: any) => b.strikerName)
                    );
                    const overStrikers = Array.from(new Set(grp.balls.map((b: any) => b.strikerName))).filter(
                      (name) => !outUpToOver.has(name)
                    );
                    if (overStrikers.length < 2) {
                      for (const b of logInnings.balls) {
                        if (b.overNumber <= grp.overNum && !overStrikers.includes(b.strikerName) && !outUpToOver.has(b.strikerName)) {
                          overStrikers.push(b.strikerName);
                          if (overStrikers.length >= 2) break;
                        }
                      }
                    }
                    const recentStrikers = overStrikers.slice(0, 2);
                    const activeBatters = recentStrikers.map((name) => {
                      const upToOver = logInnings.balls.filter(
                        (b: any) => b.overNumber <= grp.overNum && b.strikerName === name
                      );
                      const runs = upToOver.reduce((s: number, b: any) => s + (b.runsOffBat || 0), 0);
                      const balls = upToOver.filter((b: any) => b.extraType !== 'wide').length;
                      return { playerId: name, name, runs, balls };
                    });

                    return (
                      <div key={`audit-over-${grp.overNum}`} className="space-y-1">
                        <div className="p-2.5 rounded-xl bg-slate-100 border border-slate-200 space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-black text-slate-900">Over {grp.overNum + 1}</span>
                              <span className="font-mono font-bold text-slate-600">({overRuns} runs)</span>
                              {overType === 'super' && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[10px]">
                                  Super Over (×2)
                                </span>
                              )}
                              {overType === 'female' && (
                                <span className="px-1.5 py-0.5 rounded bg-pink-100 text-pink-900 font-bold text-[10px]">
                                  Female Over (÷2)
                                </span>
                              )}
                            </div>
                            {bowlerStat && (
                              <span className="font-mono text-[11px] font-bold text-slate-700">
                                {shortPlayerName(bowlerStat.name)}: {Math.floor(bowlerStat.legalBalls / 6)}.{bowlerStat.legalBalls % 6}-{bowlerStat.maidens}-{bowlerStat.runsConceded}-{bowlerStat.wickets}
                                {(bowlerStat as any).bonusConceded > 0 ? ` (+${(bowlerStat as any).bonusConceded} bonus)` : ''}
                              </span>
                            )}
                          </div>
                          {activeBatters.length > 0 && (
                            <div className="flex flex-wrap gap-3 text-[11px] text-slate-600 font-medium">
                              {activeBatters.map((bt) => (
                                <span key={bt.playerId}>
                                  {shortPlayerName(bt.name)}: <strong className="font-mono text-slate-900">{bt.runs} ({bt.balls})</strong>
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="divide-y divide-slate-100">
                          {grp.balls.map((b: any) => (
                            <div key={b.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-2">
                              <div className="flex items-center gap-2">
                                <span className="font-mono font-bold text-slate-400 w-8 shrink-0">
                                  {b.overNumber}.{b.ballInOver}
                                </span>
                                <span className="font-semibold text-slate-800 flex flex-wrap items-center gap-1.5">
                                  <span>{shortPlayerName(b.bowlerName)} to {shortPlayerName(b.strikerName)}</span>
                                  {(() => {
                                    const st = (logInnings.batsmen || []).find((bt) => bt.name === b.strikerName);
                                    const isRet36 = st?.dismissalText === 'Retired (36+)';
                                    const lastBallOfBatter = isRet36 && currentInnings.balls.find((x: any) => x.strikerName === b.strikerName)?.id === b.id;
                                    return lastBallOfBatter ? (
                                      <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[9px]">
                                        Retired (36+)
                                      </span>
                                    ) : null;
                                  })()}
                                </span>
                              </div>

                              <div className="flex items-center justify-between sm:justify-end gap-2 pl-10 sm:pl-0">
                                <span className="text-slate-600 font-medium">{b.commentary}</span>
                                <span className="px-2 py-0.5 rounded font-mono font-bold text-[11px] bg-slate-100 text-slate-800 whitespace-nowrap shrink-0">
                                  {b.bonusRuns && b.bonusRuns > 0
                                    ? `${b.runsOffBat} (+${b.bonusRuns})`
                                    : b.totalBallRuns < 0
                                    ? `${b.totalBallRuns}`
                                    : `+${b.totalBallRuns}`}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                    </>
                  );
                })()}
              </div>
            )}

            {/* Action Log (Audit History) */}
            <div className="pt-4 mt-4 border-t border-slate-200 space-y-2">
              <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-600">
                Action Log ({match.actionLog?.length || 0})
              </h4>
              {!match.actionLog || match.actionLog.length === 0 ? (
                <div className="px-3 py-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 text-center text-xs text-slate-400">
                  No actions logged yet. New balls, wickets, batter changes &amp; over type changes will appear here.
                </div>
              ) : (
                <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50/50 text-xs">
                  {[...match.actionLog].reverse().map((entry, idx) => (
                    <div
                      key={`${entry.ts}-${idx}`}
                      className="px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-800 font-mono font-bold text-[10px] shrink-0">
                          {entry.action}
                        </span>
                        <span className="font-mono text-[10px] text-slate-400 shrink-0">
                          Inn {entry.inn} · {entry.over} ({entry.score})
                        </span>
                        <span className="text-slate-700 font-medium truncate">
                          {entry.detail}
                        </span>
                      </div>
                      <span className="font-mono text-[10px] text-slate-400 shrink-0">
                        {entry.by} · {new Date(entry.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          );
        })()}
      </>
    )}
  </main>

      {/* Wicket Dismissal Modal */}
      <WicketModal
        isOpen={isWicketModalOpen}
        onClose={() => {
          setIsWicketModalOpen(false);
          setPendingExtraWicket('none');
        }}
        striker={{ id: striker?.playerId || '', name: striker?.name || 'Striker' }}
        nonStriker={{ id: nonStriker?.playerId || '', name: nonStriker?.name || 'Non-Striker' }}
        availableBatsmen={availableBatsmen}
        fieldingPlayers={bowlingTeam.players}
        onConfirmWicket={({ wicketType, dismissedPlayerId, fielderName, newBatsmanId, runsScored }) => {
          const extraKind = pendingExtraWicket;
          setPendingExtraWicket('none');
          setIsWicketModalOpen(false);
          const dismissedName =
            dismissedPlayerId === striker?.playerId ? striker?.name : nonStriker?.name;
          recordBallDelivery({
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

      {/* Bowler Selection Modal */}
      <ChangeBowlerModal
        isOpen={isChangeBowlerOpen}
        onClose={() => {
          if (isOverEndPrompt) return;
          setIsChangeBowlerOpen(false);
          setIsOverEndPrompt(false);
        }}
        bowlingTeamPlayers={bowlingTeam.players}
        currentBowlerId={currentInnings.activeBowlerId}
        previousBowlerId={activeBowler?.playerId}
        bowlerRecords={currentInnings.bowlers}
        isOverEndPrompt={isOverEndPrompt}
        oversPerSide={match.oversPerSide}
        specialOverWarning={(() => {
          const specialOvers = currentInnings.specialOvers || {};
          const currentOverIdx = Math.floor(currentInnings.legalBallsBowled / 6);
          const bowledVals = Object.entries(specialOvers)
            .filter(([k]) => Number(k) < currentOverIdx)
            .map(([, v]) => v);
          const femaleUsed = bowledVals.includes('female');
          const superUsed = bowledVals.includes('super');
          const oversLeft = (match.oversPerSide || 6) - currentOverIdx;
          if (oversLeft === 2 && !femaleUsed && !superUsed) {
            return 'Heads up: Both the Female Over and Super Over are still pending, and a Female Over cannot be used as the Super Over. Please bowl one of them in this over and the other in the final over.';
          }
          if (oversLeft === 1 && !femaleUsed) {
            return 'Final Over: The Female Over has not been bowled yet. Please select a female bowler for the final over.';
          }
          if (oversLeft === 1 && !superUsed) {
            return 'Final Over: The Super Over (×2) has not been bowled yet. Please select a male bowler for the final over.';
          }
          return undefined;
        })()}
        onSelectBowler={(bowlerId) => {
          setIsChangeBowlerOpen(false);
          setIsOverEndPrompt(false);

          setMatch((prev) => {
            const innKey = prev.currentInningsNumber === 1 ? 'innings1' : 'innings2';
            const inn = { ...prev[innKey]! };
            if (inn.legalBallsBowled > 0 && inn.legalBallsBowled % 6 === 0 && inn.currentOverBalls.length > 0) {
              inn.currentOverBalls = [];
            }
            inn.activeBowlerId = bowlerId;

            const selectedPlayer = bowlingTeam.players.find((p) => p.id === bowlerId);
            const isFemaleBowler = (selectedPlayer?.gender || '').toLowerCase() === 'female';
            const currentOverIdx = Math.floor(inn.legalBallsBowled / 6);
            const femaleAlreadyUsed = Object.values(inn.specialOvers || {}).includes('female');
            const superAlreadyUsed = Object.values(inn.specialOvers || {}).includes('super');
            const isLastOver = currentOverIdx === (prev.oversPerSide || 6) - 1;
            if (isFemaleBowler && inn.currentOverBalls.length === 0 && !femaleAlreadyUsed) {
              inn.specialOvers = {
                ...(inn.specialOvers || {}),
                [currentOverIdx]: 'female',
              };
            } else if (!isFemaleBowler && inn.currentOverBalls.length === 0 && inn.specialOvers?.[currentOverIdx] === 'female') {
              const updatedSpecial = { ...(inn.specialOvers || {}) };
              delete updatedSpecial[currentOverIdx];
              inn.specialOvers = updatedSpecial;
            } else if (isLastOver && inn.currentOverBalls.length === 0 && !superAlreadyUsed && !inn.specialOvers?.[currentOverIdx]) {
              inn.specialOvers = {
                ...(inn.specialOvers || {}),
                [currentOverIdx]: 'super',
              };
            }

            if (!inn.bowlers.some((b) => b.playerId === bowlerId)) {
              const bowlerPlayer = bowlingTeam.players.find((p) => p.id === bowlerId);
              if (bowlerPlayer) {
                inn.bowlers.push({
                  playerId: bowlerPlayer.id,
                  name: bowlerPlayer.name,
                  legalBalls: 0,
                  maidens: 0,
                  runsConceded: 0,
                  wickets: 0,
                  economy: 0,
                  wides: 0,
                  noballs: 0,
                });
              }
            }

            return {
              ...prev,
              [innKey]: inn,
            };
          });
        }}
      />

      {/* Innings-End Penalty Runs Prompt */}
      {isOverEndPenaltyPrompt && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-5 space-y-4">
            <div>
              <h3 className="text-base font-black text-slate-900">Innings Ended — Any Penalty Runs?</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Add or deduct penalty/bonus runs for this innings.
              </p>
            </div>
            <div className="grid grid-cols-6 gap-2 font-bold text-xs">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <button
                  key={`over-plus-${n}`}
                  type="button"
                  onClick={() => {
                    recordPenaltyRuns(n);
                    setIsOverEndPenaltyPrompt(false);
                  }}
                  className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                >
                  +{n}
                </button>
              ))}
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <button
                  key={`over-minus-${n}`}
                  type="button"
                  onClick={() => {
                    recordPenaltyRuns(-n);
                    setIsOverEndPenaltyPrompt(false);
                  }}
                  className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
                >
                  -{n}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setIsOverEndPenaltyPrompt(false);
              }}
              className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs uppercase tracking-wider cursor-pointer"
            >
              No Penalty / Done
            </button>
          </div>
        </div>
      )}

      {/* Batsman Selection / Substitution Modal */}
      <ChangeBatsmanModal
        isOpen={isChangeBatsmanOpen}
        onClose={() => setIsChangeBatsmanOpen(false)}
        battingTeamPlayers={battingTeam.players}
        currentStriker={striker}
        currentNonStriker={nonStriker}
        inningsBatsmen={currentInnings.batsmen}
        initialTarget={changeBatsmanTarget}
        onSelectBatsman={handleSelectBatsman}
      />

      {/* Match Config Modal */}
      <NewMatchModal
        isOpen={isNewMatchModalOpen}
        onClose={() => setIsNewMatchModalOpen(false)}
        currentMatch={match}
        isScorecardAdmin={isScorecardAdmin}
        onStartNewMatch={(newM) => {
          if (match.status === 'completed') return;
          setIsNewMatchModalOpen(false);
          setMatch(newM);
          setMatchesList((prev) => {
            const updated = prev.map((m) => (m.id === newM.id ? newM : m));
            saveMatchesList(updated);
            return updated;
          });
          syncMatchToDb(newM);
          saveMatchToStorage(newM);
        }}
        onResetMatch={() => {
          if (match.status === 'completed') return;
          setIsNewMatchModalOpen(false);
          const fresh = resetExistingMatch(match);
          setMatch(fresh);
          saveMatchToStorage(fresh);
          setMatchesList((prev) => {
            const updated = prev.map((m) => (m.id === fresh.id ? fresh : m));
            saveMatchesList(updated);
            return updated;
          });
          syncMatchToDb(fresh);
        }}
        onDeleteMatch={
          isScorecardAdmin || match.status === 'completed'
            ? undefined
            : () => {
                setIsNewMatchModalOpen(false);
                handleDeleteMatch(match.id);
                setViewMode('hub');
              }
        }
      />

      {/* Toss & Openers Modal for Scheduled Upcoming Matches */}
      <StartMatchTossModal
        match={pendingTossMatch}
        onCancel={() => setPendingTossMatch(null)}
        onConfirmStart={(updatedMatch) => {
          setPendingTossMatch(null);
          setMatch(updatedMatch);
          saveMatchToStorage(updatedMatch);
          setMatchesList((prev) => {
            const updated = prev.map((m) => (m.id === updatedMatch.id ? updatedMatch : m));
            saveMatchesList(updated);
            return updated;
          });
          syncMatchToDb(updatedMatch);
          setActiveTab('scorer');
          setViewMode('scoring');
        }}
      />

      {/* Edit Match Schedule Modal */}
      <EditMatchScheduleModal
        match={editingMatchSchedule}
        onClose={() => setEditingMatchSchedule(null)}
        onSave={(updatedMatch) => {
          setEditingMatchSchedule(null);
          setMatchesList((prev) => {
            const updated = prev.map((m) => (m.id === updatedMatch.id ? updatedMatch : m));
            saveMatchesList(updated);
            return updated;
          });
          if (match.id === updatedMatch.id) {
            setMatch(updatedMatch);
            saveMatchToStorage(updatedMatch);
          }
          syncMatchToDb(updatedMatch);
        }}
      />
    </div>
  );
};
