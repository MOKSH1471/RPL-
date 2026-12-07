import React, { useEffect, useState } from 'react';
import { BookOpen, Eye, EyeOff, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import {
  fetchAuctionSpotlightState,
  saveRulesContent,
  saveRulesPublished,
} from '@/lib/cricketApi';

interface RuleSection {
  id: string;
  title: string;
  bullets: string[];
  example?: string;
}

interface RulesContent {
  summaryStats: { value: string; label: string }[];
  sections: RuleSection[];
  note?: string;
}

const DEFAULT_RULES: RulesContent = {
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
  note: 'Play fair. Respect the umpire. Enjoy the game.',
};

export const AdminRulesTab: React.FC = () => {
  const [rulesPublished, setRulesPublished] = useState(true);
  const [rules, setRules] = useState<RulesContent>(DEFAULT_RULES);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    fetchAuctionSpotlightState()
      .then((st) => {
        setRulesPublished(st.rulesPublished);
        if (st.rulesContent && Array.isArray(st.rulesContent.sections)) {
          setRules(st.rulesContent as RulesContent);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleTogglePublished = async () => {
    const next = !rulesPublished;
    setRulesPublished(next);
    const saved = await saveRulesPublished(next);
    setRulesPublished(saved);
  };

  const handleSave = async () => {
    setSaving(true);
    setStatusMsg(null);
    try {
      await saveRulesContent(rules);
      setStatusMsg('Rules saved to database!');
      setTimeout(() => setStatusMsg(null), 2500);
    } catch (err: any) {
      alert(err?.message || 'Failed to save rules');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!window.confirm('Reset all rules back to the Season 9 PDF default?')) return;
    setSaving(true);
    try {
      await saveRulesContent(null);
      setRules(DEFAULT_RULES);
      setStatusMsg('Reset to Season 9 PDF defaults.');
      setTimeout(() => setStatusMsg(null), 2500);
    } catch (err: any) {
      alert(err?.message || 'Failed to reset rules');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-10 bg-white rounded-3xl border border-slate-200 text-center text-xs font-bold text-slate-500">
        Loading rules...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 font-display">
              Tournament Rules Editor
            </h2>
            <p className="text-xs text-slate-500">
              Edit the live `/rules` page content. Use <code className="px-1 bg-slate-100 rounded">**text**</code> for bold text.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {statusMsg && (
            <span className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
              {statusMsg}
            </span>
          )}
          <button
            type="button"
            onClick={handleTogglePublished}
            className={`px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 cursor-pointer transition-colors ${rulesPublished
                ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
              }`}
          >
            {rulesPublished ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>/rules: {rulesPublished ? 'LIVE' : 'HIDDEN'}</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            disabled={saving}
            className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Default</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save Rules'}</span>
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {rules.sections.map((sec, sIdx) => (
          <div key={sec.id || sIdx} className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-3">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={sec.title}
                onChange={(e) => {
                  const next = [...rules.sections];
                  next[sIdx] = { ...sec, title: e.target.value };
                  setRules({ ...rules, sections: next });
                }}
                className="flex-1 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-black uppercase tracking-wider focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  if (!window.confirm(`Delete section "${sec.title}"?`)) return;
                  setRules({
                    ...rules,
                    sections: rules.sections.filter((_, i) => i !== sIdx),
                  });
                }}
                className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                title="Delete section"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              {sec.bullets.map((b, bIdx) => (
                <div key={bIdx} className="flex items-start gap-2">
                  <textarea
                    rows={2}
                    value={b}
                    onChange={(e) => {
                      const next = [...rules.sections];
                      const nextBullets = [...sec.bullets];
                      nextBullets[bIdx] = e.target.value;
                      next[sIdx] = { ...sec, bullets: nextBullets };
                      setRules({ ...rules, sections: next });
                    }}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-slate-800 focus:outline-none focus:border-amber-500"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = [...rules.sections];
                      next[sIdx] = { ...sec, bullets: sec.bullets.filter((_, i) => i !== bIdx) };
                      setRules({ ...rules, sections: next });
                    }}
                    className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    title="Remove rule"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => {
                  const next = [...rules.sections];
                  next[sIdx] = { ...sec, bullets: [...sec.bullets, ''] };
                  setRules({ ...rules, sections: next });
                }}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Bullet</span>
              </button>
            </div>

            {sec.example !== undefined && (
              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-amber-700 mb-1">
                  Example Box (Optional)
                </label>
                <textarea
                  rows={2}
                  value={sec.example}
                  onChange={(e) => {
                    const next = [...rules.sections];
                    next[sIdx] = { ...sec, example: e.target.value };
                    setRules({ ...rules, sections: next });
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-amber-200 bg-amber-50/70 text-xs font-medium text-amber-950 focus:outline-none focus:border-amber-500"
                />
              </div>
            )}
          </div>
        ))}

        <button
          type="button"
          onClick={() => {
            const nextNum = rules.sections.length + 1;
            setRules({
              ...rules,
              sections: [
                ...rules.sections,
                {
                  id: `section-${Date.now()}`,
                  title: `${nextNum}. NEW SECTION`,
                  bullets: [''],
                },
              ],
            });
          }}
          className="w-full py-3 rounded-3xl border-2 border-dashed border-slate-300 hover:border-amber-400 bg-white hover:bg-amber-50/40 text-slate-700 hover:text-amber-900 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Section</span>
        </button>
      </div>
    </div>
  );
};
