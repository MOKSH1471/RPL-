import React, { useState } from 'react';
import {
  X,
  CheckCircle2,
  XCircle,
  ExternalLink,
  MessageCircle,
  Edit3,
  Save,
  Calendar,
  Phone,
  Mail,
  MapPin,
  Shirt,
  User,
  Clock,
  ShieldCheck,
  FileText,
  AlertCircle,
  Sparkles,
  Loader2,
  Eye,
  EyeOff,
  Archive,
  Ticket,
  MessageSquare,
} from 'lucide-react';
import { updateRegistration, updatePaymentStatus, toggleArchiveRegistration } from '@/lib/api';
import { getDriveDirectImageUrl } from '@/lib/exportUtils';
import { formatDateTimeIST, calculateAge } from '@/lib/dateUtils';
import { useEscapeKey } from '@/lib/useEscapeKey';
import { normalizeCentreName } from '@/lib/centreUtils';
import { PRESET_PLAYER_TAGS, getPlayerTags, getTagBadgeClass } from '@/lib/tagUtils';
import { getHistoricalCricketStats } from '@/lib/cricketStatsUtils';


interface PlayerDetailModalProps {
  player: any;
  availableTags?: string[];
  onClose: () => void;
  onRefresh: () => void;
}

export function PlayerDetailModal({ player, availableTags, onClose, onRefresh }: PlayerDetailModalProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const gen = player.general_details || {};
  const sportAns = player.sport_answers || {};

  const selectedSportsList: string[] =
    (Array.isArray(gen.selectedSports) && gen.selectedSports.length > 0)
      ? gen.selectedSports
      : Object.keys(sportAns).length > 0
        ? Object.keys(sportAns)
        : [player.sport_id || 'cricket'];
  const isSpectator = player.registrationType === 'spectator' || gen.registrationType === 'spectator' || selectedSportsList.includes('spectator') || player.sport_id === 'spectator';
  const hasStay = gen.spectatorOption === 'with-stay' || gen.accommodationRequired === 'Yes';
  const hasTshirt = gen.spectatorTshirt === 'Yes' || gen.extraTshirt === 'Yes';

  const spectatorDatesList: string[] = Array.isArray(gen.spectatorDates) && gen.spectatorDates.length > 0
    ? gen.spectatorDates
    : Array.isArray(gen.spectatorDays) && gen.spectatorDays.length > 0
      ? gen.spectatorDays
      : (hasStay
        ? ['2026-12-25', '2026-12-26', '2026-12-27']
        : (gen.checkInDate && gen.checkOutDate
          ? (gen.checkInDate === gen.checkOutDate ? [gen.checkInDate] : ((gen.checkInDate === '2026-12-25' && gen.checkOutDate === '2026-12-27') ? ['2026-12-25', '2026-12-26', '2026-12-27'] : [gen.checkInDate, gen.checkOutDate]))
          : ['2026-12-25']));
  const spectatorDayCount = Math.max(1, spectatorDatesList.length);
  const isSpectatorAll3Days = isSpectator && (hasStay || spectatorDatesList.length >= 3);
  const spectatorDayFee = gen.spectatorOption === 'single-day' ? 1100 : spectatorDayCount * 720;
  const spectatorCalculatedFee = (hasStay ? 3000 : spectatorDayFee) + (hasTshirt ? 500 : 0);

  const calculatedSportsCount = Math.max(1, selectedSportsList.length);
  const isReturningFamily = gen.existingRplFamily === 'Yes';
  const playerBaseFee = isReturningFamily ? 3600 : 3900;
  const hasCricket = selectedSportsList.some((s: string) => s === 'cricket' || s === 'womens-sports' || s === 'kaccha-pakka');
  const isFootballMultiSport = !isSpectator && selectedSportsList.includes('football') && hasCricket;
  const footballJerseyFee = isFootballMultiSport ? 500 : 0;
  const calculatedFee = player.total_amount || gen.totalAmount || (isSpectator ? spectatorCalculatedFee : (playerBaseFee + footballJerseyFee + ((gen.extraTshirt === 'Yes' || gen.extra_tshirt === 'Yes') ? 500 : 0)));

  const rawReceipts = player.payment_receipt_url || gen.payment_receipt_url || gen.payment_receipt || '';
  const receiptList: string[] = Array.isArray(gen.paymentReceipts) && gen.paymentReceipts.length > 0
    ? gen.paymentReceipts
    : String(rawReceipts).split(',').map((s) => s.trim()).filter(Boolean);

  const rawUtrs = player.payment_utr || gen.payment_utr || '';
  const utrList: string[] = Array.isArray(gen.paymentUtrs) && gen.paymentUtrs.length > 0
    ? gen.paymentUtrs
    : String(rawUtrs).split(',').map((s) => s.trim()).filter(Boolean);

  const formatDateForInput = (d?: any) => {
    if (!d) return '';
    const str = String(d).trim();
    if (str.includes('T')) return str.split('T')[0];
    return str.slice(0, 10);
  };


  // Editable form state
  const [formData, setFormData] = useState({
    full_name: player.full_name || '',
    email: player.email || '',
    mobile: player.mobile || '',
    centre: gen.centre || 'Mumbai',
    gender: gen.gender || 'Male',
    dateOfBirth: gen.dateOfBirth || '',
    tshirtSize: gen.tshirtSize || 'L',
    customJerseyName: gen.customJerseyName || '',
    preferredJerseyNumber: gen.preferredJerseyNumber || '',
    foodPreference: gen.foodPreference || 'Jain',
    accommodationRequired: gen.accommodationRequired || 'No',
    stayingRoomNumber: gen.stayingRoomNumber || '',
    check_in_date: formatDateForInput(player.check_in_date || gen.checkInDate || '2026-12-24'),
    check_out_date: formatDateForInput(player.check_out_date || gen.checkOutDate || '2026-12-26'),
    payment_status: player.payment_status || 'pending',
    payment_utr: player.payment_utr || '',
    comments: gen.comments || gen.additionalNotes || gen.additional_notes || '',
    tags: getPlayerTags(player),
  });
  const [customTagInput, setCustomTagInput] = useState('');

  const isArchived = Boolean(player.is_archived || gen.isArchived);

  const handleToggleArchiveModal = async () => {
    const isCurrentlyArchived = Boolean(player.is_archived || gen.isArchived);
    const confirmMsg = isCurrentlyArchived
      ? `Restore "${player.full_name}" to active status?\n\n• Player will return to active tournament roster\n• Accommodation reservation will be re-processed.`
      : `Archive registration for "${player.full_name}"?\n\n• Player record and payment details will be safely preserved\n• Room bookings and jersey allocations will be released.`;

    if (!window.confirm(confirmMsg)) return;

    try {
      setActionLoading(true);
      await toggleArchiveRegistration(player.id, !isCurrentlyArchived);
      onRefresh();
      onClose();
    } catch (err: any) {
      alert('Failed to update archive status: ' + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleQuickPaymentStatus = async (status: 'approved' | 'rejected' | 'pending') => {
    try {
      setActionLoading(true);
      await updatePaymentStatus(player.id, status);
      onRefresh();
    } catch (err: any) {
      alert('Failed to update status: ' + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveChanges = async () => {
    try {
      setIsSaving(true);
      const updatedGeneral = {
        ...gen,
        centre: formData.centre,
        gender: formData.gender,
        dateOfBirth: formData.dateOfBirth,
        tshirtSize: formData.tshirtSize,
        customJerseyName: formData.customJerseyName,
        preferredJerseyNumber: formData.preferredJerseyNumber,
        foodPreference: formData.foodPreference,
        accommodationRequired: formData.accommodationRequired,
        stayingRoomNumber: formData.accommodationRequired === 'No' ? (formData.stayingRoomNumber?.trim() || null) : null,
        checkInDate: formData.check_in_date || null,
        checkOutDate: formData.check_out_date || null,
        comments: formData.comments?.trim() || null,
        additionalNotes: formData.comments?.trim() || null,
        tags: formData.tags,
      };

      await updateRegistration(player.id, {
        full_name: formData.full_name,
        email: formData.email,
        mobile: formData.mobile,
        payment_status: formData.payment_status,
        payment_utr: formData.payment_utr,
        check_in_date: formData.check_in_date || null,
        check_out_date: formData.check_out_date || null,
        general_details: updatedGeneral,
      });

      setIsEditing(false);
      onRefresh();
    } catch (err: any) {
      alert('Error saving player changes: ' + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  // WhatsApp link generator
  const cleanPhone = (player.mobile || '').replace(/\D/g, '');
  const waPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
  const waMessage = encodeURIComponent(
    `Jai Sadgurudev Vandan! ${player.full_name},\nRegarding your Raj Premier League Season 9 registration (ID: ${player.id.slice(0, 8)})...`
  );
  const waUrl = `https://wa.me/${waPhone}?text=${waMessage}`;

  useEscapeKey(true, onClose);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] my-auto animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >

        {/* Modal Top Header (Mobile-friendly wrapping) */}
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200/80 bg-gradient-to-r from-amber-500/10 via-orange-500/5 to-amber-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-start sm:items-center justify-between gap-2.5 w-full sm:w-auto min-w-0">
            <div className="flex items-center space-x-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-white font-bold shadow-md shadow-amber-500/20 shrink-0">
                <User className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h2 className="text-base sm:text-xl font-extrabold text-slate-900 leading-tight break-words">
                    {player.full_name}
                  </h2>
                  {isSpectator && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-black uppercase tracking-wider bg-indigo-100 text-indigo-800 border border-indigo-300 inline-flex items-center gap-1 whitespace-nowrap">
                      <Ticket className="w-3 h-3 text-indigo-600 shrink-0" />
                      <span>90’s Nostalgia Pass</span>
                    </span>
                  )}
                  {isArchived ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-black uppercase tracking-wider bg-purple-100 text-purple-800 border border-purple-300 whitespace-nowrap">
                      Archived
                    </span>
                  ) : (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-black uppercase tracking-wider whitespace-nowrap ${player.payment_status === 'approved'
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                        : player.payment_status === 'rejected'
                          ? 'bg-rose-100 text-rose-800 border border-rose-300'
                          : player.payment_status === 'waitlist'
                            ? 'bg-orange-100 text-orange-900 border border-orange-300'
                            : 'bg-amber-100 text-amber-800 border border-amber-300'
                        }`}
                    >
                      {player.payment_status || 'pending'}
                    </span>
                  )}
                </div>
                <p className="text-[11px] sm:text-xs text-slate-500 font-mono mt-0.5 truncate">ID: {player.id}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="sm:hidden p-2 rounded-xl text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Archive / Restore Button */}
            <button
              type="button"
              onClick={handleToggleArchiveModal}
              disabled={actionLoading}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 whitespace-nowrap ${isArchived
                ? 'bg-purple-100 hover:bg-purple-200 text-purple-800 border border-purple-300'
                : 'bg-slate-100 hover:bg-purple-50 text-slate-700 hover:text-purple-700'
                }`}
              title={isArchived ? 'Restore player to active status' : 'Archive player and release allocations'}
            >
              {isArchived ? <EyeOff className="w-3.5 h-3.5 text-purple-700 shrink-0" /> : <Eye className="w-3.5 h-3.5 shrink-0" />}
              <span>{isArchived ? 'Restore Active' : 'Archive Player'}</span>
            </button>

            {!isEditing ? (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all flex items-center space-x-1.5 whitespace-nowrap"
              >
                <Edit3 className="w-3.5 h-3.5 shrink-0" />
                <span>Edit Player</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSaveChanges}
                disabled={isSaving}
                className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all flex items-center space-x-1.5 shadow-sm disabled:opacity-50 whitespace-nowrap"
              >
                {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" /> : <Save className="w-3.5 h-3.5 shrink-0" />}
                <span>Save</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="hidden sm:inline-flex p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 sm:space-y-6 text-sm text-slate-700">

          {/* Archived Warning Banner */}
          {isArchived && (
            <div className="p-4 rounded-2xl bg-purple-50 border border-purple-200 flex items-center justify-between gap-3">
              <div className="flex items-center space-x-2 text-purple-900 text-xs font-bold">
                <EyeOff className="w-4 h-4 text-purple-600 shrink-0" />
                <span>This player registration is currently ARCHIVED. Room and jersey allocations have been released.</span>
              </div>
              <button
                type="button"
                onClick={handleToggleArchiveModal}
                disabled={actionLoading}
                className="px-3.5 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-extrabold shadow-sm shrink-0"
              >
                Restore to Active
              </button>
            </div>
          )}

          {/* Action Ribbon: Verification & Quick WhatsApp */}
          <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-50 border border-slate-200/90 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600 whitespace-nowrap">
                Payment Verification:
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={actionLoading || player.payment_status === 'approved'}
                  onClick={() => handleQuickPaymentStatus('approved')}
                  className="px-3 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center space-x-1 transition-all whitespace-nowrap"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Approve</span>
                </button>
                <button
                  type="button"
                  disabled={actionLoading || player.payment_status === 'rejected'}
                  onClick={() => handleQuickPaymentStatus('rejected')}
                  className="px-3 py-1 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold flex items-center space-x-1 transition-all whitespace-nowrap"
                >
                  <XCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>Reject</span>
                </button>
                {player.payment_status === 'waitlist' && (
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() => handleQuickPaymentStatus('pending')}
                    className="px-3 py-1 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-xs font-extrabold flex items-center space-x-1 transition-all shadow-xs whitespace-nowrap"
                  >
                    <span>Promote &amp; Unlock Payment</span>
                  </button>
                )}
                {player.payment_status !== 'pending' && player.payment_status !== 'waitlist' && (
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() => handleQuickPaymentStatus('pending')}
                    className="px-3 py-1 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold transition-all whitespace-nowrap"
                  >
                    Reset Pending
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {player.payment_status === 'pending' && (
                <a
                  href={`https://wa.me/${String(player.mobile || '').replace(/\D/g, '').length === 10 ? '91' + String(player.mobile || '').replace(/\D/g, '') : String(player.mobile || '').replace(/\D/g, '')}?text=${encodeURIComponent(
                    `Jai Sadgurudev Vandan! 🙏\n\nHi ${player.full_name}, your slot for RPL Season 9 is now open! Please click the link below to complete your payment and confirm your pass:\nhttps://www.rpl.events/#/register?mobile=${String(player.mobile || '').replace(/\D/g, '').slice(-10)}`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition-all flex items-center space-x-1.5 shadow-sm"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Send Payment Link</span>
                </a>
              )}
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold transition-all flex items-center space-x-1.5 shadow-sm"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp Player</span>
              </a>
            </div>
          </div>

          {/* Proof Documents Section: Photo & Payment Receipt */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

            {/* Player Photo Card */}
            <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center space-x-1.5">
                  <User className="w-4 h-4 text-amber-600" />
                  <span>Player Photo</span>
                </span>
                {player.player_photo_url && (
                  <a
                    href={player.player_photo_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-bold text-amber-600 hover:text-amber-700 flex items-center space-x-1"
                  >
                    <span>Open Drive</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              {player.player_photo_url ? (
                <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50 flex items-center justify-center min-h-[160px] max-h-56 p-1">
                  <img
                    src={getDriveDirectImageUrl(player.player_photo_url)}
                    alt={player.full_name}
                    referrerPolicy="no-referrer"
                    className="max-h-52 w-full object-contain rounded-lg"
                    onError={(e) => {
                      // If Google Drive blocks embed, display a clean fallback button
                      e.currentTarget.style.display = 'none';
                      const parent = e.currentTarget.parentElement;
                      if (parent && !parent.querySelector('.drive-fallback')) {
                        const fallback = document.createElement('div');
                        fallback.className = 'drive-fallback p-4 text-center space-y-2';
                        fallback.innerHTML = `
                          <p class="text-xs font-bold text-slate-700">Photo Attached on Google Drive</p>
                          <a href="${player.player_photo_url}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center space-x-1 text-xs font-bold text-amber-600 bg-amber-50 px-3 py-1.5 rounded-lg border border-amber-200 hover:bg-amber-100">
                            <span>View Photo in Drive ↗</span>
                          </a>
                        `;
                        parent.appendChild(fallback);
                      }
                    }}
                  />
                </div>
              ) : isSpectator ? (
                <div className="p-6 rounded-xl bg-indigo-50/70 border border-dashed border-indigo-200 text-center text-xs text-indigo-700 space-y-1">
                  <Ticket className="w-5 h-5 mx-auto text-indigo-500" />
                  <p className="font-extrabold">90’s Nostalgia Pass</p>
                  <p className="text-[11px] text-indigo-500">ID Photo & Season Enrollment was not required</p>
                </div>
              ) : (
                <div className="p-8 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-center text-xs text-slate-400">
                  No photo attached
                </div>
              )}
            </div>

            {/* Payment Proof Card (Supports Multi-Receipts & Multi-UTRs for Multi-Sport Returning Players) */}
            <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center space-x-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>Payment Details</span>
                </span>
                {receiptList.length === 1 && (
                  <a
                    href={receiptList[0]}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center space-x-1"
                  >
                    <span>Open Drive</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-amber-900">Expected Fee ({calculatedSportsCount} {calculatedSportsCount === 1 ? 'Sport' : 'Sports'}):</span>
                  <span className="font-mono font-black text-amber-900 bg-amber-100/90 px-2.5 py-0.5 rounded border border-amber-300 text-xs">
                    ₹{Number(calculatedFee).toLocaleString('en-IN')}
                  </span>
                </div>
                <p className="text-[11px] text-amber-800/90 font-medium">
                  {isSpectator
                    ? `${hasStay ? 'With Stay (₹3,000)' : `${spectatorDayCount} Day Pass (₹${spectatorDayFee.toLocaleString('en-IN')})`}${hasTshirt ? ' + T-Shirt (₹500)' : ''}`
                    : `Base ₹${playerBaseFee.toLocaleString('en-IN')} (${isReturningFamily ? 'Returning Family' : 'New'})${footballJerseyFee > 0 ? ' + Football Kit ₹500' : ''}${gen.extraTshirt === 'Yes' || gen.extra_tshirt === 'Yes' ? ' + Extra T-Shirt ₹500' : ''}`}
                </p>
              </div>

              {/* Consolidated Payment & Submission Details */}
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs">
                <div className="space-y-1">
                  <span className="text-[11px] font-semibold text-slate-500 block">Transaction Reference / Gateway ID</span>
                  {utrList.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {utrList.map((utr, idx) => {
                        const isRzp = String(utr).startsWith('pay_');
                        return (
                          <span
                            key={idx}
                            className={`font-mono font-bold px-2 py-0.5 rounded border text-[11px] inline-flex items-center space-x-1 ${isRzp
                              ? 'bg-blue-50 text-blue-900 border-blue-200 font-bold'
                              : 'bg-white text-slate-900 border-slate-200'
                              }`}
                          >
                            {isRzp && <span className="text-amber-500">⚡</span>}
                            {utrList.length > 1 && <span className="text-amber-700 font-extrabold mr-1">#{idx + 1}:</span>}
                            <span>{isRzp ? `Razorpay: ${utr}` : utr}</span>
                          </span>
                        );
                      })}
                    </div>
                  ) : (
                    <span className="font-mono text-slate-400 italic text-[11px]">Not Provided</span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/80 text-[11px]">
                  <div>
                    <span className="text-slate-500 font-semibold block">Payment Method</span>
                    <span className="font-bold text-slate-800">
                      {gen.paymentMethod || (utrList.some((u) => String(u).startsWith('pay_')) ? 'Razorpay' : utrList.length > 0 ? 'Direct / Manual' : 'Not Paid')}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 font-semibold block">Submitted At</span>
                    <span className="font-bold text-slate-800">
                      {player.submitted_at ? formatDateTimeIST(player.submitted_at) : '-'}
                    </span>
                  </div>
                  {gen.razorpay_order_id && (
                    <div className="col-span-2">
                      <span className="text-slate-500 font-semibold block">Razorpay Order ID</span>
                      <span className="font-mono font-semibold text-slate-700 break-all">{gen.razorpay_order_id}</span>
                    </div>
                  )}
                  {gen.cardNo && (
                    <div>
                      <span className="text-slate-500 font-semibold block">Aashray Card No</span>
                      <span className="font-mono font-bold text-slate-800">{gen.cardNo}</span>
                    </div>
                  )}
                  {(gen.promotedAt || gen.promotedBy) && (
                    <div>
                      <span className="text-slate-500 font-semibold block">Waitlist Promoted</span>
                      <span className="font-bold text-emerald-700">
                        {gen.promotedBy ? `By ${gen.promotedBy}` : 'Yes'}
                      </span>
                    </div>
                  )}
                </div>
              </div>


              {/* Multi-Receipt Preview Cards */}
              {receiptList.length > 0 ? (
                <div className={`grid ${receiptList.length > 1 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'} gap-2.5 pt-1`}>
                  {receiptList.map((receiptUrl, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-2 space-y-2 flex flex-col justify-between"
                    >
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                        <span>🧾 Receipt #{idx + 1}</span>
                        <a
                          href={receiptUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-emerald-700 hover:text-emerald-800 flex items-center space-x-1 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 text-[10px]"
                        >
                          <span>Drive ↗</span>
                        </a>
                      </div>

                      <div className="relative rounded-lg overflow-hidden border border-slate-200 bg-white flex items-center justify-center min-h-[120px] max-h-48 p-1">
                        <img
                          src={getDriveDirectImageUrl(receiptUrl)}
                          alt={`Payment Receipt #${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="max-h-44 w-full object-contain rounded-md"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                            const parent = e.currentTarget.parentElement;
                            if (parent && !parent.querySelector('.drive-fallback')) {
                              const fallback = document.createElement('div');
                              fallback.className = 'drive-fallback p-3 text-center space-y-1.5';
                              fallback.innerHTML = `
                                <p class="text-[11px] font-bold text-slate-700">Receipt #${idx + 1} on Drive</p>
                                <a href="${receiptUrl}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center space-x-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 hover:bg-emerald-100">
                                  <span>View in Drive ↗</span>
                                </a>
                              `;
                              parent.appendChild(fallback);
                            }
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          {/* Form Details: View Mode vs Edit Mode */}
          {!isEditing ? (
            <div className="space-y-6">

              {/* Basic & Demographic Info */}
              <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Participant Identity & Logistics
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                  <div>
                    <span className="text-slate-400 font-medium block">Mobile</span>
                    <span className="font-bold text-slate-900">{player.mobile}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-medium block">Email</span>
                    <span className="font-bold text-slate-900 truncate block">{player.email}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-medium block">Centre</span>
                    <span className="font-bold text-slate-900">{normalizeCentreName(gen.centre, 'Mumbai')}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-medium block">Gender</span>
                    <span className="font-bold text-slate-900">{gen.gender || 'Male'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-medium block">DOB</span>
                    <span className="font-bold text-slate-900">
                      {gen.dateOfBirth || '-'}
                      {calculateAge(gen.dateOfBirth) !== null && (
                        <span className="text-slate-500 font-medium ml-1.5">
                          ({calculateAge(gen.dateOfBirth)} yrs)
                        </span>
                      )}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-medium block">Admin Tags</span>
                    {getPlayerTags(player).length > 0 ? (
                      <div className="flex flex-wrap gap-1 mt-0.5">
                        {getPlayerTags(player).map((tag) => (
                          <span
                            key={tag}
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${getTagBadgeClass(tag)}`}
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-slate-400 font-medium italic block mt-0.5">None</span>
                    )}
                  </div>
                  <div>
                    <span className="text-slate-400 font-medium block">
                      {isSpectator ? 'Commemorative T-Shirt' : 'Jersey Size'}
                    </span>
                    {isSpectator ? (
                      gen.spectatorTshirt === 'Yes' || gen.extraTshirt === 'Yes' ? (
                        <div className="flex items-center space-x-1.5 mt-0.5">
                          <span className="font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded font-mono">
                            {gen.tshirtSize || 'L'}
                          </span>
                          <span className="font-bold text-[10px] text-indigo-800 bg-indigo-100 border border-indigo-300 px-1.5 py-0.5 rounded-full">
                            +₹500 T-Shirt
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400 font-medium italic block mt-0.5">No T-Shirt Requested</span>
                      )
                    ) : (
                      <div className="flex items-center space-x-1.5 mt-0.5">
                        <span className="font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded font-mono">
                          {gen.tshirtSize || 'L'}
                        </span>
                        {isFootballMultiSport && (
                          <span className="font-bold text-[10px] text-emerald-800 bg-emerald-100 border border-emerald-300 px-1.5 py-0.5 rounded-full">
                            +₹500 Football Jersey
                          </span>
                        )}
                        {(gen.extraTshirt === 'Yes' || gen.extra_tshirt === 'Yes') && (
                          <span className="font-bold text-[10px] text-orange-800 bg-orange-100 border border-orange-300 px-1.5 py-0.5 rounded-full">
                            +1 Extra
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  {(gen.nostalgiaSport || gen.nostalgia_sport) && (
                    <div>
                      <span className="text-slate-400 font-medium block">90s Nostalgia</span>
                      <span className="font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded text-xs inline-flex items-center space-x-1 mt-0.5">
                        <span>🕹️</span>
                        <span>{Array.isArray(gen.nostalgiaSport || gen.nostalgia_sport) ? (gen.nostalgiaSport || gen.nostalgia_sport).join(', ') : (gen.nostalgiaSport || gen.nostalgia_sport)}</span>
                      </span>
                    </div>
                  )}

                  {(gen.referrerName || gen.referrerMobile) && (
                    <div className="col-span-2 sm:col-span-4 p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between">
                      <div className="flex items-center space-x-2.5">
                        <div className="w-8 h-8 rounded-lg bg-amber-200/80 text-amber-800 flex items-center justify-center font-bold text-xs shrink-0">
                          Ref
                        </div>
                        <div>
                          <span className="text-[10px] uppercase font-bold text-amber-800 tracking-wider block">Referred By Mumukshu</span>
                          <span className="text-xs font-extrabold text-slate-900">
                            {gen.referrerName || 'Registered Mumukshu'}
                            {gen.referrerCardNo ? ` (Card #${gen.referrerCardNo})` : ''}
                          </span>
                        </div>
                      </div>
                      {gen.referrerMobile && (
                        <span className="text-xs font-mono font-bold text-amber-900 bg-amber-100/80 px-2.5 py-1 rounded-md border border-amber-300/60">
                          {gen.referrerCountryCode || '+91'} {gen.referrerMobile}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Participant Comments / Special Notes */}
              {(gen.comments || gen.additionalNotes || gen.additional_notes) ? (
                <div className="p-5 rounded-2xl bg-amber-50/70 border border-amber-200/90 shadow-sm space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-amber-900 flex items-center space-x-1.5">
                    <MessageSquare className="w-4 h-4 text-amber-600" />
                    <span>Participant Comments &amp; Notes</span>
                  </h3>
                  <p className="text-xs text-slate-800 leading-relaxed font-medium bg-white p-3.5 rounded-xl border border-amber-200/80 whitespace-pre-wrap">
                    {gen.comments || gen.additionalNotes || gen.additional_notes}
                  </p>
                </div>
              ) : null}

              {/* 90’s Nostalgia Pass Inclusions Card */}
              {isSpectator && (
                <div className="p-5 rounded-2xl bg-indigo-50/70 border border-indigo-200/90 shadow-sm space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black uppercase tracking-wider text-indigo-900 flex items-center space-x-1.5">
                      <Ticket className="w-4 h-4 text-indigo-600" />
                      <span>90’s Nostalgia Pass Inclusions & Options</span>
                    </h3>
                    <span className="px-2.5 py-1 rounded-full text-xs font-black bg-indigo-600 text-white">
                      {hasStay
                        ? '🏨 With Stay (₹3,000)'
                        : `☀️ Without Stay / Day Pass (${spectatorDayCount} ${spectatorDayCount === 1 ? 'Day' : 'Days'} • ₹${spectatorDayFee})`}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1">
                    <div className="p-3 rounded-xl bg-white border border-indigo-100">
                      <span className="text-indigo-400 font-bold uppercase text-[10px] block">Meals & Refreshments</span>
                      <span className="font-extrabold text-slate-800 mt-0.5 block">
                        {hasStay
                          ? '✅ Full Meals & Night Snacks (All 3 Days)'
                          : `🌙 Night Snacks Included (${spectatorDayCount} ${spectatorDayCount === 1 ? 'Day' : 'Days'} • ${spectatorDatesList.map(d => {
                            const s = String(d).trim();
                            try {
                              const parts = s.split('-');
                              if (parts.length === 3) {
                                const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                                const m = months[parseInt(parts[1], 10) - 1];
                                return `${m} ${parseInt(parts[2], 10)}`;
                              }
                            } catch (e) { }
                            return s;
                          }).join(', ')}) • ❌ No Daytime Meals`}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-white border border-indigo-100">
                      <span className="text-indigo-400 font-bold uppercase text-[10px] block">90’s Nostalgia Pass</span>
                      <span className={`font-extrabold mt-0.5 block ${isSpectatorAll3Days ? 'text-slate-800' : 'text-rose-600'}`}>
                        {isSpectatorAll3Days
                          ? (Array.isArray(gen.nostalgiaSport || gen.nostalgia_sport) && (gen.nostalgiaSport || gen.nostalgia_sport).length > 0
                            ? (gen.nostalgiaSport || gen.nostalgia_sport).join(', ')
                            : (gen.nostalgiaSport || gen.nostalgia_sport || '✅ 90’s Nostalgia Pass Open'))
                          : '❌ Not Eligible (Requires 3-Day Pass)'}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-white border border-indigo-100">
                      <span className="text-indigo-400 font-bold uppercase text-[10px] block">Commemorative T-Shirt</span>
                      <span className="font-extrabold text-slate-800 mt-0.5 block">
                        {hasTshirt
                          ? `✅ Opted In (+₹500, Size ${gen.tshirtSize || 'L'})`
                          : '❌ Not Opted In'}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Sports & Questionnaire Answers */}
              <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Selected Sports & Questionnaire
                </h3>

                <div className="flex flex-wrap gap-2">
                  {(gen.selectedSports || []).map((sportKey: string) => (
                    <span
                      key={sportKey}
                      className="px-3 py-1 rounded-full bg-slate-900 text-amber-300 font-extrabold text-xs uppercase tracking-wider"
                    >
                      {sportKey}
                    </span>
                  ))}
                </div>

                {Object.keys(sportAns).length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                    {Object.entries(sportAns).map(([sportKey, answers]: [string, any]) => (
                      <div
                        key={sportKey}
                        className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2"
                      >
                        <h4 className="text-xs font-black uppercase text-slate-800 tracking-wider">
                          {sportKey} Questions:
                        </h4>
                        <div className="space-y-1 text-xs">
                          {Object.entries(answers || {}).map(([qKey, aVal]: [string, any]) => (
                            <div key={qKey} className="flex justify-between border-b border-slate-200/50 pb-1">
                              <span className="text-slate-500 capitalize">{qKey.replace(/([A-Z])/g, ' $1')}:</span>
                              <strong className="text-slate-800">{String(aVal)}</strong>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic">No specific questionnaire answers.</p>
                )}
              </div>

              {/* Historical RPL Career Stats (S6–S8) */}
              {(() => {
                const hist = getHistoricalCricketStats(player);
                if (!hist) return null;
                return (
                  <div className="p-5 rounded-2xl bg-gradient-to-br from-amber-50/60 to-white border border-amber-200/80 shadow-sm space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-amber-800">
                        Historical RPL Career Stats (S6–S8 Combined)
                      </h3>
                      <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                        Matched: {hist.statsName}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div className="p-3 rounded-xl bg-white border border-slate-200/80 space-y-1">
                        <span className="text-[10px] font-extrabold uppercase text-amber-700 block">Batting</span>
                        {hist.batting ? (
                          <p className="font-bold text-slate-800 font-mono">
                            {hist.batting.matches} Mat • {hist.batting.runs} Runs • Avg {hist.batting.avg ?? '-'} • SR {hist.batting.sr} ({hist.batting.fours}×4, {hist.batting.sixes}×6)
                          </p>
                        ) : (
                          <span className="text-slate-400 italic">No batting records</span>
                        )}
                      </div>
                      <div className="p-3 rounded-xl bg-white border border-slate-200/80 space-y-1">
                        <span className="text-[10px] font-extrabold uppercase text-emerald-700 block">Bowling</span>
                        {hist.bowling ? (
                          <p className="font-bold text-slate-800 font-mono">
                            {hist.bowling.wickets} Wkts • {hist.bowling.overs} Ov • Eco {hist.bowling.eco} • SR {hist.bowling.sr ?? '-'} • {hist.bowling.dot_balls} Dots
                          </p>
                        ) : (
                          <span className="text-slate-400 italic">No bowling records</span>
                        )}
                      </div>
                      <div className="p-3 rounded-xl bg-white border border-slate-200/80 space-y-1">
                        <span className="text-[10px] font-extrabold uppercase text-sky-700 block">Fielding</span>
                        {hist.fielding ? (
                          <p className="font-bold text-slate-800 font-mono">
                            {hist.fielding.catches} C • {hist.fielding.caught_behind} CB • {hist.fielding.run_outs} RO • {hist.fielding.stumpings} St • {hist.fielding.caught_and_bowl} C&amp;B
                          </p>
                        ) : (
                          <span className="text-slate-400 italic">No fielding records</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Stay & Accommodation */}
              <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Accommodation & Stay
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                  <div>
                    <span className="text-slate-400 font-medium block">Accommodation</span>
                    <span className="font-bold text-slate-900">{gen.accommodationRequired || 'No'}</span>
                  </div>
                  {gen.stayingRoomNumber && (
                    <div>
                      <span className="text-slate-400 font-medium block">Staying Room (Self)</span>
                      <span className="font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 inline-block mt-0.5">
                        {gen.stayingRoomNumber}
                      </span>
                    </div>
                  )}
                  <div>
                    <span className="text-slate-400 font-medium block">Check-In Date</span>
                    <span className="font-bold text-slate-900">{player.check_in_date || '2026-12-24'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-medium block">Check-Out Date</span>
                    <span className="font-bold text-slate-900">{player.check_out_date || '2026-12-26'}</span>
                  </div>
                </div>
              </div>

            </div>
          ) : (
            /* EDIT MODE FORM */
            <div className="p-5 rounded-2xl bg-amber-50/40 border border-amber-200/80 space-y-4">
              <div className="flex items-center space-x-2 text-amber-900 text-xs font-bold">
                <Edit3 className="w-4 h-4 text-amber-600" />
                <span>Editing Participant Details</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    value={formData.full_name}
                    onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-medium text-slate-800"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Mobile</label>
                  <input
                    type="text"
                    value={formData.mobile}
                    onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-medium text-slate-800"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-medium text-slate-800"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Centre</label>
                  <input
                    type="text"
                    value={formData.centre}
                    onChange={(e) => setFormData({ ...formData, centre: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-medium text-slate-800"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Jersey Size</label>
                  <select
                    value={formData.tshirtSize}
                    onChange={(e) => setFormData({ ...formData, tshirtSize: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-medium text-slate-800"
                  >
                    {['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>



                <div>
                  <label className="block font-bold text-slate-700 mb-1">Payment Status</label>
                  <select
                    value={formData.payment_status}
                    onChange={(e) => setFormData({ ...formData, payment_status: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-medium text-slate-800"
                  >
                    <option value="pending">Pending</option>
                    <option value="waitlist">Waitlist</option>
                    <option value="approved">Approved</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Payment UTR</label>
                  <input
                    type="text"
                    value={formData.payment_utr}
                    onChange={(e) => setFormData({ ...formData, payment_utr: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-medium text-slate-800"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1.5">Admin Tags (Multi-Select)</label>
                  <div className="flex flex-wrap items-center gap-1.5 mb-2">
                    {Array.from(new Set([...PRESET_PLAYER_TAGS, ...(availableTags || []), ...formData.tags])).map((tag) => {
                      const active = formData.tags.some((t) => t.toLowerCase() === tag.toLowerCase());
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => {
                            const next = active
                              ? formData.tags.filter((t) => t.toLowerCase() !== tag.toLowerCase())
                              : [...formData.tags, tag];
                            setFormData({ ...formData, tags: next });
                          }}
                          className={`px-2.5 py-1 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                            active
                              ? `${getTagBadgeClass(tag)} ring-2 ring-amber-400/50`
                              : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {active ? '✓ ' : '+ '}
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Add custom tag (e.g. Volunteer, VIP)..."
                      value={customTagInput}
                      onChange={(e) => setCustomTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const clean = customTagInput.trim();
                          if (clean && !formData.tags.some((t) => t.toLowerCase() === clean.toLowerCase())) {
                            setFormData({ ...formData, tags: [...formData.tags, clean] });
                          }
                          setCustomTagInput('');
                        }
                      }}
                      className="flex-1 px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-800"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const clean = customTagInput.trim();
                        if (clean && !formData.tags.some((t) => t.toLowerCase() === clean.toLowerCase())) {
                          setFormData({ ...formData, tags: [...formData.tags, clean] });
                        }
                        setCustomTagInput('');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Check-In Date</label>
                  <input
                    type="date"
                    value={formData.check_in_date}
                    onChange={(e) => setFormData({ ...formData, check_in_date: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-medium text-slate-800"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Check-Out Date</label>
                  <input
                    type="date"
                    value={formData.check_out_date}
                    onChange={(e) => setFormData({ ...formData, check_out_date: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-medium text-slate-800"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Accommodation</label>
                  <select
                    value={formData.accommodationRequired}
                    onChange={(e) => setFormData({ ...formData, accommodationRequired: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-medium text-slate-800"
                  >
                    <option value="No">No, Self-Arranged</option>
                    <option value="Yes">Yes, Needed</option>
                  </select>
                </div>

                {formData.accommodationRequired === 'No' && (
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Staying In Room (Self)</label>
                    <input
                      type="text"
                      value={formData.stayingRoomNumber}
                      onChange={(e) => setFormData({ ...formData, stayingRoomNumber: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-medium text-slate-800"
                    />
                  </div>
                )}

                <div className="col-span-full">
                  <label className="block font-bold text-slate-700 mb-1">Participant Comments / Notes</label>
                  <textarea
                    rows={2}
                    value={formData.comments}
                    onChange={(e) => setFormData({ ...formData, comments: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-medium text-slate-800 resize-none text-xs"
                    placeholder="Participant comments or notes..."
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-amber-200/80">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold transition-all"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveChanges}
                  disabled={isSaving}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all flex items-center space-x-1.5 shadow-sm"
                >
                  {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  <span>Save Updates</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
