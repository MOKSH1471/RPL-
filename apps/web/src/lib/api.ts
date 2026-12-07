import { DynamicField, DynamicSport } from '@/types';

const isLocalhost = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
const defaultApiUrl = isLocalhost ? 'http://localhost:5005/api' : 'https://rpl-api-w3x1.onrender.com/api';
const rawBase = import.meta.env.VITE_API_URL || defaultApiUrl;
const cleanBase = String(rawBase).trim().replace(/\/+$/, '');
export const API_BASE_URL = cleanBase.endsWith('/api') ? cleanBase : `${cleanBase}/api`;

// Background warm-up ping to eliminate Render free tier cold-start latency
export function warmUpBackend() {
  if (typeof window === 'undefined') return;
  fetch(`${API_BASE_URL}/health`, { method: 'GET', keepalive: true }).catch(() => {});
  fetch(`${API_BASE_URL.replace(/\/api$/, '')}/health`, { method: 'GET', keepalive: true }).catch(() => {});
}
// Trigger opportunistically on module load
warmUpBackend();



export async function fetchSports(): Promise<DynamicSport[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/sports`);
    if (!res.ok) throw new Error('Failed to fetch sports');
    return await res.json();
  } catch (err) {
    console.warn('Backend sports API unavailable, using fallback:', err);
    return [];
  }
}

export async function fetchRegistrationFields(): Promise<DynamicField[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/registration-fields`);
    if (!res.ok) throw new Error('Failed to fetch registration fields');
    return await res.json();
  } catch (err) {
    console.warn('Backend fields API unavailable, using fallback:', err);
    return [];
  }
}

import { compressImage } from './imageCompressor';

export async function uploadFileToDrive(
  file: File,
  customName?: string,
  fileType: 'photo' | 'receipt' = 'photo',
  receiptIndex?: number
): Promise<string> {
  // 1. In-browser smart compression (reduces 5MB-10MB photos to ~200KB instantly)
  let fileToUpload = file;
  try {
    fileToUpload = await compressImage(file, { fileType });
  } catch (compressErr) {
    console.warn('Client-side compression skipped, uploading original:', compressErr);
  }

  const formData = new FormData();
  formData.append('file', fileToUpload);
  if (customName) {
    formData.append('customName', customName);
  }
  formData.append('fileType', fileType);
  if (receiptIndex) {
    formData.append('receiptIndex', String(receiptIndex));
  }

  // 2. Retry up to 2 times for transient network/mobile drops
  let lastError: any = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await fetch(`${API_BASE_URL}/upload`, {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to upload file to Google Drive');
      }

      const data = await res.json();
      return data.url;
    } catch (err) {
      lastError = err;
      if (attempt < 2) {
        // Brief 800ms backoff before retry
        await new Promise((r) => setTimeout(r, 800));
      }
    }
  }

  throw lastError || new Error('Failed to upload file to Google Drive');
}

export interface RegistrationPayload {
  registration_id?: string;
  sport_id: string;
  full_name: string;
  email: string;
  mobile: string;
  check_in_date?: string;
  check_out_date?: string;
  player_photo_url?: string;
  payment_utr?: string;
  payment_receipt_url?: string;
  payment_status?: string;
  general_details?: Record<string, any>;
  sport_answers?: Record<string, any>;
  answers: Record<string, any>;
}

export async function submitRegistration(payload: RegistrationPayload): Promise<{ success: boolean; isUpdate?: boolean; message: string; registration_id: string }> {
  const res = await fetch(`${API_BASE_URL}/register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const contentType = res.headers.get('content-type') || '';
  let data: any = {};
  if (contentType.includes('application/json')) {
    data = await res.json().catch(() => ({}));
  } else {
    const rawText = await res.text().catch(() => '');
    data = { error: rawText.replace(/<[^>]*>/g, '').trim() || `Server error (${res.status})` };
  }

  if (!res.ok) {
    throw new Error(
      data.error ||
      (data.errors ? Object.values(data.errors).join(', ') : `Failed to submit registration (Status ${res.status})`)
    );
  }

  return data;
}

export interface MumukshuData {
  cardNo?: string;
  fullName: string;
  mobile?: string;
  gender: 'Male' | 'Female' | 'Other' | string;
  dateOfBirth: string;
  email: string;
  centre: string;
  photoUrl?: string;
  isMumukshu: boolean;
}

export interface ExistingRegistrationData {
  id: string;
  fullName: string;
  email: string;
  mobile: string;
  checkInDate?: string;
  checkOutDate?: string;
  playerPhotoUrl?: string;
  player_photo_url?: string;
  paymentStatus: string;
  paymentUtr?: string;
  paymentReceiptUrl?: string;
  receiptList?: string[];
  utrList?: string[];
  previouslyPaidSportsCount?: number;
  hasPreviouslyPaid?: boolean;
  previouslyPaidExtraTshirt?: boolean;
  previouslyPaidFootballJersey?: boolean;
  selectedSports?: string[];
  generalDetails: Record<string, any>;
  sportAnswers: Record<string, any>;
  cardNo?: string;
}

export interface PlayerLookupResponse {
  found: boolean;
  isExistingRegistration?: boolean;
  registration?: ExistingRegistrationData;
  data?: MumukshuData;
  message?: string;
}

export async function lookupMumukshu(mobile: string): Promise<PlayerLookupResponse> {
  try {
    const url = `${API_BASE_URL}/player-lookup?mobile=${encodeURIComponent(mobile)}&onlyPhone=true`;
    console.log(`[API] Looking up player/Mumukshu strictly by phone: "${mobile}" via ${url}`);
    const res = await fetch(url);
    if (!res.ok) {
      console.warn(`[API] Lookup response error (status ${res.status}) from ${url}`);
      return { found: false };
    }
    const result = await res.json();
    console.log('[API] Lookup result:', result);
    return result;
  } catch (err) {
    console.error('[API] Lookup network error:', err);
    return { found: false };
  }
}

export const lookupPlayer = lookupMumukshu;

/**
 * Dedicated Referrer Lookup for unregistered participants.
 * Strictly verifies the referrer by 10-digit mobile number, NEVER by card number.
 */
export async function lookupReferrer(mobile: string): Promise<PlayerLookupResponse> {
  try {
    const url = `${API_BASE_URL}/referrer-lookup?mobile=${encodeURIComponent(mobile)}&onlyPhone=true`;
    console.log(`[API] Looking up referrer strictly by phone: "${mobile}" via ${url}`);
    const res = await fetch(url);
    if (!res.ok) {
      // Fallback to player-lookup with strictly phone-only parameter if legacy server
      const fallbackUrl = `${API_BASE_URL}/player-lookup?mobile=${encodeURIComponent(mobile)}&onlyPhone=true&referenceCheck=true`;
      const fallbackRes = await fetch(fallbackUrl);
      if (!fallbackRes.ok) return { found: false };
      return await fallbackRes.json();
    }
    const result = await res.json();
    console.log('[API] Referrer lookup result:', result);
    return result;
  } catch (err) {
    console.error('[API] Referrer lookup network error:', err);
    return { found: false };
  }
}

// ==========================================
// ADMIN API CLIENT METHODS
// ==========================================

export interface RegistrationStatusResponse {
  success: boolean;
  player_registration_mode: 'open' | 'waitlist' | 'closed';
  waitlist_banner_message: string;
  closed_message: string;
  spectator_registration_mode: 'open' | 'waitlist' | 'closed';
  spectator_waitlist_banner_message: string;
  spectator_closed_message: string;
  allow_form_edits?: boolean;
  edit_cutoff_at?: string | null;
  effective_allow_form_edits?: boolean;
}

export async function fetchRegistrationStatus(): Promise<RegistrationStatusResponse> {
  const res = await fetch(`${API_BASE_URL}/registration/status`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to fetch registration status');
  return data;
}

export interface PublicSquadPlayer {
  id: string;
  registrationId?: string;
  name: string;
  role?: string;
  battingStyle?: string;
  bowlingStyle?: string;
  isCaptain?: boolean;
  isViceCaptain?: boolean;
  avatarUrl?: string;
  centre?: string;
  soldPrice?: number | null;
}

export interface PublicSquadTeam {
  id: string;
  name: string;
  shortName?: string;
  logoUrl?: string | null;
  colorCode?: string;
  sportId?: string;
  league?: string | null;
  groupName?: string;
  totalPurse?: number | null;
  players: PublicSquadPlayer[];
}

export async function fetchPublicSquads(): Promise<PublicSquadTeam[]> {
  const res = await fetch(`${API_BASE_URL}/cricket/teams`, {
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to load squads');
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.teams)) return data.teams;
  return [];
}

export interface AuctionSpotlightPlayer extends PublicSquadPlayer {
  sportId?: string;
  league?: string | null;
  updatedAt?: string;
}

export interface LastSoldInfo {
  playerName: string;
  playerId?: string;
  avatarUrl?: string;
  role?: string;
  centre?: string;
  teamName: string;
  teamColor?: string;
  soldPrice?: number | null;
  soldAt?: string;
}

export interface AuctionSpotlightResponse {
  player: AuctionSpotlightPlayer | null;
  showPrices: boolean;
  squadPublished: boolean;
  schedulePublished: boolean;
  scorecardPublished: boolean;
  rulesPublished: boolean;
  rulesContent: any | null;
  lastSold: LastSoldInfo | null;
}

export async function fetchAuctionSpotlight(): Promise<AuctionSpotlightResponse> {
  try {
    const res = await fetch(`${API_BASE_URL}/cricket/auction-spotlight`, {
      cache: 'no-store',
    });
    if (!res.ok) return { player: null, showPrices: true, squadPublished: true, schedulePublished: false, scorecardPublished: false, rulesPublished: true, rulesContent: null, lastSold: null };
    const data = await res.json().catch(() => ({}));
    return {
      player: data?.player || null,
      showPrices: data?.showPrices !== false,
      squadPublished: data?.squadPublished !== false,
      schedulePublished: data?.schedulePublished === true,
      scorecardPublished: data?.scorecardPublished === true,
      rulesPublished: data?.rulesPublished !== false,
      rulesContent: data?.rulesContent || null,
      lastSold: data?.lastSold || null,
    };
  } catch {
    return { player: null, showPrices: true, squadPublished: true, schedulePublished: false, scorecardPublished: false, rulesPublished: true, rulesContent: null, lastSold: null };
  }
}

export interface PublicScheduledMatch {
  id: string;
  tournamentName?: string;
  matchNumber?: number;
  stage?: string;
  scheduledAt?: string;
  oversPerSide?: number;
  status?: 'upcoming' | 'live' | 'completed' | string;
  teamA?: { id: string; name: string; shortName?: string; colorCode?: string; sportId?: string; groupName?: string };
  teamB?: { id: string; name: string; shortName?: string; colorCode?: string; sportId?: string; groupName?: string };
  resultSummary?: string;
}

export async function fetchPublicMatches(): Promise<PublicScheduledMatch[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/cricket/matches`, { cache: 'no-store' });
    if (!res.ok) return [];
    const data = await res.json().catch(() => ({}));
    if (Array.isArray(data)) return data;
    if (Array.isArray(data.matches)) return data.matches;
    return [];
  } catch {
    return [];
  }
}

export async function fetchAdminStats() {
  const res = await fetch(`${API_BASE_URL}/admin/stats`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Failed to load admin statistics (Status ${res.status})`);
  return data;
}

export async function fetchAdminRegistrations(params?: { payment_status?: string; search?: string; sport?: string }) {
  const query = new URLSearchParams();
  if (params?.payment_status) query.append('payment_status', params.payment_status);
  if (params?.search) query.append('search', params.search);
  if (params?.sport) query.append('sport', params.sport);

  const res = await fetch(`${API_BASE_URL}/admin/registrations?${query.toString()}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Failed to load registrations (Status ${res.status})`);
  return data;
}

export async function updateRegistration(id: string, updates: Record<string, any>) {
  const res = await fetch(`${API_BASE_URL}/admin/registrations/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Failed to update registration (Status ${res.status})`);
  return data;
}

export async function updatePaymentStatus(id: string, status: 'approved' | 'rejected' | 'pending') {
  const res = await fetch(`${API_BASE_URL}/admin/registrations/${id}/payment`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Failed to update payment status (Status ${res.status})`);
  return data;
}

export async function toggleArchiveRegistration(id: string, is_archived: boolean) {
  const res = await fetch(`${API_BASE_URL}/admin/registrations/${id}/archive`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ is_archived }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Failed to update archive status (Status ${res.status})`);
  return data;
}

export async function deleteRegistration(id: string) {
  return toggleArchiveRegistration(id, true);
}

export async function fetchAdminAccommodation() {
  const res = await fetch(`${API_BASE_URL}/admin/accommodation`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Failed to load accommodation stays (Status ${res.status})`);
  return data;
}

export async function assignRoomNumber(bookingid: string, roomno: string) {
  const res = await fetch(`${API_BASE_URL}/admin/accommodation/assign`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bookingid, roomno }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Failed to assign room number (Status ${res.status})`);
  return data;
}

export interface CreateOrderParams {
  fullName: string;
  email: string;
  mobile: string;
  selectedSports: string[];
  extraTshirt?: string;
  spectatorTshirt?: string;
  registrationType?: string;
  accommodationRequired?: string;
  existingRplFamily?: string;
  spectatorDates?: string[];
  isExistingPlayer?: boolean;
  previouslyPaidSportsCount?: number;
  hasPreviouslyPaid?: boolean;
  previouslyPaidExtraTshirt?: boolean;
  previouslyPaidFootballJersey?: boolean;
  registrationId?: string;
  registrationPayload?: Record<string, any>;
}

export async function createRazorpayOrder(params: CreateOrderParams) {
  const res = await fetch(`${API_BASE_URL}/razorpay/create-order`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Failed to create payment order (Status ${res.status})`);
  return data;
}

export interface VerifyPaymentParams {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
  registrationPayload: Record<string, any>;
}

export async function verifyRazorpayPayment(params: VerifyPaymentParams) {
  const res = await fetch(`${API_BASE_URL}/razorpay/verify-payment`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Failed to verify payment (Status ${res.status})`);
  return data;
}

export async function reportRazorpayPaymentFailure(orderId: string, error: any) {
  try {
    await fetch(`${API_BASE_URL}/razorpay/payment-failed`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId, error }),
    });
  } catch {}
}

export interface FeedbackSubmissionPayload {
  form_type: 'rpl_event' | 'auction_day';
  mobile: string;
  full_name: string;
  ratings: Record<string, any>;
  overall_rating?: number | null;
  feedback_text?: string | null;
  wow_moment?: string | null;
  metadata?: Record<string, any>;
  allow_update?: boolean;
}

export async function fetchFeedbackPublicStatus(formType: 'rpl_event' | 'auction_day' = 'rpl_event') {
  try {
    const res = await fetch(`${API_BASE_URL}/feedback/status?form_type=${encodeURIComponent(formType)}`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchExistingFeedback(mobile: string, formType: 'rpl_event' | 'auction_day' = 'rpl_event') {
  try {
    const cleanMobile = String(mobile).replace(/\D/g, '').slice(-10);
    if (cleanMobile.length !== 10) return { exists: false };
    const res = await fetch(
      `${API_BASE_URL}/feedback/check?mobile=${encodeURIComponent(cleanMobile)}&form_type=${encodeURIComponent(formType)}`
    );
    if (!res.ok) return { exists: false };
    return await res.json();
  } catch {
    return { exists: false };
  }
}

export async function submitFeedback(payload: FeedbackSubmissionPayload) {
  const res = await fetch(`${API_BASE_URL}/feedback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to submit feedback');
  return data;
}


