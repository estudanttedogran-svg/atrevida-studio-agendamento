import { useGetDashboardSummary, useGetTodayAppointments, getGetDashboardSummaryQueryKey, getGetTodayAppointmentsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar, Users, UserCheck, Scissors, TrendingUp, Bell } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

export default function Dashboard() {
  const { data: summary, isLoading: loadingSummary } = useGetDashboardSummary({
    query: { queryKey: getGetDashboardSummaryQueryKey() }
  });
  const { data: appointments, isLoading: loadingAppointments } = useGetTodayAppointments({
    query: { queryKey: getGetTodayAppointmentsQueryKey() }
  });

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="bg-[#2D5A3D] text-white border-none shadow-md">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-white/80">Agendamentos Hoje</CardTitle>
            <Calendar className="h-4 w-4 text-[#C9A84C]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{loadingSummary ? "-" : summary?.totalAppointmentsToday}</div>
          </CardContent>
        </Card>
        
        <Card className="shadow-md border-border/50">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Faturamento Hoje</CardTitle>
            <TrendingUp className="h-4 w-4 text-[#2D5A3D]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-[#2D5A3D]">{loadingSummary ? "-" : formatCurrency(summary?.revenueToday || 0)}</div>
            <p className="text-xs text-muted-foreground mt-1">Mês: {loadingSummary ? "-" : formatCurrency(summary?.revenueThisMonth || 0)}</p>
          </CardContent>
        </Card>
        
        <Card className="shadow-md border-border/50">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total de Clientes</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{loadingSummary ? "-" : summary?.totalClientsCount}</div>
          </CardContent>
        </Card>
        
        <Card className="shadow-md border-border/50">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Notificações Pendentes</CardTitle>
            <Bell className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{loadingSummary ? "-" : summary?.pendingNotificationsCount}</div>
          </CardContent>
        </Card>
      </div>

      <div className="mt-8">
        <h3 className="text-xl font-serif font-medium text-[#2D5A3D] dark:text-[#7CB87A] mb-4">Agenda de Hoje</h3>
        <Card className="shadow-sm border-border/50">
          <CardContent className="p-0">
            {loadingAppointments ? (
              <div className="p-6 text-center text-muted-foreground">Carregando agendamentos...</div>
            ) : appointments?.length === 0 ? (
              <div className="p-6 text-center text-muted-foreground">Nenhum agendamento para hoje.</div>
            ) : (
              <div className="divide-y">
                {appointments?.map((apt) => (
                  <div key={apt.id} className="p-4 flex items-center justify-between hover:bg-muted/50 transition-colors">
                    <div className="flex flex-col gap-1">
                      <span className="font-medium text-foreground">{apt.clientName}</span>
                      <span className="text-sm text-muted-foreground">{apt.serviceName} • com {apt.professionalName}</span>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className="font-semibold text-[#2D5A3D] dark:text-[#7CB87A]">
                        {format(new Date(apt.scheduledAt), "HH:mm", { locale: ptBR })}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-[#C9A84C]/20 text-[#C9A84C] font-medium border border-[#C9A84C]/30">
                        {apt.status === 'pending' ? 'Pendente' : 
                         apt.status === 'confirmed' ? 'Confirmado' : 
                         apt.status === 'completed' ? 'Concluído' : 'Cancelado'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
