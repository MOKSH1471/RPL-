import React, { useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Sparkles } from 'lucide-react';
import { WheelItem } from './FortuneWheel';

interface TeamRouletteStripProps {
  items: WheelItem[];
  onSpinStart?: () => void;
  onSpinEnd: (winner: WheelItem) => void;
}

export const TeamRouletteStrip: React.FC<TeamRouletteStripProps> = ({
  items,
  onSpinStart,
  onSpinEnd,
}) => {
  const [isSpinning, setIsSpinning] = useState(false);
  const [offsetX, setOffsetX] = useState(0);
  const [transitionMs, setTransitionMs] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const available = items.filter((i) => !i.disabled);
  const CARD_WIDTH = 168; // 156px card + 12px gap
  // Repeat items 5x so the strip can glide smoothly
  const repeated = [...items, ...items, ...items, ...items, ...items];

  const startSpin = () => {
    if (isSpinning || available.length === 0) return;
    onSpinStart?.();
    setIsSpinning(true);

    const winner = available[Math.floor(Math.random() * available.length)];
    const winnerBaseIdx = items.findIndex((i) => i.id === winner.id);
    // Land in the 4th repetition
    const targetRepeatIdx = items.length * 3 + winnerBaseIdx;
    const containerWidth = containerRef.current?.clientWidth || 600;
    const targetOffset =
      targetRepeatIdx * CARD_WIDTH - containerWidth / 2 + 78;

    setTransitionMs(0);
    setOffsetX(0);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setTransitionMs(4400);
        setOffsetX(targetOffset);
      });
    });

    window.setTimeout(() => {
      setIsSpinning(false);
      confetti({ particleCount: 80, spread: 65, origin: { y: 0.6 } });
      onSpinEnd(winner);
    }, 4500);
  };

  return (
    <div className="w-full space-y-5">
      <div className="relative">
        {/* Center Pointer */}
        <div className="flex justify-center -mb-2 relative z-20">
          <div className="w-0 h-0 border-l-[12px] border-r-[12px] border-t-[18px] border-l-transparent border-r-transparent border-t-amber-500 drop-shadow-md" />
        </div>

        <div
          ref={containerRef}
          className="relative overflow-hidden rounded-2xl border-2 border-slate-200 bg-slate-50 py-4"
        >
          <div
            className="flex gap-3 px-4"
            style={{
              transform: `translateX(-${offsetX}px)`,
              transition:
                transitionMs > 0
                  ? `transform ${transitionMs}ms cubic-bezier(0.12, 0.85, 0.18, 1)`
                  : 'none',
            }}
          >
            {repeated.map((item, idx) => (
              <div
                key={`${item.id}-${idx}`}
                className={`w-[156px] shrink-0 rounded-2xl border-2 p-3 flex flex-col items-center text-center gap-2 ${
                  item.disabled
                    ? 'bg-slate-100 border-slate-200 opacity-45 grayscale'
                    : 'bg-white border-slate-200 shadow-xs'
                }`}
              >
                <div
                  className="w-16 h-16 rounded-2xl flex items-center justify-center text-white font-black text-sm overflow-hidden border border-black/10"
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
                <span className="text-xs font-extrabold text-slate-900 leading-tight">
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex justify-center">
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
