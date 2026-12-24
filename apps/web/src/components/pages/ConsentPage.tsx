import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, FileCheck2, Search, ShieldCheck } from 'lucide-react';
import { Footer } from '@/components/layout/Footer';

interface ConsentPageProps {
  onBackToHome: () => void;
  onRegisterClick?: () => void;
  onCheckPassClick?: () => void;
}

interface ConsentParticipant {
  id: string;
  fullName: string;
  mobile: string;
  centre: string;
  age?: string | number;
  residingAt?: string;
  teamName?: string;
  emergencyContact?: string;
  guardianName?: string;
  guardianMobile?: string;
  isKachha?: boolean;
  paymentStatus: string;
  consentAccepted: boolean;
  consentAcceptedAt: string | null;
}

const RAW_API_BASE =
  (import.meta as any).env?.VITE_API_URL ||
  (typeof window !== 'undefined' && window.location.hostname === 'localhost'
    ? 'http://localhost:5005'
    : 'https://rpl-api-w3x1.onrender.com');
const API_BASE = RAW_API_BASE.replace(/\/+$/, '').replace(/\/api$/, '');

export const ConsentPage: React.FC<ConsentPageProps> = ({
  onBackToHome,
  onRegisterClick,
  onCheckPassClick,
}) => {
  const [mobile, setMobile] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [participants, setParticipants] = useState<ConsentParticipant[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [accepted, setAccepted] = useState(false);
  const [age, setAge] = useState('');
  const [residingAt, setResidingAt] = useState('');
  const [teamName, setTeamName] = useState('');
  const [emergencyContactName, setEmergencyContactName] = useState('');
  const [emergencyContactMobile, setEmergencyContactMobile] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [guardianMobile, setGuardianMobile] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const prefillDetails = (p?: ConsentParticipant | null) => {
    setAge(p?.age !== undefined && p?.age !== null ? String(p.age) : '');
    setResidingAt(p?.residingAt || '');
    setTeamName(p?.teamName || '');
    const rawEc = p?.emergencyContact || '';
    const ecParts = rawEc.split(/\s*-\s*/);
    setEmergencyContactName(ecParts[0] || '');
    setEmergencyContactMobile(ecParts[1] || '');
    setGuardianName(p?.guardianName || '');
    setGuardianMobile(p?.guardianMobile || '');
  };
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedInfo, setSubmittedInfo] = useState<{
    fullName: string;
    consentAcceptedAt: string;
  } | null>(null);

  const selectedParticipant = participants.find((p) => p.id === selectedId) || null;
  const isSubmitted = Boolean(selectedParticipant?.consentAccepted || submittedInfo);

  const handleLookup = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const digits = mobile.replace(/\D/g, '').slice(-10);
    if (digits.length !== 10) {
      setLookupError('Please enter a valid 10-digit mobile number.');
      return;
    }
    setLookupLoading(true);
    setLookupError(null);
    setSubmitError(null);
    setSubmittedInfo(null);
    setAccepted(false);
    try {
      const res = await fetch(`${API_BASE}/api/consent/lookup?mobile=${digits}`);
      const data = await res.json();
      if (!res.ok || !data?.participants?.length) {
        setParticipants([]);
        setSelectedId('');
        setLookupError(data?.error || 'No active registration found for this mobile number.');
        return;
      }
      setParticipants(data.participants);
      setSelectedId(data.participants[0].id);
      prefillDetails(data.participants[0]);
    } catch {
      setLookupError('Could not connect to server. Please try again.');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedParticipant) return;
    if (!age.trim() || !residingAt.trim() || !teamName.trim()) {
      setSubmitError('Please fill in Age, Residing At, and Team Name.');
      return;
    }
    if (!emergencyContactName.trim() || !emergencyContactMobile.trim()) {
      setSubmitError('Please fill in Emergency Contact Name and Mobile.');
      return;
    }
    if (selectedParticipant.isKachha && (!guardianName.trim() || !guardianMobile.trim())) {
      setSubmitError('Please fill in Parent / Guardian Name and Mobile.');
      return;
    }
    if (!accepted) {
      setSubmitError('Please tick the checkbox to confirm your consent.');
      return;
    }
    const emergencyContact = `${emergencyContactName.trim()} - ${emergencyContactMobile.trim()}`;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch(`${API_BASE}/api/consent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          registrationId: selectedParticipant.id,
          accepted: true,
          age,
          residingAt,
          teamName,
          emergencyContact,
          guardianName: selectedParticipant.isKachha ? guardianName : '',
          guardianMobile: selectedParticipant.isKachha ? guardianMobile : '',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setSubmitError(data?.error || 'Failed to save consent. Please try again.');
        return;
      }
      setSubmittedInfo({
        fullName: data.fullName || selectedParticipant.fullName,
        consentAcceptedAt: data.consentAcceptedAt,
      });
      setParticipants((prev) =>
        prev.map((p) =>
          p.id === selectedParticipant.id
            ? { ...p, consentAccepted: true, consentAcceptedAt: data.consentAcceptedAt }
            : p
        )
      );
    } catch {
      setSubmitError('Could not save consent. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans flex flex-col">
      {/* Sticky Header */}
      <header className="bg-white/95 backdrop-blur-md border-b border-slate-200 sticky top-0 z-40 shadow-2xs">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToHome}
            className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-700 hover:text-amber-600 transition-colors cursor-pointer group"
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
            <span>Back to Home</span>
          </button>
          <div className="flex items-center gap-2">
            <img src="/rpl-logo.png" alt="RPL Logo" className="h-6 w-auto object-contain" />
            <span className="hidden sm:inline text-xs font-black uppercase tracking-wider text-slate-900 font-display">
              Participant Consent
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
        {/* Title */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-bold uppercase tracking-widest">
            <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
            <span>RPL Season 9</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 font-display tracking-tight">
            Participant Declaration, Assumption of Risk, Waiver and Release
          </h1>
          <p className="text-xs sm:text-sm italic text-slate-600 max-w-xl mx-auto">
            (To be signed by every Participant before taking part, and by a parent / guardian if the Participant is below 18 years)
          </p>
        </div>

        {/* Mobile Lookup Card */}
        <form
          onSubmit={handleLookup}
          className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-3"
        >
          <label className="block text-xs font-black uppercase tracking-wider text-slate-600">
            Registered Mobile Number
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="tel"
              inputMode="numeric"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="Enter 10-digit mobile number"
              className="flex-1 px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
            <button
              type="submit"
              disabled={lookupLoading}
              className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Search className="w-4 h-4" />
              <span>{lookupLoading ? 'Checking...' : 'Find My Name'}</span>
            </button>
          </div>
          {lookupError && (
            <p className="text-xs font-semibold text-rose-600">{lookupError}</p>
          )}
        </form>

        {/* Disclaimer & Submit Form */}
        {selectedParticipant && (
          <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-7 shadow-xs space-y-5">
            {participants.length > 1 && (
              <div className="space-y-1.5">
                <label className="block text-xs font-black uppercase tracking-wider text-slate-600">
                  Select Participant
                </label>
                <select
                  value={selectedId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedId(nextId);
                    prefillDetails(participants.find((p) => p.id === nextId));
                    setAccepted(false);
                    setSubmitError(null);
                    setSubmittedInfo(null);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-900"
                >
                  {participants.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName} {p.centre ? `(${p.centre})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600">
                  Participant Name
                </label>
                <input
                  type="text"
                  readOnly
                  value={selectedParticipant.fullName}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 border border-slate-200 text-sm font-bold text-slate-900"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600">
                  Age (Years)
                </label>
                <input
                  type="number"
                  min="1"
                  max="120"
                  readOnly={isSubmitted}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="Enter your age"
                  className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 ${isSubmitted ? 'bg-slate-100 cursor-not-allowed' : 'bg-slate-50'}`}
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600">
                  Residing At
                </label>
                <input
                  type="text"
                  readOnly={isSubmitted}
                  value={residingAt}
                  onChange={(e) => setResidingAt(e.target.value)}
                  placeholder="Enter city / address"
                  className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 ${isSubmitted ? 'bg-slate-100 cursor-not-allowed' : 'bg-slate-50'}`}
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600">
                  Team Name
                </label>
                <input
                  type="text"
                  readOnly={isSubmitted}
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  placeholder="Enter your team name"
                  className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 ${isSubmitted ? 'bg-slate-100 cursor-not-allowed' : 'bg-slate-50'}`}
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600">
                  Emergency Contact Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  readOnly={isSubmitted}
                  value={emergencyContactName}
                  onChange={(e) => setEmergencyContactName(e.target.value)}
                  placeholder="e.g., Ramesh Shah"
                  className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 ${isSubmitted ? 'bg-slate-100 cursor-not-allowed' : 'bg-slate-50'}`}
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600">
                  Emergency Contact Mobile <span className="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  required
                  readOnly={isSubmitted}
                  value={emergencyContactMobile}
                  onChange={(e) => setEmergencyContactMobile(e.target.value)}
                  placeholder="e.g., 98XXXXXXXX"
                  className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 ${isSubmitted ? 'bg-slate-100 cursor-not-allowed' : 'bg-slate-50'}`}
                />
              </div>
              {selectedParticipant.isKachha && (
                <>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600">
                      Parent / Guardian Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      readOnly={isSubmitted}
                      value={guardianName}
                      onChange={(e) => setGuardianName(e.target.value)}
                      placeholder="Parent / Guardian Name"
                      className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 ${isSubmitted ? 'bg-slate-100 cursor-not-allowed' : 'bg-slate-50'}`}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600">
                      Parent / Guardian Mobile <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      required
                      readOnly={isSubmitted}
                      value={guardianMobile}
                      onChange={(e) => setGuardianMobile(e.target.value)}
                      placeholder="Parent / Guardian Mobile"
                      className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 ${isSubmitted ? 'bg-slate-100 cursor-not-allowed' : 'bg-slate-50'}`}
                    />
                  </div>
                </>
              )}
            </div>

            {selectedParticipant.consentAccepted || submittedInfo ? (
              <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="text-sm font-extrabold text-emerald-900">
                    Consent Recorded Successfully
                  </h3>
                  <p className="text-xs text-emerald-800">
                    Thank you, <strong>{submittedInfo?.fullName || selectedParticipant.fullName}</strong>. Your consent was recorded on{' '}
                    <strong>
                      {new Date(
                        submittedInfo?.consentAcceptedAt || selectedParticipant.consentAcceptedAt || Date.now()
                      ).toLocaleString('en-IN')}
                    </strong>
                    .
                  </p>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 text-xs sm:text-sm text-slate-700 leading-relaxed">
                  <div className="text-center space-y-1 pb-1">
                    <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">
                      Annexure B
                    </p>
                    <p className="text-sm sm:text-base font-extrabold text-slate-900">
                      Participant Declaration, Assumption of Risk, Waiver and Release
                    </p>
                    <p className="text-[11px] sm:text-xs italic text-slate-600">
                      (To be signed by every Participant before taking part, and by a parent / guardian if the Participant is below 18 years)
                    </p>
                  </div>
                  <p className="text-slate-900">
                    I, <strong>{selectedParticipant.fullName}</strong>, aged <strong>{age || '____'}</strong> years, residing at <strong>{residingAt || '________________'}</strong>, a member of the team <strong>{teamName || '________________'}</strong>, wish to take part in the tournament <strong>RPL Season 9</strong> (the &ldquo;Tournament&rdquo;) organised by <strong>RPL Events</strong> (the &ldquo;Organiser&rdquo;) at the premises of <strong>SHRIMAD RAJCHANDRA AATMA TATVA RESEARCH CENTRE</strong> (the &ldquo;Venue Provider&rdquo;).
                  </p>
                  <p className="font-semibold text-slate-900">I declare and agree as follows:</p>
                  <ol className="list-decimal pl-5 space-y-2.5">
                    <li>
                      I understand that the Tournament is organised solely by the Organiser, and that the Venue Provider has only provided its premises on a licence basis and is not an organiser, sponsor or partner of the Tournament.
                    </li>
                    <li>
                      I am physically and medically fit to play cricket. I have no medical condition that makes it unsafe for me to participate, and I have disclosed any relevant condition to the Organiser.
                    </li>
                    <li>
                      I understand that cricket involves risks, including injury from the ball, bat, collisions, falls, heat and weather, and I voluntarily accept these risks.
                    </li>
                    <li>
                      I shall follow the rules of the Tournament and of the Venue Provider, use appropriate protective equipment, and behave in a disciplined manner.
                    </li>
                    <li>
                      I release and discharge the Venue Provider, its trustees, office bearers and staff from all claims for any injury, illness, death, or loss of or damage to my belongings arising from my participation or presence at the premises. Any claim I may have in connection with the Tournament shall be made only against the Organiser.
                    </li>
                    <li>
                      I consent to receiving first aid or emergency medical treatment if required, at my own cost or under the Organiser&apos;s insurance, as applicable.
                    </li>
                    <li>
                      I shall be responsible for any damage caused by me to the premises of the Venue Provider.
                    </li>
                  </ol>
                  <div className="pt-3 border-t border-slate-200 space-y-1.5 text-slate-900">
                    <p>
                      <span className="font-semibold">Participant:</span>{' '}
                      <strong>{selectedParticipant.fullName}</strong>{' '}
                      <span className="ml-4 font-semibold">Date:</span>{' '}
                      <strong>{new Date().toLocaleDateString('en-IN')}</strong>
                    </p>
                    <p>
                      <span className="font-semibold">Emergency contact (name &amp; mobile):</span>{' '}
                      <strong>
                        {emergencyContactName || emergencyContactMobile
                          ? `${emergencyContactName || '____'} - ${emergencyContactMobile || '____'}`
                          : '________________'}
                      </strong>
                    </p>
                  </div>
                  {selectedParticipant.isKachha && (
                    <div className="pt-3 border-t border-slate-200 space-y-2.5">
                      <p className="font-bold text-slate-900">
                        Parent / Guardian Consent (for Participants below 18 years)
                      </p>
                      <p>
                        I, <strong>{guardianName || '________________'}</strong>, being the parent / guardian of the above Participant, have read this declaration, consent to his / her participation and agree to its terms on his / her behalf and on my own behalf.
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                        <input
                          type="text"
                          value={guardianName}
                          onChange={(e) => setGuardianName(e.target.value)}
                          placeholder="Parent / Guardian Name"
                          className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm font-semibold text-slate-900"
                        />
                        <input
                          type="tel"
                          inputMode="numeric"
                          value={guardianMobile}
                          onChange={(e) => setGuardianMobile(e.target.value)}
                          placeholder="Parent / Guardian Mobile"
                          className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm font-semibold text-slate-900"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={accepted}
                    onChange={(e) => {
                      setAccepted(e.target.checked);
                      if (e.target.checked) setSubmitError(null);
                    }}
                    className="mt-0.5 w-4 h-4 accent-amber-600 cursor-pointer shrink-0"
                  />
                  <span className="text-xs sm:text-sm font-semibold text-slate-900">
                    I have read, understood, and agree to the terms above and wish to participate in the event.
                  </span>
                </label>

                {submitError && (
                  <p className="text-xs font-semibold text-rose-600">{submitError}</p>
                )}

                <button
                  type="submit"
                  disabled={submitting || !accepted}
                  className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-xs transition-colors"
                >
                  <FileCheck2 className="w-4 h-4" />
                  <span>{submitting ? 'Submitting...' : 'Submit Consent'}</span>
                </button>
              </form>
            )}
          </div>
        )}
      </main>

      <Footer
        onRegisterClick={onRegisterClick || onBackToHome}
        onCheckPassClick={onCheckPassClick || onBackToHome}
      />
    </div>
  );
};
