import React, { useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Sparkles } from 'lucide-react';
import { WheelItem } from './FortuneWheel';
import { playFanfare, playTick } from '@/lib/wheelSound';

interface TeamSpotlightGridProps {
  items: WheelItem[];
  onSpinStart?: () => void;
  onSpinEnd: (winner: WheelItem) => void;
  muted?: boolean;
}

export const TeamSpotlightGrid: React.FC<TeamSpotlightGridProps> = ({
  items,
  onSpinStart,
  onSpinEnd,
  muted = false,
}) => {
  const [isSpinning, setIsSpinning] = useState(false);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  const available = items.filter((i) => !i.disabled);

  const startSpin = () => {
    if (isSpinning || available.length === 0) return;
    onSpinStart?.();
    setIsSpinning(true);

    const winner = available[Math.floor(Math.random() * available.length)];
    const totalSteps = 26 + Math.floor(Math.random() * 8);
    let step = 0;

    const tick = () => {
      step += 1;
      if (step < totalSteps) {
        const pick = available[Math.floor(Math.random() * available.length)];
        setHighlightedId(pick.id);
        playTick(muted);
        // Gradually slow down from 70ms to 320ms
        const progress = step / totalSteps;
        const delay = 70 + Math.pow(progress, 2.2) * 260;
        timerRef.current = window.setTimeout(tick, delay);
      } else {
        setHighlightedId(winner.id);
        setIsSpinning(false);
        playFanfare(muted);
        confetti({ particleCount: 80, spread: 65, origin: { y: 0.6 } });
        onSpinEnd(winner);
      }
    };

    tick();
  };

  return (
    <div className="w-full space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {items.map((item) => {
          const isHighlighted = highlightedId === item.id;
          return (
            <div
              key={item.id}
              className={`relative rounded-2xl border-2 p-3 flex flex-col items-center text-center gap-2 transition-all duration-100 ${
                item.disabled
                  ? 'bg-slate-100 border-slate-200 opacity-45 grayscale'
                  : isHighlighted
                    ? 'bg-amber-50 border-amber-500 ring-4 ring-amber-400/50 scale-[1.03] shadow-lg'
                    : 'bg-white border-slate-200 shadow-2xs'
              }`}
            >
              <div
                className="w-14 h-14 rounded-2xl flex items-center justify-center text-white font-black text-sm overflow-hidden shrink-0 border border-black/10 shadow-xs"
                style={{ backgroundColor: item.color || '#D97706' }}
              >
                {item.logoUrl ? (
                  <img
                    src={item.logoUrl}
                    alt={item.label}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover bg-white"
                  />
                ) : (
                  <span>{item.label.slice(0, 2).toUpperCase()}</span>
                )}
              </div>
              <span className="text-xs sm:text-sm font-extrabold text-slate-900 leading-tight">
                {item.label}
              </span>
              {item.pairedWith && (
                <span className="text-[10px] font-bold text-slate-500 truncate max-w-full">
                  {item.pairedWith}
                </span>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex justify-center pt-1">
        <button
          type="button"
          onClick={startSpin}
          disabled={isSpinning || available.length === 0}
          className="px-10 py-3.5 rounded-2xl bg-slate-900 hover:bg-amber-500 hover:text-slate-950 text-white font-black text-sm uppercase tracking-wider shadow-lg inline-flex items-center gap-2 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed active:scale-95"
        >
          <Sparkles className="w-4 h-4" />
          <span>{isSpinning ? 'Spinning...' : 'SPIN'}</span>
        </button>
      </div>
    </div>
  );
};
