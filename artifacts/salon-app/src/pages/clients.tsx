import { useState } from "react";
import {
  useListClients,
  useCreateClient,
  useUpdateClient,
  useDeleteClient,
  useGetClientAppointments,
  getListClientsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Search,
  Plus,
  MoreVertical,
  Edit2,
  Trash2,
  Phone,
  Mail,
  Clock,
  Users,
  History,
  MessageCircle,
  Scissors,
  User,
  CalendarCheck,
  TrendingUp,
  FileText,
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { buildWhatsAppLink, buildClientContactMessage } from "@/utils/whatsapp";

const STATUS_LABELS: Record<string, string> = {
  pending: "Pendente",
  confirmed: "Confirmado",
  completed: "Concluído",
  cancelled: "Cancelado",
  refused: "Recusado",
};

function statusBadgeVariant(status: string): "default" | "secondary" | "outline" {
  if (status === "completed") return "default";
  if (status === "confirmed") return "secondary";
  return "outline";
}

function statusBadgeClass(status: string) {
  switch (status) {
    case "confirmed":
      return "bg-[#2D5A3D] text-white";
    case "pending":
      return "bg-[#C9A84C] text-[#1A1A1A]";
    case "completed":
      return "bg-[#7CB87A]/20 text-[#2D5A3D] border border-[#7CB87A]/30";
    default:
      return "bg-muted text-muted-foreground";
  }
}

function formatPrice(price: number) {
  return price.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

// History panel for a specific client
function ClientHistoryPanel({
  clientId,
  onClose,
}: {
  clientId: string;
  onClose: () => void;
}) {
  const { data, isLoading } = useGetClientAppointments(clientId);

  const client = data?.client;
  const appointments = data?.appointments ?? [];
  const totalAppointments = data?.totalAppointments ?? 0;
  const totalSpent = data?.totalSpent ?? 0;
  const mostFrequentService = data?.mostFrequentService ?? null;
  const lastVisitAt = data?.lastVisitAt ?? null;

  const handleContact = () => {
    if (!client?.phone) return;
    const firstName = client.name.split(" ")[0];
    const msg = buildClientContactMessage({
      firstName,
      serviceName: mostFrequentService ?? "nossos serviços",
    });
    window.open(buildWhatsAppLink(client.phone, msg), "_blank");
  };

  return (
    <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
      <SheetHeader className="pb-4">
        <SheetTitle className="text-2xl font-serif text-[#2D5A3D] dark:text-[#7CB87A]">
          {client?.name ?? "Carregando..."}
        </SheetTitle>
        {client && (
          <div className="flex flex-col gap-1 text-sm text-muted-foreground">
            {client.phone && (
              <span className="flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5" /> {client.phone}
              </span>
            )}
            {client.email && (
              <span className="flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5" /> {client.email}
              </span>
            )}
          </div>
        )}
      </SheetHeader>

      {/* Contact button */}
      {client?.phone && (
        <Button
          className="w-full bg-[#C9A84C] hover:bg-[#B8973B] text-[#1A1A1A] mb-5"
          onClick={handleContact}
        >
          <MessageCircle className="h-4 w-4 mr-2" /> Entrar em contato
        </Button>
      )}

      {/* Summary stats */}
      <div className="grid grid-cols-2 gap-3 mb-5">
        <Card className="border-border/50">
          <CardContent className="p-3 flex items-center gap-2">
            <CalendarCheck className="h-5 w-5 text-[#C9A84C] shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground">Total visitas</p>
              <p className="text-xl font-bold text-[#2D5A3D] dark:text-[#7CB87A]">
                {totalAppointments}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-border/50">
          <CardContent className="p-3 flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-[#C9A84C] shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground">Total gasto</p>
              <p className="text-lg font-bold text-[#2D5A3D] dark:text-[#7CB87A]">
                {formatPrice(totalSpent)}
              </p>
            </div>
          </CardContent>
        </Card>
        {mostFrequentService && (
          <Card className="border-border/50">
            <CardContent className="p-3 flex items-center gap-2">
              <Scissors className="h-5 w-5 text-[#C9A84C] shrink-0" />
              <div>
                <p className="text-xs text-muted-foreground">Serviço preferido</p>
                <p className="text-sm font-semibold truncate">{mostFrequentService}</p>
              </div>
            </CardContent>
          </Card>
        )}
        {lastVisitAt && (
          <Card className="border-border/50">
            <CardContent className="p-3 flex items-center gap-2">
              <Clock className="h-5 w-5 text-[#C9A84C] shrink-0" />
              <div>
                <p className="text-xs text-muted-foreground">Última visita</p>
                <p className="text-sm font-semibold">
                  {format(new Date(lastVisitAt), "dd/MM/yyyy", { locale: ptBR })}
                </p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Appointment history */}
      <div>
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
          <History className="h-4 w-4" /> Histórico de Agendamentos
        </h3>
        {isLoading ? (
          <p className="text-sm text-muted-foreground py-4 text-center">Carregando...</p>
        ) : !appointments.length ? (
          <p className="text-sm text-muted-foreground py-4 text-center">
            Nenhum agendamento encontrado.
          </p>
        ) : (
          <div className="space-y-2">
            {appointments.map((apt) => (
              <div
                key={apt.id}
                className="rounded-lg border border-border/60 p-3 bg-card"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold">{apt.serviceName}</p>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${statusBadgeClass(apt.status)}`}>
                        {STATUS_LABELS[apt.status]}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                      <User className="h-3 w-3" /> {apt.professionalName}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {format(new Date(apt.scheduledAt), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                    </p>
                  </div>
                  <p className="text-sm font-semibold text-[#2D5A3D] dark:text-[#7CB87A] shrink-0">
                    {formatPrice(apt.price)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </SheetContent>
  );
}

export default function Clients() {
  const [search, setSearch] = useState("");
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [selectedClient, setSelectedClient] = useState<any>(null);
  const [historyClientId, setHistoryClientId] = useState<string | null>(null);

  const [formData, setFormData] = useState({ name: "", email: "", phone: "", notes: "" });

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: clients, isLoading } = useListClients(
    { search: search.length > 1 ? search : undefined },
    { query: { queryKey: [...getListClientsQueryKey(), search] } }
  );

  const createClient = useCreateClient();
  const updateClient = useUpdateClient();
  const deleteClient = useDeleteClient();

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    createClient.mutate(
      { data: formData },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListClientsQueryKey() });
          setIsAddOpen(false);
          setFormData({ name: "", email: "", phone: "", notes: "" });
          toast({ title: "Cliente adicionado com sucesso." });
        },
      }
    );
  };

  const handleUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClient) return;
    updateClient.mutate(
      { id: selectedClient.id, data: formData },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListClientsQueryKey() });
          setIsEditOpen(false);
          toast({ title: "Cliente atualizado com sucesso." });
        },
      }
    );
  };

  const handleDelete = () => {
    if (!selectedClient) return;
    deleteClient.mutate(
      { id: selectedClient.id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListClientsQueryKey() });
          setIsDeleteOpen(false);
          toast({ title: "Cliente removido com sucesso." });
        },
      }
    );
  };

  const openEdit = (client: any) => {
    setSelectedClient(client);
    setFormData({
      name: client.name,
      email: client.email || "",
      phone: client.phone || "",
      notes: client.notes || "",
    });
    setIsEditOpen(true);
  };

  const openDelete = (client: any) => {
    setSelectedClient(client);
    setIsDeleteOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-[#2D5A3D] dark:text-[#7CB87A]">Clientes</h1>
          <p className="text-muted-foreground mt-1">Gerencie a base de clientes do salão.</p>
        </div>

        <div className="flex w-full sm:w-auto gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por nome ou telefone..."
              className="pl-8 bg-background"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
            <DialogTrigger asChild>
              <Button className="bg-[#2D5A3D] hover:bg-[#1A3A26] text-white">
                <Plus className="h-4 w-4 mr-2" /> Novo Cliente
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
              <DialogHeader>
                <DialogTitle>Adicionar Novo Cliente</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreate} className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Nome Completo *</Label>
                  <Input
                    id="name"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">WhatsApp</Label>
                  <Input
                    id="phone"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="(48) 99999-0000"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">E-mail</Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="notes">Observações</Label>
                  <Input
                    id="notes"
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    placeholder="Preferências, alergias, etc."
                  />
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)}>
                    Cancelar
                  </Button>
                  <Button
                    type="submit"
                    className="bg-[#C9A84C] hover:bg-[#B8973B] text-[#1A1A1A]"
                    disabled={createClient.isPending}
                  >
                    Salvar
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Client grid */}
      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Carregando clientes...</div>
      ) : !clients?.length ? (
        <Card className="bg-muted/30 border-dashed text-center py-12">
          <CardContent>
            <Users className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
            <p className="text-lg font-medium">Nenhum cliente encontrado</p>
            <p className="text-sm text-muted-foreground">
              Adicione seu primeiro cliente ou tente outra busca.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {clients.map((client) => (
            <Card
              key={client.id}
              className="hover:shadow-md transition-shadow cursor-pointer group"
              onClick={() => setHistoryClientId(client.id)}
            >
              <CardHeader className="p-4 pb-2 flex flex-row items-start justify-between">
                <div className="flex-1 min-w-0">
                  <CardTitle className="text-lg font-semibold truncate">{client.name}</CardTitle>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      className="h-8 w-8 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="sr-only">Abrir menu</span>
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      onClick={(e) => {
                        e.stopPropagation();
                        openEdit(client);
                      }}
                    >
                      <Edit2 className="mr-2 h-4 w-4" /> Editar
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={(e) => {
                        e.stopPropagation();
                        openDelete(client);
                      }}
                      className="text-rose-600"
                    >
                      <Trash2 className="mr-2 h-4 w-4" /> Excluir
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </CardHeader>
              <CardContent className="p-4 pt-2 space-y-2">
                {client.phone && (
                  <div className="flex items-center text-sm text-muted-foreground">
                    <Phone className="mr-2 h-4 w-4 shrink-0" /> {client.phone}
                  </div>
                )}
                {client.email && (
                  <div className="flex items-center text-sm text-muted-foreground truncate">
                    <Mail className="mr-2 h-4 w-4 shrink-0" /> {client.email}
                  </div>
                )}
                <div className="flex items-center justify-between mt-4 pt-4 border-t">
                  <div className="text-xs flex items-center gap-1 text-muted-foreground">
                    <History className="h-3.5 w-3.5" />
                    <span className="font-semibold text-foreground">{client.totalVisits}</span>{" "}
                    {client.totalVisits === 1 ? "visita" : "visitas"}
                    {client.lastVisitAt && (
                      <span className="ml-1 text-muted-foreground/60">
                        · {format(new Date(client.lastVisitAt), "dd/MM/yy", { locale: ptBR })}
                      </span>
                    )}
                  </div>
                  {client.notes ? (
                    <Dialog>
                      <DialogTrigger asChild>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 text-xs px-2 text-[#2D5A3D] dark:text-[#7CB87A] hover:bg-[#2D5A3D]/10"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <FileText className="h-3 w-3 mr-1" /> Observação
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-sm" onClick={(e) => e.stopPropagation()}>
                        <DialogHeader>
                          <DialogTitle className="font-serif text-[#2D5A3D]">
                            Observação — {client.name}
                          </DialogTitle>
                        </DialogHeader>
                        <p className="text-sm text-foreground/80 leading-relaxed whitespace-pre-wrap">
                          {client.notes}
                        </p>
                      </DialogContent>
                    </Dialog>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Client history side panel */}
      <Sheet open={!!historyClientId} onOpenChange={() => setHistoryClientId(null)}>
        {historyClientId && (
          <ClientHistoryPanel
            clientId={historyClientId}
            onClose={() => setHistoryClientId(null)}
          />
        )}
      </Sheet>

      {/* Edit dialog */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Editar Cliente</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUpdate} className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="edit-name">Nome Completo *</Label>
              <Input
                id="edit-name"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-phone">WhatsApp</Label>
              <Input
                id="edit-phone"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-email">E-mail</Label>
              <Input
                id="edit-email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-notes">Observações</Label>
              <Input
                id="edit-notes"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsEditOpen(false)}>
                Cancelar
              </Button>
              <Button
                type="submit"
                className="bg-[#C9A84C] hover:bg-[#B8973B] text-[#1A1A1A]"
                disabled={updateClient.isPending}
              >
                Salvar Alterações
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete dialog */}
      <AlertDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir cliente?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação não pode ser desfeita. O cliente{" "}
              <strong>{selectedClient?.name}</strong> e todos os seus registros serão
              permanentemente removidos.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-rose-600 hover:bg-rose-700 text-white"
            >
              Sim, excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
