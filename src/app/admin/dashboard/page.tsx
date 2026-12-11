"use client";
import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  LayoutDashboard,
  BookOpen,
  MessageSquare,
  LogOut,
  Plus,
  Trash2,
  Edit3,
  X,
  Loader2,
  Sparkles,
  Menu,
  Star,
  Send,
  ArrowUpRight,
  Pin,
  CalendarDays,
  CalendarX,
  CalendarCheck,
  Calendar as CalendarIcon,
  Clock,
  Ban,
  ChevronLeft,
  ChevronRight,
  FileText,
  HelpCircle,
  Shield,
  CheckCircle2,
  MapPin,
  AlertCircle,
  Check,
  Users,
  GraduationCap,
  ClipboardCheck,
  RefreshCw,
} from "lucide-react";
import { Playfair_Display, Signika } from "next/font/google";
import { auth, db } from "@/lib/firebase";
import { onAuthStateChanged, signOut, User } from "firebase/auth";
import {
  collection,
  getDocs,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  query,
  orderBy,
  serverTimestamp,
} from "firebase/firestore";
import { useRouter } from "next/navigation";
import Link from "next/link";

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
});

const signika = Signika({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

interface TestimonialItem {
  id: string;
  name: string;
  content: string;
  cardColor: string;
  rating: number;
  createdAt?: string;
  teacherReply?: string;
  replyDate?: string;
  status?: "pending" | "approved";
}

interface ServiceItem {
  id: string;
  category: "online" | "offline";
  name: string;
  target: string;
  duration: string;
  price: string;
  desc: string;
  isFeatured?: boolean;
  badgeText?: string;
}

interface DateOverrideItem {
  id: string;
  date: string;
  isHoliday: boolean;
  note?: string;
}

interface CalendarEvent {
  id: string;
  summary: string;
  start: string;
  end: string;
}

interface TermItem {
  id: string;
  title: string;
  content: string;
  icon?: string;
}

interface FaqItem {
  id: string;
  q: string;
  a: string;
  icon?: string;
}

interface AttendanceRecord {
  id: string;
  studentName: string;
  serviceName: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:mm
  durationMinutes: number;
  status: "completed" | "rescheduled" | "absent";
  notes?: string;
  source?: "calendar" | "manual";
  calendarEventId?: string;
}

const COLOR_OPTIONS: Record<string, { bg: string; border: string }> = {
  rose: { bg: "bg-rose-50", border: "border-rose-200" },
  peach: { bg: "bg-orange-50", border: "border-orange-200" },
  mint: { bg: "bg-emerald-50", border: "border-emerald-200" },
  lavender: { bg: "bg-purple-50", border: "border-purple-200" },
  sky: { bg: "bg-sky-50", border: "border-sky-200" },
  amber: { bg: "bg-amber-50", border: "border-amber-200" },
};

const renderContentWithMedia = (text: string) => {
  if (!text) return null;
  const mediaRegex = /!\[media\]\((.*?)\)/g;
  const parts = text.split(mediaRegex);

  return parts.map((part, index) => {
    if (part.startsWith("http://") || part.startsWith("https://")) {
      return (
        <img
          key={index}
          src={part}
          alt="Sticker/GIF"
          className="max-w-[120px] max-h-[120px] object-contain my-2 rounded-xl shadow-xs border border-slate-100 mx-auto"
        />
      );
    }
    return <span key={index}>{part}</span>;
  });
};

const ICON_MAP: Record<string, React.ElementType> = {
  HelpCircle,
  FileText,
  BookOpen,
  Clock,
  Shield,
  CheckCircle2,
  Sparkles,
  MapPin,
  Calendar: CalendarIcon,
  Star,
  AlertCircle,
};

const AVAILABLE_ICONS = [
  { name: "HelpCircle", label: "Tanda Tanya (Help)" },
  { name: "FileText", label: "Dokumen (Text)" },
  { name: "BookOpen", label: "Buku (Book)" },
  { name: "Clock", label: "Waktu (Clock)" },
  { name: "Shield", label: "Perlindungan (Shield)" },
  { name: "CheckCircle2", label: "Centang (Check)" },
  { name: "Sparkles", label: "Kilau (Sparkles)" },
  { name: "MapPin", label: "Lokasi (Pin)" },
  { name: "Calendar", label: "Kalender" },
  { name: "Star", label: "Bintang" },
  { name: "AlertCircle", label: "Penting (Alert)" },
];

const renderDynamicIcon = (
  iconName?: string,
  className: string = "w-4 h-4",
) => {
  const IconComponent = ICON_MAP[iconName || "HelpCircle"] || HelpCircle;
  return <IconComponent className={className} />;
};

const formatRupiah = (value: string) => {
  const numberString = value.replace(/[^0-9]/g, "");
  if (!numberString) return "";
  const formatted = new Intl.NumberFormat("id-ID").format(Number(numberString));
  return `Rp ${formatted}`;
};

const toLocalDateStr = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const formatMonthKey = (date: Date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
};

const formatHours = (hours: number) => {
  const rounded = Math.round(hours * 10) / 10;
  return `${rounded % 1 === 0 ? rounded.toFixed(0) : rounded.toFixed(1)} jam`;
};

const parseLocalDateTime = (raw: string): Date | null => {
  if (!raw) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const [y, m, d] = raw.split("-").map(Number);
    return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0);
  }
  const dt = new Date(raw);
  return Number.isNaN(dt.getTime()) ? null : dt;
};

// Cek apakah tanggal adalah hari H (pemesanan mandiri calon murid diblokir, wajib via WA)
const isSameDayBookingBlocked = (date: Date, nowMs: number | null): boolean => {
  if (nowMs === null) return false;
  return toLocalDateStr(date) === toLocalDateStr(new Date(nowMs));
};

const buildWhatsAppBookingUrl = (phoneNumber: string, dateStr: string) => {
  const cleanPhone = phoneNumber.replace(/[^0-9]/g, "") || "6281234567890";
  const text = `Halo Miss Ken, saya ingin konsultasi & pasang jadwal untuk hari H (${dateStr}) via WhatsApp.`;
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`;
};

const parseCalendarSummary = (summary: string) => {
  const raw = (summary || "Sesi Kelas").trim();
  if (raw.includes(" - ")) {
    const [left, ...rest] = raw.split(" - ");
    return {
      studentName: left.trim() || "Murid",
      serviceName: rest.join(" - ").trim() || "Google Calendar",
    };
  }
  return {
    studentName: raw,
    serviceName: "Google Calendar",
  };
};

export default function AdminDashboardPage() {
  const router = useRouter();

  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [firestorePermissionNotice, setFirestorePermissionNotice] = useState<
    string | null
  >(null);

  const [activeTab, setActiveTab] = useState<
    | "overview"
    | "attendance"
    | "testimonials"
    | "services"
    | "schedule"
    | "terms"
    | "faqs"
  >("overview");
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const [testimonials, setTestimonials] = useState<TestimonialItem[]>([]);
  const [isLoadingTestimonials, setIsLoadingTestimonials] = useState(true);
  const [replyingTestiId, setReplyingTestiId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);

  const [services, setServices] = useState<ServiceItem[]>([]);
  const [isLoadingServices, setIsLoadingServices] = useState(true);
  const [isServiceModalOpen, setIsServiceModalOpen] = useState(false);
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);

  const [dateOverridesMap, setDateOverridesMap] = useState<
    Record<string, DateOverrideItem>
  >({});
  const [dateOverridesList, setDateOverridesList] = useState<
    DateOverrideItem[]
  >([]);
  const [isSavingOverride, setIsSavingOverride] = useState(false);
  const [overrideNote, setOverrideNote] = useState("");

  const [schedules, setSchedules] = useState<CalendarEvent[]>([]);
  const [isLoadingSchedules, setIsLoadingSchedules] = useState(true);
  const [currentMonthDate, setCurrentMonthDate] = useState<Date | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  const [terms, setTerms] = useState<TermItem[]>([]);
  const [isLoadingTerms, setIsLoadingTerms] = useState(true);
  const [isTermModalOpen, setIsTermModalOpen] = useState(false);
  const [editingTermId, setEditingTermId] = useState<string | null>(null);
  const [termForm, setTermForm] = useState({
    title: "",
    content: "",
    icon: "FileText",
  });

  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [isLoadingFaqs, setIsLoadingFaqs] = useState(true);
  const [isFaqModalOpen, setIsFaqModalOpen] = useState(false);
  const [editingFaqId, setEditingFaqId] = useState<string | null>(null);
  const [faqForm, setFaqForm] = useState({ q: "", a: "", icon: "HelpCircle" });

  // State Monthly Attendance & Teaching Overview
  const [attendanceRecords, setAttendanceRecords] = useState<
    AttendanceRecord[]
  >([]);
  const [isLoadingAttendance, setIsLoadingAttendance] = useState(true);
  const [selectedAttendanceMonth, setSelectedAttendanceMonth] =
    useState<string>("");
  const [isAttendanceModalOpen, setIsAttendanceModalOpen] = useState(false);
  const [editingAttendanceId, setEditingAttendanceId] = useState<string | null>(
    null,
  );
  const [editingCalendarEventId, setEditingCalendarEventId] = useState<
    string | null
  >(null);
  const [attendanceForm, setAttendanceForm] = useState<{
    studentName: string;
    serviceName: string;
    date: string;
    time: string;
    durationMinutes: string;
    status: "completed" | "rescheduled" | "absent";
    notes: string;
  }>({
    studentName: "",
    serviceName: "",
    date: "",
    time: "16:00",
    durationMinutes: "60",
    status: "completed",
    notes: "",
  });

  const [serviceForm, setServiceForm] = useState({
    category: "online" as "online" | "offline",
    name: "",
    target: "",
    price: "",
    desc: "",
    isFeatured: false,
    badgeText: "",
  });
  const [durationNum, setDurationNum] = useState("60");
  const [durationUnit, setDurationUnit] = useState("Menit");

  const handleFirestoreError = useCallback((err: unknown, context: string) => {
    const code =
      typeof err === "object" && err !== null && "code" in err
        ? String((err as { code?: unknown }).code)
        : "";
    if (code === "permission-denied") {
      setFirestorePermissionNotice(
        "Akses Firestore ditolak (Missing or insufficient permissions). Pastikan Firestore Rules mengizinkan user yang login membaca/menulis koleksi attendance_logs dan koleksi admin.",
      );
    }
    console.warn(`[${context}]`, err);
  }, []);

  useEffect(() => {
    const syncNow = () => setNowMs(Date.now());
    syncNow();

    const today = new Date();
    const todayStr = toLocalDateStr(today);
    setCurrentMonthDate(today);
    setSelectedDate(today);
    setSelectedAttendanceMonth(formatMonthKey(today));
    setAttendanceForm((prev) =>
      prev.date ? prev : { ...prev, date: todayStr },
    );

    const intervalId = window.setInterval(syncNow, 60_000);
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (!currentUser) {
        setUser(null);
        setAuthLoading(false);
        router.push("/admin/login");
      } else {
        setUser(currentUser);
        setAuthLoading(false);
      }
    });
    return () => unsubscribe();
  }, [router]);

  const fetchTestimonials = useCallback(async () => {
    setIsLoadingTestimonials(true);
    try {
      let q;
      try {
        q = query(collection(db, "testimonials"), orderBy("createdAt", "desc"));
      } catch {
        q = collection(db, "testimonials");
      }
      const snapshot = await getDocs(q);
      const fetched: TestimonialItem[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        let formattedDate = "Baru saja";
        if (data.createdAt?.toDate) {
          formattedDate = data.createdAt.toDate().toLocaleDateString("id-ID", {
            day: "numeric",
            month: "short",
            year: "numeric",
          });
        } else if (data.dateString) {
          formattedDate = data.dateString;
        }

        fetched.push({
          id: docSnap.id,
          name: data.name || "Anonim",
          content: data.content || "",
          cardColor: data.cardColor || "rose",
          rating: data.rating || 5,
          createdAt: formattedDate,
          teacherReply: data.teacherReply || "",
          replyDate: data.replyDate || "",
          status: data.status || "approved",
        });
      });
      setTestimonials(fetched);
    } catch (err) {
      handleFirestoreError(err, "fetchTestimonials");
    } finally {
      setIsLoadingTestimonials(false);
    }
  }, [handleFirestoreError]);

  const fetchServices = useCallback(async () => {
    setIsLoadingServices(true);
    try {
      const snapshot = await getDocs(collection(db, "services"));
      const fetched: ServiceItem[] = [];
      snapshot.forEach((docSnap) => {
        fetched.push({ id: docSnap.id, ...docSnap.data() } as ServiceItem);
      });
      setServices(fetched);
    } catch (err) {
      handleFirestoreError(err, "fetchServices");
    } finally {
      setIsLoadingServices(false);
    }
  }, [handleFirestoreError]);

  const fetchDateOverrides = useCallback(async () => {
    try {
      const snapshot = await getDocs(collection(db, "date_overrides"));
      const map: Record<string, DateOverrideItem> = {};
      const list: DateOverrideItem[] = [];
      snapshot.forEach((docSnap) => {
        const item = { id: docSnap.id, ...docSnap.data() } as DateOverrideItem;
        map[docSnap.id] = item;
        list.push(item);
      });
      list.sort((a, b) => a.date.localeCompare(b.date));
      setDateOverridesMap(map);
      setDateOverridesList(list);
    } catch (err) {
      handleFirestoreError(err, "fetchDateOverrides");
    }
  }, [handleFirestoreError]);

  const fetchSchedules = useCallback(async () => {
    setIsLoadingSchedules(true);
    try {
      const res = await fetch("/api/get-schedule?scope=dashboard", {
        cache: "no-store",
      });
      const result = await res.json();
      if (result.success && Array.isArray(result.data)) {
        setSchedules(result.data);
      }
    } catch (err) {
      console.warn("[fetchSchedules]", err);
    } finally {
      setIsLoadingSchedules(false);
    }
  }, []);

  const fetchTerms = useCallback(async () => {
    setIsLoadingTerms(true);
    try {
      const snapshot = await getDocs(collection(db, "terms"));
      const fetched: TermItem[] = [];
      snapshot.forEach((docSnap) => {
        fetched.push({ id: docSnap.id, ...docSnap.data() } as TermItem);
      });
      setTerms(fetched);
    } catch (err) {
      handleFirestoreError(err, "fetchTerms");
    } finally {
      setIsLoadingTerms(false);
    }
  }, [handleFirestoreError]);

  const fetchFaqs = useCallback(async () => {
    setIsLoadingFaqs(true);
    try {
      const snapshot = await getDocs(collection(db, "faqs"));
      const fetched: FaqItem[] = [];
      snapshot.forEach((docSnap) => {
        fetched.push({ id: docSnap.id, ...docSnap.data() } as FaqItem);
      });
      setFaqs(fetched);
    } catch (err) {
      handleFirestoreError(err, "fetchFaqs");
    } finally {
      setIsLoadingFaqs(false);
    }
  }, [handleFirestoreError]);

  const fetchAttendanceRecords = useCallback(async () => {
    if (!auth.currentUser) {
      setIsLoadingAttendance(false);
      return;
    }
    setIsLoadingAttendance(true);
    try {
      const snapshot = await getDocs(collection(db, "attendance_logs"));
      const fetched: AttendanceRecord[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        fetched.push({
          id: docSnap.id,
          studentName: data.studentName || "Murid",
          serviceName: data.serviceName || "Kelas Bahasa Inggris",
          date: data.date || "",
          time: data.time || "",
          durationMinutes: Number(data.durationMinutes) || 60,
          status:
            data.status === "rescheduled" || data.status === "absent"
              ? data.status
              : "completed",
          notes: data.notes || "",
          source: data.source === "calendar" ? "calendar" : "manual",
          calendarEventId: data.calendarEventId || undefined,
        });
      });
      setAttendanceRecords(fetched);
    } catch (err) {
      handleFirestoreError(err, "fetchAttendanceRecords");
    } finally {
      setIsLoadingAttendance(false);
    }
  }, [handleFirestoreError]);

  const handleSyncAll = useCallback(async () => {
    setNowMs(Date.now());
    await Promise.all([fetchSchedules(), fetchAttendanceRecords()]);
  }, [fetchSchedules, fetchAttendanceRecords]);

  useEffect(() => {
    if (!user || authLoading) return;
    fetchTestimonials();
    fetchServices();
    fetchDateOverrides();
    fetchSchedules();
    fetchTerms();
    fetchFaqs();
    fetchAttendanceRecords();
  }, [
    user,
    authLoading,
    fetchTestimonials,
    fetchServices,
    fetchDateOverrides,
    fetchSchedules,
    fetchTerms,
    fetchFaqs,
    fetchAttendanceRecords,
  ]);

  // Sabtu (day === 6) default libur (0 sesi), namun tetap bisa dibuka manual via date_overrides (isHoliday: false)
  const getMaxSessionsForDate = (date: Date): number => {
    const dateStr = toLocalDateStr(date);
    const day = date.getDay();

    const override = dateOverridesMap[dateStr];
    if (override !== undefined) {
      if (override.isHoliday) return 0;
      if (day === 6) return 3;
    }

    switch (day) {
      case 1:
        return 5;
      case 2:
        return 4;
      case 3:
        return 5;
      case 4:
        return 3;
      case 5:
        return 5;
      case 6:
        return 0;
      case 0:
        return 3;
      default:
        return 4;
    }
  };

  // Sinkronisasi Google Calendar (schedules) + log/override Firestore (attendanceRecords)
  const mergedAttendanceRecords = useMemo<AttendanceRecord[]>(() => {
    if (nowMs === null) return [];

    const now = new Date(nowMs);
    const overrideByEventId = new Map<string, AttendanceRecord>();
    const manualRecords: AttendanceRecord[] = [];

    for (const rec of attendanceRecords) {
      if (rec.calendarEventId) {
        overrideByEventId.set(rec.calendarEventId, rec);
      } else {
        manualRecords.push(rec);
      }
    }

    const matchedEventIds = new Set<string>();

    const fromCalendar: AttendanceRecord[] = schedules
      .map((evt): AttendanceRecord | null => {
        const start = parseLocalDateTime(evt.start);
        if (!start) return null;

        const parsedEnd = evt.end ? parseLocalDateTime(evt.end) : null;
        const end = parsedEnd || new Date(start.getTime() + 60 * 60000);

        const dateStr = toLocalDateStr(start);
        const timeStr = `${String(start.getHours()).padStart(2, "0")}:${String(start.getMinutes()).padStart(2, "0")}`;
        const diffMins = Math.max(
          15,
          Math.round((end.getTime() - start.getTime()) / 60000) || 60,
        );
        const parsed = parseCalendarSummary(evt.summary);
        const defaultStatus: "completed" | "rescheduled" | "absent" =
          end <= now ? "completed" : "rescheduled";

        const savedOverride = overrideByEventId.get(evt.id);
        if (savedOverride) {
          matchedEventIds.add(evt.id);
          return {
            ...savedOverride,
            id: savedOverride.id,
            source: "calendar",
            calendarEventId: evt.id,
          };
        }

        return {
          id: `gcal_${evt.id}`,
          studentName: parsed.studentName,
          serviceName: parsed.serviceName,
          date: dateStr,
          time: timeStr,
          durationMinutes: diffMins,
          status: defaultStatus,
          notes: "Otomatis dari Google Calendar",
          source: "calendar",
          calendarEventId: evt.id,
        };
      })
      .filter((item): item is AttendanceRecord => item !== null);

    const orphanCalendarRecords: AttendanceRecord[] = [];
    overrideByEventId.forEach((rec, evtId) => {
      if (!matchedEventIds.has(evtId)) {
        orphanCalendarRecords.push(rec);
      }
    });

    return [...fromCalendar, ...orphanCalendarRecords, ...manualRecords].sort(
      (a, b) => {
        const keyA = `${a.date} ${a.time || "00:00"}`;
        const keyB = `${b.date} ${b.time || "00:00"}`;
        return keyB.localeCompare(keyA);
      },
    );
  }, [schedules, attendanceRecords, nowMs]);

  // Filter berdasarkan bulan yang dipilih (format YYYY-MM)
  const filteredAttendanceList = useMemo(() => {
    if (!selectedAttendanceMonth) return mergedAttendanceRecords;
    return mergedAttendanceRecords.filter((rec) =>
      rec.date?.startsWith(selectedAttendanceMonth),
    );
  }, [mergedAttendanceRecords, selectedAttendanceMonth]);

  // Perhitungan Teaching Overview untuk bulan terpilih + jam mengajar minggu berjalan
  const teachingOverview = useMemo(() => {
    const monthRecords = filteredAttendanceList;
    const completedRecords = monthRecords.filter(
      (rec) => rec.status === "completed",
    );

    const uniqueStudents = new Set(
      monthRecords
        .map((rec) => rec.studentName.trim().toLowerCase())
        .filter(Boolean),
    );

    const totalMonthMinutes = completedRecords.reduce(
      (acc, rec) => acc + (Number(rec.durationMinutes) || 0),
      0,
    );

    let weekMinutes = 0;
    if (nowMs !== null) {
      const now = new Date(nowMs);
      const dayOfWeek = now.getDay();
      const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      const weekStart = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + diffToMonday,
      );
      weekStart.setHours(0, 0, 0, 0);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 7);

      const weekCompletedRecords = mergedAttendanceRecords.filter((rec) => {
        if (rec.status !== "completed" || !rec.date) return false;
        const [y, m, d] = rec.date.split("-").map(Number);
        const recDate = new Date(y, (m || 1) - 1, d || 1);
        return recDate >= weekStart && recDate < weekEnd;
      });

      weekMinutes = weekCompletedRecords.reduce(
        (acc, rec) => acc + (Number(rec.durationMinutes) || 0),
        0,
      );
    }

    return {
      completedClasses: completedRecords.length,
      monthHours: totalMonthMinutes / 60,
      weekHours: weekMinutes / 60,
      studentsTaught: uniqueStudents.size,
      totalRecordsInMonth: monthRecords.length,
    };
  }, [filteredAttendanceList, mergedAttendanceRecords, nowMs]);

  const handleOpenAddAttendance = () => {
    setEditingAttendanceId(null);
    setEditingCalendarEventId(null);
    const now = new Date();
    const currentMonthStr = formatMonthKey(now);
    const todayStr = toLocalDateStr(now);
    const activeMonth = selectedAttendanceMonth || currentMonthStr;
    const defaultDate =
      activeMonth === currentMonthStr ? todayStr : `${activeMonth}-01`;

    setAttendanceForm({
      studentName: "",
      serviceName: services[0]?.name || "Private English Class",
      date: defaultDate,
      time: "16:00",
      durationMinutes: "60",
      status: "completed",
      notes: "",
    });
    setIsAttendanceModalOpen(true);
  };

  const handleOpenEditAttendance = (rec: AttendanceRecord) => {
    if (rec.calendarEventId) {
      const existingDoc = attendanceRecords.find(
        (r) => r.calendarEventId === rec.calendarEventId,
      );
      setEditingAttendanceId(existingDoc ? existingDoc.id : null);
      setEditingCalendarEventId(rec.calendarEventId);
    } else {
      setEditingAttendanceId(rec.id);
      setEditingCalendarEventId(null);
    }

    setAttendanceForm({
      studentName: rec.studentName,
      serviceName: rec.serviceName,
      date: rec.date,
      time: rec.time || "16:00",
      durationMinutes: String(rec.durationMinutes || 60),
      status: rec.status,
      notes: rec.notes || "",
    });
    setIsAttendanceModalOpen(true);
  };

  const handleQuickStatusChange = async (
    rec: AttendanceRecord,
    newStatus: "completed" | "rescheduled" | "absent",
  ) => {
    const payload = {
      studentName: rec.studentName,
      serviceName: rec.serviceName,
      date: rec.date,
      time: rec.time || "",
      durationMinutes: Number(rec.durationMinutes) || 60,
      status: newStatus,
      notes: rec.notes || "",
      source: rec.calendarEventId ? ("calendar" as const) : ("manual" as const),
      calendarEventId: rec.calendarEventId || null,
    };

    try {
      if (rec.calendarEventId) {
        const existingDoc = attendanceRecords.find(
          (r) => r.calendarEventId === rec.calendarEventId,
        );
        if (existingDoc) {
          await updateDoc(doc(db, "attendance_logs", existingDoc.id), payload);
        } else {
          await addDoc(collection(db, "attendance_logs"), {
            ...payload,
            createdAt: serverTimestamp(),
          });
        }
      } else {
        await updateDoc(doc(db, "attendance_logs", rec.id), payload);
      }
      await fetchAttendanceRecords();
    } catch (err) {
      handleFirestoreError(err, "handleQuickStatusChange");
    }
  };

  const handleSaveAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!attendanceForm.studentName.trim() || !attendanceForm.date) return;

    const payload = {
      studentName: attendanceForm.studentName.trim(),
      serviceName: attendanceForm.serviceName.trim() || "Kelas Bahasa Inggris",
      date: attendanceForm.date,
      time: attendanceForm.time,
      durationMinutes: Math.max(
        15,
        Number(attendanceForm.durationMinutes) || 60,
      ),
      status: attendanceForm.status,
      notes: attendanceForm.notes.trim(),
      source: editingCalendarEventId
        ? ("calendar" as const)
        : ("manual" as const),
      calendarEventId: editingCalendarEventId || null,
    };

    try {
      if (editingAttendanceId) {
        await updateDoc(
          doc(db, "attendance_logs", editingAttendanceId),
          payload,
        );
      } else {
        await addDoc(collection(db, "attendance_logs"), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }
      setIsAttendanceModalOpen(false);
      setEditingAttendanceId(null);
      setEditingCalendarEventId(null);
      if (payload.date.length >= 7) {
        setSelectedAttendanceMonth(payload.date.slice(0, 7));
      }
      await fetchAttendanceRecords();
    } catch (err) {
      handleFirestoreError(err, "handleSaveAttendance");
    }
  };

  const handleDeleteAttendance = async (rec: AttendanceRecord) => {
    if (confirm("Hapus catatan kehadiran ini?")) {
      try {
        if (rec.calendarEventId) {
          const existingDoc = attendanceRecords.find(
            (r) => r.calendarEventId === rec.calendarEventId,
          );
          if (existingDoc) {
            await deleteDoc(doc(db, "attendance_logs", existingDoc.id));
            await fetchAttendanceRecords();
          }
        } else {
          await deleteDoc(doc(db, "attendance_logs", rec.id));
          await fetchAttendanceRecords();
        }
      } catch (err) {
        handleFirestoreError(err, "handleDeleteAttendance");
      }
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    router.push("/admin/login");
  };

  const handleSetDateStatus = async (isHoliday: boolean) => {
    if (!selectedDate) return;
    const dateStr = toLocalDateStr(selectedDate);

    setIsSavingOverride(true);
    try {
      const docRef = doc(db, "date_overrides", dateStr);
      await setDoc(docRef, {
        date: dateStr,
        isHoliday,
        note:
          overrideNote.trim() ||
          (isHoliday ? "Libur Khusus" : "Buka Kelas Mengajar"),
        updatedAt: serverTimestamp(),
      });
      setOverrideNote("");
      await fetchDateOverrides();
    } catch (err) {
      handleFirestoreError(err, "handleSetDateStatus");
    } finally {
      setIsSavingOverride(false);
    }
  };

  const handleDeleteDateOverride = async (dateId: string) => {
    if (confirm(`Kembalikan tanggal ${dateId} ke aturan standar?`)) {
      try {
        await deleteDoc(doc(db, "date_overrides", dateId));
        await fetchDateOverrides();
      } catch (err) {
        handleFirestoreError(err, "handleDeleteDateOverride");
      }
    }
  };

  const handleApproveTestimonial = async (id: string) => {
    try {
      await updateDoc(doc(db, "testimonials", id), {
        status: "approved",
      });
      fetchTestimonials();
    } catch (err) {
      handleFirestoreError(err, "handleApproveTestimonial");
    }
  };

  const handleSaveReply = async (id: string) => {
    if (!replyText.trim()) return;
    setIsSubmittingReply(true);

    const nowStr = new Date().toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

    try {
      const docRef = doc(db, "testimonials", id);
      await updateDoc(docRef, {
        teacherReply: replyText.trim(),
        replyDate: nowStr,
      });

      setReplyingTestiId(null);
      setReplyText("");
      fetchTestimonials();
    } catch (err) {
      handleFirestoreError(err, "handleSaveReply");
    } finally {
      setIsSubmittingReply(false);
    }
  };

  const handleDeleteTestimonial = async (id: string) => {
    if (confirm("Hapus testimonial ini?")) {
      try {
        await deleteDoc(doc(db, "testimonials", id));
        fetchTestimonials();
      } catch (err) {
        handleFirestoreError(err, "handleDeleteTestimonial");
      }
    }
  };

  const handleOpenAddService = () => {
    setEditingServiceId(null);
    setServiceForm({
      category: "online",
      name: "",
      target: "",
      price: "",
      desc: "",
      isFeatured: false,
      badgeText: "Best Value",
    });
    setDurationNum("60");
    setDurationUnit("Menit");
    setIsServiceModalOpen(true);
  };

  const handleOpenEditService = (srv: ServiceItem) => {
    setEditingServiceId(srv.id);
    setServiceForm({
      category: srv.category,
      name: srv.name,
      target: srv.target,
      price: srv.price,
      desc: srv.desc,
      isFeatured: srv.isFeatured || false,
      badgeText: srv.badgeText || "Best Value",
    });

    const parts = (srv.duration || "").trim().split(" ");
    if (parts.length >= 2) {
      setDurationNum(parts[0]);
      setDurationUnit(parts.slice(1).join(" "));
    } else {
      setDurationNum(parts[0] || "60");
      setDurationUnit("Menit");
    }
    setIsServiceModalOpen(true);
  };

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalDuration = `${durationNum.trim()} ${durationUnit}`.trim();
    const payload = { ...serviceForm, duration: finalDuration };

    try {
      if (editingServiceId) {
        await updateDoc(doc(db, "services", editingServiceId), payload);
      } else {
        await addDoc(collection(db, "services"), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }
      setIsServiceModalOpen(false);
      setEditingServiceId(null);
      fetchServices();
    } catch (err) {
      handleFirestoreError(err, "handleSaveService");
    }
  };

  const handleDeleteService = async (id: string) => {
    if (confirm("Hapus program ini?")) {
      try {
        await deleteDoc(doc(db, "services", id));
        fetchServices();
      } catch (err) {
        handleFirestoreError(err, "handleDeleteService");
      }
    }
  };

  const handleOpenAddTerm = () => {
    setEditingTermId(null);
    setTermForm({ title: "", content: "", icon: "FileText" });
    setIsTermModalOpen(true);
  };

  const handleOpenEditTerm = (term: TermItem) => {
    setEditingTermId(term.id);
    setTermForm({
      title: term.title,
      content: term.content,
      icon: term.icon || "FileText",
    });
    setIsTermModalOpen(true);
  };

  const handleSaveTerm = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingTermId) {
        await updateDoc(doc(db, "terms", editingTermId), termForm);
      } else {
        await addDoc(collection(db, "terms"), {
          ...termForm,
          createdAt: serverTimestamp(),
        });
      }
      setIsTermModalOpen(false);
      setEditingTermId(null);
      fetchTerms();
    } catch (err) {
      handleFirestoreError(err, "handleSaveTerm");
    }
  };

  const handleDeleteTerm = async (id: string) => {
    if (confirm("Hapus poin S&K ini?")) {
      try {
        await deleteDoc(doc(db, "terms", id));
        fetchTerms();
      } catch (err) {
        handleFirestoreError(err, "handleDeleteTerm");
      }
    }
  };

  const handleOpenAddFaq = () => {
    setEditingFaqId(null);
    setFaqForm({ q: "", a: "", icon: "HelpCircle" });
    setIsFaqModalOpen(true);
  };

  const handleOpenEditFaq = (faq: FaqItem) => {
    setEditingFaqId(faq.id);
    setFaqForm({ q: faq.q, a: faq.a, icon: faq.icon || "HelpCircle" });
    setIsFaqModalOpen(true);
  };

  const handleSaveFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingFaqId) {
        await updateDoc(doc(db, "faqs", editingFaqId), faqForm);
      } else {
        await addDoc(collection(db, "faqs"), {
          ...faqForm,
          createdAt: serverTimestamp(),
        });
      }
      setIsFaqModalOpen(false);
      setEditingFaqId(null);
      fetchFaqs();
    } catch (err) {
      handleFirestoreError(err, "handleSaveFaq");
    }
  };

  const handleDeleteFaq = async (id: string) => {
    if (confirm("Hapus FAQ ini?")) {
      try {
        await deleteDoc(doc(db, "faqs", id));
        fetchFaqs();
      } catch (err) {
        handleFirestoreError(err, "handleDeleteFaq");
      }
    }
  };

  const currentYear = currentMonthDate ? currentMonthDate.getFullYear() : 2026;
  const currentMonth = currentMonthDate ? currentMonthDate.getMonth() : 0;
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDayOfWeek = new Date(currentYear, currentMonth, 1).getDay();

  const prevMonth = () => {
    if (!currentMonthDate) return;
    setCurrentMonthDate(new Date(currentYear, currentMonth - 1, 1));
  };

  const nextMonth = () => {
    if (!currentMonthDate) return;
    setCurrentMonthDate(new Date(currentYear, currentMonth + 1, 1));
  };

  const selectedDateEvents = schedules.filter((event) => {
    if (!selectedDate) return false;
    const eventStart = parseLocalDateTime(event.start);
    if (!eventStart) return false;
    return (
      eventStart.getFullYear() === selectedDate.getFullYear() &&
      eventStart.getMonth() === selectedDate.getMonth() &&
      eventStart.getDate() === selectedDate.getDate()
    );
  });

  const getEventsForDay = (day: number) => {
    return schedules.filter((event) => {
      const eventStart = parseLocalDateTime(event.start);
      if (!eventStart) return false;
      return (
        eventStart.getFullYear() === currentYear &&
        eventStart.getMonth() === currentMonth &&
        eventStart.getDate() === day
      );
    });
  };

  const selectedDayMaxSessions = selectedDate
    ? getMaxSessionsForDate(selectedDate)
    : 4;
  const isSelectedDateHoliday = selectedDayMaxSessions === 0;
  const isSelectedDateSameDay = selectedDate
    ? isSameDayBookingBlocked(selectedDate, nowMs)
    : false;

  const selectedDateStr = selectedDate ? toLocalDateStr(selectedDate) : "";
  const selectedDateOverride = dateOverridesMap[selectedDateStr];

  const pendingTestimonialsCount = testimonials.filter(
    (t) => t.status === "pending" || !t.status,
  ).length;

  if (authLoading) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center text-rose-500 gap-3">
        <Loader2 className="w-6 h-6 animate-spin" />
        <span
          className={`${signika.className} text-xs font-medium text-slate-500`}
        >
          Memuat Panel Admin...
        </span>
      </div>
    );
  }

  return (
    <div
      className={`${signika.className} min-h-screen bg-white text-slate-800 flex flex-col md:flex-row antialiased selection:bg-rose-200 selection:text-rose-900`}
    >
      {/* SIDEBAR */}
      <aside className="hidden md:flex w-64 bg-white border-r border-slate-100 flex-col justify-between p-6 shrink-0 sticky top-0 h-screen shadow-2xs overflow-y-auto">
        <div>
          <div className="mb-8 px-2">
            <h1
              className={`${playfair.className} font-bold text-3xl text-rose-500 italic mb-0.5`}
            >
              Keluy.
            </h1>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
              Admin Workspace
            </span>
          </div>

          <nav className="space-y-1.5">
            <button
              onClick={() => setActiveTab("overview")}
              className={`w-full text-left px-4 py-3 rounded-2xl font-bold text-xs flex items-center gap-3 transition ${
                activeTab === "overview"
                  ? "bg-rose-500 text-white shadow-md shadow-rose-500/20"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <LayoutDashboard className="w-4 h-4" /> Teaching Overview
            </button>

            <button
              onClick={() => setActiveTab("attendance")}
              className={`w-full text-left px-4 py-3 rounded-2xl font-bold text-xs flex items-center justify-between transition ${
                activeTab === "attendance"
                  ? "bg-rose-500 text-white shadow-md shadow-rose-500/20"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <div className="flex items-center gap-3">
                <ClipboardCheck className="w-4 h-4" /> Monthly Attendance
              </div>
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                  activeTab === "attendance"
                    ? "bg-white/20 text-white"
                    : "bg-rose-100 text-rose-600"
                }`}
              >
                {filteredAttendanceList.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab("schedule")}
              className={`w-full text-left px-4 py-3 rounded-2xl font-bold text-xs flex items-center justify-between transition ${
                activeTab === "schedule"
                  ? "bg-rose-500 text-white shadow-md shadow-rose-500/20"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <div className="flex items-center gap-3">
                <CalendarDays className="w-4 h-4" /> Kelola Jadwal
              </div>
              {dateOverridesList.length > 0 && (
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                    activeTab === "schedule"
                      ? "bg-white/20 text-white"
                      : "bg-rose-100 text-rose-600"
                  }`}
                >
                  {dateOverridesList.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab("testimonials")}
              className={`w-full text-left px-4 py-3 rounded-2xl font-bold text-xs flex items-center justify-between transition ${
                activeTab === "testimonials"
                  ? "bg-rose-500 text-white shadow-md shadow-rose-500/20"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <div className="flex items-center gap-3">
                <MessageSquare className="w-4 h-4" /> Testimonial
              </div>
              <div className="flex items-center gap-1.5">
                {pendingTestimonialsCount > 0 && (
                  <span className="text-[9px] bg-amber-500 text-white px-1.5 py-0.5 rounded-full font-bold">
                    {pendingTestimonialsCount} pending
                  </span>
                )}
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                    activeTab === "testimonials"
                      ? "bg-white/20 text-white"
                      : "bg-rose-100 text-rose-600"
                  }`}
                >
                  {testimonials.length}
                </span>
              </div>
            </button>

            <button
              onClick={() => setActiveTab("services")}
              className={`w-full text-left px-4 py-3 rounded-2xl font-bold text-xs flex items-center justify-between transition ${
                activeTab === "services"
                  ? "bg-rose-500 text-white shadow-md shadow-rose-500/20"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <div className="flex items-center gap-3">
                <BookOpen className="w-4 h-4" /> Kelola Program
              </div>
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                  activeTab === "services"
                    ? "bg-white/20 text-white"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                {services.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab("terms")}
              className={`w-full text-left px-4 py-3 rounded-2xl font-bold text-xs flex items-center justify-between transition ${
                activeTab === "terms"
                  ? "bg-rose-500 text-white shadow-md shadow-rose-500/20"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <div className="flex items-center gap-3">
                <FileText className="w-4 h-4" /> Kelola S&K
              </div>
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                  activeTab === "terms"
                    ? "bg-white/20 text-white"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                {terms.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab("faqs")}
              className={`w-full text-left px-4 py-3 rounded-2xl font-bold text-xs flex items-center justify-between transition ${
                activeTab === "faqs"
                  ? "bg-rose-500 text-white shadow-md shadow-rose-500/20"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <div className="flex items-center gap-3">
                <HelpCircle className="w-4 h-4" /> Kelola FAQ
              </div>
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                  activeTab === "faqs"
                    ? "bg-white/20 text-white"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                {faqs.length}
              </span>
            </button>

            <Link
              href="/"
              target="_blank"
              className="w-full text-left px-4 py-3 rounded-2xl font-bold text-xs text-slate-600 hover:bg-slate-100 flex items-center gap-3 transition"
            >
              <ArrowUpRight className="w-4 h-4" /> Lihat Website Utama
            </Link>
          </nav>
        </div>

        <div className="border-t border-slate-100 pt-4">
          <div className="px-2 mb-3">
            <p className="text-xs font-bold text-slate-800 truncate">
              {user?.email}
            </p>
            <p className="text-[10px] text-slate-400">Pengajar / Admin</p>
          </div>
          <button
            onClick={handleLogout}
            className="w-full text-left px-4 py-2.5 rounded-xl font-bold text-xs text-rose-600 hover:bg-rose-50 flex items-center gap-2 transition"
          >
            <LogOut className="w-4 h-4" /> Keluar
          </button>
        </div>
      </aside>

      {/* HEADER MOBILE */}
      <div className="md:hidden bg-white border-b border-slate-100 p-4 flex justify-between items-center sticky top-0 z-40">
        <div>
          <h1
            className={`${playfair.className} font-bold text-2xl text-rose-500 italic`}
          >
            Keluy.
          </h1>
          <p className="text-[10px] text-slate-400 font-bold">
            ADMIN DASHBOARD
          </p>
        </div>
        <button
          onClick={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
          className="p-2 text-slate-600 hover:text-rose-500"
        >
          {isMobileSidebarOpen ? (
            <X className="w-6 h-6" />
          ) : (
            <Menu className="w-6 h-6" />
          )}
        </button>
      </div>

      {/* MENU DRAWER MOBILE */}
      {isMobileSidebarOpen && (
        <div className="md:hidden bg-white border-b border-slate-100 p-4 space-y-2 z-30 shadow-md">
          <button
            onClick={() => {
              setActiveTab("overview");
              setIsMobileSidebarOpen(false);
            }}
            className={`w-full text-left p-3 rounded-xl font-bold text-xs flex items-center gap-2 ${
              activeTab === "overview"
                ? "bg-rose-500 text-white"
                : "text-slate-600"
            }`}
          >
            <LayoutDashboard className="w-4 h-4" /> Teaching Overview
          </button>
          <button
            onClick={() => {
              setActiveTab("attendance");
              setIsMobileSidebarOpen(false);
            }}
            className={`w-full text-left p-3 rounded-xl font-bold text-xs flex items-center gap-2 ${
              activeTab === "attendance"
                ? "bg-rose-500 text-white"
                : "text-slate-600"
            }`}
          >
            <ClipboardCheck className="w-4 h-4" /> Monthly Attendance (
            {filteredAttendanceList.length})
          </button>
          <button
            onClick={() => {
              setActiveTab("schedule");
              setIsMobileSidebarOpen(false);
            }}
            className={`w-full text-left p-3 rounded-xl font-bold text-xs flex items-center gap-2 ${
              activeTab === "schedule"
                ? "bg-rose-500 text-white"
                : "text-slate-600"
            }`}
          >
            <CalendarDays className="w-4 h-4" /> Kelola Jadwal (
            {dateOverridesList.length})
          </button>
          <button
            onClick={() => {
              setActiveTab("testimonials");
              setIsMobileSidebarOpen(false);
            }}
            className={`w-full text-left p-3 rounded-xl font-bold text-xs flex items-center justify-between ${
              activeTab === "testimonials"
                ? "bg-rose-500 text-white"
                : "text-slate-600"
            }`}
          >
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4" /> Testimonial
            </div>
            {pendingTestimonialsCount > 0 && (
              <span className="text-[9px] bg-amber-500 text-white px-2 py-0.5 rounded-full font-bold">
                {pendingTestimonialsCount} pending
              </span>
            )}
          </button>
          <button
            onClick={() => {
              setActiveTab("services");
              setIsMobileSidebarOpen(false);
            }}
            className={`w-full text-left p-3 rounded-xl font-bold text-xs flex items-center gap-2 ${
              activeTab === "services"
                ? "bg-rose-500 text-white"
                : "text-slate-600"
            }`}
          >
            <BookOpen className="w-4 h-4" /> Kelola Program ({services.length})
          </button>
          <button
            onClick={() => {
              setActiveTab("terms");
              setIsMobileSidebarOpen(false);
            }}
            className={`w-full text-left p-3 rounded-xl font-bold text-xs flex items-center gap-2 ${
              activeTab === "terms"
                ? "bg-rose-500 text-white"
                : "text-slate-600"
            }`}
          >
            <FileText className="w-4 h-4" /> Kelola S&K ({terms.length})
          </button>
          <button
            onClick={() => {
              setActiveTab("faqs");
              setIsMobileSidebarOpen(false);
            }}
            className={`w-full text-left p-3 rounded-xl font-bold text-xs flex items-center gap-2 ${
              activeTab === "faqs" ? "bg-rose-500 text-white" : "text-slate-600"
            }`}
          >
            <HelpCircle className="w-4 h-4" /> Kelola FAQ ({faqs.length})
          </button>
          <button
            onClick={handleLogout}
            className="w-full text-left p-3 rounded-xl font-bold text-xs text-rose-600 hover:bg-rose-50 flex items-center gap-2"
          >
            <LogOut className="w-4 h-4" /> Keluar
          </button>
        </div>
      )}

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 p-4 md:p-8 max-w-6xl mx-auto w-full bg-gradient-to-b from-white via-white to-rose-50/20 min-h-screen space-y-4">
        {firestorePermissionNotice && (
          <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl p-4 text-xs flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Peringatan Akses Firestore</p>
                <p className="mt-0.5 text-amber-800">
                  {firestorePermissionNotice}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setFirestorePermissionNotice(null);
                handleSyncAll();
              }}
              className="text-[11px] font-bold text-amber-800 underline shrink-0"
            >
              Coba Lagi
            </button>
          </div>
        )}

        {/* TAB 1: TEACHING OVERVIEW */}
        {activeTab === "overview" && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <p className="text-rose-500 text-xs font-semibold uppercase tracking-wider mb-0.5">
                  Teaching Overview • Google Calendar Sync
                </p>
                <h2
                  className={`${playfair.className} text-2xl font-bold text-slate-900`}
                >
                  Ringkasan Mengajar, Miss Ken
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="overview-month"
                  className="text-xs font-semibold text-slate-500"
                >
                  Periode Bulan:
                </label>
                <input
                  id="overview-month"
                  type="month"
                  value={selectedAttendanceMonth}
                  onChange={(e) => setSelectedAttendanceMonth(e.target.value)}
                  className="bg-white border border-rose-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-rose-500"
                />
                <button
                  type="button"
                  onClick={handleSyncAll}
                  className="p-2 bg-white border border-rose-200 rounded-xl text-rose-600 hover:bg-rose-50 transition"
                  title="Sinkronkan Google Calendar & Kehadiran"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${isLoadingSchedules || isLoadingAttendance ? "animate-spin" : ""}`}
                  />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white border border-rose-100/80 rounded-2xl p-5 shadow-2xs">
                <div className="flex justify-between items-start mb-3">
                  <span className="text-xs font-semibold text-slate-500">
                    Completed Classes
                  </span>
                  <GraduationCap className="w-4 h-4 text-rose-500" />
                </div>
                <h3
                  className={`${playfair.className} text-2xl font-bold text-slate-900`}
                >
                  {teachingOverview.completedClasses}
                </h3>
                <p className="text-[11px] text-slate-400 mt-1">
                  Kelas selesai pada{" "}
                  {selectedAttendanceMonth || "semua periode"}
                </p>
              </div>

              <div className="bg-white border border-rose-100/80 rounded-2xl p-5 shadow-2xs">
                <div className="flex justify-between items-start mb-3">
                  <span className="text-xs font-semibold text-slate-500">
                    Teaching Hours (Week / Month)
                  </span>
                  <Clock className="w-4 h-4 text-rose-500" />
                </div>
                <h3
                  className={`${playfair.className} text-2xl font-bold text-slate-900`}
                >
                  {formatHours(teachingOverview.weekHours)}{" "}
                  <span className="text-sm font-normal text-slate-400">
                    / {formatHours(teachingOverview.monthHours)}
                  </span>
                </h3>
                <p className="text-[11px] text-slate-400 mt-1">
                  Minggu ini vs total bulan terpilih
                </p>
              </div>

              <div className="bg-white border border-rose-100/80 rounded-2xl p-5 shadow-2xs">
                <div className="flex justify-between items-start mb-3">
                  <span className="text-xs font-semibold text-slate-500">
                    Students Taught
                  </span>
                  <Users className="w-4 h-4 text-rose-500" />
                </div>
                <h3
                  className={`${playfair.className} text-2xl font-bold text-slate-900`}
                >
                  {teachingOverview.studentsTaught}
                </h3>
                <p className="text-[11px] text-slate-400 mt-1">
                  Murid tercatat pada{" "}
                  {selectedAttendanceMonth || "semua periode"}
                </p>
              </div>
            </div>

            <div className="bg-white border border-rose-100/80 rounded-3xl p-6 shadow-2xs">
              <div className="flex justify-between items-center mb-4">
                <div>
                  <h3
                    className={`${playfair.className} text-lg font-bold text-slate-900`}
                  >
                    Rekap Kehadiran ({filteredAttendanceList.length})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Tersinkronisasi otomatis dengan jadwal Google Calendar untuk
                    bulan {selectedAttendanceMonth || "terpilih"}.
                  </p>
                </div>
                <button
                  onClick={() => setActiveTab("attendance")}
                  className="text-xs font-semibold text-rose-600 hover:underline"
                >
                  Buka Monthly Attendance
                </button>
              </div>

              {isLoadingAttendance || isLoadingSchedules ? (
                <div className="flex justify-center py-8 text-rose-400">
                  <Loader2 className="w-5 h-5 animate-spin" />
                </div>
              ) : filteredAttendanceList.length === 0 ? (
                <div className="text-center py-6 bg-rose-50/30 rounded-2xl border border-dashed border-rose-200 text-slate-500 text-xs">
                  Belum ada sesi di Google Calendar maupun catatan kehadiran
                  pada bulan {selectedAttendanceMonth || "ini"}.
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredAttendanceList.slice(0, 5).map((rec) => (
                    <div
                      key={rec.id}
                      className="flex items-center justify-between p-3 rounded-2xl bg-rose-50/30 border border-rose-100 text-xs"
                    >
                      <div>
                        <span className="font-bold text-slate-800">
                          {rec.studentName}
                        </span>
                        <span className="text-slate-400 mx-2">•</span>
                        <span className="text-slate-600">
                          {rec.serviceName}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-slate-500">{rec.date}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            rec.status === "completed"
                              ? "bg-emerald-100 text-emerald-700"
                              : rec.status === "rescheduled"
                                ? "bg-amber-100 text-amber-700"
                                : "bg-red-100 text-red-700"
                          }`}
                        >
                          {rec.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB MONTHLY ATTENDANCE */}
        {activeTab === "attendance" && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <p className="text-rose-500 text-xs font-semibold uppercase tracking-wider mb-0.5">
                  Tersinkronisasi Otomatis • Google Calendar
                </p>
                <h2
                  className={`${playfair.className} text-2xl font-bold text-slate-900`}
                >
                  Monthly Attendance
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="month"
                  value={selectedAttendanceMonth}
                  onChange={(e) => setSelectedAttendanceMonth(e.target.value)}
                  className="bg-white border border-rose-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-rose-500"
                />
                <button
                  type="button"
                  onClick={handleSyncAll}
                  className="bg-white border border-rose-200 text-rose-600 text-xs font-semibold px-3.5 py-2 rounded-xl hover:bg-rose-50 transition flex items-center gap-1.5"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${isLoadingSchedules || isLoadingAttendance ? "animate-spin" : ""}`}
                  />{" "}
                  Sinkron Kalender
                </button>
                <button
                  type="button"
                  onClick={handleOpenAddAttendance}
                  className="bg-rose-500 text-white text-xs font-semibold px-4 py-2 rounded-xl hover:bg-rose-600 transition flex items-center gap-1.5 shadow-2xs"
                >
                  <Plus className="w-4 h-4" /> Tambah Kehadiran
                </button>
              </div>
            </div>

            {isLoadingAttendance || isLoadingSchedules ? (
              <div className="flex justify-center py-12 text-rose-400">
                <Loader2 className="w-5 h-5 animate-spin" />
              </div>
            ) : filteredAttendanceList.length === 0 ? (
              <div className="bg-white rounded-3xl p-8 text-center text-slate-400 border border-rose-100/80 text-xs">
                Belum ada sesi kalender atau catatan kehadiran untuk bulan{" "}
                {selectedAttendanceMonth || "ini"}.
              </div>
            ) : (
              <div className="bg-white border border-rose-100/80 rounded-3xl overflow-hidden shadow-2xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-rose-50/60 border-b border-rose-100 text-rose-950">
                        <th className="py-3.5 px-4 font-bold">Tanggal & Jam</th>
                        <th className="py-3.5 px-4 font-bold">Murid / Sesi</th>
                        <th className="py-3.5 px-4 font-bold">Sumber</th>
                        <th className="py-3.5 px-4 font-bold">Durasi</th>
                        <th className="py-3.5 px-4 font-bold">Status</th>
                        <th className="py-3.5 px-4 font-bold text-right">
                          Aksi
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-rose-50">
                      {filteredAttendanceList.map((rec) => (
                        <tr
                          key={rec.id}
                          className="hover:bg-rose-50/20 transition"
                        >
                          <td className="py-3.5 px-4 text-slate-700 font-medium whitespace-nowrap">
                            {rec.date}
                            {rec.time ? ` • ${rec.time}` : ""}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-slate-900">
                              {rec.studentName}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {rec.serviceName}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                                rec.source === "calendar"
                                  ? "bg-sky-50 text-sky-700"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {rec.source === "calendar"
                                ? "Google Calendar"
                                : "Manual"}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                            {rec.durationMinutes} mnt
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <select
                              value={rec.status}
                              onChange={(e) =>
                                handleQuickStatusChange(
                                  rec,
                                  e.target.value as
                                    | "completed"
                                    | "rescheduled"
                                    | "absent",
                                )
                              }
                              className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase cursor-pointer focus:outline-none ${
                                rec.status === "completed"
                                  ? "bg-emerald-100 text-emerald-700"
                                  : rec.status === "rescheduled"
                                    ? "bg-amber-100 text-amber-700"
                                    : "bg-red-100 text-red-700"
                              }`}
                            >
                              <option value="completed">completed</option>
                              <option value="rescheduled">rescheduled</option>
                              <option value="absent">absent</option>
                            </select>
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                onClick={() => handleOpenEditAttendance(rec)}
                                className="p-1.5 text-slate-400 hover:text-slate-900 rounded-lg hover:bg-rose-50 transition"
                                title="Edit"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleDeleteAttendance(rec)}
                                className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-rose-50 transition"
                                title="Hapus"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: KELOLA JADWAL */}
        {activeTab === "schedule" && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <div>
              <p className="text-rose-500 text-xs font-semibold uppercase tracking-wider mb-0.5">
                Kalender & Ketersediaan
              </p>
              <h2
                className={`${playfair.className} text-2xl font-bold text-slate-900`}
              >
                Kelola Jadwal & Libur
              </h2>
            </div>

            {!currentMonthDate || !selectedDate ? (
              <div className="flex justify-center py-12 text-rose-400">
                <Loader2 className="w-5 h-5 animate-spin" />
              </div>
            ) : (
              <div className="space-y-6">
                <div className="bg-white rounded-3xl p-6 border border-rose-100/80 shadow-2xs">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <div className="lg:col-span-7 bg-rose-50/30 border border-rose-100 rounded-2xl p-4">
                      <div className="flex justify-between items-center mb-4 px-1">
                        <h3
                          className={`${playfair.className} text-base font-bold text-rose-950`}
                        >
                          {currentMonthDate.toLocaleDateString("id-ID", {
                            month: "long",
                            year: "numeric",
                          })}
                        </h3>
                        <div className="flex gap-1.5">
                          <button
                            onClick={prevMonth}
                            className="p-1.5 bg-white border border-rose-200 rounded-lg text-rose-600 hover:bg-rose-50 transition"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <button
                            onClick={nextMonth}
                            className="p-1.5 bg-white border border-rose-200 rounded-lg text-rose-600 hover:bg-rose-50 transition"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-rose-400 uppercase mb-2">
                        <div>Min</div>
                        <div>Sen</div>
                        <div>Sel</div>
                        <div>Rab</div>
                        <div>Kam</div>
                        <div>Jum</div>
                        <div>Sab</div>
                      </div>

                      <div className="grid grid-cols-7 gap-1 text-center">
                        {Array.from({ length: firstDayOfWeek }).map((_, i) => (
                          <div key={`empty-${i}`} className="h-9"></div>
                        ))}

                        {Array.from({ length: daysInMonth }).map((_, i) => {
                          const dayNumber = i + 1;
                          const dateObj = new Date(
                            currentYear,
                            currentMonth,
                            dayNumber,
                          );
                          const maxLimit = getMaxSessionsForDate(dateObj);
                          const isHoliday = maxLimit === 0;
                          const isSameDay = isSameDayBookingBlocked(
                            dateObj,
                            nowMs,
                          );

                          const isSelected =
                            selectedDate.getFullYear() === currentYear &&
                            selectedDate.getMonth() === currentMonth &&
                            selectedDate.getDate() === dayNumber;

                          const now = nowMs !== null ? new Date(nowMs) : null;
                          const isToday =
                            now !== null &&
                            now.getFullYear() === currentYear &&
                            now.getMonth() === currentMonth &&
                            now.getDate() === dayNumber;

                          const dayEvents = getEventsForDay(dayNumber);
                          const hasEvents = dayEvents.length > 0;

                          return (
                            <button
                              key={`day-${dayNumber}`}
                              onClick={() => setSelectedDate(dateObj)}
                              className={`h-9 rounded-lg font-medium text-xs transition-all relative flex flex-col items-center justify-center ${
                                isSelected
                                  ? "bg-rose-500 text-white font-semibold shadow-xs"
                                  : isHoliday
                                    ? "bg-slate-200 text-slate-500 border border-slate-300"
                                    : isToday
                                      ? "border border-rose-500 text-rose-600 bg-white"
                                      : "hover:bg-rose-100/60 text-slate-700 bg-white border border-rose-50"
                              }`}
                            >
                              <span>{dayNumber}</span>
                              {isSameDay ? (
                                <span
                                  className={`text-[7px] font-bold uppercase leading-none mt-0.5 ${isSelected ? "text-amber-100" : "text-amber-600"}`}
                                >
                                  Hari H
                                </span>
                              ) : isHoliday ? (
                                <span
                                  className={`text-[7px] font-bold uppercase leading-none mt-0.5 ${isSelected ? "text-white" : "text-slate-500"}`}
                                >
                                  Libur
                                </span>
                              ) : hasEvents ? (
                                <span
                                  className={`w-1 h-1 rounded-full absolute bottom-1 ${
                                    isSelected ? "bg-white" : "bg-rose-500"
                                  }`}
                                ></span>
                              ) : null}
                            </button>
                          );
                        })}
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-center gap-4 text-[11px] text-slate-500 border-t border-rose-100 pt-3">
                        <div className="flex items-center gap-1.5">
                          <span className="w-2 h-2 bg-rose-500 rounded-full"></span>
                          <span>Ada Sesi</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="w-2 h-2 bg-slate-300 rounded-full"></span>
                          <span>Libur (termasuk Sabtu default)</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="w-2 h-2 bg-amber-500 rounded-full"></span>
                          <span>Hari H (Wajib WA untuk murid)</span>
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-5 bg-white border border-rose-100/80 rounded-2xl p-5 flex flex-col justify-between">
                      <div>
                        <div className="border-b border-rose-50 pb-3 mb-4 flex justify-between items-center">
                          <div>
                            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                              Tanggal Terpilih
                            </span>
                            <h4
                              className={`${playfair.className} text-base font-bold text-rose-950`}
                            >
                              {selectedDate.toLocaleDateString("id-ID", {
                                weekday: "long",
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              })}
                            </h4>
                          </div>
                          <CalendarIcon className="w-5 h-5 text-rose-400" />
                        </div>

                        {isSelectedDateSameDay && (
                          <div className="mb-3 bg-amber-50 border border-amber-200 text-amber-900 text-xs p-3 rounded-lg space-y-2">
                            <p className="font-semibold">
                              Aturan Hari H (Calon Murid Wajib via WA)
                            </p>
                            <p className="text-[11px] text-amber-800 leading-relaxed">
                              Calon murid tidak dapat memasang jadwal mandiri
                              pada hari H meskipun masih ada slot kosong.
                              Pengaturan/konsultasi hari H dialihkan ke
                              WhatsApp.
                            </p>
                            <a
                              href={buildWhatsAppBookingUrl(
                                process.env.NEXT_PUBLIC_WA_NUMBER ||
                                  "6281234567890",
                                selectedDateStr,
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 underline"
                            >
                              Link Konsultasi WA Hari H ({selectedDateStr})
                            </a>
                          </div>
                        )}

                        {isSelectedDateHoliday ? (
                          <div className="mb-3 bg-red-50 border border-red-100 text-red-700 text-xs p-3 rounded-lg flex items-start gap-2">
                            <Ban className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                            <div>
                              <strong className="block font-semibold">
                                Status: Libur / Tutup
                              </strong>
                              <span className="text-[11px]">
                                {selectedDateOverride?.note ||
                                  (selectedDate.getDay() === 6
                                    ? "Sabtu default libur (klik Set Buka untuk membuka)"
                                    : "Libur")}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div className="mb-3 bg-emerald-50 border border-emerald-100 text-emerald-800 text-xs p-3 rounded-lg flex items-center gap-2">
                            <CalendarCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>
                              Status: <strong>Buka Kelas</strong> (Maks.{" "}
                              {selectedDayMaxSessions} Sesi)
                            </span>
                          </div>
                        )}

                        {isLoadingSchedules ? (
                          <div className="flex justify-center py-4 text-rose-400">
                            <Loader2 className="w-4 h-4 animate-spin" />
                          </div>
                        ) : selectedDateEvents.length > 0 ? (
                          <div className="space-y-1.5 max-h-[120px] overflow-y-auto pr-1">
                            <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                              Sesi Terdaftar ({selectedDateEvents.length})
                            </p>
                            {selectedDateEvents.map((evt) => (
                              <div
                                key={evt.id}
                                className="bg-rose-50/40 border border-rose-100 p-2 rounded-lg text-xs font-semibold text-slate-800"
                              >
                                {evt.summary}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-slate-400 italic">
                            Belum ada sesi kelas terdaftar di Google Calendar.
                          </p>
                        )}
                      </div>

                      <div className="mt-5 pt-3 border-t border-rose-50 space-y-2.5">
                        <input
                          type="text"
                          placeholder="Catatan (opsional, misal: Buka Sabtu)"
                          value={overrideNote}
                          onChange={(e) => setOverrideNote(e.target.value)}
                          className="w-full bg-rose-50/30 border border-rose-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-rose-500"
                        />

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            disabled={isSavingOverride}
                            onClick={() => handleSetDateStatus(true)}
                            className="bg-red-600 text-white font-semibold py-2 px-3 rounded-lg hover:bg-red-700 transition text-xs flex items-center justify-center gap-1.5 disabled:opacity-50"
                          >
                            <CalendarX className="w-3.5 h-3.5" /> Set Libur
                          </button>
                          <button
                            type="button"
                            disabled={isSavingOverride}
                            onClick={() => handleSetDateStatus(false)}
                            className="bg-emerald-600 text-white font-semibold py-2 px-3 rounded-lg hover:bg-emerald-700 transition text-xs flex items-center justify-center gap-1.5 disabled:opacity-50"
                          >
                            <CalendarCheck className="w-3.5 h-3.5" /> Set Buka
                          </button>
                        </div>

                        {selectedDateOverride && (
                          <button
                            type="button"
                            onClick={() =>
                              handleDeleteDateOverride(selectedDateStr)
                            }
                            className="w-full text-center text-[11px] text-slate-500 hover:text-red-600 pt-1 font-medium"
                          >
                            Hapus Pengecualian (Kembalikan ke Default)
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-white border border-rose-100/80 rounded-3xl p-6 shadow-2xs">
                  <h3
                    className={`${playfair.className} text-base font-bold text-slate-900 mb-1`}
                  >
                    Daftar Semua Pengecualian Jadwal ({dateOverridesList.length}
                    )
                  </h3>
                  <p className="text-xs text-slate-500 mb-4">
                    Daftar hari yang disetel libur khusus atau dibuka mengajar
                    (termasuk hari Sabtu yang dibuka manual).
                  </p>

                  {dateOverridesList.length === 0 ? (
                    <div className="text-center py-6 bg-rose-50/30 rounded-xl border border-dashed border-rose-200 text-slate-400 text-xs">
                      Belum ada tanggal pengecualian disetel.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {dateOverridesList.map((item) => {
                        const dateObj = parseLocalDateTime(item.date);
                        const formattedDateStr = dateObj
                          ? dateObj.toLocaleDateString("id-ID", {
                              weekday: "short",
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })
                          : item.date;

                        return (
                          <div
                            key={item.id}
                            className="p-3.5 rounded-2xl border border-rose-100 flex items-center justify-between gap-3 bg-rose-50/30"
                          >
                            <div>
                              <div className="flex items-center gap-1.5 mb-0.5">
                                <span className="font-semibold text-xs text-slate-900">
                                  {formattedDateStr}
                                </span>
                                {item.isHoliday ? (
                                  <span className="text-[9px] bg-red-100 text-red-700 font-semibold px-2 py-0.5 rounded">
                                    Libur
                                  </span>
                                ) : (
                                  <span className="text-[9px] bg-emerald-100 text-emerald-800 font-semibold px-2 py-0.5 rounded">
                                    Buka
                                  </span>
                                )}
                              </div>
                              {item.note && (
                                <p className="text-[11px] text-slate-500 italic">
                                  "{item.note}"
                                </p>
                              )}
                            </div>
                            <button
                              onClick={() => handleDeleteDateOverride(item.id)}
                              className="p-1 text-slate-400 hover:text-red-600 rounded-lg hover:bg-rose-100/50 transition"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: TESTIMONIAL */}
        {activeTab === "testimonials" && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <div>
              <p className="text-rose-500 text-xs font-semibold uppercase tracking-wider mb-0.5">
                Interaksi Murid & Ulasan
              </p>
              <h2
                className={`${playfair.className} text-2xl font-bold text-slate-900`}
              >
                Kelola Testimonial ({testimonials.length})
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Ulasan baru berstatus{" "}
                <strong className="text-amber-600">Pending</strong>. Klik tombol{" "}
                <strong>Setujui</strong> agar ulasan tampil di website utama.
              </p>
            </div>

            {isLoadingTestimonials ? (
              <div className="flex justify-center py-12 text-rose-400">
                <Loader2 className="w-5 h-5 animate-spin" />
              </div>
            ) : testimonials.length === 0 ? (
              <div className="bg-white rounded-3xl p-8 text-center text-slate-400 border border-rose-100/80 text-xs">
                Belum ada testimonial masuk.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                {testimonials.map((item) => {
                  const isPending = item.status === "pending" || !item.status;
                  const colorStyle =
                    COLOR_OPTIONS[item.cardColor || "rose"] ||
                    COLOR_OPTIONS["rose"];

                  return (
                    <div
                      key={item.id}
                      className={`${colorStyle.bg} border-2 ${
                        isPending ? "border-amber-300" : colorStyle.border
                      } rounded-3xl p-5 shadow-sm relative flex flex-col justify-between overflow-hidden w-full`}
                    >
                      <div className="overflow-hidden">
                        <div className="flex justify-between items-start mb-3 pr-1">
                          <div className="overflow-hidden">
                            <h3
                              className={`${playfair.className} font-bold text-sm text-rose-950 truncate`}
                              title={item.name}
                            >
                              {item.name}
                            </h3>
                            <p className="text-[10px] text-slate-400">
                              {item.createdAt}
                            </p>
                          </div>
                          <span
                            className={`text-[9px] font-bold px-2.5 py-0.5 rounded-full uppercase shrink-0 ${
                              isPending
                                ? "bg-amber-100 text-amber-700"
                                : "bg-emerald-100 text-emerald-700"
                            }`}
                          >
                            {isPending ? "Pending" : "Approved"}
                          </span>
                        </div>

                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-0.5 text-amber-400">
                            {Array.from({ length: item.rating || 5 }).map(
                              (_, i) => (
                                <Star
                                  key={i}
                                  className="w-3.5 h-3.5 fill-amber-400 text-amber-400"
                                />
                              ),
                            )}
                          </div>
                          <div className="flex items-center gap-1">
                            {isPending && (
                              <button
                                onClick={() =>
                                  handleApproveTestimonial(item.id)
                                }
                                className="bg-emerald-600 text-white px-2.5 py-1 rounded-xl text-[10px] font-bold hover:bg-emerald-700 transition flex items-center gap-1 shadow-xs"
                              >
                                <Check className="w-3 h-3" /> Setujui
                              </button>
                            )}
                            <button
                              onClick={() => handleDeleteTestimonial(item.id)}
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-rose-50 transition"
                              title="Hapus"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="text-slate-700 text-xs leading-relaxed mb-4 whitespace-pre-line break-words overflow-hidden">
                          {renderContentWithMedia(item.content)}
                        </div>
                      </div>

                      <div className="space-y-3 pt-3 border-t border-slate-200/60">
                        {item.teacherReply ? (
                          <div className="bg-white/70 p-2.5 rounded-xl border border-rose-100 overflow-hidden">
                            <div className="flex justify-between items-center mb-0.5">
                              <span className="text-[10px] font-bold text-rose-600 flex items-center gap-1">
                                <Sparkles className="w-3 h-3 text-rose-500" />{" "}
                                Balasan Anda:
                              </span>
                              <button
                                onClick={() => {
                                  setReplyingTestiId(item.id);
                                  setReplyText(item.teacherReply || "");
                                }}
                                className="text-[10px] text-slate-400 hover:text-rose-600 underline font-medium"
                              >
                                Edit
                              </button>
                            </div>
                            <p className="text-[10px] text-slate-600 italic break-words">
                              "{item.teacherReply}"
                            </p>
                          </div>
                        ) : (
                          replyingTestiId !== item.id && (
                            <button
                              onClick={() => {
                                setReplyingTestiId(item.id);
                                setReplyText("");
                              }}
                              className="text-xs font-semibold text-rose-600 hover:text-rose-700 flex items-center gap-1.5"
                            >
                              <Edit3 className="w-3.5 h-3.5" /> Tulis Balasan
                            </button>
                          )
                        )}

                        {replyingTestiId === item.id && (
                          <div className="bg-white/90 p-3 rounded-2xl border border-rose-200 space-y-2">
                            <label className="block text-[10px] font-bold text-slate-800 uppercase">
                              Tulis Balasan Pengajar:
                            </label>
                            <textarea
                              rows={2}
                              value={replyText}
                              onChange={(e) => setReplyText(e.target.value)}
                              className="w-full bg-white border border-rose-200 rounded-xl p-2.5 text-xs focus:outline-none focus:ring-1 focus:ring-rose-500 break-words"
                            ></textarea>
                            <div className="flex gap-2 justify-end">
                              <button
                                type="button"
                                onClick={() => setReplyingTestiId(null)}
                                className="px-2.5 py-1 bg-white text-slate-600 border border-slate-200 rounded-lg text-[10px] font-semibold hover:bg-slate-50"
                              >
                                Batal
                              </button>
                              <button
                                type="button"
                                disabled={isSubmittingReply}
                                onClick={() => handleSaveReply(item.id)}
                                className="px-2.5 py-1 bg-rose-500 text-white rounded-lg text-[10px] font-semibold hover:bg-rose-600 flex items-center gap-1 shadow-2xs"
                              >
                                {isSubmittingReply ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <>
                                    <Send className="w-3 h-3" /> Kirim
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: KELOLA PROGRAM */}
        {activeTab === "services" && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <div className="flex justify-between items-center">
              <div>
                <p className="text-rose-500 text-xs font-semibold uppercase tracking-wider mb-0.5">
                  Katalog Paket
                </p>
                <h2
                  className={`${playfair.className} text-2xl font-bold text-slate-900`}
                >
                  Kelola Program Belajar
                </h2>
              </div>
              <button
                onClick={handleOpenAddService}
                className="bg-rose-500 text-white text-xs font-semibold px-4 py-2.5 rounded-xl hover:bg-rose-600 transition flex items-center gap-1.5 shadow-2xs"
              >
                <Plus className="w-4 h-4" /> Tambah Program
              </button>
            </div>

            {isLoadingServices ? (
              <div className="flex justify-center py-12 text-rose-400">
                <Loader2 className="w-5 h-5 animate-spin" />
              </div>
            ) : services.length === 0 ? (
              <div className="bg-white rounded-3xl p-8 text-center text-slate-400 border border-rose-100/80 text-xs">
                Belum ada program belajar.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {services.map((srv) => (
                  <div
                    key={srv.id}
                    className={`bg-white border-2 rounded-3xl p-6 shadow-sm flex flex-col justify-between relative overflow-hidden w-full ${
                      srv.isFeatured
                        ? "border-rose-300 ring-2 ring-rose-100 bg-rose-50/20"
                        : "border-rose-100"
                    }`}
                  >
                    <div className="overflow-hidden">
                      <div className="flex justify-between items-start mb-3">
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-md uppercase ${
                              srv.category === "online"
                                ? "bg-sky-50 text-sky-700"
                                : "bg-emerald-50 text-emerald-800"
                            }`}
                          >
                            {srv.category}
                          </span>
                          {srv.isFeatured && (
                            <span className="text-[10px] font-semibold bg-rose-500 text-white px-2 py-0.5 rounded-md flex items-center gap-1">
                              <Pin className="w-3 h-3 fill-white" />{" "}
                              {srv.badgeText || "Pinned"}
                            </span>
                          )}
                        </div>
                        <div className="flex gap-1">
                          <button
                            onClick={() => handleOpenEditService(srv)}
                            className="p-1.5 text-slate-400 hover:text-slate-900 rounded-lg hover:bg-rose-50 transition"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteService(srv.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-rose-50 transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="bg-rose-50 rounded-2xl flex flex-col items-center justify-center text-rose-400 p-3 text-center w-full h-24 mb-4 border border-rose-100">
                        <span className="font-bold text-2xl text-rose-600">
                          {srv.price}
                        </span>
                        <span className="text-[10px] font-bold text-slate-500 uppercase mt-1 tracking-wider">
                          {srv.duration}
                        </span>
                      </div>

                      <h3
                        className={`${playfair.className} font-bold text-lg text-rose-950 mb-1 truncate`}
                        title={srv.name}
                      >
                        {srv.name}
                      </h3>
                      <p className="text-xs text-slate-500 leading-relaxed font-medium mb-4 break-words">
                        Target:{" "}
                        <span className="text-slate-700">{srv.target}</span>
                      </p>
                      <p className="text-xs text-slate-600 leading-relaxed mb-6 border-t border-rose-100 pt-3 break-words overflow-hidden">
                        {srv.desc}
                      </p>
                    </div>

                    <div className="text-[11px] font-medium text-slate-400 border-t border-rose-100 pt-3">
                      Target:{" "}
                      <span className="text-slate-700 font-semibold">
                        {srv.target}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: KELOLA S&K */}
        {activeTab === "terms" && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <div className="flex justify-between items-center">
              <div>
                <p className="text-rose-500 text-xs font-semibold uppercase tracking-wider mb-0.5">
                  Ketentuan Layanan
                </p>
                <h2
                  className={`${playfair.className} text-2xl font-bold text-slate-900`}
                >
                  Kelola Syarat & Ketentuan (S&K)
                </h2>
              </div>
              <button
                onClick={handleOpenAddTerm}
                className="bg-rose-500 text-white text-xs font-semibold px-4 py-2.5 rounded-xl hover:bg-rose-600 transition flex items-center gap-1.5 shadow-2xs"
              >
                <Plus className="w-4 h-4" /> Tambah Poin S&K
              </button>
            </div>

            {isLoadingTerms ? (
              <div className="flex justify-center py-12 text-rose-400">
                <Loader2 className="w-5 h-5 animate-spin" />
              </div>
            ) : terms.length === 0 ? (
              <div className="bg-white rounded-3xl p-8 text-center text-slate-400 border border-rose-100/80 text-xs">
                Belum ada data S&K.
              </div>
            ) : (
              <div className="space-y-4">
                {terms.map((item) => (
                  <div
                    key={item.id}
                    className="bg-white border border-rose-100/80 rounded-3xl p-6 shadow-2xs flex flex-col gap-2"
                  >
                    <div className="flex justify-between items-start">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-500 flex items-center justify-center shrink-0">
                          {renderDynamicIcon(item.icon, "w-4 h-4")}
                        </div>
                        <h3
                          className={`${playfair.className} font-bold text-base text-slate-900`}
                        >
                          {item.title}
                        </h3>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => handleOpenEditTerm(item)}
                          className="p-1.5 text-slate-400 hover:text-slate-900 rounded-lg hover:bg-rose-50 transition"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteTerm(item.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-rose-50 transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed pl-10 break-words">
                      {item.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 6: KELOLA FAQ */}
        {activeTab === "faqs" && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <div className="flex justify-between items-center">
              <div>
                <p className="text-rose-500 text-xs font-semibold uppercase tracking-wider mb-0.5">
                  Pertanyaan Umum
                </p>
                <h2
                  className={`${playfair.className} text-2xl font-bold text-slate-900`}
                >
                  Kelola FAQ
                </h2>
              </div>
              <button
                onClick={handleOpenAddFaq}
                className="bg-rose-500 text-white text-xs font-semibold px-4 py-2.5 rounded-xl hover:bg-rose-600 transition flex items-center gap-1.5 shadow-2xs"
              >
                <Plus className="w-4 h-4" /> Tambah FAQ Baru
              </button>
            </div>

            {isLoadingFaqs ? (
              <div className="flex justify-center py-12 text-rose-400">
                <Loader2 className="w-5 h-5 animate-spin" />
              </div>
            ) : faqs.length === 0 ? (
              <div className="bg-white rounded-3xl p-8 text-center text-slate-400 border border-rose-100/80 text-xs">
                Belum ada FAQ.
              </div>
            ) : (
              <div className="space-y-4">
                {faqs.map((item) => (
                  <div
                    key={item.id}
                    className="bg-white border border-rose-100/80 rounded-3xl p-6 shadow-2xs flex flex-col gap-2"
                  >
                    <div className="flex justify-between items-start">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-500 flex items-center justify-center shrink-0">
                          {renderDynamicIcon(item.icon, "w-4 h-4")}
                        </div>
                        <h3
                          className={`${playfair.className} font-bold text-sm text-slate-900`}
                        >
                          Q: {item.q}
                        </h3>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => handleOpenEditFaq(item)}
                          className="p-1.5 text-slate-400 hover:text-slate-900 rounded-lg hover:bg-rose-50 transition"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteFaq(item.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-rose-50 transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed pl-10 break-words">
                      A: {item.a}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* MODAL FORM KEHADIRAN */}
      {isAttendanceModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-2xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 relative shadow-xl border border-rose-100">
            <button
              onClick={() => setIsAttendanceModalOpen(false)}
              className="absolute top-5 right-5 text-slate-400 hover:text-slate-900"
            >
              <X className="w-5 h-5" />
            </button>

            <h3
              className={`${playfair.className} text-xl font-bold text-slate-900 mb-5`}
            >
              {editingAttendanceId || editingCalendarEventId
                ? "Edit Catatan Kehadiran"
                : "Tambah Catatan Kehadiran"}
            </h3>

            <form
              onSubmit={handleSaveAttendance}
              className="space-y-3.5 text-xs"
            >
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nama Murid / Sesi
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Nadia"
                  value={attendanceForm.studentName}
                  onChange={(e) =>
                    setAttendanceForm({
                      ...attendanceForm,
                      studentName: e.target.value,
                    })
                  }
                  className="w-full bg-rose-50/30 border border-rose-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-1 focus:ring-rose-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Program / Kelas
                </label>
                <input
                  type="text"
                  required
                  list="service-options-list"
                  placeholder="Contoh: Private Conversation"
                  value={attendanceForm.serviceName}
                  onChange={(e) =>
                    setAttendanceForm({
                      ...attendanceForm,
                      serviceName: e.target.value,
                    })
                  }
                  className="w-full bg-rose-50/30 border border-rose-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-1 focus:ring-rose-500"
                />
                <datalist id="service-options-list">
                  {services.map((srv) => (
                    <option key={srv.id} value={srv.name} />
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Tanggal
                  </label>
                  <input
                    type="date"
                    required
                    value={attendanceForm.date}
                    onChange={(e) =>
                      setAttendanceForm({
                        ...attendanceForm,
                        date: e.target.value,
                      })
                    }
                    className="w-full bg-rose-50/30 border border-rose-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-1 focus:ring-rose-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Jam Mulai
                  </label>
                  <input
                    type="time"
                    value={attendanceForm.time}
                    onChange={(e) =>
                      setAttendanceForm({
                        ...attendanceForm,
                        time: e.target.value,
                      })
                    }
                    className="w-full bg-rose-50/30 border border-rose-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-1 focus:ring-rose-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Durasi (Menit)
                  </label>
                  <input
                    type="number"
                    min="15"
                    step="15"
                    required
                    value={attendanceForm.durationMinutes}
                    onChange={(e) =>
                      setAttendanceForm({
                        ...attendanceForm,
                        durationMinutes: e.target.value,
                      })
                    }
                    className="w-full bg-rose-50/30 border border-rose-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-1 focus:ring-rose-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Status Sesi
                  </label>
                  <select
                    value={attendanceForm.status}
                    onChange={(e) =>
                      setAttendanceForm({
                        ...attendanceForm,
                        status: e.target.value as
                          | "completed"
                          | "rescheduled"
                          | "absent",
                      })
                    }
                    className="w-full bg-rose-50/30 border border-rose-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-1 focus:ring-rose-500 font-medium"
                  >
                    <option value="completed">Completed</option>
                    <option value="rescheduled">Rescheduled</option>
                    <option value="absent">Absent</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Catatan (Opsional)
                </label>
                <input
                  type="text"
                  placeholder="Materi yang dibahas atau catatan kehadiran"
                  value={attendanceForm.notes}
                  onChange={(e) =>
                    setAttendanceForm({
                      ...attendanceForm,
                      notes: e.target.value,
                    })
                  }
                  className="w-full bg-rose-50/30 border border-rose-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-1 focus:ring-rose-500"
                />
              </div>

              <button
                type="submit"
                className="w-full bg-rose-500 text-white font-semibold py-3 rounded-xl hover:bg-rose-600 transition shadow-2xs mt-2 text-xs"
              >
                Simpan Kehadiran
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL FORM PROGRAM */}
      {isServiceModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-2xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 relative shadow-xl border border-rose-100">
            <button
              onClick={() => setIsServiceModalOpen(false)}
              className="absolute top-5 right-5 text-slate-400 hover:text-slate-900"
            >
              <X className="w-5 h-5" />
            </button>

            <h3
              className={`${playfair.className} text-xl font-bold text-slate-900 mb-5`}
            >
              {editingServiceId
                ? "Edit Program Belajar"
                : "Tambah Program Baru"}
            </h3>

            <form onSubmit={handleSaveService} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Kategori
                </label>
                <select
                  value={serviceForm.category}
                  onChange={(e) =>
                    setServiceForm({
                      ...serviceForm,
                      category: e.target.value as "online" | "offline",
                    })
                  }
                  className="w-full bg-rose-50/30 border border-rose-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-1 focus:ring-rose-500 font-medium"
                >
                  <option value="online">Online</option>
                  <option value="offline">Offline</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nama Program
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Basic English Kids"
                  value={serviceForm.name}
                  onChange={(e) =>
                    setServiceForm({ ...serviceForm, name: e.target.value })
                  }
                  className="w-full bg-rose-50/30 border border-rose-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-1 focus:ring-rose-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Harga
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: 65000"
                    value={serviceForm.price}
                    onChange={(e) => {
                      const formatted = formatRupiah(e.target.value);
                      setServiceForm({ ...serviceForm, price: formatted });
                    }}
                    className="w-full bg-rose-50/30 border border-rose-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-1 focus:ring-rose-500 font-medium"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Durasi
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min="1"
                      required
                      placeholder="60"
                      value={durationNum}
                      onChange={(e) => setDurationNum(e.target.value)}
                      className="w-1/2 bg-rose-50/30 border border-rose-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-1 focus:ring-rose-500 font-medium"
                    />
                    <select
                      value={durationUnit}
                      onChange={(e) => setDurationUnit(e.target.value)}
                      className="w-1/2 bg-rose-50/30 border border-rose-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-1 focus:ring-rose-500 font-medium"
                    >
                      <option value="Menit">Menit</option>
                      <option value="Sesi">Sesi</option>
                      <option value="Jam">Jam</option>
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Target Murid
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Anak SD (7–12 Tahun)"
                  value={serviceForm.target}
                  onChange={(e) =>
                    setServiceForm({ ...serviceForm, target: e.target.value })
                  }
                  className="w-full bg-rose-50/30 border border-rose-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-1 focus:ring-rose-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Deskripsi Singkat
                </label>
                <textarea
                  rows={2}
                  required
                  placeholder="Penjelasan singkat materi..."
                  value={serviceForm.desc}
                  onChange={(e) =>
                    setServiceForm({ ...serviceForm, desc: e.target.value })
                  }
                  className="w-full bg-rose-50/30 border border-rose-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-1 focus:ring-rose-500 break-words"
                ></textarea>
              </div>

              <div className="p-3.5 bg-rose-50/30 border border-rose-200 rounded-2xl space-y-2.5">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={serviceForm.isFeatured}
                    onChange={(e) =>
                      setServiceForm({
                        ...serviceForm,
                        isFeatured: e.target.checked,
                      })
                    }
                    className="w-4 h-4 text-rose-500 rounded border-slate-300 focus:ring-rose-500 cursor-pointer"
                  />
                  <span className="font-semibold text-slate-900">
                    Pin / Highlight Program Ini
                  </span>
                </label>

                {serviceForm.isFeatured && (
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      Label Badge (Custom)
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: Best Price, Terfavorit, Best Value"
                      value={serviceForm.badgeText}
                      onChange={(e) =>
                        setServiceForm({
                          ...serviceForm,
                          badgeText: e.target.value,
                        })
                      }
                      className="w-full bg-white border border-rose-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-1 focus:ring-rose-500 font-medium"
                    />
                  </div>
                )}
              </div>

              <button
                type="submit"
                className="w-full bg-rose-500 text-white font-semibold py-3 rounded-xl hover:bg-rose-600 transition shadow-2xs mt-2 text-xs"
              >
                Simpan Program
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL FORM S&K */}
      {isTermModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-2xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 relative shadow-xl border border-rose-100">
            <button
              onClick={() => setIsTermModalOpen(false)}
              className="absolute top-5 right-5 text-slate-400 hover:text-slate-900"
            >
              <X className="w-5 h-5" />
            </button>

            <h3
              className={`${playfair.className} text-xl font-bold text-slate-900 mb-5`}
            >
              {editingTermId ? "Edit Poin S&K" : "Tambah Poin S&K Baru"}
            </h3>

            <form onSubmit={handleSaveTerm} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Pilih Ikon
                </label>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-500 flex items-center justify-center border border-rose-200 shrink-0">
                    {renderDynamicIcon(termForm.icon, "w-5 h-5")}
                  </div>
                  <select
                    value={termForm.icon}
                    onChange={(e) =>
                      setTermForm({ ...termForm, icon: e.target.value })
                    }
                    className="w-full bg-rose-50/30 border border-rose-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-1 focus:ring-rose-500 font-medium"
                  >
                    {AVAILABLE_ICONS.map((ic) => (
                      <option key={ic.name} value={ic.name}>
                        {ic.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Judul S&K
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: 1. Ketentuan Sesi & Kehadiran"
                  value={termForm.title}
                  onChange={(e) =>
                    setTermForm({ ...termForm, title: e.target.value })
                  }
                  className="w-full bg-rose-50/30 border border-rose-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-1 focus:ring-rose-500 font-medium"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Isi / Detail Ketentuan
                </label>
                <textarea
                  rows={4}
                  required
                  placeholder="Tuliskan penjelasan detail..."
                  value={termForm.content}
                  onChange={(e) =>
                    setTermForm({ ...termForm, content: e.target.value })
                  }
                  className="w-full bg-rose-50/30 border border-rose-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-1 focus:ring-rose-500 break-words"
                ></textarea>
              </div>

              <button
                type="submit"
                className="w-full bg-rose-500 text-white font-semibold py-3 rounded-xl hover:bg-rose-600 transition shadow-2xs mt-2 text-xs"
              >
                Simpan S&K
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL FORM FAQ */}
      {isFaqModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-2xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 relative shadow-xl border border-rose-100">
            <button
              onClick={() => setIsFaqModalOpen(false)}
              className="absolute top-5 right-5 text-slate-400 hover:text-slate-900"
            >
              <X className="w-5 h-5" />
            </button>

            <h3
              className={`${playfair.className} text-xl font-bold text-slate-900 mb-5`}
            >
              {editingFaqId ? "Edit Pertanyaan FAQ" : "Tambah FAQ Baru"}
            </h3>

            <form onSubmit={handleSaveFaq} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Pilih Ikon
                </label>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-500 flex items-center justify-center border border-rose-200 shrink-0">
                    {renderDynamicIcon(faqForm.icon, "w-5 h-5")}
                  </div>
                  <select
                    value={faqForm.icon}
                    onChange={(e) =>
                      setFaqForm({ ...faqForm, icon: e.target.value })
                    }
                    className="w-full bg-rose-50/30 border border-rose-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-1 focus:ring-rose-500 font-medium"
                  >
                    {AVAILABLE_ICONS.map((ic) => (
                      <option key={ic.name} value={ic.name}>
                        {ic.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Pertanyaan (Q)
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Bagaimana cara mendaftar kelas?"
                  value={faqForm.q}
                  onChange={(e) =>
                    setFaqForm({ ...faqForm, q: e.target.value })
                  }
                  className="w-full bg-rose-50/30 border border-rose-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-1 focus:ring-rose-500 font-medium"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Jawaban (A)
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Tuliskan jawaban yang jelas..."
                  value={faqForm.a}
                  onChange={(e) =>
                    setFaqForm({ ...faqForm, a: e.target.value })
                  }
                  className="w-full bg-rose-50/30 border border-rose-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-1 focus:ring-rose-500 break-words"
                ></textarea>
              </div>

              <button
                type="submit"
                className="w-full bg-rose-500 text-white font-semibold py-3 rounded-xl hover:bg-rose-600 transition shadow-2xs mt-2 text-xs"
              >
                Simpan FAQ
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
