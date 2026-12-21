export interface RuleSection {
  id: string;
  title: string;
  bullets: string[];
  example?: string;
}

export type RulesLeagueId = 'main' | 'womens' | 'kaccha-pakka';

export interface RulesContent {
  summaryStats: { value: string; label: string }[];
  sections: RuleSection[];
  askOrganisers?: string;
  note?: string;
  leagues?: Partial<Record<RulesLeagueId, Omit<RulesContent, 'leagues'>>>;
}

export const RULES_LEAGUE_TABS: { id: RulesLeagueId; label: string }[] = [
  { id: 'main', label: 'Main Cricket' },
  { id: 'womens', label: "Women's League" },
  { id: 'kaccha-pakka', label: 'Kaccha-Pakka League' },
];

export const DEFAULT_SEASON9_RULES: RulesContent = {
  summaryStats: [
    { value: '9', label: 'players per team' },
    { value: '6', label: 'overs in league match' },
    { value: '36', label: 'runs, then retire' },
    { value: '15', label: 'minutes per team' },
    { value: '5', label: 'run penalty' },
  ],
  sections: [
    {
      id: 'your-team',
      title: '1. YOUR TEAM',
      bullets: [
        '**9 players** in every team: 8 men + 1 woman.',
        '1 captain + 7 players from the auction + 1 woman from the Fortune Wheel.',
      ],
    },
    {
      id: 'match-length',
      title: '2. HOW LONG IS THE MATCH?',
      bullets: [
        '**League matches, Quarter Finals & Semi Finals:** 6 overs (1, 1, 1, 1, 1, 1). One over is a **female over**. One over is the **Super Over**.',
        '**Finals:** 8 overs (2, 2, 1, 1, 1, 1), including one female over.',
        'Each bowler bowls maximum **1 over** in 6-over matches. In the 8-over final, two bowlers can bowl 2 overs each.',
      ],
    },
    {
      id: 'batting-rules',
      title: '3. BATTING RULES',
      bullets: [
        'The woman **must bat in the top 4**. She can never be retired out.',
        '**League stage only:** a man must retire when he reaches **36 runs**. He can bat again only if the whole team is out.',
        'The **last man cannot bat alone**.',
        '**No LBW.**',
        'Run out: a direct hit counts. It also counts if the bowler, fielder or keeper breaks the stumps with the ball in the same hand.',
        'Batting team waits **inside the dugout**.',
      ],
    },
    {
      id: 'female-over',
      title: '4. FEMALE OVER',
      bullets: [
        'Man batting: his runs are **cut in half**. Each wicket takes away **5 runs**.',
        'Woman bowling to a woman batting: normal cricket rules.',
        'Woman batting: **1 touch = 1 run**, 1 run = 2, a four = 8, a six = 12.',
        'If the woman gets out in this over, **no 5 runs are cut**.',
        'Women can face spin bowling.',
      ],
      example:
        '**Example:** Team has 20 runs before this over. In the female over, men score 20 and 1 man is out. **20 in the over ÷ 2 = 10 - 5 (wicket) = 5 added → 20 + 5 = 25**.',
    },
    {
      id: 'super-over',
      title: '5. SUPER OVER',
      bullets: [
        'The **batting team picks** which over is the Super Over. The female over cannot be the Super Over.',
        'Runs are **doubled**. Each wicket takes away **5 runs**.',
        'The bowling team can change the bowler after the batters choose the Super Over.',
        'Tell the umpire and scorer about the Super Over and female over **before the over starts**. The leg umpire raises a flag.',
      ],
      example:
        '**Example:** Team has 20 runs before this over. In the Super Over, men score 20 and 1 man is out. **20 in the over × 2 = 40 - 5 (wicket) = 35 added → 20 + 35 = 55**.',
    },
    {
      id: 'bowling-do-dont',
      title: "6. BOWLING: DO AND DON'T",
      bullets: [
        '**Say "SIDE"** to the umpire at the start of every over. If you forget, it is a no ball.',
        '**No fast bowling.** The first 2 fast balls are dead balls. After that, no ball.',
        '**No running while bowling.** You may walk 1 or 2 steps.',
        '**No side-arm, evasive action or hiding the ball.** The first 2 are dead balls. After that, no ball.',
        'Front foot completely outside the line is a no ball.',
        '**Full toss above the waist**, or a ball that bounces once above the waist, is a no ball. Runs from it are extras.',
        'Changing the wicketkeeper? Tell the leg umpire, or it is a no ball.',
      ],
    },
    {
      id: 'extras-scoring',
      title: '7. EXTRAS AND SCORING',
      bullets: [
        '**No ball:** 1 run to the other team, plus a free hit.',
        '**Wide:** as per normal cricket.',
        'Byes, leg byes and overthrows count, but batters must **run** to score them.',
        '2 or more bounces = dead ball. If it also goes wide, it is a wide.',
        'Ball touching the net (top or sides) = 1 bounce.',
        'Ball goes outside the turf = **1 run**. Batters can cross.',
        'Batters can run while the ball is still in the ground.',
      ],
    },
    {
      id: 'fielding',
      title: '8. FIELDING',
      bullets: [
        '**Max 3 fielders** on the boundary behind the 3rd last pole (the last pole counts).',
        '**Max 5 fielders** behind the bowler.',
        'No limit on fielders inside the bowling line.',
      ],
    },
    {
      id: 'time-rules',
      title: '9. TIME RULES',
      bullets: [
        'Full match must finish in **30 minutes**. Each team gets **15 minutes** for its overs.',
        '**Penalty: 5 runs** for every over bowled after 15 minutes. This applies to the team bowling first too.',
        'Time lost arguing with the umpire counts in your 15 minutes.',
        'Be at the toss counter **30 minutes before** your match. If your team or captain is missing, the other team gets the win.',
      ],
    },
    {
      id: 'ties-umpire',
      title: '10. TIES AND THE UMPIRE',
      bullets: [
        'Teams tied on points: **NRR (net run rate)** decides, as calculated by the system.',
        "**The umpire's decision is final.**",
        'Only the **captain** can ask the umpire a question.',
        'Arguing means a run penalty. In the worst case, the player or team is disqualified.',
      ],
    },
  ],
  note: 'Play fair. Respect the umpire. Enjoy the game.',
};

export const DEFAULT_WOMENS_RULES: RulesContent = {
  summaryStats: [
    { value: '6', label: 'overs per match' },
    { value: '8', label: 'overs in finals' },
    { value: '10', label: 'players on field' },
    { value: '4', label: 'male bats No. 4+' },
    { value: '30', label: 'minutes per match' },
  ],
  sections: [
    {
      id: 'match-format',
      title: '1. MATCH FORMAT',
      bullets: [
        '**League matches:** 6 overs. Maximum 1 over per bowler. Over format: **(1, 1, 1, 1, 1, 1)**.',
        '**Finals:** 8 overs. Over format: **(2, 2, 1, 1, 1, 1)**.',
        'The same female cannot open the batting and bowl the first over.',
        'On field there can be **10 players**; all 10 can bat. There is **no Last Man Standing**.',
      ],
    },
    {
      id: 'male-player-rules',
      title: '2. MALE PLAYER RULES',
      bullets: [
        '**1 over** must be bowled by a male.',
        'Male batter can bat at **No. 4 or below only**.',
        'Male player has to bat and bowl with the **non-dominant hand only**.',
        'Since batting with the non-dominant hand: **bat touch = 1 run**, bat touch + 1 running run = **2 runs**.',
        'A male player **cannot bowl the Super Over**.',
      ],
    },
    {
      id: 'batting-rules',
      title: '3. BATTING & DISMISSALS',
      bullets: [
        '**Women:** bat touch = **1 run**, bat touch + 1 running run = **2 runs**.',
        '**No LBW.**',
        'Run out can be a direct hit, or if the bowler, fielder or wicketkeeper hits the wickets with the ball in the same hand.',
        'Batting team players should wait **inside the batting dugout**.',
      ],
    },
    {
      id: 'super-over',
      title: '4. BATTING SUPER OVER',
      bullets: [
        'One **Batting Super Over** — runs scored are **doubled**, and **5 runs** are deducted per dismissal.',
        'Selected by the batting side. The bowling team can change the bowler for the Super Over.',
        '**A male player cannot bowl the Super Over.**',
      ],
      example:
        '**Example:** If the score is 20 runs after 2 overs and the 3rd over is taken as the Super Over, with 20 runs scored and one dismissal: **20 + (20 × 2 = 40 − 5 for dismissal) = 55 runs**.',
    },
    {
      id: 'bowling-do-dont',
      title: "5. BOWLING: DO AND DON'T",
      bullets: [
        '**Say "SIDE"** to the umpire at the start of every over, or it is a no ball.',
        '**No fast bowling.** First 2 fast balls (warnings) are dead balls; after that, no ball.',
        'Bowler cannot run and bowl. Walking 1–2 steps is allowed. No evasive, side-arm action or hiding the ball (first 2 warnings are dead balls, then no ball).',
        'Front leg completely outside the front line or side line is a no ball.',
        '**Above-waist-height full toss**, or one tap above waist height, is a no ball. Runs scored off it are extra runs.',
        'Change of wicketkeeper must be conveyed to the leg umpire, or it is a no ball.',
      ],
    },
    {
      id: 'extras-scoring',
      title: '6. EXTRAS & SCORING',
      bullets: [
        '**No ball:** 1 run to the opposing team + **free hit** applicable.',
        'Wide and no ball as per cricket rules.',
        '2 or more taps is a dead ball, but if it goes wide it is a **wide**. Stumping on such wide balls is out.',
        'Ball touching the nets above or on the side is **1 tap**.',
        'Ball going outside the playing turf on either side = **1 run**. Crossing is allowed.',
        'Overthrows, byes and leg byes are allowed (running is required to score extra runs).',
        'Players can score runs by running while the ball is in the ground.',
      ],
    },
    {
      id: 'time-rules',
      title: '7. TIME RULES & UMPIRE',
      bullets: [
        'Match must finish within **30 minutes** (15 minutes per side for 5 overs). Penalty of **5 runs per over** bowled after 15 minutes (applies to the team bowling first too).',
        'Time wasted arguing with the umpire counts in your 15 minutes.',
        'Be at the toss counter **30 minutes before** match schedule, or the other team gets winning points.',
        'International Cricket Rules apply wherever not mentioned.',
        "**UMPIRE'S decision is final.** Only the captain can consult the umpire. Arguing leads to run penalty or disqualification.",
      ],
    },
  ],
  note: "Note: UMPIRE'S decision is final. Arguing leads to penalty of runs or disqualification.",
};

export const DEFAULT_KACCHA_PAKKA_RULES: RulesContent = {
  summaryStats: [
    { value: '8', label: 'overs per match' },
    { value: '2', label: 'max overs / bowler' },
    { value: '10', label: 'players on field' },
    { value: '20', label: 'minutes per side' },
    { value: '40', label: 'minutes per match' },
  ],
  sections: [
    {
      id: 'match-format',
      title: '1. MATCH FORMAT',
      bullets: [
        'Match will be played for **8 overs**. Maximum **2 overs per bowler**. Over format: **(2, 2, 1, 1, 1, 1)**.',
        'Overs must be **alternated between Junior Superstars and Senior Superstars**.',
        'Batting must be **opened by a Junior Superstar and a Senior Superstar**.',
        'On field there can be **10 players**; all 10 can bat. There is **no Last Man Standing**.',
      ],
    },
    {
      id: 'batting-dismissals',
      title: '2. BATTING & DISMISSALS',
      bullets: [
        '**No LBW.**',
        'Run out can be a direct hit, or if the bowler, fielder or wicketkeeper hits the wickets with the ball in the same hand.',
        'Batting team players should wait **inside the batting dugout**.',
      ],
    },
    {
      id: 'super-over',
      title: '3. BATTING SUPER OVER',
      bullets: [
        'One **Batting Super Over** — runs scored are **doubled**, and **5 runs** are deducted per dismissal.',
        'Selected by the batting side. The bowling team can change the bowler for the Super Over.',
      ],
      example:
        '**Example:** If the score is 20 runs after 2 overs and the 3rd over is taken as the Super Over, with 20 runs scored and one dismissal: **20 + (20 × 2 = 40 − 5 for dismissal) = 55 runs**.',
    },
    {
      id: 'bowling-do-dont',
      title: "4. BOWLING: DO AND DON'T",
      bullets: [
        '**Say "SIDE"** to the umpire at the start of every over, or it is a no ball.',
        '**No fast bowling.** First 2 fast balls (warnings) are dead balls; after that, no ball.',
        'Bowler cannot run and bowl. Walking 1–2 steps is allowed. No evasive, side-arm action or hiding the ball (first 2 warnings are dead balls, then no ball).',
        'Front leg completely outside the front line or side line is a no ball.',
        '**Above-waist-height full toss**, or one tap above waist height, is a no ball. Runs scored off it are extra runs.',
        'Change of wicketkeeper must be conveyed to the leg umpire, or it is a no ball.',
      ],
    },
    {
      id: 'extras-scoring',
      title: '5. EXTRAS & SCORING',
      bullets: [
        '**No ball:** 1 run to the opposing team + **free hit** applicable.',
        'Wide and no ball as per cricket rules.',
        '2 or more taps is a dead ball, but if it goes wide it is a **wide**. Stumping on such wide balls is out.',
        'Ball touching the nets above or on the side is **1 tap**.',
        'Ball going outside the playing turf on either side = **1 run**. Crossing is allowed.',
        'Overthrows, byes and leg byes are allowed (running is required to score extra runs).',
        'Players can score runs by running while the ball is in the ground.',
      ],
    },
    {
      id: 'time-rules',
      title: '6. TIME RULES & UMPIRE',
      bullets: [
        'Match must finish within **40 minutes** (**20 minutes per side** for 8 overs). Penalty of **5 runs per over** bowled after 20 minutes (applies to the team bowling first too).',
        'Time wasted arguing with the umpire counts in your 20 minutes.',
        'Be at the toss counter **30 minutes before** match schedule, or the other team gets winning points.',
        'International Cricket Rules apply wherever not mentioned.',
        "**UMPIRE'S decision is final.** Only the captain can consult the umpire. Arguing leads to run penalty or disqualification.",
      ],
    },
  ],
  note: "Note: UMPIRE'S decision is final. Arguing leads to penalty of runs or disqualification.",
};

export const DEFAULT_RULES_BY_LEAGUE: Record<RulesLeagueId, RulesContent> = {
  main: DEFAULT_SEASON9_RULES,
  womens: DEFAULT_WOMENS_RULES,
  'kaccha-pakka': DEFAULT_KACCHA_PAKKA_RULES,
};
