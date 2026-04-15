import { useState, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useRoute } from "wouter";
import { format, isBefore, startOfDay, addDays, getMonth, getYear, getDaysInMonth, startOfMonth } from "date-fns";
import { ptBR } from "date-fns/locale";
import { buildWhatsAppLink, buildBookingReceivedMessage } from "@/utils/whatsapp";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  CalendarIcon,
  Phone,
  Sun,
  Moon,
  Scissors,
  User,
} from "lucide-react";

// Types
interface Tenant {
  id: string;
  name: string;
  slug: string;
  active: boolean;
  maxBookingDaysAhead: number;
  timezone: string;
}

interface Service {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  price: string;
  category: string | null;
}

interface Professional {
  id: string;
  name: string;
  specialties: string[];
  bio: string | null;
  avatarUrl: string | null;
  workingDays: string[];
}

interface ClientInfo {
  name: string;
  phone: string;
  email: string;
}

type Step = 1 | 2 | 3 | 4 | 5;

// Helpers
function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}min` : `${h}h`;
}

function formatPrice(price: string): string {
  return Number(price).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatFullDate(date: Date): string {
  return format(date, "EEEE, dd 'de' MMMM 'de' yyyy", { locale: ptBR });
}

function formatPhoneInput(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase();
}

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options?.headers ?? {}) },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error ?? "Erro na requisição");
  }
  return res.json() as Promise<T>;
}

// Step indicator with connecting lines + numbers
const STEP_LABELS = ["Dados", "Serviço", "Profissional", "Resumo"];

function StepIndicator({ current, total }: { current: Step; total: number }) {
  return (
    <div className="flex items-center justify-center mb-6 px-2">
      {Array.from({ length: total }, (_, i) => i + 1).map((s, idx) => {
        const done = s < current;
        const active = s === current;
        return (
          <div key={s} className="flex items-center">
            {/* Dot + label */}
            <div className="flex flex-col items-center gap-1">
              <div
                className={cn(
                  "w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 border-2",
                  done
                    ? "bg-[#2D5A3D] border-[#2D5A3D] text-white"
                    : active
                    ? "bg-[#C9A84C] border-[#C9A84C] text-[#1A1A1A]"
                    : "bg-transparent border-muted text-muted-foreground"
                )}
              >
                {done ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <span>{s}</span>
                )}
              </div>
              <span
                className={cn(
                  "text-[9px] font-medium tracking-wide uppercase hidden sm:block transition-colors",
                  active ? "text-[#C9A84C]" : done ? "text-[#2D5A3D]" : "text-muted-foreground/50"
                )}
              >
                {STEP_LABELS[idx]}
              </span>
            </div>
            {/* Connector line */}
            {idx < total - 1 && (
              <div
                className={cn(
                  "h-0.5 flex-1 mx-1 min-w-[12px] max-w-[32px] transition-all duration-500",
                  s < current ? "bg-[#2D5A3D]" : "bg-muted"
                )}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

// Full-width custom calendar grid
const WEEKDAY_LABELS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function CalendarGrid({
  selected,
  onSelect,
  isDisabled,
  minDate,
  maxDate,
  isDark,
}: {
  selected: Date | undefined;
  onSelect: (d: Date) => void;
  isDisabled: (d: Date) => boolean;
  minDate: Date;
  maxDate: Date;
  isDark?: boolean;
}) {
  const today = startOfDay(new Date());
  const [viewMonth, setViewMonth] = useState(() => getMonth(selected ?? today));
  const [viewYear, setViewYear] = useState(() => getYear(selected ?? today));

  const firstDay = startOfMonth(new Date(viewYear, viewMonth, 1));
  const daysInMonth = getDaysInMonth(new Date(viewYear, viewMonth, 1));
  const startPad = firstDay.getDay(); // 0=Sun

  const cells: (Date | null)[] = [
    ...Array(startPad).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(viewYear, viewMonth, i + 1)),
  ];

  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1); }
    else setViewMonth(m => m - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1); }
    else setViewMonth(m => m + 1);
  };

  const bg = isDark ? "bg-[#1E2E25]" : "bg-white";
  const textMuted = isDark ? "text-white/40" : "text-[#2C2C2C]/40";
  const textBase = isDark ? "text-white" : "text-[#2C2C2C]";
  const borderColor = isDark ? "border-white/10" : "border-[#2D5A3D]/20";

  return (
    <div className={`rounded-xl border ${borderColor} ${bg} p-3 w-full`}>
      {/* Month nav */}
      <div className="flex items-center justify-between mb-3">
        <button onClick={prevMonth} className={`p-1.5 rounded-lg hover:bg-[#2D5A3D]/10 ${textBase}`}>
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className={`text-sm font-semibold capitalize ${textBase}`}>
          {format(new Date(viewYear, viewMonth, 1), "MMMM yyyy", { locale: ptBR })}
        </span>
        <button onClick={nextMonth} className={`p-1.5 rounded-lg hover:bg-[#2D5A3D]/10 ${textBase}`}>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 mb-1">
        {WEEKDAY_LABELS.map((d) => (
          <div key={d} className={`text-center text-[11px] font-semibold uppercase tracking-wide ${textMuted} py-1`}>
            {d}
          </div>
        ))}
      </div>

      {/* Day cells */}
      <div className="grid grid-cols-7 gap-0.5">
        {cells.map((date, idx) => {
          if (!date) return <div key={`pad-${idx}`} />;
          const isSelected = selected && format(date, "yyyy-MM-dd") === format(selected, "yyyy-MM-dd");
          const isToday = format(date, "yyyy-MM-dd") === format(today, "yyyy-MM-dd");
          const disabled = isDisabled(date) || isBefore(date, minDate) || isBefore(maxDate, date);
          return (
            <button
              key={format(date, "yyyy-MM-dd")}
              disabled={disabled}
              onClick={() => onSelect(date)}
              className={cn(
                "aspect-square w-full rounded-lg text-sm font-medium flex items-center justify-center transition-all",
                disabled && `${textMuted} cursor-not-allowed opacity-40`,
                !disabled && isSelected && "bg-[#2D5A3D] text-white",
                !disabled && !isSelected && isToday && "border border-[#C9A84C] text-[#2D5A3D]",
                !disabled && !isSelected && !isToday && `${textBase} hover:bg-[#2D5A3D]/10`
              )}
            >
              {date.getDate()}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// Avatar component
function ProfessionalAvatar({ professional }: { professional: Professional }) {
  if (professional.avatarUrl) {
    return (
      <img
        src={professional.avatarUrl}
        alt={professional.name}
        className="w-16 h-16 rounded-full object-cover border-2 border-[#2D5A3D]/20"
      />
    );
  }
  return (
    <div className="w-16 h-16 rounded-full bg-[#2D5A3D] flex items-center justify-center text-white font-semibold text-xl">
      {getInitials(professional.name)}
    </div>
  );
}

// Step transition variants
const stepVariants = {
  enter: (dir: number) => ({ x: dir > 0 ? 60 : -60, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (dir: number) => ({ x: dir > 0 ? -60 : 60, opacity: 0 }),
};

export default function BookPage() {
  const [, params] = useRoute("/book/:slug");
  const slug = params?.slug ?? "atrevida-studio";

  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [inactive, setInactive] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Dark mode toggle (page-level, not auth-gated)
  const [isDark, setIsDark] = useState(false);

  // Booking state
  const [step, setStep] = useState<Step>(1);
  const [dir, setDir] = useState(1);
  const [client, setClient] = useState<ClientInfo>({ name: "", phone: "", email: "" });
  const [clientErrors, setClientErrors] = useState<{ name?: string; phone?: string }>({});
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date>(() => startOfDay(new Date()));
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [showCalendar, setShowCalendar] = useState(false);
  // Per-professional slot map for step 3
  const [professionalSlots, setProfessionalSlots] = useState<Record<string, string[]>>({});
  const [loadingSlots, setLoadingSlots] = useState(false);
  // Manual time input per professional
  const [manualTimeInputs, setManualTimeInputs] = useState<Record<string, string>>({});
  const [selectedProfessional, setSelectedProfessional] = useState<Professional | null>(null);
  const [availableProfessionals, setAvailableProfessionals] = useState<Professional[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [createdAppointment, setCreatedAppointment] = useState<{
    serviceName: string;
    professionalName: string;
    date: string;
    time: string;
    price: string;
  } | null>(null);

  // Load tenant data (also loads the full professionals list)
  useEffect(() => {
    apiFetch<{ tenant: Tenant; services: Service[]; professionals: Professional[] }>(
      `/api/public/booking/${slug}`
    )
      .then((data) => {
        if (!data.tenant.active) {
          setInactive(true);
        } else {
          setTenant(data.tenant);
          setServices(data.services.filter((s) => s.durationMinutes > 0));
          // Pre-load the full professionals list so step 3 doesn't need a second round-trip
          setAvailableProfessionals(data.professionals ?? []);
        }
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [slug]);

  // When entering step 3 or when date changes while in step 3: load slots per professional
  useEffect(() => {
    if (step !== 3 || !selectedService || !tenant || availableProfessionals.length === 0) return;
    const dateStr = format(selectedDate, "yyyy-MM-dd");
    setLoadingSlots(true);
    setProfessionalSlots({});
    setSelectedTime(null);
    setSelectedProfessional(null);

    Promise.all(
      availableProfessionals.map((p) =>
        apiFetch<{ slots: string[] }>(
          `/api/public/booking/${slug}/slots?serviceId=${selectedService.id}&date=${dateStr}&professionalId=${p.id}`
        )
          .then((d) => ({ id: p.id, slots: d.slots }))
          .catch(() => ({ id: p.id, slots: [] }))
      )
    )
      .then((results) => {
        const map: Record<string, string[]> = {};
        results.forEach(({ id, slots }) => { map[id] = slots; });
        setProfessionalSlots(map);
      })
      .catch(() => {})
      .finally(() => setLoadingSlots(false));
  }, [step, selectedDate, selectedService, tenant, slug, availableProfessionals]);

  // Timezone-aware "now" helper: given tenant timezone (UTC-3 etc), compute current time in minutes
  const nowInTenantMinutes = useMemo(() => {
    const tz = tenant?.timezone ?? "UTC-3";
    const offsetStr = tz.replace("UTC", ""); // e.g. "-3"
    const offset = parseFloat(offsetStr); // e.g. -3
    const utcMs = Date.now();
    const localMs = utcMs + offset * 3600000;
    const localDate = new Date(localMs);
    return localDate.getUTCHours() * 60 + localDate.getUTCMinutes();
  }, [tenant?.timezone]);

  const goTo = useCallback(
    (next: Step) => {
      setDir(next > step ? 1 : -1);
      setStep(next);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [step]
  );

  // Validate client form
  const validateClient = () => {
    const errors: { name?: string; phone?: string } = {};
    if (!client.name.trim()) errors.name = "Nome é obrigatório";
    const digits = client.phone.replace(/\D/g, "");
    if (digits.length < 10) errors.phone = "Telefone inválido";
    setClientErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Select a professional's time slot and go to summary
  const handleProfessionalSlotSelect = useCallback(
    (prof: Professional, time: string) => {
      setSelectedProfessional(prof);
      setSelectedTime(time);
      goTo(4);
    },
    [goTo]
  );

  // Handle manual time input submission for a professional
  const handleManualTimeSubmit = useCallback(
    (prof: Professional) => {
      const raw = (manualTimeInputs[prof.id] ?? "").trim();
      if (!raw.match(/^\d{1,2}:\d{2}$/)) return;
      const [h, m] = raw.split(":").map(Number);
      if (h < 0 || h > 23 || m < 0 || m > 59) return;
      const normalized = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
      handleProfessionalSlotSelect(prof, normalized);
    },
    [manualTimeInputs, handleProfessionalSlotSelect]
  );

  // Create appointment — show success screen first, open WhatsApp in background
  const handleConfirm = async () => {
    if (!tenant || !selectedService || !selectedDate || !selectedTime || !selectedProfessional) return;
    setSubmitting(true);
    try {
      const [h, m] = selectedTime.split(":").map(Number);
      const dt = new Date(selectedDate);
      dt.setHours(h, m, 0, 0);

      await apiFetch(`/api/public/booking/${slug}/appointments`, {
        method: "POST",
        body: JSON.stringify({
          clientName: client.name,
          clientPhone: client.phone,
          clientEmail: client.email || undefined,
          serviceId: selectedService.id,
          professionalId: selectedProfessional.id,
          scheduledAt: dt.toISOString(),
        }),
      });

      const formattedPrice = formatPrice(selectedService.price);

      setCreatedAppointment({
        serviceName: selectedService.name,
        professionalName: selectedProfessional.name,
        date: formatFullDate(selectedDate),
        time: selectedTime,
        price: formattedPrice,
      });

      // Show success screen FIRST
      goTo(5);

      // Then open WhatsApp in a background tab without redirecting
      const firstName = client.name.split(" ")[0];
      const waMsg = buildBookingReceivedMessage({
        firstName,
        serviceName: selectedService.name,
        professionalName: selectedProfessional.name,
        fullDate: formatFullDate(selectedDate),
        time: selectedTime,
        price: formattedPrice,
      });
      const waUrl = buildWhatsAppLink(client.phone, waMsg);
      const a = document.createElement("a");
      a.href = waUrl;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch {
      // Show error quietly
    } finally {
      setSubmitting(false);
    }
  };

  // Reset flow
  const handleReset = () => {
    setStep(1);
    setDir(1);
    setClient({ name: "", phone: "", email: "" });
    setClientErrors({});
    setSelectedService(null);
    setSelectedDate(startOfDay(new Date()));
    setSelectedTime(null);
    setShowCalendar(false);
    setProfessionalSlots({});
    setManualTimeInputs({});
    setSelectedProfessional(null);
    setAvailableProfessionals([]);
    setCreatedAppointment(null);
    window.scrollTo({ top: 0 });
  };

  // Disable dates: past + beyond maxBookingDaysAhead
  const maxDate = tenant ? addDays(startOfDay(new Date()), tenant.maxBookingDaysAhead) : addDays(startOfDay(new Date()), 30);
  const isDisabledDate = (date: Date) => {
    return (
      isBefore(date, startOfDay(new Date())) ||
      !isBefore(date, addDays(maxDate, 1))
    );
  };

  // Inactive tenant
  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAFAFA] flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-4 border-[#2D5A3D] border-t-transparent animate-spin" />
      </div>
    );
  }

  if (inactive || !tenant) {
    return (
      <div className="min-h-screen bg-[#FAFAFA] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-full bg-[#2D5A3D]/10 flex items-center justify-center mb-6">
          <Scissors className="w-8 h-8 text-[#2D5A3D]" />
        </div>
        <h1 className="font-serif text-2xl text-[#2D5A3D] mb-3">Atrevida Studio C&R</h1>
        <div className="w-12 h-0.5 bg-[#C9A84C] mx-auto mb-6" />
        <p className="text-[#2C2C2C]/70 max-w-sm leading-relaxed">
          Este sistema de agendamento está temporariamente indisponível. Entre em contato diretamente com o salão.
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#FAFAFA] flex items-center justify-center p-6">
        <p className="text-[#2C2C2C]/70 text-center">{error}</p>
      </div>
    );
  }

  const totalSteps = 4; // 4 indicator steps (5 is success, no indicator)
  const showIndicatorStep: Step = step === 5 ? 4 : (step as Step);

  const pageBg = isDark ? "bg-[#1A1A1A]" : "bg-[#FAFAFA]";
  const cardBg = isDark ? "bg-[#1E2E25]" : "bg-white";
  const textPrimary = isDark ? "text-white" : "text-[#2C2C2C]";
  const textMuted = isDark ? "text-white/60" : "text-[#2C2C2C]/60";
  const inputClass = isDark
    ? "text-base h-12 border-white/20 focus-visible:ring-[#7CB87A] text-white bg-[#1E2E25] placeholder:text-white/30"
    : "text-base h-12 border-[#2D5A3D]/30 focus-visible:ring-[#2D5A3D] text-[#2C2C2C] bg-white placeholder:text-[#2C2C2C]/40";

  return (
    <div className={`min-h-screen ${pageBg} flex flex-col transition-colors duration-300`}>
      {/* Header */}
      <div className="bg-[#2D5A3D] py-6 px-6 flex items-center justify-between">
        <div className="flex-1 text-center">
          <h1 className="font-serif text-3xl text-[#C9A84C] tracking-wide">Atrevida Studio C&R</h1>
          <div className="w-24 h-0.5 bg-[#C9A84C]/60 mx-auto mt-2" />
          <p className="text-white/70 text-sm mt-1">Florianópolis — SC</p>
        </div>
        {/* Dark mode toggle */}
        <button
          onClick={() => setIsDark((d) => !d)}
          className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors ml-3 flex-shrink-0"
          aria-label={isDark ? "Modo claro" : "Modo escuro"}
        >
          {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
        </button>
      </div>

      {/* Main content */}
      <div className="flex-1 max-w-lg mx-auto w-full px-4 py-6">
        {step < 5 && <StepIndicator current={showIndicatorStep} total={totalSteps} />}

        <AnimatePresence mode="wait" custom={dir}>
          <motion.div
            key={step}
            custom={dir}
            variants={stepVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.2, ease: "easeOut" }}
          >
            {/* ── STEP 1: Client Info ── */}
            {step === 1 && (
              <div>
                <h2 className="font-serif text-2xl text-[#2D5A3D] text-center mb-1">
                  Olá! Vamos agendar seu horário
                </h2>
                <p className={`${textMuted} text-center text-sm mb-6`}>
                  Preencha seus dados para continuar
                </p>

                <div className="space-y-4">
                  <div>
                    <label className={`block text-sm font-medium ${textPrimary} mb-1`}>
                      Nome completo <span className="text-rose-500">*</span>
                    </label>
                    <Input
                      value={client.name}
                      onChange={(e) => {
                        setClient((c) => ({ ...c, name: e.target.value }));
                        if (clientErrors.name) setClientErrors((e) => ({ ...e, name: undefined }));
                      }}
                      placeholder="Seu nome completo"
                      className={inputClass}
                    />
                    {clientErrors.name && (
                      <p className="text-rose-500 text-xs mt-1">{clientErrors.name}</p>
                    )}
                  </div>

                  <div>
                    <label className={`block text-sm font-medium ${textPrimary} mb-1`}>
                      Telefone / WhatsApp <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#2D5A3D]/50" />
                      <Input
                        value={client.phone}
                        onChange={(e) => {
                          setClient((c) => ({ ...c, phone: formatPhoneInput(e.target.value) }));
                          if (clientErrors.phone)
                            setClientErrors((e) => ({ ...e, phone: undefined }));
                        }}
                        placeholder="(48) 99999-0000"
                        type="tel"
                        className={`${inputClass} pl-9`}
                        maxLength={15}
                      />
                    </div>
                    {clientErrors.phone && (
                      <p className="text-rose-500 text-xs mt-1">{clientErrors.phone}</p>
                    )}
                  </div>

                  <div>
                    <label className={`block text-sm font-medium ${textPrimary} mb-1`}>
                      E-mail{" "}
                      <span className={`${textMuted} font-normal`}>(opcional)</span>
                    </label>
                    <Input
                      value={client.email}
                      onChange={(e) => setClient((c) => ({ ...c, email: e.target.value }))}
                      placeholder="seu@email.com"
                      type="email"
                      className={inputClass}
                    />
                  </div>
                </div>

                <p className={`${textMuted} text-xs text-center mt-4 opacity-60`}>
                  Seus dados são usados apenas para o agendamento.
                </p>

                <Button
                  className="w-full mt-6 h-12 bg-[#2D5A3D] hover:bg-[#2D5A3D]/90 text-white text-base font-medium"
                  onClick={() => {
                    if (validateClient()) goTo(2);
                  }}
                >
                  Continuar
                </Button>
              </div>
            )}

            {/* ── STEP 2: Service Selection ── */}
            {step === 2 && (
              <div>
                <button
                  onClick={() => goTo(1)}
                  className="flex items-center gap-1 text-[#2D5A3D] text-sm mb-4 hover:opacity-70"
                >
                  <ChevronLeft className="w-4 h-4" /> Voltar
                </button>

                <h2 className="font-serif text-2xl text-[#2D5A3D] mb-1">Escolha o serviço</h2>
                <p className={`${textMuted} text-sm mb-5`}>
                  Selecione o serviço que deseja agendar
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {services.map((service) => {
                    const selected = selectedService?.id === service.id;
                    return (
                      <button
                        key={service.id}
                        onClick={() => setSelectedService(service)}
                        className={cn(
                          "relative text-left p-4 rounded-xl border-2 transition-all duration-200",
                          selected
                            ? `border-[#2D5A3D] ${isDark ? "bg-[#2D5A3D]/20" : "bg-[#2D5A3D]/5"} shadow-sm`
                            : `${isDark ? "border-white/15 bg-[#1E2E25]" : "border-[#2D5A3D]/20 bg-white"} hover:border-[#2D5A3D]/50 hover:shadow-sm`
                        )}
                      >
                        {selected && (
                          <div className="absolute top-3 right-3 w-5 h-5 rounded-full bg-[#C9A84C] flex items-center justify-center">
                            <Check className="w-3 h-3 text-white" />
                          </div>
                        )}
                        {service.category && (
                          <Badge
                            variant="secondary"
                            className="text-[10px] mb-2 bg-[#2D5A3D]/10 text-[#2D5A3D] border-0"
                          >
                            {service.category}
                          </Badge>
                        )}
                        <p className={`font-semibold ${textPrimary} pr-6`}>{service.name}</p>
                        {service.description && (
                          <p className={`${textMuted} text-xs mt-1 line-clamp-2`}>
                            {service.description}
                          </p>
                        )}
                        <div className="flex items-center gap-3 mt-2">
                          <span className={`flex items-center gap-1 ${textMuted} text-xs`}>
                            <Clock className="w-3 h-3" />
                            {formatDuration(service.durationMinutes)}
                          </span>
                          <span className="text-[#2D5A3D] font-semibold text-sm">
                            {formatPrice(service.price)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <Button
                  className="w-full mt-6 h-12 bg-[#2D5A3D] hover:bg-[#2D5A3D]/90 text-white text-base"
                  disabled={!selectedService}
                  onClick={() => goTo(3)}
                >
                  Continuar
                </Button>
              </div>
            )}

            {/* ── STEP 3: Professional + Time (default today, optional date picker) ── */}
            {step === 3 && (
              <div>
                <button
                  onClick={() => goTo(2)}
                  className={`flex items-center gap-1 text-[#2D5A3D] text-sm mb-4 hover:opacity-70`}
                >
                  <ChevronLeft className="w-4 h-4" /> Voltar
                </button>

                <h2 className={`font-serif text-2xl text-[#2D5A3D] mb-1`}>
                  Escolha a profissional
                </h2>
                <p className={`${textMuted} text-sm mb-4`}>
                  Selecione um horário disponível para hoje ou outro dia
                </p>

                {/* Date selector bar */}
                <div className={`flex items-center justify-between mb-4 p-3 rounded-xl ${cardBg} border ${isDark ? "border-white/10" : "border-[#2D5A3D]/15"}`}>
                  <div className="flex items-center gap-2">
                    <CalendarIcon className="w-4 h-4 text-[#2D5A3D]" />
                    <span className={`text-sm font-medium capitalize ${textPrimary}`}>
                      {format(selectedDate, "dd 'de' MMMM", { locale: ptBR })}
                    </span>
                    {format(selectedDate, "yyyy-MM-dd") === format(new Date(), "yyyy-MM-dd") && (
                      <Badge className="text-[10px] bg-[#C9A84C]/20 text-[#C9A84C] border-0 font-semibold">
                        Hoje
                      </Badge>
                    )}
                  </div>
                  <button
                    onClick={() => setShowCalendar((v) => !v)}
                    className="text-xs text-[#2D5A3D] font-medium hover:opacity-70 transition-opacity"
                  >
                    {showCalendar ? "Fechar" : "Outro dia"}
                  </button>
                </div>

                {/* Inline calendar */}
                {showCalendar && (
                  <div className="mb-5">
                    <CalendarGrid
                      selected={selectedDate}
                      onSelect={(d) => {
                        setSelectedDate(d);
                        setShowCalendar(false);
                      }}
                      isDisabled={isDisabledDate}
                      minDate={startOfDay(new Date())}
                      maxDate={maxDate}
                      isDark={isDark}
                    />
                  </div>
                )}

                {/* Professional cards with their slots */}
                {loadingSlots ? (
                  <div className="flex justify-center py-10">
                    <div className="w-7 h-7 rounded-full border-[3px] border-[#2D5A3D] border-t-transparent animate-spin" />
                  </div>
                ) : availableProfessionals.length === 0 ? (
                  <p className={`${textMuted} text-sm text-center py-8`}>
                    Nenhuma profissional ativa cadastrada.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {availableProfessionals.map((prof) => {
                      const slots = professionalSlots[prof.id] ?? [];
                      // Filter past slots if the selected date is today
                      const isToday = format(selectedDate, "yyyy-MM-dd") === format(new Date(), "yyyy-MM-dd");
                      const visibleSlots = isToday
                        ? slots.filter((t) => {
                            const [h, m] = t.split(":").map(Number);
                            return h * 60 + m > nowInTenantMinutes;
                          })
                        : slots;

                      return (
                        <div
                          key={prof.id}
                          className={`rounded-xl border ${isDark ? "border-white/10" : "border-[#2D5A3D]/20"} ${cardBg} overflow-hidden`}
                        >
                          {/* Professional header */}
                          <div className="p-4 flex items-start gap-3">
                            <ProfessionalAvatar professional={prof} />
                            <div className="flex-1 min-w-0">
                              <p className={`font-semibold ${textPrimary}`}>{prof.name}</p>
                              {prof.specialties.length > 0 && (
                                <div className="flex flex-wrap gap-1 mt-1">
                                  {prof.specialties.slice(0, 3).map((s) => (
                                    <Badge
                                      key={s}
                                      variant="secondary"
                                      className="text-[10px] bg-[#7CB87A]/20 text-[#2D5A3D] border-0"
                                    >
                                      {s}
                                    </Badge>
                                  ))}
                                </div>
                              )}
                              {prof.bio && (
                                <p className={`${textMuted} text-xs mt-1 line-clamp-2`}>{prof.bio}</p>
                              )}
                            </div>
                          </div>

                          {/* Slots */}
                          <div className={`px-4 pb-4 border-t ${isDark ? "border-white/10" : "border-[#2D5A3D]/10"} pt-3`}>
                            {visibleSlots.length === 0 ? (
                              <p className={`${textMuted} text-xs text-center py-2`}>
                                Não há horários disponíveis para este dia. Tente outro dia.
                              </p>
                            ) : (
                              <div className="grid grid-cols-4 gap-1.5 mb-3">
                                {visibleSlots.map((time) => (
                                  <button
                                    key={time}
                                    onClick={() => handleProfessionalSlotSelect(prof, time)}
                                    className={cn(
                                      "h-10 rounded-lg border text-xs font-semibold transition-all",
                                      isDark
                                        ? "bg-[#1A1A1A] text-white border-white/20 hover:border-[#7CB87A] hover:bg-[#7CB87A]/10"
                                        : "bg-white text-[#2C2C2C] border-[#2D5A3D]/25 hover:border-[#2D5A3D] hover:bg-[#2D5A3D]/5"
                                    )}
                                  >
                                    {time}
                                  </button>
                                ))}
                              </div>
                            )}

                            {/* Manual time input */}
                            <div className="flex gap-2 items-center">
                              <div className="relative flex-1">
                                <Clock className={`absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 ${isDark ? "text-white/30" : "text-[#2D5A3D]/40"}`} />
                                <input
                                  type="text"
                                  placeholder="HH:MM"
                                  maxLength={5}
                                  value={manualTimeInputs[prof.id] ?? ""}
                                  onChange={(e) =>
                                    setManualTimeInputs((prev) => ({ ...prev, [prof.id]: e.target.value }))
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") handleManualTimeSubmit(prof);
                                  }}
                                  className={cn(
                                    "w-full pl-8 pr-2 h-9 rounded-lg border text-sm outline-none transition-colors",
                                    isDark
                                      ? "bg-[#1A1A1A] border-white/20 text-white placeholder:text-white/30 focus:border-[#7CB87A]"
                                      : "bg-white border-[#2D5A3D]/25 text-[#2C2C2C] placeholder:text-[#2C2C2C]/35 focus:border-[#2D5A3D]"
                                  )}
                                />
                              </div>
                              <button
                                onClick={() => handleManualTimeSubmit(prof)}
                                className="px-3 h-9 rounded-lg bg-[#2D5A3D] text-white text-xs font-semibold hover:bg-[#2D5A3D]/90 transition-colors"
                              >
                                OK
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ── STEP 4: Confirmation ── */}
            {step === 4 && (
              <div>
                <button
                  onClick={() => goTo(3)}
                  className="flex items-center gap-1 text-[#2D5A3D] text-sm mb-4 hover:opacity-70"
                >
                  <ChevronLeft className="w-4 h-4" /> Voltar
                </button>

                <h2 className={`font-serif text-2xl text-[#2D5A3D] mb-1`}>Confirmar agendamento</h2>
                <p className={`${textMuted} text-sm mb-5`}>Revise os detalhes antes de confirmar</p>

                {/* Receipt card */}
                <div className={`${cardBg} rounded-xl border ${isDark ? "border-white/10" : "border-[#2D5A3D]/20"} overflow-hidden shadow-sm`}>
                  <div className="bg-[#2D5A3D] py-5 px-6 text-center">
                    <p className="font-serif text-xl text-[#C9A84C]">Atrevida Studio C&R</p>
                    <div className="w-16 h-0.5 bg-[#C9A84C]/50 mx-auto mt-2" />
                  </div>

                  <div className="p-6 space-y-4">
                    {/* Client */}
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-full bg-[#2D5A3D]/10 flex items-center justify-center flex-shrink-0">
                        <User className="w-4 h-4 text-[#2D5A3D]" />
                      </div>
                      <div>
                        <p className={`text-xs ${textMuted}`}>Cliente</p>
                        <p className={`font-medium ${textPrimary}`}>{client.name}</p>
                        <p className={`text-sm ${textMuted}`}>{client.phone}</p>
                      </div>
                    </div>

                    <div className={`h-px ${isDark ? "bg-white/10" : "bg-[#2D5A3D]/10"}`} />

                    {/* Service */}
                    {selectedService && (
                      <div className="flex items-start gap-3">
                        <div className="w-9 h-9 rounded-full bg-[#2D5A3D]/10 flex items-center justify-center flex-shrink-0">
                          <Scissors className="w-4 h-4 text-[#2D5A3D]" />
                        </div>
                        <div className="flex-1">
                          <p className={`text-xs ${textMuted}`}>Serviço</p>
                          <div className="flex items-center gap-2">
                            <p className={`font-medium ${textPrimary}`}>{selectedService.name}</p>
                            {selectedService.category && (
                              <Badge
                                variant="secondary"
                                className="text-[10px] bg-[#2D5A3D]/10 text-[#2D5A3D] border-0"
                              >
                                {selectedService.category}
                              </Badge>
                            )}
                          </div>
                          <div className="flex gap-3 text-sm mt-0.5">
                            <span className={textMuted}>
                              {formatDuration(selectedService.durationMinutes)}
                            </span>
                            <span className="text-[#2D5A3D] font-semibold">
                              {formatPrice(selectedService.price)}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className={`h-px ${isDark ? "bg-white/10" : "bg-[#2D5A3D]/10"}`} />

                    {/* Professional */}
                    {selectedProfessional && (
                      <div className="flex items-start gap-3">
                        <ProfessionalAvatar professional={selectedProfessional} />
                        <div>
                          <p className={`text-xs ${textMuted}`}>Profissional</p>
                          <p className={`font-medium ${textPrimary}`}>{selectedProfessional.name}</p>
                          {selectedProfessional.specialties.length > 0 && (
                            <p className={`text-xs ${textMuted}`}>
                              {selectedProfessional.specialties.join(", ")}
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    <div className={`h-px ${isDark ? "bg-white/10" : "bg-[#2D5A3D]/10"}`} />

                    {/* Date + time */}
                    {selectedDate && selectedTime && (
                      <div className="flex items-start gap-3">
                        <div className="w-9 h-9 rounded-full bg-[#2D5A3D]/10 flex items-center justify-center flex-shrink-0">
                          <CalendarIcon className="w-4 h-4 text-[#2D5A3D]" />
                        </div>
                        <div>
                          <p className={`text-xs ${textMuted}`}>Data e horário</p>
                          <p className={`font-medium ${textPrimary} capitalize`}>
                            {formatFullDate(selectedDate)}
                          </p>
                          <p className="text-[#2D5A3D] font-semibold">{selectedTime}</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <Button
                  className="w-full mt-6 h-12 bg-[#2D5A3D] hover:bg-[#2D5A3D]/90 text-white text-base font-semibold"
                  onClick={handleConfirm}
                  disabled={submitting}
                >
                  {submitting ? (
                    <span className="flex items-center gap-2">
                      <div className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                      Confirmando...
                    </span>
                  ) : (
                    "Confirmar Agendamento"
                  )}
                </Button>
              </div>
            )}

            {/* ── STEP 5: Success ── */}
            {step === 5 && createdAppointment && (
              <div className="text-center py-4">
                <div className="w-20 h-20 rounded-full bg-[#2D5A3D] flex items-center justify-center mx-auto mb-5">
                  <Check className="w-10 h-10 text-[#C9A84C]" strokeWidth={3} />
                </div>

                <h2 className={`font-serif text-3xl text-[#2D5A3D] mb-2`}>
                  Agendamento solicitado!
                </h2>
                <p className={`${textMuted} mb-6`}>
                  Obrigada por escolher o Atrevida Studio C&R
                </p>

                {/* Summary card */}
                <div className={`${cardBg} rounded-xl border ${isDark ? "border-white/10" : "border-[#2D5A3D]/20"} p-5 text-left space-y-3 mb-6 shadow-sm`}>
                  <div className="flex justify-between">
                    <span className={`${textMuted} text-sm`}>Serviço</span>
                    <span className={`font-medium ${textPrimary}`}>{createdAppointment.serviceName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className={`${textMuted} text-sm`}>Profissional</span>
                    <span className={`font-medium ${textPrimary}`}>{createdAppointment.professionalName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className={`${textMuted} text-sm`}>Data</span>
                    <span className={`font-medium ${textPrimary} text-right capitalize max-w-[60%]`}>
                      {createdAppointment.date}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className={`${textMuted} text-sm`}>Horário</span>
                    <span className="font-medium text-[#2D5A3D]">{createdAppointment.time}</span>
                  </div>
                  <div className={`flex justify-between border-t ${isDark ? "border-white/10" : "border-[#2D5A3D]/10"} pt-3`}>
                    <span className={`${textMuted} text-sm`}>Valor</span>
                    <span className="font-semibold text-[#2D5A3D]">{createdAppointment.price}</span>
                  </div>
                </div>

                <div className={`${isDark ? "bg-white/5" : "bg-[#2D5A3D]/5"} rounded-xl p-4 mb-6 text-sm ${textMuted} leading-relaxed`}>
                  Nossa equipe vai confirmar seu agendamento em breve e você receberá uma mensagem no WhatsApp no número{" "}
                  <span className="font-medium text-[#2D5A3D]">{client.phone}</span>.
                </div>

                <Button
                  className="w-full h-12 bg-[#C9A84C] hover:bg-[#C9A84C]/90 text-[#1A1A1A] font-semibold text-base"
                  onClick={handleReset}
                >
                  Fazer outro agendamento
                </Button>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
