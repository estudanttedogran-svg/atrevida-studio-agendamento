import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useRoute } from "wouter";
import { format, isBefore, startOfDay, isSunday, addDays } from "date-fns";
import { ptBR } from "date-fns/locale";
import { buildWhatsAppLink, buildBookingReceivedMessage } from "@/utils/whatsapp";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  Check,
  ChevronLeft,
  Clock,
  Scissors,
  User,
  CalendarIcon,
  Phone,
} from "lucide-react";

// Types
interface Tenant {
  id: string;
  name: string;
  slug: string;
  active: boolean;
  maxBookingDaysAhead: number;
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

type Step = 1 | 2 | 3 | 4 | 5 | 6;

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
const STEP_LABELS = ["Dados", "Serviço", "Data/Hora", "Profissional", "Resumo"];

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

  // Booking state
  const [step, setStep] = useState<Step>(1);
  const [dir, setDir] = useState(1);
  const [client, setClient] = useState<ClientInfo>({ name: "", phone: "", email: "" });
  const [clientErrors, setClientErrors] = useState<{ name?: string; phone?: string }>({});
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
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

  // Load tenant data
  useEffect(() => {
    apiFetch<{ tenant: Tenant; services: Service[] }>(`/api/public/booking/${slug}`)
      .then((data) => {
        if (!data.tenant.active) {
          setInactive(true);
        } else {
          setTenant(data.tenant);
          setServices(data.services.filter((s) => s.durationMinutes > 0));
        }
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [slug]);

  // Fetch slots when date changes
  useEffect(() => {
    if (!selectedDate || !selectedService || !tenant) {
      setAvailableSlots([]);
      setSelectedTime(null);
      return;
    }
    const dateStr = format(selectedDate, "yyyy-MM-dd");
    setLoadingSlots(true);
    setSelectedTime(null);
    apiFetch<{ slots: string[] }>(
      `/api/public/booking/${slug}/slots?serviceId=${selectedService.id}&date=${dateStr}`
    )
      .then((data) => setAvailableSlots(data.slots))
      .catch(() => setAvailableSlots([]))
      .finally(() => setLoadingSlots(false));
  }, [selectedDate, selectedService, tenant, slug]);

  // Fetch available professionals when time is selected
  useEffect(() => {
    if (!selectedDate || !selectedService || !selectedTime || !tenant) return;
    const dateStr = format(selectedDate, "yyyy-MM-dd");
    apiFetch<Professional[]>(
      `/api/public/booking/${slug}/professionals?serviceId=${selectedService.id}&date=${dateStr}&time=${selectedTime}`
    )
      .then((data) => setAvailableProfessionals(data))
      .catch(() => setAvailableProfessionals([]));
  }, [selectedDate, selectedService, selectedTime, tenant, slug]);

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

  // Handle time selection — if only 1 professional, skip step 4
  const handleTimeSelect = useCallback(
    (time: string) => {
      setSelectedTime(time);
      setSelectedProfessional(null);
    },
    []
  );

  // Advance from step 3 to 4 or 5
  const handleStep3Continue = async () => {
    if (!selectedDate || !selectedTime || !selectedService || !tenant) return;
    const dateStr = format(selectedDate, "yyyy-MM-dd");
    try {
      const data = await apiFetch<Professional[]>(
        `/api/public/booking/${slug}/professionals?serviceId=${selectedService.id}&date=${dateStr}&time=${selectedTime}`
      );
      setAvailableProfessionals(data);
      if (data.length === 1) {
        setSelectedProfessional(data[0]);
        goTo(5);
      } else {
        goTo(4);
      }
    } catch {
      goTo(4);
    }
  };

  // Create appointment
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

      // Trigger 1 — Send booking received WhatsApp message to client
      const firstName = client.name.split(" ")[0];
      const waMsg = buildBookingReceivedMessage({
        firstName,
        serviceName: selectedService.name,
        professionalName: selectedProfessional.name,
        fullDate: formatFullDate(selectedDate),
        time: selectedTime,
        price: formattedPrice,
      });
      window.open(buildWhatsAppLink(client.phone, waMsg), "_blank");

      goTo(6);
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
    setSelectedDate(undefined);
    setSelectedTime(null);
    setSelectedProfessional(null);
    setAvailableSlots([]);
    setAvailableProfessionals([]);
    setCreatedAppointment(null);
    window.scrollTo({ top: 0 });
  };

  // Disable dates: past + sundays + beyond maxBookingDaysAhead
  const maxDate = tenant ? addDays(startOfDay(new Date()), tenant.maxBookingDaysAhead) : addDays(startOfDay(new Date()), 30);
  const isDisabledDate = (date: Date) => {
    return (
      isBefore(date, startOfDay(new Date())) ||
      isSunday(date) ||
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

  const totalSteps = 5; // 5 indicator steps (6 is success, no indicator)
  const showIndicatorStep = step === 6 ? (5 as Step) : step;

  return (
    <div className="min-h-screen bg-[#FAFAFA] flex flex-col">
      {/* Header */}
      <div className="bg-[#2D5A3D] py-8 px-6 text-center">
        <h1 className="font-serif text-3xl text-[#C9A84C] tracking-wide">Atrevida Studio C&R</h1>
        <div className="w-24 h-0.5 bg-[#C9A84C]/60 mx-auto mt-3" />
        <p className="text-white/70 text-sm mt-2">Florianópolis — SC</p>
      </div>

      {/* Main content */}
      <div className="flex-1 max-w-lg mx-auto w-full px-4 py-6">
        {step < 6 && <StepIndicator current={showIndicatorStep} total={totalSteps} />}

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
                <p className="text-[#2C2C2C]/60 text-center text-sm mb-6">
                  Preencha seus dados para continuar
                </p>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-[#2C2C2C] mb-1">
                      Nome completo <span className="text-rose-500">*</span>
                    </label>
                    <Input
                      value={client.name}
                      onChange={(e) => {
                        setClient((c) => ({ ...c, name: e.target.value }));
                        if (clientErrors.name) setClientErrors((e) => ({ ...e, name: undefined }));
                      }}
                      placeholder="Seu nome completo"
                      className="text-base h-12 border-[#2D5A3D]/30 focus-visible:ring-[#2D5A3D] text-[#2C2C2C] bg-white placeholder:text-[#2C2C2C]/40"
                    />
                    {clientErrors.name && (
                      <p className="text-rose-500 text-xs mt-1">{clientErrors.name}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#2C2C2C] mb-1">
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
                        className="text-base h-12 pl-9 border-[#2D5A3D]/30 focus-visible:ring-[#2D5A3D] text-[#2C2C2C] bg-white placeholder:text-[#2C2C2C]/40"
                        maxLength={15}
                      />
                    </div>
                    {clientErrors.phone && (
                      <p className="text-rose-500 text-xs mt-1">{clientErrors.phone}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#2C2C2C] mb-1">
                      E-mail{" "}
                      <span className="text-[#2C2C2C]/40 font-normal">(opcional)</span>
                    </label>
                    <Input
                      value={client.email}
                      onChange={(e) => setClient((c) => ({ ...c, email: e.target.value }))}
                      placeholder="seu@email.com"
                      type="email"
                      className="text-base h-12 border-[#2D5A3D]/30 focus-visible:ring-[#2D5A3D] text-[#2C2C2C] bg-white placeholder:text-[#2C2C2C]/40"
                    />
                  </div>
                </div>

                <p className="text-[#2C2C2C]/40 text-xs text-center mt-4">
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
                <p className="text-[#2C2C2C]/60 text-sm mb-5">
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
                            ? "border-[#2D5A3D] bg-[#2D5A3D]/5 shadow-sm"
                            : "border-[#2D5A3D]/20 bg-white hover:border-[#2D5A3D]/50 hover:shadow-sm"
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
                        <p className="font-semibold text-[#2C2C2C] pr-6">{service.name}</p>
                        {service.description && (
                          <p className="text-[#2C2C2C]/50 text-xs mt-1 line-clamp-2">
                            {service.description}
                          </p>
                        )}
                        <div className="flex items-center gap-3 mt-2">
                          <span className="flex items-center gap-1 text-[#2C2C2C]/60 text-xs">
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

            {/* ── STEP 3: Date + Time ── */}
            {step === 3 && (
              <div>
                <button
                  onClick={() => goTo(2)}
                  className="flex items-center gap-1 text-[#2D5A3D] text-sm mb-4 hover:opacity-70"
                >
                  <ChevronLeft className="w-4 h-4" /> Voltar
                </button>

                <h2 className="font-serif text-2xl text-[#2D5A3D] mb-1">Escolha a data</h2>
                <p className="text-[#2C2C2C]/60 text-sm mb-5">
                  Domingos não estão disponíveis
                </p>

                <div className="flex justify-center">
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    onSelect={setSelectedDate}
                    disabled={isDisabledDate}
                    fromDate={addDays(new Date(), 0)}
                    toDate={maxDate}
                    locale={ptBR}
                    className="rounded-xl border border-[#2D5A3D]/20 bg-white p-3"
                    classNames={{
                      day_selected:
                        "bg-[#2D5A3D] text-white hover:bg-[#2D5A3D] focus:bg-[#2D5A3D]",
                      day_today: "border border-[#C9A84C] text-[#2D5A3D]",
                    }}
                  />
                </div>

                {selectedDate && (
                  <div className="mt-5">
                    <p className="text-sm font-medium text-[#2C2C2C] mb-3 flex items-center gap-2">
                      <CalendarIcon className="w-4 h-4 text-[#2D5A3D]" />
                      {format(selectedDate, "dd 'de' MMMM", { locale: ptBR })} — Horários disponíveis
                    </p>

                    {loadingSlots ? (
                      <div className="flex justify-center py-6">
                        <div className="w-6 h-6 rounded-full border-2 border-[#2D5A3D] border-t-transparent animate-spin" />
                      </div>
                    ) : availableSlots.length === 0 ? (
                      <p className="text-[#2C2C2C]/50 text-sm text-center py-4">
                        Nenhum horário disponível nesta data. Tente outro dia.
                      </p>
                    ) : (
                      <div className="grid grid-cols-4 gap-2">
                        {availableSlots.map((time) => (
                          <button
                            key={time}
                            onClick={() => handleTimeSelect(time)}
                            className={cn(
                              "h-11 rounded-lg border text-sm font-medium transition-all",
                              selectedTime === time
                                ? "bg-[#2D5A3D] text-white border-[#2D5A3D]"
                                : "bg-white text-[#2C2C2C] border-[#2D5A3D]/30 hover:border-[#2D5A3D] hover:bg-[#2D5A3D]/5"
                            )}
                          >
                            {time}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <Button
                  className="w-full mt-6 h-12 bg-[#2D5A3D] hover:bg-[#2D5A3D]/90 text-white text-base"
                  disabled={!selectedDate || !selectedTime}
                  onClick={handleStep3Continue}
                >
                  Continuar
                </Button>
              </div>
            )}

            {/* ── STEP 4: Professional Selection ── */}
            {step === 4 && (
              <div>
                <button
                  onClick={() => goTo(3)}
                  className="flex items-center gap-1 text-[#2D5A3D] text-sm mb-4 hover:opacity-70"
                >
                  <ChevronLeft className="w-4 h-4" /> Voltar
                </button>

                <h2 className="font-serif text-2xl text-[#2D5A3D] mb-1">Escolha a profissional</h2>
                <p className="text-[#2C2C2C]/60 text-sm mb-5">
                  Selecione com quem deseja ser atendida
                </p>

                <div className="space-y-3">
                  {availableProfessionals.map((prof) => {
                    const selected = selectedProfessional?.id === prof.id;
                    return (
                      <button
                        key={prof.id}
                        onClick={() => setSelectedProfessional(prof)}
                        className={cn(
                          "w-full text-left p-4 rounded-xl border-2 transition-all flex items-start gap-4",
                          selected
                            ? "border-[#2D5A3D] bg-[#2D5A3D]/5"
                            : "border-[#2D5A3D]/20 bg-white hover:border-[#2D5A3D]/50"
                        )}
                      >
                        <ProfessionalAvatar professional={prof} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="font-semibold text-[#2C2C2C]">{prof.name}</p>
                            {selected && (
                              <div className="w-5 h-5 rounded-full bg-[#C9A84C] flex items-center justify-center flex-shrink-0">
                                <Check className="w-3 h-3 text-white" />
                              </div>
                            )}
                          </div>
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
                            <p className="text-[#2C2C2C]/50 text-xs mt-1 line-clamp-2">{prof.bio}</p>
                          )}
                        </div>
                      </button>
                    );
                  })}

                  {availableProfessionals.length === 0 && (
                    <p className="text-[#2C2C2C]/50 text-sm text-center py-6">
                      Nenhuma profissional disponível para este horário.
                    </p>
                  )}
                </div>

                <Button
                  className="w-full mt-6 h-12 bg-[#2D5A3D] hover:bg-[#2D5A3D]/90 text-white text-base"
                  disabled={!selectedProfessional}
                  onClick={() => goTo(5)}
                >
                  Continuar
                </Button>
              </div>
            )}

            {/* ── STEP 5: Confirmation ── */}
            {step === 5 && (
              <div>
                <button
                  onClick={() => goTo(availableProfessionals.length > 1 ? 4 : 3)}
                  className="flex items-center gap-1 text-[#2D5A3D] text-sm mb-4 hover:opacity-70"
                >
                  <ChevronLeft className="w-4 h-4" /> Voltar
                </button>

                <h2 className="font-serif text-2xl text-[#2D5A3D] mb-1">Confirmar agendamento</h2>
                <p className="text-[#2C2C2C]/60 text-sm mb-5">Revise os detalhes antes de confirmar</p>

                {/* Receipt card */}
                <div className="bg-white rounded-xl border border-[#2D5A3D]/20 overflow-hidden shadow-sm">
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
                        <p className="text-xs text-[#2C2C2C]/50">Cliente</p>
                        <p className="font-medium text-[#2C2C2C]">{client.name}</p>
                        <p className="text-sm text-[#2C2C2C]/60">{client.phone}</p>
                      </div>
                    </div>

                    <div className="h-px bg-[#2D5A3D]/10" />

                    {/* Service */}
                    {selectedService && (
                      <div className="flex items-start gap-3">
                        <div className="w-9 h-9 rounded-full bg-[#2D5A3D]/10 flex items-center justify-center flex-shrink-0">
                          <Scissors className="w-4 h-4 text-[#2D5A3D]" />
                        </div>
                        <div className="flex-1">
                          <p className="text-xs text-[#2C2C2C]/50">Serviço</p>
                          <div className="flex items-center gap-2">
                            <p className="font-medium text-[#2C2C2C]">{selectedService.name}</p>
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
                            <span className="text-[#2C2C2C]/60">
                              {formatDuration(selectedService.durationMinutes)}
                            </span>
                            <span className="text-[#2D5A3D] font-semibold">
                              {formatPrice(selectedService.price)}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="h-px bg-[#2D5A3D]/10" />

                    {/* Professional */}
                    {selectedProfessional && (
                      <div className="flex items-start gap-3">
                        <ProfessionalAvatar professional={selectedProfessional} />
                        <div>
                          <p className="text-xs text-[#2C2C2C]/50">Profissional</p>
                          <p className="font-medium text-[#2C2C2C]">{selectedProfessional.name}</p>
                          {selectedProfessional.specialties.length > 0 && (
                            <p className="text-xs text-[#2C2C2C]/50">
                              {selectedProfessional.specialties.join(", ")}
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="h-px bg-[#2D5A3D]/10" />

                    {/* Date + time */}
                    {selectedDate && selectedTime && (
                      <div className="flex items-start gap-3">
                        <div className="w-9 h-9 rounded-full bg-[#2D5A3D]/10 flex items-center justify-center flex-shrink-0">
                          <CalendarIcon className="w-4 h-4 text-[#2D5A3D]" />
                        </div>
                        <div>
                          <p className="text-xs text-[#2C2C2C]/50">Data e horário</p>
                          <p className="font-medium text-[#2C2C2C] capitalize">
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

            {/* ── STEP 6: Success ── */}
            {step === 6 && createdAppointment && (
              <div className="text-center py-4">
                <div className="w-20 h-20 rounded-full bg-[#2D5A3D] flex items-center justify-center mx-auto mb-5">
                  <Check className="w-10 h-10 text-[#C9A84C]" strokeWidth={3} />
                </div>

                <h2 className="font-serif text-3xl text-[#2D5A3D] mb-2">
                  Agendamento solicitado!
                </h2>
                <p className="text-[#2C2C2C]/70 mb-6">
                  Obrigada por escolher o Atrevida Studio C&R
                </p>

                {/* Summary card */}
                <div className="bg-white rounded-xl border border-[#2D5A3D]/20 p-5 text-left space-y-3 mb-6 shadow-sm">
                  <div className="flex justify-between">
                    <span className="text-[#2C2C2C]/50 text-sm">Serviço</span>
                    <span className="font-medium text-[#2C2C2C]">{createdAppointment.serviceName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#2C2C2C]/50 text-sm">Profissional</span>
                    <span className="font-medium text-[#2C2C2C]">{createdAppointment.professionalName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#2C2C2C]/50 text-sm">Data</span>
                    <span className="font-medium text-[#2C2C2C] text-right capitalize max-w-[60%]">
                      {createdAppointment.date}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#2C2C2C]/50 text-sm">Horário</span>
                    <span className="font-medium text-[#2D5A3D]">{createdAppointment.time}</span>
                  </div>
                  <div className="flex justify-between border-t border-[#2D5A3D]/10 pt-3">
                    <span className="text-[#2C2C2C]/50 text-sm">Valor</span>
                    <span className="font-semibold text-[#2D5A3D]">{createdAppointment.price}</span>
                  </div>
                </div>

                <div className="bg-[#2D5A3D]/5 rounded-xl p-4 mb-6 text-sm text-[#2C2C2C]/70 leading-relaxed">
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
