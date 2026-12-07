import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';

export interface WheelItem {
  id: string;
  label: string;
  subLabel?: string;
  color?: string;
  logoUrl?: string;
  disabled?: boolean;
  pairedWith?: string;
}

interface FortuneWheelProps {
  items: WheelItem[];
  onSpinStart?: () => void;
  onSpinEnd: (winner: WheelItem) => void;
  externalTrigger?: number | null;
  spinningDisabled?: boolean;
}

const SLICE_COLORS = [
  '#F59E0B',
  '#10B981',
  '#3B82F6',
  '#EC4899',
  '#8B5CF6',
  '#EF4444',
  '#06B6D4',
  '#F97316',
  '#6366F1',
  '#14B8A6',
  '#D946EF',
  '#84CC16',
  '#E11D48',
  '#0EA5E9',
  '#A855F7',
];

export const FortuneWheel: React.FC<FortuneWheelProps> = ({
  items,
  onSpinStart,
  onSpinEnd,
  externalTrigger,
  spinningDisabled,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isSpinning, setIsSpinning] = useState(false);
  const rotationRef = useRef(0);
  const lastTriggerRef = useRef<number | null>(externalTrigger ?? null);
  const imagesRef = useRef<Record<string, HTMLImageElement>>({});

  useEffect(() => {
    items.forEach((item) => {
      if (item.logoUrl && !imagesRef.current[item.id]) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.referrerPolicy = 'no-referrer';
        img.onload = () => {
          imagesRef.current[item.id] = img;
          drawFrame(rotationRef.current);
        };
        img.src = item.logoUrl;
      }
    });
  }, [items]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || items.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const center = size / 2;
    const radius = center - 12;
    const sliceAngle = (2 * Math.PI) / items.length;

    ctx.clearRect(0, 0, size, size);

    items.forEach((item, i) => {
      const startAngle = rotationRef.current + i * sliceAngle;
      const endAngle = startAngle + sliceAngle;

      ctx.beginPath();
      ctx.moveTo(center, center);
      ctx.arc(center, center, radius, startAngle, endAngle);
      ctx.closePath();

      ctx.fillStyle = item.disabled
        ? '#CBD5E1'
        : item.color || SLICE_COLORS[i % SLICE_COLORS.length];
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();

      ctx.save();
      ctx.translate(center, center);
      ctx.rotate(startAngle + sliceAngle / 2);
      const img = imagesRef.current[item.id];
      if (img) {
        const logoSize = 36;
        const logoX = radius - 46;
        ctx.save();
        ctx.beginPath();
        ctx.arc(logoX + logoSize / 2, 0, logoSize / 2 + 2, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(logoX + logoSize / 2, 0, logoSize / 2, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(img, logoX, -logoSize / 2, logoSize, logoSize);
        ctx.restore();
      }
      ctx.textAlign = 'right';
      ctx.fillStyle = item.disabled ? '#64748B' : '#FFFFFF';
      ctx.font = 'bold 13px Inter, sans-serif';
      const maxTextWidth = img ? radius - 110 : radius - 75;
      ctx.fillText(item.label, img ? radius - 52 : radius - 18, 5, maxTextWidth);
      ctx.restore();
    });

    // Gold/Amber outer bezel + dark ring + dot markers
    ctx.beginPath();
    ctx.arc(center, center, radius + 4, 0, 2 * Math.PI);
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#F59E0B';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(center, center, radius - 1, 0, 2 * Math.PI);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#0F172A';
    ctx.stroke();

    items.forEach((_, i) => {
      const angle = rotationRef.current + i * sliceAngle;
      const dx = center + (radius + 4) * Math.cos(angle);
      const dy = center + (radius + 4) * Math.sin(angle);
      ctx.beginPath();
      ctx.arc(dx, dy, 3.5, 0, 2 * Math.PI);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
    });
  }, [items]);

  const drawFrame = (rot: number) => {
    const canvas = canvasRef.current;
    if (!canvas || items.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const size = canvas.width;
    const center = size / 2;
    const radius = center - 12;
    const sliceAngle = (2 * Math.PI) / items.length;

    ctx.clearRect(0, 0, size, size);
    items.forEach((item, i) => {
      const startAngle = rot + i * sliceAngle;
      const endAngle = startAngle + sliceAngle;
      ctx.beginPath();
      ctx.moveTo(center, center);
      ctx.arc(center, center, radius, startAngle, endAngle);
      ctx.closePath();
      ctx.fillStyle = item.disabled
        ? '#CBD5E1'
        : item.color || SLICE_COLORS[i % SLICE_COLORS.length];
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();

      ctx.save();
      ctx.translate(center, center);
      ctx.rotate(startAngle + sliceAngle / 2);
      const img = imagesRef.current[item.id];
      if (img) {
        const logoSize = 26;
        const logoX = radius - 34;
        ctx.save();
        ctx.beginPath();
        ctx.arc(logoX + logoSize / 2, 0, logoSize / 2, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(img, logoX, -logoSize / 2, logoSize, logoSize);
        ctx.restore();
      }
      ctx.textAlign = 'right';
      ctx.fillStyle = item.disabled ? '#64748B' : '#FFFFFF';
      ctx.font = 'bold 12px Inter, sans-serif';
      const text = item.label.length > 15 ? `${item.label.slice(0, 13)}…` : item.label;
      ctx.fillText(text, img ? radius - 42 : radius - 16, 4);
      ctx.restore();
    });

    ctx.beginPath();
    ctx.arc(center, center, radius, 0, 2 * Math.PI);
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#0F172A';
    ctx.stroke();
  };

  const spin = () => {
    if (isSpinning || spinningDisabled) return;
    const availableIndices = items
      .map((item, idx) => (!item.disabled ? idx : -1))
      .filter((idx) => idx !== -1);
    if (availableIndices.length === 0) return;

    onSpinStart?.();
    setIsSpinning(true);

    const targetIndex = availableIndices[Math.floor(Math.random() * availableIndices.length)];
    const sliceAngle = (2 * Math.PI) / items.length;
    // Pointer is at top (-Math.PI / 2)
    const targetSliceCenter = targetIndex * sliceAngle + sliceAngle / 2;
    const desiredFinalAngle = -Math.PI / 2 - targetSliceCenter;
    const extraSpins = 6 * 2 * Math.PI;
    const startRot = rotationRef.current;
    const delta =
      extraSpins +
      (((desiredFinalAngle - startRot) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const duration = 4500;
    const startTime = performance.now();

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - t, 3);
      const currentRot = startRot + delta * eased;
      rotationRef.current = currentRot;
      drawFrame(currentRot);

      if (t < 1) {
        requestAnimationFrame(animate);
      } else {
        setIsSpinning(false);
        confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 } });
        onSpinEnd(items[targetIndex]);
      }
    };

    requestAnimationFrame(animate);
  };

  useEffect(() => {
    if (externalTrigger && externalTrigger !== lastTriggerRef.current) {
      lastTriggerRef.current = externalTrigger;
      spin();
    }
  }, [externalTrigger]);

  const availableCount = items.filter((i) => !i.disabled).length;

  return (
    <div className="relative flex flex-col items-center">
      {/* Top Pointer */}
      <div className="w-0 h-0 border-l-[18px] border-r-[18px] border-t-[30px] border-l-transparent border-r-transparent border-t-amber-500 z-20 -mb-4 drop-shadow-lg" />

      <div className="relative flex items-center justify-center">
        <canvas
          ref={canvasRef}
          width={620}
          height={620}
          className="max-w-full h-auto drop-shadow-2xl"
        />
        <button
          type="button"
          onClick={spin}
          disabled={isSpinning || availableCount === 0 || spinningDisabled}
          className="absolute w-24 h-24 rounded-full bg-slate-900 hover:bg-amber-500 hover:text-slate-950 text-white font-black text-base uppercase tracking-wider shadow-2xl border-4 border-white transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed active:scale-95"
        >
          {isSpinning ? '...' : 'SPIN'}
        </button>
      </div>
    </div>
  );
};
