export interface RuleSection {
  id: string;
  title: string;
  bullets: string[];
  example?: string;
}

export interface RulesContent {
  summaryStats: { value: string; label: string }[];
  sections: RuleSection[];
  askOrganisers?: string;
  note?: string;
}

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
        '**League matches:** 6 overs. One over is a **female over**. One over is the **Super Over**.',
        '**Quarter finals, semi finals, final:** 8 overs, with one female over.',
        'Each bowler bowls **1 over**. In the 8-over matches, two overs go to one bowler each time (2, 2, 1, 1, 1, 1).',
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
  askOrganisers:
    '**ASK THE ORGANISERS:** The original rules do not clearly explain what counts as "fast bowling" or where exactly "behind the 3rd last pole" starts. Get these two cleared before match day.',
  note: 'Play fair. Respect the umpire. Enjoy the game.',
};
