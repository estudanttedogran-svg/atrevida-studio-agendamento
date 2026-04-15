import { useEffect } from "react";
import { Link } from "wouter";
import {
  useGetDashboardSummary,
  useGetTodayAppointments,
  getGetDashboardSummaryQueryKey,
  getGetTodayAppointmentsQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Calendar,
  Users,
  TrendingUp,
  Bell,
  CalendarDays,
  UserCheck,
  Scissors,
  ExternalLink,
  CheckCircle2,
  Circle,
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

const TENANT_ID = "bde9f46e-812c-44e7-bd08-532518422e5e";
const BOOKING_URL = `${window.location.origin}${import.meta.env.BASE_URL ?? "/"}book/atrevida-studio`;

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  pending: { label: "Pendente", color: "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400" },
  confirmed: { label: "Confirmado", color: "bg-[#2D5A3D]/10 text-[#2D5A3D] border-[#2D5A3D]/20 dark:text-[#7CB87A]" },
  completed: { label: "Concluído", color: "bg-blue-50 text-blue-700 border-blue-100 dark:bg-blue-900/20 dark:text-blue-400" },
  cancelled: { label: "Cancelado", color: "bg-rose-50 text-rose-600 border-rose-100 dark:bg-rose-900/20 dark:text-rose-400" },
  refused: { label: "Recusado", color: "bg-rose-50 text-rose-600 border-rose-100" },
};

const formatCurrency = (value: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);

export default function Dashboard() {
  const queryClient = useQueryClient();
  const { session } = useAuth();

  const { data: summary, isLoading: loadingSummary } = useGetDashboardSummary({
    query: { queryKey: getGetDashboardSummaryQueryKey(), staleTime: 30_000 },
  });
  const { data: appointments, isLoading: loadingAppointments } = useGetTodayAppointments({
    query: { queryKey: getGetTodayAppointmentsQueryKey(), staleTime: 30_000 },
  });

  // Midnight reset: detect date change and refresh today's appointments
  useEffect(() => {
    let lastDate = new Date().toDateString();
    const interval = setInterval(() => {
      const currentDate = new Date().toDateString();
      if (currentDate !== lastDate) {
        lastDate = currentDate;
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetTodayAppointmentsQueryKey() });
      }
    }, 60_000); // check every minute
    return () => clearInterval(interval);
  }, [queryClient]);

  // Real-time: invalidate dashboard data when appointments or notifications change
  useEffect(() => {
    if (!session) return;

    const channel = supabase
      .channel("dashboard-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "appointments", filter: `tenant_id=eq.${TENANT_ID}` }, () => {
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetTodayAppointmentsQueryKey() });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: `tenant_id=eq.${TENANT_ID}` }, () => {
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [session, queryClient]);

  // Onboarding: show if no professionals AND no services
  const hasProfessionals = (summary?.totalProfessionalsCount ?? 1) > 0;
  const hasServices = (summary?.totalServicesCount ?? 1) > 0;
  const showOnboarding = !loadingSummary && !hasProfessionals && !hasServices;
  const onboardingDone = hasProfessionals && hasServices;

  return (
    <div className="space-y-6">
      {/* ── Onboarding banner ────────────────────────────────────────── */}
      {showOnboarding && (
        <div className="rounded-xl border-2 border-[#C9A84C]/40 bg-[#C9A84C]/5 p-5 md:p-6">
          <h2 className="text-xl font-serif font-bold text-[#2D5A3D] dark:text-[#7CB87A] mb-1">
            Bem-vinda ao Atrevida Studio C&R! 💚
          </h2>
          <p className="text-sm text-muted-foreground mb-4">
            Seu sistema está pronto. Vamos configurar os últimos detalhes para você começar a receber agendamentos.
          </p>
          <ul className="space-y-3 mb-5">
            {[
              {
                done: hasProfessionals,
                label: "Adicionar pelo menos uma profissional",
                href: "/professionals",
                cta: "Adicionar Profissional",
              },
              {
                done: hasServices,
                label: "Cadastrar pelo menos um serviço",
                href: "/services",
                cta: "Adicionar Serviço",
              },
              {
                done: false,
                label: "Compartilhar o link de agendamento com seus clientes",
                href: null,
                cta: null,
              },
            ].map((item, i) => (
              <li key={i} className="flex items-center gap-3">
                {item.done ? (
                  <CheckCircle2 className="h-5 w-5 text-[#2D5A3D] shrink-0" />
                ) : (
                  <Circle className="h-5 w-5 text-muted-foreground shrink-0" />
                )}
                <span className={`text-sm flex-1 ${item.done ? "line-through text-muted-foreground" : ""}`}>
                  {item.label}
                </span>
                {item.href && !item.done && (
                  <Link href={item.href}>
                    <Button size="sm" variant="outline" className="shrink-0 border-[#2D5A3D]/30 text-[#2D5A3D] dark:text-[#7CB87A] text-xs h-7">
                      {item.cta}
                    </Button>
                  </Link>
                )}
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-2 text-xs text-muted-foreground bg-white dark:bg-[#1A1A1A] rounded-lg p-3 border border-border/50">
            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#C9A84C]" />
            <span className="font-mono truncate">{BOOKING_URL}</span>
          </div>
        </div>
      )}

      {/* ── Metric cards ─────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-5">
        {/* Card 1 — Today's appointments */}
        <Card className="bg-[#2D5A3D] text-white border-none shadow-md col-span-1">
          <CardHeader className="flex flex-row items-center justify-between pb-1 pt-4 px-4">
            <CardTitle className="text-xs font-medium text-white/80 leading-tight">Agendamentos Hoje</CardTitle>
            <Calendar className="h-4 w-4 text-[#C9A84C] shrink-0" />
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="text-3xl font-bold tabular-nums">
              {loadingSummary ? <span className="opacity-40">–</span> : summary?.totalAppointmentsToday}
            </div>
          </CardContent>
        </Card>

        {/* Card 2 — This month's appointments */}
        <Card className="shadow-md border-border/50 col-span-1">
          <CardHeader className="flex flex-row items-center justify-between pb-1 pt-4 px-4">
            <CardTitle className="text-xs font-medium text-muted-foreground leading-tight">Este Mês</CardTitle>
            <CalendarDays className="h-4 w-4 text-[#2D5A3D] dark:text-[#7CB87A] shrink-0" />
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="text-3xl font-bold tabular-nums text-[#2D5A3D] dark:text-[#7CB87A]">
              {loadingSummary ? <span className="opacity-40">–</span> : (summary as any)?.appointmentsThisMonth ?? 0}
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">agendamentos</p>
          </CardContent>
        </Card>

        {/* Card 3 — Revenue today */}
        <Card className="shadow-md border-border/50 col-span-1">
          <CardHeader className="flex flex-row items-center justify-between pb-1 pt-4 px-4">
            <CardTitle className="text-xs font-medium text-muted-foreground leading-tight">Faturamento Hoje</CardTitle>
            <TrendingUp className="h-4 w-4 text-[#C9A84C] shrink-0" />
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="text-2xl font-bold text-[#C9A84C] tabular-nums">
              {loadingSummary ? <span className="opacity-40">–</span> : formatCurrency(summary?.revenueToday || 0)}
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Mês: {loadingSummary ? "–" : formatCurrency(summary?.revenueThisMonth || 0)}
            </p>
          </CardContent>
        </Card>

        {/* Card 4 — Total clients */}
        <Card className="shadow-md border-border/50 col-span-1">
          <CardHeader className="flex flex-row items-center justify-between pb-1 pt-4 px-4">
            <CardTitle className="text-xs font-medium text-muted-foreground leading-tight">Total de Clientes</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground shrink-0" />
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="text-3xl font-bold tabular-nums">
              {loadingSummary ? <span className="opacity-40">–</span> : summary?.totalClientsCount}
            </div>
          </CardContent>
        </Card>

        {/* Card 5 — Pending notifications */}
        <Card className="shadow-md border-border/50 col-span-1">
          <CardHeader className="flex flex-row items-center justify-between pb-1 pt-4 px-4">
            <CardTitle className="text-xs font-medium text-muted-foreground leading-tight">Notif. Pendentes</CardTitle>
            <Bell className="h-4 w-4 text-muted-foreground shrink-0" />
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="text-3xl font-bold tabular-nums">
              {loadingSummary ? (
                <span className="opacity-40">–</span>
              ) : (
                <span className={summary?.pendingNotificationsCount ? "text-[#C9A84C]" : ""}>
                  {summary?.pendingNotificationsCount}
                </span>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ── Today's agenda ───────────────────────────────────────────── */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xl font-serif font-medium text-[#2D5A3D] dark:text-[#7CB87A]">
            Agenda de Hoje
          </h3>
          <Link href="/agenda">
            <Button variant="ghost" size="sm" className="text-muted-foreground text-xs gap-1 hover:text-[#2D5A3D] dark:hover:text-[#7CB87A]">
              Ver agenda completa <ExternalLink className="h-3 w-3" />
            </Button>
          </Link>
        </div>

        <Card className="shadow-sm border-border/50">
          <CardContent className="p-0">
            {loadingAppointments ? (
              <div className="divide-y">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="p-4 flex items-center justify-between animate-pulse">
                    <div className="space-y-2">
                      <div className="h-4 bg-muted rounded w-32" />
                      <div className="h-3 bg-muted rounded w-48" />
                    </div>
                    <div className="h-6 bg-muted rounded w-16" />
                  </div>
                ))}
              </div>
            ) : appointments?.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 px-6 text-center">
                <div className="w-14 h-14 rounded-full bg-[#2D5A3D]/10 flex items-center justify-center mb-4">
                  <CalendarDays className="h-7 w-7 text-[#2D5A3D]/40 dark:text-[#7CB87A]/40" />
                </div>
                <p className="text-base font-medium text-muted-foreground">Nenhum agendamento para hoje</p>
                <p className="text-sm text-muted-foreground/70 mt-1">
                  Quando clientes agendarem, eles aparecerão aqui em tempo real.
                </p>
                <Link href="/book/atrevida-studio" className="mt-4">
                  <Button variant="outline" size="sm" className="border-[#2D5A3D]/30 text-[#2D5A3D] dark:text-[#7CB87A] gap-2">
                    <ExternalLink className="h-3.5 w-3.5" />
                    Abrir página de agendamento
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-border/50">
                {appointments?.map((apt) => {
                  const statusInfo = STATUS_LABELS[apt.status] ?? STATUS_LABELS.pending;
                  return (
                    <div key={apt.id} className="p-4 flex items-center justify-between gap-4 hover:bg-muted/30 transition-colors">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-[#2D5A3D]/10 flex items-center justify-center shrink-0">
                          <span className="text-sm font-semibold text-[#2D5A3D] dark:text-[#7CB87A]">
                            {apt.clientName?.charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-foreground truncate">{apt.clientName}</p>
                          <p className="text-sm text-muted-foreground truncate">
                            {apt.serviceName} · {apt.professionalName}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span className="font-semibold text-[#2D5A3D] dark:text-[#7CB87A] tabular-nums">
                          {format(new Date(apt.scheduledAt), "HH:mm", { locale: ptBR })}
                        </span>
                        <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${statusInfo.color}`}>
                          {statusInfo.label}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Quick access for newly setup tenants ─────────────────────── */}
      {onboardingDone && !loadingSummary && (
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { href: "/professionals", label: "Profissionais", count: summary?.totalProfessionalsCount, icon: UserCheck, color: "text-[#2D5A3D] dark:text-[#7CB87A]" },
            { href: "/services", label: "Serviços", count: summary?.totalServicesCount, icon: Scissors, color: "text-[#C9A84C]" },
            { href: "/notifications", label: "Pendentes", count: summary?.pendingNotificationsCount, icon: Bell, color: summary?.pendingNotificationsCount ? "text-[#C9A84C]" : "text-muted-foreground" },
          ].map((item) => (
            <Link key={item.href} href={item.href}>
              <Card className="shadow-sm border-border/50 hover:border-[#2D5A3D]/30 transition-colors cursor-pointer group">
                <CardContent className="p-4 flex items-center gap-3">
                  <item.icon className={`h-5 w-5 shrink-0 ${item.color} group-hover:scale-110 transition-transform`} />
                  <div>
                    <p className="text-xs text-muted-foreground">{item.label}</p>
                    <p className="text-lg font-bold tabular-nums">{item.count ?? 0}</p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
