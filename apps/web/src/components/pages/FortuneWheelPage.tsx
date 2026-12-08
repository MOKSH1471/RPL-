import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Lock, Maximize2, Minimize2, RotateCcw, Sparkles, Trophy, Volume2, VolumeX } from 'lucide-react';
import { FortuneWheel, WheelItem } from '@/components/wheel/FortuneWheel';
import { TeamSpotlightGrid } from '@/components/wheel/TeamSpotlightGrid';
import { TeamRouletteStrip } from '@/components/wheel/TeamRouletteStrip';
import { TeamMysteryCards } from '@/components/wheel/TeamMysteryCards';
import { TeamPodiumReveal } from '@/components/wheel/TeamPodiumReveal';
import { TeamVerticalReel } from '@/components/wheel/TeamVerticalReel';
import { API_BASE_URL } from '@/lib/api';

function getDriveDirectImageUrl(url: string): string {
  const m = url.match(/\/d\/([a-zA-Z0-9_-]+)/) || url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  return m ? `https://lh3.googleusercontent.com/d/${m[1]}` : url;
}

function formatCompactName(name?: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 3) return `${parts[0]} ${parts[parts.length - 1]}`;
  return name || '';
}

interface FortuneWheelPageProps {
  mode: 'team' | 'woman';
  onBackToHome: () => void;
}

interface Pairing {
  teamId: string;
  teamName: string;
  teamLogo?: string | null;
  womanId: string;
  womanName: string;
  womanAvatar?: string | null;
  pairedAt: string;
}

interface WheelState {
  pendingTeam: any | null;
  pendingWoman: any | null;
  pairings: Pairing[];
  spinTrigger?: number | null;
}

export const FortuneWheelPage: React.FC<FortuneWheelPageProps> = ({
  mode,
  onBackToHome,
}) => {
  const [unlocked, setUnlocked] = useState<boolean>(() => {
    try {
      return (
        sessionStorage.getItem('rpl_wheel_unlocked') === 'true' ||
        sessionStorage.getItem('rpl_admin_preview') === 'true'
      );
    } catch {
      return false;
    }
  });
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');

  const [teams, setTeams] = useState<any[]>([]);
  const [women, setWomen] = useState<any[]>([]);
  const [wheelState, setWheelState] = useState<WheelState>({
    pendingTeam: null,
    pendingWoman: null,
    pairings: [],
    spinTrigger: null,
  });
  const [lastWinner, setLastWinner] = useState<WheelItem | null>(null);
  const [teamUiMode] = useState<'grid' | 'roulette' | 'cards' | 'podium' | 'reel'>('podium');
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  useEffect(() => {
    if (!unlocked) return;
    if (mode === 'team') {
      fetch(`${API_BASE_URL}/cricket/teams`)
        .then((r) => r.json())
        .then((list: any[]) => {
          if (!Array.isArray(list)) return;
          const mainTeams = list.filter(
            (t: any) =>
              (t.sportId || 'cricket').toLowerCase() === 'cricket' &&
              (t.league || 'main').toLowerCase() === 'main'
          );
          setTeams(mainTeams);
        })
        .catch(() => {});
    } else {
      fetch(`${API_BASE_URL}/cricket/female-auction-pool`)
        .then((r) => r.json())
        .then((d) => {
          if (Array.isArray(d?.players)) setWomen(d.players);
        })
        .catch(() => {});
    }
  }, [mode, unlocked]);

  // Poll synced Fortune Wheel state every 1s
  useEffect(() => {
    if (!unlocked) return;
    let active = true;
    const sync = () => {
      fetch(`${API_BASE_URL}/cricket/fortune-wheel`, { cache: 'no-store' })
        .then((r) => r.json())
        .then((d) => {
          if (active && d?.state) setWheelState(d.state);
        })
        .catch(() => {});
    };
    sync();
    const timer = setInterval(sync, 350);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [unlocked]);

  const wheelItems: WheelItem[] = useMemo(() => {
    const pairedTeamMap = new Map(wheelState.pairings.map((p) => [p.teamId, p.womanName]));
    const pairedWomanMap = new Map(wheelState.pairings.map((p) => [p.womanId, p.teamName]));

    if (mode === 'team') {
      return teams.map((t) => {
        const pairedWoman = pairedTeamMap.get(t.id);
        return {
          id: t.id,
          label: t.name,
          color: t.colorCode,
          logoUrl: t.logoUrl ? getDriveDirectImageUrl(t.logoUrl) : undefined,
          disabled: Boolean(pairedWoman) || wheelState.pendingTeam?.id === t.id,
          pairedWith: pairedWoman,
        };
      });
    }
    return women.map((w) => {
      const pairedTeam = pairedWomanMap.get(w.id);
      return {
        id: w.id,
        label: formatCompactName(w.name),
        subLabel: w.centre,
        disabled: Boolean(pairedTeam) || wheelState.pendingWoman?.id === w.id,
        pairedWith: pairedTeam,
      };
    });
  }, [mode, teams, women, wheelState]);

  const handleSpinStart = () => {
    if (mode === 'team') {
      fetch(`${API_BASE_URL}/cricket/fortune-wheel/trigger-spin`, {
        method: 'POST',
      }).catch(() => {});
    }
  };

  const handleSpinEnd = async (winner: WheelItem) => {
    setLastWinner(winner);
    const payload =
      mode === 'team'
        ? { type: 'team', item: teams.find((t) => t.id === winner.id) || { id: winner.id, name: winner.label } }
        : { type: 'woman', item: women.find((w) => w.id === winner.id) || { id: winner.id, name: winner.label } };

    try {
      const res = await fetch(`${API_BASE_URL}/cricket/fortune-wheel/spin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data?.state) setWheelState(data.state);
    } catch {
      // ignore
    }
  };

  const handleReset = async () => {
    if (!window.confirm('Reset both Fortune Wheels and clear all pairings?')) return;
    setLastWinner(null);
    const res = await fetch(`${API_BASE_URL}/cricket/fortune-wheel/reset`, { method: 'POST' });
    const data = await res.json().catch(() => ({}));
    if (data?.state) setWheelState(data.state);
  };

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordInput.trim() === 'rpl2026' || passwordInput.trim() === 'RPL2026') {
      sessionStorage.setItem('rpl_wheel_unlocked', 'true');
      setUnlocked(true);
      setAuthError('');
    } else {
      setAuthError('Incorrect password');
    }
  };

  if (!unlocked) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <form
          onSubmit={handleUnlock}
          className="bg-white rounded-3xl border border-slate-200 shadow-xl p-6 sm:p-8 max-w-sm w-full space-y-4 text-center"
        >
          <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold text-slate-900 font-display">
            {mode === 'team' ? 'Team Fortune Wheel' : 'Women Fortune Wheel'}
          </h1>
          <p className="text-xs text-slate-500">Enter the event password to access the live wheel.</p>
          <input
            type="password"
            value={passwordInput}
            onChange={(e) => setPasswordInput(e.target.value)}
            placeholder="Enter password..."
            autoFocus
            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
          />
          {authError && <p className="text-xs font-bold text-rose-600">{authError}</p>}
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-sm cursor-pointer"
          >
            Unlock Wheel
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 selection:bg-amber-400 selection:text-slate-950 font-sans flex flex-col">
      <header className="bg-white/95 backdrop-blur-md border-b border-slate-200 sticky top-0 z-40 shadow-2xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToHome}
            className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-700 hover:text-amber-600 transition-colors cursor-pointer group"
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
            <span>Back to Home</span>
          </button>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                window.location.hash = '/squad';
              }}
              className="px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-[11px] sm:text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap"
            >
              Teams &amp; Squads →
            </button>
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              title={muted ? 'Unmute sounds' : 'Mute sounds'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen / Projector Mode'}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reset Wheel</span>
            </button>
            <div className="hidden sm:flex items-center gap-2 pl-1">
              <img
                src="/rpl-logo.png"
                alt="RPL Logo"
                className="h-6 w-auto object-contain drop-shadow-2xs"
              />
              <span className="text-xs font-black uppercase tracking-wider text-slate-900 font-display">
                {mode === 'team' ? 'Team Wheel' : 'Women Wheel'}
              </span>
            </div>
          </div>
        </div>
      </header>

      <section className="relative bg-white border-b border-slate-200 py-8 sm:py-10 px-4 overflow-hidden">
        <div className="absolute top-0 right-1/4 w-96 h-96 rounded-full bg-amber-400/10 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/4 w-96 h-96 rounded-full bg-orange-400/10 blur-3xl pointer-events-none" />
        <div className="max-w-4xl mx-auto text-center relative z-10">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-black uppercase tracking-widest mb-2.5 shadow-2xs">
            <Sparkles className="w-3.5 h-3.5 text-amber-600" />
            <span>{mode === 'team' ? 'MAIN CRICKET TEAMS (15)' : 'FEMALE AUCTION POOL (15)'}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight font-display text-slate-900">
            {mode === 'team' ? (
              <>Team Selection <span className="text-amber-600">Wheel</span></>
            ) : (
              <>Women Selection <span className="text-amber-600">Wheel</span></>
            )}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1.5">
            {mode === 'team'
              ? "Spinning here automatically spins the Women's Wheel in sync!"
              : 'Synced live with the Team Selection Wheel — paired players auto-assign to teams.'}
          </p>
        </div>
      </section>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 shadow-xs flex flex-col items-center space-y-5">
          <div className="text-center space-y-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-black uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              <span>{mode === 'team' ? 'Main Cricket Teams (15)' : 'Female Auction Pool (15)'}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-display">
              {mode === 'team' ? 'Team Selection Wheel' : 'Women Selection Wheel'}
            </h1>
            {mode === 'team' && (
              <p className="text-xs text-slate-500">
                Spinning here automatically spins the Women&apos;s Wheel!
              </p>
            )}
          </div>

          {/* {mode === 'team' && (
            <div className="flex flex-wrap items-center justify-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200">
              {[
                { id: 'grid', label: 'Spotlight Grid' },
                { id: 'roulette', label: 'Roulette Strip' },
                { id: 'cards', label: 'Mystery Cards' },
                { id: 'podium', label: 'Auction Hammer' },
                { id: 'reel', label: 'Vertical Reel' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTeamUiMode(opt.id as any)}
                  className={`px-3 py-1 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                    teamUiMode === opt.id
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )} */}

          {wheelItems.length === 0 ? (
            <p className="py-12 text-xs font-bold text-slate-400">Loading wheel entries...</p>
          ) : mode === 'team' ? (
            teamUiMode === 'roulette' ? (
              <TeamRouletteStrip
                items={wheelItems}
                onSpinStart={handleSpinStart}
                onSpinEnd={handleSpinEnd}
              />
            ) : teamUiMode === 'cards' ? (
              <TeamMysteryCards
                items={wheelItems}
                onSpinStart={handleSpinStart}
                onSpinEnd={handleSpinEnd}
                muted={muted}
              />
            ) : teamUiMode === 'podium' ? (
              <TeamPodiumReveal
                items={wheelItems}
                onSpinStart={handleSpinStart}
                onSpinEnd={handleSpinEnd}
                muted={muted}
              />
            ) : teamUiMode === 'reel' ? (
              <TeamVerticalReel
                items={wheelItems}
                onSpinStart={handleSpinStart}
                onSpinEnd={handleSpinEnd}
                muted={muted}
              />
            ) : (
              <TeamSpotlightGrid
                items={wheelItems}
                onSpinStart={handleSpinStart}
                onSpinEnd={handleSpinEnd}
                muted={muted}
              />
            )
          ) : (
            <FortuneWheel
              items={wheelItems}
              onSpinStart={handleSpinStart}
              onSpinEnd={handleSpinEnd}
              externalTrigger={wheelState.spinTrigger}
            />
          )}

          {lastWinner && (
            <div
              className="fixed inset-0 !mt-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
              onClick={() => setLastWinner(null)}
            >
              <div
                className="bg-white rounded-3xl border-2 border-amber-300 shadow-2xl max-w-md w-full p-7 sm:p-8 text-center space-y-5 animate-fadeIn"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-[11px] font-black uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                  <span>Selected</span>
                </div>
                {(() => {
                  const pairing = wheelState.pairings.find((p) =>
                    mode === 'team' ? p.teamId === lastWinner.id : p.womanId === lastWinner.id
                  );
                  if (pairing) {
                    const rawTeamLogo = pairing.teamLogo || teams.find((t) => t.id === pairing.teamId)?.logoUrl;
                    const rawWomanAvatar = pairing.womanAvatar || women.find((w) => w.id === pairing.womanId)?.avatarUrl;
                    const teamImg = rawTeamLogo ? getDriveDirectImageUrl(rawTeamLogo) : null;
                    const womanImg = rawWomanAvatar ? getDriveDirectImageUrl(rawWomanAvatar) : null;
                    return (
                      <div className="space-y-4">
                        <div className="flex items-center justify-center gap-5">
                          {womanImg && (
                            <img
                              src={womanImg}
                              alt={pairing.womanName}
                              referrerPolicy="no-referrer"
                              className="w-28 h-28 rounded-2xl object-cover border-2 border-amber-200 bg-white shadow-md"
                            />
                          )}
                          {teamImg && (
                            <img
                              src={teamImg}
                              alt={pairing.teamName}
                              referrerPolicy="no-referrer"
                              className="w-28 h-28 rounded-2xl object-cover border-2 border-amber-200 bg-white shadow-md"
                            />
                          )}
                        </div>
                        <div className="space-y-1">
                          <h3 className="text-2xl sm:text-3xl font-black text-slate-900 font-display">
                            {formatCompactName(pairing.womanName)}
                          </h3>
                          <p className="text-lg sm:text-xl font-extrabold text-amber-600 font-display">
                            {pairing.teamName}
                          </p>
                        </div>
                      </div>
                    );
                  }
                  return (
                    <>
                      {lastWinner.logoUrl && (
                        <img
                          src={lastWinner.logoUrl}
                          alt={lastWinner.label}
                          referrerPolicy="no-referrer"
                          className="w-24 h-24 rounded-2xl object-cover border-2 border-amber-200 bg-white mx-auto shadow-md"
                        />
                      )}
                      <h3 className="text-2xl font-black text-slate-900 font-display">
                        {lastWinner.label}
                      </h3>
                    </>
                  );
                })()}
                <button
                  type="button"
                  onClick={() => setLastWinner(null)}
                  className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-amber-500 hover:text-slate-950 text-white font-extrabold text-sm cursor-pointer transition-colors"
                >
                  Continue
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-600" />
              <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                Live Pairings ({wheelState.pairings.length})
              </h2>
            </div>
          </div>

          {wheelState.pairings.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400 font-medium">
              Spin both wheels to pair a player with a team. Paired players are automatically assigned in Admin Team Maker!
            </p>
          ) : (
            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {[...wheelState.pairings].reverse().map((p, idx) => (
                <div
                  key={`${p.teamId}-${p.womanId}`}
                  className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs"
                >
                  <span className="font-extrabold text-slate-900 truncate">
                    {wheelState.pairings.length - idx}. {formatCompactName(p.womanName)}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-black shrink-0">
                    {p.teamName}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
