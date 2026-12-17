import { API_BASE_URL } from '@/lib/api';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import { cleanPhoneNumber, registrationSchema, RegistrationSchemaType } from '@/lib/validation';
import { SportType, RegistrationFormData, DynamicField } from '@/types';
import {
  uploadFileToDrive,
  submitRegistration,
  fetchRegistrationFields,
  lookupMumukshu,
  lookupReferrer,
  createRazorpayOrder,
  verifyRazorpayPayment,
  reportRazorpayPaymentFailure,
  fetchRegistrationStatus,
} from '@/lib/api';
import { compressImage } from '@/lib/imageCompressor';
import { getDriveDirectImageUrl } from '@/lib/exportUtils';
import { DynamicFieldRenderer } from '@/components/ui/DynamicFieldRenderer';
import { useEscapeKey } from '@/lib/useEscapeKey';

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve(false);
    if ((window as any).Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

import { RegistrationTicket } from '@/components/ui/RegistrationTicket';
import { InView } from '@/components/ui/in-view';
import BasicDropdown, { DropdownItem } from '@/components/ui/accordion-2';
import { OptionSelector } from '@/components/ui/OptionSelector';
import { ModernDatePicker } from '@/components/ui/ModernDatePicker';
import { CountryCodeSelect } from '@/components/ui/CountryCodeSelect';
import {
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Upload,
  Camera,
  Sparkles,
  ShieldCheck,
  Mail,
  Shirt,
  User,
  Users,
  Phone,
  MapPin,
  Calendar,
  Utensils,
  Home,
  DoorOpen,
  Check,
  Zap,
  ChevronDown,
  X,
  Search,
  Loader2,
  Copy,
  CreditCard,
  ExternalLink,
  Printer,
  ZoomIn,
  Maximize2,
  Clock,
  Info,
  Trophy,
  MessageSquare,
  Lock,
} from 'lucide-react';

interface RegistrationPageProps {
  initialLeague?: string;
  initialPrefillData?: {
    mobile?: string;
    fullName?: string;
    email?: string;
    gender?: string;
    dateOfBirth?: string;
    centre?: string;
    cardNo?: string;
  } | null;
  onBackToHome: () => void;
  onOpenCheckStatus?: (mobile?: string) => void;
}

interface SportOption {
  id: SportType;
  name: string;
  category: string;
  emoji: string;
  colorBg: string;
  colorBorder: string;
  colorBadge: string;
  description?: string;
}

export const PRIMARY_SPORTS: SportType[] = ['cricket', 'womens-sports', 'kaccha-pakka', 'football', 'table-tennis', 'carrom'];

const CENTRE_LIST = [
  'Ahmedabad',
  'Anand',
  'Andheri',
  'Banglore',
  'Bhandup',
  'Bhayandar',
  'Borivali',
  'Canada',
  'Chembur',
  'Chennai',
  'Coimbatore',
  'Dahisar',
  'Delhi',
  'Dhule',
  'Dombivali',
  'Dubai',
  'Ghatkopar',
  'Hyderabad',
  'Jabalpur',
  'Jamshedpur',
  'Kandivali',
  'Khar',
  'Kolkata',
  'Kuwait',
  'Mahim',
  'Malad',
  'Matunga',
  'Mulund',
  'Nagpur',
  'Nagri',
  'New Mumbai',
  'Pondicherry',
  'Pune',
  'Raipur',
  'Raj Nagar',
  'Rajim',
  'Rajkot',
  'Rajnandgaon',
  'Ranchi',
  'Santacruz',
  'South Bombay',
  'Thane',
  'UAE',
  'USA East Coast',
  'USA West Coast',
  'Vile Parla',
  'Wadala',
] as const;

const AVAILABLE_SPORTS: SportOption[] = [
  {
    id: 'cricket',
    name: 'RPL Cricket League',
    category: 'High-Energy Turf Arena',
    emoji: '🏏',
    colorBg: 'bg-amber-50',
    colorBorder: 'border-amber-400',
    colorBadge: 'bg-amber-100 text-amber-900 border-amber-300',
  },
  {
    id: 'womens-sports',
    name: "Women's Cricket League",
    category: "Women's Multi-Sport League",
    emoji: '🏏',
    colorBg: 'bg-pink-50',
    colorBorder: 'border-pink-400',
    colorBadge: 'bg-pink-100 text-pink-900 border-pink-300',
  },
  {
    id: 'kaccha-pakka',
    name: 'Kaccha Pakka Cricket League',
    category: 'Junior & Veteran League (Age ≤16 & ≥56)',
    emoji: '🏏',
    colorBg: 'bg-amber-50',
    colorBorder: 'border-amber-400',
    colorBadge: 'bg-amber-100 text-amber-900 border-amber-300',
    description: 'At Kaccha Pakka Cricket League we bring in the energy and talent of our young stars age below 16 and experience of our young at our heart stars age 56 and above',
  },
  {
    id: 'football',
    name: 'Football League',
    category: 'Turf Football Championship',
    emoji: '⚽',
    colorBg: 'bg-emerald-50',
    colorBorder: 'border-emerald-400',
    colorBadge: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  },
  {
    id: 'table-tennis',
    name: 'Table Tennis League',
    category: 'Fast-Paced Speed & Spin Arena',
    emoji: '🏓',
    colorBg: 'bg-indigo-50',
    colorBorder: 'border-indigo-400',
    colorBadge: 'bg-indigo-100 text-indigo-900 border-indigo-300',
  },
  {
    id: 'carrom',
    name: 'Carrom League',
    category: 'Strike & Pocket Mastery',
    emoji: '🎯',
    colorBg: 'bg-purple-50',
    colorBorder: 'border-purple-400',
    colorBadge: 'bg-purple-100 text-purple-900 border-purple-300',
  },
];

export const NOSTALGIA_SPORTS = [
  { id: 'Lemon and Spoon with Book Balance', name: 'Lemon and Spoon with Book Balance', emoji: '🍋', isLeagueMatch: false },
  { id: 'Duck Race', name: 'Duck Race', emoji: '🦆', isLeagueMatch: false },
  { id: 'Skipping Race', name: 'Skipping Race', emoji: '🪢', isLeagueMatch: false },
  { id: 'Three Legged Race', name: 'Three Legged Race', emoji: '⭕', isLeagueMatch: false },
  { id: 'Pick and Drop Race', name: 'Pick and Drop Race', emoji: '🏃', isLeagueMatch: false },
] as const;

export function normalizeNostalgiaSport(val: string): string {
  if (!val) return '';
  const clean = val.trim();
  const lower = clean.toLowerCase();
  const match = NOSTALGIA_SPORTS.find(
    (s) =>
      s.id.toLowerCase() === lower ||
      s.name.toLowerCase() === lower ||
      (lower.includes('lemon') && s.name.toLowerCase().includes('lemon')) ||
      (lower.includes('duck') && s.name.toLowerCase().includes('duck')) ||
      (lower.includes('skip') && s.name.toLowerCase().includes('skip')) ||
      ((lower.includes('three legged') || lower.includes('3-legged') || lower.includes('3 legged') || lower.includes('ring')) &&
        s.name.toLowerCase().includes('three legged')) ||
      ((lower.includes('pick and drop') || lower.includes('palat') || lower.includes('relay')) &&
        s.name.toLowerCase().includes('pick and drop'))
  );
  return match ? match.name : clean;
}

export const SPECTATOR_EVENT_DATES = [
  { id: '2026-12-25', label: '25 Dec 2026', day: 'Day 1 (Friday)' },
  { id: '2026-12-26', label: '26 Dec 2026', day: 'Day 2 (Saturday)' },
  { id: '2026-12-27', label: '27 Dec 2026', day: 'Day 3 (Sunday)' },
] as const;

const JERSEY_SIZES = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'] as const;

export function calculateAge(dobString?: string): number | null {
  if (!dobString || typeof dobString !== 'string') return null;
  const parts = dobString.trim().split('-');
  if (parts.length < 3) {
    const d = new Date(dobString);
    if (isNaN(d.getTime())) return null;
    const now = new Date();
    let age = now.getFullYear() - d.getFullYear();
    const m = now.getMonth() - d.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
    return age;
  }
  const birthYear = parseInt(parts[0], 10);
  const birthMonth = parseInt(parts[1], 10);
  const birthDay = parseInt(parts[2], 10);
  if (isNaN(birthYear) || isNaN(birthMonth) || isNaN(birthDay)) return null;

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const currentDay = now.getDate();

  let age = currentYear - birthYear;
  if (currentMonth < birthMonth || (currentMonth === birthMonth && currentDay < birthDay)) {
    age--;
  }
  return age;
}

const isSportAllowedForPlayer = (
  sportId: SportType,
  gender?: string,
  age?: number | null,
  isVerifiedMale?: boolean
) => {
  // RPL Cricket League and Football League are exclusively for male participants (HariBhai)
  // (Women participate in RPL Cricket League on a selection basis from Women's Cricket League)
  if (sportId === 'cricket' || sportId === 'football') {
    if (gender === 'Female') {
      return false;
    }
  }
  // Table Tennis and Carrom are open to all categories of people: male, female, kachapaka (any age)
  if (sportId === 'table-tennis' || sportId === 'carrom') {
    return true;
  }
  // Women's Cricket League is exclusively for female participants (MeeraBen)
  if (sportId === 'womens-sports' || (sportId as string) === 'womens') {
    if (gender === 'Male' || isVerifiedMale) {
      return false;
    }
    return true;
  }
  // Kaccha Pakka Cricket League: only for age 16 and below (<= 16) and 56 and above (>= 56)
  if (sportId === 'kaccha-pakka') {
    if (age === null || age === undefined) {
      return true;
    }
    return age <= 16 || age >= 56;
  }
  return true;
};

export const RegistrationPage: React.FC<RegistrationPageProps> = ({
  initialLeague = 'cricket',
  initialPrefillData,
  onBackToHome,
  onOpenCheckStatus,
}) => {
  const isInitialSpectator = initialLeague === 'spectator';
  const initialGender = initialLeague === 'womens' ? 'Female' : 'Male';

  // Normalize initial sport
  const mapInitialSport = (id: string, gender?: string, age?: number | null): SportType => {
    let target = id;
    if (target === 'spectator') return 'spectator' as SportType;
    if (target === 'womens') target = 'womens-sports';
    if (target === 'kaccha-pakka') {
      if (age !== null && age !== undefined && !(age <= 16 || age >= 56)) {
        target = gender === 'Female' ? 'womens-sports' : 'cricket';
      } else {
        return 'kaccha-pakka';
      }
    }
    if (!AVAILABLE_SPORTS.some((s) => s.id === target)) {
      target = gender === 'Female' ? 'womens-sports' : 'cricket';
    }
    if (!isSportAllowedForPlayer(target as SportType, gender, age)) {
      target = gender === 'Female' ? 'womens-sports' : 'cricket';
    }
    return target as SportType;
  };

  const getInitialSports = (): SportType[] => {
    if (isInitialSpectator) return ['spectator' as any];
    return [mapInitialSport(initialLeague, initialGender)];
  };

  const [selectedSports, setSelectedSports] = useState<SportType[]>(getInitialSports);
  const [sportRuleNotice, setSportRuleNotice] = useState<string | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [nostalgiaDropdownOpen, setNostalgiaDropdownOpen] = useState(false);
  const [sportSearch, setSportSearch] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedData, setSubmittedData] = useState<RegistrationFormData | null>(null);
  const [registrationId, setRegistrationId] = useState<string>('');
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoName, setPhotoName] = useState<string>('');
  const [photoDriveUrl, setPhotoDriveUrl] = useState<string>('');
  const [isUploadingPhoto, setIsUploadingPhoto] = useState<boolean>(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [isUploadingReceipt, setIsUploadingReceipt] = useState<boolean>(false);
  const [dbFields, setDbFields] = useState<DynamicField[]>([]);
  const [dynamicAnswers, setDynamicAnswers] = useState<Record<string, any>>({});
  const [isLookingUpMumukshu, setIsLookingUpMumukshu] = useState(false);
  const [mumukshuCardInfo, setMumukshuCardInfo] = useState<{ cardNo?: string; name?: string } | null>(null);
  const [isExistingPlayerRegistration, setIsExistingPlayerRegistration] = useState(false);
  const [existingRegistrationType, setExistingRegistrationType] = useState<'player' | 'spectator' | null>(null);
  const [existingRegistrationId, setExistingRegistrationId] = useState<string | null>(null);
  const [existingPaymentStatus, setExistingPaymentStatus] = useState<string | null>(null);
  const [previouslyPaidSportsCount, setPreviouslyPaidSportsCount] = useState<number>(0);
  const [previousReceiptUrls, setPreviousReceiptUrls] = useState<string[]>([]);
  const [previousUtrs, setPreviousUtrs] = useState<string[]>([]);
  const [hasPreviouslyPaid, setHasPreviouslyPaid] = useState<boolean>(false);
  const [previouslyPaidExtraTshirt, setPreviouslyPaidExtraTshirt] = useState<boolean>(false);
  const [previouslyPaidFootballJersey, setPreviouslyPaidFootballJersey] = useState<boolean>(false);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [copiedAmount, setCopiedAmount] = useState(false);
  const [showSizeGuideModal, setShowSizeGuideModal] = useState(false);
  const [showSamplePhotoModal, setShowSamplePhotoModal] = useState(false);

  useEscapeKey(showSizeGuideModal, () => setShowSizeGuideModal(false));
  useEscapeKey(showSamplePhotoModal, () => setShowSamplePhotoModal(false));
  const [isOtherCentre, setIsOtherCentre] = useState(false);
  const [customCentreName, setCustomCentreName] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'razorpay' | 'manual'>('razorpay');
  const [isRazorpayLoading, setIsRazorpayLoading] = useState(false);
  const [serverWakingHint, setServerWakingHint] = useState(false);
  const [playerRegMode, setPlayerRegMode] = useState<'open' | 'waitlist' | 'closed'>('open');
  const [waitlistBannerMsg, setWaitlistBannerMsg] = useState<string>(
    'Player registrations for RPL Season 9 are currently full and accepting Waitlist entries only. Please complete the form below to join the waitlist — we will notify you on WhatsApp with a payment link if a spot opens up.'
  );
  const [closedRegMsg, setClosedRegMsg] = useState<string>(
    'Player registrations for RPL Season 9 are now closed.'
  );
  const [spectatorRegMode, setSpectatorRegMode] = useState<'open' | 'waitlist' | 'closed'>('open');
  const [spectatorWaitlistBannerMsg, setSpectatorWaitlistBannerMsg] = useState<string>(
    '90’s Nostalgia Pass (Spectator) registrations for RPL Season 9 are currently full and accepting Waitlist entries only. Please complete the form below to join the waitlist — we will notify you on WhatsApp with a payment link if a spot opens up.'
  );
  const [spectatorClosedRegMsg, setSpectatorClosedRegMsg] = useState<string>(
    '90’s Nostalgia Pass (Spectator) registrations for RPL Season 9 are now closed.'
  );
  const [allowFormEdits, setAllowFormEdits] = useState<boolean>(true);
  const [editCutoffAt, setEditCutoffAt] = useState<string | null>(null);
  const photoUploadPromiseRef = useRef<Promise<string> | null>(null);

  const isFormEditingLocked =
    !allowFormEdits ||
    (Boolean(editCutoffAt) && !Number.isNaN(Date.parse(editCutoffAt!)) && Date.now() >= Date.parse(editCutoffAt!));

  // Load live registration mode (open | waitlist | closed) & support ?mobile= deep link
  useEffect(() => {
    fetchRegistrationStatus()
      .then((res) => {
        if (res && res.success) {
          if (res.player_registration_mode) setPlayerRegMode(res.player_registration_mode);
          if (res.waitlist_banner_message) setWaitlistBannerMsg(res.waitlist_banner_message);
          if (res.closed_message) setClosedRegMsg(res.closed_message);
          if (res.spectator_registration_mode) setSpectatorRegMode(res.spectator_registration_mode);
          if (res.spectator_waitlist_banner_message) setSpectatorWaitlistBannerMsg(res.spectator_waitlist_banner_message);
          if (res.spectator_closed_message) setSpectatorClosedRegMsg(res.spectator_closed_message);
          if (typeof res.allow_form_edits === 'boolean') setAllowFormEdits(res.allow_form_edits);
          if (res.edit_cutoff_at !== undefined) setEditCutoffAt(res.edit_cutoff_at || null);
          if (res.effective_allow_form_edits === false) setAllowFormEdits(false);
        }
      })
      .catch(() => { });

    try {
      const hashParts = window.location.hash.split('?');
      const params = new URLSearchParams(hashParts[1] || window.location.search);
      const mobileParam = (params.get('mobile') || '').replace(/\D/g, '').slice(-10);
      if (mobileParam.length === 10) {
        setValue('mobileNumber', mobileParam, { shouldValidate: true });
      }
    } catch { }
  }, []);

  useEffect(() => {
    let timer: any;
    if (isSubmitting || isRazorpayLoading) {
      timer = setTimeout(() => setServerWakingHint(true), 2500);
    } else {
      setServerWakingHint(false);
    }
    return () => clearTimeout(timer);
  }, [isSubmitting, isRazorpayLoading]);

  // Pre-load Razorpay checkout script on mount
  useEffect(() => {
    loadRazorpayScript().catch((err) => console.warn('[Razorpay Load Warning]', err));
  }, []);

  // Guarantee scrolling to the top of the registration page on open and sync selected league
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    const t = setTimeout(() => {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }, 20);

    if (initialLeague === 'spectator') {
      setValue('registrationType', 'spectator', { shouldValidate: true });
      setValue('selectedSports', ['spectator' as any], { shouldValidate: true });
      setSelectedSports(['spectator' as any]);
      setValue('accommodationRequired', 'Yes', { shouldValidate: true });
      setValue('spectatorOption', 'with-stay', { shouldValidate: true });
      setValue('checkInDate', '2026-12-25', { shouldValidate: true });
      setValue('checkOutDate', '2026-12-27', { shouldValidate: true });
      setSpectatorDates(['2026-12-25', '2026-12-26', '2026-12-27']);
    } else {
      setValue('registrationType', 'player', { shouldValidate: true });
      const sport = mapInitialSport(initialLeague, initialGender, null);
      setValue('selectedSports', [sport], { shouldValidate: true });
      setSelectedSports([sport]);
    }

    return () => clearTimeout(t);
  }, [initialLeague]);

  // Prevent background scrolling when size guide modal or sample photo modal is open
  useEffect(() => {
    if (showSizeGuideModal || showSamplePhotoModal) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [showSizeGuideModal, showSamplePhotoModal]);


  // Unregistered player reference verification states
  const [isUnregisteredPlayer, setIsUnregisteredPlayer] = useState(false);
  const [mobileInputError, setMobileInputError] = useState<string | null>(null);
  const [mobileInputHint, setMobileInputHint] = useState<string | null>(null);
  const [isLookingUpReferrer, setIsLookingUpReferrer] = useState(false);
  const [referrerFoundInfo, setReferrerFoundInfo] = useState<{ name: string; cardNo?: string; centre?: string } | null>(null);
  const [referrerLookupError, setReferrerLookupError] = useState<string | null>(null);

  // Spectator single-day attendance dates state (Defaults to Day 1: 25 Dec 2026)
  const [spectatorDates, setSpectatorDates] = useState<string[]>(['2026-12-25', '2026-12-26', '2026-12-27']);

  const isAllDatesSelected = spectatorDates.length === 3;

  const toggleAllSpectatorDates = () => {
    if (isAllDatesSelected) {
      setSpectatorDates([]);
    } else {
      setSpectatorDates(['2026-12-25', '2026-12-26', '2026-12-27']);
    }
  };

  const toggleSpectatorDate = (dateId: string) => {
    if (spectatorDates.includes(dateId)) {
      setSpectatorDates(spectatorDates.filter((d) => d !== dateId));
    } else {
      setSpectatorDates([...spectatorDates, dateId].sort());
    }
  };



  useEffect(() => {
    fetchRegistrationFields().then((fields) => {
      if (fields && fields.length > 0) {
        setDbFields(fields);
      }
    });
  }, []);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const nostalgiaDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
      if (nostalgiaDropdownRef.current && !nostalgiaDropdownRef.current.contains(event.target as Node)) {
        setNostalgiaDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    watch,
    clearErrors,
    formState: { errors },
    reset,
  } = useForm<RegistrationSchemaType>({
    resolver: zodResolver(registrationSchema),
    defaultValues: {
      recipientGmail: 'rpl@rajpremierleague.com',
      ccEmail: '',
      fullName: '',
      countryCode: '+91',
      registrationType: isInitialSpectator ? 'spectator' : 'player',
      spectatorOption: 'with-stay',
      spectatorTshirt: 'No',
      spectatorDates: ['2026-12-25', '2026-12-26', '2026-12-27'],
      mobileNumber: '',
      email: '',
      centre: '',
      tshirtSize: 'L',
      extraTshirt: 'No',
      dateOfBirth: '',
      gender: initialGender,
      foodPreference: 'Regular',
      accommodationRequired: isInitialSpectator ? 'Yes' : 'No',
      stayingRoomNumber: '',
      checkInDate: '2026-12-25',
      checkOutDate: '2026-12-27',
      existingRplFamily: 'Yes',
      selectedSports: isInitialSpectator
        ? (['spectator'] as any)
        : [mapInitialSport(initialLeague, initialGender)],
      // Cricket Defaults
      cricketRole: 'Batter',
      battingStyle: 'Right-hand bat',
      bowlingStyle: 'Off Spin (Off break)',
      cricketExperience: 'Intermediate (Club / College)',
      // Football Defaults
      footballPosition: 'Forward / Striker',
      preferredFoot: 'Right foot',
      footballExperience: 'Intermediate (Club / College)',
      // Badminton Defaults
      badmintonCategory: 'Doubles',
      badmintonHand: 'Right-handed',
      badmintonExperience: 'Intermediate (Club / College)',
      // Table Tennis Defaults
      ttCategory: 'Singles',
      ttGrip: 'Shakehand Grip',
      ttExperience: 'Intermediate (Club / College)',
      // Carrom Defaults
      carromCategory: 'Singles',
      carromGrip: 'Right Hand',
      carromExperience: 'Intermediate (Club / College)',
      // Pickleball Defaults
      pickleballCategory: 'Men Doubles',
      pickleballSkill: '3.5 (Intermediate)',
      pickleballPartner: '',
      pickleballExperience: 'Intermediate (Club / College)',
      // Volleyball Defaults
      volleyballRole: 'Spiker / Attacker',
      volleyballExperience: 'Intermediate (Club / College)',
      // Women's Defaults
      womensCategory: "Women's Cricket",
      womensPlayingRole: 'All rounder',
      womensExperience: 'Intermediate (Club / College)',
      // Customizations
      customJerseyName: '',
      preferredJerseyNumber: '',
      preferredTeamName: '',
      additionalNotes: '',
      comments: '',
      referrerCountryCode: '+91',
      referrerMobile: '',
      referrerName: '',
      referrerCardNo: '',
      nostalgiaSport: '',
    },
  });

  const currentTshirtSize = watch('tshirtSize');
  const currentExtraTshirt = watch('extraTshirt') || 'No';
  const currentNostalgiaSport = watch('nostalgiaSport');
  const selectedNostalgiaSports: string[] = useMemo(() => {
    if (!currentNostalgiaSport || currentNostalgiaSport === 'None') return [];
    if (Array.isArray(currentNostalgiaSport)) {
      return currentNostalgiaSport.map(normalizeNostalgiaSport).filter(Boolean);
    }
    return String(currentNostalgiaSport)
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s && s !== 'None')
      .map(normalizeNostalgiaSport);
  }, [currentNostalgiaSport]);

  const toggleNostalgiaSport = (sportName: string) => {
    const normalized = normalizeNostalgiaSport(sportName);
    let next: string[];
    if (selectedNostalgiaSports.some((s) => s.toLowerCase() === normalized.toLowerCase())) {
      next = selectedNostalgiaSports.filter((s) => s.toLowerCase() !== normalized.toLowerCase());
    } else {
      next = [...selectedNostalgiaSports, normalized];
    }
    setValue('nostalgiaSport', next.join(', '), { shouldValidate: true, shouldDirty: true });
  };

  const handleSelectAllNostalgia = () => {
    const all = NOSTALGIA_SPORTS.map((s) => s.name);
    setValue('nostalgiaSport', all.join(', '), { shouldValidate: true, shouldDirty: true });
  };

  const handleClearNostalgia = () => {
    setValue('nostalgiaSport', '', { shouldValidate: true, shouldDirty: true });
  };

  // Pre-fill form details if navigated from CheckStatusModal (e.g. unregistered player lookup)
  useEffect(() => {
    if (initialPrefillData?.mobile) {
      const cleanMob = initialPrefillData.mobile.replace(/\D/g, '').slice(-10);
      if (cleanMob) {
        setValue('mobileNumber', cleanMob, { shouldValidate: true, shouldDirty: true });
      }
      if (initialPrefillData.fullName) {
        setValue('fullName', initialPrefillData.fullName, { shouldValidate: true, shouldDirty: true });
      }
      if (initialPrefillData.email) {
        setValue('email', initialPrefillData.email, { shouldValidate: true, shouldDirty: true });
      }
      if (initialPrefillData.centre) {
        setValue('centre', initialPrefillData.centre, { shouldValidate: true, shouldDirty: true });
      }
      if (initialPrefillData.gender) {
        const gen = initialPrefillData.gender === 'Female' ? 'Female' : 'Male';
        setValue('gender', gen as any, { shouldValidate: true, shouldDirty: true });
      }
      if (initialPrefillData.dateOfBirth) {
        setValue('dateOfBirth', initialPrefillData.dateOfBirth, { shouldValidate: true, shouldDirty: true });
      }
      if (initialPrefillData.cardNo) {
        setMumukshuCardInfo({ cardNo: initialPrefillData.cardNo, name: initialPrefillData.fullName || '' });
      }
    }
  }, [initialPrefillData]);

  const currentGender = watch('gender');

  // Registration Mode & Fee calculation:
  // Player: Flat ₹3,600 All-Inclusive Event Fee + optional ₹500 extra T-Shirt
  // Spectator: With Stay = ₹3,600 (3 days compulsory), Without Stay = ₹720/day (Meals & 90’s Nostalgia Games). Optional T-Shirt = +₹500.
  const currentRegistrationType = watch('registrationType') || 'player';
  const isSpectator = currentRegistrationType === 'spectator';
  const currentAcc = watch('accommodationRequired');
  const currentSpectatorTshirt = watch('spectatorTshirt') || 'No';
  const currentSpectatorOption = watch('spectatorOption');
  const [cardResStatus, setCardResStatus] = useState<string | null>(null);
  const currentMobileVal = watch('mobileNumber') || '';

  useEffect(() => {
    const cleanMob = String(currentMobileVal).replace(/\D/g, '').slice(-10);
    if (cleanMob.length < 10) {
      setCardResStatus(null);
      return;
    }
    fetch(`${API_BASE_URL}/registration/card-status?mobile=${cleanMob}`)
      .then((r) => r.json())
      .then((d) => {
        const status = d?.res_status ? String(d.res_status).trim().toUpperCase() : null;
        setCardResStatus(status);
        if (isSpectator && status !== 'PR') {
          setValue('spectatorOption', 'single-day', { shouldValidate: true });
          setValue('accommodationRequired', 'No', { shouldValidate: true });
          setValue('checkInDate', '2026-12-27', { shouldValidate: true });
          setValue('checkOutDate', '2026-12-27', { shouldValidate: true });
          setSpectatorDates(['2026-12-27']);
        }
      })
      .catch(() => setCardResStatus(null));
  }, [isSpectator, currentMobileVal, setValue]);
  const currentExistingFamily = watch('existingRplFamily');

  // Spectator is eligible for 90s Nostalgia games only if attending all 3 days (with stay or without stay)
  const isSpectatorAll3Days = isSpectator && (currentAcc === 'Yes' || spectatorDates.length === 3);
  const isNostalgiaEligible = !isSpectator || isSpectatorAll3Days;

  // Auto-clear selected nostalgia games if spectator chooses fewer than 3 days without stay
  useEffect(() => {
    if (isSpectator && currentAcc === 'No' && spectatorDates.length < 3 && currentNostalgiaSport) {
      setValue('nostalgiaSport', '', { shouldValidate: true, shouldDirty: true });
    }
  }, [isSpectator, currentAcc, spectatorDates.length, currentNostalgiaSport, setValue]);

  // Ensure spectator mode defaults to full 3-day stay (25-27 Dec 2026)
  useEffect(() => {
    if (isSpectator && currentSpectatorOption !== 'single-day') {
      if (currentAcc !== 'Yes') {
        setValue('accommodationRequired', 'Yes', { shouldValidate: true });
      }
      if (watch('checkInDate') !== '2026-12-25') {
        setValue('checkInDate', '2026-12-25', { shouldValidate: true });
      }
      if (watch('checkOutDate') !== '2026-12-27') {
        setValue('checkOutDate', '2026-12-27', { shouldValidate: true });
      }
      setValue('spectatorOption', 'with-stay', { shouldValidate: true });
      setValue('spectatorDates', ['2026-12-25', '2026-12-26', '2026-12-27'], { shouldValidate: true });
    }
  }, [isSpectator, currentAcc, currentSpectatorOption, setValue]);

  // Spectators do not require a photo; clear any photo in state when in spectator mode
  useEffect(() => {
    if (isSpectator) {
      setPhotoDriveUrl('');
      setPhotoPreview(null);
      setPhotoName('');
      setPhotoError(null);
    }
  }, [isSpectator]);

  const isReturningPaidUser = isExistingPlayerRegistration && hasPreviouslyPaid;
  const totalSportsCount = Math.max(1, selectedSports.length);
  const newlyAddedSportsCount = isReturningPaidUser
    ? Math.max(0, totalSportsCount - previouslyPaidSportsCount)
    : 0;

  const spectatorSelectedDaysCount = (isSpectator && currentAcc === 'No')
    ? spectatorDates.length
    : 1;
  const spectatorBaseFee = currentSpectatorOption === 'single-day' ? 1100 : 3000;
  const spectatorTshirtCost = currentSpectatorTshirt === 'Yes' ? 500 : 0;

  // Player Registration Fee: Flat ₹3,600 for all participants (Returning RPL Family & New Players)
  const isReturningFamily = currentExistingFamily === 'Yes';
  const playerBaseFee = isReturningFamily ? 3600 : 3900;
  const extraTshirtCost = currentExtraTshirt === 'Yes' ? 500 : 0;

  // Football T-Shirt rule: If selected alone or with Table Tennis / Carrom, jersey is included in base fee (₹0 extra).
  // If selected alongside Cricket (multi-sport with cricket), a ₹500 fee is added for the dedicated football jersey kit.
  const hasFootball = !isSpectator && selectedSports.includes('football');
  const hasCricket = selectedSports.some((s) => s === 'cricket' || s === 'womens-sports' || s === 'kaccha-pakka');
  const isFootballMultiSport = hasFootball && hasCricket;
  const footballJerseyCost = isFootballMultiSport ? 500 : 0;

  // If returning player already paid for an extra T-shirt or Football jersey previously, do not charge ₹500 again
  const extraTshirtDue = (currentExtraTshirt === 'Yes' && (!isReturningPaidUser || !previouslyPaidExtraTshirt)) ? 500 : 0;
  const spectatorTshirtDue = (currentSpectatorTshirt === 'Yes' && (!isReturningPaidUser || !previouslyPaidExtraTshirt)) ? 500 : 0;
  const footballJerseyDue = (isFootballMultiSport && (!isReturningPaidUser || !previouslyPaidFootballJersey)) ? 500 : 0;

  const spectatorTotalFee = isReturningPaidUser ? spectatorTshirtDue : (spectatorBaseFee + spectatorTshirtCost);
  const playerTotalFee = isReturningPaidUser ? (extraTshirtDue + footballJerseyDue) : (playerBaseFee + footballJerseyCost + extraTshirtCost);
  const totalPayableFee = isSpectator ? spectatorTotalFee : playerTotalFee;
  const cumulativeTotalFee = totalPayableFee;
  const previousPaidAmount = isReturningPaidUser ? (playerBaseFee + (previouslyPaidExtraTshirt ? 500 : 0)) : 0;

  const nextReceiptIndex = (previousReceiptUrls.length || 0) + 1;
  const upiPaymentUri = `upi://pay?pa=info.rplevents@okicici&pn=Raj%20Premier%20League&am=${totalPayableFee}&cu=INR&tn=RPL%20Season%209%20Registration`;

  const currentDateOfBirth = watch('dateOfBirth');
  const playerAge = useMemo(() => calculateAge(currentDateOfBirth), [currentDateOfBirth]);
  const isKacchaPakkaEligible = playerAge !== null && (playerAge <= 16 || playerAge >= 56);

  const isVerifiedMale = Boolean((isExistingPlayerRegistration || mumukshuCardInfo) && currentGender === 'Male');

  // Filter available sports dynamically based on player's gender and age
  const allowedSports = useMemo(() => {
    return AVAILABLE_SPORTS.filter((s) => isSportAllowedForPlayer(s.id, currentGender, playerAge, isVerifiedMale));
  }, [currentGender, playerAge, isVerifiedMale]);

  // When gender or age/DOB changes, automatically remove any disallowed sports from selectedSports
  useEffect(() => {
    if (isSpectator) return;
    setSelectedSports((prev) => {
      const valid = prev.filter((s) => isSportAllowedForPlayer(s, currentGender, playerAge, isVerifiedMale));
      if (valid.length > 0) {
        if (valid.length !== prev.length) {
          setValue('selectedSports', valid, { shouldValidate: true });
        }
        return valid;
      }
      const fallback = allowedSports[0]?.id || (currentGender === 'Female' ? 'womens-sports' : 'cricket');
      setValue('selectedSports', [fallback], { shouldValidate: true });
      return [fallback];
    });
  }, [currentGender, playerAge, allowedSports, setValue, isSpectator, isVerifiedMale]);
  const currentFood = watch('foodPreference');
  const currentCentre = watch('centre');

  // Auto-detect custom centre from loaded profile or Mumukshu lookup
  useEffect(() => {
    if (currentCentre && !CENTRE_LIST.includes(currentCentre as any)) {
      setIsOtherCentre(true);
      if (currentCentre !== 'Other') {
        setCustomCentreName(currentCentre);
      }
    }
  }, [currentCentre]);
  const currentFullName = watch('fullName');
  const currentCountryCode = watch('countryCode') || '+91';
  const currentMobile = watch('mobileNumber');
  const currentEmail = watch('email');
  const currentReferrerCountryCode = watch('referrerCountryCode') || '+91';
  const currentReferrerMobile = watch('referrerMobile');

  // Helper to dynamically read field labels from database fields (with fallback)
  const getFieldLabel = (fieldKey: string, defaultLabel: string) => {
    const field = dbFields.find((f) => f.field_key === fieldKey);
    return field?.label || defaultLabel;
  };
  const currentCheckInDate = watch('checkInDate') || '2026-12-25';
  const currentCheckOutDate = watch('checkOutDate') || '2026-12-27';

  // Auto-fetch Player / Mumukshu details from database when mobile is entered (STRICTLY PHONE NUMBER ONLY, NEVER CARD NUMBER)
  useEffect(() => {
    const rawMobile = currentMobile || '';
    const cleanMobile = cleanPhoneNumber(rawMobile, currentCountryCode);

    // If cleaned mobile is different from raw input and raw has extra characters (e.g. pasted with +91 or leading 0), sync it
    if (cleanMobile && cleanMobile !== rawMobile && rawMobile.length > 10) {
      setValue('mobileNumber', cleanMobile, { shouldValidate: true });
      return;
    }

    const isIndian = !currentCountryCode || currentCountryCode === '+91';
    const isUsaOrCanada = currentCountryCode === '+1';

    // 1. Empty input
    if (!cleanMobile) {
      setMobileInputError(null);
      setMobileInputHint(null);
      setIsLookingUpMumukshu(false);
      setIsUnregisteredPlayer(false);
      setIsExistingPlayerRegistration(false);
      setExistingRegistrationId(null);
      setPreviouslyPaidSportsCount(0);
      setPreviousReceiptUrls([]);
      setPreviousUtrs([]);
      setHasPreviouslyPaid(false);
      setPreviouslyPaidExtraTshirt(false);
      setMumukshuCardInfo(null);
      setPhotoDriveUrl('');
      setPhotoPreview(null);
      setPhotoName('');
      setPhotoError(null);
      return;
    }

    // 2. Incomplete input (< 10 digits)
    if (cleanMobile.length < 10) {
      setMobileInputError(null);
      setMobileInputHint(`Please enter a complete 10-digit mobile number (${cleanMobile.length}/10 digits entered).`);
      setIsLookingUpMumukshu(false);
      setIsUnregisteredPlayer(false);
      setIsExistingPlayerRegistration(false);
      setExistingRegistrationId(null);
      setPreviouslyPaidSportsCount(0);
      setPreviousReceiptUrls([]);
      setPreviousUtrs([]);
      setHasPreviouslyPaid(false);
      setPreviouslyPaidExtraTshirt(false);
      setMumukshuCardInfo(null);
      return;
    }

    // 3. Exactly 10 digits entered: Clear typing hint
    setMobileInputHint(null);

    // Dummy number check (all repeated digits like 0000000000, 1111111111, 2222222222)
    if (/^(\d)\1{9}$/.test(cleanMobile)) {
      setMobileInputError('Invalid mobile number. Repeated dummy numbers (like 0000000000, 1111111111) are not allowed.');
      setIsLookingUpMumukshu(false);
      setIsUnregisteredPlayer(false);
      setIsExistingPlayerRegistration(false);
      setExistingRegistrationId(null);
      setPreviouslyPaidSportsCount(0);
      setPreviousReceiptUrls([]);
      setPreviousUtrs([]);
      setHasPreviouslyPaid(false);
      setPreviouslyPaidExtraTshirt(false);
      setMumukshuCardInfo(null);
      return;
    }

    // Format & prefix validation
    let isValidPhone = false;
    let formatError = '';

    if (isIndian) {
      isValidPhone = /^[6-9]\d{9}$/.test(cleanMobile);
      if (!isValidPhone) {
        if (cleanMobile.startsWith('0')) {
          formatError = 'Invalid Indian mobile number. Mobile numbers cannot start with 0 (card numbers like 0000000889 are not valid mobile numbers).';
        } else {
          formatError = 'Invalid Indian mobile number. Must be 10 digits starting with 6, 7, 8, or 9.';
        }
      }
    } else if (isUsaOrCanada) {
      isValidPhone = /^[2-9]\d{9}$/.test(cleanMobile);
      if (!isValidPhone) {
        formatError = 'Invalid USA/Canada phone number. Area code must start with 2–9 (cannot start with 0 or 1).';
      }
    } else {
      isValidPhone = /^[1-9]\d{9}$/.test(cleanMobile);
      if (!isValidPhone) {
        formatError = 'Invalid mobile number. Cannot start with 0.';
      }
    }

    if (!isValidPhone) {
      setMobileInputError(formatError);
      setIsLookingUpMumukshu(false);
      setIsUnregisteredPlayer(false);
      setIsExistingPlayerRegistration(false);
      setExistingRegistrationId(null);
      setPreviouslyPaidSportsCount(0);
      setPreviousReceiptUrls([]);
      setPreviousUtrs([]);
      setHasPreviouslyPaid(false);
      setMumukshuCardInfo(null);
      return;
    }

    // Input format is valid! Clear error and trigger lookup
    setMobileInputError(null);
    setIsLookingUpMumukshu(true);
    lookupMumukshu(cleanMobile)
      .then((res) => {
        setIsLookingUpMumukshu(false);
        if (res.found) {
          // STRICT CLIENT-SIDE GUARD: Ensure the match was strictly by phone number and NOT by card number!
          const returnedCardNo = String(res.data?.cardNo || res.registration?.cardNo || '').replace(/\D/g, '');
          const returnedCardNoStripped = returnedCardNo.replace(/^0+/, '');
          const enteredStripped = cleanMobile.replace(/^0+/, '');
          const returnedMobile = String(res.data?.mobile || res.registration?.mobile || '').replace(/\D/g, '');
          const cleanReturnedMobile = returnedMobile.length > 10 ? returnedMobile.slice(-10) : returnedMobile;

          // If the match returned a cardNo that matches the entered digits and member's phone doesn't match:
          if (returnedCardNo && (returnedCardNo === cleanMobile || enteredStripped === returnedCardNoStripped)) {
            if (cleanReturnedMobile && cleanReturnedMobile !== cleanMobile) {
              console.warn('[LOOKUP] Discarded card number match for:', cleanMobile);
              setIsUnregisteredPlayer(true);
              setIsExistingPlayerRegistration(false);
              setMumukshuCardInfo(null);
              return;
            }
          }

          if (res.isExistingRegistration && res.registration) {
            // -------------------------------------------------------------
            // 1. EXISTING RPL REGISTRATION FOUND - FULL AUTO-FILL
            // -------------------------------------------------------------
            const reg = res.registration;
            const gen = reg.generalDetails || {};
            const sports = reg.sportAnswers || {};

            setIsExistingPlayerRegistration(true);
            setExistingRegistrationId(reg.id);
            setExistingPaymentStatus(reg.paymentStatus || 'pending');
            setMumukshuCardInfo({ cardNo: reg.cardNo || gen.cardNo, name: reg.fullName });

            // Core fields
            if (reg.fullName) setValue('fullName', reg.fullName, { shouldValidate: true, shouldDirty: true });
            if (reg.email) setValue('email', reg.email, { shouldValidate: true, shouldDirty: true });
            const savedCentre = String(gen.centre || (reg as any).centre || '').trim();
            if (savedCentre) {
              const matchedCentre = CENTRE_LIST.find((c) => c.toLowerCase() === savedCentre.toLowerCase());
              if (matchedCentre) {
                setIsOtherCentre(false);
                setCustomCentreName('');
                setValue('centre', matchedCentre, { shouldValidate: true, shouldDirty: true });
              } else {
                setIsOtherCentre(true);
                setCustomCentreName(savedCentre);
                setValue('centre', savedCentre, { shouldValidate: true, shouldDirty: true });
              }
            }
            if (gen.tshirtSize) {
              const rawSize = String(gen.tshirtSize).toUpperCase();
              const normalizedSize = rawSize === 'XXL' ? '2XL' : (rawSize === 'XXXL' ? '3XL' : gen.tshirtSize);
              setValue('tshirtSize', normalizedSize as any, { shouldValidate: true, shouldDirty: true });
            }
            const resolvedExtraTshirt = gen.extraTshirt || gen.extra_tshirt || 'No';
            setValue('extraTshirt', (resolvedExtraTshirt === 'Yes' ? 'Yes' : 'No') as any, { shouldValidate: true, shouldDirty: true });
            if (gen.spectatorTshirt) {
              setValue('spectatorTshirt', gen.spectatorTshirt as any, { shouldValidate: true, shouldDirty: true });
            } else if (gen.registrationType === 'spectator' || (reg as any).sport_id === 'spectator') {
              setValue('spectatorTshirt', (resolvedExtraTshirt || 'No') as any, { shouldValidate: true, shouldDirty: true });
            }
            if (gen.dateOfBirth) setValue('dateOfBirth', gen.dateOfBirth, { shouldValidate: true, shouldDirty: true });
            if (gen.gender) setValue('gender', (gen.gender === 'Female' ? 'Female' : 'Male') as any, { shouldValidate: true, shouldDirty: true });
            if (gen.foodPreference) setValue('foodPreference', gen.foodPreference, { shouldValidate: true, shouldDirty: true });
            if (gen.accommodationRequired) setValue('accommodationRequired', gen.accommodationRequired as any, { shouldValidate: true, shouldDirty: true });
            if (gen.stayingRoomNumber) setValue('stayingRoomNumber', gen.stayingRoomNumber, { shouldValidate: true, shouldDirty: true });
            if (reg.checkInDate || gen.checkInDate) setValue('checkInDate', reg.checkInDate || gen.checkInDate, { shouldValidate: true, shouldDirty: true });
            if (reg.checkOutDate || gen.checkOutDate) setValue('checkOutDate', reg.checkOutDate || gen.checkOutDate, { shouldValidate: true, shouldDirty: true });
            const familyChoice = gen.existingRplFamily || gen.existing_rpl_family || 'Yes';
            setValue('existingRplFamily', familyChoice as any, { shouldValidate: true, shouldDirty: true });
            if (gen.countryCode) setValue('countryCode', gen.countryCode, { shouldValidate: true });
            if (gen.referrerCountryCode) setValue('referrerCountryCode', gen.referrerCountryCode, { shouldValidate: true });
            if (gen.referrerMobile) setValue('referrerMobile', String(gen.referrerMobile).replace(/\D/g, '').slice(0, 10), { shouldValidate: true });
            if (gen.referrerName) setValue('referrerName', gen.referrerName, { shouldValidate: true });
            if (gen.referrerCardNo) setValue('referrerCardNo', gen.referrerCardNo, { shouldValidate: true });

            // Customizations
            if (gen.customJerseyName) setValue('customJerseyName', gen.customJerseyName, { shouldValidate: true });
            if (gen.preferredJerseyNumber) setValue('preferredJerseyNumber', gen.preferredJerseyNumber, { shouldValidate: true });
            if (gen.preferredTeamName) setValue('preferredTeamName', gen.preferredTeamName, { shouldValidate: true });
            if (gen.additionalNotes || gen.comments) setValue('additionalNotes', gen.additionalNotes || gen.comments, { shouldValidate: true });
            if (gen.nostalgiaSport || gen.nostalgia_sport) {
              setValue('nostalgiaSport', gen.nostalgiaSport || gen.nostalgia_sport, { shouldValidate: true, shouldDirty: true });
            }

            // Restore selected sports & lock registration category
            const savedSports = gen.selectedSports || Object.keys(sports);
            const isRegSpectator = gen.registrationType === 'spectator' || (Array.isArray(savedSports) && savedSports.includes('spectator')) || (reg as any).sport_id === 'spectator';
            const determinedType = isRegSpectator ? 'spectator' : 'player';
            setExistingRegistrationType(determinedType);
            setValue('registrationType', determinedType, { shouldValidate: true, shouldDirty: true });

            if (Array.isArray(savedSports) && savedSports.length > 0) {
              const validSports = savedSports.filter((s: string) => AVAILABLE_SPORTS.some((as) => as.id === s)) as SportType[];
              if (validSports.length > 0) {
                setSelectedSports(validSports);
              }
            }

            // Track previous payment data & receipts
            const rawReceiptList = reg.receiptList || (reg.paymentReceiptUrl ? String(reg.paymentReceiptUrl).split(',').map((s: string) => s.trim()).filter(Boolean) : []);
            const rawUtrList = reg.utrList || (reg.paymentUtr ? String(reg.paymentUtr).split(',').map((s: string) => s.trim()).filter(Boolean) : []);
            const isPaid = Boolean(
              reg.hasPreviouslyPaid ||
              ['approved', 'completed', 'paid', 'success'].includes((reg.paymentStatus || '').toLowerCase()) ||
              rawReceiptList.length > 0 ||
              rawUtrList.length > 0
            );

            setPreviouslyPaidSportsCount(reg.previouslyPaidSportsCount || (Array.isArray(savedSports) ? savedSports.length : 1));
            setPreviousReceiptUrls(rawReceiptList);
            setPreviousUtrs(rawUtrList);
            setHasPreviouslyPaid(isPaid);
            const prevPaidTshirt = Boolean(
              reg.previouslyPaidExtraTshirt ||
              (isPaid && (gen.extraTshirt === 'Yes' || gen.extra_tshirt === 'Yes' || gen.spectatorTshirt === 'Yes' || gen.spectator_tshirt === 'Yes'))
            );
            setPreviouslyPaidExtraTshirt(prevPaidTshirt);
            const prevHadCricket = Array.isArray(savedSports) && savedSports.some((s: string) => s === 'cricket' || s === 'womens-sports' || s === 'kaccha-pakka');
            const prevHadFootball = Array.isArray(savedSports) && savedSports.includes('football');
            setPreviouslyPaidFootballJersey(Boolean(reg.previouslyPaidFootballJersey || (isPaid && prevHadCricket && prevHadFootball)));

            // Restore sport answers
            if (sports.cricket) {
              if (sports.cricket.role) setValue('cricketRole', sports.cricket.role);
              if (sports.cricket.battingStyle) setValue('battingStyle', sports.cricket.battingStyle);
              if (sports.cricket.bowlingStyle) setValue('bowlingStyle', sports.cricket.bowlingStyle);
              if (sports.cricket.experience) setValue('cricketExperience', sports.cricket.experience);
            }
            if (sports.football) {
              if (sports.football.position) setValue('footballPosition', sports.football.position);
              if (sports.football.preferredFoot) setValue('preferredFoot', sports.football.preferredFoot);
              if (sports.football.experience) setValue('footballExperience', sports.football.experience);
            }
            if (sports.badminton) {
              if (sports.badminton.category) setValue('badmintonCategory', sports.badminton.category);
              if (sports.badminton.playingHand) setValue('badmintonHand', sports.badminton.playingHand);
              if (sports.badminton.experience) setValue('badmintonExperience', sports.badminton.experience);
            }
            if (sports['table-tennis']) {
              if (sports['table-tennis'].category) setValue('ttCategory', sports['table-tennis'].category);
              if (sports['table-tennis'].grip) setValue('ttGrip', sports['table-tennis'].grip);
              if (sports['table-tennis'].experience) setValue('ttExperience', sports['table-tennis'].experience);
            }
            if (sports.carrom) {
              if (sports.carrom.category) setValue('carromCategory', sports.carrom.category);
              if (sports.carrom.grip) setValue('carromGrip', sports.carrom.grip);
              if (sports.carrom.experience) setValue('carromExperience', sports.carrom.experience);
            }
            if (sports.pickleball) {
              if (sports.pickleball.category) setValue('pickleballCategory', sports.pickleball.category);
              if (sports.pickleball.skillLevel) setValue('pickleballSkill', sports.pickleball.skillLevel);
              if (sports.pickleball.partnerName) setValue('pickleballPartner', sports.pickleball.partnerName);
              if (sports.pickleball.experience) setValue('pickleballExperience', sports.pickleball.experience);
            }
            if (sports.volleyball) {
              if (sports.volleyball.role) setValue('volleyballRole', sports.volleyball.role);
              if (sports.volleyball.experience) setValue('volleyballExperience', sports.volleyball.experience);
            }
            if (sports['womens-sports']) {
              if (sports['womens-sports'].category) setValue('womensCategory', sports['womens-sports'].category);
              if (sports['womens-sports'].playingRole) setValue('womensPlayingRole', sports['womens-sports'].playingRole);
              if (sports['womens-sports'].experience) setValue('womensExperience', sports['womens-sports'].experience);
            }

            // Profile Photo Preview
            const existingPhoto =
              reg.playerPhotoUrl ||
              reg.player_photo_url ||
              res.data?.photoUrl ||
              gen.playerPhotoUrl ||
              gen.player_photo_url ||
              gen.photoUrl;
            if (existingPhoto) {
              setPhotoDriveUrl(existingPhoto);
              setPhotoPreview(getDriveDirectImageUrl(existingPhoto));
              setPhotoError(null);
            }

            // Restore dynamic answers & payment fields (cleared if already paid so user can enter fresh UTR / receipt for additional sports)
            const restoredDyn: Record<string, any> = { ...gen };
            if (!isPaid) {
              if (reg.paymentUtr) restoredDyn.payment_utr = reg.paymentUtr;
              if (reg.paymentReceiptUrl) restoredDyn.payment_receipt = reg.paymentReceiptUrl;
            } else {
              delete restoredDyn.payment_utr;
              delete restoredDyn.payment_receipt;
              delete restoredDyn.paymentReceipt;
              delete restoredDyn.paymentReceiptUrl;
            }
            setDynamicAnswers(restoredDyn);
          } else if (res.data) {
            // -------------------------------------------------------------
            // 2. UNREGISTERED MUMUKSHU FROM ASHRAM CARD_DB
            // -------------------------------------------------------------
            setIsExistingPlayerRegistration(false);
            setExistingRegistrationId(null);
            setExistingPaymentStatus(null);
            setPreviouslyPaidSportsCount(0);
            setPreviousReceiptUrls([]);
            setPreviousUtrs([]);
            setHasPreviouslyPaid(false);
            const d = res.data;
            const cleanName = (d.fullName || '').trim();
            const cleanEmail = (d.email || '').trim();
            const cleanCentre = (d.centre || '').trim();
            const cleanDob = (d.dateOfBirth || '').trim();
            const cleanGender = d.gender === 'Female' ? 'Female' : 'Male';

            setMumukshuCardInfo({ cardNo: d.cardNo, name: cleanName });
            if (cleanName) setValue('fullName', cleanName, { shouldValidate: true, shouldDirty: true, shouldTouch: true });
            if (cleanEmail) setValue('email', cleanEmail, { shouldValidate: true, shouldDirty: true, shouldTouch: true });
            if (cleanGender) setValue('gender', cleanGender as any, { shouldValidate: true, shouldDirty: true, shouldTouch: true });
            if (cleanCentre) setValue('centre', cleanCentre, { shouldValidate: true, shouldDirty: true, shouldTouch: true });
            if (cleanDob) setValue('dateOfBirth', cleanDob, { shouldValidate: true, shouldDirty: true, shouldTouch: true });
            setValue('existingRplFamily', 'No', { shouldValidate: true, shouldDirty: true, shouldTouch: true });

            const mPhoto = d.photoUrl || (d as any).photo_url || (d as any).playerPhotoUrl;
            if (mPhoto) {
              setPhotoDriveUrl(mPhoto);
              setPhotoPreview(getDriveDirectImageUrl(mPhoto));
              setPhotoError(null);
            }
          }
        } else {
          setIsUnregisteredPlayer(true);
          setIsExistingPlayerRegistration(false);
          setExistingRegistrationId(null);
          setExistingPaymentStatus(null);
          setPreviouslyPaidSportsCount(0);
          setPreviousReceiptUrls([]);
          setPreviousUtrs([]);
          setHasPreviouslyPaid(false);
          setMumukshuCardInfo(null);
          setPhotoDriveUrl('');
          setPhotoPreview(null);
          setPhotoName('');
          setPhotoError(null);
          // Clear fields that were auto-filled from the previous lookup
          setValue('fullName', '', { shouldValidate: false });
          setValue('email', '', { shouldValidate: false });
          setValue('centre', '', { shouldValidate: false });
          setValue('dateOfBirth', '', { shouldValidate: false });
          setValue('gender', 'Male', { shouldValidate: false });
          setValue('tshirtSize', '' as any, { shouldValidate: false });
          setValue('extraTshirt', 'No' as any, { shouldValidate: false });
          setValue('nostalgiaSport', '', { shouldValidate: false });
        }
      })
      .catch((err) => {
        console.warn('Player lookup error:', err);
        setIsLookingUpMumukshu(false);
        setIsUnregisteredPlayer(true);
        setIsExistingPlayerRegistration(false);
        setExistingRegistrationId(null);
        setPreviouslyPaidSportsCount(0);
        setPreviousReceiptUrls([]);
        setPreviousUtrs([]);
        setHasPreviouslyPaid(false);
        setMumukshuCardInfo(null);
        setPhotoDriveUrl('');
        setPhotoPreview(null);
        setPhotoName('');
        setPhotoError(null);
        setValue('fullName', '', { shouldValidate: false });
        setValue('email', '', { shouldValidate: false });
        setValue('centre', '', { shouldValidate: false });
        setValue('dateOfBirth', '', { shouldValidate: false });
        setValue('gender', 'Male', { shouldValidate: false });
        setValue('tshirtSize', '' as any, { shouldValidate: false });
        setValue('extraTshirt', 'No' as any, { shouldValidate: false });
        setValue('nostalgiaSport', '', { shouldValidate: false });
      });
  }, [currentMobile, currentCountryCode, setValue]);

  // Auto-verify Referrer from card_db when an unregistered participant enters referrer mobile number
  useEffect(() => {
    // If player IS found in DB (Mumukshu or returning RPL player), referrer verification is not needed
    if (!isUnregisteredPlayer || mumukshuCardInfo || isExistingPlayerRegistration) {
      setReferrerFoundInfo(null);
      setReferrerLookupError(null);
      return;
    }

    const rawReferrer = currentReferrerMobile || '';
    const cleanReferrer = cleanPhoneNumber(rawReferrer, currentReferrerCountryCode);
    const cleanPlayer = cleanPhoneNumber(currentMobile || '', currentCountryCode);

    // Sync cleaned referrer if needed
    if (cleanReferrer && cleanReferrer !== rawReferrer && rawReferrer.length > 10) {
      setValue('referrerMobile', cleanReferrer, { shouldValidate: true });
      return;
    }

    const isReferrerIndia = !currentReferrerCountryCode || currentReferrerCountryCode === '+91';
    const isReferrerUsa = currentReferrerCountryCode === '+1';

    if (!cleanReferrer) {
      setReferrerFoundInfo(null);
      setReferrerLookupError(null);
      setValue('referrerName', '', { shouldValidate: true });
      setValue('referrerCardNo', '', { shouldValidate: true });
      return;
    }

    if (cleanReferrer.length < 10) {
      setReferrerFoundInfo(null);
      setReferrerLookupError(`Please enter a complete 10-digit mobile number (${cleanReferrer.length}/10 digits entered).`);
      setValue('referrerName', '', { shouldValidate: true });
      setValue('referrerCardNo', '', { shouldValidate: true });
      return;
    }

    // Dummy number check
    if (/^(\d)\1{9}$/.test(cleanReferrer)) {
      setReferrerFoundInfo(null);
      setReferrerLookupError('Invalid referrer mobile number. Repeated dummy numbers (like 0000000000, 1111111111) are not allowed.');
      setValue('referrerName', '', { shouldValidate: true });
      setValue('referrerCardNo', '', { shouldValidate: true });
      return;
    }

    let isValidReferrerPhone = false;
    let refFormatError = '';

    if (isReferrerIndia) {
      isValidReferrerPhone = /^[6-9]\d{9}$/.test(cleanReferrer);
      if (!isValidReferrerPhone) {
        if (cleanReferrer.startsWith('0')) {
          refFormatError = 'Invalid Indian mobile number. Mobile numbers cannot start with 0 (card numbers like 0000000889 are not valid mobile numbers).';
        } else {
          refFormatError = 'Invalid Indian mobile number. Must be 10 digits starting with 6, 7, 8, or 9.';
        }
      }
    } else if (isReferrerUsa) {
      isValidReferrerPhone = /^[2-9]\d{9}$/.test(cleanReferrer);
      if (!isValidReferrerPhone) {
        refFormatError = 'Invalid USA/Canada phone number. Area code must start with 2–9.';
      }
    } else {
      isValidReferrerPhone = /^[1-9]\d{9}$/.test(cleanReferrer);
      if (!isValidReferrerPhone) {
        refFormatError = 'Invalid mobile number. Cannot start with 0.';
      }
    }

    if (!isValidReferrerPhone) {
      setReferrerFoundInfo(null);
      setReferrerLookupError(refFormatError);
      setValue('referrerName', '', { shouldValidate: true });
      setValue('referrerCardNo', '', { shouldValidate: true });
      return;
    }

    if (cleanReferrer === cleanPlayer) {
      setReferrerFoundInfo(null);
      setReferrerLookupError('Referrer mobile number cannot be your own number.');
      setValue('referrerName', '', { shouldValidate: true });
      setValue('referrerCardNo', '', { shouldValidate: true });
      return;
    }

    setIsLookingUpReferrer(true);
    setReferrerLookupError(null);

    lookupReferrer(cleanReferrer)
      .then((res) => {
        setIsLookingUpReferrer(false);
        // Must be a valid Mumukshu in the database
        const foundName = res.data?.fullName || res.registration?.fullName;
        const cardNo = res.data?.cardNo || res.registration?.cardNo || res.registration?.generalDetails?.cardNo;
        const centre = res.data?.centre || res.registration?.generalDetails?.centre;

        // Guard against card number matches from legacy backend
        const returnedCardNo = String(cardNo || '').replace(/\D/g, '');
        const returnedCardNoStripped = returnedCardNo.replace(/^0+/, '');
        const enteredStripped = cleanReferrer.replace(/^0+/, '');
        const returnedMobile = String(res.data?.mobile || res.registration?.mobile || '').replace(/\D/g, '');
        const cleanReturnedMobile = returnedMobile.length > 10 ? returnedMobile.slice(-10) : returnedMobile;

        if (returnedCardNo && (returnedCardNo === cleanReferrer || enteredStripped === returnedCardNoStripped)) {
          if (cleanReturnedMobile && cleanReturnedMobile !== cleanReferrer) {
            console.warn('[REFERRER LOOKUP] Discarded card number match for:', cleanReferrer);
            setReferrerFoundInfo(null);
            setReferrerLookupError('No verified Mumukshu found with this mobile number. Must be a valid mobile number.');
            setValue('referrerName', '', { shouldValidate: true });
            setValue('referrerCardNo', '', { shouldValidate: true });
            return;
          }
        }

        if (res.found && foundName) {
          setMumukshuCardInfo(null);
          setReferrerFoundInfo({
            name: foundName,
            cardNo: cardNo || undefined,
            centre: centre || undefined,
          });
          setReferrerLookupError(null);
          setValue('referrerName', foundName, { shouldValidate: true, shouldDirty: true });
          if (cardNo) {
            setValue('referrerCardNo', cardNo, { shouldValidate: true, shouldDirty: true });
          }
        } else {
          setReferrerFoundInfo(null);
          setReferrerLookupError('No verified Mumukshu found with this mobile number. Must be a valid Mumukshu.');
          setValue('referrerName', '', { shouldValidate: true });
          setValue('referrerCardNo', '', { shouldValidate: true });
        }
      })
      .catch((err) => {
        console.warn('Referrer lookup error:', err);
        setIsLookingUpReferrer(false);
        setReferrerFoundInfo(null);
        setReferrerLookupError('Unable to verify referrer. Please check the number.');
        setValue('referrerName', '', { shouldValidate: true });
        setValue('referrerCardNo', '', { shouldValidate: true });
      });
  }, [currentReferrerMobile, currentReferrerCountryCode, isUnregisteredPlayer, mumukshuCardInfo, isExistingPlayerRegistration, currentMobile, setValue]);



  // Sport dynamic watches
  const currentCricketRole = watch('cricketRole');
  const currentBattingStyle = watch('battingStyle');
  const currentBowlingStyle = watch('bowlingStyle');
  const currentCricketExp = watch('cricketExperience');
  const currentFootballPos = watch('footballPosition');
  const currentFootballFoot = watch('preferredFoot');
  const currentFootballExp = watch('footballExperience');
  const currentBadmintonCat = watch('badmintonCategory');
  const currentBadmintonHand = watch('badmintonHand');
  const currentBadmintonExp = watch('badmintonExperience');
  const currentTtCat = watch('ttCategory');
  const currentTtGrip = watch('ttGrip');
  const currentTtExp = watch('ttExperience');
  const currentCarromCat = watch('carromCategory');
  const currentCarromGrip = watch('carromGrip');
  const currentCarromExp = watch('carromExperience');
  const currentPickleballCat = watch('pickleballCategory');
  const currentPickleballSkill = watch('pickleballSkill');
  const currentVolleyballRole = watch('volleyballRole');
  const currentVolleyballExp = watch('volleyballExperience');
  const currentWomensCat = watch('womensCategory');
  const currentWomensRole = watch('womensPlayingRole');
  const currentWomensExp = watch('womensExperience');

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Calculate completion percentage accurately
  const calculateProgress = () => {
    let fieldsCount = 0;
    let filledCount = 0;

    // 1. Full name
    fieldsCount++;
    if (currentFullName && currentFullName.trim().length >= 2) filledCount++;

    // 2. Mobile number
    fieldsCount++;
    if (currentMobile && currentMobile.trim().length >= 7) filledCount++;

    // 3. Email
    fieldsCount++;
    if (currentEmail && currentEmail.includes('@')) filledCount++;

    // 4. Date of birth
    fieldsCount++;
    if (currentDateOfBirth && currentDateOfBirth.trim().length > 0) filledCount++;

    // 5. Jersey size (only if player or spectator opted for t-shirt)
    if (!isSpectator || currentSpectatorTshirt === 'Yes') {
      fieldsCount++;
      if (currentTshirtSize) filledCount++;
    }

    // 6. Selected sports (only if player)
    if (!isSpectator) {
      fieldsCount++;
      if (selectedSports && selectedSports.length > 0) filledCount++;
    }

    // 7. Centre
    fieldsCount++;
    if (currentCentre) filledCount++;

    return Math.round((filledCount / fieldsCount) * 100);
  };

  const progress = calculateProgress();


  // Close dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const toggleSportSelection = (sportId: SportType) => {
    if (!isSportAllowedForPlayer(sportId, currentGender, playerAge, isVerifiedMale)) {
      if (sportId === 'womens-sports' && (currentGender === 'Male' || isVerifiedMale)) {
        setSportRuleNotice("Women's Cricket League is exclusively for female participants (MeeraBen).");
      }
      if (sportId === 'cricket' && currentGender === 'Female') {
        setSportRuleNotice("Participation in RPL Cricket League is on a selection basis by the RPL core team. Please register for Women's Cricket League.");
      }
      if (sportId === 'football' && currentGender === 'Female') {
        setSportRuleNotice("Football League is exclusively for male participants (HariBhai). Female participants can register for Women's Cricket League, Table Tennis, or Carrom.");
      }
      return;
    }
    setSportRuleNotice(null);

    let updated: SportType[];
    if (selectedSports.includes(sportId)) {
      if (selectedSports.length === 1) {
        return;
      }
      updated = selectedSports.filter((s) => s !== sportId);
    } else {
      // If user is selecting Women's Cricket League, automatically sync gender to Female
      if (sportId === 'womens-sports') {
        setValue('gender', 'Female', { shouldValidate: true, shouldDirty: true });
      }

      updated = [...selectedSports, sportId];
    }
    setSelectedSports(updated);
    setValue('selectedSports', updated, { shouldValidate: true });
  };

  const handleRemoveSport = (sportId: SportType, e: React.MouseEvent) => {
    e.stopPropagation();
    if (selectedSports.length <= 1) return;
    setSportRuleNotice(null);

    const updated = selectedSports.filter((s) => s !== sportId);
    setSelectedSports(updated);
    setValue('selectedSports', updated, { shouldValidate: true });
  };

  const handleSelectAllSports = () => {
    setSportRuleNotice(null);
    const all = allowedSports.map((s) => s.id);
    setSelectedSports(all);
    setValue('selectedSports', all, { shouldValidate: true });
  };

  const handleClearSports = () => {
    setSportRuleNotice(null);
    const first = [allowedSports[0]?.id || 'cricket'];
    setSelectedSports(first);
    setValue('selectedSports', first, { shouldValidate: true });
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 15 * 1024 * 1024) {
        alert('File size exceeds 15MB limit. Please choose a smaller image.');
        return;
      }
      setPhotoError(null);

      // Compress heavy mobile camera photos in-browser (e.g. 5MB -> ~200KB)
      let readyFile = file;
      try {
        readyFile = await compressImage(file, { fileType: 'photo' });
      } catch (err) {
        console.warn('Image compression fallback to original:', err);
      }

      setPhotoName(readyFile.name);
      try {
        const objUrl = URL.createObjectURL(readyFile);
        setPhotoPreview(objUrl);
      } catch {
        const reader = new FileReader();
        reader.onloadend = () => {
          setPhotoPreview(reader.result as string);
        };
        reader.readAsDataURL(readyFile);
      }

      // Start background upload without locking the user interface
      try {
        setIsUploadingPhoto(true);
        const cleanName = (watch('fullName') || 'Player').trim().replace(/[^a-zA-Z0-9]/g, '_');
        const uploadPromise = uploadFileToDrive(readyFile, `${cleanName}_Photo`, 'photo')
          .then((driveUrl) => {
            setPhotoDriveUrl(driveUrl);
            return driveUrl;
          })
          .catch((err) => {
            console.warn('Direct upload notice (will use preview fallback):', err);
            return '';
          })
          .finally(() => {
            setIsUploadingPhoto(false);
          });
        photoUploadPromiseRef.current = uploadPromise;
      } catch (err) {
        setIsUploadingPhoto(false);
      }
    }
  };

  const handleRemovePhoto = () => {
    setPhotoPreview(null);
    setPhotoName('');
    setPhotoDriveUrl('');
    if (!isSpectator) {
      setPhotoError('Profile photo is mandatory. Please upload your passport / ID photo.');
    }
  };

  const onSubmit = async (data: RegistrationSchemaType) => {
    // Require verified Mumukshu reference if player was not found in the database
    if (isUnregisteredPlayer && !mumukshuCardInfo && !isExistingPlayerRegistration) {
      const cleanRefMobile = (data.referrerMobile || '').replace(/\D/g, '');
      if (!cleanRefMobile || cleanRefMobile.length !== 10 || !data.referrerName) {
        alert('Reference Required: Since your number was not found in our records, you must provide the 10-digit mobile number of a verified Mumukshu who referred you.');
        setIsSubmitting(false);
        return;
      }
    }

    // Require profile photo for player registration
    if (!isSpectator && !photoPreview && !photoDriveUrl) {
      setPhotoError('Profile photo is mandatory. Please upload your passport / ID photo.');
      alert('⚠️ Photo Required: Please upload your profile photo (passport / ID size) before submitting your registration.');
      setIsSubmitting(false);
      const photoEl = document.getElementById('player-photo-section');
      if (photoEl) {
        photoEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    if (isSpectator && data.accommodationRequired === 'No' && spectatorDates.length === 0) {
      alert('Please select at least one tournament day to attend.');
      setIsSubmitting(false);
      return;
    }

    setIsSubmitting(true);

    // If photo is still uploading in background, gracefully await it up to 5s
    if (photoUploadPromiseRef.current && isUploadingPhoto) {
      try {
        await Promise.race([
          photoUploadPromiseRef.current,
          new Promise((resolve) => setTimeout(resolve, 5000)),
        ]);
      } catch { }
    }

    let activeRegistrationId = existingRegistrationId || `RPL9-${Math.floor(100000 + Math.random() * 900000)}`;

    const paymentUtr =
      (data as any).payment_utr ||
      (data as any).paymentUtr ||
      dynamicAnswers.payment_utr ||
      dynamicAnswers.paymentUtr ||
      undefined;

    const paymentReceiptUrl =
      dynamicAnswers.payment_receipt ||
      dynamicAnswers.payment_receipt_url ||
      dynamicAnswers.paymentReceiptUrl ||
      dynamicAnswers.paymentReceipt ||
      (data as any).payment_receipt ||
      (data as any).payment_receipt_url ||
      (data as any).paymentReceiptUrl ||
      undefined;

    const effectiveTotalAmount = previousPaidAmount > 0
      ? previousPaidAmount
      : (isSpectator ? spectatorTotalFee : (playerBaseFee + footballJerseyCost + extraTshirtCost));

    const effectivePaymentUtr = paymentUtr || previousUtrs.join(', ') || undefined;
    const effectivePaymentReceipt = paymentReceiptUrl || previousReceiptUrls.join(', ') || undefined;
    const effectivePaymentStatus = existingPaymentStatus || (hasPreviouslyPaid ? 'approved' : 'pending');
    const effectiveCardNo = isExistingPlayerRegistration
      ? (mumukshuCardInfo?.cardNo || undefined)
      : ((isUnregisteredPlayer || data.referrerMobile || data.referrerCardNo) ? undefined : (mumukshuCardInfo?.cardNo || undefined));

    const fullData: RegistrationFormData = {
      registrationType: isSpectator ? 'spectator' : 'player',
      spectatorOption: isSpectator ? (data.spectatorOption === 'single-day' ? 'single-day' : (data.accommodationRequired === 'Yes' ? 'with-stay' : 'without-stay')) : undefined,
      spectatorTshirt: isSpectator ? (data.spectatorTshirt || 'No') : undefined,
      spectatorDates: isSpectator ? (data.accommodationRequired === 'No' ? spectatorDates : ['2026-12-25', '2026-12-26', '2026-12-27']) : undefined,
      recipientGmail: data.recipientGmail || 'rpl@rajpremierleague.com',
      ccEmail: data.ccEmail,
      fullName: data.fullName,
      countryCode: data.countryCode || '+91',
      mobileNumber: data.mobileNumber,
      email: data.email,
      centre: data.centre,
      cardNo: effectiveCardNo,
      tshirtSize: data.tshirtSize,
      extraTshirt: data.extraTshirt || 'No',
      nostalgiaSport: isNostalgiaEligible && data.nostalgiaSport && data.nostalgiaSport !== 'None' ? data.nostalgiaSport : undefined,
      dateOfBirth: data.dateOfBirth,
      gender: data.gender,
      foodPreference: data.foodPreference,
      accommodationRequired: data.accommodationRequired,
      stayingRoomNumber: data.accommodationRequired === 'No' ? data.stayingRoomNumber?.trim() : undefined,
      checkInDate: data.checkInDate || '2026-12-25',
      checkOutDate: data.checkOutDate || '2026-12-27',
      existingRplFamily: data.existingRplFamily,
      photoName: photoName || undefined,
      photoDataUrl: photoPreview || undefined,
      selectedSports: isSpectator ? ['spectator'] : selectedSports,
      primarySport: isSpectator ? 'spectator' : selectedSports[0],
      league: (isSpectator ? 'spectator' : (selectedSports[0] === 'womens-sports' ? 'womens' : selectedSports[0])) as any,
      // Referrer details
      referrerMobile: data.referrerMobile || undefined,
      referrerName: data.referrerName || undefined,
      referrerCardNo: data.referrerCardNo || undefined,
      // Dynamic details
      cricketRole: selectedSports.includes('cricket') ? (data.cricketRole as any) : undefined,
      battingStyle: selectedSports.includes('cricket') ? data.battingStyle : undefined,
      bowlingStyle: selectedSports.includes('cricket') ? data.bowlingStyle : undefined,
      cricketExperience: selectedSports.includes('cricket') ? data.cricketExperience : undefined,
      footballPosition: selectedSports.includes('football') ? data.footballPosition : undefined,
      preferredFoot: selectedSports.includes('football') ? data.preferredFoot : undefined,
      footballExperience: selectedSports.includes('football') ? data.footballExperience : undefined,
      badmintonCategory: selectedSports.includes('badminton') ? (data.badmintonCategory as any) : undefined,
      badmintonHand: selectedSports.includes('badminton') ? (data.badmintonHand as any) : undefined,
      badmintonExperience: selectedSports.includes('badminton') ? data.badmintonExperience : undefined,
      ttCategory: selectedSports.includes('table-tennis') ? (data.ttCategory as any) : undefined,
      ttGrip: selectedSports.includes('table-tennis') ? (data.ttGrip as any) : undefined,
      ttExperience: selectedSports.includes('table-tennis') ? data.ttExperience : undefined,
      carromCategory: selectedSports.includes('carrom') ? (data.carromCategory as any) : undefined,
      carromGrip: selectedSports.includes('carrom') ? (data.carromGrip as any) : undefined,
      carromExperience: selectedSports.includes('carrom') ? data.carromExperience : undefined,
      pickleballCategory: selectedSports.includes('pickleball') ? (data.pickleballCategory as any) : undefined,
      pickleballSkill: selectedSports.includes('pickleball') ? (data.pickleballSkill as any) : undefined,
      pickleballPartner: selectedSports.includes('pickleball') ? data.pickleballPartner : undefined,
      pickleballExperience: selectedSports.includes('pickleball') ? data.pickleballExperience : undefined,
      volleyballRole: selectedSports.includes('volleyball') ? (data.volleyballRole as any) : undefined,
      volleyballExperience: selectedSports.includes('volleyball') ? data.volleyballExperience : undefined,
      womensCategory: selectedSports.includes('womens-sports') ? data.womensCategory : undefined,
      womensPlayingRole: selectedSports.includes('womens-sports') ? data.womensPlayingRole : undefined,
      womensExperience: selectedSports.includes('womens-sports') ? data.womensExperience : undefined,
      customJerseyName: data.customJerseyName,
      preferredJerseyNumber: data.preferredJerseyNumber,
      preferredTeamName: data.preferredTeamName,
      additionalNotes: data.additionalNotes?.trim() || undefined,
      comments: data.additionalNotes?.trim() || undefined,
      paymentStatus: effectivePaymentStatus,
      payment_status: effectivePaymentStatus,
      totalAmount: effectiveTotalAmount,
      calculatedFee: effectiveTotalAmount,
      payment_receipt: effectivePaymentReceipt,
      paymentReceiptUrl: effectivePaymentReceipt,
      payment_utr: effectivePaymentUtr,
      paymentUtr: effectivePaymentUtr,
    };

    // 1. Clean General Details
    const generalDetails: Record<string, any> = {
      registrationType: isSpectator ? 'spectator' : 'player',
      spectatorOption: isSpectator ? (data.spectatorOption === 'single-day' ? 'single-day' : (data.accommodationRequired === 'Yes' ? 'with-stay' : 'without-stay')) : undefined,
      spectatorTshirt: isSpectator ? (data.spectatorTshirt || 'No') : undefined,
      spectatorDates: isSpectator && data.accommodationRequired === 'No' ? spectatorDates : undefined,
      spectatorDays: isSpectator && data.accommodationRequired === 'No' ? spectatorDates : undefined,
      centre: data.centre,
      gender: data.gender,
      dateOfBirth: data.dateOfBirth,
      tshirtSize: data.tshirtSize,
      extraTshirt: isSpectator ? (data.spectatorTshirt || 'No') : (data.extraTshirt || 'No'),
      nostalgiaSport: isNostalgiaEligible && data.nostalgiaSport && data.nostalgiaSport !== 'None' ? data.nostalgiaSport : undefined,
      nostalgia_sport: isNostalgiaEligible && data.nostalgiaSport && data.nostalgiaSport !== 'None' ? data.nostalgiaSport : undefined,
      foodPreference: data.foodPreference,
      accommodationRequired: data.accommodationRequired,
      stayingRoomNumber: data.accommodationRequired === 'No' ? data.stayingRoomNumber?.trim() : undefined,
      checkInDate: data.checkInDate || '2026-12-25',
      checkOutDate: data.checkOutDate || '2026-12-27',
      existingRplFamily: data.existingRplFamily,
      cardNo: effectiveCardNo,
      selectedSports: isSpectator ? ['spectator'] : selectedSports,
      customJerseyName: data.customJerseyName || undefined,
      preferredJerseyNumber: data.preferredJerseyNumber || undefined,
      preferredTeamName: data.preferredTeamName || undefined,
      countryCode: data.countryCode || '+91',
      referrerCountryCode: data.referrerCountryCode || '+91',
      referrerMobile: data.referrerMobile || undefined,
      referrerName: data.referrerName || undefined,
      referrerCardNo: data.referrerCardNo || undefined,
      comments: data.additionalNotes?.trim() || undefined,
      additionalNotes: data.additionalNotes?.trim() || undefined,
      totalAmount: effectiveTotalAmount,
      incrementalFee: totalPayableFee,
      calculatedFee: effectiveTotalAmount,
      paymentStatus: effectivePaymentStatus,
      payment_status: effectivePaymentStatus,
      payment_receipt: effectivePaymentReceipt,
      payment_receipt_url: effectivePaymentReceipt,
      paymentReceiptUrl: effectivePaymentReceipt,
      payment_utr: effectivePaymentUtr,
      paymentUtr: effectivePaymentUtr,
    };

    // 2. Clean Sport-Specific Questionnaire (Grouped by Sport)
    const sportAnswers: Record<string, any> = {};
    if (selectedSports.includes('cricket')) {
      sportAnswers.cricket = {
        role: data.cricketRole,
        battingStyle: data.battingStyle,
        bowlingStyle: data.bowlingStyle,
        experience: data.cricketExperience,
      };
    }
    if (selectedSports.includes('football')) {
      sportAnswers.football = {
        position: data.footballPosition,
        preferredFoot: data.preferredFoot,
        experience: data.footballExperience,
      };
    }
    if (selectedSports.includes('badminton')) {
      sportAnswers.badminton = {
        category: data.badmintonCategory,
        playingHand: data.badmintonHand,
        experience: data.badmintonExperience,
      };
    }
    if (selectedSports.includes('table-tennis')) {
      sportAnswers['table-tennis'] = {
        category: data.ttCategory,
        grip: data.ttGrip,
        experience: data.ttExperience,
      };
    }
    if (selectedSports.includes('carrom')) {
      sportAnswers.carrom = {
        category: data.carromCategory || 'Singles',
        grip: data.carromGrip || 'Right Hand',
        experience: data.carromExperience || 'Intermediate (Club / College)',
      };
    }
    if (selectedSports.includes('pickleball')) {
      sportAnswers.pickleball = {
        category: data.pickleballCategory,
        skillLevel: data.pickleballSkill,
        partnerName: data.pickleballPartner,
        experience: data.pickleballExperience,
      };
    }
    if (selectedSports.includes('volleyball')) {
      sportAnswers.volleyball = {
        role: data.volleyballRole,
        experience: data.volleyballExperience,
      };
    }
    if (selectedSports.includes('womens-sports')) {
      sportAnswers['womens-sports'] = {
        category: data.womensCategory,
        playingRole: data.womensPlayingRole,
        experience: data.womensExperience,
      };
    }
    if (selectedSports.includes('kaccha-pakka')) {
      sportAnswers['kaccha-pakka'] = {
        league: 'Kaccha Pakka Cricket League',
        enrolled: true,
      };
    }
    if (isNostalgiaEligible && data.nostalgiaSport && data.nostalgiaSport !== 'None') {
      sportAnswers['90s-nostalgia'] = {
        sport: data.nostalgiaSport,
      };
    }

    // Add any other dynamic fields
    Object.entries(dynamicAnswers).forEach(([k, v]) => {
      if (k !== 'payment_utr' && k !== 'payment_receipt') {
        const foundField = dbFields.find((f) => f.field_key === k);
        if (foundField?.sport_id) {
          if (!sportAnswers[foundField.sport_id]) sportAnswers[foundField.sport_id] = {};
          sportAnswers[foundField.sport_id][k] = v;
        } else {
          generalDetails[k] = v;
        }
      }
    });

    const playerPhotoUrl = isSpectator
      ? undefined
      : (photoDriveUrl || (photoPreview && photoPreview.startsWith('http') ? photoPreview : undefined));

    // Consolidated answers WITHOUT raw base64 data URLs
    const sanitizedAnswers = {
      ...data,
      ...dynamicAnswers,
      selectedSports,
      totalAmount: cumulativeTotalFee,
      incrementalFee: totalPayableFee,
      calculatedFee: totalPayableFee,
      photoDriveUrl: isSpectator ? undefined : (photoDriveUrl || undefined),
      payment_receipt: paymentReceiptUrl,
      payment_utr: paymentUtr,
    };
    delete (sanitizedAnswers as any).photoDataUrl;
    if (!isNostalgiaEligible) {
      delete (sanitizedAnswers as any).nostalgiaSport;
      delete (sanitizedAnswers as any).nostalgia_sport;
      delete (sanitizedAnswers as any).nostalgiaSports;
    }

    const isCurrentlyWaitlistedUser =
      isExistingPlayerRegistration && String(existingPaymentStatus || '').toLowerCase() === 'waitlist';
    const activeRegMode = isSpectator ? spectatorRegMode : playerRegMode;
    const activeClosedMsg = isSpectator ? spectatorClosedRegMsg : closedRegMsg;
    const isNewWaitlistEntry = !isExistingPlayerRegistration && activeRegMode === 'waitlist';
    const isWaitlistSubmission = isNewWaitlistEntry || isCurrentlyWaitlistedUser;
    const isClosedForNew = !isExistingPlayerRegistration && activeRegMode === 'closed';

    if (isClosedForNew) {
      alert(activeClosedMsg || 'Registrations for RPL Season 9 are now closed.');
      return;
    }

    if (isExistingPlayerRegistration && isFormEditingLocked && String(existingPaymentStatus || '').toLowerCase() !== 'pending') {
      alert('Registration edits are currently closed. Your entry is locked — please contact the Organizing Committee at +91 9321001499 if you need any changes.');
      return;
    }

    // =========================================================================
    // 1. ONLINE PAYMENT PATH (RAZORPAY GATEWAY - INSTANT AUTO-APPROVAL)
    // =========================================================================
    if (totalPayableFee > 0 && !isWaitlistSubmission) {
      setIsSubmitting(true);
      setIsRazorpayLoading(true);

      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded || !(window as any).Razorpay) {
        alert('⚠️ Unable to load Razorpay payment gateway. Please check your internet connection.');
        setIsSubmitting(false);
        setIsRazorpayLoading(false);
        return;
      }

      try {
        const effectiveSelectedSports = isSpectator ? ['spectator'] : selectedSports;
        const registrationPayload: Record<string, any> = {
          registration_id: existingRegistrationId || undefined,
          sport_id: isSpectator ? 'spectator' : (selectedSports[0] || 'cricket'),
          full_name: data.fullName.trim(),
          email: data.email.trim(),
          mobile: `${data.countryCode || '+91'} ${data.mobileNumber}`.trim(),
          check_in_date: data.checkInDate || '2026-12-25',
          check_out_date: data.checkOutDate || '2026-12-27',
          player_photo_url: isSpectator ? undefined : (playerPhotoUrl || undefined),
          general_details: generalDetails,
          sport_answers: sportAnswers,
          answers: sanitizedAnswers,
        };

        const orderData = await createRazorpayOrder({
          fullName: data.fullName.trim(),
          email: data.email.trim(),
          mobile: cleanPhoneNumber(data.mobileNumber),
          selectedSports: effectiveSelectedSports,
          extraTshirt: (isSpectator ? data.spectatorTshirt : data.extraTshirt) || 'No',
          spectatorTshirt: isSpectator ? (data.spectatorTshirt || 'No') : undefined,
          registrationType: isSpectator ? 'spectator' : 'player',
          accommodationRequired: data.accommodationRequired,
          existingRplFamily: data.existingRplFamily,
          spectatorDates: isSpectator && data.accommodationRequired === 'No' ? spectatorDates : undefined,
          isExistingPlayer: isExistingPlayerRegistration,
          previouslyPaidSportsCount,
          hasPreviouslyPaid,
          previouslyPaidExtraTshirt,
          previouslyPaidFootballJersey,
          registrationId: existingRegistrationId || undefined,
          registrationPayload,
        });

        if (!orderData || !orderData.orderId) {
          throw new Error(orderData?.error || 'Failed to generate Razorpay order ID.');
        }

        if (orderData.registrationId && !existingRegistrationId) {
          setExistingRegistrationId(orderData.registrationId);
          activeRegistrationId = orderData.registrationId;
          registrationPayload.registration_id = orderData.registrationId;
        }

        const razorpayKey = orderData.keyId || import.meta.env.VITE_RAZORPAY_KEY_ID || 'rzp_test_TivKrz1oOVPG55';

        const rzp = new (window as any).Razorpay({
          key: razorpayKey,
          amount: orderData.amount,
          currency: orderData.currency || 'INR',
          name: 'Raj Premier League (RPL Season 9)',
          description: `RPL Entry for ${selectedSports.length} Sport(s)`,
          order_id: orderData.orderId,
          prefill: {
            name: data.fullName.trim(),
            email: data.email.trim(),
            contact: cleanPhoneNumber(data.mobileNumber),
          },
          theme: {
            color: '#f59e0b',
          },
          handler: async (response: any) => {
            try {
              setIsSubmitting(true);
              const verifyRes = await verifyRazorpayPayment({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                registrationPayload,
              });

              if (verifyRes.registrationId) {
                activeRegistrationId = verifyRes.registrationId;
              }

              fullData.paymentUtr = response.razorpay_payment_id;
              fullData.payment_utr = response.razorpay_payment_id;
              fullData.paymentStatus = 'approved';
              fullData.payment_status = 'approved';

              try {
                const existing = JSON.parse(localStorage.getItem('rpl_registrations') || '[]');
                const filtered = existing.filter((item: any) => item.id !== activeRegistrationId);
                localStorage.setItem('rpl_registrations', JSON.stringify([...filtered, { id: activeRegistrationId, ...fullData }]));
              } catch { }

              setIsSubmitting(false);
              setIsRazorpayLoading(false);
              setRegistrationId(activeRegistrationId);
              setSubmittedData(fullData);

              try {
                confetti({
                  particleCount: 140,
                  spread: 80,
                  origin: { y: 0.5 },
                  colors: ['#F59E0B', '#10B981', '#EC4899', '#3B82F6'],
                });
              } catch { }
            } catch (vErr: any) {
              alert('⚠️ Payment completed, but verification failed: ' + (vErr.message || 'Verification Error'));
              setIsSubmitting(false);
              setIsRazorpayLoading(false);
            }
          },
          modal: {
            ondismiss: () => {
              setIsSubmitting(false);
              setIsRazorpayLoading(false);
            },
          },
        });

        rzp.on('payment.failed', function (response: any) {
          console.warn('[RAZORPAY PAYMENT FAILED]', response.error);
          reportRazorpayPaymentFailure(orderData.orderId, response.error);
        });

        rzp.open();
        return;
      } catch (orderErr: any) {
        alert('⚠️ Unable to open Razorpay payment gateway: ' + (orderErr.message || 'Order creation failed'));
        setIsSubmitting(false);
        setIsRazorpayLoading(false);
        return;
      }
    }

    // =========================================================================
    // 2. STANDARD / MANUAL RECEIPT SUBMISSION PATH
    // =========================================================================
    // Submit to MySQL backend API (with 3s timeout race to prevent waiting on Render cold-starts)
    try {
      const submitPromise = submitRegistration({
        registration_id: existingRegistrationId || undefined,
        sport_id: selectedSports[0] || 'cricket',
        full_name: data.fullName.trim(),
        email: data.email.trim(),
        mobile: `${data.countryCode || '+91'} ${data.mobileNumber}`.trim(),
        check_in_date: data.checkInDate || '2026-12-25',
        check_out_date: data.checkOutDate || '2026-12-27',
        player_photo_url: isSpectator ? undefined : (playerPhotoUrl || undefined),
        payment_utr: paymentUtr,
        payment_receipt_url: paymentReceiptUrl,
        general_details: generalDetails,
        sport_answers: sportAnswers,
        answers: sanitizedAnswers,
      });

      const timeoutPromise = new Promise<{ isTimeout: true }>((resolve) =>
        setTimeout(() => resolve({ isTimeout: true }), 3000)
      );

      const result = await Promise.race([submitPromise, timeoutPromise]);
      if ('isTimeout' in result) {
        console.warn('[RPL Frontend] API taking >3s (Render free-tier cold-start), continuing smoothly while syncing in background.');
        submitPromise
          .then((res: any) => {
            console.log('[RPL Frontend Background Save Completed]', res);
            if (res && res.registration_id) {
              activeRegistrationId = res.registration_id;
            }
          })
          .catch((err) => console.warn('[RPL Frontend Background Notice]', err));
      } else {
        console.log('[RPL Frontend] Registration saved to database successfully:', result);
        if ((result as any)?.registration_id) {
          activeRegistrationId = (result as any).registration_id;
        }
        if ((result as any)?.payment_status) {
          fullData.paymentStatus = (result as any).payment_status;
          (fullData as any).payment_status = (result as any).payment_status;
        }
      }
    } catch (apiErr: any) {
      console.warn('[RPL Frontend Notice] Direct save notice, local registration recorded:', apiErr);
    }

    if (isWaitlistSubmission) {
      fullData.paymentStatus = 'waitlist';
      (fullData as any).payment_status = 'waitlist';
    }

    // Store in localStorage
    try {
      const existing = JSON.parse(localStorage.getItem('rpl_registrations') || '[]');
      const filtered = existing.filter((item: any) => item.id !== activeRegistrationId);
      localStorage.setItem('rpl_registrations', JSON.stringify([...filtered, { id: activeRegistrationId, ...fullData }]));
    } catch {
      // LocalStorage fallback
    }

    setIsSubmitting(false);
    setRegistrationId(activeRegistrationId);
    setSubmittedData(fullData);

    try {
      confetti({
        particleCount: 140,
        spread: 80,
        origin: { y: 0.5 },
        colors: ['#F59E0B', '#10B981', '#EC4899', '#3B82F6'],
      });
    } catch {
      // Fallback
    }
  };


  const handleReset = () => {
    setSubmittedData(null);
    setRegistrationId('');
    setPhotoPreview(null);
    setPhotoName('');
    reset();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const onInvalid = (formErrors: any) => {
    console.error('[Registration Form Validation Errors]', formErrors);
    const firstKey = Object.keys(formErrors)[0];
    if (firstKey) {
      const msg = formErrors[firstKey]?.message || `Please check: ${firstKey}`;
      alert(`⚠️ Please complete the required field:\n${msg}`);
    }
  };

  const filteredSports = allowedSports.filter(
    (s) =>
      s.name.toLowerCase().includes(sportSearch.toLowerCase()) ||
      s.category.toLowerCase().includes(sportSearch.toLowerCase())
  );

  return (
    <div className="min-h-screen pb-24 sm:pb-32 md:pb-40 pt-20 sm:pt-28 md:pt-32 px-3 sm:px-6 lg:px-8 relative z-20 max-w-full overflow-x-hidden">
      <div className="max-w-4xl mx-auto w-full">
        {/* Navigation Breadcrumb Bar with InView entrance */}
        <InView
          viewOptions={{ once: true, amount: 0.1 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="flex items-center justify-between gap-2 mb-5 sm:mb-6 bg-white/90 backdrop-blur-xs p-2 sm:p-3 rounded-2xl border border-slate-200 shadow-sm w-full"
        >
          <button
            type="button"
            onClick={onBackToHome}
            className="flex items-center gap-1.5 sm:space-x-2 px-2.5 sm:px-4 py-2 rounded-xl bg-slate-100 hover:bg-amber-500 hover:text-white hover:border-amber-500 border border-slate-200 text-slate-800 font-bold text-xs sm:text-sm transition-all active:scale-95 touch-manipulation cursor-pointer group min-h-[40px] sm:min-h-[44px] shrink-0 whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 group-hover:-translate-x-0.5 transition-transform shrink-0" />
            <span>Back to Home</span>
          </button>

          <span className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-full bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/15 border border-amber-300 text-amber-900 font-extrabold text-[10px] sm:text-[11px] uppercase tracking-wider shadow-xs shrink-0 whitespace-nowrap">
            <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-500 animate-pulse shrink-0" />
            <span>Season 9 <span className="hidden xs:inline">Official </span>Portal</span>
          </span>
        </InView>

        {/* Page Hero Header with InView */}
        <InView
          viewOptions={{ once: true, amount: 0.1 }}
          transition={{ duration: 0.45, delay: 0.05, ease: 'easeOut' }}
          className="text-center max-w-2xl mx-auto mb-6 sm:mb-8 px-1 sm:px-0"
        >

          <h1 className="font-display text-2xl sm:text-4xl md:text-5xl font-extrabold text-slate-900 mb-2 sm:mb-3 tracking-tight leading-tight">
            {isSpectator ? (
              <>Official 90’s Nostalgia <span className="text-gradient-vibrant">Pass</span></>
            ) : (
              <>Official Championship <span className="text-gradient-vibrant">Entry</span></>
            )}
          </h1>
          <p className="text-slate-600 text-xs sm:text-base font-medium mb-4 sm:mb-6 leading-relaxed max-w-xl mx-auto px-1">
            {isSpectator
              ? 'Join RPL Season 9 as a spectator with night snacks & refreshments, 90’s Nostalgia games, and event access.'
              : 'Complete your general details first, then select your sports from the multi-choice dropdown to customize positions.'}
          </p>

          {/* Registration Mode Switcher: Player Pass vs 90’s Nostalgia Pass — Hidden on confirmation screen */}
          {!submittedData && (
            <div className="flex flex-col items-center justify-center mb-6 w-full px-1">
              <div className="grid grid-cols-2 p-1 sm:p-1.5 rounded-2xl bg-slate-100 border border-slate-200/90 shadow-inner max-w-xl w-full gap-1 sm:gap-1.5">
                <button
                  type="button"
                  disabled={isExistingPlayerRegistration && existingRegistrationType === 'spectator'}
                  onClick={() => {
                    if (isExistingPlayerRegistration && existingRegistrationType === 'spectator') return;
                    setValue('registrationType', 'player', { shouldValidate: true });
                    setValue('accommodationRequired', 'No', { shouldValidate: true });
                    setValue('checkInDate', '2026-12-25', { shouldValidate: true });
                    setValue('checkOutDate', '2026-12-27', { shouldValidate: true });
                    if (selectedSports.includes('spectator') || selectedSports.length === 0) {
                      setValue('selectedSports', ['cricket'], { shouldValidate: true });
                      setSelectedSports(['cricket']);
                    }
                  }}
                  title={isExistingPlayerRegistration && existingRegistrationType === 'spectator' ? 'You have registered as a Spectator and cannot switch to Player registration while modifying your entry.' : undefined}
                  className={`py-2 sm:py-2.5 px-1.5 sm:px-3 rounded-xl font-extrabold text-[11px] sm:text-xs md:text-sm flex items-center justify-center gap-1.5 sm:gap-2 transition-all text-center leading-tight ${isExistingPlayerRegistration && existingRegistrationType === 'spectator'
                    ? 'opacity-40 cursor-not-allowed text-slate-400'
                    : !isSpectator
                      ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-md shadow-amber-500/25 cursor-pointer'
                      : 'text-slate-600 hover:text-slate-900 cursor-pointer'
                    }`}
                >
                  <Trophy className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${!isSpectator ? 'text-white' : 'text-slate-400'}`} />
                  <span>Player Registration</span>
                </button>

                <button
                  type="button"
                  disabled={isExistingPlayerRegistration && existingRegistrationType === 'player'}
                  onClick={() => {
                    if (isExistingPlayerRegistration && existingRegistrationType === 'player') return;
                    setValue('registrationType', 'spectator', { shouldValidate: true });
                    setValue('selectedSports', ['spectator'], { shouldValidate: true });
                    setSelectedSports(['spectator']);
                    setValue('accommodationRequired', 'Yes', { shouldValidate: true });
                    setValue('spectatorOption', 'with-stay', { shouldValidate: true });
                    setValue('checkInDate', '2026-12-25', { shouldValidate: true });
                    setValue('checkOutDate', '2026-12-27', { shouldValidate: true });
                    setSpectatorDates(['2026-12-25', '2026-12-26', '2026-12-27']);
                    setValue('extraTshirt', getValues('spectatorTshirt') || 'No', { shouldValidate: true });
                  }}
                  title={isExistingPlayerRegistration && existingRegistrationType === 'player' ? 'You have registered as a Player and cannot switch to Spectator registration while modifying your entry.' : undefined}
                  className={`py-2 sm:py-2.5 px-1.5 sm:px-3 rounded-xl font-extrabold text-[11px] sm:text-xs md:text-sm flex items-center justify-center gap-1.5 sm:gap-2 transition-all text-center leading-tight ${isExistingPlayerRegistration && existingRegistrationType === 'player'
                    ? 'opacity-40 cursor-not-allowed text-slate-400'
                    : isSpectator
                      ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-md shadow-amber-500/25 cursor-pointer'
                      : 'text-slate-600 hover:text-slate-900 cursor-pointer'
                    }`}
                >
                  <Sparkles className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${isSpectator ? 'text-white' : 'text-slate-400'}`} />
                  <span>90’s Nostalgia Pass</span>
                </button>
              </div>

              {isSpectator && (
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-2xl w-full">
                  <button
                    type="button"
                    disabled={cardResStatus !== 'PR'}
                    onClick={() => {
                      if (cardResStatus !== 'PR') return;
                      setValue('spectatorOption', 'with-stay', { shouldValidate: true });
                      setValue('accommodationRequired', 'Yes', { shouldValidate: true });
                      setValue('checkInDate', '2026-12-25', { shouldValidate: true });
                      setValue('checkOutDate', '2026-12-27', { shouldValidate: true });
                      setSpectatorDates(['2026-12-25', '2026-12-26', '2026-12-27']);
                    }}
                    className={`p-3 rounded-2xl border-2 text-left transition-all ${cardResStatus !== 'PR'
                      ? 'border-slate-200 bg-slate-100 opacity-60 cursor-not-allowed'
                      : currentSpectatorOption !== 'single-day'
                        ? 'border-amber-500 bg-amber-50/70 shadow-sm cursor-pointer'
                        : 'border-slate-200 bg-white hover:border-slate-300 cursor-pointer'
                      }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-xs text-slate-900">Full 90’s Nostalgia Pass</span>
                      <span className="font-mono font-black text-xs text-amber-800">₹3,000</span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      {cardResStatus !== 'PR' ? 'Research Centre Residents Only • Dec 25–27' : 'Dec 25–27 • All Meals'}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setValue('spectatorOption', 'single-day', { shouldValidate: true });
                      setValue('accommodationRequired', 'No', { shouldValidate: true });
                      setValue('checkInDate', '2026-12-27', { shouldValidate: true });
                      setValue('checkOutDate', '2026-12-27', { shouldValidate: true });
                      setSpectatorDates(['2026-12-27']);
                    }}
                    className={`p-3 rounded-2xl border-2 text-left transition-all cursor-pointer ${currentSpectatorOption === 'single-day'
                      ? 'border-amber-500 bg-amber-50/70 shadow-sm'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-xs text-slate-900">Dhamakedar Super Pass</span>
                      <span className="font-mono font-black text-xs text-amber-800">₹1,100</span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">Single-day pass • Only for 27 December (No Stay)</p>
                  </button>
                </div>
              )}

              {/* Informative notice when registration mode switching is locked on edit */}
              {isExistingPlayerRegistration && existingRegistrationType && (
                <div className="mt-2.5 px-3 py-1.5 rounded-xl bg-slate-100/90 border border-slate-200 text-slate-600 text-xs font-semibold flex items-center justify-center gap-2 max-w-lg w-full">
                  <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span>
                    You have registered as a <strong>{existingRegistrationType === 'player' ? 'Player' : 'Spectator'}</strong>. Category switching is locked while editing your entry.
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Waitlist / Closed Mode Banner for Player & Spectator Registrations */}
          {!submittedData && !isExistingPlayerRegistration && (isSpectator ? spectatorRegMode : playerRegMode) === 'waitlist' && (
            <div className="mb-6 p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-amber-50 via-orange-50/80 to-amber-50 border-2 border-amber-300 shadow-sm text-left flex items-start gap-3.5 animate-in fade-in slide-in-from-top-3 duration-400">
              <div className="w-10 h-10 rounded-2xl bg-amber-100 border border-amber-300 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
                <Clock className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-amber-200/70 text-amber-950 text-[10px] font-black uppercase tracking-wider">
                  <span>{isSpectator ? 'Spectator Waitlist Active' : 'Player Waitlist Active'}</span>
                </div>
                <p className="text-xs sm:text-sm text-amber-950 font-semibold leading-relaxed">
                  {isSpectator ? spectatorWaitlistBannerMsg : waitlistBannerMsg}
                </p>
              </div>
            </div>
          )}

          {!submittedData && !isExistingPlayerRegistration && (isSpectator ? spectatorRegMode : playerRegMode) === 'closed' && (
            <div className="mb-6 p-4 sm:p-5 rounded-3xl bg-rose-50 border-2 border-rose-200 shadow-sm text-left flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-2xl bg-rose-100 border border-rose-200 text-rose-700 flex items-center justify-center shrink-0 mt-0.5">
                <Lock className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-900 text-[10px] font-black uppercase tracking-wider">
                  <span>{isSpectator ? 'Spectator Registrations Closed' : 'Player Registrations Closed'}</span>
                </div>
                <p className="text-xs sm:text-sm text-rose-950 font-semibold leading-relaxed">
                  {isSpectator ? spectatorClosedRegMsg : closedRegMsg} Already registered? Enter your 10-digit mobile number below to view/update your entry.
                </p>
              </div>
            </div>
          )}

          {isExistingPlayerRegistration && isFormEditingLocked && String(existingPaymentStatus || '').toLowerCase() !== 'pending' && (
            <div className="mb-6 p-4 sm:p-5 rounded-3xl bg-rose-50 border-2 border-rose-200 shadow-sm flex items-start gap-3.5 text-left animate-in fade-in slide-in-from-top-3 duration-400">
              <div className="w-10 h-10 rounded-2xl bg-rose-100 border border-rose-200 text-rose-700 flex items-center justify-center shrink-0 mt-0.5">
                <Lock className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-rose-100 border border-rose-200 text-rose-900 text-[10px] font-black uppercase tracking-wider">
                    <span>Registration Edits Locked</span>
                  </div>
                  {existingPaymentStatus === 'waitlist' && (
                    <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-black uppercase tracking-wider">
                      <span>Status: On Waitlist</span>
                    </div>
                  )}
                </div>
                <h4 className="font-black text-slate-900 text-base">
                  Welcome back, {getValues('fullName') || 'Participant'}!
                </h4>
                <p className="text-xs sm:text-sm text-rose-950 font-medium leading-relaxed">
                  {existingPaymentStatus === 'waitlist'
                    ? 'Your entry is currently on the RPL Season 9 Waitlist, and editing is closed — payment will unlock automatically once the Organizing Committee promotes your slot. If you need any changes, please contact '
                    : 'Editing of submitted registrations is currently closed. Your entry is safely recorded — if you need any changes, please contact the Organizing Committee at '}
                  <a href="tel:+919321001499" className="font-bold text-rose-800 underline hover:text-rose-950">
                    +91 9321001499
                  </a>{' '}
                  (
                  <a
                    href="https://wa.me/919321001499"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-emerald-700 underline hover:text-emerald-900"
                  >
                    WhatsApp
                  </a>
                  ).
                </p>
              </div>
            </div>
          )}

          {isExistingPlayerRegistration && !isFormEditingLocked && existingPaymentStatus === 'waitlist' && (
            <div className="mb-6 p-4 sm:p-5 rounded-3xl bg-amber-50 border border-amber-300 shadow-sm flex items-start gap-3.5 text-left">
              <div className="w-10 h-10 rounded-2xl bg-amber-100 border border-amber-300 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
                <Clock className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-bold uppercase tracking-wider">
                  <span>Status: On Waitlist</span>
                </div>
                <h4 className="font-black text-slate-900 text-base">
                  Welcome back, {getValues('fullName') || 'Participant'}!
                </h4>
                <p className="text-xs text-slate-700 font-medium leading-relaxed">
                  {isFormEditingLocked
                    ? 'Your entry is currently on the RPL Season 9 Waitlist. Editing is currently closed — payment will unlock automatically once the Organizing Committee promotes your slot.'
                    : 'Your entry is currently on the RPL Season 9 Waitlist. You can update your details below anytime — payment will unlock automatically once the Organizing Committee promotes your slot.'}
                </p>
              </div>
            </div>
          )}

          {/* Smart In-Form Pending Payment Banner */}
          {isExistingPlayerRegistration && existingPaymentStatus === 'pending' && (
            <div className="mb-6 p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/15 border border-amber-400 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4 animate-in fade-in slide-in-from-top-3 duration-400">
              <div className="space-y-1 text-center sm:text-left">
                <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-800 text-[10px] font-bold uppercase tracking-wider">
                  <Clock className="w-3 h-3 text-amber-600" />
                  <span>Registration Saved • Incomplete Payment</span>
                </div>
                <h4 className="font-black text-slate-900 text-base">
                  Welcome back, {getValues('fullName') || 'Player'}!
                </h4>
                <p className="text-xs text-slate-600 font-medium">
                  {isFormEditingLocked
                    ? 'Registration edits are closed — your saved details are locked. Complete your pending payment below to activate your official pass.'
                    : 'Your registration details are saved in the system. Complete payment to activate your official pass.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  document.getElementById('payment-section')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="px-5 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-xs flex items-center space-x-2 shadow-sm transition-all active:scale-95 shrink-0 cursor-pointer"
              >
                <CreditCard className="w-4 h-4" />
                <span>Complete Payment Below</span>
              </button>
            </div>
          )}

          {/* Sleek Milestone Progress Track */}
          <div className="max-w-md mx-auto px-1">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500 mb-2">
              <span className="flex items-center space-x-1.5 text-slate-900 font-extrabold">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                <span>Form Progress</span>
              </span>
              <span className="font-mono text-amber-700 font-extrabold text-xs">
                {progress}% Complete
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-slate-200/90 overflow-hidden p-0.5 border border-slate-200/80 shadow-inner">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-amber-500 via-orange-500 to-pink-500 shadow-xs"
                initial={{ width: 0 }}
                animate={{ width: `${progress}%` }}
                transition={{ type: 'spring', stiffness: 120, damping: 20 }}
              />
            </div>
          </div>
        </InView>


        {/* Display Confirmation Ticket if submitted */}
        {submittedData ? (
          <RegistrationTicket
            data={submittedData}
            registrationId={registrationId}
            onReset={handleReset}
          />
        ) : (
          <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-8 pb-8 sm:pb-12">
            {/* ========================================================================= */}
            {/* SECTION 1: BASIC / COMMON QUESTIONS (COMMON IN EVERY SPORT) */}
            {/* ========================================================================= */}
            <InView
              viewOptions={{ once: true, amount: 0.05 }}
              transition={{ duration: 0.45, delay: 0.1, ease: 'easeOut' }}
              className="bg-white rounded-3xl p-4 sm:p-8 md:p-10 border border-slate-200 shadow-md space-y-6 sm:space-y-8 w-full max-w-full relative z-20"
            >
              <div className="flex items-start space-x-3 border-b border-slate-100 pb-4 sm:pb-5">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 border border-amber-400 text-white flex items-center justify-center font-extrabold text-sm sm:text-base shadow-md shadow-amber-500/20 shrink-0 aspect-square mt-0.5">
                  1
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-lg sm:text-2xl font-extrabold text-slate-900">
                    Basic Participant Details
                  </h2>
                  <p className="text-slate-600 text-xs sm:text-sm font-medium">
                    Standard details common to all sports & championships
                  </p>
                </div>
              </div>

              {/* Existing Registration Alert Banner */}
              {isExistingPlayerRegistration && (
                <div className="p-4 bg-gradient-to-r from-amber-500/10 via-orange-500/5 to-emerald-500/10 border-2 border-amber-400/80 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm animate-fadeIn">
                  <div className="flex items-start sm:items-center space-x-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center font-black text-lg shadow-sm shrink-0">
                      ✨
                    </div>
                    <div>
                      <h4 className="text-sm font-extrabold text-slate-900 flex flex-wrap items-center gap-2">
                        <span>Existing Registration Found ({existingRegistrationId?.slice(0, 8)})</span>
                        <span className={`text-[11px] px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider ${existingPaymentStatus === 'approved'
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : 'bg-amber-100 text-amber-800 border border-amber-300'
                          }`}>
                          {existingPaymentStatus === 'approved' ? '✅ Payment Verified' : '⏳ Payment Pending / Edit Mode'}
                        </span>
                      </h4>
                      <p className="text-xs text-slate-600 font-medium mt-0.5">
                        Your previous entries have been auto-filled. You can update any fields or complete payment below.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Sub-section 1.1: Personal & Contact Details */}
              <div className="flex items-center space-x-2 text-xs font-black uppercase tracking-wider text-amber-800 pb-2 border-b border-slate-100">
                <User className="w-4 h-4 text-amber-600" />
                <span>1.1 Personal &amp; Contact Details</span>
              </div>

              {/* Mobile Number & Full Name */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="flex items-center space-x-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                    <Phone className="w-3.5 h-3.5 text-slate-600" />
                    <span>{getFieldLabel('mobile_number', 'Mobile Number')}</span>
                    <span className="text-pink-600">*</span>
                  </label>
                  <div className="flex items-stretch rounded-2xl bg-slate-50 border border-slate-300 focus-within:border-amber-600 focus-within:ring-2 focus-within:ring-amber-200 focus-within:bg-white transition-all overflow-visible relative min-h-[48px]">
                    <CountryCodeSelect
                      value={currentCountryCode}
                      onChange={(code) => setValue('countryCode', code, { shouldValidate: true })}
                    />
                    <div className="w-[1px] bg-slate-300 my-2.5 shrink-0" />
                    <div className="flex-1 min-w-0 flex items-stretch rounded-r-2xl overflow-hidden">
                      <input
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel"
                        maxLength={10}
                        pattern="[0-9]{10}"
                        placeholder="Enter 10-digit mobile number"
                        {...register('mobileNumber', {
                          onChange: (e) => {
                            const cleaned = cleanPhoneNumber(e.target.value, currentCountryCode);
                            setValue('mobileNumber', cleaned, { shouldValidate: true });
                          },
                        })}
                        onPaste={(e) => {
                          e.preventDefault();
                          const pasted = e.clipboardData.getData('text');
                          const cleaned = cleanPhoneNumber(pasted, currentCountryCode);
                          setValue('mobileNumber', cleaned, { shouldValidate: true, shouldDirty: true, shouldTouch: true });
                        }}
                        onKeyDown={(e) => {
                          if (
                            ['Backspace', 'Delete', 'Tab', 'Escape', 'Enter', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) ||
                            ((e.ctrlKey || e.metaKey) && ['a', 'c', 'v', 'x', 'z'].includes(e.key.toLowerCase()))
                          ) {
                            return;
                          }
                          if (!/^\d$/.test(e.key)) {
                            e.preventDefault();
                          }
                        }}
                        className="w-full px-4 py-3.5 bg-transparent border-0 text-slate-900 placeholder-slate-400 focus:outline-none text-sm font-medium rounded-r-2xl font-mono"
                      />
                    </div>
                  </div>

                  {/* Real-time Inline Validation Error */}
                  {mobileInputError && (
                    <p className="mt-1.5 text-xs text-pink-600 flex items-center space-x-1.5 font-semibold animate-shake">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{mobileInputError}</span>
                    </p>
                  )}

                  {/* Typing In-Progress / Incomplete Hint */}
                  {mobileInputHint && !mobileInputError && (
                    <p className="mt-1.5 text-xs text-amber-600 font-medium flex items-center space-x-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-500" />
                      <span>{mobileInputHint}</span>
                    </p>
                  )}

                  {/* Form Submission Error from react-hook-form */}
                  {errors.mobileNumber && !mobileInputError && !mobileInputHint && (
                    <p className="mt-1.5 text-xs text-pink-600 flex items-center space-x-1 font-semibold animate-shake">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{errors.mobileNumber.message}</span>
                    </p>
                  )}

                  {isLookingUpMumukshu && (
                    <p className="mt-1.5 text-xs text-amber-600 font-semibold flex items-center space-x-1.5 animate-pulse">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Checking registration & records...</span>
                    </p>
                  )}

                  {/* Unregistered Player Notice */}
                  {isUnregisteredPlayer && !isExistingPlayerRegistration && !mumukshuCardInfo && !mobileInputError && !mobileInputHint && (
                    <div className="mt-2 p-2.5 bg-amber-50 border border-amber-300 rounded-xl flex items-center space-x-2 text-amber-900 text-xs font-bold shadow-sm">
                      <Users className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>Mobile number not found in the records. Please provide a Mumukshu reference below to proceed.</span>
                    </div>
                  )}
                  {isExistingPlayerRegistration ? (
                    <div className="mt-2 p-2.5 bg-gradient-to-r from-amber-50 to-emerald-50 border border-amber-300 rounded-xl flex items-center space-x-2 text-slate-800 text-xs font-bold shadow-sm">
                      <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>✨ Existing player found! All previous entries & sports auto-filled.</span>
                    </div>
                  ) : mumukshuCardInfo ? (
                    <div className="mt-2 p-2.5 bg-emerald-50 border border-emerald-300 rounded-xl flex items-center space-x-2 text-emerald-800 text-xs font-bold shadow-sm">
                      <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>✨ Mumukshu verified! Details auto-filled.</span>
                    </div>
                  ) : null}
                </div>

                <div>
                  <label className="flex items-center space-x-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                    <User className="w-3.5 h-3.5 text-slate-600" />
                    <span>{getFieldLabel('full_name', 'Full Name')}</span>
                    <span className="text-pink-600">*</span>
                  </label>
                  <input
                    type="text"
                    autoComplete="name"
                    placeholder="Enter your full name"
                    {...register('fullName')}
                    className="w-full px-4 py-3.5 min-h-[48px] rounded-2xl bg-slate-50 border border-slate-300 text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-200 transition-all text-sm font-medium"
                  />
                  {errors.fullName && (
                    <p className="mt-1.5 text-xs text-pink-600 flex items-center space-x-1 font-semibold animate-shake">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{errors.fullName.message}</span>
                    </p>
                  )}
                </div>
              </div>

              {/* Reference Question - Displayed strictly when participant is NOT found in Ashram / RPL database */}
              <AnimatePresence>
                {isUnregisteredPlayer && !isExistingPlayerRegistration && !mumukshuCardInfo && (
                  <motion.div
                    initial={{ opacity: 0, height: 0, y: -8 }}
                    animate={{ opacity: 1, height: 'auto', y: 0 }}
                    exit={{ opacity: 0, height: 0, y: -8 }}
                    transition={{ duration: 0.3 }}
                    className="overflow-hidden"
                  >
                    <div className="p-5 rounded-2xl bg-gradient-to-br from-amber-50/90 via-orange-50/60 to-amber-100/50 border-2 border-dashed border-amber-300 shadow-sm space-y-4">
                      <div className="flex items-start space-x-3">
                        <div className="w-9 h-9 rounded-xl bg-amber-500/15 flex items-center justify-center text-amber-700 shrink-0 mt-0.5">
                          <Users className="w-5 h-5" />
                        </div>
                        <div>
                          <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                            <span>Whom did you get reference from?</span>
                            <span className="text-pink-600">*</span>
                          </h4>
                          <p className="text-xs text-slate-600 font-medium mt-0.5">
                            Your mobile number was not found in our records. RPL participation requires a referral from an existing registered Mumukshu.
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                        <div>
                          <label className="flex items-center space-x-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                            <Phone className="w-3.5 h-3.5 text-slate-600" />
                            <span>Referrer Mumukshu Mobile Number</span>
                            <span className="text-pink-600">*</span>
                          </label>
                          <div className="flex items-stretch rounded-2xl bg-white border border-slate-300 focus-within:border-amber-600 focus-within:ring-2 focus-within:ring-amber-200 transition-all overflow-visible relative min-h-[46px]">
                            <CountryCodeSelect
                              value={currentReferrerCountryCode}
                              onChange={(code) => setValue('referrerCountryCode', code, { shouldValidate: true })}
                            />
                            <div className="w-[1px] bg-slate-200 my-2 shrink-0" />
                            <div className="flex-1 min-w-0 flex items-stretch rounded-r-2xl overflow-hidden">
                              <input
                                type="tel"
                                inputMode="numeric"
                                maxLength={10}
                                pattern="[0-9]{10}"
                                placeholder="Enter 10-digit mobile number"
                                {...register('referrerMobile', {
                                  onChange: (e) => {
                                    const cleaned = cleanPhoneNumber(e.target.value, currentReferrerCountryCode);
                                    setValue('referrerMobile', cleaned, { shouldValidate: true });
                                  },
                                })}
                                onPaste={(e) => {
                                  e.preventDefault();
                                  const pasted = e.clipboardData.getData('text');
                                  const cleaned = cleanPhoneNumber(pasted, currentReferrerCountryCode);
                                  setValue('referrerMobile', cleaned, { shouldValidate: true, shouldDirty: true, shouldTouch: true });
                                }}
                                onKeyDown={(e) => {
                                  if (
                                    ['Backspace', 'Delete', 'Tab', 'Escape', 'Enter', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) ||
                                    ((e.ctrlKey || e.metaKey) && ['a', 'c', 'v', 'x', 'z'].includes(e.key.toLowerCase()))
                                  ) {
                                    return;
                                  }
                                  if (!/^\d$/.test(e.key)) {
                                    e.preventDefault();
                                  }
                                }}
                                className="w-full px-3.5 py-2.5 bg-transparent border-0 text-slate-900 placeholder-slate-400 focus:outline-none text-sm font-medium font-mono rounded-r-2xl"
                              />
                            </div>
                          </div>

                          {isLookingUpReferrer && (
                            <p className="mt-1.5 text-xs text-amber-600 font-semibold flex items-center space-x-1.5 animate-pulse">
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Verifying Mumukshu referral from database...</span>
                            </p>
                          )}

                          {referrerLookupError && !isLookingUpReferrer && (
                            <p className="mt-1.5 text-xs text-pink-600 flex items-center space-x-1.5 font-semibold">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>{referrerLookupError}</span>
                            </p>
                          )}
                        </div>

                        <div>
                          <label className="flex items-center space-x-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                            <User className="w-3.5 h-3.5 text-slate-600" />
                            <span>Referrer Verified Name</span>
                            <span className="text-pink-600">*</span>
                          </label>
                          {referrerFoundInfo ? (
                            <div className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-emerald-50 border border-emerald-300 flex items-center justify-between">
                              <div className="flex items-center space-x-2">
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                <div>
                                  <p className="text-xs font-extrabold text-emerald-900 leading-tight">
                                    {referrerFoundInfo.name}
                                  </p>
                                  <p className="text-[11px] text-emerald-700 font-medium">
                                    Verified Mumukshu{referrerFoundInfo.centre ? ` • ${referrerFoundInfo.centre}` : ''}
                                  </p>
                                </div>
                              </div>
                              <span className="text-[10px] uppercase font-extrabold bg-emerald-200/80 text-emerald-800 px-2 py-0.5 rounded-md">
                                Verified
                              </span>
                            </div>
                          ) : (
                            <div className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-slate-100 border border-dashed border-slate-300 text-slate-400 text-xs font-medium flex items-center">
                              Enter a registered Mumukshu number to auto-verify name
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Email & Centre Name (with BasicDropdown) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="flex items-center space-x-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                    <Mail className="w-3.5 h-3.5 text-slate-600" />
                    <span>{getFieldLabel('email', 'Email Address')}</span>
                    <span className="text-pink-600">*</span>
                  </label>
                  <input
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    placeholder="your.email@example.com"
                    {...register('email')}
                    className="w-full px-4 py-3.5 min-h-[48px] rounded-2xl bg-slate-50 border border-slate-300 text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-200 transition-all text-sm font-medium"
                  />
                  {errors.email && (
                    <p className="mt-1.5 text-xs text-pink-600 flex items-center space-x-1 font-semibold animate-shake">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{errors.email.message}</span>
                    </p>
                  )}
                </div>

                <div>
                  <label className="flex items-center space-x-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                    <MapPin className="w-3.5 h-3.5 text-slate-600" />
                    <span>{getFieldLabel('centre', 'Centre Name')}</span>
                    <span className="text-pink-600">*</span>
                  </label>
                  <BasicDropdown
                    label="Select Centre"
                    items={[
                      ...CENTRE_LIST.map((c) => ({ id: c, label: c })),
                      { id: 'Other', label: 'Other Centre' },
                    ]}
                    value={
                      isOtherCentre
                        ? { id: 'Other', label: 'Other Centre' }
                        : currentCentre && CENTRE_LIST.includes(currentCentre as any)
                          ? { id: currentCentre, label: currentCentre }
                          : null
                    }
                    onChange={(item) => {
                      if (item.id === 'Other') {
                        setIsOtherCentre(true);
                        setCustomCentreName('');
                        setValue('centre', '', { shouldValidate: true });
                      } else {
                        setIsOtherCentre(false);
                        setCustomCentreName('');
                        setValue('centre', String(item.id), { shouldValidate: true });
                      }
                    }}
                  />

                  {/* Custom Centre Name Input when "Other Centre" is selected */}
                  <AnimatePresence>
                    {isOtherCentre && (
                      <motion.div
                        initial={{ opacity: 0, height: 0, marginTop: 0 }}
                        animate={{ opacity: 1, height: 'auto', marginTop: 10 }}
                        exit={{ opacity: 0, height: 0, marginTop: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <label className="flex items-center space-x-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                          <MapPin className="w-3.5 h-3.5 text-amber-600" />
                          <span>Specify Centre Name</span>
                          <span className="text-pink-600">*</span>
                        </label>
                        <div className="relative">
                          <input
                            type="text"
                            value={customCentreName}
                            onChange={(e) => {
                              const val = e.target.value;
                              setCustomCentreName(val);
                              setValue('centre', val.trim(), { shouldValidate: true });
                            }}
                            placeholder="Enter your Centre / City name (e.g. Surat, Navsari, London)"
                            className="w-full px-4 py-3 min-h-[46px] rounded-xl bg-slate-50 border border-slate-300 focus:bg-white focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-200 text-sm font-medium transition-all"
                            autoFocus
                          />
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {errors.centre && (
                    <p className="mt-1.5 text-xs text-pink-600 flex items-center space-x-1 font-semibold animate-shake">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {isOtherCentre && !customCentreName.trim()
                          ? 'Please specify your Centre / City name'
                          : errors.centre.message}
                      </span>
                    </p>
                  )}
                </div>
              </div>

              {/* Sub-section 1.2: Official Tournament Kit & Sizing */}
              <div className="pt-3 border-t border-slate-100">
                <div className="flex items-center space-x-2 text-xs font-black uppercase tracking-wider text-amber-800 mb-3">
                  <Shirt className="w-4 h-4 text-amber-600" />
                  <span>1.2 {isSpectator ? 'Tournament Kit / T-Shirt (Optional)' : 'Official Tournament Kit & Sizing'}</span>
                </div>
              </div>

              {isSpectator ? (
                /* Spectator T-Shirt Choice: Optional Purchase at ₹500 */
                <div className="space-y-4">
                  <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-amber-50/90 via-orange-50/50 to-amber-50/80 border-2 border-amber-300 shadow-sm space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center space-x-2">
                          <Shirt className="w-4 h-4 text-amber-600 shrink-0" />
                          <h4 className="text-sm font-extrabold text-slate-900">
                            Do you want to buy an Official RPL Tournament T-Shirt?
                          </h4>
                        </div>
                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                          90’s Nostalgia pass does not include a free jersey. You can optionally purchase the official RPL Season 9 jersey for <strong className="text-amber-950 font-extrabold">+₹500</strong>.
                        </p>
                      </div>
                      <div className="shrink-0 w-full sm:w-auto">
                        <OptionSelector
                          options={[
                            { value: 'No', label: 'No T-Shirt' },
                            { value: 'Yes', label: 'Yes (+₹500)' },
                          ]}
                          value={currentSpectatorTshirt}
                          onChange={(val) => {
                            setValue('spectatorTshirt', val as any, { shouldValidate: true });
                            setValue('extraTshirt', val as any, { shouldValidate: true });
                          }}
                          layoutId="spectator-tshirt-indicator"
                          activeColor="bg-slate-900"
                          activeTextColor="text-amber-300"
                        />
                      </div>
                    </div>

                    <AnimatePresence>
                      {currentSpectatorTshirt === 'Yes' && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.25 }}
                          className="pt-3 border-t border-amber-200/90 space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="flex items-center space-x-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
                              <Shirt className="w-3.5 h-3.5 text-slate-600" />
                              <span>Select Your T-Shirt Size</span>
                              <span className="text-pink-600">*</span>
                            </label>
                            <div className="flex items-center space-x-2">
                              <button
                                type="button"
                                onClick={() => setShowSizeGuideModal(true)}
                                className="inline-flex items-center space-x-1 text-[11px] font-bold text-amber-700 hover:text-amber-800 bg-white px-2.5 py-1 rounded-lg border border-amber-300 transition-all cursor-pointer shadow-2xs"
                              >
                                <ZoomIn className="w-3.5 h-3.5 text-amber-600" />
                                <span>Size Guide Chart</span>
                              </button>
                              <span className="text-slate-600 font-semibold text-[11px]">
                                Selected: <strong className="text-slate-900 bg-white px-2 py-0.5 rounded-md font-mono border border-slate-200">{currentTshirtSize || 'L'}</strong>
                              </span>
                            </div>
                          </div>

                          <OptionSelector
                            options={JERSEY_SIZES}
                            value={currentTshirtSize || 'L'}
                            onChange={(size) => setValue('tshirtSize', size, { shouldValidate: true })}
                            layoutId="spectator-size-indicator"
                            gridCols="grid-cols-3 sm:grid-cols-9"
                            activeColor="bg-slate-900"
                            activeTextColor="text-amber-300"
                          />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              ) : (
                /* Player Jersey & Extra T-Shirt Selector */
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex items-center space-x-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
                      <Shirt className="w-3.5 h-3.5 text-slate-600" />
                      <span>{getFieldLabel('tshirt_size', 'Jersey / T-Shirt Size')}</span>
                      <span className="text-pink-600">*</span>
                    </label>
                    <div className="flex items-center space-x-2">
                      <button
                        type="button"
                        onClick={() => setShowSizeGuideModal(true)}
                        className="inline-flex items-center space-x-1 text-[11px] font-bold text-amber-700 hover:text-amber-800 bg-amber-50 hover:bg-amber-100 active:bg-amber-200 px-2.5 py-1 rounded-lg border border-amber-200/90 transition-all cursor-pointer shadow-2xs"
                      >
                        <ZoomIn className="w-3.5 h-3.5 text-amber-600" />
                        <span>Size Guide Chart</span>
                      </button>
                      <span className="text-slate-500 font-semibold text-[11px] normal-case">
                        Selected: <strong className="text-slate-900 bg-slate-100 px-2 py-0.5 rounded-md font-mono">{currentTshirtSize}</strong>
                      </span>
                    </div>
                  </div>

                  <OptionSelector
                    options={JERSEY_SIZES}
                    value={currentTshirtSize}
                    onChange={(size) => setValue('tshirtSize', size, { shouldValidate: true })}
                    layoutId="tshirt-size-indicator"
                    gridCols="grid-cols-3 sm:grid-cols-9"
                    activeColor="bg-slate-900"
                    activeTextColor="text-amber-300"
                  />

                  {errors.tshirtSize && (
                    <p className="mt-1.5 text-xs text-pink-600 flex items-center space-x-1 font-semibold animate-shake">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{errors.tshirtSize.message}</span>
                    </p>
                  )}

                  {/* Extra T-Shirt Option */}
                  <div className="pt-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <label className="flex items-center space-x-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
                        <Shirt className="w-3.5 h-3.5 text-amber-600" />
                        <span>Do you need an extra T-Shirt?</span>
                        <span className="text-pink-600">*</span>
                      </label>
                      <span className="text-slate-500 font-semibold text-[11px] normal-case">
                        Selected: <strong className="text-slate-900 bg-slate-100 px-2 py-0.5 rounded-md font-mono">{currentExtraTshirt === 'Yes' ? 'Yes (+₹500)' : 'No'}</strong>
                      </span>
                    </div>

                    <OptionSelector
                      options={[
                        { value: 'No', label: 'No' },
                        { value: 'Yes', label: 'Yes (+₹500)' },
                      ]}
                      value={currentExtraTshirt}
                      onChange={(val) => setValue('extraTshirt', val as any, { shouldValidate: true })}
                      layoutId="extra-tshirt-indicator"
                      activeColor="bg-slate-900"
                      activeTextColor="text-amber-300"
                    />

                    {/* Informational Note for Extra T-Shirt (shown only when Yes is selected) */}
                    {currentExtraTshirt === 'Yes' && (
                      <div className="mt-2.5 p-3 rounded-xl bg-amber-50/90 border border-amber-200/90 text-amber-900 text-xs flex items-start space-x-2.5 animate-in fade-in slide-in-from-top-1 duration-200">
                        <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                        <div className="leading-relaxed">
                          <p className="font-bold text-amber-950">
                            Note: Extra T-shirt will cost ₹500 extra.
                          </p>
                          <p className="text-amber-800 text-[11px] mt-0.5">
                            {currentExistingFamily === 'Yes' ? (
                              <>
                                Selecting <strong>Yes</strong> increases your total fee by ₹500 (<strong>₹3,600 + ₹500 = ₹4,100</strong>).
                              </>
                            ) : (
                              <>
                                Selecting <strong>Yes</strong> increases your total fee by ₹500 (<strong>₹3,900 + ₹500 = ₹4,400</strong>).
                              </>
                            )}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Jersey Size Guide Card (Fully Mobile-Adjusted & Responsive - Only shown for players, or spectators who opt for a T-shirt) */}
              <AnimatePresence>
                {(!isSpectator || currentSpectatorTshirt === 'Yes') && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.25 }}
                    className="mt-3 overflow-hidden"
                  >
                    <div
                      onClick={() => setShowSizeGuideModal(true)}
                      className="group relative w-full max-w-2xl mx-auto rounded-xl sm:rounded-2xl border border-slate-200/90 bg-white hover:border-amber-400 shadow-2xs hover:shadow-md transition-all overflow-hidden cursor-pointer"
                    >
                      <div className="relative w-full bg-slate-50 flex items-center justify-center p-2 sm:p-4">
                        <img
                          src="/jersey-size-guide.jpg"
                          alt="RPL Season 9 T-Shirt & Jersey Size Guide with Chest and Length in Inches"
                          className="w-full h-auto max-h-[260px] sm:max-h-[360px] md:max-h-[420px] object-contain rounded-lg transition-transform duration-300 group-hover:scale-[1.01]"
                          loading="lazy"
                        />

                        {/* Tap / Click to Zoom Hint Overlay */}
                        <div className="absolute inset-0 bg-slate-950/0 group-hover:bg-slate-950/15 sm:transition-colors flex items-end sm:items-center justify-center p-2.5 sm:p-3 pointer-events-none">
                          <span className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-slate-900/90 backdrop-blur-xs text-white text-[10px] sm:text-xs font-bold shadow-lg">
                            <ZoomIn className="w-3.5 h-3.5 text-amber-400" />
                            <span>Tap to view full chart & zoom</span>
                          </span>
                        </div>
                      </div>

                      {/* Size Guide Card Footer */}
                      <div className="px-3 sm:px-4 py-2 bg-gradient-to-r from-amber-50/70 via-slate-50 to-amber-50/50 border-t border-slate-100 flex items-center justify-between text-[10px] sm:text-xs text-slate-600">
                        <span className="flex items-center space-x-1.5">
                          <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                          <span className="font-semibold text-slate-700">All measurements in inches (±0.5" buffer in all sizes)</span>
                        </span>
                        <span className="font-bold text-amber-700 hidden sm:inline-flex items-center space-x-1">
                          <span>Click to enlarge</span>
                          <Maximize2 className="w-3 h-3" />
                        </span>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Sub-section 1.3: Player Demographics & Status */}
              <div className="pt-3 border-t border-slate-100">
                <div className="flex items-center space-x-2 text-xs font-black uppercase tracking-wider text-amber-800 mb-3">
                  <Users className="w-4 h-4 text-amber-600" />
                  <span>1.3 Player Demographics &amp; Gender</span>
                </div>
              </div>

              {/* Date of Birth & Gender */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="flex items-center space-x-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                    <Calendar className="w-3.5 h-3.5 text-slate-600" />
                    <span>{getFieldLabel('date_of_birth', 'Date of Birth')}</span>
                    <span className="text-pink-600">*</span>
                  </label>
                  <ModernDatePicker
                    value={currentDateOfBirth}
                    onChange={(val) => setValue('dateOfBirth', val, { shouldValidate: true })}
                    error={errors.dateOfBirth?.message}
                    placeholder="Select Date of Birth"
                    isDOB={true}
                    minYear={1930}
                    maxYear={new Date().getFullYear()}
                    defaultYear={2002}
                  />
                  {errors.dateOfBirth && (
                    <p className="mt-1.5 text-xs text-pink-600 flex items-center space-x-1 font-semibold animate-shake">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{errors.dateOfBirth.message}</span>
                    </p>
                  )}
                  {playerAge !== null && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                      <span>Age: <strong className="text-slate-900">{playerAge} yrs</strong></span>
                      {isKacchaPakkaEligible && (
                        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 font-bold text-[10px]">
                          <span>🌟</span>
                          <span>Eligible for Kaccha Pakka Cricket League</span>
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <label className="flex items-center space-x-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                    <User className="w-3.5 h-3.5 text-slate-600" />
                    <span>{getFieldLabel('gender', 'Gender')}</span>
                    <span className="text-pink-600">*</span>
                  </label>
                  {(isExistingPlayerRegistration || mumukshuCardInfo) ? (
                    // Lock gender — auto-filled from verified mumukshu/RPL record, not editable
                    <div className="flex items-center space-x-2 px-4 py-3 rounded-2xl bg-slate-100 border border-slate-200 text-slate-700 font-bold text-sm">
                      <User className="w-4 h-4 text-slate-400" />
                      <span>{currentGender ? (currentGender === 'Female' ? 'Female (MeeraBen)' : 'Male (HariBhai)') : 'Not set'}</span>
                      <span className="ml-auto text-[10px] font-semibold text-slate-400 uppercase tracking-wide">Locked</span>
                    </div>
                  ) : (
                    <OptionSelector
                      options={[
                        { value: 'Male', label: 'Male (HariBhai)' },
                        { value: 'Female', label: 'Female (MeeraBen)' },
                      ]}
                      value={currentGender}
                      onChange={(genderOption) => {
                        setValue('gender', genderOption as any, { shouldValidate: true, shouldDirty: true });
                        if (genderOption === 'Male' && selectedSports.includes('womens-sports')) {
                          const remaining = selectedSports.filter((s) => s !== 'womens-sports');
                          const hasPrimary = remaining.some((s) => PRIMARY_SPORTS.includes(s));
                          const nextSports: SportType[] = hasPrimary ? remaining : ['cricket', ...remaining];
                          setSelectedSports(nextSports);
                          setValue('selectedSports', nextSports, { shouldValidate: true });
                        } else if (genderOption === 'Female' && (selectedSports.includes('football') || selectedSports.includes('cricket'))) {
                          const remaining = selectedSports.filter((s) => s !== 'football' && s !== 'cricket');
                          const hasPrimary = remaining.some((s) => PRIMARY_SPORTS.includes(s));
                          const nextSports: SportType[] = hasPrimary ? remaining : ['womens-sports', ...remaining];
                          setSelectedSports(nextSports);
                          setValue('selectedSports', nextSports, { shouldValidate: true });
                        }
                      }}
                      layoutId="gender-indicator"
                      activeColor="bg-gradient-to-r from-amber-500 to-orange-600"
                      activeTextColor="text-white"
                    />
                  )}
                </div>
              </div>

              {/* Sub-section 1.4: Meals & Research Centre Accommodation */}
              <div className="pt-3 border-t border-slate-100">
                <div className="flex items-center space-x-2 text-xs font-black uppercase tracking-wider text-amber-800 mb-3">
                  <Home className="w-4 h-4 text-amber-600" />
                  <span>1.4 {isSpectator ? 'Pass Option & Meals' : 'Meals & Ashram Accommodation'}</span>
                </div>
              </div>

              {/* Food Preference (Spice Level) & Accommodation */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="flex items-center space-x-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                    <Utensils className="w-3.5 h-3.5 text-slate-600" />
                    <span>{getFieldLabel('food_preference', 'Food Preference (Spice Level)')}</span>
                    <span className="text-pink-600">*</span>
                  </label>
                  <OptionSelector
                    options={[
                      { value: 'Regular', label: 'Spicy Meal' },
                      { value: 'Non-Spicy', label: 'Non-Spicy Meal' },
                    ]}
                    value={currentFood || 'Regular'}
                    onChange={(val) => setValue('foodPreference', val as any, { shouldValidate: true })}
                    layoutId="food-indicator"
                    activeColor="bg-slate-900"
                    activeTextColor="text-white"
                  />
                </div>

                <div>
                  <label className="flex items-center space-x-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                    <Home className="w-3.5 h-3.5 text-slate-600" />
                    <span>{isSpectator ? 'Spectator Stay Option' : getFieldLabel('accommodation_required', 'Accommodation Required')}</span>
                    <span className="text-pink-600">*</span>
                  </label>
                  {isSpectator ? (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-950 flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Home className="w-4 h-4 text-amber-700" />
                        <span>Stay Package</span>
                      </span>
                      <span className="font-mono font-black text-amber-900 bg-amber-200/80 px-2.5 py-0.5 rounded text-[11px] border border-amber-300">
                        {currentSpectatorOption === 'single-day' ? 'No Stay (27 Dec Only)' : 'With Stay (₹3,000)'}
                      </span>
                    </div>
                  ) : (
                    <OptionSelector
                      options={[
                        { value: 'No', label: 'No, Self-Arranged' },
                        { value: 'Yes', label: 'Yes, Needed' },
                      ]}
                      value={currentAcc}
                      onChange={(accOption) => {
                        setValue('accommodationRequired', accOption as any, { shouldValidate: true });
                        if (accOption === 'Yes') {
                          clearErrors('stayingRoomNumber');
                        }
                      }}
                      layoutId="accommodation-indicator"
                      activeColor="bg-slate-900"
                      activeTextColor="text-white"
                    />
                  )}
                </div>

                {/* Spectator Stay vs Day Pass Details Banner */}
                {isSpectator ? (
                  <div className="md:col-span-2">
                    {currentAcc === 'Yes' ? (
                      <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-amber-500/15 via-orange-500/10 to-amber-500/15 border-2 border-amber-400 shadow-sm space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black uppercase tracking-wider text-amber-950 flex items-center gap-1.5">
                            <Sparkles className="w-4 h-4 text-amber-600" />
                            Official 90’s Nostalgia Pass • ₹3,000
                          </span>
                          {/* <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-amber-200 text-amber-900 border border-amber-300">
                            2N & 3D INCLUDED
                          </span> */}
                        </div>
                        <div className="text-xs text-slate-700 space-y-1.5 leading-relaxed">
                          <p className="font-semibold text-slate-900">
                            {/* ✓ <strong>Research Centre Accommodation:</strong> Stay arrangements for Dec 25–27, 2026. */}
                          </p>
                          <p className="font-semibold text-slate-900">✓ All Meals and Late night snacks Included</p>
                          <p className="font-semibold text-slate-900">✓ Free participation in 90’s Nostalgia games</p>
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  /* Player Conditional: In which room are you staying? (When accommodation is 'No') */
                  <AnimatePresence>
                    {currentAcc === 'No' && (
                      <motion.div
                        initial={{ opacity: 0, height: 0, y: -8 }}
                        animate={{ opacity: 1, height: 'auto', y: 0 }}
                        exit={{ opacity: 0, height: 0, y: -8 }}
                        transition={{ duration: 0.25 }}
                        className="overflow-hidden md:col-span-2"
                      >
                        <div className="p-4 sm:p-5 rounded-2xl bg-amber-50/80 border-2 border-amber-300 shadow-xs space-y-2">
                          <label className="flex items-center space-x-1.5 text-xs font-bold uppercase tracking-wider text-amber-950">
                            <DoorOpen className="w-4 h-4 text-amber-600" />
                            <span>In Which Room/Flat Are You Staying?</span>
                            <span className="text-pink-600 font-extrabold">*</span>
                          </label>
                          <input
                            type="text"
                            {...register('stayingRoomNumber')}
                            className={`w-full px-4 py-3 bg-white rounded-xl border text-sm font-medium transition-all outline-none ${errors.stayingRoomNumber
                              ? 'border-pink-500 focus:ring-2 focus:ring-pink-200 bg-pink-50/20 text-pink-900'
                              : 'border-amber-200 focus:border-amber-500 focus:ring-2 focus:ring-amber-200/50 text-slate-800'
                              }`}
                          />
                          {errors.stayingRoomNumber && (
                            <p className="mt-1 text-xs text-pink-600 flex items-center space-x-1 font-semibold animate-shake">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>{errors.stayingRoomNumber.message}</span>
                            </p>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                )}
              </div>

              {/* Without stay date selection & spectator date selection hidden */}
              {isSpectator ? null : (
                <>
                  {/* Tournament Stay Dates (Minimal & Modern matching DOB) */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="flex items-center space-x-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                        <Calendar className="w-3.5 h-3.5 text-slate-600" />
                        <span>Check-In Date</span>
                        <span className="text-amber-600 font-medium lowercase text-[11px]">(default: 25 Dec)</span>
                      </label>
                      <ModernDatePicker
                        value={currentCheckInDate}
                        onChange={(val) => {
                          setValue('checkInDate', val, { shouldValidate: true });
                        }}
                        placeholder="Select Check-In Date"
                        minYear={2026}
                        maxYear={2028}
                        defaultYear={2026}
                        error={errors.checkInDate?.message}
                      />
                      {errors.checkInDate && (
                        <p className="mt-1.5 text-xs text-pink-600 flex items-center space-x-1 font-semibold animate-shake">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{errors.checkInDate.message}</span>
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="flex items-center space-x-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                        <Calendar className="w-3.5 h-3.5 text-slate-600" />
                        <span>Check-Out Date</span>
                        <span className="text-amber-600 font-medium lowercase text-[11px]">(default: 27 Dec)</span>
                      </label>
                      <ModernDatePicker
                        value={currentCheckOutDate}
                        onChange={(val) => {
                          setValue('checkOutDate', val, { shouldValidate: true });
                        }}
                        placeholder="Select Check-Out Date"
                        minYear={2026}
                        maxYear={2028}
                        defaultYear={2026}
                        error={errors.checkOutDate?.message}
                      />
                      {errors.checkOutDate && (
                        <p className="mt-1.5 text-xs text-pink-600 flex items-center space-x-1 font-semibold animate-shake">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{errors.checkOutDate.message}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Stay Billing / Policy Clarification */}
                  <div className={`w-full max-w-full overflow-hidden p-3.5 sm:p-4 rounded-2xl space-y-2.5 text-xs transition-all duration-300 ${currentAcc === 'Yes'
                    ? 'bg-amber-50/95 border-2 border-amber-300 shadow-sm text-amber-950 ring-2 ring-amber-400/20'
                    : 'bg-slate-50 border border-slate-200 text-slate-700'
                    }`}>
                    <div className="flex items-start gap-2.5 sm:gap-3">
                      <Sparkles className={`w-4 h-4 shrink-0 mt-0.5 ${currentAcc === 'Yes' ? 'text-amber-600' : 'text-slate-400'}`} />
                      <div className="leading-relaxed flex-1 min-w-0">
                        <span className="font-bold text-slate-900">Tournament Stay (25–27 Dec):</span> Room allocation for official RPL tournament dates will be handled by the RPL team.
                      </div>
                    </div>

                    {/* Brown Pre / Post Stay Callout (Full-Width & Centered in Announcement) */}
                    <div className="w-full p-2.5 sm:p-3 rounded-xl bg-amber-500/10 border border-amber-300/80 text-amber-950 font-medium flex items-start gap-2 sm:gap-2.5">
                      <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                      <div className="text-xs leading-relaxed flex-1 min-w-0 break-words">
                        <strong className="font-extrabold text-amber-900">Pre / Post Stay (before 25 Dec or 27th night):</strong> Booking will be created on a <strong>waitlist</strong> reviewed by <strong>The Research Centre office</strong>. Confirmation and payment details will be sent via <strong>WhatsApp</strong>.
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* Sub-section 1.5: Season Enrollment & ID Photo (Players Only) */}
              {!isSpectator && (
                <>
                  <div className="pt-3 border-t border-slate-100">
                    <div className="flex items-center space-x-2 text-xs font-black uppercase tracking-wider text-amber-800 mb-3">
                      <Camera className="w-4 h-4 text-amber-600" />
                      <span>1.5 Season Enrollment &amp; ID Photo</span>
                    </div>
                  </div>

                  {/* RPL Family & Photo Upload */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                    <div>
                      <label className="flex items-center space-x-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                        <ShieldCheck className="w-3.5 h-3.5 text-slate-600" />
                        <span>{getFieldLabel('existing_rpl_family', 'Existing RPL Family')}</span>
                        <span className="text-pink-600">*</span>
                      </label>
                      <OptionSelector
                        options={[
                          { value: 'No', label: 'No, New Player' },
                          { value: 'Yes', label: 'Yes, Previous Season' },
                        ]}
                        value={currentExistingFamily}
                        onChange={(opt) => setValue('existingRplFamily', opt as any, { shouldValidate: true })}
                        layoutId="rpl-family-indicator"
                        activeColor="bg-slate-900"
                        activeTextColor="text-white"
                      />
                      <div className="mt-3 p-3 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs text-slate-600 flex items-start space-x-2.5">
                        <Sparkles className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                        <p className="leading-relaxed">
                          {currentExistingFamily === 'Yes' ? (
                            <span><strong>Returning RPL Family (₹3,600):</strong> Welcome back! ₹3,600 (All-Games Tournament Pass) • One-Time ₹300 New Player Registration Fee is Waived.</span>
                          ) : (
                            <span><strong>New Player Draft (₹3,900):</strong> Welcome! ₹3,600 (All-Games Tournament Pass) + ₹300 (One-Time New Player Registration).</span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div id="player-photo-section">
                      <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2">
                        <label className="flex items-center space-x-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
                          <Camera className="w-3.5 h-3.5 text-amber-600" />
                          <span>{getFieldLabel('photo', 'Profile Photo (Passport / ID)')}</span>
                          <span className="text-pink-600 font-bold">*</span>
                        </label>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setShowSamplePhotoModal(true)}
                            className="inline-flex items-center space-x-1 text-[10.5px] font-bold text-amber-800 hover:text-amber-950 bg-amber-50 hover:bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-full transition-colors cursor-pointer shadow-2xs"
                          >
                            <ZoomIn className="w-3 h-3 text-amber-600" />
                            <span>View Sample</span>
                          </button>
                          <span className="text-[10px] font-bold text-slate-700 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full">
                            Square • 600×600 to 1200×1200 px
                          </span>
                        </div>
                      </div>

                      <div className={`rounded-2xl border ${photoError ? 'border-pink-400 bg-pink-50/40 ring-1 ring-pink-400/30' : 'border-slate-200 bg-slate-50/70'} p-3 sm:p-3.5 space-y-3 w-full max-w-full overflow-hidden transition-all`}>
                        {/* Compact Micro Guidelines */}
                        <div className="grid grid-cols-2 gap-1.5 text-[10.5px] font-medium text-slate-600">
                          <span className="flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span>Color &amp; square photo</span>
                          </span>
                          <span className="flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span>Plain light background</span>
                          </span>
                          <span className="flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span>Within last 6 months</span>
                          </span>
                          <span className="flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span>Neutral expression</span>
                          </span>
                        </div>

                        {/* Modern Dropzone & Avatar Preview */}
                        <div className={`relative border-2 border-dashed ${photoError ? 'border-pink-400 bg-pink-50/20' : 'border-slate-300 hover:border-amber-500 bg-white hover:bg-amber-50/20'} rounded-xl p-2.5 sm:p-3 text-center transition-all flex items-center justify-center min-h-[85px] w-full max-w-full overflow-hidden`}>
                          <input
                            type="file"
                            accept="image/jpeg,image/png"
                            onChange={handlePhotoChange}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                          />
                          {photoPreview || photoDriveUrl ? (
                            <div className="flex flex-col sm:flex-row items-center sm:justify-between gap-2.5 sm:gap-3 w-full min-w-0 z-20">
                              <div className="flex items-center gap-2.5 min-w-0 w-full sm:w-auto flex-1">
                                <img
                                  src={getDriveDirectImageUrl(photoPreview || photoDriveUrl || '')}
                                  alt="Preview"
                                  onError={(e) => {
                                    const target = e.currentTarget;
                                    const raw = photoDriveUrl || photoPreview || '';
                                    if (!target.dataset.triedFallback && raw) {
                                      target.dataset.triedFallback = 'true';
                                      const match =
                                        raw.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
                                        raw.match(/[?&]id=([a-zA-Z0-9_-]+)/) ||
                                        raw.match(/\/d\/([a-zA-Z0-9_-]+)/);
                                      if (match && match[1]) {
                                        target.src = `https://drive.google.com/thumbnail?id=${match[1]}&sz=w800`;
                                      }
                                    }
                                  }}
                                  className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl object-cover border-2 border-slate-800 shadow-sm aspect-square shrink-0 bg-slate-100"
                                />
                                <div className="text-left min-w-0 flex-1 overflow-hidden">
                                  <span className="text-xs font-bold text-slate-900 block truncate">
                                    {photoName || 'Player Photo'}
                                  </span>
                                  <span className="text-[10px] text-emerald-600 font-bold flex items-center space-x-1">
                                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                                    <span className="truncate">{isUploadingPhoto ? 'Uploading to Drive...' : 'Photo Ready'}</span>
                                  </span>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
                                <label className="flex-1 sm:flex-initial text-center text-xs font-bold text-amber-700 hover:text-amber-800 px-3 py-1.5 bg-amber-50 hover:bg-amber-100 rounded-lg border border-amber-200 cursor-pointer shadow-2xs transition-colors">
                                  Change
                                  <input
                                    type="file"
                                    accept="image/jpeg,image/png"
                                    onChange={handlePhotoChange}
                                    className="hidden"
                                  />
                                </label>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleRemovePhoto();
                                  }}
                                  className="flex-1 sm:flex-initial text-center text-xs font-bold text-pink-600 hover:text-pink-700 px-3 py-1.5 bg-pink-50 hover:bg-pink-100 rounded-lg border border-pink-200 cursor-pointer shadow-2xs transition-colors"
                                >
                                  Remove
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center justify-center space-x-3 py-1">
                              <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-300 text-amber-700 flex items-center justify-center shrink-0">
                                <Camera className="w-5 h-5" />
                              </div>
                              <div className="text-left">
                                <p className="text-xs text-slate-900 font-bold">Click to upload photo</p>
                                <span className="text-[10px] text-slate-500 block">
                                  JPG, PNG up to 15MB (Auto-compressed)
                                </span>
                              </div>
                            </div>
                          )}
                        </div>

                        {photoError && (
                          <p className="text-xs text-pink-600 font-bold flex items-center gap-1.5 mt-1">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>{photoError}</span>
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </InView>

            {/* ========================================================================= */}
            {/* SECTION 2: MULTI-CHOICE SPORT DROPDOWN (7 OPTIONS) - PLAYERS ONLY */}
            {/* ========================================================================= */}
            {!isSpectator && (
              <>
                <InView
                  viewOptions={{ once: true, amount: 0.05 }}
                  transition={{ duration: 0.45, delay: 0.15, ease: 'easeOut' }}
                  className="bg-white rounded-3xl p-5 sm:p-8 md:p-10 border border-slate-200 shadow-md space-y-6"
                >
                  <div className="flex items-start space-x-3 border-b border-slate-100 pb-4 sm:pb-5">
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 border border-amber-400 text-white flex items-center justify-center font-extrabold text-sm sm:text-base shadow-md shadow-amber-500/20 shrink-0 aspect-square mt-0.5">
                      2
                    </div>
                    <div className="min-w-0 flex-1">
                      <h2 className="font-display text-lg sm:text-2xl font-extrabold text-slate-900">
                        Select Sports (Multi-Choice Dropdown)
                      </h2>
                      <p className="text-slate-600 text-xs sm:text-sm font-medium">
                        Choose one or more sports you want to participate in. Questions for each chosen sport will appear below.
                      </p>
                    </div>
                  </div>

                  {/* Women's Registration Selection Note */}
                  {currentGender === 'Female' && (
                    <div className="p-4 rounded-2xl bg-gradient-to-r from-pink-500/10 via-rose-500/10 to-amber-500/10 border-2 border-pink-400/80 shadow-xs flex items-start space-x-3 text-xs leading-relaxed animate-in fade-in slide-in-from-top-2">
                      <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-pink-500 to-rose-600 text-white flex items-center justify-center font-black text-sm shrink-0 mt-0.5 shadow-xs">
                        🏏
                      </div>
                      <div>
                        <span className="font-extrabold uppercase tracking-wider text-pink-950 block text-[11px] mb-0.5">
                          Note for Women's Registration:
                        </span>
                        <p className="font-semibold text-pink-900 leading-snug">
                          18 women will be selected in main league based on last few year's performance by RPL core team. ₹500 extra will be charged for jersey if selected.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Football Multi-Sport Dedicated Jersey Callout */}
                  {isFootballMultiSport && (
                    <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-emerald-500/10 border-2 border-emerald-400/80 shadow-xs flex items-start space-x-3 text-xs leading-relaxed animate-in fade-in slide-in-from-top-2">
                      <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center font-black text-sm shrink-0 mt-0.5 shadow-xs">
                        ⚽
                      </div>
                      <div>
                        <span className="font-extrabold uppercase tracking-wider text-emerald-950 block text-[11px] mb-0.5">
                          Multi-Sport Football Jersey (+₹500):
                        </span>
                        <p className="font-semibold text-emerald-900 leading-snug">
                          Because Football teams wear a distinct specialized jersey separate from your Cricket tournament jersey, a ₹500 charge is added for your official Football jersey kit.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Kaccha Pakka Cricket League Special Division Callout */}
                  {isKacchaPakkaEligible && (
                    <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-amber-500/10 border-2 border-amber-400/80 shadow-xs flex items-start space-x-3 text-xs leading-relaxed animate-in fade-in slide-in-from-top-2">
                      <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center font-black text-sm shrink-0 mt-0.5 shadow-xs">
                        🌟
                      </div>
                      <div>
                        <span className="font-extrabold uppercase tracking-wider text-amber-950 block text-[11px] mb-0.5">
                          Kaccha Pakka Cricket League Available (Age: {playerAge} years):
                        </span>
                      </div>
                    </div>
                  )}


                  {/* Dynamic Rule Alert Notice */}
                  {sportRuleNotice && (
                    <div className="p-3 rounded-2xl bg-amber-50 border-2 border-amber-300 text-xs text-amber-950 font-semibold flex items-center justify-between gap-2 shadow-2xs animate-in fade-in">
                      <div className="flex items-center space-x-2">
                        <span className="text-base shrink-0">⚠️</span>
                        <span>{sportRuleNotice}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSportRuleNotice(null)}
                        className="text-amber-800 hover:text-amber-950 text-xs font-bold px-2 py-0.5 rounded-lg hover:bg-amber-200/60 transition-colors"
                      >
                        ✕
                      </button>
                    </div>
                  )}

                  {/* Multi-Select Dropdown Container */}
                  <div ref={dropdownRef} className="relative">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                      Championship Sports ({selectedSports.length} of {allowedSports.length} selected) <span className="text-pink-600">*</span>
                    </label>

                    {/* Dropdown Trigger Box */}
                    <div
                      onClick={() => setDropdownOpen(!dropdownOpen)}
                      className={`w-full min-h-[56px] p-3 rounded-2xl bg-slate-50 border cursor-pointer transition-all flex items-center justify-between gap-3 ${dropdownOpen
                        ? 'border-amber-600 ring-2 ring-amber-200 bg-white'
                        : 'border-slate-300 hover:border-slate-400'
                        }`}
                    >
                      <div className="flex flex-wrap items-center gap-1.5 flex-1">
                        {selectedSports.map((sportId) => {
                          const sport = AVAILABLE_SPORTS.find((s) => s.id === sportId);
                          if (!sport) return null;
                          return (
                            <span
                              key={sport.id}
                              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-white text-xs font-extrabold shadow-xs bg-gradient-to-r from-amber-500 to-orange-600 border border-amber-400/40"
                            >
                              <span>{sport.emoji}</span>
                              <span>{sport.name}</span>
                              {selectedSports.length > 1 && (
                                <button
                                  type="button"
                                  onClick={(e) => handleRemoveSport(sport.id, e)}
                                  className="ml-1 hover:text-white/80 p-0.5 cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </span>
                          );
                        })}
                      </div>


                      <div className="flex items-center space-x-2 text-slate-500 shrink-0">
                        <span className="text-xs font-bold bg-slate-200 text-slate-800 px-2 py-1 rounded-lg">
                          {selectedSports.length} selected
                        </span>
                        <ChevronDown
                          className={`w-5 h-5 text-slate-600 transition-transform ${dropdownOpen ? 'rotate-180 text-amber-600' : ''
                            }`}
                        />
                      </div>
                    </div>

                    {/* Dropdown Popover Menu with AnimatePresence */}
                    <AnimatePresence>
                      {dropdownOpen && (
                        <motion.div
                          initial={{ opacity: 0, y: -8, scaleY: 0.95 }}
                          animate={{ opacity: 1, y: 0, scaleY: 1 }}
                          exit={{ opacity: 0, y: -8, scaleY: 0.95 }}
                          transition={{ duration: 0.2 }}
                          className="absolute top-full left-0 right-0 mt-2 z-50 bg-white rounded-2xl border border-slate-200 shadow-2xl p-4 space-y-3"
                        >
                          {/* Search & Actions Bar */}
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-slate-100 pb-3">
                            <div className="relative flex-1 min-w-0">
                              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                              <input
                                type="text"
                                placeholder="Search sports..."
                                value={sportSearch}
                                onChange={(e) => setSportSearch(e.target.value)}
                                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:border-amber-600 font-medium"
                              />
                            </div>
                            <div className="flex items-center justify-end space-x-2 shrink-0">
                              <button
                                type="button"
                                onClick={handleSelectAllSports}
                                className="px-2.5 py-1 text-xs font-bold text-amber-800 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                              >
                                Select All
                              </button>
                              <button
                                type="button"
                                onClick={handleClearSports}
                                className="px-2.5 py-1 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                              >
                                Reset
                              </button>
                            </div>
                          </div>


                          {/* Sports Checkbox List */}
                          <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
                            {filteredSports.map((sport) => {
                              const isChecked = selectedSports.includes(sport.id);
                              return (
                                <div
                                  key={sport.id}
                                  onClick={() => toggleSportSelection(sport.id)}
                                  className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${isChecked
                                    ? `${sport.colorBg} ${sport.colorBorder} shadow-xs`
                                    : 'bg-slate-50/70 border-slate-200 hover:bg-slate-50'
                                    }`}
                                >
                                  <div className="flex items-center space-x-3">
                                    <span className="text-2xl">{sport.emoji}</span>
                                    <div className="flex items-center gap-2">
                                      <span className="font-extrabold text-sm text-slate-900 block">
                                        {sport.name}
                                      </span>
                                    </div>
                                  </div>

                                  <div
                                    className={`w-6 h-6 rounded-lg flex items-center justify-center border transition-all ${isChecked
                                      ? 'bg-slate-900 border-slate-900 text-amber-300'
                                      : 'border-slate-300 bg-white'
                                      }`}
                                  >
                                    {isChecked && <Check className="w-4 h-4" />}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>


                    {errors.selectedSports && (
                      <p className="mt-2 text-xs text-pink-600 flex items-center space-x-1 font-semibold animate-shake">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{errors.selectedSports.message}</span>
                      </p>
                    )}
                  </div>
                </InView>

                {/* ========================================================================= */}
                {/* SECTION 3: DYNAMIC SPORT-SPECIFIC QUESTIONS (FOR EACH SELECTED SPORT) */}
                {/* ========================================================================= */}
                {selectedSports.length > 0 && (
                  <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm flex items-start space-x-3">
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 border border-amber-400 text-white flex items-center justify-center font-extrabold text-sm sm:text-base shadow-md shadow-amber-500/20 shrink-0 aspect-square mt-0.5">
                      3
                    </div>
                    <div className="min-w-0 flex-1">
                      <h2 className="font-display text-lg sm:text-2xl font-extrabold text-slate-900">
                        Sport-Specific Questions
                      </h2>
                      <p className="text-slate-600 text-xs sm:text-sm font-medium">
                        Experience levels, playing roles, and preferences for your chosen championships
                      </p>
                    </div>
                  </div>
                )}

                <div className="space-y-6">
                  {/* Cricket Questions with BasicDropdown */}
                  <AnimatePresence>
                    {selectedSports.includes('cricket') && (
                      <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        transition={{ duration: 0.3 }}
                        className="bg-amber-50/90 rounded-3xl p-4 sm:p-6 md:p-8 border-2 border-amber-300 shadow-md space-y-6"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 border-b border-amber-200 pb-4">
                          <div className="flex items-start space-x-2.5 sm:space-x-3 min-w-0 w-full sm:w-auto flex-1">
                            <span className="text-2xl sm:text-3xl shrink-0 mt-0.5">🏏</span>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2 mb-1">
                                <h3 className="font-display text-base sm:text-xl font-extrabold text-slate-900 leading-snug">
                                  RPL Cricket League Questions
                                </h3>
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-amber-200 text-amber-900 font-bold text-[10px] sm:text-xs shrink-0">
                                  Active Sport
                                </span>
                              </div>
                              <p className="text-amber-800 text-xs font-semibold leading-relaxed">
                                Custom role, batting style, bowling variation & experience
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
                              Primary Playing Role <span className="text-pink-600">*</span>
                            </label>
                            <BasicDropdown
                              label="Select Role"
                              items={[
                                { id: 'All-Rounder', label: 'All-Rounder' },
                                { id: 'Batter', label: 'Batter' },
                                { id: 'Bowler', label: 'Bowler' },
                                { id: 'Wicketkeeper', label: 'Wicketkeeper' },
                              ]}
                              value={
                                currentCricketRole
                                  ? {
                                    id: currentCricketRole === 'Batsman' ? 'Batter' : (currentCricketRole.toLowerCase().includes('all') ? 'All-Rounder' : currentCricketRole),
                                    label: currentCricketRole === 'Batsman' ? 'Batter' : (currentCricketRole.toLowerCase().includes('all') ? 'All-Rounder' : currentCricketRole),
                                  }
                                  : null
                              }
                              onChange={(item) => setValue('cricketRole', String(item.id), { shouldValidate: true })}
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
                              Batting Hand / Style <span className="text-pink-600">*</span>
                            </label>
                            <BasicDropdown
                              label="Select Batting Style"
                              items={[
                                { id: 'Right-hand bat', label: 'Right-Handed Batter (RHB)' },
                                { id: 'Left-hand bat', label: 'Left-Handed Batter (LHB)' },
                              ]}
                              value={currentBattingStyle ? { id: currentBattingStyle, label: currentBattingStyle } : null}
                              onChange={(item) => setValue('battingStyle', String(item.id), { shouldValidate: true })}
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
                              Bowling Variation / Style <span className="text-pink-600">*</span>
                            </label>
                            <BasicDropdown
                              label="Select Bowling Style"
                              items={[
                                { id: 'Off Spin (Off break)', label: 'Off Spin (Right-Arm Off break)' },
                                { id: 'Leg Spin (Leg break)', label: 'Leg Spin (Right-Arm Leg break)' },
                                { id: 'Left-Arm Orthodox Spin', label: 'Left-Arm Orthodox Spin (Slow left-arm)' },
                                { id: 'Left-Arm Unorthodox Spin', label: 'Left-Arm Unorthodox Spin (Chinaman)' },
                              ]}
                              value={
                                currentBowlingStyle
                                  ? [
                                    { id: 'Off Spin (Off break)', label: 'Off Spin (Right-Arm Off break)' },
                                    { id: 'Leg Spin (Leg break)', label: 'Leg Spin (Right-Arm Leg break)' },
                                    { id: 'Left-Arm Orthodox Spin', label: 'Left-Arm Orthodox Spin (Slow left-arm)' },
                                    { id: 'Left-Arm Unorthodox Spin', label: 'Left-Arm Unorthodox Spin (Chinaman)' },
                                  ].find(
                                    (opt) =>
                                      opt.id.toLowerCase() === currentBowlingStyle.toLowerCase() ||
                                      (currentBowlingStyle.toLowerCase().includes('off') && opt.id.includes('Off')) ||
                                      (currentBowlingStyle.toLowerCase().includes('leg') && opt.id.includes('Leg')) ||
                                      (currentBowlingStyle.toLowerCase().includes('orthodox') && opt.id.includes('Orthodox')) ||
                                      (currentBowlingStyle.toLowerCase().includes('chinaman') && opt.id.includes('Unorthodox'))
                                  ) || { id: currentBowlingStyle, label: currentBowlingStyle }
                                  : null
                              }
                              onChange={(item) => setValue('bowlingStyle', String(item.id), { shouldValidate: true })}
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
                              Cricket Experience Level <span className="text-pink-600">*</span>
                            </label>
                            <BasicDropdown
                              label="Select Experience Level"
                              items={[
                                { id: 'Beginner / Casual', label: 'Beginner / Box Cricket / Weekend Friendly' },
                                { id: 'Intermediate (Club / College)', label: 'Intermediate (Club, College, Turf League)' },
                                { id: 'Advanced / RPL Veteran', label: 'Advanced / Seasoned RPL Veteran / Division Player' },
                              ]}
                              value={currentCricketExp ? { id: currentCricketExp, label: currentCricketExp } : null}
                              onChange={(item) => setValue('cricketExperience', String(item.id), { shouldValidate: true })}
                            />
                          </div>

                          {/* Dynamic Custom Questions for Cricket from Database */}
                          {dbFields
                            .filter((f) => f.sport_id === 'cricket' && !['cricket_role', 'batting_style', 'bowling_style', 'cricket_experience'].includes(f.field_key))
                            .map((field) => (
                              <div key={field.id} className="md:col-span-2">
                                <DynamicFieldRenderer
                                  field={field}
                                  value={dynamicAnswers[field.field_key]}
                                  onChange={(val) => setDynamicAnswers((prev) => ({ ...prev, [field.field_key]: val }))}
                                />
                              </div>
                            ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Football Questions with BasicDropdown */}
                  <AnimatePresence>
                    {selectedSports.includes('football') && (
                      <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        transition={{ duration: 0.3 }}
                        className="bg-emerald-50/90 rounded-3xl p-4 sm:p-6 md:p-8 border-2 border-emerald-300 shadow-md space-y-6"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 border-b border-emerald-200 pb-4">
                          <div className="flex items-start space-x-2.5 sm:space-x-3 min-w-0 w-full sm:w-auto flex-1">
                            <span className="text-2xl sm:text-3xl shrink-0 mt-0.5">⚽</span>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2 mb-1">
                                <h3 className="font-display text-base sm:text-xl font-extrabold text-slate-900 leading-snug">
                                  Turf Football Questions
                                </h3>
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-200 text-emerald-900 font-bold text-[10px] sm:text-xs shrink-0">
                                  Active Sport
                                </span>
                              </div>
                              <p className="text-emerald-800 text-xs font-semibold leading-relaxed">
                                Tactical pitch position, preferred shooting foot & turf experience
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Football Matches Schedule Note */}
                        <div className="p-3.5 sm:p-4 rounded-2xl bg-white/90 border border-emerald-300 shadow-xs flex items-start space-x-3 text-xs leading-relaxed">
                          <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5 font-bold">
                            📅
                          </div>
                          <div>
                            <strong className="text-emerald-950 block text-[11px] uppercase tracking-wider mb-0.5 font-extrabold">
                              Tournament Schedule Notice:
                            </strong>
                            <p className="text-emerald-900 font-semibold">
                              Football matches will be played on 27th December (Sunday) only, so you can come on Sunday itself or on all days also.
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
                              Preferred Field Position <span className="text-pink-600">*</span>
                            </label>
                            <BasicDropdown
                              label="Select Position"
                              items={[
                                { id: 'Forward / Striker', label: 'Forward / Striker (ST / CF)' },
                                { id: 'Winger (LW / RW)', label: 'Winger (LW / RW)' },
                                { id: 'Attacking Midfielder (CAM)', label: 'Attacking Midfielder (CAM / Playmaker)' },
                                { id: 'Central / Defensive Midfielder (CM / CDM)', label: 'Central / Defensive Midfielder (CM / CDM)' },
                                { id: 'Fullback (LB / RB)', label: 'Fullback / Wing Back (LB / RB)' },
                                { id: 'Centre Back (CB)', label: 'Centre Back (CB / Defender)' },
                                { id: 'Goalkeeper (GK)', label: 'Goalkeeper (GK)' },
                              ]}
                              value={currentFootballPos ? { id: currentFootballPos, label: currentFootballPos } : null}
                              onChange={(item) => setValue('footballPosition', String(item.id), { shouldValidate: true })}
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
                              Dominant / Preferred Foot <span className="text-pink-600">*</span>
                            </label>
                            <BasicDropdown
                              label="Select Preferred Foot"
                              items={[
                                { id: 'Right foot', label: 'Right Footed' },
                                { id: 'Left foot', label: 'Left Footed' },
                                { id: 'Both / Ambidextrous', label: 'Both / Ambidextrous (Two-Footed)' },
                              ]}
                              value={currentFootballFoot ? { id: currentFootballFoot, label: currentFootballFoot } : null}
                              onChange={(item) => setValue('preferredFoot', String(item.id), { shouldValidate: true })}
                            />
                          </div>

                          <div className="md:col-span-2">
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
                              Football / Turf Experience Level <span className="text-pink-600">*</span>
                            </label>
                            <BasicDropdown
                              label="Select Experience Level"
                              items={[
                                { id: 'Beginner / Casual', label: 'Beginner / Recreational Turf Player' },
                                { id: 'Intermediate (Club / College)', label: 'Intermediate (Inter-College / Turf League Regular)' },
                                { id: 'Advanced / RPL Veteran', label: 'Advanced / Semi-Pro / Past RPL Champion' },
                              ]}
                              value={currentFootballExp ? { id: currentFootballExp, label: currentFootballExp } : null}
                              onChange={(item) => setValue('footballExperience', String(item.id), { shouldValidate: true })}
                            />
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Badminton Questions with BasicDropdown */}
                  <AnimatePresence>
                    {selectedSports.includes('badminton') && (
                      <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        transition={{ duration: 0.3 }}
                        className="bg-cyan-50/90 rounded-3xl p-4 sm:p-6 md:p-8 border-2 border-cyan-300 shadow-md space-y-6"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 border-b border-cyan-200 pb-4">
                          <div className="flex items-start space-x-2.5 sm:space-x-3 min-w-0 w-full sm:w-auto flex-1">
                            <span className="text-2xl sm:text-3xl shrink-0 mt-0.5">🏸</span>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2 mb-1">
                                <h3 className="font-display text-base sm:text-xl font-extrabold text-slate-900 leading-snug">
                                  Badminton Questions
                                </h3>
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-cyan-200 text-cyan-900 font-bold text-[10px] sm:text-xs shrink-0">
                                  Active Sport
                                </span>
                              </div>
                              <p className="text-cyan-800 text-xs font-semibold leading-relaxed">
                                Singles / doubles category, playing hand & match experience
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                          <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
                              Preferred Event <span className="text-pink-600">*</span>
                            </label>
                            <BasicDropdown
                              label="Select Event"
                              items={[
                                { id: 'Singles', label: "Men's / Women's Singles" },
                                { id: 'Doubles', label: "Men's / Women's Doubles" },
                                { id: 'Mixed Doubles', label: 'Mixed Doubles' },
                              ]}
                              value={currentBadmintonCat ? { id: currentBadmintonCat, label: currentBadmintonCat } : null}
                              onChange={(item) => setValue('badmintonCategory', String(item.id), { shouldValidate: true })}
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
                              Dominant Hand <span className="text-pink-600">*</span>
                            </label>
                            <BasicDropdown
                              label="Select Dominant Hand"
                              items={[
                                { id: 'Right-handed', label: 'Right-Handed' },
                                { id: 'Left-handed', label: 'Left-Handed' },
                              ]}
                              value={currentBadmintonHand ? { id: currentBadmintonHand, label: currentBadmintonHand } : null}
                              onChange={(item) => setValue('badmintonHand', String(item.id), { shouldValidate: true })}
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
                              Experience Level <span className="text-pink-600">*</span>
                            </label>
                            <BasicDropdown
                              label="Select Experience"
                              items={[
                                { id: 'Beginner / Casual', label: 'Beginner / Recreational' },
                                { id: 'Intermediate (Club / College)', label: 'Intermediate (Club / Tournament)' },
                                { id: 'Advanced / RPL Veteran', label: 'Advanced / Competitive' },
                              ]}
                              value={currentBadmintonExp ? { id: currentBadmintonExp, label: currentBadmintonExp } : null}
                              onChange={(item) => setValue('badmintonExperience', String(item.id), { shouldValidate: true })}
                            />
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Table Tennis Questions with BasicDropdown */}
                  <AnimatePresence>
                    {selectedSports.includes('table-tennis') && (
                      <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        transition={{ duration: 0.3 }}
                        className="bg-indigo-50/90 rounded-3xl p-4 sm:p-6 md:p-8 border-2 border-indigo-300 shadow-md space-y-6"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 border-b border-indigo-200 pb-4">
                          <div className="flex items-start space-x-2.5 sm:space-x-3 min-w-0 w-full sm:w-auto flex-1">
                            <span className="text-2xl sm:text-3xl shrink-0 mt-0.5">🏓</span>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2 mb-1">
                                <h3 className="font-display text-base sm:text-xl font-extrabold text-slate-900 leading-snug">
                                  Table Tennis Questions
                                </h3>
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-indigo-200 text-indigo-900 font-bold text-[10px] sm:text-xs shrink-0">
                                  Active Sport
                                </span>
                              </div>
                              <p className="text-indigo-800 text-xs font-semibold leading-relaxed">
                                Singles / doubles format, paddle grip & tournament level
                              </p>
                            </div>
                          </div>
                        </div>


                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                          <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
                              Format <span className="text-pink-600">*</span>
                            </label>
                            <BasicDropdown
                              label="Select Format"
                              items={[
                                { id: 'Singles', label: 'Singles Championship' },
                                { id: 'Doubles', label: 'Doubles Championship' },
                              ]}
                              value={currentTtCat ? { id: currentTtCat, label: currentTtCat } : null}
                              onChange={(item) => setValue('ttCategory', String(item.id), { shouldValidate: true })}
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
                              Paddle Grip Style <span className="text-pink-600">*</span>
                            </label>
                            <BasicDropdown
                              label="Select Grip Style"
                              items={[
                                { id: 'Shakehand Grip', label: 'Shakehand Grip' },
                                { id: 'Penhold Grip', label: 'Penhold Grip' },
                              ]}
                              value={currentTtGrip ? { id: currentTtGrip, label: currentTtGrip } : null}
                              onChange={(item) => setValue('ttGrip', String(item.id), { shouldValidate: true })}
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
                              Experience Level <span className="text-pink-600">*</span>
                            </label>
                            <BasicDropdown
                              label="Select Experience"
                              items={[
                                { id: 'Beginner / Casual', label: 'Beginner / Casual' },
                                { id: 'Intermediate (Club / College)', label: 'Intermediate (Club Player)' },
                                { id: 'Advanced / RPL Veteran', label: 'Advanced / Tournament Pro' },
                              ]}
                              value={currentTtExp ? { id: currentTtExp, label: currentTtExp } : null}
                              onChange={(item) => setValue('ttExperience', String(item.id), { shouldValidate: true })}
                            />
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Carrom Questions with BasicDropdown */}
                  <AnimatePresence>
                    {selectedSports.includes('carrom') && (
                      <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        transition={{ duration: 0.3 }}
                        className="bg-purple-50/90 rounded-3xl p-4 sm:p-6 md:p-8 border-2 border-purple-300 shadow-md space-y-6"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 border-b border-purple-200 pb-4">
                          <div className="flex items-start space-x-2.5 sm:space-x-3 min-w-0 w-full sm:w-auto flex-1">
                            <span className="text-2xl sm:text-3xl shrink-0 mt-0.5">🎯</span>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2 mb-1">
                                <h3 className="font-display text-base sm:text-xl font-extrabold text-slate-900 leading-snug">
                                  Carrom League Questions
                                </h3>
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-purple-200 text-purple-900 font-bold text-[10px] sm:text-xs shrink-0">
                                  Active Sport
                                </span>
                              </div>
                              <p className="text-purple-800 text-xs font-semibold leading-relaxed">
                                Singles / doubles format, striking hand & tournament experience
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                          <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
                              Format <span className="text-pink-600">*</span>
                            </label>
                            <BasicDropdown
                              label="Select Format"
                              items={[
                                { id: 'Singles', label: 'Singles Championship' },
                                { id: 'Doubles', label: 'Doubles Championship' },
                              ]}
                              value={currentCarromCat ? { id: currentCarromCat, label: currentCarromCat } : null}
                              onChange={(item) => setValue('carromCategory', String(item.id), { shouldValidate: true })}
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
                              Striking Hand <span className="text-pink-600">*</span>
                            </label>
                            <BasicDropdown
                              label="Select Hand"
                              items={[
                                { id: 'Right Hand', label: 'Right Hand' },
                                { id: 'Left Hand', label: 'Left Hand' },
                                { id: 'Both / Ambidextrous', label: 'Both / Ambidextrous' },
                              ]}
                              value={currentCarromGrip ? { id: currentCarromGrip, label: currentCarromGrip } : null}
                              onChange={(item) => setValue('carromGrip', String(item.id), { shouldValidate: true })}
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
                              Experience Level <span className="text-pink-600">*</span>
                            </label>
                            <BasicDropdown
                              label="Select Experience"
                              items={[
                                { id: 'Beginner / Casual', label: 'Beginner / Casual' },
                                { id: 'Intermediate (Club / College)', label: 'Intermediate (Club Player)' },
                                { id: 'Advanced / RPL Veteran', label: 'Advanced / Tournament Pro' },
                              ]}
                              value={currentCarromExp ? { id: currentCarromExp, label: currentCarromExp } : null}
                              onChange={(item) => setValue('carromExperience', String(item.id), { shouldValidate: true })}
                            />
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Pickleball Questions with BasicDropdown */}
                  <AnimatePresence>
                    {selectedSports.includes('pickleball') && (
                      <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        transition={{ duration: 0.3 }}
                        className="bg-orange-50/90 rounded-3xl p-4 sm:p-6 md:p-8 border-2 border-orange-300 shadow-md space-y-6"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 border-b border-orange-200 pb-4">
                          <div className="flex items-start space-x-2.5 sm:space-x-3 min-w-0 w-full sm:w-auto flex-1">
                            <span className="text-2xl sm:text-3xl shrink-0 mt-0.5">🎾</span>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2 mb-1">
                                <h3 className="font-display text-base sm:text-xl font-extrabold text-slate-900 leading-snug">
                                  Pickleball Questions
                                </h3>
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-orange-200 text-orange-900 font-bold text-[10px] sm:text-xs shrink-0">
                                  Active Sport
                                </span>
                              </div>
                              <p className="text-orange-800 text-xs font-semibold leading-relaxed">
                                Skill rating, doubles division & partner details
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                          <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
                              Division / Category <span className="text-pink-600">*</span>
                            </label>
                            <BasicDropdown
                              label="Select Division"
                              items={[
                                { id: 'Men Doubles', label: "Men's Doubles" },
                                { id: 'Women Doubles', label: "Women's Doubles" },
                                { id: 'Mixed Doubles', label: 'Mixed Doubles' },
                                { id: 'Men Singles', label: "Men's Singles" },
                                { id: 'Women Singles', label: "Women's Singles" },
                              ]}
                              value={currentPickleballCat ? { id: currentPickleballCat, label: currentPickleballCat } : null}
                              onChange={(item) => setValue('pickleballCategory', String(item.id), { shouldValidate: true })}
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
                              Skill Rating / DUPR <span className="text-pink-600">*</span>
                            </label>
                            <BasicDropdown
                              label="Select Skill"
                              items={[
                                { id: '2.5 - 3.0 (Beginner)', label: '2.5 - 3.0 (Recreational)' },
                                { id: '3.5 (Intermediate)', label: '3.5 (Intermediate / League)' },
                                { id: '4.0+ (Advanced)', label: '4.0+ (Advanced / Open)' },
                              ]}
                              value={currentPickleballSkill ? { id: currentPickleballSkill, label: currentPickleballSkill } : null}
                              onChange={(item) => setValue('pickleballSkill', String(item.id), { shouldValidate: true })}
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
                              Preferred Partner Name <span className="text-slate-500 text-[10px]">(Optional)</span>
                            </label>
                            <input
                              type="text"
                              placeholder="Partner's Name (if any)"
                              {...register('pickleballPartner')}
                              className="w-full px-4 py-3.5 min-h-[48px] rounded-2xl bg-white border border-orange-300 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500 font-medium text-sm"
                            />
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Volleyball / Throwball Questions with BasicDropdown */}
                  <AnimatePresence>
                    {selectedSports.includes('volleyball') && (
                      <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        transition={{ duration: 0.3 }}
                        className="bg-purple-50/90 rounded-3xl p-4 sm:p-6 md:p-8 border-2 border-purple-300 shadow-md space-y-6"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 border-b border-purple-200 pb-4">
                          <div className="flex items-start space-x-2.5 sm:space-x-3 min-w-0 w-full sm:w-auto flex-1">
                            <span className="text-2xl sm:text-3xl shrink-0 mt-0.5">🏐</span>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2 mb-1">
                                <h3 className="font-display text-base sm:text-xl font-extrabold text-slate-900 leading-snug">
                                  Volleyball & Throwball
                                </h3>
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-purple-200 text-purple-900 font-bold text-[10px] sm:text-xs shrink-0">
                                  Active Sport
                                </span>
                              </div>
                              <p className="text-purple-800 text-xs font-semibold leading-relaxed">
                                Net position, court specialty & experience
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
                              Playing Role / Specialty <span className="text-pink-600">*</span>
                            </label>
                            <BasicDropdown
                              label="Select Role"
                              items={[
                                { id: 'Spiker / Attacker', label: 'Spiker / Outside Attacker' },
                                { id: 'Setter', label: 'Setter / Playmaker' },
                                { id: 'Libero / Defender', label: 'Libero / Court Defender' },
                                { id: 'Throwball Player', label: 'Throwball Specialist' },
                              ]}
                              value={currentVolleyballRole ? { id: currentVolleyballRole, label: currentVolleyballRole } : null}
                              onChange={(item) => setValue('volleyballRole', String(item.id), { shouldValidate: true })}
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
                              Experience Level <span className="text-pink-600">*</span>
                            </label>
                            <BasicDropdown
                              label="Select Experience"
                              items={[
                                { id: 'Beginner / Casual', label: 'Beginner / Casual' },
                                { id: 'Intermediate (Club / College)', label: 'Intermediate (College / Club)' },
                                { id: 'Advanced / RPL Veteran', label: 'Advanced / Seasoned Tournament Regular' },
                              ]}
                              value={currentVolleyballExp ? { id: currentVolleyballExp, label: currentVolleyballExp } : null}
                              onChange={(item) => setValue('volleyballExperience', String(item.id), { shouldValidate: true })}
                            />
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Women's Sports Questions with BasicDropdown */}
                  <AnimatePresence>
                    {selectedSports.includes('womens-sports') && (
                      <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        transition={{ duration: 0.3 }}
                        className="bg-pink-50/90 rounded-3xl p-4 sm:p-6 md:p-8 border-2 border-pink-300 shadow-md space-y-6"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 border-b border-pink-200 pb-4">
                          <div className="flex items-start space-x-2.5 sm:space-x-3 min-w-0 w-full sm:w-auto flex-1">
                            <span className="text-2xl sm:text-3xl shrink-0 mt-0.5">🏆</span>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2 mb-1">
                                <h3 className="font-display text-base sm:text-xl font-extrabold text-slate-900 leading-snug">
                                  Women's League
                                </h3>
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-pink-200 text-pink-900 font-bold text-[10px] sm:text-xs shrink-0">
                                  Active Sport
                                </span>
                              </div>
                              <p className="text-pink-800 text-xs font-semibold leading-relaxed">
                                Select discipline & specific role
                              </p>
                            </div>
                          </div>
                        </div>




                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                          <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
                              Championship Discipline <span className="text-pink-600">*</span>
                            </label>
                            <BasicDropdown
                              label="Select Discipline"
                              items={[
                                { id: "Women's Cricket", label: "Women's Cricket" },
                              ]}
                              value={currentWomensCat ? { id: currentWomensCat, label: currentWomensCat } : null}
                              onChange={(item) => setValue('womensCategory', String(item.id), { shouldValidate: true })}
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
                              Specialty / Role <span className="text-pink-600">*</span>
                            </label>
                            <BasicDropdown
                              label="Select Role"
                              items={[
                                { id: 'All rounder', label: 'All rounder' },
                                { id: 'Batter', label: 'Batter' },
                                { id: 'Bowler', label: 'Bowler' },
                                { id: 'Wicketkeeper', label: 'Wicketkeeper' },
                                { id: 'Fielder', label: 'Fielder' },
                              ]}
                              value={
                                currentWomensRole
                                  ? {
                                    id: currentWomensRole === 'Batsman' ? 'Batter' : currentWomensRole,
                                    label: currentWomensRole === 'Batsman' ? 'Batter' : (currentWomensRole === 'All-rounder' ? 'All rounder' : currentWomensRole),
                                  }
                                  : null
                              }
                              onChange={(item) => setValue('womensPlayingRole', String(item.id), { shouldValidate: true })}
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
                              Experience Level <span className="text-pink-600">*</span>
                            </label>
                            <BasicDropdown
                              label="Select Experience"
                              items={[
                                { id: 'Beginner / Casual', label: 'Beginner / Enthusiastic Participant' },
                                { id: 'Intermediate (Club / College)', label: 'Intermediate (School / College / Community)' },
                                { id: 'Advanced / RPL Veteran', label: 'Advanced / Tournament Regular' },
                              ]}
                              value={currentWomensExp ? { id: currentWomensExp, label: currentWomensExp } : null}
                              onChange={(item) => setValue('womensExperience', String(item.id), { shouldValidate: true })}
                            />
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </>
            )}

            {/* ========================================================================= */}
            {/* 90’S NOSTALGIA GAMES DIVISION */}
            {/* ========================================================================= */}
            <InView
              viewOptions={{ once: true, amount: 0.05 }}
              transition={{ duration: 0.45, delay: 0.05, ease: 'easeOut' }}
              className="bg-white rounded-3xl p-5 sm:p-8 md:p-10 border border-slate-200 shadow-md space-y-6"
            >
              <div className="flex items-start space-x-3 border-b border-slate-100 pb-4 sm:pb-5">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-br from-amber-500 via-orange-500 to-rose-500 border border-amber-400 text-white flex items-center justify-center font-extrabold text-base sm:text-lg shadow-md shadow-orange-500/20 shrink-0 aspect-square mt-0.5">
                  {isSpectator ? '2' : '🕹️'}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <h3 className="font-display text-base sm:text-xl font-extrabold text-slate-900 leading-snug">
                      {isSpectator ? '90’s Nostalgia Pass' : '90’s Nostalgia Pass'}
                    </h3>
                    {isSpectator && (
                      isSpectatorAll3Days ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full font-bold text-[10px] sm:text-xs bg-emerald-100 text-emerald-900 border border-emerald-300">
                          ✓ Unlocked (Attending All 3 Days)
                        </span>
                      ) : (
                        <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full font-bold text-[10px] sm:text-xs bg-slate-100 text-slate-700 border border-slate-300">
                          <Lock className="w-3 h-3 text-slate-500" />
                          <span>All 3 Days Only</span>
                        </span>
                      )
                    )}
                  </div>
                  <p className="text-slate-600 text-xs sm:text-sm font-medium leading-relaxed">
                    {isSpectator
                      ? (isSpectatorAll3Days
                        ? "Included with your 3-day 90’s Nostalgia Pass! Relive the golden era of classic childhood games. Select any games you'd like to participate in (all included with your pass)."
                        : "Participation in 90’s Nostalgia games is exclusive to participants attending for all 3 days.")
                      : "Relive the golden era of nostalgic childhood games! Select any sport below to participate in the special 90’s Nostalgia games division (open for all participants)."}
                  </p>
                </div>
              </div>

              {!isNostalgiaEligible ? null : (
                <div className="space-y-4">
                  <div ref={nostalgiaDropdownRef} className="relative">
                    <div className="flex items-center justify-between mb-2">
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                        Select 90’s Nostalgia Games <span className="text-slate-400 font-normal lowercase">(optional • multi-choice)</span>
                      </label>
                      {selectedNostalgiaSports.length > 0 && (
                        <span className="text-[11px] font-bold text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded-md border border-amber-300">
                          {selectedNostalgiaSports.length} Selected
                        </span>
                      )}
                    </div>

                    {/* Dropdown Trigger Box */}
                    <div
                      onClick={() => setNostalgiaDropdownOpen(!nostalgiaDropdownOpen)}
                      className={`w-full min-h-[54px] p-3 rounded-2xl bg-slate-50 border cursor-pointer transition-all flex items-center justify-between gap-3 ${nostalgiaDropdownOpen
                        ? 'border-amber-600 ring-2 ring-amber-200 bg-white'
                        : 'border-slate-300 hover:border-slate-400'
                        }`}
                    >
                      <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
                        {selectedNostalgiaSports.length === 0 ? (
                          <span className="text-xs text-slate-400 font-medium pl-1">
                            Choose 90’s Nostalgia Games (select one or multiple)...
                          </span>
                        ) : (
                          selectedNostalgiaSports.map((sportName) => {
                            const sport = NOSTALGIA_SPORTS.find(
                              (s) => s.name.toLowerCase() === sportName.toLowerCase() || s.id.toLowerCase() === sportName.toLowerCase()
                            );
                            return (
                              <span
                                key={sportName}
                                className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 text-white text-xs font-bold shadow-xs"
                              >
                                <span>{sport?.emoji || '🎯'}</span>
                                <span>{sport?.name || sportName}</span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleNostalgiaSport(sport?.name || sportName);
                                  }}
                                  className="ml-1 hover:text-white/80 p-0.5 cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </span>
                            );
                          })
                        )}
                      </div>

                      <div className="flex items-center space-x-2 text-slate-500 shrink-0">
                        <span className="text-xs font-bold bg-slate-200 text-slate-800 px-2 py-0.5 rounded-lg">
                          {selectedNostalgiaSports.length} selected
                        </span>
                        <ChevronDown
                          className={`w-5 h-5 text-slate-600 transition-transform ${nostalgiaDropdownOpen ? 'rotate-180 text-amber-600' : ''
                            }`}
                        />
                      </div>
                    </div>

                    {/* Dropdown Popover with Checkboxes */}
                    <AnimatePresence>
                      {nostalgiaDropdownOpen && (
                        <motion.div
                          initial={{ opacity: 0, y: -8, scaleY: 0.95 }}
                          animate={{ opacity: 1, y: 0, scaleY: 1 }}
                          exit={{ opacity: 0, y: -8, scaleY: 0.95 }}
                          transition={{ duration: 0.2 }}
                          className="absolute left-0 right-0 top-full mt-2 bg-white rounded-2xl border-2 border-slate-300 shadow-xl z-50 p-3 space-y-2 origin-top"
                        >
                          <div className="flex items-center justify-between pb-2 border-b border-slate-100 px-1">
                            <span className="text-xs font-extrabold text-slate-800">
                              90s Nostalgia Games ({NOSTALGIA_SPORTS.length})
                            </span>
                            <div className="flex items-center space-x-2">
                              <button
                                type="button"
                                onClick={handleSelectAllNostalgia}
                                className="px-2.5 py-1 text-xs font-bold text-amber-800 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                              >
                                Select All
                              </button>
                              <button
                                type="button"
                                onClick={handleClearNostalgia}
                                className="px-2.5 py-1 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                              >
                                Clear
                              </button>
                            </div>
                          </div>

                          {/* List of games */}
                          <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
                            {NOSTALGIA_SPORTS.map((sport) => {
                              const isChecked = selectedNostalgiaSports.some(
                                (s) => s.toLowerCase() === sport.name.toLowerCase() || s.toLowerCase() === sport.id.toLowerCase()
                              );
                              return (
                                <div
                                  key={sport.name}
                                  onClick={() => toggleNostalgiaSport(sport.name)}
                                  className={`p-2.5 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${isChecked
                                    ? 'bg-amber-50 border-amber-300 shadow-xs'
                                    : 'bg-slate-50/70 border-slate-200 hover:bg-slate-50'
                                    }`}
                                >
                                  <div className="flex items-center space-x-2.5">
                                    <span className="text-xl">{sport.emoji}</span>
                                    <div>
                                      <span className="font-extrabold text-xs text-slate-900 block">
                                        {sport.name}
                                      </span>
                                      {sport.isLeagueMatch && (
                                        <span className="text-[10px] text-amber-700 font-semibold">
                                          Championship League Match
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  <div
                                    className={`w-5 h-5 rounded-md flex items-center justify-center border transition-all ${isChecked
                                      ? 'bg-slate-900 border-slate-900 text-amber-300'
                                      : 'border-slate-300 bg-white'
                                      }`}
                                  >
                                    {isChecked && <Check className="w-3.5 h-3.5" />}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              )}
            </InView>


            {/* ========================================================================= */}
            {/* COMMENTS & SPECIAL REQUESTS (STORED IN GENERAL DETAILS) */}
            {/* ========================================================================= */}
            <InView
              viewOptions={{ once: true, amount: 0.05 }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
              className="bg-white rounded-3xl p-4 sm:p-6 md:p-8 border border-slate-200 shadow-sm space-y-3 mb-6 sm:mb-8"
            >
              <div className="flex items-center space-x-2 text-xs font-black uppercase tracking-wider text-slate-800">
                <MessageSquare className="w-4 h-4 text-amber-600" />
                <span>Comments &amp; Special Requests <span className="text-slate-400 font-semibold lowercase text-[11px]">(Optional)</span></span>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
                Have any special requests, questions, dietary notes, or remarks for the RPL organizing committee? Leave your comments below.
              </p>
              <div>
                <textarea
                  {...register('additionalNotes')}
                  rows={3}
                  placeholder="Leave any comments, queries, accommodation requests, or notes for the RPL team here..."
                  className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 hover:border-slate-300 focus:border-amber-500 focus:bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none transition-all resize-none shadow-2xs font-medium"
                />
              </div>
            </InView>


            {/* ========================================================================= */}
            {/* PAYMENT VERIFICATION & FEE BREAKDOWN (OFFICIAL RAZORPAY GATEWAY) */}
            {/* ========================================================================= */}
            <div id="payment-section" className="scroll-mt-24">
              <InView
                viewOptions={{ once: true, amount: 0.05 }}
                transition={{ duration: 0.45, delay: 0.05, ease: 'easeOut' }}
                className="bg-emerald-50/90 rounded-3xl p-4 sm:p-6 md:p-8 border-2 border-emerald-300 shadow-md space-y-6 mb-12 sm:mb-16"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 border-b border-emerald-200 pb-4">
                  <div className="flex items-start space-x-2.5 sm:space-x-3 min-w-0 w-full sm:w-auto flex-1">
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 border border-emerald-400 text-white flex items-center justify-center font-extrabold text-sm sm:text-base shadow-md shadow-emerald-600/20 shrink-0 aspect-square mt-0.5">
                      {isSpectator ? 3 : 4}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <h3 className="font-display text-base sm:text-xl font-extrabold text-slate-900 leading-snug">
                          {isSpectator ? 'Payment & 90’s Nostalgia Pass' : 'Payment & Registration Fee'}
                        </h3>
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-bold text-[10px] sm:text-xs shrink-0 ${existingPaymentStatus === 'approved' && totalPayableFee === 0
                          ? 'bg-emerald-200 text-emerald-900 border border-emerald-300'
                          : 'bg-amber-100 text-amber-900 border border-amber-300'
                          }`}>
                          {existingPaymentStatus === 'approved' && totalPayableFee === 0 ? '✅ Verified & Completed' : '⚡ Razorpay Instant Checkout'}
                        </span>
                      </div>
                      <p className="text-emerald-800 text-xs font-medium leading-relaxed">
                        Official Razorpay Gateway: Instant auto-verification with UPI (Google Pay, PhonePe, Paytm, BHIM), Debit/Credit Cards & NetBanking.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Dynamic Registration Fee Calculation & Summary Card */}
                <div className="p-4 sm:p-6 bg-gradient-to-br from-amber-500/10 via-orange-500/5 to-amber-500/15 rounded-2xl border-2 border-amber-300 shadow-sm space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-amber-200/80 pb-3">
                    <div className="flex items-center space-x-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center font-bold shadow-xs shrink-0">
                        ₹
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-amber-900 block">
                          {isSpectator ? '90’s Nostalgia Pass Fee Summary' : (isReturningPaidUser ? 'Tournament Pass Status' : 'Registration Fee Summary')}
                        </span>
                        <h4 className="text-xs sm:text-sm font-extrabold text-slate-900 leading-snug">
                          {isSpectator ? (
                            currentSpectatorOption === 'single-day'
                              ? `Dhamakedar Super Pass: ₹1,100${currentSpectatorTshirt === 'Yes' ? ' + ₹500 Official T-Shirt = ₹1,600' : ''}`
                              : `90’s Nostalgia Pass: ₹3,000${currentSpectatorTshirt === 'Yes' ? ' + ₹500 Official T-Shirt = ₹3,500' : ''}`
                          ) : isReturningPaidUser ? (
                            currentExtraTshirt === 'Yes'
                              ? (previouslyPaidExtraTshirt ? `Tournament Pass + Extra T-Shirt (Verified & Fully Paid)` : `Tournament Pass Verified + Extra T-Shirt (₹500)`)
                              : `All Sports Included in Tournament Pass (Verified)`
                          ) : (
                            isReturningFamily
                              ? `RPL Family Tournament Pass (₹3,600) • ${selectedSports.length} ${selectedSports.length === 1 ? 'Sport' : 'Sports'} Selected${isFootballMultiSport ? ' (+ ₹500 Football Jersey)' : ''}${currentExtraTshirt === 'Yes' ? ' (+ Extra T-Shirt)' : ''}`
                              : `New Player Pass (₹3,600 Pass + ₹300 Reg) • ${selectedSports.length} ${selectedSports.length === 1 ? 'Sport' : 'Sports'} Selected${isFootballMultiSport ? ' (+ ₹500 Football Jersey)' : ''}${currentExtraTshirt === 'Yes' ? ' (+ Extra T-Shirt)' : ''}`
                          )}
                        </h4>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-start space-x-2 bg-white px-3.5 py-2 rounded-xl border border-amber-300 shadow-xs w-full sm:w-auto shrink-0">
                      <span className="text-xs font-semibold text-slate-600">
                        {isReturningPaidUser
                          ? 'Amount Due:'
                          : ((!isExistingPlayerRegistration && (isSpectator ? spectatorRegMode : playerRegMode) === 'waitlist') || (isExistingPlayerRegistration && String(existingPaymentStatus || '').toLowerCase() === 'waitlist'))
                            ? 'Fee (If Promoted):'
                            : 'Total Payable:'}
                      </span>
                      <span className={`text-xl sm:text-2xl font-black font-display ${totalPayableFee === 0 ? 'text-emerald-700' : 'text-amber-800'}`}>
                        ₹{totalPayableFee.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>

                  {/* Non-Spectator Player Inclusions Breakdown Callout */}
                  {!isSpectator && (
                    <>
                      {/* Returning User Notification Callout */}
                      {isReturningPaidUser && (
                        <div className="p-3.5 rounded-xl border text-xs leading-relaxed flex items-start space-x-2.5 bg-emerald-100/70 border-emerald-300 text-emerald-950">
                          <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
                          <div>
                            <span>
                              <strong>All-Inclusive Tournament Pass:</strong> Your registration pass is fully verified (₹3,600{previouslyPaidExtraTshirt ? ' + ₹500 Extra T-Shirt' : ''}). All sports are included in your pass at no additional charge. {currentExtraTshirt === 'Yes' && !previouslyPaidExtraTshirt ? 'You requested an extra T-shirt, which adds ₹500.' : 'You can update your selected sports, player details, jersey specs, or accommodation dates anytime without any additional payment.'}
                            </span>
                          </div>
                        </div>
                      )}

                      {/* Base Tournament Pass Line Item */}
                      {!isReturningPaidUser && (
                        <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white/90 border border-amber-200 text-xs font-bold text-slate-800 shadow-2xs">
                          <span className="flex items-center space-x-2">
                            <ShieldCheck className="w-4 h-4 text-amber-600" />
                            <span>All-Games Tournament Pass (All Sports, Stay & Meals Included)</span>
                          </span>
                          <span className="text-slate-900 font-extrabold font-mono">₹3,600</span>
                        </div>
                      )}

                      {/* New Player One-Time Registration Fee or Returning RPL Family Waived */}
                      {!isReturningPaidUser && (
                        <div className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs font-bold ${isReturningFamily ? 'bg-emerald-50/90 border-emerald-300 text-emerald-950' : 'bg-amber-50/90 border-amber-300 text-amber-950'}`}>
                          <span className="flex items-center space-x-2">
                            <Sparkles className={`w-4 h-4 ${isReturningFamily ? 'text-emerald-600' : 'text-amber-600'}`} />
                            <span>{isReturningFamily ? 'Returning RPL Family • One-Time Registration Fee' : 'New RPL Player • One-Time Registration'}</span>
                          </span>
                          <span className={`font-extrabold font-mono ${isReturningFamily ? 'text-emerald-800' : 'text-amber-900'}`}>
                            {isReturningFamily ? 'Waived (₹0)' : '+₹300'}
                          </span>
                        </div>
                      )}

                      {/* Football Tournament Dedicated Jersey Line Item if selected with other sports */}
                      {isFootballMultiSport && (
                        <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-emerald-100/90 border border-emerald-300 text-xs font-bold text-emerald-950">
                          <span className="flex items-center space-x-2">
                            <Shirt className="w-4 h-4 text-emerald-700" />
                            <span>Official Football Tournament Jersey ({currentTshirtSize}) • Separate Kit</span>
                          </span>
                          <span className="text-emerald-900 font-extrabold">+₹500</span>
                        </div>
                      )}

                      {/* Extra T-Shirt Line Item if selected */}
                      {currentExtraTshirt === 'Yes' && (
                        <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-amber-100/90 border border-amber-300 text-xs font-bold text-amber-950">
                          <span className="flex items-center space-x-2">
                            <Shirt className="w-4 h-4 text-amber-700" />
                            <span>Extra Tournament T-Shirt ({currentTshirtSize})</span>
                          </span>
                          {isReturningPaidUser && previouslyPaidExtraTshirt ? (
                            <span className="text-emerald-800 font-extrabold bg-emerald-100 px-2.5 py-0.5 rounded-md text-[11px] border border-emerald-200">
                              Paid in Pass (₹0 Due)
                            </span>
                          ) : (
                            <span className="text-amber-900 font-extrabold">+₹500</span>
                          )}
                        </div>
                      )}

                      {/* Sport Breakdown List */}
                      <div className="space-y-2">
                        <span className="text-[11px] font-bold text-slate-600 block uppercase tracking-wide">
                          Selected Sports ({selectedSports.length}):
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {selectedSports.map((sportId) => {
                            const sportObj = AVAILABLE_SPORTS.find((s) => s.id === sportId);

                            return (
                              <div
                                key={sportId}
                                className="flex items-center space-x-2 px-3 py-1.5 rounded-xl border text-xs font-bold bg-amber-50 border-amber-300 text-amber-900 shadow-xs"
                              >
                                <span>{sportObj?.emoji || '🏅'}</span>
                                <span>{sportObj?.name || sportId}</span>
                                {sportId === 'football' && isFootballMultiSport ? (
                                  <span className="px-1.5 py-0.5 rounded-md text-[10px] font-black bg-emerald-200 text-emerald-950">
                                    +₹500 Jersey
                                  </span>
                                ) : (
                                  <span className="px-1.5 py-0.5 rounded-md text-[10px] font-black bg-amber-200 text-amber-950">
                                    Included in Pass
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  )}

                  {/* Spectator Inclusions Breakdown Callout */}
                  {isSpectator && (
                    <>
                      {/* Base Nostalgia Pass Line Item */}
                      <div className="flex flex-col px-3.5 py-2.5 rounded-xl bg-white/90 border border-amber-200 text-xs font-bold text-slate-800 shadow-2xs gap-1.5">
                        <div className="flex items-center justify-between">
                          <span className="flex items-center space-x-2">
                            <ShieldCheck className="w-4 h-4 text-amber-600" />
                            <span>
                              {currentSpectatorOption === 'single-day'
                                ? 'Dhamakedar Super Pass (Single-day pass • Only for 27 December)'
                                : 'Official 90’s Nostalgia Pass (All Meals Included)'}
                            </span>
                          </span>
                          <span className="text-slate-900 font-extrabold font-mono">
                            {currentSpectatorOption === 'single-day' ? '₹1,100' : '₹3,000'}
                          </span>
                        </div>
                        {currentSpectatorOption === 'single-day' && (
                          <ul className="text-[11px] font-medium text-slate-600 pl-6 space-y-0.5 list-disc">
                            <li>Watch the Dhamakedar Finals of all four leagues and the finals of 90s Nostalgia games.</li>
                            <li>Inclusive breakfast, lunch, dinner, high tea and late-night snacks.</li>
                            <li>Attend the Closing Ceremony in the presence of Pujya Nileshbhai.</li>
                          </ul>
                        )}
                      </div>

                      {/* Optional Official T-Shirt Line Item if selected */}
                      {currentSpectatorTshirt === 'Yes' && (
                        <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-amber-100/90 border border-amber-300 text-xs font-bold text-amber-950">
                          <span className="flex items-center space-x-2">
                            <Shirt className="w-4 h-4 text-amber-700" />
                            <span>Official RPL Season 9 T-Shirt ({currentTshirtSize || 'L'})</span>
                          </span>
                          <span className="text-amber-900 font-extrabold">+₹500</span>
                        </div>
                      )}

                      {/* Nostalgia Games Breakdown List if selected */}
                      {selectedNostalgiaSports.length > 0 && (
                        <div className="space-y-2">
                          <span className="text-[11px] font-bold text-slate-600 block uppercase tracking-wide">
                            Selected 90’s Nostalgia Games ({selectedNostalgiaSports.length}):
                          </span>
                          <div className="flex flex-wrap gap-2">
                            {selectedNostalgiaSports.map((gameName) => (
                              <div
                                key={gameName}
                                className="flex items-center space-x-2 px-3 py-1.5 rounded-xl border text-xs font-bold bg-amber-50 border-amber-300 text-amber-900 shadow-xs"
                              >
                                <span>🕹️</span>
                                <span>{gameName}</span>
                                <span className="px-1.5 py-0.5 rounded-md text-[10px] font-black bg-amber-200 text-amber-950">
                                  Included in Pass
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {/* Razorpay Online Payment Checkout Banner (Hidden in Waitlist Mode) */}
                  {totalPayableFee > 0 &&
                    !((!isExistingPlayerRegistration && (isSpectator ? spectatorRegMode : playerRegMode) === 'waitlist') ||
                      (isExistingPlayerRegistration && String(existingPaymentStatus || '').toLowerCase() === 'waitlist')) && (
                      <div className="p-4 sm:p-5 bg-gradient-to-r from-amber-500/10 via-orange-500/5 to-emerald-500/10 rounded-2xl border border-amber-300/80 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2 text-amber-900 font-extrabold text-xs sm:text-sm">
                            <Zap className="w-4 h-4 text-amber-600 shrink-0" />
                            <span>Instant Online Payment via Razorpay</span>
                          </div>
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-300">
                            ⚡ Instant Auto-Approval
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 leading-relaxed">
                          When you click <strong className="text-slate-950 font-black">Pay ₹{totalPayableFee} & Complete Registration</strong> below, the official Razorpay payment window will open. You can pay securely via <strong>Google Pay, PhonePe, Paytm, BHIM, UPI Apps, Debit/Credit Card, or NetBanking</strong>. Your payment is verified automatically in real-time, and your official Digital Pass will be issued instantly.
                        </p>
                        <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-bold text-slate-600">
                          <span className="px-2.5 py-1 bg-white rounded-lg border border-slate-200 shadow-2xs">✓ Google Pay</span>
                          <span className="px-2.5 py-1 bg-white rounded-lg border border-slate-200 shadow-2xs">✓ PhonePe</span>
                          <span className="px-2.5 py-1 bg-white rounded-lg border border-slate-200 shadow-2xs">✓ Paytm / BHIM</span>
                          <span className="px-2.5 py-1 bg-white rounded-lg border border-slate-200 shadow-2xs">✓ All UPI Apps</span>
                          <span className="px-2.5 py-1 bg-white rounded-lg border border-slate-200 shadow-2xs">✓ Cards & NetBanking</span>
                        </div>
                      </div>
                    )}

                  {/* Tournament Cancellation & Refund Policy Notice */}
                  <div className="p-3.5 rounded-2xl bg-amber-500/10 border-2 border-amber-300/90 text-xs flex items-start space-x-2.5 text-amber-950">
                    <AlertCircle className="w-4 h-4 mt-0.5 text-amber-700 shrink-0" />
                    <div>
                      <span className="font-extrabold uppercase tracking-wider block text-[11px] text-amber-900 mb-0.5">
                        Tournament Policy: No refund in case of no show or cancellation.
                      </span>

                    </div>
                  </div>
                </div>

                {totalPayableFee === 0 && (
                  <div className="p-5 bg-emerald-50 rounded-2xl border border-emerald-300 flex items-center space-x-3 text-emerald-950">
                    <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
                    <div className="text-xs font-semibold leading-relaxed">
                      <strong>Payment Already Verified:</strong> You have previously paid for all {selectedSports.length} selected sports. No additional payment is required. Click <strong>Update Registration & Save</strong> below to save any changes.
                    </div>
                  </div>
                )}

                {/* Submission Controls & Assurance */}
                {(() => {
                  const activeModeUI = isSpectator ? spectatorRegMode : playerRegMode;
                  const isWaitlistSubmitUI =
                    (!isExistingPlayerRegistration && activeModeUI === 'waitlist') ||
                    (isExistingPlayerRegistration && String(existingPaymentStatus || '').toLowerCase() === 'waitlist');
                  const isClosedUI = !isExistingPlayerRegistration && activeModeUI === 'closed';
                  const isEditLockedUI = isExistingPlayerRegistration && isFormEditingLocked && String(existingPaymentStatus || '').toLowerCase() !== 'pending';

                  return (
                    <div className="pt-4 border-t border-emerald-200/80 space-y-4">
                      {isWaitlistSubmitUI ? (
                        <div className="flex items-start space-x-3 text-amber-950 bg-amber-50 p-3.5 sm:p-4 rounded-2xl border border-amber-300 shadow-2xs">
                          <Clock className="w-5 h-5 mt-0.5 shrink-0 text-amber-600" />
                          <p className="text-xs sm:text-sm font-medium leading-relaxed">
                            <strong>No Payment Required Now:</strong> Your full registration details will be saved to the RPL Season 9 Waitlist. If a slot opens up, the Organizing Committee will notify you on WhatsApp to complete your payment.
                          </p>
                        </div>
                      ) : (
                        <div className="flex items-start space-x-3 text-slate-700 bg-white/80 p-3 sm:p-4 rounded-2xl border border-emerald-200 shadow-2xs">
                          <ShieldCheck className="w-5 h-5 mt-0.5 shrink-0 text-emerald-600" />
                          <p className="text-xs sm:text-sm font-medium leading-relaxed">
                            Upon completing payment and submission, your participant details and selections will be securely saved to the database, and your official Digital Sports Pass will be generated instantly.
                          </p>
                        </div>
                      )}

                      {/* Primary Pay Now / Join Waitlist button */}
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                        <button
                          type="submit"
                          disabled={isSubmitting || isUploadingReceipt || isRazorpayLoading || isClosedUI || isEditLockedUI}
                          className={`flex-1 sm:flex-initial px-8 py-4 min-h-[52px] rounded-2xl text-white font-extrabold text-base md:text-lg shadow-lg active:scale-95 transition-all flex items-center justify-center space-x-2 cursor-pointer touch-manipulation disabled:opacity-60 disabled:cursor-not-allowed group border ${isWaitlistSubmitUI
                            ? 'bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 border-amber-400/40'
                            : 'bg-gradient-to-r from-amber-500 via-orange-500 to-pink-500 hover:from-amber-400 hover:via-orange-400 hover:to-pink-400 hover:shadow-orange-500/25 border-amber-300/30'
                            }`}
                        >
                          {isRazorpayLoading ? (
                            <div className="flex items-center space-x-2">
                              <Loader2 className="w-5 h-5 animate-spin" />
                              <span>Opening Razorpay Gateway...</span>
                            </div>
                          ) : isUploadingReceipt ? (
                            <span>Uploading Payment Receipt to Drive...</span>
                          ) : isSubmitting ? (
                            <span>{isExistingPlayerRegistration ? 'Saving Updates...' : 'Processing Registration...'}</span>
                          ) : isEditLockedUI ? (
                            <span>Registration Edits Closed</span>
                          ) : isClosedUI ? (
                            <span>{isSpectator ? 'Spectator Registrations Closed' : 'Player Registrations Closed'}</span>
                          ) : isWaitlistSubmitUI ? (
                            <>
                              <span>{isExistingPlayerRegistration ? 'Update Waitlist Details' : (isSpectator ? 'Join Spectator Waitlist' : 'Join Player Waitlist')}</span>
                              <Zap className="w-5 h-5 fill-amber-200 text-amber-200 group-hover:scale-110 transition-transform" />
                            </>
                          ) : totalPayableFee > 0 ? (
                            <>
                              <span>Pay ₹{totalPayableFee} & {isSpectator ? 'Get 90’s Nostalgia Pass' : 'Complete Registration'}</span>
                              <Zap className="w-5 h-5 fill-amber-200 text-amber-200 group-hover:scale-110 transition-transform" />
                            </>
                          ) : (
                            <>
                              <span>{isExistingPlayerRegistration ? 'Update Registration & Save' : (isSpectator ? 'Get 90’s Nostalgia Pass' : 'Submit Registration')}</span>
                              <Zap className="w-5 h-5 fill-amber-200 text-amber-200 group-hover:scale-110 transition-transform" />
                            </>
                          )}
                        </button>
                      </div>

                      {/* Server Waking Indicator (Render Free Tier Cold-Start) */}
                      {serverWakingHint && (isSubmitting || isRazorpayLoading) && (
                        <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-300 text-amber-900 text-xs flex items-center justify-center space-x-2 animate-in fade-in duration-300">
                          <Loader2 className="w-3.5 h-3.5 text-amber-600 animate-spin shrink-0" />
                          <span className="font-medium">Connecting to secure cloud server... (waking up, please hold on ~15s)</span>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </InView>
            </div>

            {/* Physical spacer to guarantee clear separation between Section 3 and the footer on mobile */}
            <div className="h-16 sm:h-24 w-full block clear-both pointer-events-none" aria-hidden="true" />

          </form>
        )}
      </div>

      {/* Jersey Size Guide Fullscreen Lightbox Modal (Portaled directly to body to sit above fixed Navbar) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {showSizeGuideModal && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[9999] bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6"
                onClick={() => setShowSizeGuideModal(false)}
              >
                <motion.div
                  initial={{ scale: 0.95, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.95, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  onClick={(e) => e.stopPropagation()}
                  className="relative max-w-4xl w-full bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-200 flex flex-col max-h-[90vh] max-h-[90dvh]"
                >
                  {/* Modal Header */}
                  <div className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-3.5 border-b border-slate-200 bg-slate-50 shrink-0">
                    <div className="flex items-center space-x-2.5">
                      <div className="w-8 h-8 rounded-xl bg-amber-100 flex items-center justify-center text-amber-700 shrink-0">
                        <Shirt className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="font-display font-extrabold text-sm sm:text-base text-slate-900 leading-tight">
                          T-Shirt & Jersey Size Guide
                        </h3>
                        <p className="text-[10px] sm:text-xs text-slate-500 font-medium">
                          Official measurements in inches (Chest & Length)
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowSizeGuideModal(false)}
                      className="p-1.5 sm:p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-200/80 active:bg-slate-300 transition-colors cursor-pointer"
                      aria-label="Close Size Guide"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Modal Body / Image */}
                  <div className="p-2 sm:p-4 overflow-auto flex items-center justify-center bg-slate-100/60 min-h-0 flex-1 touch-manipulation">
                    <img
                      src="/jersey-size-guide.jpg"
                      alt="T-Shirt & Jersey Size Guide with Chest and Length measurements"
                      className="w-full h-auto max-h-[68vh] max-h-[68dvh] object-contain rounded-xl shadow-xs"
                    />
                  </div>

                  {/* Modal Footer */}
                  <div className="px-4 sm:px-6 py-2.5 sm:py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600 shrink-0">
                    <span className="flex items-center space-x-1.5 text-[11px] sm:text-xs">
                      <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                      <span>±0.5 inch buffer in all finalized sizes</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowSizeGuideModal(false)}
                      className="px-4 py-1.5 rounded-lg bg-slate-900 text-white font-bold text-xs hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* Sample Profile Photo Lightbox Modal (Portaled directly to body) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {showSamplePhotoModal && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[9999] bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6"
                onClick={() => setShowSamplePhotoModal(false)}
              >
                <motion.div
                  initial={{ scale: 0.95, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.95, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  onClick={(e) => e.stopPropagation()}
                  className="relative max-w-lg w-full bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-200 flex flex-col max-h-[92vh] max-h-[92dvh]"
                >
                  {/* Modal Header */}
                  <div className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-3.5 border-b border-slate-200 bg-slate-50 shrink-0">
                    <div className="flex items-center space-x-2.5">
                      <div className="w-8 h-8 rounded-xl bg-amber-100 flex items-center justify-center text-amber-700 shrink-0">
                        <Camera className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="font-display font-extrabold text-sm sm:text-base text-slate-900 leading-tight">
                          Sample Profile Photo Guide
                        </h3>
                        <p className="text-[10px] sm:text-xs text-slate-500 font-medium">
                          Passport / ID style photo requirements
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowSamplePhotoModal(false)}
                      className="p-1.5 sm:p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-200/80 active:bg-slate-300 transition-colors cursor-pointer"
                      aria-label="Close Sample Photo Guide"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Modal Body / Sample Image & Guidelines */}
                  <div className="p-4 sm:p-5 overflow-auto flex flex-col items-center min-h-0 flex-1 touch-manipulation space-y-4">
                    <div className="relative w-48 sm:w-56 aspect-square rounded-2xl overflow-hidden border-2 border-amber-300 shadow-md bg-slate-100 shrink-0">
                      <img
                        src="/sample-profile-photo.png"
                        alt="Sample Profile Photo"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-2 right-2 bg-emerald-600/90 text-white text-[9px] font-bold px-2 py-0.5 rounded-full shadow-xs flex items-center gap-1 backdrop-blur-xs">
                        <Check className="w-2.5 h-2.5" />
                        <span>Accepted Standard</span>
                      </div>
                    </div>

                    {/* Requirements checklist */}
                    <div className="w-full bg-slate-50 rounded-xl p-3 sm:p-3.5 border border-slate-200 space-y-2 text-xs">
                      <div className="font-bold text-slate-800 text-[11px] uppercase tracking-wider">Photo Guidelines</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-600 text-[11.5px]">
                        <div className="flex items-start gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>Clear face looking straight ahead</span>
                        </div>
                        <div className="flex items-start gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>Plain light or neutral background</span>
                        </div>
                        <div className="flex items-start gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>Square aspect ratio (1:1)</span>
                        </div>
                        <div className="flex items-start gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>No sunglasses, hats, or side poses</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Modal Footer */}
                  <div className="px-4 sm:px-6 py-2.5 sm:py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600 shrink-0">
                    <span className="flex items-center space-x-1.5 text-[11px] sm:text-xs">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                      <span>Used for ID badges & match broadcasts</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowSamplePhotoModal(false)}
                      className="px-4 py-1.5 rounded-lg bg-slate-900 text-white font-bold text-xs hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      Got It
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

    </div>
  );
};

