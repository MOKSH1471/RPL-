/**
 * Export Utilities for RPL Season 9 Admin Portal
 * Generates formatted CSV / Excel-compatible sheets for downloads.
 */
import * as XLSX from 'xlsx';
import { formatDateTimeIST, calculateAge } from './dateUtils';
import { normalizeCentreName } from './centreUtils';
import { getPlayerTags } from './tagUtils';
import { getHistoricalCricketStats } from './cricketStatsUtils';

function downloadCSV(csvContent: string, fileName: string) {
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', fileName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Escapes a single CSV cell and guards against spreadsheet formula injection (=, +, -, @).
 */
export function escapeCSV(val: any): string {
  if (val === undefined || val === null) return '""';
  let str = String(val);
  if (/^[=+@\t\r]/.test(str) || (/^-/.test(str) && str !== '-' && !/^-\d+(\.\d+)?$/.test(str))) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

/**
 * Shared CSV table exporter: centralizes UTF-8 BOM download, formula-safe cell escaping,
 * and automatic `Sr No` numbering (enabled by default).
 */
export function exportTableToCSV(
  headers: string[],
  rows: any[][],
  fileName: string,
  options: { includeSrNo?: boolean; footerRows?: any[][] } = {}
) {
  const { includeSrNo = true, footerRows = [] } = options;
  const finalHeaders = includeSrNo ? ['Sr No', ...headers] : headers;
  const dataLines = rows.map((row, idx) => {
    const cells = includeSrNo ? [idx + 1, ...row] : row;
    return cells.map(escapeCSV).join(',');
  });
  const footerLines = footerRows.map((row) => row.map(escapeCSV).join(','));
  const csvContent = [finalHeaders.map(escapeCSV).join(','), ...dataLines, ...footerLines].join('\n');
  downloadCSV(csvContent, fileName);
}

// Convert Google Drive view URL to direct high-res image stream
export function getDriveDirectImageUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed.includes('drive.google.com') && !trimmed.includes('googleusercontent.com')) return trimmed;

  const match = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) || trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (match && match[1]) {
    return `https://lh3.googleusercontent.com/d/${match[1]}`;
  }
  return trimmed;
}



// 1. Export Master Registrations Sheet (Includes full historical active & archived records)
export function exportMasterRegistrations(registrations: any[]) {
  const headers = [
    'Sr No',
    'Registration ID',
    'Record Status',
    'Participant Type',
    'Tags',
    'Full Name',
    'Mobile Number',
    'Email Address',
    'Centre',
    'Gender',
    'Date of Birth',
    'Age',
    'Selected Sports',
    'Pass / Stay Option',
    'Spectator T-Shirt (+₹500)',
    '90’s Nostalgia Pass',
    'Jersey Size',
    'Food Preference',
    'Accommodation Required',
    'Staying Room (Self)',
    'Check-In Date',
    'Check-Out Date',
    'Referrer Name',
    'Referrer Mobile',
    'Referrer Card No',
    'Payment Status',
    'Payment UTR',
    'Player Photo URL',
    'Comments / Notes',
    'Submitted At',
    'Archived At',
  ];

  const rows = registrations.map((r, idx) => {
    const gen = r.general_details || {};
    const sports = Array.isArray(gen.selectedSports) ? gen.selectedSports.join(', ') : '';
    const isArchived = Boolean(r.is_archived || gen.isArchived);
    const isSpectator = gen.registrationType === 'spectator' || (Array.isArray(gen.selectedSports) && gen.selectedSports.includes('spectator')) || r.sport_id === 'spectator';
    const participantType = isSpectator ? 'SPECTATOR' : 'PLAYER';
    const specDates = Array.isArray(gen.spectatorDates) && gen.spectatorDates.length > 0
      ? gen.spectatorDates
      : Array.isArray(gen.spectatorDays) && gen.spectatorDays.length > 0
        ? gen.spectatorDays
        : [];
    const specDaysCount = specDates.length > 0 ? specDates.length : 1;
    const isSpectatorAll3Days = isSpectator && (gen.spectatorOption === 'with-stay' || gen.accommodationRequired === 'Yes' || specDaysCount >= 3);
    const passOption = isSpectator
      ? (gen.spectatorOption === 'with-stay' || gen.accommodationRequired === 'Yes' ? 'With Stay (₹3,000)' : gen.spectatorOption === 'single-day' ? 'Dhamakedar Super Pass (27 Dec • ₹1,100)' : `Day Pass (${specDaysCount} Day${specDaysCount > 1 ? 's' : ''} • ₹${specDaysCount * 720})`)
      : 'Player League Entry';
    const spectatorTshirt = isSpectator
      ? (gen.spectatorTshirt === 'Yes' || gen.extraTshirt === 'Yes' ? `YES (+₹500, Size ${gen.tshirtSize || 'L'})` : 'NO')
      : 'N/A (Included with Player)';
    const nostalgiaGames = isSpectator && !isSpectatorAll3Days
      ? 'Not Eligible (Requires 3-Day Pass)'
      : (Array.isArray(gen.nostalgiaSport || gen.nostalgia_sport)
        ? (gen.nostalgiaSport || gen.nostalgia_sport).join(', ')
        : (gen.nostalgiaSport || gen.nostalgia_sport || '-'));

    return [
      idx + 1,
      escapeCSV(r.id),
      escapeCSV(isArchived ? 'ARCHIVED' : 'ACTIVE'),
      escapeCSV(participantType),
      escapeCSV(getPlayerTags(r).join(', ')),
      escapeCSV(r.full_name),
      escapeCSV(r.mobile),
      escapeCSV(r.email),
      escapeCSV(normalizeCentreName(gen.centre, '')),
      escapeCSV(gen.gender || ''),
      escapeCSV(gen.dateOfBirth || ''),
      escapeCSV(calculateAge(gen.dateOfBirth) ?? ''),
      escapeCSV(sports || (isSpectator ? 'spectator' : '')),
      escapeCSV(passOption),
      escapeCSV(spectatorTshirt),
      escapeCSV(nostalgiaGames),
      escapeCSV(gen.tshirtSize || ''),
      escapeCSV(gen.foodPreference || ''),
      escapeCSV(gen.accommodationRequired || 'No'),
      escapeCSV(gen.stayingRoomNumber || ''),
      escapeCSV(r.check_in_date || gen.checkInDate || ''),
      escapeCSV(r.check_out_date || gen.checkOutDate || ''),
      escapeCSV(gen.referrerName || ''),
      escapeCSV(gen.referrerMobile ? `${gen.referrerCountryCode || '+91'} ${gen.referrerMobile}` : ''),
      escapeCSV(gen.referrerCardNo || ''),
      escapeCSV((r.payment_status || 'pending').toUpperCase()),
      escapeCSV(r.payment_utr || ''),
      escapeCSV(r.player_photo_url || ''),
      escapeCSV(gen.comments || gen.additionalNotes || gen.additional_notes || ''),
      escapeCSV(r.submitted_at ? formatDateTimeIST(r.submitted_at) : ''),
      escapeCSV(r.archived_at || gen.archivedAt || '-'),
    ].join(',');
  });

  const csvContent = [headers.join(','), ...rows].join('\n');
  downloadCSV(csvContent, `RPL9_Master_Registrations_${new Date().toISOString().slice(0, 10)}.csv`);
}

// 2. Export Jersey Manufacturing Order Sheet (Active Players Only)
export function exportJerseyVendorSheet(registrations: any[]) {
  const headers = [
    'Sr No',
    'Player Full Name',
    'Mobile',
    'Centre',
    'Jersey Size',
    'Custom Name on Jersey (Back)',
    'Dedicated Football Jersey Kit',
    'Extra T-Shirt',
    'Payment Status',
  ];

  // Exclude archived registrations so vendors don't manufacture for cancelled participants
  // Also exclude spectators who did NOT purchase a T-Shirt
  const activeOnly = registrations.filter((r) => {
    const isArchived = Boolean(r.is_archived || r.general_details?.isArchived);
    const isWaitlist = String(r.payment_status || '').toLowerCase() === 'waitlist';
    if (isArchived || isWaitlist) return false;
    const gen = r.general_details || {};
    const sports = gen.selectedSports || [];
    const isSpectator = gen.registrationType === 'spectator' || (Array.isArray(sports) && sports.includes('spectator')) || r.sport_id === 'spectator';
    if (isSpectator && gen.spectatorTshirt !== 'Yes' && gen.extraTshirt !== 'Yes') {
      return false; // Skip spectator without T-shirt purchase
    }
    return true;
  });

  const rows = activeOnly.map((r, idx) => {
    const gen = r.general_details || {};
    const sports = gen.selectedSports || [];
    const hasCricket = Array.isArray(sports) && sports.some((s: string) => s === 'cricket' || s === 'womens-sports' || s === 'kaccha-pakka');
    const isFootballMulti = Array.isArray(sports) && sports.includes('football') && hasCricket;
    const isFootballOnly = Array.isArray(sports) && sports.includes('football') && !hasCricket;
    const footballKitStr = isFootballMulti ? 'YES (+1 Football Kit)' : (isFootballOnly ? 'YES (Football Kit)' : 'NO');
    const extraTshirtStr = (gen.extraTshirt === 'Yes' || gen.spectatorTshirt === 'Yes') ? 'YES (+1 Extra)' : 'NO';
    return [
      idx + 1,
      escapeCSV(r.full_name),
      escapeCSV(r.mobile),
      escapeCSV(normalizeCentreName(gen.centre, '')),
      escapeCSV(gen.tshirtSize || 'L'),
      escapeCSV(gen.customJerseyName || r.full_name.toUpperCase()),
      escapeCSV(footballKitStr),
      escapeCSV(extraTshirtStr),
      escapeCSV((r.payment_status || 'pending').toUpperCase()),
    ].join(',');
  });

  const csvContent = [headers.join(','), ...rows].join('\n');
  downloadCSV(csvContent, `RPL9_Jersey_Manufacturing_Order_${new Date().toISOString().slice(0, 10)}.csv`);
}

// 3. Export Sport Squad Sheets (Cricket Auction / Badminton / Football - Active Players Only)
export function exportSportSquadSheet(registrations: any[], sportKey: string, sportTitle: string) {
  const isCricketSport = sportKey === 'cricket' || sportKey === 'womens-sports' || sportKey === 'kaccha-pakka';
  const headers = [
    'Player Name',
    'Mobile',
    'Centre',
    'Gender',
    'Date of Birth',
    'Age',
    ...(isCricketSport ? ['Player Photo URL'] : []),
    'Payment Status',
    'Tags',
    'Sport Questions & Details',
    ...(isCricketSport
      ? [
          'S6-S8 Matches',
          'S6-S8 Runs',
          'S6-S8 Bat Avg',
          'S6-S8 Bat SR',
          'S6-S8 Wickets',
          'S6-S8 Bowl Eco',
          'S6-S8 Bowl Avg',
          'S6-S8 Bowl SR',
          'S6-S8 Catches',
        ]
      : []),
  ];

  const filtered = registrations.filter((r) => {
    const isArchived = Boolean(r.is_archived || r.general_details?.isArchived);
    const isWaitlist = String(r.payment_status || '').toLowerCase() === 'waitlist';
    if (isArchived || isWaitlist) return false;
    const sports = r.general_details?.selectedSports || [];
    const isSpectator = r.general_details?.registrationType === 'spectator' || (Array.isArray(sports) && sports.includes('spectator')) || r.sport_id === 'spectator';
    if (sportKey === 'spectator') {
      return isSpectator;
    }
    return Array.isArray(sports) && sports.includes(sportKey);
  });

  const rows = filtered.map((r) => {
    const gen = r.general_details || {};
    const isSpectator = gen.registrationType === 'spectator' || (Array.isArray(gen.selectedSports) && gen.selectedSports.includes('spectator')) || r.sport_id === 'spectator';
    const sportDetails = r.sport_answers?.[sportKey] || {};
    const specDates = Array.isArray(gen.spectatorDates) && gen.spectatorDates.length > 0
      ? gen.spectatorDates
      : Array.isArray(gen.spectatorDays) && gen.spectatorDays.length > 0
        ? gen.spectatorDays
        : [];
    const specDaysCount = specDates.length > 0 ? specDates.length : 1;
    const isSpectatorAll3Days = isSpectator && (gen.spectatorOption === 'with-stay' || gen.accommodationRequired === 'Yes' || specDaysCount >= 3);
    const passPkg = gen.spectatorOption === 'with-stay' || gen.accommodationRequired === 'Yes'
      ? 'With Stay (₹3,000)'
      : gen.spectatorOption === 'single-day'
        ? 'Dhamakedar Super Pass (27 Dec • ₹1,100)'
        : `Day Pass (${specDaysCount} Day${specDaysCount > 1 ? 's' : ''} • ₹${specDaysCount * 720})`;
    const specNostalgia = !isSpectatorAll3Days
      ? 'Not Eligible'
      : (Array.isArray(gen.nostalgiaSport || gen.nostalgia_sport)
        ? (gen.nostalgiaSport || gen.nostalgia_sport).join('; ')
        : (gen.nostalgiaSport || gen.nostalgia_sport || 'Open'));
    const formattedDetails = isSpectator
      ? `Package: ${passPkg} | T-Shirt: ${gen.spectatorTshirt === 'Yes' || gen.extraTshirt === 'Yes' ? `Opted In (${gen.tshirtSize || 'L'})` : 'No'} | 90's Nostalgia Games: ${specNostalgia}`
      : Object.entries(sportDetails)
        .map(([k, v]) => `${k}: ${v}`)
        .join(' | ');

    const hist = isCricketSport ? getHistoricalCricketStats(r) : null;
    const playerTags = getPlayerTags(r).join(', ');

    return [
      r.full_name,
      r.mobile,
      normalizeCentreName(gen.centre, ''),
      gen.gender || '',
      gen.dateOfBirth || '',
      calculateAge(gen.dateOfBirth) ?? '-',
      ...(isCricketSport ? [r.player_photo_url || ''] : []),
      (r.payment_status || 'pending').toUpperCase(),
      playerTags,
      formattedDetails || 'Standard Entry',
      ...(isCricketSport
        ? [
            hist?.batting?.matches ?? '-',
            hist?.batting?.runs ?? '-',
            hist?.batting?.avg ?? '-',
            hist?.batting?.sr ?? '-',
            hist?.bowling?.wickets ?? '-',
            hist?.bowling?.eco ?? '-',
            hist?.bowling?.avg ?? '-',
            hist?.bowling?.sr ?? '-',
            hist?.fielding?.catches ?? '-',
          ]
        : []),
    ];
  });

  exportTableToCSV(
    headers,
    rows,
    `RPL9_Squad_${sportTitle.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.csv`
  );
}

/**
 * Map legacy & current 90's Nostalgia game names to canonical display names without modifying DB records.
 */
export function normalizeNostalgiaGameName(game: string): string {
  const clean = String(game || '').trim();
  if (!clean) return '';
  const low = clean.toLowerCase();
  if (low.includes('lemon')) return 'Lemon and Spoon with Book Balance';
  if (low.includes('duck')) return 'Duck Race';
  if (low.includes('skip')) return 'Skipping Race';
  if (low.includes('three legged') || low.includes('3-legged') || low.includes('3 legged') || low === 'ring' || low.includes('ring race')) {
    return 'Three Legged Race';
  }
  if (low.includes('pick and drop') || low.includes('palat') || low.includes('relay')) {
    return 'Pick and Drop Race';
  }
  return clean;
}

// 3b. Export 90's Nostalgia Games Coordinator Sheet
export function exportNostalgiaGamesSheet(registrations: any[]) {
  const gamesList = [
    'Lemon and Spoon with Book Balance',
    'Pick and Drop Race',
    'Three Legged Race',
    'Skipping Race',
    'Duck Race',
  ];

  const headers = [
    'Sr No',
    'Participant Name',
    'Type',
    'Mobile',
    'Centre',
    'Gender',
    'Age',
    'Payment Status',
    'Selected Games',
    'Lemon and Spoon with Book Balance',
    'Pick and Drop Race',
    'Three Legged Race',
    'Skipping Race',
    'Duck Race',
  ];

  const filtered = registrations.filter((r) => {
    const gen = r.general_details || {};
    const isArchived = Boolean(r.is_archived || gen.isArchived);
    const isWaitlist = String(r.payment_status || '').toLowerCase() === 'waitlist';
    if (isArchived || isWaitlist) return false;
    const sports = Array.isArray(gen.selectedSports) ? gen.selectedSports : [];
    const raw = gen.nostalgiaSport || gen.nostalgia_sport || r.sport_answers?.['90s-nostalgia']?.sport;
    const hasNostalgiaGame = Boolean(raw && raw !== 'None');
    return hasNostalgiaGame || sports.includes('90s-nostalgia') || Boolean(r.sport_answers?.['90s-nostalgia']);
  });

  const rows = filtered.map((r, idx) => {
    const gen = r.general_details || {};
    const sports = Array.isArray(gen.selectedSports) ? gen.selectedSports : [];
    const isSpectator = gen.registrationType === 'spectator' || sports.includes('spectator') || r.sport_id === 'spectator';
    const raw = gen.nostalgiaSport || gen.nostalgia_sport || r.sport_answers?.['90s-nostalgia']?.sport;
    const rawSelectedGames = Array.isArray(raw)
      ? raw.map((s: any) => String(s).trim()).filter(Boolean)
      : raw && raw !== 'None'
        ? String(raw).split(',').map((s) => s.trim()).filter(Boolean)
        : [];
    const selectedGames = rawSelectedGames.map(normalizeNostalgiaGameName);
    const selectedLower = selectedGames.map((g) => g.toLowerCase());

    return [
      idx + 1,
      escapeCSV(r.full_name),
      escapeCSV(isSpectator ? 'SPECTATOR' : 'PLAYER'),
      escapeCSV(r.mobile),
      escapeCSV(normalizeCentreName(gen.centre, '')),
      escapeCSV(gen.gender || ''),
      escapeCSV(calculateAge(gen.dateOfBirth) ?? ''),
      escapeCSV((r.payment_status || 'pending').toUpperCase()),
      escapeCSV(selectedGames.join('; ') || 'Open'),
      ...gamesList.map((g) => escapeCSV(selectedLower.includes(g.toLowerCase()) ? 'YES' : 'NO')),
    ].join(',');
  });

  const csvContent = [headers.join(','), ...rows].join('\n');
  downloadCSV(csvContent, `RPL9_90s_Nostalgia_Games_Roster_${new Date().toISOString().slice(0, 10)}.csv`);
}

// 4. Export Accommodation & Ashram Gate List
export function exportAccommodationGateList(accommodationList: any[]) {
  const headers = [
    'Sr No',
    'Player Name',
    'Mobile',
    'Centre',
    'Gender',
    'Check-In Date',
    'Check-Out Date',
    'Allocated Room Number',
    'Stay Status',
  ];

  const rows = accommodationList.map((item, idx) => {
    const mainBooking = item.bookings?.[0] || {};
    const gen = item.general_details || {};
    const roomNumber = mainBooking.roomno || (gen.stayingRoomNumber ? `Self (${gen.stayingRoomNumber})` : 'PENDING_ALLOCATION');
    const status = mainBooking.status || (gen.stayingRoomNumber ? 'SELF_STAY' : 'pending');

    return [
      idx + 1,
      escapeCSV(item.full_name),
      escapeCSV(item.mobile),
      escapeCSV(normalizeCentreName(item.centre, '')),
      escapeCSV(item.gender),
      escapeCSV(item.check_in_date || '2026-12-24'),
      escapeCSV(item.check_out_date || '2026-12-26'),
      escapeCSV(roomNumber),
      escapeCSV(status.toUpperCase()),
    ].join(',');
  });

  const csvContent = [headers.join(','), ...rows].join('\n');
  downloadCSV(csvContent, `RPL9_Ashram_Accommodation_GateList_${new Date().toISOString().slice(0, 10)}.csv`);
}

// 5. Export Razorpay Transactions & Financial Audit Ledger
export function exportTransactionsLedger(transactions: any[]) {
  const headers = [
    'Sr No',
    'Transaction ID',
    'Razorpay Order ID',
    'Payment ID / UPI Ref',
    'Player Name',
    'Contact Mobile',
    'Email Address',
    'Amount (INR)',
    'Status',
    'Description / Failure Cause',
    'Updated By',
    'Created At',
    'Updated At',
  ];

  const rows = transactions.map((t, idx) => [
    idx + 1,
    t.id,
    escapeCSV(t.razorpay_order_id),
    escapeCSV(t.upi_ref),
    escapeCSV(t.player_name || 'Guest / Intent User'),
    escapeCSV(t.player_mobile || t.cardno),
    escapeCSV(t.player_email),
    t.amount || 0,
    escapeCSV(t.status?.toUpperCase()),
    escapeCSV(t.description),
    escapeCSV(t.updatedBy),
    escapeCSV(t.createdAt ? formatDateTimeIST(t.createdAt) : ''),
    escapeCSV(t.updatedAt ? formatDateTimeIST(t.updatedAt) : ''),
  ].join(','));

  const csvContent = [headers.join(','), ...rows].join('\n');
  downloadCSV(csvContent, `RPL9_Razorpay_Audit_Ledger_${new Date().toISOString().slice(0, 10)}.csv`);
}

// 6. Export Tournament Kit & Jersey Distribution Handover Sheet (Registration Desk Printout)
export function exportKitDistributionSheet(registrations: any[]) {
  const headers = [
    'Sr No',
    'Registration ID',
    'Player Name',
    'Mobile',
    'Centre',
    'Payment Status',
    'Jersey Size',
    'Jersey Name Back',
    'Food Preference',
    'Accommodation Status',
    '[ ] Kit Handed Over',
    '[ ] Jersey Handed Over',
    'Receiver Signature / Volunteer Notes',
  ];

  const activeOnly = registrations.filter(
    (r) => !r.is_archived && !r.general_details?.isArchived && String(r.payment_status || '').toLowerCase() !== 'waitlist'
  );

  // Sort approved first, then alphabetically by name
  activeOnly.sort((a, b) => {
    const aApp = (a.payment_status || 'pending').toLowerCase() === 'approved';
    const bApp = (b.payment_status || 'pending').toLowerCase() === 'approved';
    if (aApp && !bApp) return -1;
    if (!aApp && bApp) return 1;
    return String(a.full_name || '').localeCompare(String(b.full_name || ''));
  });

  const rows = activeOnly.map((r, idx) => {
    const gen = r.general_details || {};
    const stay = gen.accommodationRequired === 'Yes' ? 'Ashram Stay' : (gen.stayingRoomNumber ? `Self (${gen.stayingRoomNumber})` : 'Self-Arranged');
    return [
      idx + 1,
      escapeCSV(r.id),
      escapeCSV(r.full_name),
      escapeCSV(r.mobile),
      escapeCSV(normalizeCentreName(gen.centre, '')),
      escapeCSV((r.payment_status || 'pending').toUpperCase()),
      escapeCSV(gen.tshirtSize || 'L'),
      escapeCSV(gen.customJerseyName || r.full_name?.toUpperCase() || ''),
      escapeCSV(gen.foodPreference || 'Regular'),
      escapeCSV(stay),
      escapeCSV('[   ]'),
      escapeCSV('[   ]'),
      escapeCSV(''),
    ].join(',');
  });

  const csvContent = [headers.join(','), ...rows].join('\n');
  downloadCSV(csvContent, `RPL9_Kit_Distribution_Checklist_${new Date().toISOString().slice(0, 10)}.csv`);
}

// 7. Export Team-Wise Jersey Production Sheet (1 kit per team + Cross-Team flag + Team Size Summary)
export async function exportTeamWiseJerseySheet(registrations: any[]) {
  const { fetchCricketTeamsFromDb } = await import('@/lib/cricketApi');
  const { computeTeamJerseyReport, JERSEY_SIZES } = await import('@/lib/teamJerseyUtils');

  const teams = await fetchCricketTeamsFromDb();
  const report = computeTeamJerseyReport(teams, registrations);

  const headers = [
    'Sr No',
    'Team Name',
    'Category / League',
    'Player Full Name',
    'Mobile',
    'Centre',
    'Jersey Size',
    'Custom Name on Back',
    'Personal Extra T-Shirt',
    'Cross-Team (+Kit)',
  ];

  const rows: string[] = [];
  let srNo = 0;
  report.teamBreakdowns.forEach((b) => {
    if (b.players.length === 0) {
      rows.push(['-', escapeCSV(b.team.name), escapeCSV(b.categoryLabel), '(No Players Drafted)', '-', '-', '-', '-', '-', '-'].join(','));
      return;
    }
    b.players.forEach((d) => {
      srNo += 1;
      rows.push([
        srNo,
        escapeCSV(b.team.name),
        escapeCSV(b.categoryLabel),
        escapeCSV(d.player.name),
        escapeCSV(d.player.mobile || '-'),
        escapeCSV(d.player.centre || '-'),
        escapeCSV(d.size),
        escapeCSV(d.customJerseyName),
        escapeCSV(d.hasExtraTshirt ? 'YES (+1 Personal)' : 'NO'),
        escapeCSV(d.otherTeams.length > 0 ? `YES (Also in: ${d.otherTeams.join(', ')})` : 'NO'),
      ].join(','));
    });
  });

  // Append Team Size Summary block
  rows.push('');
  rows.push(['--- TEAM JERSEY SUMMARY ---', 'Category', 'Total Kits', 'Cross-Team Kits', ...JERSEY_SIZES].join(','));
  report.teamBreakdowns.forEach((b) => {
    rows.push([
      escapeCSV(b.team.name),
      escapeCSV(b.categoryLabel),
      b.totalKits,
      b.crossTeamCount,
      ...JERSEY_SIZES.map((s) => b.sizeCounts[s] || 0),
    ].join(','));
  });
  rows.push('');
  rows.push(`Form Jerseys,${report.formJerseys}`);
  rows.push(`Cross-Team Additional Kits,+${report.crossTeamExtraKits}`);
  rows.push(`Personal Extra T-Shirts (included in Form),${report.personalExtras}`);
  rows.push(`Unassigned Active Players,${report.unassignedPlayerJerseys}`);
  rows.push(`Spectator T-Shirts,${report.spectatorJerseys}`);
  rows.push(`Pending Payment Jerseys (included in Form),${report.pendingPaymentJerseys}`);
  rows.push(`TOTAL JERSEYS TO ORDER,${report.totalJerseysToOrder}`);

  const csvContent = [headers.join(','), ...rows].join('\n');
  downloadCSV(csvContent, `RPL9_Team_Wise_Jersey_Order_${new Date().toISOString().slice(0, 10)}.csv`);
}


export function exportRoomFoodReport(rows: any[]) {
  const roomHeaders = [
    'Sr No', 'Name', 'Mobile', 'Centre', 'Gender', 'Card No',
    'Payment Status', 'Stay Required', 'Room Booking ID', 'Room No',
    'Check-In', 'Check-Out', 'Room Status',
  ];
  const roomRows: any[][] = [];
  rows
    .filter((r) => r.accommodationRequired === 'Yes' || r.room_booking_id)
    .forEach((r) => {
      const ids = String(r.room_booking_id || '').split(' | ').filter(Boolean);
      const rooms = String(r.room_no || '').split(' | ');
      const checkins = String(r.checkin || '').split(' | ');
      const checkouts = String(r.checkout || '').split(' | ');
      const statuses = String(r.room_status || '').split(' | ');
      const count = Math.max(ids.length, 1);
      for (let i = 0; i < count; i++) {
        roomRows.push([
          roomRows.length + 1,
          r.full_name ?? '',
          String(r.mobile ?? ''),
          r.centre ?? '',
          r.gender ?? '',
          String(r.cardNo ?? ''),
          r.payment_status ?? '',
          r.accommodationRequired ?? '',
          ids[i] || '',
          rooms[i] || 'NA',
          checkins[i] || '',
          checkouts[i] || '',
          statuses[i] || '',
        ]);
      }
    });

  const foodHeaders = [
    'Sr No', 'Name', 'Mobile', 'Centre', 'Gender', 'Card No',
    'Payment Status', 'Food Dec 25', 'Food Dec 26', 'Food Dec 27',
    'Spicy', 'Food Updated By',
  ];
  const foodRows = rows.map((r, idx) => [
    idx + 1,
    r.full_name ?? '',
    String(r.mobile ?? ''),
    r.centre ?? '',
    r.gender ?? '',
    String(r.cardNo ?? ''),
    r.payment_status ?? '',
    r.food_dec_25 ?? '',
    r.food_dec_26 ?? '',
    r.food_dec_27 ?? '',
    r.food_spicy ?? '',
    r.food_updated_by ?? '',
  ]);

  const wb = XLSX.utils.book_new();
  const roomSheet = XLSX.utils.aoa_to_sheet([roomHeaders, ...roomRows]);
  const foodSheet = XLSX.utils.aoa_to_sheet([foodHeaders, ...foodRows]);
  XLSX.utils.book_append_sheet(wb, roomSheet, 'Room Bookings');
  XLSX.utils.book_append_sheet(wb, foodSheet, 'Food Bookings');
  XLSX.writeFile(wb, 'RPL_Room_Food_Booking_Report.xlsx');
}
