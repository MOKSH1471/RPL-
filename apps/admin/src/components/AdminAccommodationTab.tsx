import React, { useState, useMemo, useRef, useEffect } from 'react';
import * as XLSX from 'xlsx';
import {
  Bed,
  Calendar,
  Save,
  CheckCircle2,
  Clock,
  Building2,
  Search,
  User,
  Loader2,
  Users,
  AlertTriangle,
  Sparkles,
  Layers,
  ArrowRight,
  Filter,
  Upload,
  Download,
} from 'lucide-react';
import { assignRoomNumber, bulkAssignRooms, fetchStayAllocations, publishStayList, updateStayRoom, StayAllocationUploadItem } from '@/lib/api';
import { normalizeCentreName } from '@/lib/centreUtils';

interface AdminAccommodationTabProps {
  accommodationList: any[];
  loading: boolean;
  onRefresh: () => void;
}

interface RoomSummaryItem {
  roomNo: string;
  beds: number;
  allottedCount: number;
  occupants: Array<{
    name: string;
    mobile: string;
    gender: string;
    centre: string;
  }>;
  primaryGender?: string;
}

export function AdminAccommodationTab({
  accommodationList,
  loading,
  onRefresh,
}: AdminAccommodationTabProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [genderFilter, setGenderFilter] = useState('all');
  const [roomSearch, setRoomSearch] = useState('');
  const [roomFilter, setRoomFilter] = useState<'all' | 'available' | 'full'>('all');
  const [roomInputs, setRoomInputs] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const stayUploadRef = useRef<HTMLInputElement>(null);
  const [isPublishingStay, setIsPublishingStay] = useState(false);
  const [stayEntries, setStayEntries] = useState<StayAllocationUploadItem[]>([]);
  const [activeRoomTab, setActiveRoomTab] = useState<'registered' | 'others'>('registered');
  const [otherSort, setOtherSort] = useState<{ key: 'name' | 'centre' | 'dates' | 'status' | 'roomNo'; dir: 'asc' | 'desc' }>({ key: 'name', dir: 'asc' });
  const [otherRoomInputs, setOtherRoomInputs] = useState<Record<string, string>>({});
  const [savingStayKey, setSavingStayKey] = useState<string | null>(null);

  const handleOtherSort = (key: 'name' | 'centre' | 'dates' | 'status' | 'roomNo') => {
    setOtherSort((prev) => ({
      key,
      dir: prev.key === key && prev.dir === 'asc' ? 'desc' : 'asc',
    }));
  };

  const handleSaveStayRoom = async (entry: {
    name: string;
    roomNo: string;
    centre?: string;
    gender?: string;
    checkin?: string;
    checkout?: string;
    status?: string;
  }) => {
    const key = normName(entry.name);
    const val = (otherRoomInputs[key] ?? entry.roomNo ?? 'NA').trim() || 'NA';
    try {
      setSavingStayKey(key);
      await updateStayRoom({ ...entry, roomNo: val });
      await loadStayEntries();
      setOtherRoomInputs((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    } catch (err: any) {
      alert(err?.message || 'Failed to update room.');
    } finally {
      setSavingStayKey(null);
    }
  };

  const loadStayEntries = async () => {
    try {
      const data = await fetchStayAllocations();
      setStayEntries(data);
    } catch (err) {
      console.error('Failed to load rpl_stay_allocations:', err);
    }
  };

  useEffect(() => {
    loadStayEntries();
  }, []);

  const normName = (s: string) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

  const firstLastKey = (s: string) => {
    const cleaned = String(s || '')
      .toLowerCase()
      .replace(/^(rpl\s*)?guest[\s\-]+/i, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (cleaned.length === 0) return '';
    if (cleaned.length === 1) return cleaned[0];
    return `${cleaned[0]}_${cleaned[cleaned.length - 1]}`;
  };

  const { stayByName, stayByFirstLast } = useMemo(() => {
    const map = new Map<string, StayAllocationUploadItem>();
    const flMap = new Map<string, StayAllocationUploadItem>();
    for (const e of stayEntries) {
      map.set(normName(e.name), e);
      const fl = firstLastKey(e.name);
      if (fl) flMap.set(fl, e);
    }
    return { stayByName: map, stayByFirstLast: flMap };
  }, [stayEntries]);

  const findStayEntry = (fullName: string) =>
    stayByName.get(normName(fullName)) || stayByFirstLast.get(firstLastKey(fullName));

  const otherStayEntries = useMemo(() => {
    const regExact = new Set(accommodationList.map((r) => normName(r.full_name)));
    const regFL = new Set(accommodationList.map((r) => firstLastKey(r.full_name)).filter(Boolean));
    const term = searchTerm.trim().toLowerCase();
    const list = stayEntries
      .filter((e) => !regExact.has(normName(e.name)) && !regFL.has(firstLastKey(e.name)))
      .filter((e) => {
        if (!term) return true;
        return (
          String(e.name || '').toLowerCase().includes(term) ||
          String(e.centre || '').toLowerCase().includes(term) ||
          String(e.roomNo || '').toLowerCase().includes(term)
        );
      });
    const dir = otherSort.dir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (otherSort.key === 'roomNo') {
        return String(a.roomNo || '').localeCompare(String(b.roomNo || ''), undefined, { numeric: true, sensitivity: 'base' }) * dir;
      }
      if (otherSort.key === 'dates') {
        return String(a.checkin || '').localeCompare(String(b.checkin || ''), undefined, { sensitivity: 'base' }) * dir;
      }
      return String(a[otherSort.key] || '').localeCompare(String(b[otherSort.key] || ''), undefined, { sensitivity: 'base' }) * dir;
    });
  }, [stayEntries, accommodationList, searchTerm, otherSort]);

  const handlePublishStaySheet = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      setIsPublishingStay(true);
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const sheetName = wb.SheetNames.includes('Master Registration')
        ? 'Master Registration'
        : wb.SheetNames[0];
      const ws = wb.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json<Record<string, any>>(ws, { defval: '' });

      const entries: Array<{
        name: string;
        centre: string;
        gender: string;
        roomNo: string;
        checkin: string;
        checkout: string;
        status: string;
      }> = [];

      for (const row of rows) {
        const name = String(row['Full Name'] ?? row['Name'] ?? '').trim();
        if (!name || name.toLowerCase().startsWith('note ')) continue;
        const centre = String(row['Centre'] ?? '').trim();
        const gender = String(row['Gender'] ?? '').trim();
        const accom = String(row['Accommodation Required'] ?? '').trim().toLowerCase();
        let roomNo = String(row['Room No.'] ?? row['Room No'] ?? '').trim();
        if (/^\d+\.0$/.test(roomNo)) roomNo = roomNo.slice(0, -2);
        if (!roomNo || roomNo.toUpperCase() === 'NA' || roomNo.toLowerCase() === 'home') {
          if (accom === 'yes') {
            roomNo = 'NA';
          } else {
            continue;
          }
        }
        entries.push({
          name,
          centre,
          gender,
          roomNo,
          checkin: String(row['Check-In'] ?? row['Check-In Date'] ?? '2026-12-25').trim() || '2026-12-25',
          checkout: String(row['Check-Out'] ?? row['Check-Out Date'] ?? '2026-12-27').trim() || '2026-12-27',
          status: roomNo === 'NA' ? 'pending allocation' : accom === 'sa' ? 'self-arrangement' : 'confirmed',
        });
      }

      if (entries.length === 0) {
        alert('No valid stay rows found in the uploaded sheet.');
        return;
      }

      const res = await publishStayList(entries);
      await loadStayEntries();
      alert(res.message || `Published ${entries.length} records to /stay!`);
    } catch (err: any) {
      alert(err?.message || 'Failed to publish /stay sheet.');
    } finally {
      setIsPublishingStay(false);
    }
  };

  // 1. Dynamic Room Allotment Summary Computation
  const { roomSummaryList, kpis } = useMemo(() => {
    const roomMap = new Map<string, RoomSummaryItem>();
    const seenAllottedUsers = new Set<string>();
    const seenUnassignedUsers = new Set<string>();

    accommodationList.forEach((item) => {
      const userKey = `${item.full_name}_${item.mobile || ''}`.trim();
      const mainBooking = item.bookings?.[0];
      const rawRoom = mainBooking?.roomno;
      const cleanRoom = (rawRoom || '').trim().toUpperCase();

      const isAssigned = cleanRoom && cleanRoom !== 'UNASSIGNED' && cleanRoom !== 'RPL_UNASSIGNED' && cleanRoom !== 'NA';

      if (isAssigned) {
        seenAllottedUsers.add(userKey);
        if (!roomMap.has(cleanRoom)) {
          roomMap.set(cleanRoom, {
            roomNo: cleanRoom,
            beds: 4, // Most rooms have 4 beds
            allottedCount: 0,
            occupants: [],
          });
        }

        const currentRoom = roomMap.get(cleanRoom)!;
        const alreadyInRoom = currentRoom.occupants.some(
          (occ) => (occ.mobile && item.mobile && occ.mobile === item.mobile) || occ.name === item.full_name
        );

        if (!alreadyInRoom) {
          currentRoom.allottedCount++;
          currentRoom.occupants.push({
            name: item.full_name,
            mobile: item.mobile,
            gender: item.gender,
            centre: item.centre,
          });
        }

        if (!currentRoom.primaryGender) {
          currentRoom.primaryGender = item.gender;
        }
      } else {
        if (!seenAllottedUsers.has(userKey)) {
          seenUnassignedUsers.add(userKey);
        }
      }
    });

    // Remove any user from unassigned set if they are allotted in any room
    seenAllottedUsers.forEach((u) => seenUnassignedUsers.delete(u));

    const sortedRooms = Array.from(roomMap.values()).sort((a, b) =>
      a.roomNo.localeCompare(b.roomNo, undefined, { numeric: true, sensitivity: 'base' })
    );

    const totalRooms = sortedRooms.length;
    const totalBedsCapacity = sortedRooms.reduce((acc, r) => acc + r.beds, 0);
    const totalAllottedGuests = sortedRooms.reduce((acc, r) => acc + r.allottedCount, 0);
    const vacantBedsInActiveRooms = Math.max(0, totalBedsCapacity - totalAllottedGuests);
    const unassignedGuests = seenUnassignedUsers.size;

    return {
      roomSummaryList: sortedRooms,
      kpis: {
        totalRooms,
        totalBedsCapacity,
        totalAllottedGuests,
        vacantBedsInActiveRooms,
        unassignedGuests,
      },
    };
  }, [accommodationList]);

  // 2. Filtered Room Summary List
  const filteredRoomSummary = useMemo(() => {
    return roomSummaryList.filter((room) => {
      if (roomSearch) {
        const query = roomSearch.toLowerCase();
        const matchRoomNo = room.roomNo.toLowerCase().includes(query);
        const matchOccupant = room.occupants.some((occ) => occ.name.toLowerCase().includes(query));
        if (!matchRoomNo && !matchOccupant) return false;
      }

      if (roomFilter === 'available') {
        return room.allottedCount < room.beds;
      }
      if (roomFilter === 'full') {
        return room.allottedCount >= room.beds;
      }

      return true;
    });
  }, [roomSummaryList, roomSearch, roomFilter]);

  // 3. Filtered Participant List
  const filteredParticipants = useMemo(() => {
    const seenMobiles = new Set<string>();
    const uniqueParticipants = [];

    for (const item of accommodationList) {
      const rawDigits = (item.mobile || '').replace(/\D/g, '');
      const key = (rawDigits.length > 10 ? rawDigits.slice(-10) : rawDigits) || item.registration_id;
      if (!seenMobiles.has(key)) {
        seenMobiles.add(key);
        uniqueParticipants.push(item);
      }
    }

    return uniqueParticipants.filter((item) => {
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const matchName = item.full_name?.toLowerCase().includes(term);
        const matchPhone = item.mobile?.includes(term);
        const matchCentre = item.centre?.toLowerCase().includes(term);
        const mainBooking = item.bookings?.[0];
        const matchRoom = mainBooking?.roomno?.toLowerCase().includes(term);
        if (!matchName && !matchPhone && !matchCentre && !matchRoom) return false;
      }

      if (genderFilter !== 'all') {
        if (item.gender !== genderFilter) return false;
      }

      return true;
    });
  }, [accommodationList, searchTerm, genderFilter]);

  const [isBulkUploading, setIsBulkUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [sortConfig, setSortConfig] = useState<{ key: 'name' | 'centre' | 'dates' | 'booking' | 'room'; dir: 'asc' | 'desc' } | null>(null);

  const handleSort = (key: 'name' | 'centre' | 'dates' | 'booking' | 'room') => {
    setSortConfig((prev) =>
      prev && prev.key === key
        ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: 'asc' }
    );
  };

  const sortedParticipants = useMemo(() => {
    if (!sortConfig) return filteredParticipants;
    const { key, dir } = sortConfig;
    return [...filteredParticipants].sort((a, b) => {
      const aBooking = a.bookings?.[0];
      const bBooking = b.bookings?.[0];
      let aVal = '';
      let bVal = '';
      if (key === 'name') {
        aVal = String(a.full_name || '').toLowerCase();
        bVal = String(b.full_name || '').toLowerCase();
      } else if (key === 'centre') {
        aVal = `${a.centre || ''} ${a.gender || ''}`.toLowerCase();
        bVal = `${b.centre || ''} ${b.gender || ''}`.toLowerCase();
      } else if (key === 'dates') {
        aVal = String(a.check_in_date || aBooking?.checkin || '');
        bVal = String(b.check_in_date || bBooking?.checkin || '');
      } else if (key === 'booking') {
        aVal = String(aBooking?.bookingid || '');
        bVal = String(bBooking?.bookingid || '');
      } else if (key === 'room') {
        aVal = String(aBooking?.roomno || 'ZZZ_UNASSIGNED').toLowerCase();
        bVal = String(bBooking?.roomno || 'ZZZ_UNASSIGNED').toLowerCase();
      }
      if (aVal < bVal) return dir === 'asc' ? -1 : 1;
      if (aVal > bVal) return dir === 'asc' ? 1 : -1;
      return 0;
    });
  }, [filteredParticipants, sortConfig]);

  const handleDownloadRoomSheet = () => {
    const headers = [
      'Sr No', 'Name', 'Mobile', 'Centre', 'Gender',
      'Room Booking ID', 'Check-In', 'Check-Out', 'Room Status', 'Room No',
    ];
    const sheetRows: any[][] = [];
    accommodationList.forEach((item) => {
      const bookings = Array.isArray(item.bookings) && item.bookings.length > 0 ? item.bookings : [null];
      bookings.forEach((b: any) => {
        sheetRows.push([
          sheetRows.length + 1,
          item.full_name ?? '',
          String(item.mobile ?? ''),
          item.centre ?? '',
          item.gender ?? '',
          b?.bookingid ?? '',
          b?.checkin ? String(b.checkin).slice(0, 10) : (item.check_in_date || ''),
          b?.checkout ? String(b.checkout).slice(0, 10) : (item.check_out_date || ''),
          b?.status ?? '',
          b?.roomno && b.roomno !== 'UNASSIGNED' && b.roomno !== 'RPL_UNASSIGNED' ? b.roomno : 'NA',
        ]);
      });
    });

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([headers, ...sheetRows]);
    XLSX.utils.book_append_sheet(wb, ws, 'Room Bookings');
    XLSX.writeFile(wb, 'RPL_Room_Assignment_Sheet.xlsx');
  };

  const handleBulkUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsBulkUploading(true);
    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array' });
      const sheetName = wb.SheetNames.includes('Room Bookings') ? 'Room Bookings' : wb.SheetNames[0];
      const sheet = wb.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet);

      const assignments = rows
        .map((row) => ({
          bookingid: String(row['Room Booking ID'] || '').trim(),
          roomno: String(row['Room No'] || '').trim(),
        }))
        .filter((a) => a.bookingid && a.roomno && !['NA', 'UNASSIGNED', 'RPL_UNASSIGNED'].includes(a.roomno.toUpperCase()));

      if (assignments.length === 0) {
        alert('No valid Room No entries found in the uploaded sheet.');
        return;
      }

      const res = await bulkAssignRooms(assignments);
      alert(res.message || `Updated ${res.updatedCount} room(s).`);
      onRefresh();
    } catch (err) {
      alert('Bulk upload failed: ' + (err as any).message);
    } finally {
      setIsBulkUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRoomChange = (bookingId: string, value: string) => {
    setRoomInputs((prev) => ({ ...prev, [bookingId]: value }));
  };

  const handleSaveRoom = async (bookingId: string) => {
    const roomVal = (roomInputs[bookingId] || '').trim() || 'NA';

    try {
      setSavingId(bookingId);
      await assignRoomNumber(bookingId, roomVal);
      onRefresh();
    } catch (err: any) {
      alert('Failed to assign room: ' + err.message);
    } finally {
      setSavingId(null);
    }
  };

  const handleQuickFilterRoom = (roomNo: string) => {
    setSearchTerm(roomNo);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">

      {/* ========================================================================= */}
      {/* SECTION 1: DYNAMIC ROOM ALLOTMENT SUMMARY (CLEAN LIGHT RPL THEME) */}
      {/* ========================================================================= */}
      <div className="space-y-4">

        {/* Top Summary Header & KPI Cards */}
        <div className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-5">

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center font-bold shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <h3 className="font-extrabold text-base sm:text-lg text-slate-900 leading-tight">
                    Room Allotment Summary
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-mono font-bold border border-amber-200">
                    Live Sync
                  </span>
                </div>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  Real-time bed allocation and occupancy across all Ashram tournament rooms (Standard 4 beds/room)
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-2 self-start md:self-auto">
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls"
                onChange={handleBulkUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={handleDownloadRoomSheet}
                className="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-all flex items-center space-x-1.5 shadow-xs active:scale-95 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Room Sheet</span>
              </button>
              <input
                ref={stayUploadRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handlePublishStaySheet}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => stayUploadRef.current?.click()}
                disabled={isPublishingStay}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold transition-all flex items-center space-x-1.5 shadow-xs active:scale-95 cursor-pointer"
              >
                {isPublishingStay ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                <span>{isPublishingStay ? 'Publishing...' : 'Upload /stay Sheet'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onRefresh();
                  loadStayEntries();
                }}
                className="px-3.5 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold transition-all flex items-center space-x-1.5 shadow-xs active:scale-95 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                <span>Refresh Counts</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 2: PARTICIPANT ROOM ALLOCATION & MANAGEMENT TABLE */}
      {/* ========================================================================= */}
      <div className="space-y-4">

        {/* Header & Filter Controls */}
        <div className="p-5 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
          <div className="flex flex-col md:flex-row items-center justify-between gap-3">

            <div className="flex items-center space-x-2.5">
              <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center">
                <Bed className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-base text-slate-900 leading-tight">
                  Room Allocations (from rpl_stay_allocations)
                </h3>
                <div className="flex items-center gap-1.5 mt-1">
                  <button
                    type="button"
                    onClick={() => setActiveRoomTab('registered')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      activeRoomTab === 'registered'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    Registered Stay ({accommodationList.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveRoomTab('others')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      activeRoomTab === 'others'
                        ? 'bg-amber-600 text-white border-amber-600'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    Other Allotted Rooms ({otherStayEntries.length})
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center space-x-3 w-full md:w-auto">
              {/* Search Input */}
              <div className="relative w-full md:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search name, room or centre..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>

              {/* Gender Wing Filter */}
              

              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold transition-all cursor-pointer"
                  title="Clear search filter"
                >
                  Clear
                </button>
              )}
            </div>

          </div>
        </div>

        {/* Accommodation Table */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            {activeRoomTab === 'others' ? (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-black uppercase tracking-wider text-slate-500">
                    <th className="py-3.5 px-4 w-12 text-center">Sr</th>
                    <th onClick={() => handleOtherSort('name')} className="py-3.5 px-4 cursor-pointer hover:text-slate-900 select-none">
                      Name {otherSort.key === 'name' ? (otherSort.dir === 'asc' ? '↑' : '↓') : ''}
                    </th>
                    <th onClick={() => handleOtherSort('centre')} className="py-3.5 px-4 cursor-pointer hover:text-slate-900 select-none">
                      Centre / Gender {otherSort.key === 'centre' ? (otherSort.dir === 'asc' ? '↑' : '↓') : ''}
                    </th>
                    <th onClick={() => handleOtherSort('dates')} className="py-3.5 px-4 cursor-pointer hover:text-slate-900 select-none">
                      Stay Dates {otherSort.key === 'dates' ? (otherSort.dir === 'asc' ? '↑' : '↓') : ''}
                    </th>
                    <th onClick={() => handleOtherSort('status')} className="py-3.5 px-4 cursor-pointer hover:text-slate-900 select-none">
                      Status {otherSort.key === 'status' ? (otherSort.dir === 'asc' ? '↑' : '↓') : ''}
                    </th>
                    <th onClick={() => handleOtherSort('roomNo')} className="py-3.5 px-4 cursor-pointer hover:text-slate-900 select-none">
                      Room No. {otherSort.key === 'roomNo' ? (otherSort.dir === 'asc' ? '↑' : '↓') : ''}
                    </th>
                    <th className="py-3.5 px-4 text-center">Save</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {otherStayEntries.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-16 text-slate-400">
                        {stayEntries.length === 0
                          ? 'No data in rpl_stay_allocations yet. Click "Upload /stay Sheet" above.'
                          : 'No other allotted rooms found matching your search.'}
                      </td>
                    </tr>
                  ) : (
                    otherStayEntries.map((entry, idx) => {
                      const eKey = normName(entry.name);
                      const val = otherRoomInputs[eKey] ?? (entry.roomNo && entry.roomNo.toUpperCase() !== 'NA' ? entry.roomNo : '');
                      return (
                        <tr key={`${entry.name}-${idx}`} className="hover:bg-amber-50/30">
                          <td className="py-3 px-4 text-center font-mono text-slate-400">{idx + 1}</td>
                          <td className="py-3 px-4 font-bold text-slate-900">{entry.name}</td>
                          <td className="py-3 px-4 text-slate-600">
                            {entry.centre || '-'} {entry.gender ? `• ${entry.gender}` : ''}
                          </td>
                          <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                            {entry.checkin || '2026-12-25'} → {entry.checkout || '2026-12-27'}
                          </td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 capitalize">
                              {entry.status || 'confirmed'}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <input
                              type="text"
                              placeholder="e.g. Flat 216"
                              value={val}
                              onChange={(e) => setOtherRoomInputs((prev) => ({ ...prev, [eKey]: e.target.value }))}
                              className="w-28 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400 focus:bg-white"
                            />
                          </td>
                          <td className="py-3 px-4 text-center">
                            <button
                              type="button"
                              disabled={savingStayKey === eKey}
                              onClick={() => handleSaveStayRoom(entry)}
                              className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-bold text-xs transition-all flex items-center space-x-1 mx-auto disabled:opacity-40 cursor-pointer"
                            >
                              {savingStayKey === eKey ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Save className="w-3.5 h-3.5" />
                              )}
                              <span>Save</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-black uppercase tracking-wider text-slate-500">
                  <th onClick={() => handleSort('name')} className="py-3.5 px-4 cursor-pointer hover:text-slate-900 select-none">
                    Participant {sortConfig?.key === 'name' ? (sortConfig.dir === 'asc' ? '↑' : '↓') : ''}
                  </th>
                  <th onClick={() => handleSort('centre')} className="py-3.5 px-4 cursor-pointer hover:text-slate-900 select-none">
                    Centre / Gender {sortConfig?.key === 'centre' ? (sortConfig.dir === 'asc' ? '↑' : '↓') : ''}
                  </th>
                  <th onClick={() => handleSort('dates')} className="py-3.5 px-4 cursor-pointer hover:text-slate-900 select-none">
                    Stay Dates {sortConfig?.key === 'dates' ? (sortConfig.dir === 'asc' ? '↑' : '↓') : ''}
                  </th>
                  <th onClick={() => handleSort('booking')} className="py-3.5 px-4 cursor-pointer hover:text-slate-900 select-none">
                    Booking Reference {sortConfig?.key === 'booking' ? (sortConfig.dir === 'asc' ? '↑' : '↓') : ''}
                  </th>
                  <th onClick={() => handleSort('room')} className="py-3.5 px-4 cursor-pointer hover:text-slate-900 select-none">
                    Allocated Room {sortConfig?.key === 'room' ? (sortConfig.dir === 'asc' ? '↑' : '↓') : ''}
                  </th>
                  <th className="py-3.5 px-4 text-center">Save Allocation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="text-center py-16 text-slate-400 font-bold">
                      Loading accommodation requests...
                    </td>
                  </tr>
                ) : sortedParticipants.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-16 text-slate-400">
                      No participants requiring accommodation found.
                    </td>
                  </tr>
                ) : (
                  sortedParticipants.map((item) => {
                    const mainBooking = item.bookings?.[0];
                    const bookingId = mainBooking?.bookingid || item.registration_id;
                    const currentRoom = mainBooking?.roomno || 'UNASSIGNED';
                    const inputValue =
                      roomInputs[bookingId] !== undefined
                        ? roomInputs[bookingId]
                        : currentRoom === 'UNASSIGNED' || currentRoom === 'RPL_UNASSIGNED' || currentRoom === 'NA'
                          ? ''
                          : currentRoom;

                    return (
                      <tr key={item.registration_id} className="hover:bg-slate-50/60 transition-colors">

                        {/* 1. Participant Name & Phone */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-extrabold text-slate-900">{item.full_name}</span>
                            {(item.registrationType === 'spectator' || item.general_details?.registrationType === 'spectator') && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-extrabold uppercase bg-indigo-100 text-indigo-800 border border-indigo-300">
                                Spectator
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-slate-400 font-mono block">{item.mobile}</span>
                        </td>

                        {/* 2. Centre & Gender Wing */}
                        <td className="py-3.5 px-4">
                          <span className="font-bold text-slate-800 block">{normalizeCentreName(item.centre, 'Unspecified')}</span>
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[10px] font-black uppercase mt-0.5 ${item.gender === 'Female'
                              ? 'bg-pink-100 text-pink-700'
                              : 'bg-blue-100 text-blue-700'
                              }`}
                          >
                            {item.gender}
                          </span>
                        </td>

                        {/* 3. Stay Dates */}
                        <td className="py-3.5 px-4 font-mono text-slate-700">
                          <div className="space-y-0.5">
                            <span className="font-bold block">
                              {item.check_in_date || '2026-12-24'} → {item.check_out_date || '2026-12-26'}
                            </span>
                            <span className={`text-[10px] px-1.5 py-0.2 rounded font-sans font-semibold inline-block ${item.registrationType === 'spectator' || item.general_details?.registrationType === 'spectator'
                              ? 'text-indigo-800 bg-indigo-50 border border-indigo-200'
                              : 'text-amber-700 bg-amber-50'
                              }`}>
                              {item.registrationType === 'spectator' || item.general_details?.registrationType === 'spectator'
                                ? '🎟️ 90’s Nostalgia Pass Stay (Dec 25 - Dec 27)'
                                : 'Official RPL Stay'}
                            </span>
                          </div>
                        </td>

                        {/* 4. Booking Reference */}
                        <td className="py-3.5 px-4 font-mono text-[11px] text-slate-500">
                          {mainBooking?.bookingid ? (
                            <span>{mainBooking.bookingid.slice(0, 8)}...</span>
                          ) : (
                            <span className="italic text-slate-400">Direct Entry</span>
                          )}
                        </td>

                        {/* 5. Editable Room Number Input (from rpl_stay_allocations) */}
                        <td className="py-3.5 px-4">
                          {(() => {
                            const stayRow = findStayEntry(item.full_name);
                            const eKey = normName(stayRow?.name || item.full_name);
                            const roomFromStay = stayRow?.roomNo && stayRow.roomNo.toUpperCase() !== 'NA' ? stayRow.roomNo : '';
                            const val = otherRoomInputs[eKey] ?? roomFromStay;
                            return (
                              <div className="flex items-center space-x-2">
                                <input
                                  type="text"
                                  placeholder="e.g. 14, Flat 216"
                                  value={val}
                                  onChange={(e) => setOtherRoomInputs((prev) => ({ ...prev, [eKey]: e.target.value }))}
                                  className="w-32 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400 focus:bg-white transition-all shadow-inner"
                                />
                                {roomFromStay && (
                                  <span className="text-[10px] font-bold text-emerald-600 flex items-center space-x-1">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>Assigned</span>
                                  </span>
                                )}
                              </div>
                            );
                          })()}
                        </td>

                        {/* 6. Save Button (saves to rpl_stay_allocations) */}
                        <td className="py-3.5 px-4 text-center">
                          <button
                            type="button"
                            disabled={savingStayKey === normName(item.full_name)}
                            onClick={() => {
                              const stayRow = findStayEntry(item.full_name);
                              const eKey = normName(stayRow?.name || item.full_name);
                              handleSaveStayRoom({
                                name: stayRow?.name || item.full_name,
                                roomNo: otherRoomInputs[eKey] ?? stayRow?.roomNo ?? 'NA',
                                centre: normalizeCentreName(item.centre, ''),
                                gender: item.gender || '',
                                checkin: item.check_in_date || '2026-12-25',
                                checkout: item.check_out_date || '2026-12-27',
                              });
                            }}
                            className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-bold text-xs transition-all flex items-center space-x-1 mx-auto disabled:opacity-40 cursor-pointer"
                          >
                            {savingStayKey === normName(item.full_name) ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Save className="w-3.5 h-3.5" />
                            )}
                            <span>Save</span>
                          </button>
                        </td>

                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
            )}
          </div>
        </div>

      </div>

    </div>
  );
}
