// RPL Cricket Types & Interfaces

export type CricketFormat = 'T10' | 'T20' | 'BOX' | 'CUSTOM';
export type MatchStatus = 'upcoming' | 'live' | 'innings_break' | 'completed' | 'abandoned';
export type TossDecision = 'bat' | 'bowl';
export type ExtraType = 'none' | 'wide' | 'noball' | 'bye' | 'legbye';
export type WicketType = 'none' | 'bowled' | 'caught' | 'run_out' | 'lbw' | 'stumped' | 'hit_wicket' | 'retired_hurt';

export interface CricketPlayer {
  id: string;
  name: string;
  role: 'Batter' | 'Bowler' | 'All-rounder' | 'Wicketkeeper' | string;
  battingStyle?: string;
  bowlingStyle?: string;
  avatarUrl?: string;
  registrationId?: string;
  jerseyNumber?: number;
  isCaptain?: boolean;
  isViceCaptain?: boolean;
  mobile?: string;
  centre?: string;
  sportId?: string;
  paymentStatus?: string;
  gender?: string;
  tags?: string[];
  soldPrice?: number | null;
}

export type CricketLeague = 'main' | 'womens' | 'kaccha-pakka';

export type RuleEnforcementMode = 'warn' | 'strict';

export type CustomRuleCriterion = 'experience' | 'tag' | 'gender' | 'role' | 'league_origin';

export interface CustomCompositionRule {
  id: string;
  label?: string;
  criterion: CustomRuleCriterion;
  value: string;
  min: number;
  max: number | null;
  enforcement?: RuleEnforcementMode;
}

export interface TeamCompositionRule {
  isConfigured?: boolean;
  targetTeams: number | null;
  maxPlayers: number | null;
  enforcement: RuleEnforcementMode;
  customRules?: CustomCompositionRule[];
}

export type TeamRulesMap = Record<string, TeamCompositionRule>;

export interface CricketTeam {
  id: string;
  name: string;
  shortName: string;
  colorCode: string;
  logoUrl?: string;
  groupName?: string;
  owner1Name?: string;
  owner2Name?: string;
  sportId?: string;
  league?: CricketLeague | string | null;
  totalPurse?: number | null;
  players: CricketPlayer[];
}

export interface LiveBatsman {
  playerId: string;
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  isStriker: boolean;
  isOut: boolean;
  isRetiredAt36?: boolean;
  hasRetiredAt36Once?: boolean;
  dismissalText?: string;
  bowlerId?: string;
  fielderId?: string;
}

export interface LiveBowler {
  playerId: string;
  name: string;
  legalBalls: number;
  maidens: number;
  runsConceded: number;
  bonusConceded?: number;
  wickets: number;
  economy: number;
  wides: number;
  noballs: number;
}

export interface BallEvent {
  id: string;
  inningsNumber: 1 | 2;
  overNumber: number; // 0-indexed: Over 0, 1, 2...
  ballInOver: number; // 1, 2, 3...
  legalBallNumber: number;
  isLegalDelivery: boolean;
  bowlerId: string;
  bowlerName: string;
  strikerId: string;
  strikerName: string;
  nonStrikerId: string;
  nonStrikerName: string;
  runsOffBat: number;
  bonusRuns?: number;
  isExtra: boolean;
  extraType: ExtraType;
  extraRuns: number;
  totalBallRuns: number;
  isWicket: boolean;
  wicketType: WicketType;
  dismissedPlayerId?: string;
  dismissedPlayerName?: string;
  fielderName?: string;
  specialOverAdjustment?: number;
  commentary: string;
  timestamp: number;
}

export interface FallOfWicket {
  wicketNumber: number;
  score: number;
  overDisplay: string;
  playerOutName: string;
}

export interface InningsState {
  inningsNumber: 1 | 2;
  battingTeamId: string;
  bowlingTeamId: string;
  totalRuns: number;
  totalWickets: number;
  legalBallsBowled: number;
  extras: {
    wides: number;
    noballs: number;
    byes: number;
    legbyes: number;
    bonus?: number;
    total: number;
  };
  activeStrikerId: string;
  activeNonStrikerId: string;
  activeBowlerId: string;
  batsmen: LiveBatsman[];
  bowlers: LiveBowler[];
  balls: BallEvent[];
  currentOverBalls: BallEvent[];
  fallOfWickets: FallOfWicket[];
  isCompleted: boolean;
  specialOvers?: Record<number, 'normal' | 'female' | 'super'>;
}

export interface CricketMatch {
  id: string;
  tournamentName: string;
  matchNumber: number;
  stage: string;
  venue: string;
  scheduledAt?: string;
  oversPerSide: number;
  sportConfig?: {
    halfDurationMins?: number;
    allowPenalties?: boolean;
    bestOfSets?: 3 | 5;
    matchType?: 'Singles' | 'Doubles' | 'Team Tie';
    pointsPerSet?: number;
    carromType?: 'Singles' | 'Doubles';
    targetPoints?: number;
    maxBoards?: number;
  };
  teamA: CricketTeam;
  teamB: CricketTeam;
  tossWinnerId: string;
  tossDecision: TossDecision;
  status: MatchStatus;
  currentInningsNumber: 1 | 2;
  innings1: InningsState;
  innings2?: InningsState;
  target?: number;
  winnerTeamId?: string;
  resultSummary?: string;
  playerOfTheMatchId?: string;
  streamOverlayToken: string;
  actionLog?: MatchActionLogEntry[];
}

export interface MatchActionLogEntry {
  ts: string;
  by: string;
  action:
    | 'BALL_SCORED'
    | 'BALL_UNDONE'
    | 'WICKET'
    | 'OVER_TYPE_CHANGED'
    | 'BATTER_CHANGED'
    | 'BATTER_RETIRED'
    | 'BOWLER_CHANGED'
    | 'PENALTY_RUNS'
    | 'INNINGS_ENDED'
    | 'MATCH_COMPLETED';
  inn: 1 | 2;
  over: string;
  score: string;
  detail: string;
}
