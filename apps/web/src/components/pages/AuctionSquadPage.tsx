import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Download, Loader2, Maximize2, Minimize2, RefreshCw, ShieldCheck, Users, Wallet, X } from 'lucide-react';
import { fetchPublicSquads, PublicSquadPlayer, PublicSquadTeam } from '@/lib/api';
import { getDriveDirectImageUrl } from '@/lib/exportUtils';

interface AuctionSquadPageProps {
  onBackToHome: () => void;
}

const getInitials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('') || 'P';

const formatCompactName = (name: string) => {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 2) return parts.join(' ');
  return `${parts[0]} ${parts[parts.length - 1]}`;
};

const getRoleIcon = (role: string) => {
  const r = role.toLowerCase();
  if (r.includes('all')) return '⚡';
  if (r.includes('bowl')) return '⚾';
  if (r.includes('keep') || r.includes('wk')) return '🧤';
  return '🏏';
};

export const AuctionSquadPage: React.FC<AuctionSquadPageProps> = ({ onBackToHome }) => {
  const [teams, setTeams] = useState<PublicSquadTeam[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [isPurseModalOpen, setIsPurseModalOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const activePillRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    const handleDownloadLedPoster = async () => {
      if (!currentTeam) return;
      const W = 1800;
      const H = 1500; // 12:10 ratio
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // 1. Season 9 Gradient Background
      const grad = ctx.createLinearGradient(0, H, W, 0);
      grad.addColorStop(0, '#3B0099');
      grad.addColorStop(0.5, '#A016A8');
      grad.addColorStop(1, '#FF8A65');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      const cx = W / 2;
      const cy = H / 2;

      // 2. Orbit Ring
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 480, 440, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // 3. Center Team Logo (from local /team-logos/<Team Name>.png, with initials fallback)
      const localLogoUrl = `/team-logos/${encodeURIComponent(currentTeam.name)}.png`;
      const logoSize = 210;
      const logoX = cx - logoSize / 2;
      const logoY = cy - 175;
      let logoDrawn = false;
      try {
        const img = new Image();
        await new Promise<void>((resolve) => {
          img.onload = () => resolve();
          img.onerror = () => resolve();
          img.src = localLogoUrl;
        });
        if (img.naturalWidth > 0) {
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(logoX, logoY, logoSize, logoSize, 36);
          ctx.clip();
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(logoX, logoY, logoSize, logoSize);
          ctx.drawImage(img, logoX, logoY, logoSize, logoSize);
          ctx.restore();
          logoDrawn = true;
        }
      } catch {
        // ignore logo load failure
      }
      if (!logoDrawn) {
        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(logoX, logoY, logoSize, logoSize, 36);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '900 72px system-ui, -apple-system, sans-serif';
        ctx.fillText(getInitials(currentTeam.name), cx, logoY + logoSize / 2);
        ctx.restore();
      }

      // 4. Center Team Name & Owner (middle names cropped, 2nd owner on 2nd line)
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 52px system-ui, -apple-system, sans-serif';
      ctx.fillText(currentTeam.name, cx, cy + 95);

      const ownersList = [(currentTeam as any).owner1Name, (currentTeam as any).owner2Name]
        .filter(Boolean)
        .map((n: string) => formatCompactName(n));
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.font = '600 24px system-ui, -apple-system, sans-serif';
      if (ownersList.length === 0) {
        ctx.fillText('Owner: TBA', cx, cy + 138);
      } else if (ownersList.length === 1) {
        ctx.fillText(`Owner: ${ownersList[0]}`, cx, cy + 138);
      } else {
        ctx.fillText(`Owner: ${ownersList[0]} &`, cx, cy + 136);
        ctx.fillText(ownersList[1], cx, cy + 166);
      }

      // 4a. Purse & Players pill in downloaded image
      const totalPurseCanvas = Number((currentTeam as any).totalPurse || 900000);
      const spentCanvas = (currentTeam.players || []).reduce(
        (sum, p) => sum + Number((p as any).soldPrice || 0),
        0
      );
      const leftCanvas = Math.max(0, totalPurseCanvas - spentCanvas);
      const pillY = ownersList.length > 1 ? cy + 186 : cy + 160;
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(cx - 175, pillY, 350, 38, 19);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 18px system-ui, -apple-system, sans-serif';
      ctx.fillText(
        `${(currentTeam.players || []).length}/9 Players   •   Left: ${leftCanvas.toLocaleString('en-IN')}`,
        cx,
        pillY + 25
      );
      ctx.restore();

      // 4b. Top-Right RPL Logo
      try {
        const rplImg = new Image();
        await new Promise<void>((resolve) => {
          rplImg.onload = () => resolve();
          rplImg.onerror = () => resolve();
          rplImg.src = '/rpl-logo-top-right.png';
        });
        if (rplImg.naturalWidth > 0) {
          const lw = 340;
          const lh = Math.round((rplImg.naturalHeight / rplImg.naturalWidth) * lw);
          ctx.drawImage(rplImg, W - lw - 40, 32, lw, lh);
        }
      } catch {
        // ignore
      }

      // 5. 9 Player Nameplates in a Circle
      const orderedPlayers = [
        ...(captain ? [{ player: captain, tag: 'CAPTAIN', bg: '#FACC15', fg: '#0F172A' }] : []),
        ...(viceCaptain ? [{ player: viceCaptain, tag: 'VICE-CAPTAIN', bg: '#6366F1', fg: '#FFFFFF' }] : []),
        ...others.map((p) => ({
          player: p,
          tag: ((p as any).gender || '').toLowerCase() === 'female' ? 'WOMEN' : '',
          bg: '#EC4899',
          fg: '#FFFFFF',
        })),
      ];

      for (let idx = 0; idx < 9; idx++) {
        const item = orderedPlayers[idx];
        const angle = (idx / 9) * 2 * Math.PI - Math.PI / 2;
        const px = cx + Math.cos(angle) * 610;
        const py = cy + Math.sin(angle) * 490;
        const bw = 320;
        const bh = 104;

        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(px - bw / 2, py - bh / 2, bw, bh, 22);
        ctx.fill();
        ctx.stroke();

        if (item) {
          if (item.tag) {
            ctx.fillStyle = item.bg;
            ctx.beginPath();
            ctx.roundRect(px - 62, py - 40, 124, 22, 6);
            ctx.fill();
            ctx.fillStyle = item.fg;
            ctx.font = '900 13px system-ui, -apple-system, sans-serif';
            ctx.fillText(item.tag, px, py - 24);
          }
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '900 24px system-ui, -apple-system, sans-serif';
          ctx.fillText(formatCompactName(item.player.name).toUpperCase(), px, py + (item.tag ? 10 : 0));

          const centre = (item.player as any).center || (item.player as any).centre || '';
          const sub = [(item.player as any).playingRole || item.player.role || 'Player', centre]
            .filter(Boolean)
            .join(' · ');
          ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
          ctx.font = '500 17px system-ui, -apple-system, sans-serif';
          ctx.fillText(sub, px, py + (item.tag ? 36 : 28));
        } else {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
          ctx.font = '700 18px system-ui, -apple-system, sans-serif';
          ctx.fillText('Open Slot', px, py + 6);
        }
        ctx.restore();
      }

      const link = document.createElement('a');
      link.download = `${currentTeam.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-12x10.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    };

    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => { });
    } else {
      document.exitFullscreen?.().catch(() => { });
    }
  };

  const loadTeams = async (showSpinner = false) => {
    if (showSpinner) setRefreshing(true);
    try {
      const res = await fetchPublicSquads();
      const all = Array.isArray(res) ? res : [];
      const mainCricket = all.filter(
        (t) =>
          (t.sportId || 'cricket').toLowerCase() === 'cricket' &&
          (t.league || 'main').toLowerCase() === 'main'
      );
      const list = mainCricket.length > 0 ? mainCricket : all;
      setTeams([...list].sort((a, b) => a.name.localeCompare(b.name)));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    activePillRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
      inline: 'center',
    });
  }, [selectedIdx]);

  useEffect(() => {
    loadTeams();
    const timer = setInterval(() => loadTeams(false), 5000);
    const handleDownloadLedPoster = async () => {
      if (!currentTeam) return;
      const W = 1800;
      const H = 1500; // 12:10 ratio
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // 1. Season 9 Gradient Background
      const grad = ctx.createLinearGradient(0, H, W, 0);
      grad.addColorStop(0, '#3B0099');
      grad.addColorStop(0.5, '#A016A8');
      grad.addColorStop(1, '#FF8A65');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      const cx = W / 2;
      const cy = H / 2;

      // 2. Orbit Ring
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 480, 440, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // 3. Center Team Logo (from local /team-logos/<Team Name>.png, with initials fallback)
      const localLogoUrl = `/team-logos/${encodeURIComponent(currentTeam.name)}.png`;
      const logoSize = 210;
      const logoX = cx - logoSize / 2;
      const logoY = cy - 175;
      let logoDrawn = false;
      try {
        const img = new Image();
        await new Promise<void>((resolve) => {
          img.onload = () => resolve();
          img.onerror = () => resolve();
          img.src = localLogoUrl;
        });
        if (img.naturalWidth > 0) {
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(logoX, logoY, logoSize, logoSize, 36);
          ctx.clip();
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(logoX, logoY, logoSize, logoSize);
          ctx.drawImage(img, logoX, logoY, logoSize, logoSize);
          ctx.restore();
          logoDrawn = true;
        }
      } catch {
        // ignore logo load failure
      }
      if (!logoDrawn) {
        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(logoX, logoY, logoSize, logoSize, 36);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '900 72px system-ui, -apple-system, sans-serif';
        ctx.fillText(getInitials(currentTeam.name), cx, logoY + logoSize / 2);
        ctx.restore();
      }

      // 4. Center Team Name & Owner (middle names cropped, 2nd owner on 2nd line)
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 52px system-ui, -apple-system, sans-serif';
      ctx.fillText(currentTeam.name, cx, cy + 95);

      const ownersList = [(currentTeam as any).owner1Name, (currentTeam as any).owner2Name]
        .filter(Boolean)
        .map((n: string) => formatCompactName(n));
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.font = '600 24px system-ui, -apple-system, sans-serif';
      if (ownersList.length === 0) {
        ctx.fillText('Owner: TBA', cx, cy + 138);
      } else if (ownersList.length === 1) {
        ctx.fillText(`Owner: ${ownersList[0]}`, cx, cy + 138);
      } else {
        ctx.fillText(`Owner: ${ownersList[0]} &`, cx, cy + 136);
        ctx.fillText(ownersList[1], cx, cy + 166);
      }

      // 4a. Purse & Players pill in downloaded image
      const totalPurseCanvas = Number((currentTeam as any).totalPurse || 900000);
      const spentCanvas = (currentTeam.players || []).reduce(
        (sum, p) => sum + Number((p as any).soldPrice || 0),
        0
      );
      const leftCanvas = Math.max(0, totalPurseCanvas - spentCanvas);
      const pillY = ownersList.length > 1 ? cy + 186 : cy + 160;
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(cx - 175, pillY, 350, 38, 19);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 18px system-ui, -apple-system, sans-serif';
      ctx.fillText(
        `${(currentTeam.players || []).length}/9 Players   •   Left: ${leftCanvas.toLocaleString('en-IN')}`,
        cx,
        pillY + 25
      );
      ctx.restore();

      // 4b. Top-Right RPL Logo
      try {
        const rplImg = new Image();
        await new Promise<void>((resolve) => {
          rplImg.onload = () => resolve();
          rplImg.onerror = () => resolve();
          rplImg.src = '/rpl-logo-top-right.png';
        });
        if (rplImg.naturalWidth > 0) {
          const lw = 340;
          const lh = Math.round((rplImg.naturalHeight / rplImg.naturalWidth) * lw);
          ctx.drawImage(rplImg, W - lw - 40, 32, lw, lh);
        }
      } catch {
        // ignore
      }

      // 5. 9 Player Nameplates in a Circle
      const orderedPlayers = [
        ...(captain ? [{ player: captain, tag: 'CAPTAIN', bg: '#FACC15', fg: '#0F172A' }] : []),
        ...(viceCaptain ? [{ player: viceCaptain, tag: 'VICE-CAPTAIN', bg: '#6366F1', fg: '#FFFFFF' }] : []),
        ...others.map((p) => ({
          player: p,
          tag: ((p as any).gender || '').toLowerCase() === 'female' ? 'WOMEN' : '',
          bg: '#EC4899',
          fg: '#FFFFFF',
        })),
      ];

      for (let idx = 0; idx < 9; idx++) {
        const item = orderedPlayers[idx];
        const angle = (idx / 9) * 2 * Math.PI - Math.PI / 2;
        const px = cx + Math.cos(angle) * 610;
        const py = cy + Math.sin(angle) * 490;
        const bw = 320;
        const bh = 104;

        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(px - bw / 2, py - bh / 2, bw, bh, 22);
        ctx.fill();
        ctx.stroke();

        if (item) {
          if (item.tag) {
            ctx.fillStyle = item.bg;
            ctx.beginPath();
            ctx.roundRect(px - 62, py - 40, 124, 22, 6);
            ctx.fill();
            ctx.fillStyle = item.fg;
            ctx.font = '900 13px system-ui, -apple-system, sans-serif';
            ctx.fillText(item.tag, px, py - 24);
          }
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '900 24px system-ui, -apple-system, sans-serif';
          ctx.fillText(formatCompactName(item.player.name).toUpperCase(), px, py + (item.tag ? 10 : 0));

          const centre = (item.player as any).center || (item.player as any).centre || '';
          const sub = [(item.player as any).playingRole || item.player.role || 'Player', centre]
            .filter(Boolean)
            .join(' · ');
          ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
          ctx.font = '500 17px system-ui, -apple-system, sans-serif';
          ctx.fillText(sub, px, py + (item.tag ? 36 : 28));
        } else {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
          ctx.font = '700 18px system-ui, -apple-system, sans-serif';
          ctx.fillText('Open Slot', px, py + 6);
        }
        ctx.restore();
      }

      const link = document.createElement('a');
      link.download = `${currentTeam.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-12x10.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    };

    return () => clearInterval(timer);
  }, []);

  const currentTeam = teams[selectedIdx] || null;

  const { captain, viceCaptain, others } = useMemo(() => {
    if (!currentTeam) return { captain: null, viceCaptain: null, others: [] as PublicSquadPlayer[] };
    const players = currentTeam.players || [];
    const cap = players.find((p) => p.isCaptain || /^c(aptain)?$/i.test(p.role || '')) || null;
    const vc =
      players.find(
        (p) => p !== cap && (p.isViceCaptain || /^(vc|vice[\s-]*captain)$/i.test(p.role || ''))
      ) || null;
    const rest = players.filter((p) => p !== cap && p !== vc);
    return { captain: cap, viceCaptain: vc, others: rest };
  }, [currentTeam]);

  const handlePrev = () => {
    if (teams.length === 0) return;
    setSelectedIdx((i) => (i - 1 + teams.length) % teams.length);
  };

  const handleNext = () => {
    if (teams.length === 0) return;
    setSelectedIdx((i) => (i + 1) % teams.length);
  };

  const handleDownloadLedPoster = async () => {
    if (!currentTeam) return;
    const W = 1800;
    const H = 1500; // 12:10 ratio
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // 1. Season 9 Gradient Background
    const grad = ctx.createLinearGradient(0, H, W, 0);
    grad.addColorStop(0, '#3B0099');
    grad.addColorStop(0.5, '#A016A8');
    grad.addColorStop(1, '#FF8A65');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    const cx = W / 2;
    const cy = H / 2;

    // 2. Orbit Ring
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 480, 440, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 3. Center Team Logo (from local /team-logos/<Team Name>.png, with initials fallback)
    const localLogoUrl = `/team-logos/${encodeURIComponent(currentTeam.name)}.png`;
    const logoSize = 210;
    const logoX = cx - logoSize / 2;
    const logoY = cy - 175;
    let logoDrawn = false;
    try {
      const img = new Image();
      await new Promise<void>((resolve) => {
        img.onload = () => resolve();
        img.onerror = () => resolve();
        img.src = localLogoUrl;
      });
      if (img.naturalWidth > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(logoX, logoY, logoSize, logoSize, 36);
        ctx.clip();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(logoX, logoY, logoSize, logoSize);
        ctx.drawImage(img, logoX, logoY, logoSize, logoSize);
        ctx.restore();
        logoDrawn = true;
      }
    } catch {
      // ignore logo load failure
    }
    if (!logoDrawn) {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(logoX, logoY, logoSize, logoSize, 36);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 72px system-ui, -apple-system, sans-serif';
      ctx.fillText(getInitials(currentTeam.name), cx, logoY + logoSize / 2);
      ctx.restore();
    }

    // 4. Center Team Name & Owner (middle names cropped, 2nd owner on 2nd line)
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 52px system-ui, -apple-system, sans-serif';
    ctx.fillText(currentTeam.name, cx, cy + 95);

    const ownersList = [(currentTeam as any).owner1Name, (currentTeam as any).owner2Name]
      .filter(Boolean)
      .map((n: string) => formatCompactName(n));
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.font = '600 24px system-ui, -apple-system, sans-serif';
    if (ownersList.length === 0) {
      ctx.fillText('Owner: TBA', cx, cy + 138);
    } else if (ownersList.length === 1) {
      ctx.fillText(`Owner: ${ownersList[0]}`, cx, cy + 138);
    } else {
      ctx.fillText(`Owner: ${ownersList[0]} &`, cx, cy + 136);
      ctx.fillText(ownersList[1], cx, cy + 166);
    }

    // 4a. Purse & Players pill in downloaded image
    const totalPurseCanvas = Number((currentTeam as any).totalPurse || 900000);
    const spentCanvas = (currentTeam.players || []).reduce(
      (sum, p) => sum + Number((p as any).soldPrice || 0),
      0
    );
    const leftCanvas = Math.max(0, totalPurseCanvas - spentCanvas);
    const pillY = ownersList.length > 1 ? cy + 186 : cy + 160;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cx - 175, pillY, 350, 38, 19);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 18px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      `${(currentTeam.players || []).length}/9 Players   •   Left: ${leftCanvas.toLocaleString('en-IN')}`,
      cx,
      pillY + 25
    );
    ctx.restore();

    // 4b. Top-Right RPL Logo
    try {
      const rplImg = new Image();
      await new Promise<void>((resolve) => {
        rplImg.onload = () => resolve();
        rplImg.onerror = () => resolve();
        rplImg.src = '/rpl-logo-top-right.png';
      });
      if (rplImg.naturalWidth > 0) {
        const lw = 340;
        const lh = Math.round((rplImg.naturalHeight / rplImg.naturalWidth) * lw);
        ctx.drawImage(rplImg, W - lw - 40, 32, lw, lh);
      }
    } catch {
      // ignore
    }

    // 5. 9 Player Nameplates in a Circle
    const orderedPlayers = [
      ...(captain ? [{ player: captain, tag: 'CAPTAIN', bg: '#FACC15', fg: '#0F172A' }] : []),
      ...(viceCaptain ? [{ player: viceCaptain, tag: 'VICE-CAPTAIN', bg: '#6366F1', fg: '#FFFFFF' }] : []),
      ...others.map((p) => ({
        player: p,
        tag: ((p as any).gender || '').toLowerCase() === 'female' ? 'WOMEN' : '',
        bg: '#EC4899',
        fg: '#FFFFFF',
      })),
    ];

    for (let idx = 0; idx < 9; idx++) {
      const item = orderedPlayers[idx];
      const angle = (idx / 9) * 2 * Math.PI - Math.PI / 2;
      const px = cx + Math.cos(angle) * 610;
      const py = cy + Math.sin(angle) * 490;
      const bw = 320;
      const bh = 104;

      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(px - bw / 2, py - bh / 2, bw, bh, 22);
      ctx.fill();
      ctx.stroke();

      if (item) {
        if (item.tag) {
          ctx.fillStyle = item.bg;
          ctx.beginPath();
          ctx.roundRect(px - 62, py - 40, 124, 22, 6);
          ctx.fill();
          ctx.fillStyle = item.fg;
          ctx.font = '900 13px system-ui, -apple-system, sans-serif';
          ctx.fillText(item.tag, px, py - 24);
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '900 24px system-ui, -apple-system, sans-serif';
        ctx.fillText(formatCompactName(item.player.name).toUpperCase(), px, py + (item.tag ? 10 : 0));

        const centre = (item.player as any).center || (item.player as any).centre || '';
        const sub = [(item.player as any).playingRole || item.player.role || 'Player', centre]
          .filter(Boolean)
          .join(' · ');
        ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.font = '500 17px system-ui, -apple-system, sans-serif';
        ctx.fillText(sub, px, py + (item.tag ? 36 : 28));
      } else {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.font = '700 18px system-ui, -apple-system, sans-serif';
        ctx.fillText('Open Slot', px, py + 6);
      }
      ctx.restore();
    }

    const link = document.createElement('a');
    link.download = `${currentTeam.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-12x10.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div className="min-h-screen bg-gradient-to-tr from-[#3B0099] via-[#A016A8] to-[#FF8A65] text-white flex flex-col relative overflow-x-hidden">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-black/25 backdrop-blur-md border-b border-white/15 px-3 sm:px-6 py-2.5 sm:py-3">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center space-x-1.5 text-xs font-bold text-slate-300 hover:text-amber-400 cursor-pointer transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Back to Home</span>
          </button>

          <div className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-300 text-[10px] sm:text-[11px] font-black uppercase tracking-wider whitespace-nowrap sm:order-3">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Squad Selection Showdown</span>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto sm:ml-auto sm:order-2">
            {teams.length > 0 && (
              <select
                value={selectedIdx}
                onChange={(e) => setSelectedIdx(Number(e.target.value))}
                aria-label="Select team"
                className="flex-1 sm:flex-none min-w-0 px-2.5 py-1.5 sm:py-1 rounded-full bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-bold cursor-pointer focus:outline-none focus:border-amber-400 truncate"
              >
                {teams.map((t, idx) => (
                  <option key={t.id} value={idx} className="bg-[#0B0F17] text-slate-100">
                    {t.name}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => setIsPurseModalOpen(true)}
              className="shrink-0 inline-flex items-center space-x-1 px-2.5 py-1.5 sm:py-1 rounded-full bg-gradient-to-r from-[#3B0099] via-[#A016A8] to-[#FF8A65] text-white text-[11px] font-bold cursor-pointer transition-opacity hover:opacity-90 whitespace-nowrap shadow-xs"
            >
              <Wallet className="w-3 h-3" />
              <span>Purse</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadLedPoster}
              disabled={!currentTeam}
              className="shrink-0 inline-flex items-center space-x-1 px-2.5 py-1.5 sm:py-1 rounded-full bg-emerald-600/80 hover:bg-emerald-500 border border-emerald-400/50 text-white text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap disabled:opacity-50"
              title="Download 12×10 LED Poster"
            >
              <Download className="w-3 h-3" />
              <span className="hidden sm:inline">Download 12×10</span>
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="shrink-0 inline-flex items-center space-x-1 px-2.5 py-1.5 sm:py-1 rounded-full bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap"
              title={isFullscreen ? 'Exit Full Screen' : 'Full Screen'}
            >
              {isFullscreen ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
              <span className="hidden sm:inline">{isFullscreen ? 'Exit' : 'Full Screen'}</span>
            </button>
            <button
              type="button"
              onClick={() => loadTeams(true)}
              disabled={refreshing}
              className="shrink-0 inline-flex items-center space-x-1 px-2.5 py-1.5 sm:py-1 rounded-full bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-bold cursor-pointer transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-3 sm:px-6 py-3 sm:py-4 space-y-3">
        {loading ? (
          <div className="py-24 flex flex-col items-center justify-center text-slate-500 space-y-2">
            <Loader2 className="w-6 h-6 animate-spin text-amber-500" />
            <span className="text-xs font-semibold">Loading squads...</span>
          </div>
        ) : !currentTeam ? (
          <div className="py-24 text-center text-sm text-slate-500">No teams available.</div>
        ) : (
          <>
            {/* Team Switcher */}
            <div className="bg-[#0E1420]/90 backdrop-blur-md rounded-2xl border border-amber-500/25 px-3 py-2 shadow-lg space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handlePrev}
                  className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold cursor-pointer transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Prev</span>
                </button>
                <span className="text-xs font-bold text-amber-300/90">
                  Team {selectedIdx + 1} of {teams.length}
                </span>
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold cursor-pointer transition-colors"
                >
                  <span>Next</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                {teams.map((t, idx) => {
                  const isActive = idx === selectedIdx;
                  const logo = getDriveDirectImageUrl(t.logoUrl || '');
                  const handleDownloadLedPoster = async () => {
                    if (!currentTeam) return;
                    const W = 1800;
                    const H = 1500; // 12:10 ratio
                    const canvas = document.createElement('canvas');
                    canvas.width = W;
                    canvas.height = H;
                    const ctx = canvas.getContext('2d');
                    if (!ctx) return;

                    // 1. Season 9 Gradient Background
                    const grad = ctx.createLinearGradient(0, H, W, 0);
                    grad.addColorStop(0, '#3B0099');
                    grad.addColorStop(0.5, '#A016A8');
                    grad.addColorStop(1, '#FF8A65');
                    ctx.fillStyle = grad;
                    ctx.fillRect(0, 0, W, H);

                    const cx = W / 2;
                    const cy = H / 2;

                    // 2. Orbit Ring
                    ctx.save();
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
                    ctx.lineWidth = 3;
                    ctx.beginPath();
                    ctx.ellipse(cx, cy, 480, 440, 0, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.restore();

                    // 3. Center Team Logo (from local /team-logos/<Team Name>.png, with initials fallback)
                    const localLogoUrl = `/team-logos/${encodeURIComponent(currentTeam.name)}.png`;
                    const logoSize = 210;
                    const logoX = cx - logoSize / 2;
                    const logoY = cy - 175;
                    let logoDrawn = false;
                    try {
                      const img = new Image();
                      await new Promise<void>((resolve) => {
                        img.onload = () => resolve();
                        img.onerror = () => resolve();
                        img.src = localLogoUrl;
                      });
                      if (img.naturalWidth > 0) {
                        ctx.save();
                        ctx.beginPath();
                        ctx.roundRect(logoX, logoY, logoSize, logoSize, 36);
                        ctx.clip();
                        ctx.fillStyle = '#ffffff';
                        ctx.fillRect(logoX, logoY, logoSize, logoSize);
                        ctx.drawImage(img, logoX, logoY, logoSize, logoSize);
                        ctx.restore();
                        logoDrawn = true;
                      }
                    } catch {
                      // ignore logo load failure
                    }
                    if (!logoDrawn) {
                      ctx.save();
                      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
                      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
                      ctx.lineWidth = 4;
                      ctx.beginPath();
                      ctx.roundRect(logoX, logoY, logoSize, logoSize, 36);
                      ctx.fill();
                      ctx.stroke();
                      ctx.fillStyle = '#ffffff';
                      ctx.textAlign = 'center';
                      ctx.textBaseline = 'middle';
                      ctx.font = '900 72px system-ui, -apple-system, sans-serif';
                      ctx.fillText(getInitials(currentTeam.name), cx, logoY + logoSize / 2);
                      ctx.restore();
                    }

                    // 4. Center Team Name & Owner (middle names cropped, 2nd owner on 2nd line)
                    ctx.textAlign = 'center';
                    ctx.fillStyle = '#ffffff';
                    ctx.font = '900 52px system-ui, -apple-system, sans-serif';
                    ctx.fillText(currentTeam.name, cx, cy + 95);

                    const ownersList = [(currentTeam as any).owner1Name, (currentTeam as any).owner2Name]
                      .filter(Boolean)
                      .map((n: string) => formatCompactName(n));
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
                    ctx.font = '600 24px system-ui, -apple-system, sans-serif';
                    if (ownersList.length === 0) {
                      ctx.fillText('Owner: TBA', cx, cy + 138);
                    } else if (ownersList.length === 1) {
                      ctx.fillText(`Owner: ${ownersList[0]}`, cx, cy + 138);
                    } else {
                      ctx.fillText(`Owner: ${ownersList[0]} &`, cx, cy + 136);
                      ctx.fillText(ownersList[1], cx, cy + 166);
                    }

                    // 4a. Purse & Players pill in downloaded image
                    const totalPurseCanvas = Number((currentTeam as any).totalPurse || 900000);
                    const spentCanvas = (currentTeam.players || []).reduce(
                      (sum, p) => sum + Number((p as any).soldPrice || 0),
                      0
                    );
                    const leftCanvas = Math.max(0, totalPurseCanvas - spentCanvas);
                    const pillY = ownersList.length > 1 ? cy + 186 : cy + 160;
                    ctx.save();
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.roundRect(cx - 175, pillY, 350, 38, 19);
                    ctx.fill();
                    ctx.stroke();
                    ctx.fillStyle = '#FFFFFF';
                    ctx.font = '700 18px system-ui, -apple-system, sans-serif';
                    ctx.fillText(
                      `${(currentTeam.players || []).length}/9 Players   •   Left: ${leftCanvas.toLocaleString('en-IN')}`,
                      cx,
                      pillY + 25
                    );
                    ctx.restore();

                    // 4b. Top-Right RPL Logo
                    try {
                      const rplImg = new Image();
                      await new Promise<void>((resolve) => {
                        rplImg.onload = () => resolve();
                        rplImg.onerror = () => resolve();
                        rplImg.src = '/rpl-logo-top-right.png';
                      });
                      if (rplImg.naturalWidth > 0) {
                        const lw = 340;
                        const lh = Math.round((rplImg.naturalHeight / rplImg.naturalWidth) * lw);
                        ctx.drawImage(rplImg, W - lw - 40, 32, lw, lh);
                      }
                    } catch {
                      // ignore
                    }

                    // 5. 9 Player Nameplates in a Circle
                    const orderedPlayers = [
                      ...(captain ? [{ player: captain, tag: 'CAPTAIN', bg: '#FACC15', fg: '#0F172A' }] : []),
                      ...(viceCaptain ? [{ player: viceCaptain, tag: 'VICE-CAPTAIN', bg: '#6366F1', fg: '#FFFFFF' }] : []),
                      ...others.map((p) => ({
                        player: p,
                        tag: ((p as any).gender || '').toLowerCase() === 'female' ? 'WOMEN' : '',
                        bg: '#EC4899',
                        fg: '#FFFFFF',
                      })),
                    ];

                    for (let idx = 0; idx < 9; idx++) {
                      const item = orderedPlayers[idx];
                      const angle = (idx / 9) * 2 * Math.PI - Math.PI / 2;
                      const px = cx + Math.cos(angle) * 610;
                      const py = cy + Math.sin(angle) * 490;
                      const bw = 320;
                      const bh = 104;

                      ctx.save();
                      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
                      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
                      ctx.lineWidth = 2;
                      ctx.beginPath();
                      ctx.roundRect(px - bw / 2, py - bh / 2, bw, bh, 22);
                      ctx.fill();
                      ctx.stroke();

                      if (item) {
                        if (item.tag) {
                          ctx.fillStyle = item.bg;
                          ctx.beginPath();
                          ctx.roundRect(px - 62, py - 40, 124, 22, 6);
                          ctx.fill();
                          ctx.fillStyle = item.fg;
                          ctx.font = '900 13px system-ui, -apple-system, sans-serif';
                          ctx.fillText(item.tag, px, py - 24);
                        }
                        ctx.fillStyle = '#FFFFFF';
                        ctx.font = '900 24px system-ui, -apple-system, sans-serif';
                        ctx.fillText(formatCompactName(item.player.name).toUpperCase(), px, py + (item.tag ? 10 : 0));

                        const centre = (item.player as any).center || (item.player as any).centre || '';
                        const sub = [(item.player as any).playingRole || item.player.role || 'Player', centre]
                          .filter(Boolean)
                          .join(' · ');
                        ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
                        ctx.font = '500 17px system-ui, -apple-system, sans-serif';
                        ctx.fillText(sub, px, py + (item.tag ? 36 : 28));
                      } else {
                        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
                        ctx.font = '700 18px system-ui, -apple-system, sans-serif';
                        ctx.fillText('Open Slot', px, py + 6);
                      }
                      ctx.restore();
                    }

                    const link = document.createElement('a');
                    link.download = `${currentTeam.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-12x10.png`;
                    link.href = canvas.toDataURL('image/png');
                    link.click();
                  };

                  return (
                    <button
                      key={t.id}
                      ref={isActive ? activePillRef : null}
                      type="button"
                      onClick={() => setSelectedIdx(idx)}
                      className={`inline-flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border transition-all cursor-pointer shrink-0 ${isActive
                          ? 'bg-gradient-to-r from-[#3B0099] via-[#A016A8] to-[#FF8A65] text-white border-[#FF8A65]/60 shadow-md font-black'
                          : 'bg-slate-900/80 text-slate-300 border-slate-700/80 hover:border-[#A016A8]/60 hover:text-white'
                        }`}
                    >
                      {logo && (
                        <img
                          src={logo}
                          alt={t.name}
                          className="w-5 h-5 rounded-full object-cover bg-white"
                        />
                      )}
                      <span>{t.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Circular Squad Stage */}
            <div className="relative bg-black/25 backdrop-blur-md rounded-3xl border border-white/20 shadow-2xl p-4 sm:p-6">
              {/* Top-Right RPL Logo */}
              <img
                src="/rpl-logo-top-right.png"
                alt="RPL Season 9"
                className="hidden sm:block absolute top-3 right-4 h-24 lg:h-28 w-auto object-contain pointer-events-none z-20 drop-shadow-md"
              />
              {(() => {
                const orderedPlayers = [
                  ...(captain ? [{ player: captain, tag: 'CAPTAIN', cls: 'bg-amber-400 text-slate-950' }] : []),
                  ...(viceCaptain ? [{ player: viceCaptain, tag: 'VICE-CAPTAIN', cls: 'bg-indigo-500 text-white' }] : []),
                  ...others.map((p) => ({
                    player: p,
                    tag: ((p as any).gender || '').toLowerCase() === 'female' ? 'WOMEN' : '',
                    cls: 'bg-pink-500 text-white',
                  })),
                ];

                const totalPurse = Number((currentTeam as any).totalPurse || 900000);
                const spent = (currentTeam.players || []).reduce(
                  (sum, p) => sum + Number((p as any).soldPrice || 0),
                  0
                );
                const left = Math.max(0, totalPurse - spent);

                const handleDownloadLedPoster = async () => {
                  if (!currentTeam) return;
                  const W = 1800;
                  const H = 1500; // 12:10 ratio
                  const canvas = document.createElement('canvas');
                  canvas.width = W;
                  canvas.height = H;
                  const ctx = canvas.getContext('2d');
                  if (!ctx) return;

                  // 1. Season 9 Gradient Background
                  const grad = ctx.createLinearGradient(0, H, W, 0);
                  grad.addColorStop(0, '#3B0099');
                  grad.addColorStop(0.5, '#A016A8');
                  grad.addColorStop(1, '#FF8A65');
                  ctx.fillStyle = grad;
                  ctx.fillRect(0, 0, W, H);

                  const cx = W / 2;
                  const cy = H / 2;

                  // 2. Orbit Ring
                  ctx.save();
                  ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
                  ctx.lineWidth = 3;
                  ctx.beginPath();
                  ctx.ellipse(cx, cy, 480, 440, 0, 0, Math.PI * 2);
                  ctx.stroke();
                  ctx.restore();

                  // 3. Center Team Logo (from local /team-logos/<Team Name>.png, with initials fallback)
                  const localLogoUrl = `/team-logos/${encodeURIComponent(currentTeam.name)}.png`;
                  const logoSize = 210;
                  const logoX = cx - logoSize / 2;
                  const logoY = cy - 175;
                  let logoDrawn = false;
                  try {
                    const img = new Image();
                    await new Promise<void>((resolve) => {
                      img.onload = () => resolve();
                      img.onerror = () => resolve();
                      img.src = localLogoUrl;
                    });
                    if (img.naturalWidth > 0) {
                      ctx.save();
                      ctx.beginPath();
                      ctx.roundRect(logoX, logoY, logoSize, logoSize, 36);
                      ctx.clip();
                      ctx.fillStyle = '#ffffff';
                      ctx.fillRect(logoX, logoY, logoSize, logoSize);
                      ctx.drawImage(img, logoX, logoY, logoSize, logoSize);
                      ctx.restore();
                      logoDrawn = true;
                    }
                  } catch {
                    // ignore logo load failure
                  }
                  if (!logoDrawn) {
                    ctx.save();
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
                    ctx.lineWidth = 4;
                    ctx.beginPath();
                    ctx.roundRect(logoX, logoY, logoSize, logoSize, 36);
                    ctx.fill();
                    ctx.stroke();
                    ctx.fillStyle = '#ffffff';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.font = '900 72px system-ui, -apple-system, sans-serif';
                    ctx.fillText(getInitials(currentTeam.name), cx, logoY + logoSize / 2);
                    ctx.restore();
                  }

                  // 4. Center Team Name & Owner (middle names cropped, 2nd owner on 2nd line)
                  ctx.textAlign = 'center';
                  ctx.fillStyle = '#ffffff';
                  ctx.font = '900 52px system-ui, -apple-system, sans-serif';
                  ctx.fillText(currentTeam.name, cx, cy + 95);

                  const ownersList = [(currentTeam as any).owner1Name, (currentTeam as any).owner2Name]
                    .filter(Boolean)
                    .map((n: string) => formatCompactName(n));
                  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
                  ctx.font = '600 24px system-ui, -apple-system, sans-serif';
                  if (ownersList.length === 0) {
                    ctx.fillText('Owner: TBA', cx, cy + 138);
                  } else if (ownersList.length === 1) {
                    ctx.fillText(`Owner: ${ownersList[0]}`, cx, cy + 138);
                  } else {
                    ctx.fillText(`Owner: ${ownersList[0]} &`, cx, cy + 136);
                    ctx.fillText(ownersList[1], cx, cy + 166);
                  }

                  // 4a. Purse & Players pill in downloaded image
                  const totalPurseCanvas = Number((currentTeam as any).totalPurse || 900000);
                  const spentCanvas = (currentTeam.players || []).reduce(
                    (sum, p) => sum + Number((p as any).soldPrice || 0),
                    0
                  );
                  const leftCanvas = Math.max(0, totalPurseCanvas - spentCanvas);
                  const pillY = ownersList.length > 1 ? cy + 186 : cy + 160;
                  ctx.save();
                  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
                  ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
                  ctx.lineWidth = 2;
                  ctx.beginPath();
                  ctx.roundRect(cx - 175, pillY, 350, 38, 19);
                  ctx.fill();
                  ctx.stroke();
                  ctx.fillStyle = '#FFFFFF';
                  ctx.font = '700 18px system-ui, -apple-system, sans-serif';
                  ctx.fillText(
                    `${(currentTeam.players || []).length}/9 Players   •   Left: ${leftCanvas.toLocaleString('en-IN')}`,
                    cx,
                    pillY + 25
                  );
                  ctx.restore();

                  // 4b. Top-Right RPL Logo
                  try {
                    const rplImg = new Image();
                    await new Promise<void>((resolve) => {
                      rplImg.onload = () => resolve();
                      rplImg.onerror = () => resolve();
                      rplImg.src = '/rpl-logo-top-right.png';
                    });
                    if (rplImg.naturalWidth > 0) {
                      const lw = 340;
                      const lh = Math.round((rplImg.naturalHeight / rplImg.naturalWidth) * lw);
                      ctx.drawImage(rplImg, W - lw - 40, 32, lw, lh);
                    }
                  } catch {
                    // ignore
                  }

                  // 5. 9 Player Nameplates in a Circle
                  const orderedPlayers = [
                    ...(captain ? [{ player: captain, tag: 'CAPTAIN', bg: '#FACC15', fg: '#0F172A' }] : []),
                    ...(viceCaptain ? [{ player: viceCaptain, tag: 'VICE-CAPTAIN', bg: '#6366F1', fg: '#FFFFFF' }] : []),
                    ...others.map((p) => ({
                      player: p,
                      tag: ((p as any).gender || '').toLowerCase() === 'female' ? 'WOMEN' : '',
                      bg: '#EC4899',
                      fg: '#FFFFFF',
                    })),
                  ];

                  for (let idx = 0; idx < 9; idx++) {
                    const item = orderedPlayers[idx];
                    const angle = (idx / 9) * 2 * Math.PI - Math.PI / 2;
                    const px = cx + Math.cos(angle) * 610;
                    const py = cy + Math.sin(angle) * 490;
                    const bw = 320;
                    const bh = 104;

                    ctx.save();
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.roundRect(px - bw / 2, py - bh / 2, bw, bh, 22);
                    ctx.fill();
                    ctx.stroke();

                    if (item) {
                      if (item.tag) {
                        ctx.fillStyle = item.bg;
                        ctx.beginPath();
                        ctx.roundRect(px - 62, py - 40, 124, 22, 6);
                        ctx.fill();
                        ctx.fillStyle = item.fg;
                        ctx.font = '900 13px system-ui, -apple-system, sans-serif';
                        ctx.fillText(item.tag, px, py - 24);
                      }
                      ctx.fillStyle = '#FFFFFF';
                      ctx.font = '900 24px system-ui, -apple-system, sans-serif';
                      ctx.fillText(formatCompactName(item.player.name).toUpperCase(), px, py + (item.tag ? 10 : 0));

                      const centre = (item.player as any).center || (item.player as any).centre || '';
                      const sub = [(item.player as any).playingRole || item.player.role || 'Player', centre]
                        .filter(Boolean)
                        .join(' · ');
                      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
                      ctx.font = '500 17px system-ui, -apple-system, sans-serif';
                      ctx.fillText(sub, px, py + (item.tag ? 36 : 28));
                    } else {
                      ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
                      ctx.font = '700 18px system-ui, -apple-system, sans-serif';
                      ctx.fillText('Open Slot', px, py + 6);
                    }
                    ctx.restore();
                  }

                  const link = document.createElement('a');
                  link.download = `${currentTeam.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-12x10.png`;
                  link.href = canvas.toDataURL('image/png');
                  link.click();
                };

                return (
                  <div className="relative flex flex-col items-center justify-center lg:h-[calc(100vh-195px)] lg:min-h-[500px] lg:max-h-[720px]">
                    {/* Desktop: Circular Orbit */}
                    <div className="hidden lg:flex relative w-full h-full items-center justify-center">
                      {/* Faint Orbit Ring */}
                      <div className="w-[540px] h-[500px] rounded-full border border-white/15 pointer-events-none" />

                      {/* Center Team Logo & Name */}
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
                        {currentTeam.logoUrl ? (
                          <img
                            src={getDriveDirectImageUrl(currentTeam.logoUrl)}
                            alt={currentTeam.name}
                            className="w-36 h-36 rounded-3xl object-cover border-2 border-white/50 shadow-2xl bg-white"
                          />
                        ) : (
                          <div className="w-36 h-36 rounded-3xl bg-white/15 border border-white/40 text-white flex items-center justify-center font-black text-4xl shadow-2xl">
                            {getInitials(currentTeam.name)}
                          </div>
                        )}
                        <h1 className="mt-3 text-3xl font-black text-white tracking-tight drop-shadow">
                          {currentTeam.name}
                        </h1>
                        <div className="text-xs sm:text-sm text-white/85 font-medium mt-1 leading-snug">
                          {(() => {
                            const ownersList = [(currentTeam as any).owner1Name, (currentTeam as any).owner2Name]
                              .filter(Boolean)
                              .map((n: string) => formatCompactName(n));
                            if (ownersList.length === 0) {
                              return <div>Owner: <span className="font-bold text-white">TBA</span></div>;
                            }
                            if (ownersList.length === 1) {
                              return <div>Owner: <span className="font-bold text-white">{ownersList[0]}</span></div>;
                            }
                            return (
                              <>
                                <div>Owner: <span className="font-bold text-white">{ownersList[0]} &amp;</span></div>
                                <div className="font-bold text-white">{ownersList[1]}</div>
                              </>
                            );
                          })()}
                        </div>
                        <div className="mt-2 inline-flex items-center gap-3 px-3 py-1 rounded-full bg-black/35 border border-white/15 text-[11px] font-bold">
                          <span>{(currentTeam.players || []).length}/9 Players</span>
                          <span className="text-emerald-300">Left: {left.toLocaleString('en-IN')}</span>
                        </div>
                      </div>

                      {/* 9 Player Name Pills in a Circle */}
                      {Array.from({ length: 9 }).map((_, idx) => {
                        const item = orderedPlayers[idx];
                        const angle = (idx / 9) * 2 * Math.PI - Math.PI / 2;
                        const rx = 360;
                        const ry = 245;
                        const x = Math.cos(angle) * rx;
                        const y = Math.sin(angle) * ry;
                        const centre = item ? ((item.player as any).center || (item.player as any).centre || '') : '';

                        const handleDownloadLedPoster = async () => {
                          if (!currentTeam) return;
                          const W = 1800;
                          const H = 1500; // 12:10 ratio
                          const canvas = document.createElement('canvas');
                          canvas.width = W;
                          canvas.height = H;
                          const ctx = canvas.getContext('2d');
                          if (!ctx) return;

                          // 1. Season 9 Gradient Background
                          const grad = ctx.createLinearGradient(0, H, W, 0);
                          grad.addColorStop(0, '#3B0099');
                          grad.addColorStop(0.5, '#A016A8');
                          grad.addColorStop(1, '#FF8A65');
                          ctx.fillStyle = grad;
                          ctx.fillRect(0, 0, W, H);

                          const cx = W / 2;
                          const cy = H / 2;

                          // 2. Orbit Ring
                          ctx.save();
                          ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
                          ctx.lineWidth = 3;
                          ctx.beginPath();
                          ctx.ellipse(cx, cy, 480, 440, 0, 0, Math.PI * 2);
                          ctx.stroke();
                          ctx.restore();

                          // 3. Center Team Logo (from local /team-logos/<Team Name>.png, with initials fallback)
                          const localLogoUrl = `/team-logos/${encodeURIComponent(currentTeam.name)}.png`;
                          const logoSize = 210;
                          const logoX = cx - logoSize / 2;
                          const logoY = cy - 175;
                          let logoDrawn = false;
                          try {
                            const img = new Image();
                            await new Promise<void>((resolve) => {
                              img.onload = () => resolve();
                              img.onerror = () => resolve();
                              img.src = localLogoUrl;
                            });
                            if (img.naturalWidth > 0) {
                              ctx.save();
                              ctx.beginPath();
                              ctx.roundRect(logoX, logoY, logoSize, logoSize, 36);
                              ctx.clip();
                              ctx.fillStyle = '#ffffff';
                              ctx.fillRect(logoX, logoY, logoSize, logoSize);
                              ctx.drawImage(img, logoX, logoY, logoSize, logoSize);
                              ctx.restore();
                              logoDrawn = true;
                            }
                          } catch {
                            // ignore logo load failure
                          }
                          if (!logoDrawn) {
                            ctx.save();
                            ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
                            ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
                            ctx.lineWidth = 4;
                            ctx.beginPath();
                            ctx.roundRect(logoX, logoY, logoSize, logoSize, 36);
                            ctx.fill();
                            ctx.stroke();
                            ctx.fillStyle = '#ffffff';
                            ctx.textAlign = 'center';
                            ctx.textBaseline = 'middle';
                            ctx.font = '900 72px system-ui, -apple-system, sans-serif';
                            ctx.fillText(getInitials(currentTeam.name), cx, logoY + logoSize / 2);
                            ctx.restore();
                          }

                          // 4. Center Team Name & Owner (middle names cropped, 2nd owner on 2nd line)
                          ctx.textAlign = 'center';
                          ctx.fillStyle = '#ffffff';
                          ctx.font = '900 52px system-ui, -apple-system, sans-serif';
                          ctx.fillText(currentTeam.name, cx, cy + 95);

                          const ownersList = [(currentTeam as any).owner1Name, (currentTeam as any).owner2Name]
                            .filter(Boolean)
                            .map((n: string) => formatCompactName(n));
                          ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
                          ctx.font = '600 24px system-ui, -apple-system, sans-serif';
                          if (ownersList.length === 0) {
                            ctx.fillText('Owner: TBA', cx, cy + 138);
                          } else if (ownersList.length === 1) {
                            ctx.fillText(`Owner: ${ownersList[0]}`, cx, cy + 138);
                          } else {
                            ctx.fillText(`Owner: ${ownersList[0]} &`, cx, cy + 136);
                            ctx.fillText(ownersList[1], cx, cy + 166);
                          }

                          // 4a. Purse & Players pill in downloaded image
                          const totalPurseCanvas = Number((currentTeam as any).totalPurse || 900000);
                          const spentCanvas = (currentTeam.players || []).reduce(
                            (sum, p) => sum + Number((p as any).soldPrice || 0),
                            0
                          );
                          const leftCanvas = Math.max(0, totalPurseCanvas - spentCanvas);
                          const pillY = ownersList.length > 1 ? cy + 186 : cy + 160;
                          ctx.save();
                          ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
                          ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
                          ctx.lineWidth = 2;
                          ctx.beginPath();
                          ctx.roundRect(cx - 175, pillY, 350, 38, 19);
                          ctx.fill();
                          ctx.stroke();
                          ctx.fillStyle = '#FFFFFF';
                          ctx.font = '700 18px system-ui, -apple-system, sans-serif';
                          ctx.fillText(
                            `${(currentTeam.players || []).length}/9 Players   •   Left: ${leftCanvas.toLocaleString('en-IN')}`,
                            cx,
                            pillY + 25
                          );
                          ctx.restore();

                          // 4b. Top-Right RPL Logo
                          try {
                            const rplImg = new Image();
                            await new Promise<void>((resolve) => {
                              rplImg.onload = () => resolve();
                              rplImg.onerror = () => resolve();
                              rplImg.src = '/rpl-logo-top-right.png';
                            });
                            if (rplImg.naturalWidth > 0) {
                              const lw = 340;
                              const lh = Math.round((rplImg.naturalHeight / rplImg.naturalWidth) * lw);
                              ctx.drawImage(rplImg, W - lw - 40, 32, lw, lh);
                            }
                          } catch {
                            // ignore
                          }

                          // 5. 9 Player Nameplates in a Circle
                          const orderedPlayers = [
                            ...(captain ? [{ player: captain, tag: 'CAPTAIN', bg: '#FACC15', fg: '#0F172A' }] : []),
                            ...(viceCaptain ? [{ player: viceCaptain, tag: 'VICE-CAPTAIN', bg: '#6366F1', fg: '#FFFFFF' }] : []),
                            ...others.map((p) => ({
                              player: p,
                              tag: ((p as any).gender || '').toLowerCase() === 'female' ? 'WOMEN' : '',
                              bg: '#EC4899',
                              fg: '#FFFFFF',
                            })),
                          ];

                          for (let idx = 0; idx < 9; idx++) {
                            const item = orderedPlayers[idx];
                            const angle = (idx / 9) * 2 * Math.PI - Math.PI / 2;
                            const px = cx + Math.cos(angle) * 610;
                            const py = cy + Math.sin(angle) * 490;
                            const bw = 320;
                            const bh = 104;

                            ctx.save();
                            ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
                            ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
                            ctx.lineWidth = 2;
                            ctx.beginPath();
                            ctx.roundRect(px - bw / 2, py - bh / 2, bw, bh, 22);
                            ctx.fill();
                            ctx.stroke();

                            if (item) {
                              if (item.tag) {
                                ctx.fillStyle = item.bg;
                                ctx.beginPath();
                                ctx.roundRect(px - 62, py - 40, 124, 22, 6);
                                ctx.fill();
                                ctx.fillStyle = item.fg;
                                ctx.font = '900 13px system-ui, -apple-system, sans-serif';
                                ctx.fillText(item.tag, px, py - 24);
                              }
                              ctx.fillStyle = '#FFFFFF';
                              ctx.font = '900 24px system-ui, -apple-system, sans-serif';
                              ctx.fillText(formatCompactName(item.player.name).toUpperCase(), px, py + (item.tag ? 10 : 0));

                              const centre = (item.player as any).center || (item.player as any).centre || '';
                              const sub = [(item.player as any).playingRole || item.player.role || 'Player', centre]
                                .filter(Boolean)
                                .join(' · ');
                              ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
                              ctx.font = '500 17px system-ui, -apple-system, sans-serif';
                              ctx.fillText(sub, px, py + (item.tag ? 36 : 28));
                            } else {
                              ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
                              ctx.font = '700 18px system-ui, -apple-system, sans-serif';
                              ctx.fillText('Open Slot', px, py + 6);
                            }
                            ctx.restore();
                          }

                          const link = document.createElement('a');
                          link.download = `${currentTeam.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-12x10.png`;
                          link.href = canvas.toDataURL('image/png');
                          link.click();
                        };

                        return (
                          <div
                            key={item ? item.player.id : `empty-${idx}`}
                            style={{ transform: `translate(${x}px, ${y}px)` }}
                            className="absolute w-52 rounded-2xl border border-white/25 bg-black/45 backdrop-blur-md px-4 py-2.5 text-center shadow-lg"
                          >
                            {item ? (
                              <>
                                {item.tag && (
                                  <span className={`inline-block px-2 py-0.5 rounded text-[9px] font-black uppercase mb-0.5 ${item.cls}`}>
                                    {item.tag}
                                  </span>
                                )}
                                <div className="font-black text-sm text-white uppercase tracking-tight truncate">
                                  {formatCompactName(item.player.name)}
                                </div>
                                <div className="text-[11px] text-white/75 truncate">
                                  {[(item.player as any).playingRole || item.player.role || 'Player', centre].filter(Boolean).join(' · ')}
                                </div>
                              </>
                            ) : (
                              <div className="text-[11px] font-bold text-white/40 py-1">
                                Open Slot
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Mobile/Tablet: Center Team + 3x3 Name Grid */}
                    <div className="flex lg:hidden flex-col items-center w-full space-y-4">
                      <div className="flex flex-col items-center text-center">
                        {currentTeam.logoUrl ? (
                          <img
                            src={getDriveDirectImageUrl(currentTeam.logoUrl)}
                            alt={currentTeam.name}
                            className="w-20 h-20 rounded-2xl object-cover border-2 border-white/50 shadow-xl bg-white"
                          />
                        ) : (
                          <div className="w-20 h-20 rounded-2xl bg-white/15 border border-white/40 text-white flex items-center justify-center font-black text-2xl">
                            {getInitials(currentTeam.name)}
                          </div>
                        )}
                        <h1 className="mt-2 text-lg font-black text-white">{currentTeam.name}</h1>
                        <p className="text-xs text-white/80">
                          {[(currentTeam as any).owner1Name, (currentTeam as any).owner2Name]
                            .filter(Boolean)
                            .map((n: string) => formatCompactName(n))
                            .join(' & ') || 'TBA'}
                        </p>
                        <div className="mt-2 inline-flex items-center gap-3 px-3 py-1 rounded-full bg-black/35 border border-white/15 text-[11px] font-bold">
                          <span>{(currentTeam.players || []).length}/9 Players</span>
                          <span className="text-emerald-300">Left: {left.toLocaleString('en-IN')}</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 w-full">
                        {Array.from({ length: 9 }).map((_, idx) => {
                          const item = orderedPlayers[idx];
                          const handleDownloadLedPoster = async () => {
                            if (!currentTeam) return;
                            const W = 1800;
                            const H = 1500; // 12:10 ratio
                            const canvas = document.createElement('canvas');
                            canvas.width = W;
                            canvas.height = H;
                            const ctx = canvas.getContext('2d');
                            if (!ctx) return;

                            // 1. Season 9 Gradient Background
                            const grad = ctx.createLinearGradient(0, H, W, 0);
                            grad.addColorStop(0, '#3B0099');
                            grad.addColorStop(0.5, '#A016A8');
                            grad.addColorStop(1, '#FF8A65');
                            ctx.fillStyle = grad;
                            ctx.fillRect(0, 0, W, H);

                            const cx = W / 2;
                            const cy = H / 2;

                            // 2. Orbit Ring
                            ctx.save();
                            ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
                            ctx.lineWidth = 3;
                            ctx.beginPath();
                            ctx.ellipse(cx, cy, 480, 440, 0, 0, Math.PI * 2);
                            ctx.stroke();
                            ctx.restore();

                            // 3. Center Team Logo (from local /team-logos/<Team Name>.png, with initials fallback)
                            const localLogoUrl = `/team-logos/${encodeURIComponent(currentTeam.name)}.png`;
                            const logoSize = 210;
                            const logoX = cx - logoSize / 2;
                            const logoY = cy - 175;
                            let logoDrawn = false;
                            try {
                              const img = new Image();
                              await new Promise<void>((resolve) => {
                                img.onload = () => resolve();
                                img.onerror = () => resolve();
                                img.src = localLogoUrl;
                              });
                              if (img.naturalWidth > 0) {
                                ctx.save();
                                ctx.beginPath();
                                ctx.roundRect(logoX, logoY, logoSize, logoSize, 36);
                                ctx.clip();
                                ctx.fillStyle = '#ffffff';
                                ctx.fillRect(logoX, logoY, logoSize, logoSize);
                                ctx.drawImage(img, logoX, logoY, logoSize, logoSize);
                                ctx.restore();
                                logoDrawn = true;
                              }
                            } catch {
                              // ignore logo load failure
                            }
                            if (!logoDrawn) {
                              ctx.save();
                              ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
                              ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
                              ctx.lineWidth = 4;
                              ctx.beginPath();
                              ctx.roundRect(logoX, logoY, logoSize, logoSize, 36);
                              ctx.fill();
                              ctx.stroke();
                              ctx.fillStyle = '#ffffff';
                              ctx.textAlign = 'center';
                              ctx.textBaseline = 'middle';
                              ctx.font = '900 72px system-ui, -apple-system, sans-serif';
                              ctx.fillText(getInitials(currentTeam.name), cx, logoY + logoSize / 2);
                              ctx.restore();
                            }

                            // 4. Center Team Name & Owner (middle names cropped, 2nd owner on 2nd line)
                            ctx.textAlign = 'center';
                            ctx.fillStyle = '#ffffff';
                            ctx.font = '900 52px system-ui, -apple-system, sans-serif';
                            ctx.fillText(currentTeam.name, cx, cy + 95);

                            const ownersList = [(currentTeam as any).owner1Name, (currentTeam as any).owner2Name]
                              .filter(Boolean)
                              .map((n: string) => formatCompactName(n));
                            ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
                            ctx.font = '600 24px system-ui, -apple-system, sans-serif';
                            if (ownersList.length === 0) {
                              ctx.fillText('Owner: TBA', cx, cy + 138);
                            } else if (ownersList.length === 1) {
                              ctx.fillText(`Owner: ${ownersList[0]}`, cx, cy + 138);
                            } else {
                              ctx.fillText(`Owner: ${ownersList[0]} &`, cx, cy + 136);
                              ctx.fillText(ownersList[1], cx, cy + 166);
                            }

                            // 4a. Purse & Players pill in downloaded image
                            const totalPurseCanvas = Number((currentTeam as any).totalPurse || 900000);
                            const spentCanvas = (currentTeam.players || []).reduce(
                              (sum, p) => sum + Number((p as any).soldPrice || 0),
                              0
                            );
                            const leftCanvas = Math.max(0, totalPurseCanvas - spentCanvas);
                            const pillY = ownersList.length > 1 ? cy + 186 : cy + 160;
                            ctx.save();
                            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
                            ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
                            ctx.lineWidth = 2;
                            ctx.beginPath();
                            ctx.roundRect(cx - 175, pillY, 350, 38, 19);
                            ctx.fill();
                            ctx.stroke();
                            ctx.fillStyle = '#FFFFFF';
                            ctx.font = '700 18px system-ui, -apple-system, sans-serif';
                            ctx.fillText(
                              `${(currentTeam.players || []).length}/9 Players   •   Left: ${leftCanvas.toLocaleString('en-IN')}`,
                              cx,
                              pillY + 25
                            );
                            ctx.restore();

                            // 4b. Top-Right RPL Logo
                            try {
                              const rplImg = new Image();
                              await new Promise<void>((resolve) => {
                                rplImg.onload = () => resolve();
                                rplImg.onerror = () => resolve();
                                rplImg.src = '/rpl-logo-top-right.png';
                              });
                              if (rplImg.naturalWidth > 0) {
                                const lw = 340;
                                const lh = Math.round((rplImg.naturalHeight / rplImg.naturalWidth) * lw);
                                ctx.drawImage(rplImg, W - lw - 40, 32, lw, lh);
                              }
                            } catch {
                              // ignore
                            }

                            // 5. 9 Player Nameplates in a Circle
                            const orderedPlayers = [
                              ...(captain ? [{ player: captain, tag: 'CAPTAIN', bg: '#FACC15', fg: '#0F172A' }] : []),
                              ...(viceCaptain ? [{ player: viceCaptain, tag: 'VICE-CAPTAIN', bg: '#6366F1', fg: '#FFFFFF' }] : []),
                              ...others.map((p) => ({
                                player: p,
                                tag: ((p as any).gender || '').toLowerCase() === 'female' ? 'WOMEN' : '',
                                bg: '#EC4899',
                                fg: '#FFFFFF',
                              })),
                            ];

                            for (let idx = 0; idx < 9; idx++) {
                              const item = orderedPlayers[idx];
                              const angle = (idx / 9) * 2 * Math.PI - Math.PI / 2;
                              const px = cx + Math.cos(angle) * 610;
                              const py = cy + Math.sin(angle) * 490;
                              const bw = 320;
                              const bh = 104;

                              ctx.save();
                              ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
                              ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
                              ctx.lineWidth = 2;
                              ctx.beginPath();
                              ctx.roundRect(px - bw / 2, py - bh / 2, bw, bh, 22);
                              ctx.fill();
                              ctx.stroke();

                              if (item) {
                                if (item.tag) {
                                  ctx.fillStyle = item.bg;
                                  ctx.beginPath();
                                  ctx.roundRect(px - 62, py - 40, 124, 22, 6);
                                  ctx.fill();
                                  ctx.fillStyle = item.fg;
                                  ctx.font = '900 13px system-ui, -apple-system, sans-serif';
                                  ctx.fillText(item.tag, px, py - 24);
                                }
                                ctx.fillStyle = '#FFFFFF';
                                ctx.font = '900 24px system-ui, -apple-system, sans-serif';
                                ctx.fillText(formatCompactName(item.player.name).toUpperCase(), px, py + (item.tag ? 10 : 0));

                                const centre = (item.player as any).center || (item.player as any).centre || '';
                                const sub = [(item.player as any).playingRole || item.player.role || 'Player', centre]
                                  .filter(Boolean)
                                  .join(' · ');
                                ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
                                ctx.font = '500 17px system-ui, -apple-system, sans-serif';
                                ctx.fillText(sub, px, py + (item.tag ? 36 : 28));
                              } else {
                                ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
                                ctx.font = '700 18px system-ui, -apple-system, sans-serif';
                                ctx.fillText('Open Slot', px, py + 6);
                              }
                              ctx.restore();
                            }

                            const link = document.createElement('a');
                            link.download = `${currentTeam.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-12x10.png`;
                            link.href = canvas.toDataURL('image/png');
                            link.click();
                          };

                          return (
                            <div
                              key={item ? item.player.id : `m-empty-${idx}`}
                              className="rounded-xl border border-white/25 bg-black/40 px-3 py-2 text-center"
                            >
                              {item ? (
                                <>
                                  {item.tag && (
                                    <span className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-black uppercase mb-0.5 ${item.cls}`}>
                                      {item.tag}
                                    </span>
                                  )}
                                  <div className="font-bold text-xs text-white truncate">
                                    {formatCompactName(item.player.name)}
                                  </div>
                                  <div className="text-[10px] text-white/70 truncate">
                                    {(item.player as any).playingRole || item.player.role || 'Player'}
                                  </div>
                                </>
                              ) : (
                                <div className="text-[11px] font-bold text-white/40 py-1">Open Slot</div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          </>
        )}
      </main>

      {/* Purse Summary Modal */}
      {isPurseModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={() => setIsPurseModalOpen(false)}
        >
          <div
            className="w-full max-w-4xl max-h-[85vh] bg-[#0B0F17] border border-amber-500/35 rounded-3xl shadow-2xl overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-amber-500/20 bg-[#0E1420] flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Wallet className="w-4 h-4 text-amber-400" />
                <h2 className="text-sm sm:text-base font-black text-white tracking-tight">
                  Team Purse &amp; Slots Summary
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsPurseModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer transition-colors"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-auto flex-1">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-[#121826] text-[10px] uppercase tracking-wider text-amber-300/90 border-b border-amber-500/20">
                  <tr>
                    <th className="py-3 px-4 font-black">Team</th>
                    <th className="py-3 px-3 font-black">Captain</th>
                    <th className="py-3 px-3 font-black text-right">Total Purse</th>
                    <th className="py-3 px-3 font-black text-right">Spent</th>
                    <th className="py-3 px-3 font-black text-right">Remaining</th>
                    <th className="py-3 px-4 font-black text-right">Players Left</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {teams.map((t, idx) => {
                    const players = t.players || [];
                    const cap = players.find((p) => p.isCaptain || /^c(aptain)?$/i.test(p.role || ''));
                    const totalPurse = Number((t as any).totalPurse || 900000);
                    const spent = players.reduce((sum, p) => sum + Number((p as any).soldPrice || 0), 0);
                    const rem = Math.max(0, totalPurse - spent);
                    const playersLeft = Math.max(0, 9 - players.length);
                    const logo = getDriveDirectImageUrl(t.logoUrl || '');
                    const handleDownloadLedPoster = async () => {
                      if (!currentTeam) return;
                      const W = 1800;
                      const H = 1500; // 12:10 ratio
                      const canvas = document.createElement('canvas');
                      canvas.width = W;
                      canvas.height = H;
                      const ctx = canvas.getContext('2d');
                      if (!ctx) return;

                      // 1. Season 9 Gradient Background
                      const grad = ctx.createLinearGradient(0, H, W, 0);
                      grad.addColorStop(0, '#3B0099');
                      grad.addColorStop(0.5, '#A016A8');
                      grad.addColorStop(1, '#FF8A65');
                      ctx.fillStyle = grad;
                      ctx.fillRect(0, 0, W, H);

                      const cx = W / 2;
                      const cy = H / 2;

                      // 2. Orbit Ring
                      ctx.save();
                      ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
                      ctx.lineWidth = 3;
                      ctx.beginPath();
                      ctx.ellipse(cx, cy, 480, 440, 0, 0, Math.PI * 2);
                      ctx.stroke();
                      ctx.restore();

                      // 3. Center Team Logo (from local /team-logos/<Team Name>.png, with initials fallback)
                      const localLogoUrl = `/team-logos/${encodeURIComponent(currentTeam.name)}.png`;
                      const logoSize = 210;
                      const logoX = cx - logoSize / 2;
                      const logoY = cy - 175;
                      let logoDrawn = false;
                      try {
                        const img = new Image();
                        await new Promise<void>((resolve) => {
                          img.onload = () => resolve();
                          img.onerror = () => resolve();
                          img.src = localLogoUrl;
                        });
                        if (img.naturalWidth > 0) {
                          ctx.save();
                          ctx.beginPath();
                          ctx.roundRect(logoX, logoY, logoSize, logoSize, 36);
                          ctx.clip();
                          ctx.fillStyle = '#ffffff';
                          ctx.fillRect(logoX, logoY, logoSize, logoSize);
                          ctx.drawImage(img, logoX, logoY, logoSize, logoSize);
                          ctx.restore();
                          logoDrawn = true;
                        }
                      } catch {
                        // ignore logo load failure
                      }
                      if (!logoDrawn) {
                        ctx.save();
                        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
                        ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
                        ctx.lineWidth = 4;
                        ctx.beginPath();
                        ctx.roundRect(logoX, logoY, logoSize, logoSize, 36);
                        ctx.fill();
                        ctx.stroke();
                        ctx.fillStyle = '#ffffff';
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.font = '900 72px system-ui, -apple-system, sans-serif';
                        ctx.fillText(getInitials(currentTeam.name), cx, logoY + logoSize / 2);
                        ctx.restore();
                      }

                      // 4. Center Team Name & Owner (middle names cropped, 2nd owner on 2nd line)
                      ctx.textAlign = 'center';
                      ctx.fillStyle = '#ffffff';
                      ctx.font = '900 52px system-ui, -apple-system, sans-serif';
                      ctx.fillText(currentTeam.name, cx, cy + 95);

                      const ownersList = [(currentTeam as any).owner1Name, (currentTeam as any).owner2Name]
                        .filter(Boolean)
                        .map((n: string) => formatCompactName(n));
                      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
                      ctx.font = '600 24px system-ui, -apple-system, sans-serif';
                      if (ownersList.length === 0) {
                        ctx.fillText('Owner: TBA', cx, cy + 138);
                      } else if (ownersList.length === 1) {
                        ctx.fillText(`Owner: ${ownersList[0]}`, cx, cy + 138);
                      } else {
                        ctx.fillText(`Owner: ${ownersList[0]} &`, cx, cy + 136);
                        ctx.fillText(ownersList[1], cx, cy + 166);
                      }

                      // 4a. Purse & Players pill in downloaded image
                      const totalPurseCanvas = Number((currentTeam as any).totalPurse || 900000);
                      const spentCanvas = (currentTeam.players || []).reduce(
                        (sum, p) => sum + Number((p as any).soldPrice || 0),
                        0
                      );
                      const leftCanvas = Math.max(0, totalPurseCanvas - spentCanvas);
                      const pillY = ownersList.length > 1 ? cy + 186 : cy + 160;
                      ctx.save();
                      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
                      ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
                      ctx.lineWidth = 2;
                      ctx.beginPath();
                      ctx.roundRect(cx - 175, pillY, 350, 38, 19);
                      ctx.fill();
                      ctx.stroke();
                      ctx.fillStyle = '#FFFFFF';
                      ctx.font = '700 18px system-ui, -apple-system, sans-serif';
                      ctx.fillText(
                        `${(currentTeam.players || []).length}/9 Players   •   Left: ${leftCanvas.toLocaleString('en-IN')}`,
                        cx,
                        pillY + 25
                      );
                      ctx.restore();

                      // 4b. Top-Right RPL Logo
                      try {
                        const rplImg = new Image();
                        await new Promise<void>((resolve) => {
                          rplImg.onload = () => resolve();
                          rplImg.onerror = () => resolve();
                          rplImg.src = '/rpl-logo-top-right.png';
                        });
                        if (rplImg.naturalWidth > 0) {
                          const lw = 340;
                          const lh = Math.round((rplImg.naturalHeight / rplImg.naturalWidth) * lw);
                          ctx.drawImage(rplImg, W - lw - 40, 32, lw, lh);
                        }
                      } catch {
                        // ignore
                      }

                      // 5. 9 Player Nameplates in a Circle
                      const orderedPlayers = [
                        ...(captain ? [{ player: captain, tag: 'CAPTAIN', bg: '#FACC15', fg: '#0F172A' }] : []),
                        ...(viceCaptain ? [{ player: viceCaptain, tag: 'VICE-CAPTAIN', bg: '#6366F1', fg: '#FFFFFF' }] : []),
                        ...others.map((p) => ({
                          player: p,
                          tag: ((p as any).gender || '').toLowerCase() === 'female' ? 'WOMEN' : '',
                          bg: '#EC4899',
                          fg: '#FFFFFF',
                        })),
                      ];

                      for (let idx = 0; idx < 9; idx++) {
                        const item = orderedPlayers[idx];
                        const angle = (idx / 9) * 2 * Math.PI - Math.PI / 2;
                        const px = cx + Math.cos(angle) * 610;
                        const py = cy + Math.sin(angle) * 490;
                        const bw = 320;
                        const bh = 104;

                        ctx.save();
                        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
                        ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
                        ctx.lineWidth = 2;
                        ctx.beginPath();
                        ctx.roundRect(px - bw / 2, py - bh / 2, bw, bh, 22);
                        ctx.fill();
                        ctx.stroke();

                        if (item) {
                          if (item.tag) {
                            ctx.fillStyle = item.bg;
                            ctx.beginPath();
                            ctx.roundRect(px - 62, py - 40, 124, 22, 6);
                            ctx.fill();
                            ctx.fillStyle = item.fg;
                            ctx.font = '900 13px system-ui, -apple-system, sans-serif';
                            ctx.fillText(item.tag, px, py - 24);
                          }
                          ctx.fillStyle = '#FFFFFF';
                          ctx.font = '900 24px system-ui, -apple-system, sans-serif';
                          ctx.fillText(formatCompactName(item.player.name).toUpperCase(), px, py + (item.tag ? 10 : 0));

                          const centre = (item.player as any).center || (item.player as any).centre || '';
                          const sub = [(item.player as any).playingRole || item.player.role || 'Player', centre]
                            .filter(Boolean)
                            .join(' · ');
                          ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
                          ctx.font = '500 17px system-ui, -apple-system, sans-serif';
                          ctx.fillText(sub, px, py + (item.tag ? 36 : 28));
                        } else {
                          ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
                          ctx.font = '700 18px system-ui, -apple-system, sans-serif';
                          ctx.fillText('Open Slot', px, py + 6);
                        }
                        ctx.restore();
                      }

                      const link = document.createElement('a');
                      link.download = `${currentTeam.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-12x10.png`;
                      link.href = canvas.toDataURL('image/png');
                      link.click();
                    };

                    return (
                      <tr
                        key={t.id}
                        className={`hover:bg-amber-500/10 transition-colors ${idx === selectedIdx ? 'bg-amber-500/10' : ''
                          }`}
                      >
                        <td className="py-2.5 px-4">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedIdx(idx);
                              setIsPurseModalOpen(false);
                            }}
                            className="inline-flex items-center space-x-2 text-left font-bold text-white hover:text-amber-300 cursor-pointer"
                          >
                            {logo && (
                              <img
                                src={logo}
                                alt={t.name}
                                className="w-5 h-5 rounded-full object-cover bg-white shrink-0"
                              />
                            )}
                            <span className="underline decoration-amber-500/40 underline-offset-2">
                              {t.name}
                            </span>
                          </button>
                        </td>
                        <td className="py-2.5 px-3 text-slate-300 font-medium">
                          {cap?.name ? formatCompactName(cap.name) : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-300">
                          {totalPurse.toLocaleString('en-IN')}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-amber-300 font-bold">
                          {spent.toLocaleString('en-IN')}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-emerald-400 font-bold">
                          {rem.toLocaleString('en-IN')}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-200">
                          {playersLeft}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
