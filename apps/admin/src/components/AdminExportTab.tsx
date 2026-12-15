import React, { useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  Shirt,
  Trophy,
  Bed,
  Sparkles,
  CheckCircle2,
  CreditCard,
  RefreshCw,
  Ticket,
} from 'lucide-react';
import {
  exportMasterRegistrations,
  exportJerseyVendorSheet,
  exportTeamWiseJerseySheet,
  exportSportSquadSheet,
  exportAccommodationGateList,
  exportTransactionsLedger,
  exportKitDistributionSheet,
  exportNostalgiaGamesSheet,
  exportRoomFoodReport,
} from '@/lib/exportUtils';
import { fetchAdminTransactions, fetchRoomFoodExport } from '@/lib/api';

interface AdminExportTabProps {
  registrations: any[];
  accommodationList: any[];
}

export function AdminExportTab({ registrations, accommodationList }: AdminExportTabProps) {
  const [isExportingLedger, setIsExportingLedger] = useState(false);
  const [isExportingRoomFood, setIsExportingRoomFood] = useState(false);

  const handleExportRoomFood = async () => {
    setIsExportingRoomFood(true);
    try {
      const res = await fetchRoomFoodExport();
      if (res && res.data) {
        exportRoomFoodReport(res.data);
      }
    } catch (err) {
      alert('Failed to export Room & Food report: ' + (err as any).message);
    } finally {
      setIsExportingRoomFood(false);
    }
  };

  const archivedCount = registrations.filter((r) => Boolean(r.is_archived || r.general_details?.isArchived)).length;
  const activeCount = registrations.length - archivedCount;

  const handleExportLedger = async () => {
    setIsExportingLedger(true);
    try {
      const res = await fetchAdminTransactions({ status: undefined });
      if (res && res.transactions) {
        exportTransactionsLedger(res.transactions);
      }
    } catch (err) {
      alert('Failed to export transaction ledger: ' + (err as any).message);
    } finally {
      setIsExportingLedger(false);
    }
  };
  return (
    <div className="space-y-6 animate-in fade-in duration-300">

      {/* Overview Intro */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/15 border border-amber-300 shadow-sm flex items-center justify-between">
        <div className="space-y-1">
          <h3 className="font-extrabold text-base sm:text-lg text-slate-900 flex items-center space-x-2">
            <FileSpreadsheet className="w-5 h-5 text-amber-600" />
            <span>1-Click Excel & CSV Export Hub</span>
          </h3>
          <p className="text-xs text-slate-600 font-medium max-w-xl">
            Download production-ready reports for uniform manufacturers, sport team captains, auctioneers, and Ashram security reception.
          </p>
        </div>
        <span className="hidden sm:inline-block px-3 py-1 bg-white border border-amber-300 rounded-full text-xs font-black text-amber-900 shadow-sm">
          {activeCount} Active{archivedCount > 0 ? ` • ${archivedCount} Archived` : ''}
        </span>
      </div>

      {/* Export Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

        {/* Room & Food Booking Report */}
        <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm hover:border-amber-300 transition-all flex flex-col justify-between space-y-5">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
              <Bed className="w-5 h-5" />
            </div>
            <h4 className="font-extrabold text-sm text-slate-900">Room & Food Booking Report</h4>
            <p className="text-xs text-slate-500 font-medium leading-relaxed">
              Combined export of all active participants with their Aashray room booking (ID, room no, dates, status) and Dec 25–27 food booking details.
            </p>
          </div>
          <button
            onClick={handleExportRoomFood}
            disabled={isExportingRoomFood}
            className="w-full py-2.5 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center space-x-2 transition-colors cursor-pointer"
          >
            {isExportingRoomFood ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            <span>{isExportingRoomFood ? 'Generating Excel...' : 'Download Room & Food Excel'}</span>
          </button>
        </div>

        {/* 1. Master Database Export */}
        <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <h4 className="font-extrabold text-base text-slate-900">Master Registration Database</h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              Complete raw database export with participant identity, contact details, stay dates, payment verification, and Drive links.
            </p>
          </div>
          <button
            type="button"
            onClick={() => exportMasterRegistrations(registrations)}
            className="w-full py-2.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-bold text-xs flex items-center justify-center space-x-2 transition-all shadow-sm active:scale-98"
          >
            <Download className="w-4 h-4" />
            <span>Download Master CSV ({registrations.length} Rows)</span>
          </button>
        </div>

        {/* 2. Jersey Manufacturing Order Sheet */}
        <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-2xl bg-orange-100 text-orange-800 flex items-center justify-center">
              <Shirt className="w-5 h-5" />
            </div>
            <h4 className="font-extrabold text-base text-slate-900">Jersey Vendor Production Sheet</h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              Clean sheet for uniform printers containing Player Name, Custom Name on Jersey Back, Preferred Number, and T-shirt Size.
            </p>
          </div>
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => exportJerseyVendorSheet(registrations)}
              className="w-full py-2.5 rounded-2xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs flex items-center justify-center space-x-2 transition-all shadow-sm active:scale-98 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download Player-Wise Jersey Sheet</span>
            </button>
            <button
              type="button"
              onClick={() => exportTeamWiseJerseySheet(registrations)}
              className="w-full py-2.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-bold text-xs flex items-center justify-center space-x-2 transition-all shadow-sm active:scale-98 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download Team-Wise Jersey Sheet</span>
            </button>
          </div>
        </div>

        {/* 3. Cricket Auction List */}
        <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center">
              <Trophy className="w-5 h-5" />
            </div>
            <h4 className="font-extrabold text-base text-slate-900">Cricket Squad & Auction Sheet</h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              Formatted player pool for Cricket team captains with playing roles, batting/bowling style, and match experience.
            </p>
          </div>
          <button
            type="button"
            onClick={() => exportSportSquadSheet(registrations, 'cricket', 'Cricket')}
            className="w-full py-2.5 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs flex items-center justify-center space-x-2 transition-all shadow-sm active:scale-98"
          >
            <Download className="w-4 h-4" />
            <span>Download Cricket Squad CSV</span>
          </button>
        </div>

        {/* 4. Table Tennis League Draw Sheet */}
        <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-2xl bg-sky-100 text-sky-800 flex items-center justify-center">
              <Trophy className="w-5 h-5" />
            </div>
            <h4 className="font-extrabold text-base text-slate-900">Table Tennis Tournament Draw Sheet</h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              Singles and doubles player pool categorized by grip style (Shakehand/Penhold) and experience for fixtures and bracket scheduling.
            </p>
          </div>
          <button
            type="button"
            onClick={() => exportSportSquadSheet(registrations, 'table-tennis', 'Table_Tennis')}
            className="w-full py-2.5 rounded-2xl bg-sky-700 hover:bg-sky-800 text-white font-bold text-xs flex items-center justify-center space-x-2 transition-all shadow-sm active:scale-98 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download Table Tennis Draw CSV</span>
          </button>
        </div>

        {/* 5. Carrom League Draw Sheet */}
        <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-2xl bg-purple-100 text-purple-800 flex items-center justify-center">
              <Trophy className="w-5 h-5" />
            </div>
            <h4 className="font-extrabold text-base text-slate-900">Carrom League Draw Sheet</h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              Player list with strike style, preferred grip, and skill level for board allocations and tournament draw scheduling.
            </p>
          </div>
          <button
            type="button"
            onClick={() => exportSportSquadSheet(registrations, 'carrom', 'Carrom')}
            className="w-full py-2.5 rounded-2xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs flex items-center justify-center space-x-2 transition-all shadow-sm active:scale-98 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download Carrom Draw CSV</span>
          </button>
        </div>

        {/* 5. Football Roster */}
        <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-2xl bg-blue-100 text-blue-800 flex items-center justify-center">
              <Trophy className="w-5 h-5" />
            </div>
            <h4 className="font-extrabold text-base text-slate-900">Football League Roster</h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              Player list grouped by field position (Forward, Midfield, Defense, Goalkeeper) and dominant foot.
            </p>
          </div>
          <button
            type="button"
            onClick={() => exportSportSquadSheet(registrations, 'football', 'Football')}
            className="w-full py-2.5 rounded-2xl bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs flex items-center justify-center space-x-2 transition-all shadow-sm active:scale-98"
          >
            <Download className="w-4 h-4" />
            <span>Download Football Roster CSV</span>
          </button>
        </div>

        {/* 6. Accommodation & Ashram Gate List */}
        <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-2xl bg-purple-100 text-purple-800 flex items-center justify-center">
              <Bed className="w-5 h-5" />
            </div>
            <h4 className="font-extrabold text-base text-slate-900">Ashram Gate & Room Allotment List</h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              Official guest check-in sheet with stay dates and allocated room numbers for Ashram security reception.
            </p>
          </div>
          <button
            type="button"
            onClick={() => exportAccommodationGateList(accommodationList)}
            className="w-full py-2.5 rounded-2xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs flex items-center justify-center space-x-2 transition-all shadow-sm active:scale-98"
          >
            <Download className="w-4 h-4" />
            <span>Download Ashram Gate List</span>
          </button>
        </div>

        {/* 7. Razorpay Financial Audit & Reconciliation Ledger */}
        <div className="p-6 rounded-3xl bg-white border border-emerald-200 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4 bg-gradient-to-br from-white to-emerald-50/20">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center">
              <CreditCard className="w-5 h-5" />
            </div>
            <h4 className="font-extrabold text-base text-slate-900">Razorpay Financial Audit Ledger</h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              Official transaction reconciliation export from <code className="text-emerald-700 font-mono">rpl_transactions</code> with Order IDs, Payment IDs/UTRs, Player Names, and Bank Statuses.
            </p>
          </div>
          <button
            type="button"
            disabled={isExportingLedger}
            onClick={handleExportLedger}
            className="w-full py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center space-x-2 transition-all shadow-sm active:scale-98 disabled:opacity-50"
          >
            {isExportingLedger ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            <span>{isExportingLedger ? 'Generating Ledger...' : 'Download Financial Audit Ledger CSV'}</span>
          </button>
        </div>

        {/* 8. Tournament Kit & Jersey Distribution Checklist */}
        <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <h4 className="font-extrabold text-base text-slate-900">Kit & Jersey Distribution Checklist</h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              Printable sign-off sheet for registration desk volunteers to verify player payment status, hand over kit & jersey, and collect receiver signatures.
            </p>
          </div>
          <button
            type="button"
            onClick={() => exportKitDistributionSheet(registrations)}
            className="w-full py-2.5 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs flex items-center justify-center space-x-2 transition-all shadow-sm active:scale-98"
          >
            <Download className="w-4 h-4" />
            <span>Download Kit Handover Checklist CSV</span>
          </button>
        </div>

        {/* 9. 90’s Nostalgia Pass Roster */}
        <div className="p-6 rounded-3xl bg-white border border-indigo-200 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4 bg-gradient-to-br from-white to-indigo-50/20">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-2xl bg-indigo-100 text-indigo-800 flex items-center justify-center">
              <Ticket className="w-5 h-5" />
            </div>
            <h4 className="font-extrabold text-base text-slate-900">90’s Nostalgia Pass & Roster</h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              Active spectators list with stay package (₹3,000), T-Shirt add-on status, and 90’s Nostalgia Games enrolled.
            </p>
          </div>
          <button
            type="button"
            onClick={() => exportSportSquadSheet(registrations, 'spectator', 'Spectator_Pass')}
            className="w-full py-2.5 rounded-2xl bg-indigo-700 hover:bg-indigo-800 text-white font-bold text-xs flex items-center justify-center space-x-2 transition-all shadow-sm active:scale-98"
          >
            <Download className="w-4 h-4" />
            <span>Download 90’s Nostalgia Pass Roster CSV</span>
          </button>
        </div>

        {/* 10. Women's League Squad Sheet */}
        <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-2xl bg-pink-100 text-pink-800 flex items-center justify-center">
              <Trophy className="w-5 h-5" />
            </div>
            <h4 className="font-extrabold text-base text-slate-900">Women’s League Squad Sheet</h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              Active Women’s League players with category, playing role, experience level, centre, and payment status.
            </p>
          </div>
          <button
            type="button"
            onClick={() => exportSportSquadSheet(registrations, 'womens-sports', 'Womens_League')}
            className="w-full py-2.5 rounded-2xl bg-pink-700 hover:bg-pink-800 text-white font-bold text-xs flex items-center justify-center space-x-2 transition-all shadow-sm active:scale-98 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download Women’s League CSV</span>
          </button>
        </div>

        {/* 11. Kaccha Pakka Cricket League Sheet */}
        <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-2xl bg-teal-100 text-teal-800 flex items-center justify-center">
              <Trophy className="w-5 h-5" />
            </div>
            <h4 className="font-extrabold text-base text-slate-900">Kaccha Pakka Cricket League Sheet</h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              Enrolled Kaccha Pakka Cricket League participants with contact info, centre, and payment verification.
            </p>
          </div>
          <button
            type="button"
            onClick={() => exportSportSquadSheet(registrations, 'kaccha-pakka', 'Kaccha_Pakka_Cricket')}
            className="w-full py-2.5 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs flex items-center justify-center space-x-2 transition-all shadow-sm active:scale-98 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download Kaccha Pakka CSV</span>
          </button>
        </div>

        {/* 12. 90's Nostalgia Games Coordinator Sheet */}
        <div className="p-6 rounded-3xl bg-white border border-amber-200 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4 bg-gradient-to-br from-white to-amber-50/30">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <h4 className="font-extrabold text-base text-slate-900">90’s Nostalgia Games Coordinator Sheet</h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              All participants opted into 90’s Nostalgia Games with individual Yes/No columns for Lemon and Spoon with Book Balance, Pick and Drop Race, Three Legged Race, Skipping Race, and Duck Race.
            </p>
          </div>
          <button
            type="button"
            onClick={() => exportNostalgiaGamesSheet(registrations)}
            className="w-full py-2.5 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs flex items-center justify-center space-x-2 transition-all shadow-sm active:scale-98 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download 90’s Nostalgia Games CSV</span>
          </button>
        </div>

      </div>

    </div>
  );
}
