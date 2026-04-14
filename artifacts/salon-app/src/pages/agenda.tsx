import { useState } from "react";
import { 
  useListAppointments, 
  useCreateAppointment, 
  useUpdateAppointment, 
  useListProfessionals,
  useListServices,
  useListClients,
  getListAppointmentsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Plus, Calendar as CalendarIcon, Clock, User, Scissors, Check, X } from "lucide-react";
import { format, addDays, subDays, startOfDay, isSameDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";

export default function Agenda() {
  const [selectedDate, setSelectedDate] = useState<Date>(startOfDay(new Date()));
  const [selectedProfessionalId, setSelectedProfessionalId] = useState<string>("all");
  
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [formData, setFormData] = useState({
    clientId: "",
    professionalId: "",
    serviceId: "",
    time: "10:00",
    notes: ""
  });

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const formattedDate = format(selectedDate, 'yyyy-MM-dd');
  
  const { data: appointments, isLoading } = useListAppointments({
    query: { 
      queryKey: [...getListAppointmentsQueryKey(), formattedDate, selectedProfessionalId],
    }
  }, { 
    query: {
      date: formattedDate,
      professionalId: selectedProfessionalId === "all" ? undefined : selectedProfessionalId
    }
  });

  const { data: professionals } = useListProfessionals({ query: { queryKey: ["professionals"] }});
  const { data: services } = useListServices({ query: { queryKey: ["services"] }});
  const { data: clients } = useListClients({ query: { queryKey: ["clients"] }});

  const createApt = useCreateAppointment();
  const updateApt = useUpdateAppointment();

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.clientId || !formData.professionalId || !formData.serviceId || !formData.time) {
      toast({ title: "Preencha todos os campos obrigatórios.", variant: "destructive" });
      return;
    }

    const scheduledAt = new Date(`${formattedDate}T${formData.time}:00`).toISOString();

    createApt.mutate({
      data: {
        clientId: formData.clientId,
        professionalId: formData.professionalId,
        serviceId: formData.serviceId,
        scheduledAt,
        notes: formData.notes
      }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListAppointmentsQueryKey() });
        setIsAddOpen(false);
        setFormData({ clientId: "", professionalId: "", serviceId: "", time: "10:00", notes: "" });
        toast({ title: "Agendamento criado com sucesso." });
      }
    });
  };

  const handleStatusChange = (id: string, status: "confirmed" | "completed" | "cancelled") => {
    updateApt.mutate({ id, data: { status } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListAppointmentsQueryKey() });
        toast({ title: `Status alterado para ${status}` });
      }
    });
  };

  const timeSlots = Array.from({ length: 24 }, (_, i) => {
    const hour = Math.floor(i / 2) + 8; // Start at 8 AM
    const minute = i % 2 === 0 ? "00" : "30";
    return `${hour.toString().padStart(2, '0')}:${minute}`;
  }).filter(t => t !== "20:00"); // End at 19:30

  return (
    <div className="space-y-6 h-full flex flex-col">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-[#2D5A3D] dark:text-[#7CB87A]">Agenda</h1>
          <p className="text-muted-foreground mt-1">Gerencie os agendamentos do dia.</p>
        </div>

        <Button onClick={() => setIsAddOpen(true)} className="bg-[#2D5A3D] hover:bg-[#1A3A26] text-white">
          <Plus className="h-4 w-4 mr-2" /> Novo Agendamento
        </Button>
      </div>

      <div className="flex flex-col md:flex-row gap-6 flex-1 overflow-hidden">
        {/* Sidebar filters */}
        <div className="w-full md:w-64 space-y-6 shrink-0">
          <Card className="border-border/50">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Data</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between bg-muted/50 p-2 rounded-md">
                <Button variant="ghost" size="icon" onClick={() => setSelectedDate(subDays(selectedDate, 1))}>
                  &lt;
                </Button>
                <div className="font-medium text-center">
                  <div className="capitalize">{format(selectedDate, "EEEE", { locale: ptBR })}</div>
                  <div className="text-sm text-muted-foreground">{format(selectedDate, "dd/MM/yyyy")}</div>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setSelectedDate(addDays(selectedDate, 1))}>
                  &gt;
                </Button>
              </div>
              {!isSameDay(selectedDate, new Date()) && (
                <Button variant="link" className="w-full mt-2 text-[#2D5A3D]" onClick={() => setSelectedDate(startOfDay(new Date()))}>
                  Ir para Hoje
                </Button>
              )}
            </CardContent>
          </Card>

          <Card className="border-border/50">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Profissional</CardTitle>
            </CardHeader>
            <CardContent>
              <Select value={selectedProfessionalId} onValueChange={setSelectedProfessionalId}>
                <SelectTrigger>
                  <SelectValue placeholder="Todos profissionais" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos profissionais</SelectItem>
                  {professionals?.map(p => (
                    <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>
        </div>

        {/* Main Calendar View */}
        <Card className="flex-1 border-border/50 shadow-sm flex flex-col overflow-hidden">
          <div className="p-4 border-b bg-muted/20 flex items-center gap-2">
            <CalendarIcon className="h-5 w-5 text-[#C9A84C]" />
            <h2 className="font-semibold text-lg">Agendamentos</h2>
          </div>
          <CardContent className="p-0 flex-1 overflow-y-auto">
            {isLoading ? (
              <div className="p-12 text-center text-muted-foreground">Carregando agenda...</div>
            ) : appointments?.length === 0 ? (
              <div className="p-12 text-center flex flex-col items-center justify-center h-full">
                <CalendarIcon className="h-12 w-12 text-muted-foreground/30 mb-4" />
                <p className="text-lg font-medium">Nenhum agendamento</p>
                <p className="text-muted-foreground">Não há agendamentos para esta data.</p>
              </div>
            ) : (
              <div className="divide-y">
                {appointments?.map(apt => (
                  <div key={apt.id} className="flex p-4 hover:bg-muted/30 transition-colors">
                    <div className="w-20 shrink-0 font-bold text-lg text-[#2D5A3D] dark:text-[#7CB87A] flex flex-col items-center justify-start pt-1">
                      {format(new Date(apt.scheduledAt), "HH:mm")}
                      <div className="text-xs font-normal text-muted-foreground mt-1">
                        {apt.durationMinutes} min
                      </div>
                    </div>
                    
                    <div className={`flex-1 rounded-lg border p-4 ${
                      apt.status === 'completed' ? 'bg-muted/50 border-muted opacity-75' :
                      apt.status === 'cancelled' ? 'bg-red-50/50 border-red-100 opacity-50 dark:bg-red-950/10 dark:border-red-900/30' :
                      'bg-white border-[#C9A84C]/30 shadow-sm dark:bg-black/20'
                    }`}>
                      <div className="flex justify-between items-start mb-2">
                        <div className="font-semibold text-lg">{apt.clientName}</div>
                        <div className="flex gap-2">
                          <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                            apt.status === 'pending' ? 'bg-yellow-100 text-yellow-800 border border-yellow-200' :
                            apt.status === 'confirmed' ? 'bg-blue-100 text-blue-800 border border-blue-200' :
                            apt.status === 'completed' ? 'bg-green-100 text-green-800 border border-green-200' :
                            'bg-red-100 text-red-800 border border-red-200'
                          }`}>
                            {apt.status === 'pending' ? 'Pendente' : 
                             apt.status === 'confirmed' ? 'Confirmado' : 
                             apt.status === 'completed' ? 'Concluído' : 'Cancelado'}
                          </span>
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-y-2 text-sm mt-3">
                        <div className="flex items-center text-muted-foreground">
                          <Scissors className="h-4 w-4 mr-2 text-[#C9A84C]" /> {apt.serviceName}
                        </div>
                        <div className="flex items-center text-muted-foreground">
                          <User className="h-4 w-4 mr-2 text-[#C9A84C]" /> {apt.professionalName}
                        </div>
                        {apt.notes && (
                          <div className="col-span-2 text-muted-foreground italic mt-2 border-t pt-2">
                            "{apt.notes}"
                          </div>
                        )}
                      </div>

                      {apt.status === 'pending' && (
                        <div className="flex gap-2 mt-4 pt-3 border-t">
                          <Button size="sm" variant="outline" className="text-green-600 hover:text-green-700 border-green-200 hover:bg-green-50" onClick={() => handleStatusChange(apt.id, 'confirmed')}>
                            <Check className="h-4 w-4 mr-1" /> Confirmar
                          </Button>
                          <Button size="sm" variant="outline" className="text-red-600 hover:text-red-700 border-red-200 hover:bg-red-50" onClick={() => handleStatusChange(apt.id, 'cancelled')}>
                            <X className="h-4 w-4 mr-1" /> Cancelar
                          </Button>
                        </div>
                      )}
                      
                      {apt.status === 'confirmed' && (
                        <div className="flex gap-2 mt-4 pt-3 border-t">
                          <Button size="sm" className="bg-[#2D5A3D] hover:bg-[#1A3A26]" onClick={() => handleStatusChange(apt.id, 'completed')}>
                            <Check className="h-4 w-4 mr-1" /> Marcar Concluído
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Add Dialog */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Novo Agendamento</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Cliente *</Label>
              <Select value={formData.clientId} onValueChange={v => setFormData({...formData, clientId: v})}>
                <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {clients?.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Profissional *</Label>
              <Select value={formData.professionalId} onValueChange={v => setFormData({...formData, professionalId: v})}>
                <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {professionals?.filter(p => p.active).map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Serviço *</Label>
              <Select value={formData.serviceId} onValueChange={v => setFormData({...formData, serviceId: v})}>
                <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {services?.filter(s => s.active).map(s => <SelectItem key={s.id} value={s.id}>{s.name} ({s.durationMinutes} min)</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Horário *</Label>
              <Select value={formData.time} onValueChange={v => setFormData({...formData, time: v})}>
                <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {timeSlots.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)}>Cancelar</Button>
              <Button type="submit" className="bg-[#C9A84C] hover:bg-[#B8973B] text-[#1A1A1A]" disabled={createApt.isPending}>Agendar</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
