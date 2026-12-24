import React, { useState, useEffect, useRef } from 'react';

interface InningsTimerBarProps {
  limitMinutes: number;
  inningsNumber: 1 | 2;
  startedAt?: number;
  isCompleted?: boolean;
}

export const InningsTimerBar: React.FC<InningsTimerBarProps> = ({
  limitMinutes,
  inningsNumber,
  startedAt,
  isCompleted = false,
}) => {
  const [nowTs, setNowTs] = useState<number>(() => Date.now());
  const [paused, setPaused] = useState(false);
  const [pausedAccumMs, setPausedAccumMs] = useState(0);
  const pausedAtRef = useRef<number | null>(null);

  useEffect(() => {
    setPaused(false);
    setPausedAccumMs(0);
    pausedAtRef.current = null;
  }, [inningsNumber, startedAt]);

  useEffect(() => {
    const id = setInterval(() => {
      if (!paused) setNowTs(Date.now());
    }, 1000);
    return () => clearInterval(id);
  }, [paused]);

  const limitMs = limitMinutes * 60 * 1000;
  const elapsedMs = startedAt ? Math.max(0, nowTs - startedAt - pausedAccumMs) : 0;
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
              : paused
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
              if (paused) {
                if (pausedAtRef.current) {
                  setPausedAccumMs((a) => a + (Date.now() - pausedAtRef.current!));
                }
                pausedAtRef.current = null;
                setPaused(false);
              } else {
                pausedAtRef.current = Date.now();
                setPaused(true);
              }
            }}
            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer"
          >
            {paused ? 'Resume' : 'Pause'}
          </button>
        )}
      </div>
    </div>
  );
};
