import React, { useState, useEffect } from 'react';

interface InningsTimerBarProps {
  limitMinutes: number;
  inningsNumber: 1 | 2;
  startedAt?: number;
  isCompleted?: boolean;
}

interface PersistedTimerState {
  paused: boolean;
  pausedAccumMs: number;
  pausedAt: number | null;
}

const readPersistedState = (key: string | null): PersistedTimerState => {
  if (!key) return { paused: false, pausedAccumMs: 0, pausedAt: null };
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return { paused: false, pausedAccumMs: 0, pausedAt: null };
    const parsed = JSON.parse(raw);
    return {
      paused: Boolean(parsed?.paused),
      pausedAccumMs: Number(parsed?.pausedAccumMs) || 0,
      pausedAt: parsed?.pausedAt ? Number(parsed.pausedAt) : null,
    };
  } catch {
    return { paused: false, pausedAccumMs: 0, pausedAt: null };
  }
};

export const InningsTimerBar: React.FC<InningsTimerBarProps> = ({
  limitMinutes,
  inningsNumber,
  startedAt,
  isCompleted = false,
}) => {
  const storageKey = startedAt ? `rpl_innings_timer_${inningsNumber}_${startedAt}` : null;
  const [nowTs, setNowTs] = useState<number>(() => Date.now());
  const [timerState, setTimerState] = useState<PersistedTimerState>(() => readPersistedState(storageKey));

  useEffect(() => {
    setTimerState(readPersistedState(storageKey));
    setNowTs(Date.now());
  }, [storageKey]);

  useEffect(() => {
    if (!storageKey) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(timerState));
    } catch {
      // ignore storage errors
    }
  }, [storageKey, timerState]);

  useEffect(() => {
    if (timerState.paused) return;
    const id = setInterval(() => {
      setNowTs(Date.now());
    }, 1000);
    return () => clearInterval(id);
  }, [timerState.paused]);

  const limitMs = limitMinutes * 60 * 1000;
  const effectiveNow = timerState.paused && timerState.pausedAt ? timerState.pausedAt : nowTs;
  const elapsedMs = startedAt ? Math.max(0, effectiveNow - startedAt - timerState.pausedAccumMs) : 0;
  const diffMs = limitMs - elapsedMs;
  const isOver = diffMs < 0;
  const absSec = Math.floor(Math.abs(diffMs) / 1000);
  const mm = String(Math.floor(absSec / 60)).padStart(2, '0');
  const ss = String(absSec % 60).padStart(2, '0');

  return (
    <div
      className={`px-3.5 py-2 rounded-2xl border flex items-center justify-between gap-2 text-xs font-bold ${
        isOver
          ? 'bg-rose-50 border-rose-300 text-rose-800'
          : 'bg-white border-slate-200 text-slate-700'
      }`}
    >
      <div className="flex items-center gap-2">
        <span
          className={`w-2 h-2 rounded-full ${
            !startedAt
              ? 'bg-slate-300'
              : isOver
              ? 'bg-rose-500 animate-pulse'
              : timerState.paused
              ? 'bg-amber-400'
              : 'bg-emerald-500'
          }`}
        />
        <span className="uppercase tracking-wider text-[10px] font-black">
          Inn {inningsNumber} Timer ({limitMinutes}m)
        </span>
      </div>
      <div className="flex items-center gap-2">
        <span
          className={`font-mono font-black text-sm ${
            isOver ? 'text-rose-700' : 'text-slate-900'
          }`}
        >
          {!startedAt
            ? `${String(limitMinutes).padStart(2, '0')}:00`
            : isOver
            ? `+${mm}:${ss} OVER`
            : `${mm}:${ss} left`}
        </span>
        {startedAt && !isCompleted && (
          <button
            type="button"
            onClick={() => {
              const now = Date.now();
              setNowTs(now);
              setTimerState((prev) => {
                if (prev.paused) {
                  const extraPaused = prev.pausedAt ? Math.max(0, now - prev.pausedAt) : 0;
                  return {
                    paused: false,
                    pausedAccumMs: prev.pausedAccumMs + extraPaused,
                    pausedAt: null,
                  };
                }
                return {
                  paused: true,
                  pausedAccumMs: prev.pausedAccumMs,
                  pausedAt: now,
                };
              });
            }}
            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer"
          >
            {timerState.paused ? 'Resume' : 'Pause'}
          </button>
        )}
      </div>
    </div>
  );
};
