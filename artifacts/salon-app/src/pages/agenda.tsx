import { useState, useMemo } from "react";
import {
  useListAppointments,
  useCreateAppointment,
  useUpdateAppointment,
  useListProfessionals,
  useListServices,
  useListClients,
  getListAppointmentsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  Plus,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  User,
  Scissors,
  Check,
  X,
} from "lucide-react";
import {
  format,
  addDays,
  subDays,
  startOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  addMonths,
  subMonths,
  addWeeks,
  subWeeks,
  isSameDay,
  isSameMonth,
  eachDayOfInterval,
} from "date-fns";
import { ptBR } from "date-fns/locale";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";

type ViewMode = "day" | "week" | "month";

const STATUS_LABELS: Record<string, string> = {
  pending: "Pendente",
  confirmed: "Confirmado",
  completed: "Concluído",
  cancelled: "Recusado",
  refused: "Recusado",
};

function statusClass(status: string) {
  switch (status) {
    case "confirmed":
      return "bg-[#2D5A3D]/10 border-[#2D5A3D]/30 text-[#2D5A3D] dark:bg-[#7CB87A]/10 dark:border-[#7CB87A]/30 dark:text-[#7CB87A]";
    case "pending":
      return "bg-[#C9A84C]/10 border-[#C9A84C]/30 text-[#B8973B]";
    case "completed":
      return "bg-muted/60 border-muted text-muted-foreground";
    case "refused":
    case "cancelled":
      return "bg-rose-50 border-rose-200 text-rose-600 dark:bg-rose-900/20 dark:border-rose-700/30 dark:text-rose-400";
    default:
      return "bg-muted/30 border-muted/30 text-muted-foreground opacity-60";
  }
}

function statusBadgeClass(status: string) {
  switch (status) {
    case "confirmed":
      return "bg-[#2D5A3D] text-white";
    case "pending":
      return "bg-[#C9A84C] text-[#1A1A1A]";
    case "completed":
      return "bg-muted text-muted-foreground";
    case "refused":
    case "cancelled":
      return "bg-rose-500 text-white";
    default:
      return "bg-muted/50 text-muted-foreground";
  }
}

function formatPrice(price: number) {
  return price.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

const TIME_SLOTS = Array.from({ length: 25 }, (_, i) => {
  const hour = Math.floor(i / 2) + 8;
  const minute = i % 2 === 0 ? "00" : "30";
  return `${hour.toString().padStart(2, "0")}:${minute}`;
}).filter((t) => t <= "19:30");

export default function Agenda() {
  const [viewMode, setViewMode] = useState<ViewMode>("day");
  const [selectedDate, setSelectedDate] = useState<Date>(startOfDay(new Date()));
  const [selectedProfessionalId, setSelectedProfessionalId] = useState("all");
  const [expandedDay, setExpandedDay] = useState<Date | null>(null);
  const [detailApt, setDetailApt] = useState<any>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [formData, setFormData] = useState({
    clientId: "",
    professionalId: "",
    serviceId: "",
    time: "10:00",
    notes: "",
  });

  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Determine date range to fetch based on view
  const { dateFrom, dateTo } = useMemo(() => {
    if (viewMode === "day") {
      const d = format(selectedDate, "yyyy-MM-dd");
      return { dateFrom: d, dateTo: d };
    }
    if (viewMode === "week") {
      const start = startOfWeek(selectedDate, { weekStartsOn: 1 });
      const end = endOfWeek(selectedDate, { weekStartsOn: 1 });
      return {
        dateFrom: format(start, "yyyy-MM-dd"),
        dateTo: format(end, "yyyy-MM-dd"),
      };
    }
    // month
    const start = startOfMonth(selectedDate);
    const end = endOfMonth(selectedDate);
    return {
      dateFrom: format(start, "yyyy-MM-dd"),
      dateTo: format(end, "yyyy-MM-dd"),
    };
  }, [viewMode, selectedDate]);

  const { data: appointments, isLoading } = useListAppointments(
    {
      dateFrom,
      dateTo,
      professionalId: selectedProfessionalId === "all" ? undefined : selectedProfessionalId,
    },
    {
      query: {
        queryKey: [...getListAppointmentsQueryKey(), dateFrom, dateTo, selectedProfessionalId],
      },
    }
  );

  const { data: professionals } = useListProfessionals();
  const { data: services } = useListServices();
  const { data: clients } = useListClients();

  const createApt = useCreateAppointment();
  const updateApt = useUpdateAppointment();

  const navigate = (dir: 1 | -1) => {
    if (viewMode === "day") setSelectedDate((d) => (dir === 1 ? addDays(d, 1) : subDays(d, 1)));
    if (viewMode === "week") setSelectedDate((d) => (dir === 1 ? addWeeks(d, 1) : subWeeks(d, 1)));
    if (viewMode === "month") setSelectedDate((d) => (dir === 1 ? addMonths(d, 1) : subMonths(d, 1)));
  };

  const navLabel = useMemo(() => {
    if (viewMode === "day")
      return format(selectedDate, "EEEE, dd 'de' MMMM 'de' yyyy", { locale: ptBR });
    if (viewMode === "week") {
      const start = startOfWeek(selectedDate, { weekStartsOn: 1 });
      const end = endOfWeek(selectedDate, { weekStartsOn: 1 });
      return `${format(start, "dd/MM")} – ${format(end, "dd/MM/yyyy")}`;
    }
    return format(selectedDate, "MMMM 'de' yyyy", { locale: ptBR });
  }, [viewMode, selectedDate]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const service = services?.find((s) => s.id === formData.serviceId);
    if (!formData.clientId || !formData.professionalId || !formData.serviceId || !formData.time) {
      toast({ title: "Preencha todos os campos obrigatórios.", variant: "destructive" });
      return;
    }
    const scheduledAt = new Date(
      `${format(selectedDate, "yyyy-MM-dd")}T${formData.time}:00`
    ).toISOString();
    createApt.mutate(
      {
        data: {
          clientId: formData.clientId,
          professionalId: formData.professionalId,
          serviceId: formData.serviceId,
          scheduledAt,
          notes: formData.notes,
        },
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListAppointmentsQueryKey() });
          setIsAddOpen(false);
          setFormData({ clientId: "", professionalId: "", serviceId: "", time: "10:00", notes: "" });
          toast({ title: "Agendamento criado com sucesso." });
        },
      }
    );
    void service;
  };

  const handleStatusChange = (id: string, status: "confirmed" | "completed" | "cancelled" | "refused") => {
    updateApt.mutate(
      { id, data: { status } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListAppointmentsQueryKey() });
          setDetailApt(null);
          toast({ title: `Status alterado: ${STATUS_LABELS[status]}` });
        },
      }
    );
  };

  const aptsByDate = useMemo(() => {
    const map: Record<string, typeof appointments> = {};
    appointments?.forEach((a) => {
      const key = format(new Date(a.scheduledAt), "yyyy-MM-dd");
      if (!map[key]) map[key] = [];
      map[key]!.push(a);
    });
    return map;
  }, [appointments]);

  // ─── DAY VIEW ──────────────────────────────────────────────────────────────
  const DayView = () => {
    const dayApts = appointments?.filter((a) =>
      isSameDay(new Date(a.scheduledAt), selectedDate)
    ) ?? [];

    return (
      <Card className="flex-1 border-border/50 shadow-sm flex flex-col overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-muted-foreground">Carregando agenda...</div>
        ) : !dayApts.length ? (
          <CardContent className="flex flex-col items-center justify-center h-64 text-center">
            <CalendarIcon className="h-12 w-12 text-muted-foreground/30 mb-4" />
            <p className="text-lg font-medium">Nenhum agendamento</p>
            <p className="text-muted-foreground text-sm">Não há agendamentos para esta data.</p>
          </CardContent>
        ) : (
          <CardContent className="p-0 overflow-y-auto">
            <div className="divide-y">
              {dayApts.map((apt) => (
                <button
                  key={apt.id}
                  className="w-full text-left flex p-4 hover:bg-muted/30 transition-colors gap-4"
                  onClick={() => setDetailApt(apt)}
                >
                  <div className="w-16 shrink-0 font-bold text-[#2D5A3D] dark:text-[#7CB87A] flex flex-col items-center pt-1">
                    <span className="text-xl">{format(new Date(apt.scheduledAt), "HH:mm")}</span>
                    <span className="text-xs font-normal text-muted-foreground mt-1">
                      {apt.durationMinutes} min
                    </span>
                  </div>
                  <div className={`flex-1 rounded-lg border p-3 text-left ${statusClass(apt.status)}`}>
                    <div className="flex justify-between items-start gap-2">
                      <p className="font-semibold">{apt.clientName}</p>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${statusBadgeClass(apt.status)}`}>
                        {STATUS_LABELS[apt.status]}
                      </span>
                    </div>
                    <p className="text-sm mt-1 opacity-80">
                      {apt.serviceName} · {apt.professionalName}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </CardContent>
        )}
      </Card>
    );
  };

  // ─── WEEK VIEW ─────────────────────────────────────────────────────────────
  const WeekView = () => {
    const weekStart = startOfWeek(selectedDate, { weekStartsOn: 1 });
    const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

    return (
      <Card className="flex-1 border-border/50 shadow-sm overflow-auto">
        <CardContent className="p-0">
          {/* Header row */}
          <div className="grid grid-cols-8 border-b bg-muted/20 sticky top-0 z-10">
            <div className="p-2 text-xs text-muted-foreground border-r" />
            {weekDays.map((day) => (
              <div
                key={day.toISOString()}
                className={`p-2 text-center border-r last:border-r-0 ${
                  isSameDay(day, new Date()) ? "bg-[#C9A84C]/10" : ""
                }`}
              >
                <p className="text-xs text-muted-foreground capitalize">
                  {format(day, "EEE", { locale: ptBR })}
                </p>
                <p
                  className={`text-sm font-bold ${
                    isSameDay(day, new Date()) ? "text-[#C9A84C]" : ""
                  }`}
                >
                  {format(day, "dd")}
                </p>
              </div>
            ))}
          </div>
          {/* Time rows */}
          <div className="relative">
            {TIME_SLOTS.map((slot) => (
              <div key={slot} className="grid grid-cols-8 border-b min-h-[48px]">
                <div className="p-1 text-[10px] text-muted-foreground border-r flex items-start pt-1.5 pl-2">
                  {slot}
                </div>
                {weekDays.map((day) => {
                  const dayKey = format(day, "yyyy-MM-dd");
                  const slotApts = (aptsByDate[dayKey] ?? []).filter(
                    (a) => format(new Date(a.scheduledAt), "HH:mm") === slot
                  );
                  return (
                    <div key={day.toISOString()} className="border-r last:border-r-0 p-0.5 flex flex-col gap-0.5">
                      {slotApts.map((apt) => (
                        <button
                          key={apt.id}
                          className={`w-full flex-1 text-left text-[10px] rounded p-1 border leading-tight ${statusClass(apt.status)}`}
                          onClick={() => setDetailApt(apt)}
                        >
                          <p className="font-semibold truncate">{apt.clientName}</p>
                          <p className="truncate opacity-80">{apt.serviceName}</p>
                        </button>
                      ))}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  };

  // ─── MONTH VIEW ────────────────────────────────────────────────────────────
  const MonthView = () => {
    const monthStart = startOfMonth(selectedDate);
    const monthEnd = endOfMonth(selectedDate);
    const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
    const days = eachDayOfInterval({ start: gridStart, end: gridEnd });
    const expandedApts = expandedDay ? (aptsByDate[format(expandedDay, "yyyy-MM-dd")] ?? []) : [];

    // Returns dot color class based on confirmed appointment count
    const dotColor = (count: number) => {
      if (count === 0) return "bg-muted-foreground/30";
      if (count <= 5) return "bg-yellow-400";
      if (count <= 11) return "bg-orange-400";
      return "bg-rose-500";
    };

    return (
      <div className="flex-1 flex flex-col gap-4">
        {/* Color legend */}
        <div className="flex flex-wrap items-center gap-4 px-1 text-xs text-muted-foreground">
          {[
            { color: "bg-muted-foreground/30", label: "Sem agendamentos" },
            { color: "bg-yellow-400", label: "1 a 5 agendamentos" },
            { color: "bg-orange-400", label: "6 a 11 agendamentos" },
            { color: "bg-rose-500", label: "12 ou mais agendamentos" },
          ].map(({ color, label }) => (
            <div key={label} className="flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full shrink-0 ${color}`} />
              <span>{label}</span>
            </div>
          ))}
        </div>

        <Card className="border-border/50 shadow-sm">
          <CardContent className="p-3">
            {/* Weekday headers */}
            <div className="grid grid-cols-7 mb-2">
              {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((d) => (
                <div key={d} className="text-center text-xs font-medium text-muted-foreground py-1">
                  {d}
                </div>
              ))}
            </div>
            {/* Day cells */}
            <div className="grid grid-cols-7 gap-0.5">
              {days.map((day) => {
                const key = format(day, "yyyy-MM-dd");
                const dayApts = aptsByDate[key] ?? [];
                const confirmedCount = dayApts.filter((a) => a.status === "confirmed").length;
                const isCurrentMonth = isSameMonth(day, selectedDate);
                const isToday = isSameDay(day, new Date());
                const isExpanded = expandedDay ? isSameDay(day, expandedDay) : false;

                return (
                  <button
                    key={day.toISOString()}
                    onClick={() => setExpandedDay(isExpanded ? null : day)}
                    className={`p-2 rounded-lg text-center relative transition-colors min-h-[44px] flex flex-col items-center gap-1 ${
                      !isCurrentMonth ? "opacity-30" : ""
                    } ${isExpanded ? "bg-[#C9A84C]/10 ring-1 ring-[#C9A84C]/40" : "hover:bg-muted/50"}`}
                  >
                    <span
                      className={`text-sm font-medium w-7 h-7 flex items-center justify-center rounded-full ${
                        isToday
                          ? "bg-[#2D5A3D] text-white dark:bg-[#7CB87A] dark:text-[#1A1A1A]"
                          : ""
                      }`}
                    >
                      {format(day, "d")}
                    </span>
                    {isCurrentMonth && (
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor(confirmedCount)}`} />
                    )}
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Expanded day panel */}
        {expandedDay && (
          <Card className="border-[#C9A84C]/30 shadow-sm">
            <CardContent className="p-4">
              <p className="font-semibold text-[#2D5A3D] dark:text-[#7CB87A] mb-3 capitalize">
                {format(expandedDay, "EEEE, dd 'de' MMMM", { locale: ptBR })}
              </p>
              {!expandedApts.length ? (
                <p className="text-sm text-muted-foreground">Nenhum agendamento neste dia.</p>
              ) : (
                <div className="space-y-2">
                  {expandedApts.map((apt) => (
                    <button
                      key={apt.id}
                      className={`w-full text-left rounded-lg border p-3 text-sm transition-colors hover:opacity-80 ${statusClass(apt.status)}`}
                      onClick={() => setDetailApt(apt)}
                    >
                      <div className="flex justify-between items-center gap-2">
                        <div>
                          <p className="font-semibold">{apt.clientName}</p>
                          <p className="text-xs opacity-80 mt-0.5">
                            {format(new Date(apt.scheduledAt), "HH:mm")} · {apt.serviceName} ·{" "}
                            {apt.professionalName}
                          </p>
                        </div>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0 ${statusBadgeClass(apt.status)}`}>
                          {STATUS_LABELS[apt.status]}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    );
  };

  const viewTabClass = (v: ViewMode) =>
    `px-4 py-2 text-sm font-medium rounded-md transition-colors ${
      viewMode === v
        ? "bg-[#C9A84C] text-[#1A1A1A] font-bold"
        : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
    }`;

  return (
    <div className="space-y-4 h-full flex flex-col">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-3xl font-serif font-bold text-[#2D5A3D] dark:text-[#7CB87A]">Agenda</h1>
          <p className="text-muted-foreground mt-0.5 text-sm">Gerencie os agendamentos do salão.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {/* Professional filter */}
          <Select value={selectedProfessionalId} onValueChange={setSelectedProfessionalId}>
            <SelectTrigger className="w-44 h-9 text-sm">
              <SelectValue placeholder="Todos profissionais" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos profissionais</SelectItem>
              {professionals?.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            onClick={() => setIsAddOpen(true)}
            className="bg-[#2D5A3D] hover:bg-[#1A3A26] text-white h-9"
          >
            <Plus className="h-4 w-4 mr-2" /> Novo Agendamento
          </Button>
        </div>
      </div>

      {/* View switcher + navigation */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex gap-1 bg-muted/50 p-1 rounded-lg">
          <button className={viewTabClass("day")} onClick={() => setViewMode("day")}>Dia</button>
          <button className={viewTabClass("week")} onClick={() => setViewMode("week")}>Semana</button>
          <button className={viewTabClass("month")} onClick={() => setViewMode("month")}>Mês</button>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => navigate(-1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-sm font-medium capitalize min-w-[200px] text-center">{navLabel}</span>
          <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => navigate(1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          {!isSameDay(selectedDate, new Date()) && viewMode === "day" && (
            <Button
              variant="link"
              size="sm"
              className="text-[#2D5A3D] h-8 px-2"
              onClick={() => setSelectedDate(startOfDay(new Date()))}
            >
              Hoje
            </Button>
          )}
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 overflow-hidden flex flex-col">
        {viewMode === "day" && <DayView />}
        {viewMode === "week" && <WeekView />}
        {viewMode === "month" && <MonthView />}
      </div>

      {/* Appointment detail modal */}
      <Dialog open={!!detailApt} onOpenChange={() => setDetailApt(null)}>
        {detailApt && (
          <DialogContent className="sm:max-w-[480px]">
            <DialogHeader>
              <DialogTitle className="text-xl font-serif">{detailApt.clientName}</DialogTitle>
            </DialogHeader>
            <div className="space-y-3 py-2">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Scissors className="h-4 w-4 text-[#C9A84C]" />
                {detailApt.serviceName} — {detailApt.durationMinutes} min
              </div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <User className="h-4 w-4 text-[#C9A84C]" />
                {detailApt.professionalName}
              </div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Clock className="h-4 w-4 text-[#C9A84C]" />
                {format(new Date(detailApt.scheduledAt), "EEEE, dd 'de' MMMM 'de' yyyy 'às' HH:mm", { locale: ptBR })}
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-xs px-2.5 py-1 rounded-full font-bold ${statusBadgeClass(detailApt.status)}`}>
                  {STATUS_LABELS[detailApt.status]}
                </span>
                <span className="text-sm font-semibold text-[#2D5A3D] dark:text-[#7CB87A]">
                  {(detailApt.price as number).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                </span>
              </div>
              {detailApt.notes && (
                <p className="text-sm text-muted-foreground italic border-t pt-2">"{detailApt.notes}"</p>
              )}
            </div>

            <div className="flex flex-wrap gap-2 pt-2 border-t">
              {detailApt.status === "pending" && (
                <>
                  <Button
                    size="sm"
                    className="bg-[#2D5A3D] hover:bg-[#1A3A26] text-white"
                    onClick={() => handleStatusChange(detailApt.id, "confirmed")}
                  >
                    <Check className="h-4 w-4 mr-1" /> Confirmar
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-rose-600 border-rose-200 hover:bg-rose-50"
                    onClick={() => handleStatusChange(detailApt.id, "refused")}
                  >
                    <X className="h-4 w-4 mr-1" /> Recusar
                  </Button>
                </>
              )}
              {detailApt.status === "confirmed" && (
                <Button
                  size="sm"
                  className="bg-[#2D5A3D] hover:bg-[#1A3A26]"
                  onClick={() => handleStatusChange(detailApt.id, "completed")}
                >
                  <Check className="h-4 w-4 mr-1" /> Marcar Concluído
                </Button>
              )}
              {["pending", "confirmed"].includes(detailApt.status) && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleStatusChange(detailApt.id, "cancelled")}
                >
                  Cancelar
                </Button>
              )}
            </div>
          </DialogContent>
        )}
      </Dialog>

      {/* Add appointment dialog */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Novo Agendamento</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Cliente *</Label>
              <Select value={formData.clientId} onValueChange={(v) => setFormData({ ...formData, clientId: v })}>
                <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {clients?.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Profissional *</Label>
              <Select value={formData.professionalId} onValueChange={(v) => setFormData({ ...formData, professionalId: v })}>
                <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {professionals?.filter((p) => p.active).map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Serviço *</Label>
              <Select value={formData.serviceId} onValueChange={(v) => setFormData({ ...formData, serviceId: v })}>
                <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {services?.filter((s) => s.active).map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name} ({s.durationMinutes} min)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Horário *</Label>
              <Select value={formData.time} onValueChange={(v) => setFormData({ ...formData, time: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TIME_SLOTS.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)}>Cancelar</Button>
              <Button type="submit" className="bg-[#C9A84C] hover:bg-[#B8973B] text-[#1A1A1A]" disabled={createApt.isPending}>
                Agendar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
