import React, { useState } from 'react';
import confetti from 'canvas-confetti';
import { Sparkles } from 'lucide-react';
import { WheelItem } from './FortuneWheel';
import { playFanfare, playTick } from '@/lib/wheelSound';

interface TeamVerticalReelProps {
  items: WheelItem[];
  onSpinStart?: () => void;
  onSpinEnd: (winner: WheelItem) => void;
  muted?: boolean;
}

export const TeamVerticalReel: React.FC<TeamVerticalReelProps> = ({
  items,
  onSpinStart,
  onSpinEnd,
  muted = false,
}) => {
  const [isSpinning, setIsSpinning] = useState(false);
  const [centerIdx, setCenterIdx] = useState(0);

  const available = items.filter((i) => !i.disabled);

  const startSpin = () => {
    if (isSpinning || available.length === 0) return;
    onSpinStart?.();
    setIsSpinning(true);

    const winner = available[Math.floor(Math.random() * available.length)];
    const winnerIdx = items.findIndex((i) => i.id === winner.id);
    const totalSteps = 28 + Math.floor(Math.random() * 6);
    let step = 0;

    const tick = () => {
      step += 1;
      if (step < totalSteps) {
        setCenterIdx((prev) => (prev + 1) % items.length);
        playTick(muted);
        const progress = step / totalSteps;
        const delay = 55 + Math.pow(progress, 2.3) * 260;
        window.setTimeout(tick, delay);
      } else {
        setCenterIdx(winnerIdx >= 0 ? winnerIdx : 0);
        setIsSpinning(false);
        playFanfare(muted);
        confetti({ particleCount: 80, spread: 65, origin: { y: 0.6 } });
        onSpinEnd(winner);
      }
    };

    tick();
  };

  const getIndex = (offset: number) => (centerIdx + offset + items.length) % items.length;
  const visibleOffsets = [-1, 0, 1];

  return (
    <div className="w-full flex flex-col items-center space-y-5">
      <div className="w-full max-w-md rounded-3xl border-2 border-slate-200 bg-slate-50 p-4 space-y-2.5 overflow-hidden">
        {visibleOffsets.map((offset) => {
          const item = items[getIndex(offset)];
          if (!item) return null;
          const isCenter = offset === 0;
          return (
            <div
              key={`${offset}-${item.id}`}
              className={`rounded-2xl border-2 px-4 py-3 flex items-center gap-3.5 transition-all duration-100 ${
                isCenter
                  ? 'bg-white border-amber-500 ring-4 ring-amber-400/30 scale-[1.02] shadow-md'
                  : 'bg-white/60 border-slate-200 opacity-50 scale-95'
              } ${item.disabled && !isCenter ? 'grayscale' : ''}`}
            >
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-black text-xs overflow-hidden shrink-0 border border-black/10"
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
              <span className={`font-extrabold truncate ${isCenter ? 'text-base text-slate-900' : 'text-sm text-slate-600'}`}>
                {item.label}
              </span>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={startSpin}
        disabled={isSpinning || available.length === 0}
        className="px-10 py-3.5 rounded-2xl bg-slate-900 hover:bg-amber-500 hover:text-slate-950 text-white font-black text-sm uppercase tracking-wider shadow-lg inline-flex items-center gap-2 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed active:scale-95"
      >
        <Sparkles className="w-4 h-4" />
        <span>{isSpinning ? 'Spinning...' : 'SPIN REEL'}</span>
      </button>
    </div>
  );
};
