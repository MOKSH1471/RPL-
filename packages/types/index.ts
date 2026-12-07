export type LeagueType = 'cricket' | 'football' | 'womens' | 'table-tennis' | 'carrom' | 'kaccha-pakka' | 'spectator';

export type SportType =
  | 'cricket'
  | 'football'
  | 'badminton'
  | 'table-tennis'
  | 'carrom'
  | 'pickleball'
  | 'volleyball'
  | 'womens-sports'
  | 'kaccha-pakka'
  | 'spectator';

export interface SportOptionInfo {
  id: SportType;
  name: string;
  categoryTag: string;
  iconEmoji: string;
  accent: 'amber' | 'emerald' | 'cyan' | 'indigo' | 'orange' | 'purple' | 'pink';
}

export type CricketRole = 'Batsman' | 'Bowler' | 'Wicketkeeper' | 'Batter' | 'All-rounder';
export type BattingStyle = 'Right-hand bat' | 'Left-hand bat';
export type BowlingStyle =
  | 'Right-arm Fast / Medium'
  | 'Left-arm Fast / Medium'
  | 'Right-arm Off-Spin'
  | 'Right-arm Leg-Spin'
  | 'Left-arm Orthodox'
  | 'Wicketkeeper / Non-bowler';

export type FootballPosition =
  | 'Forward / Striker'
  | 'Winger (LW / RW)'
  | 'Attacking Midfielder (CAM)'
  | 'Central / Defensive Midfielder (CM / CDM)'
  | 'Fullback (LB / RB)'
  | 'Centre Back (CB)'
  | 'Goalkeeper (GK)';

export type PreferredFoot = 'Right foot' | 'Left foot' | 'Both / Ambidextrous';
export type ExperienceLevel = 'Beginner / Casual' | 'Intermediate (Club / College)' | 'Advanced / RPL Veteran';

export interface RegistrationFormData {
  // Gmail Config
  recipientGmail?: string;
  ccEmail?: string;

  // Registration Mode
  registrationType?: 'player' | 'spectator';
  spectatorOption?: 'with-stay' | 'without-stay' | string;
  spectatorTshirt?: 'Yes' | 'No' | string;
  spectatorDates?: string[];

  // Basic / Common Info
  fullName: string;
  countryCode?: string;
  mobileNumber: string;
  email: string;
  centre: string;
  cardNo?: string;
  tshirtSize: 'XS' | 'S' | 'M' | 'L' | 'XL' | '2XL' | '3XL' | '4XL' | '5XL' | 'XXL' | 'XXXL' | string;
  extraTshirt?: 'Yes' | 'No' | string;
  dateOfBirth: string;
  gender: 'Male' | 'Female' | 'Other' | string;
  foodPreference: 'Regular' | 'Non-Spicy' | string;
  accommodationRequired: 'Yes' | 'No' | string;
  stayingRoomNumber?: string;
  checkInDate?: string;
  checkOutDate?: string;
  existingRplFamily: 'Yes' | 'No' | string;
  photoName?: string;
  photoDataUrl?: string;
  nostalgiaSport?: string | string[];
  nostalgiaSports?: string[];

  // Selected Sports
  selectedSports: SportType[];
  primarySport?: SportType | string;
  league?: LeagueType;

  // Dynamic Cricket Specifics
  cricketRole?: CricketRole;
  battingStyle?: BattingStyle | string;
  bowlingStyle?: BowlingStyle | string;
  cricketExperience?: ExperienceLevel | string;

  // Dynamic Football Specifics
  footballPosition?: FootballPosition | string;
  preferredFoot?: PreferredFoot | string;
  footballExperience?: ExperienceLevel | string;

  // Dynamic Badminton Specifics
  badmintonCategory?: 'Singles' | 'Doubles' | 'Mixed Doubles' | string;
  badmintonHand?: 'Right-handed' | 'Left-handed' | string;
  badmintonExperience?: ExperienceLevel | string;

  // Dynamic Table Tennis Specifics
  ttCategory?: 'Singles' | 'Doubles' | string;
  ttGrip?: 'Shakehand Grip' | 'Penhold Grip' | string;
  ttExperience?: ExperienceLevel | string;

  // Dynamic Carrom Specifics
  carromCategory?: 'Singles' | 'Doubles' | string;
  carromGrip?: 'Right Hand' | 'Left Hand' | 'Both / Ambidextrous' | string;
  carromExperience?: ExperienceLevel | string;

  // Dynamic Pickleball Specifics
  pickleballCategory?: 'Men Singles' | 'Women Singles' | 'Men Doubles' | 'Women Doubles' | 'Mixed Doubles' | string;
  pickleballSkill?: '2.5 - 3.0 (Beginner)' | '3.5 (Intermediate)' | '4.0+ (Advanced)' | string;
  pickleballPartner?: string;
  pickleballExperience?: ExperienceLevel | string;

  // Dynamic Volleyball / Throwball Specifics
  volleyballRole?: 'Spiker / Attacker' | 'Setter' | 'Libero / Defender' | 'Throwball Player' | string;
  volleyballExperience?: ExperienceLevel | string;

  // Dynamic Women's League Specifics
  womensCategory?: "Women's Cricket" | "Women's Football" | 'Throwball' | string;
  womensPlayingRole?: string;
  womensExperience?: ExperienceLevel | string;

  // Optional Squad / Apparel Customization
  customJerseyName?: string;
  preferredJerseyNumber?: string;
  preferredTeamName?: string;
  additionalNotes?: string;
  comments?: string;

  // Ashram Member Reference
  referrerCountryCode?: string;
  referrerMobile?: string;
  referrerName?: string;
  referrerCardNo?: string;

  // Pricing
  totalAmount?: number;
  calculatedFee?: number;

  // Payment proof & status
  payment_receipt?: string;
  paymentReceiptUrl?: string;
  payment_utr?: string;
  paymentUtr?: string;
  payment_status?: string;
  paymentStatus?: string;
}

export interface StatItem {
  id: string;
  label: string;
  value: number;
  prefix?: string;
  suffix?: string;
  accent: 'amber' | 'emerald' | 'magenta' | 'cyan';
}

export interface GalleryItem {
  id: string;
  title: string;
  season?: string;
  category: 'cricket' | 'football' | 'womens' | 'ceremony' | string;
  image: string;
  thumbnail?: string;
  caption?: string;
  teamName?: string;
  captain?: string;
  viceCaptain?: string;
}

export interface SubmissionResponse {
  registrationId: string;
  timestamp: string;
  data: RegistrationFormData;
}

export interface DynamicField {
  id: string;
  sport_id: string | null;
  field_key: string;
  label: string;
  field_type: 'text' | 'number' | 'select' | 'multiselect' | 'date' | 'file';
  options?: string[] | null;
  validation_rules?: {
    required?: boolean;
    min?: number;
    max?: number;
    regex?: string;
  } | null;
  sort_order: number;
}

export interface DynamicSport {
  id: string;
  name: string;
  is_active?: boolean;
}

// ==========================================
// Cricket Live Scoring & Match Types
// ==========================================
export type CricketFormat = 'T10' | 'T20' | 'BOX' | 'CUSTOM';
export type MatchStatus = 'upcoming' | 'live' | 'innings_break' | 'completed' | 'abandoned';
export type TossDecision = 'bat' | 'bowl';
export type ExtraType = 'none' | 'wide' | 'noball' | 'bye' | 'legbye';
export type WicketType = 'none' | 'bowled' | 'caught' | 'run_out' | 'lbw' | 'stumped' | 'hit_wicket';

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
}

export interface CricketTeam {
  id: string;
  name: string;
  shortName: string;
  colorCode: string;
  logoUrl?: string;
  owner1Name?: string;
  owner2Name?: string;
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
  wickets: number;
  economy: number;
  wides: number;
  noballs: number;
}

export interface BallEvent {
  id: string;
  inningsNumber: 1 | 2;
  overNumber: number;
  ballInOver: number;
  legalBallNumber: number;
  isLegalDelivery: boolean;
  bowlerId: string;
  bowlerName: string;
  strikerId: string;
  strikerName: string;
  nonStrikerId: string;
  nonStrikerName: string;
  runsOffBat: number;
  isExtra: boolean;
  extraType: ExtraType;
  extraRuns: number;
  totalBallRuns: number;
  isWicket: boolean;
  wicketType: WicketType;
  dismissedPlayerId?: string;
  dismissedPlayerName?: string;
  fielderName?: string;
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
}

export interface CricketMatch {
  id: string;
  tournamentName: string;
  matchNumber: number;
  stage: string;
  venue: string;
  oversPerSide: number;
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
}

