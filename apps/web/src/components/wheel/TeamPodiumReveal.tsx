import React, { useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import { Gavel } from 'lucide-react';
import { WheelItem } from './FortuneWheel';
import { playFanfare, playTick } from '@/lib/wheelSound';

interface TeamPodiumRevealProps {
  items: WheelItem[];
  onSpinStart?: () => void;
  onSpinEnd: (winner: WheelItem) => void;
  muted?: boolean;
}

export const TeamPodiumReveal: React.FC<TeamPodiumRevealProps> = ({
  items,
  onSpinStart,
  onSpinEnd,
  muted = false,
}) => {
  const [isSpinning, setIsSpinning] = useState(false);
  const [currentItem, setCurrentItem] = useState<WheelItem | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);

  const available = items.filter((i) => !i.disabled);

  useEffect(() => {
    items.forEach((item) => {
      if (item.logoUrl) {
        const img = new Image();
        img.referrerPolicy = 'no-referrer';
        img.src = item.logoUrl;
      }
    });
  }, [items]);

  const startReveal = () => {
    if (isSpinning || available.length === 0) return;
    onSpinStart?.();
    setIsSpinning(true);
    setCountdown(3);

    const winner = available[Math.floor(Math.random() * available.length)];
    const startTime = performance.now();
    const duration = 4500;

    const cycle = () => {
      const elapsed = performance.now() - startTime;
      const remaining = Math.ceil((duration - elapsed) / 1000);
      setCountdown(Math.max(1, remaining));

      if (elapsed < duration) {
        const pick = available[Math.floor(Math.random() * available.length)];
        setCurrentItem(pick);
        playTick(muted);
        window.setTimeout(cycle, 175);
      } else {
        setCurrentItem(winner);
        setCountdown(null);
        setIsSpinning(false);
        playFanfare(muted);
        confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
        onSpinEnd(winner);
      }
    };

    cycle();
  };

  const displayItem = currentItem || available[0] || items[0];

  return (
    <div className="w-full flex flex-col items-center space-y-6 py-4">
      <div className="relative w-full max-w-sm h-[248px] flex flex-col items-center justify-center rounded-3xl border-2 border-amber-300 bg-gradient-to-b from-amber-50/70 to-white p-6 text-center shadow-lg space-y-3">
        {countdown !== null && (
          <div className="absolute top-3 right-3 w-9 h-9 rounded-full bg-slate-900 text-amber-400 font-black text-base flex items-center justify-center shadow-md">
            {countdown}
          </div>
        )}
        {displayItem && (
          <>
            <div
              className="w-28 h-28 mx-auto rounded-3xl flex items-center justify-center text-white font-black text-2xl overflow-hidden border-2 border-black/10 shadow-md shrink-0"
              style={{ backgroundColor: displayItem.color || '#D97706' }}
            >
              {displayItem.logoUrl ? (
                <img
                  key={displayItem.id}
                  src={displayItem.logoUrl}
                  alt={displayItem.label}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover bg-white"
                />
              ) : (
                <span>{displayItem.label.slice(0, 2).toUpperCase()}</span>
              )}
            </div>
            <h3 className="text-2xl font-black text-slate-900 font-display truncate max-w-full">
              {displayItem.label}
            </h3>
          </>
        )}
      </div>

      <button
        type="button"
        onClick={startReveal}
        disabled={isSpinning || available.length === 0}
        className="px-10 py-3.5 rounded-2xl bg-slate-900 hover:bg-amber-500 hover:text-slate-950 text-white font-black text-sm uppercase tracking-wider shadow-lg inline-flex items-center gap-2 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed active:scale-95"
      >
        <Gavel className="w-4 h-4" />
        <span>{isSpinning ? 'Shuffling...' : 'DROP HAMMER'}</span>
      </button>
    </div>
  );
};
