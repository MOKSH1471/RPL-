import { DynamicField, DynamicSport } from '@/types';

const isLocalhost = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
const defaultApiUrl = isLocalhost ? 'http://localhost:5005/api' : 'https://rpl-api-w3x1.onrender.com/api';
const rawBase = import.meta.env.VITE_API_URL || defaultApiUrl;
const cleanBase = String(rawBase).trim().replace(/\/+$/, '');
const API_BASE_URL = cleanBase.endsWith('/api') ? cleanBase : `${cleanBase}/api`;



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

export async function uploadFileToDrive(
  file: File,
  customName?: string,
  fileType: 'photo' | 'receipt' = 'photo',
  receiptIndex?: number
): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);
  if (customName) {
    formData.append('customName', customName);
  }
  formData.append('fileType', fileType);
  if (receiptIndex) {
    formData.append('receiptIndex', String(receiptIndex));
  }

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
  paymentStatus: string;
  paymentUtr?: string;
  paymentReceiptUrl?: string;
  receiptList?: string[];
  utrList?: string[];
  previouslyPaidSportsCount?: number;
  hasPreviouslyPaid?: boolean;
  previouslyPaidExtraTshirt?: boolean;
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
// AUTH & SESSION UTILITIES
// ==========================================

export interface AdminUser {
  id: number;
  username: string;
  name: string;
  role: string;
  permissions: string[];
  is_active: boolean;
  must_change_password?: boolean;
  token_version?: number;
  created_by?: string;
  created_at?: string;
  last_login?: string;
}

export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('rpl_admin_token');
}

export function setAuthToken(token: string): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem('rpl_admin_token', token);
  }
}

export function removeAuthToken(): void {
  if (typeof window !== 'undefined') {
    localStorage.removeItem('rpl_admin_token');
    localStorage.removeItem('rpl_admin_user');
    localStorage.removeItem('rpl_admin_remember');
  }
}

export function isRememberMeEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem('rpl_admin_remember') === 'true';
}

export function setRememberMe(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  if (enabled) {
    localStorage.setItem('rpl_admin_remember', 'true');
  } else {
    localStorage.removeItem('rpl_admin_remember');
  }
}

export function getSavedAdminUser(): AdminUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem('rpl_admin_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveAdminUser(user: AdminUser): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem('rpl_admin_user', JSON.stringify(user));
  }
}

export function getAuthHeaders(): Record<string, string> {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// ==========================================
// AUTHENTICATION API METHODS
// ==========================================

export async function loginAdmin(
  username: string,
  password: string,
  rememberMe: boolean = true
): Promise<{ success: boolean; token: string; user: AdminUser; rememberMe?: boolean }> {
  const res = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ username, password, rememberMe }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `Login failed (Status ${res.status})`);
  }

  setAuthToken(data.token);
  saveAdminUser(data.user);
  setRememberMe(rememberMe);
  return data;
}

export async function fetchCurrentUser(): Promise<AdminUser | null> {
  const token = getAuthToken();
  if (!token) return null;

  try {
    const res = await fetch(`${API_BASE_URL}/auth/me`, {
      headers: { ...getAuthHeaders() },
      credentials: 'include',
    });
    if (!res.ok) {
      if (res.status === 401) {
        removeAuthToken();
      }
      return null;
    }
    const data = await res.json();
    if (data.user) {
      saveAdminUser(data.user);
      return data.user;
    }
    return null;
  } catch (err) {
    console.warn('Session verification error:', err);
    return getSavedAdminUser();
  }
}


export async function changeAdminPassword(currentPassword: string, newPassword: string): Promise<AdminUser> {
  const rememberMe = isRememberMeEnabled();
  const res = await fetch(`${API_BASE_URL}/auth/change-password`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    credentials: 'include',
    body: JSON.stringify({ currentPassword, newPassword, rememberMe }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || 'Failed to change password');
  }

  if (data.token) setAuthToken(data.token);
  if (data.user) saveAdminUser(data.user);
  if (typeof data.rememberMe === 'boolean') {
    setRememberMe(data.rememberMe);
  }
  return data.user;
}

export async function logoutAdmin(): Promise<void> {
  try {
    await fetch(`${API_BASE_URL}/auth/logout`, {
      method: 'POST',
      headers: { ...getAuthHeaders() },
      credentials: 'include',
    });
  } catch {}
  removeAuthToken();
}

// ==========================================
// ADMIN USER MANAGEMENT (SUPER ADMIN)
// ==========================================

export async function fetchAdminUsers(): Promise<AdminUser[]> {
  const res = await fetch(`${API_BASE_URL}/admin/users`, {
    headers: { ...getAuthHeaders() },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Failed to fetch admin users');
  return data.data || [];
}

export async function createAdminUser(payload: {
  username: string;
  name: string;
  password: string;
  role: string;
  permissions: string[];
}): Promise<AdminUser> {
  const res = await fetch(`${API_BASE_URL}/admin/users`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Failed to create admin user');
  return data.data;
}

export async function updateAdminUser(
  id: number,
  updates: { name?: string; role?: string; permissions?: string[]; is_active?: boolean }
): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/admin/users/${id}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    body: JSON.stringify(updates),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Failed to update admin user');
}

export async function resetAdminUserPassword(id: number, newPassword: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/admin/users/${id}/password`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    body: JSON.stringify({ newPassword }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Failed to reset password');
}

export async function deleteAdminUser(id: number): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/admin/users/${id}`, {
    method: 'DELETE',
    headers: { ...getAuthHeaders() },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Failed to delete admin user');
}

export interface AdminLoginLog {
  id: number;
  user_id: number | null;
  username: string;
  status: 'SUCCESS' | 'FAILED' | 'LOCKED' | 'NOT_FOUND' | 'DEACTIVATED';
  ip_address: string | null;
  user_agent: string | null;
  attempted_at: string;
}

export async function fetchLoginLogs(): Promise<AdminLoginLog[]> {
  const res = await fetch(`${API_BASE_URL}/admin/users/login-logs`, {
    headers: { ...getAuthHeaders() },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Failed to fetch login audit logs');
  return data.data || [];
}

// ==========================================
// ADMIN API CLIENT METHODS
// ==========================================

export async function fetchAdminStats() {
  const res = await fetch(`${API_BASE_URL}/admin/stats`, {
    headers: { ...getAuthHeaders() },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Failed to load admin statistics (Status ${res.status})`);
  return data;
}

export async function fetchAdminRegistrations(params?: { payment_status?: string; search?: string; sport?: string }) {
  const query = new URLSearchParams();
  if (params?.payment_status) query.append('payment_status', params.payment_status);
  if (params?.search) query.append('search', params.search);
  if (params?.sport) query.append('sport', params.sport);

  const res = await fetch(`${API_BASE_URL}/admin/registrations?${query.toString()}`, {
    headers: { ...getAuthHeaders() },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Failed to load registrations (Status ${res.status})`);
  return data;
}

export async function updateRegistration(id: string, updates: Record<string, any>) {
  const res = await fetch(`${API_BASE_URL}/admin/registrations/${id}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    body: JSON.stringify(updates),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Failed to update registration (Status ${res.status})`);
  return data;
}

export async function updateRegistrationTags(id: string, tags: string[]) {
  const res = await fetch(`${API_BASE_URL}/admin/registrations/${id}/tags`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    body: JSON.stringify({ tags }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Failed to update tags (Status ${res.status})`);
  return data;
}

export async function updatePaymentStatus(id: string, status: 'approved' | 'rejected' | 'pending' | 'waitlist') {
  const res = await fetch(`${API_BASE_URL}/admin/registrations/${id}/payment`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    body: JSON.stringify({ status }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Failed to update payment status (Status ${res.status})`);
  return data;
}

export async function promoteFromWaitlist(id: string) {
  const res = await fetch(`${API_BASE_URL}/admin/registrations/${id}/promote`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Failed to promote player (Status ${res.status})`);
  return data;
}

export interface RegistrationSettings {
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

export async function fetchRegistrationSettings(): Promise<{ success: boolean; settings: RegistrationSettings }> {
  const res = await fetch(`${API_BASE_URL}/admin/registration/settings`, {
    headers: { ...getAuthHeaders() },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to fetch registration settings');
  return data;
}

export async function updateRegistrationSettings(
  payload: Partial<RegistrationSettings>
): Promise<{ success: boolean; settings: RegistrationSettings }> {
  const res = await fetch(`${API_BASE_URL}/admin/registration/settings`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to update registration settings');
  return data;
}

export async function toggleArchiveRegistration(id: string, is_archived: boolean) {
  const res = await fetch(`${API_BASE_URL}/admin/registrations/${id}/archive`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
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
  const res = await fetch(`${API_BASE_URL}/admin/accommodation`, {
    headers: { ...getAuthHeaders() },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Failed to load accommodation stays (Status ${res.status})`);
  return data;
}

export async function assignRoomNumber(bookingid: string, roomno: string) {
  const res = await fetch(`${API_BASE_URL}/admin/accommodation/assign`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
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
  spectatorDates?: string[];
  isExistingPlayer?: boolean;
  previouslyPaidSportsCount?: number;
  hasPreviouslyPaid?: boolean;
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

export async function fetchRoomFoodExport() {
  const res = await fetch(`${API_BASE_URL}/admin/export/room-food`, {
    headers: { ...getAuthHeaders() },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to fetch room & food export data');
  return data;
}

export async function bulkAssignRooms(assignments: { bookingid: string; roomno: string }[]) {
  const res = await fetch(`${API_BASE_URL}/admin/accommodation/bulk-assign`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify({ assignments }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to bulk assign rooms');
  return data;
}

export interface StayAllocationUploadItem {
  name: string;
  centre: string;
  gender: string;
  roomNo: string;
  checkin?: string;
  checkout?: string;
  status?: string;
}

export async function fetchStayAllocations(): Promise<StayAllocationUploadItem[]> {
  const res = await fetch(`${API_BASE_URL}/stay`, { cache: 'no-cache' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to fetch stay allocations');
  return Array.isArray(data.data) ? data.data : [];
}

export async function publishStayList(entries: StayAllocationUploadItem[]) {
  const res = await fetch(`${API_BASE_URL}/admin/stay/upload`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify({ entries }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to publish /stay list');
  return data;
}

export async function updateStayRoom(entry: {
  name: string;
  roomNo: string;
  centre?: string;
  gender?: string;
  checkin?: string;
  checkout?: string;
  status?: string;
}) {
  const res = await fetch(`${API_BASE_URL}/admin/stay/update`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify(entry),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to update stay room');
  return data;
}

export async function fetchAdminTransactions(params?: { status?: string; search?: string }) {
  const query = new URLSearchParams();
  if (params?.status) query.set('status', params.status);
  if (params?.search) query.set('search', params.search);
  const res = await fetch(`${API_BASE_URL}/admin/transactions?${query.toString()}`, {
    headers: { ...getAuthHeaders() },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to fetch transaction records');
  return data;
}

export interface FeedbackItem {
  id: string;
  form_type: 'rpl_event' | 'auction_day';
  mobile: string;
  full_name: string;
  ratings: Record<string, any>;
  overall_rating: number | null;
  feedback_text: string | null;
  wow_moment: string | null;
  metadata?: Record<string, any>;
  created_at: string;
}

export interface FetchFeedbacksResponse {
  success: boolean;
  total: number;
  stats: {
    rpl_event: number;
    rpl_event_avg: number;
    auction_day: number;
    auction_day_avg: number;
    total_submissions: number;
    approved_players?: number;
    unique_submitters?: number;
    turnout_percent?: number;
    rating_distribution?: Record<number, number>;
  };
  data: FeedbackItem[];
}

export interface NonRespondentItem {
  id: string;
  full_name: string;
  mobile: string;
  sport_id?: string;
  submitted_at?: string;
}

export interface FetchNonRespondentsResponse {
  success: boolean;
  total: number;
  page: number;
  limit: number;
  data: NonRespondentItem[];
}

export async function fetchNonRespondents(params?: {
  form_type?: string;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<FetchNonRespondentsResponse> {
  const query = new URLSearchParams();
  if (params?.form_type && params.form_type !== 'all') query.append('form_type', params.form_type);
  if (params?.search) query.append('search', params.search);
  if (params?.page) query.append('page', String(params.page));
  if (params?.limit) query.append('limit', String(params.limit));

  const res = await fetch(`${API_BASE_URL}/admin/feedback/non-respondents?${query.toString()}`, {
    headers: { ...getAuthHeaders() },
    credentials: 'include',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to fetch non-respondents');
  return data;
}

export async function fetchAdminFeedbacks(params?: {
  form_type?: string;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<FetchFeedbacksResponse> {
  const query = new URLSearchParams();
  if (params?.form_type && params.form_type !== 'all') query.append('form_type', params.form_type);
  if (params?.search) query.append('search', params.search);
  if (params?.page) query.append('page', String(params.page));
  if (params?.limit) query.append('limit', String(params.limit));

  const res = await fetch(`${API_BASE_URL}/admin/feedbacks?${query.toString()}`, {
    headers: { ...getAuthHeaders() },
    credentials: 'include',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to fetch feedback records');
  return data;
}

export interface FormWindowSetting {
  is_closed: boolean;
  status: 'open' | 'closed' | 'scheduled';
  expires_at: string | null;
  close_message: string;
}

export interface FeedbackSettingsResponse {
  success: boolean;
  settings: {
    rpl_event: FormWindowSetting;
    auction_day: FormWindowSetting;
    rpl_event_close_message?: string;
    auction_day_close_message?: string;
    close_message?: string;
  };
}

export interface UpdateFeedbackSettingsPayload {
  rpl_event_status?: 'open' | 'closed' | 'scheduled';
  rpl_event_expires_at?: string | null;
  rpl_event_close_message?: string;
  auction_day_status?: 'open' | 'closed' | 'scheduled';
  auction_day_expires_at?: string | null;
  auction_day_close_message?: string;
  close_message?: string;
}

export async function fetchFeedbackSettings(): Promise<FeedbackSettingsResponse> {
  const res = await fetch(`${API_BASE_URL}/admin/feedback/settings`, {
    headers: { ...getAuthHeaders() },
    credentials: 'include',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to fetch feedback settings');
  return data;
}

export async function updateFeedbackSettings(payload: UpdateFeedbackSettingsPayload): Promise<FeedbackSettingsResponse> {
  const res = await fetch(`${API_BASE_URL}/admin/feedback/settings`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to update feedback settings');
  return data;
}


