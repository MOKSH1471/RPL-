import React, { useState } from 'react';
import confetti from 'canvas-confetti';
import { HelpCircle, Sparkles } from 'lucide-react';
import { WheelItem } from './FortuneWheel';
import { playFanfare, playTick } from '@/lib/wheelSound';

interface TeamMysteryCardsProps {
  items: WheelItem[];
  onSpinStart?: () => void;
  onSpinEnd: (winner: WheelItem) => void;
  muted?: boolean;
}

export const TeamMysteryCards: React.FC<TeamMysteryCardsProps> = ({
  items,
  onSpinStart,
  onSpinEnd,
  muted = false,
}) => {
  const [isSpinning, setIsSpinning] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);

  const available = items.filter((i) => !i.disabled);

  const startDraw = () => {
    if (isSpinning || available.length === 0) return;
    onSpinStart?.();
    setIsSpinning(true);

    const winner = available[Math.floor(Math.random() * available.length)];
    const totalSteps = 20;
    let step = 0;

    const tick = () => {
      step += 1;
      if (step < totalSteps) {
        const pick = available[Math.floor(Math.random() * available.length)];
        setActiveId(pick.id);
        playTick(muted);
        window.setTimeout(tick, 90 + step * 10);
      } else {
        setActiveId(winner.id);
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
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
        {items.map((item, idx) => {
          const isRevealed = Boolean(item.disabled) || (!isSpinning && activeId === item.id);
          const isFlashing = isSpinning && activeId === item.id;
          return (
            <div
              key={item.id}
              className={`rounded-2xl border-2 p-3 min-h-[116px] flex flex-col items-center justify-center text-center gap-1.5 transition-all duration-150 ${
                isRevealed
                  ? 'bg-slate-100 border-slate-200 opacity-60'
                  : isFlashing
                    ? 'bg-amber-100 border-amber-500 ring-4 ring-amber-400/50 scale-105 shadow-lg'
                    : 'bg-gradient-to-br from-slate-900 to-slate-800 border-slate-700 text-white shadow-sm'
              }`}
            >
              {isRevealed ? (
                <>
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center text-white font-black text-xs overflow-hidden border border-black/10"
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
                  <span className="text-[11px] font-extrabold text-slate-800 leading-tight">
                    {item.label}
                  </span>
                </>
              ) : (
                <>
                  <HelpCircle className="w-6 h-6 text-amber-400" />
                  <span className="text-xs font-black tracking-wider text-amber-300">
                    #{idx + 1}
                  </span>
                </>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex justify-center">
        <button
          type="button"
          onClick={startDraw}
          disabled={isSpinning || available.length === 0}
          className="px-10 py-3.5 rounded-2xl bg-slate-900 hover:bg-amber-500 hover:text-slate-950 text-white font-black text-sm uppercase tracking-wider shadow-lg inline-flex items-center gap-2 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed active:scale-95"
        >
          <Sparkles className="w-4 h-4" />
          <span>{isSpinning ? 'Drawing...' : 'DRAW CARD'}</span>
        </button>
      </div>
    </div>
  );
};
