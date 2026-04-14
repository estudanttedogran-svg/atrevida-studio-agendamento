import { useState } from "react";
import {
  useListServices,
  useCreateService,
  useUpdateService,
  useDeleteService,
  useListServiceProfessionals,
  useCreateServiceProfessional,
  useDeleteServiceProfessional,
  useListProfessionals,
  getListServicesQueryKey,
  getListServiceProfessionalsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Plus, MoreVertical, Edit2, Trash2, Clock, Scissors, Users, X } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

const CATEGORY_SUGGESTIONS = [
  "Cabelo", "Tratamento", "Unhas", "Estética", "Sobrancelha", "Massagem", "Depilação"
];

type FormData = {
  name: string;
  category: string;
  description: string;
  price: number;
  durationMinutes: number;
  intervalOverrideMinutes: number | null;
  active: boolean;
};

const DEFAULT_FORM: FormData = {
  name: "",
  category: "",
  description: "",
  price: 0,
  durationMinutes: 60,
  intervalOverrideMinutes: null,
  active: true,
};

function getInitials(name: string) {
  return name.split(" ").map(n => n[0]).join("").substring(0, 2).toUpperCase();
}

function ServiceForm({
  formData,
  setFormData,
  onSubmit,
  isPending,
  onCancel,
  submitLabel,
}: {
  formData: FormData;
  setFormData: (d: FormData) => void;
  onSubmit: (e: React.FormEvent) => void;
  isPending: boolean;
  onCancel: () => void;
  submitLabel: string;
}) {
  const formatPriceDisplay = (v: number) =>
    new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v);

  return (
    <form onSubmit={onSubmit}>
      <ScrollArea className="max-h-[70vh] pr-4">
        <div className="space-y-5 py-2">
          <div className="space-y-2">
            <Label htmlFor="svc-name">Nome do Serviço *</Label>
            <Input
              id="svc-name"
              required
              value={formData.name}
              onChange={e => setFormData({ ...formData, name: e.target.value })}
              placeholder="Ex: Corte Feminino"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="svc-category">Categoria</Label>
            <Input
              id="svc-category"
              list="category-suggestions"
              value={formData.category}
              onChange={e => setFormData({ ...formData, category: e.target.value })}
              placeholder="Cabelo, Unhas, Estética..."
            />
            <datalist id="category-suggestions">
              {CATEGORY_SUGGESTIONS.map(c => <option key={c} value={c} />)}
            </datalist>
          </div>

          <div className="space-y-2">
            <Label htmlFor="svc-description">Descrição</Label>
            <Textarea
              id="svc-description"
              rows={2}
              value={formData.description}
              onChange={e => setFormData({ ...formData, description: e.target.value })}
              placeholder="Breve descrição do serviço..."
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="svc-price">Valor (R$) *</Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">R$</span>
              <Input
                id="svc-price"
                type="number"
                step="0.01"
                min={0}
                required
                className="pl-9"
                value={formData.price}
                onChange={e => setFormData({ ...formData, price: Number(e.target.value) })}
              />
            </div>
            {formData.price > 0 && (
              <p className="text-xs text-muted-foreground">
                Exibido para clientes como: <strong>R$ {formatPriceDisplay(formData.price)}</strong>
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="svc-duration">Duração (minutos) *</Label>
              <Input
                id="svc-duration"
                type="number"
                min={5}
                required
                value={formData.durationMinutes}
                onChange={e => setFormData({ ...formData, durationMinutes: Number(e.target.value) })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="svc-interval">
                Intervalo pós-serviço (min)
                <span className="text-muted-foreground text-xs ml-1">(opcional)</span>
              </Label>
              <Input
                id="svc-interval"
                type="number"
                min={0}
                placeholder="Padrão: da profissional"
                value={formData.intervalOverrideMinutes ?? ""}
                onChange={e => setFormData({
                  ...formData,
                  intervalOverrideMinutes: e.target.value === "" ? null : Number(e.target.value)
                })}
              />
            </div>
          </div>
        </div>
      </ScrollArea>
      <DialogFooter className="pt-4 border-t mt-4">
        <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>
        <Button
          type="submit"
          className="bg-[#C9A84C] hover:bg-[#B8973B] text-[#1A1A1A] font-medium"
          disabled={isPending}
        >
          {submitLabel}
        </Button>
      </DialogFooter>
    </form>
  );
}

function ServiceProfessionalsPanel({ serviceId, serviceName }: { serviceId: string; serviceName: string }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: relationships } = useListServiceProfessionals(
    { serviceId },
    { query: { queryKey: getListServiceProfessionalsQueryKey({ serviceId }) } }
  );

  const { data: allProfessionals } = useListProfessionals({
    query: { queryKey: ["professionals"] }
  });

  const createRel = useCreateServiceProfessional();
  const deleteRel = useDeleteServiceProfessional();

  const linkedIds = new Set(relationships?.map(r => r.professionalId) ?? []);
  const unlinkedProfessionals = allProfessionals?.filter(p => p.active && !linkedIds.has(p.id)) ?? [];

  const handleLink = (professionalId: string) => {
    createRel.mutate({ data: { serviceId, professionalId } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListServiceProfessionalsQueryKey({ serviceId }) });
        toast({ title: "Profissional vinculada ao serviço." });
      },
      onError: () => toast({ title: "Erro ao vincular profissional.", variant: "destructive" }),
    });
  };

  const handleUnlink = (relId: string) => {
    deleteRel.mutate({ id: relId }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListServiceProfessionalsQueryKey({ serviceId }) });
        toast({ title: "Profissional desvinculada do serviço." });
      }
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-medium text-foreground mb-1">Profissionais que realizam este serviço:</p>
        {relationships && relationships.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {relationships.map(r => (
              <div
                key={r.id}
                className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#2D5A3D]/10 border border-[#2D5A3D]/20 text-sm"
              >
                <Avatar className="h-5 w-5">
                  <AvatarFallback className="text-[10px] bg-[#2D5A3D] text-white">
                    {getInitials(r.professionalName ?? "")}
                  </AvatarFallback>
                </Avatar>
                <span className="text-[#2D5A3D] dark:text-[#7CB87A] font-medium">{r.professionalName}</span>
                <button
                  onClick={() => handleUnlink(r.id)}
                  className="text-muted-foreground hover:text-red-500 transition-colors ml-1"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Nenhuma profissional vinculada.</p>
        )}
      </div>

      {unlinkedProfessionals.length > 0 && (
        <div>
          <p className="text-xs text-muted-foreground mb-2">Adicionar profissional:</p>
          <div className="flex flex-wrap gap-2">
            {unlinkedProfessionals.map(p => (
              <button
                key={p.id}
                onClick={() => handleLink(p.id)}
                disabled={createRel.isPending}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm border border-dashed border-muted-foreground/40 text-muted-foreground hover:border-[#2D5A3D] hover:text-[#2D5A3D] transition-colors"
              >
                <Plus className="h-3 w-3" />
                {p.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Services() {
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isProfPanelOpen, setIsProfPanelOpen] = useState(false);
  const [selectedService, setSelectedService] = useState<any>(null);
  const [formData, setFormData] = useState<FormData>(DEFAULT_FORM);

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: services, isLoading } = useListServices({
    query: { queryKey: getListServicesQueryKey() }
  });

  const createSvc = useCreateService();
  const updateSvc = useUpdateService();
  const deleteSvc = useDeleteService();

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    createSvc.mutate({ data: formData }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListServicesQueryKey() });
        setIsAddOpen(false);
        setFormData(DEFAULT_FORM);
        toast({ title: "Serviço adicionado com sucesso." });
      },
      onError: () => toast({ title: "Erro ao adicionar serviço.", variant: "destructive" }),
    });
  };

  const handleUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedService) return;
    updateSvc.mutate({ id: selectedService.id, data: formData }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListServicesQueryKey() });
        setIsEditOpen(false);
        toast({ title: "Serviço atualizado com sucesso." });
      },
      onError: () => toast({ title: "Erro ao atualizar serviço.", variant: "destructive" }),
    });
  };

  const handleDelete = () => {
    if (!selectedService) return;
    deleteSvc.mutate({ id: selectedService.id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListServicesQueryKey() });
        setIsDeleteOpen(false);
        toast({ title: "Serviço removido com sucesso." });
      }
    });
  };

  const handleToggleActive = (svc: any) => {
    updateSvc.mutate({ id: svc.id, data: { active: !svc.active } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListServicesQueryKey() });
        toast({ title: svc.active ? "Serviço desativado." : "Serviço ativado." });
      }
    });
  };

  const openEdit = (svc: any) => {
    setSelectedService(svc);
    setFormData({
      name: svc.name,
      category: svc.category || "",
      description: svc.description || "",
      price: Number(svc.price),
      durationMinutes: svc.durationMinutes,
      intervalOverrideMinutes: svc.intervalOverrideMinutes ?? null,
      active: svc.active,
    });
    setIsEditOpen(true);
  };

  const openProfPanel = (svc: any) => {
    setSelectedService(svc);
    setIsProfPanelOpen(true);
  };

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);

  const servicesByCategory = services?.reduce((acc: any, svc) => {
    const cat = svc.category || "Outros";
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(svc);
    return acc;
  }, {}) ?? {};

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-[#2D5A3D] dark:text-[#7CB87A]">Catálogo de Serviços</h1>
          <p className="text-muted-foreground mt-1">Gerencie os serviços e seus valores.</p>
        </div>

        <Dialog open={isAddOpen} onOpenChange={(o) => { setIsAddOpen(o); if (!o) setFormData(DEFAULT_FORM); }}>
          <DialogTrigger asChild>
            <Button className="bg-[#2D5A3D] hover:bg-[#1A3A26] text-white">
              <Plus className="h-4 w-4 mr-2" /> Novo Serviço
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[480px]">
            <DialogHeader>
              <DialogTitle className="text-xl font-serif">Adicionar Serviço</DialogTitle>
            </DialogHeader>
            <ServiceForm
              formData={formData}
              setFormData={setFormData}
              onSubmit={handleCreate}
              isPending={createSvc.isPending}
              onCancel={() => setIsAddOpen(false)}
              submitLabel="Adicionar Serviço"
            />
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Carregando serviços...</div>
      ) : !services || services.length === 0 ? (
        <Card className="bg-muted/30 border-dashed text-center py-16">
          <CardContent>
            <div className="w-16 h-16 rounded-full bg-[#C9A84C]/10 flex items-center justify-center mx-auto mb-4">
              <Scissors className="h-8 w-8 text-[#C9A84C]/40" />
            </div>
            <p className="text-lg font-medium mb-1">Nenhum serviço cadastrado ainda</p>
            <p className="text-sm text-muted-foreground mb-5">Crie seu catálogo de serviços para receber agendamentos.</p>
            <Button
              className="bg-[#2D5A3D] hover:bg-[#2D5A3D]/90 text-white gap-2"
              onClick={() => setIsAddOpen(true)}
            >
              <Scissors className="h-4 w-4" /> Adicionar Serviço
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-8">
          {Object.entries(servicesByCategory).map(([category, svcs]: [string, any]) => (
            <div key={category} className="space-y-4">
              <div className="flex items-center gap-3">
                <h2 className="text-xl font-serif text-[#C9A84C]">{category}</h2>
                <div className="flex-1 h-px bg-[#C9A84C]/30"></div>
                <Badge variant="outline" className="text-muted-foreground text-xs">
                  {svcs.length} {svcs.length === 1 ? "serviço" : "serviços"}
                </Badge>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {svcs.map((svc: any) => (
                  <Card
                    key={svc.id}
                    className={`hover:shadow-md transition-shadow border-l-4 ${
                      svc.active ? "border-l-[#2D5A3D]" : "border-l-muted opacity-60"
                    }`}
                  >
                    <CardHeader className="p-4 pb-2 flex flex-row items-start justify-between">
                      <div className="pr-2 flex-1 min-w-0">
                        <CardTitle className="text-base leading-snug">{svc.name}</CardTitle>
                        {!svc.active && (
                          <Badge variant="secondary" className="mt-1 text-xs">Inativo</Badge>
                        )}
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" className="h-8 w-8 p-0 flex-shrink-0">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => openEdit(svc)}>
                            <Edit2 className="mr-2 h-4 w-4" /> Editar
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openProfPanel(svc)}>
                            <Users className="mr-2 h-4 w-4" /> Profissionais
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleToggleActive(svc)}>
                            {svc.active ? "Desativar" : "Ativar"}
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => { setSelectedService(svc); setIsDeleteOpen(true); }} className="text-red-600">
                            <Trash2 className="mr-2 h-4 w-4" /> Excluir
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </CardHeader>
                    <CardContent className="p-4 pt-2">
                      {svc.description && (
                        <p className="text-xs text-muted-foreground mb-3 line-clamp-2 leading-relaxed">
                          {svc.description}
                        </p>
                      )}
                      <div className="flex items-center justify-between pt-2 border-t">
                        <div className="flex items-center text-sm text-[#2D5A3D] dark:text-[#7CB87A] font-medium">
                          <Clock className="h-3.5 w-3.5 mr-1.5 opacity-70" />
                          {svc.durationMinutes} min
                        </div>
                        <div className="font-semibold text-base text-foreground">
                          {formatCurrency(Number(svc.price))}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit Dialog */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle className="text-xl font-serif">Editar Serviço</DialogTitle>
          </DialogHeader>
          <ServiceForm
            formData={formData}
            setFormData={setFormData}
            onSubmit={handleUpdate}
            isPending={updateSvc.isPending}
            onCancel={() => setIsEditOpen(false)}
            submitLabel="Salvar Alterações"
          />
        </DialogContent>
      </Dialog>

      {/* Service-Professionals Panel */}
      <Dialog open={isProfPanelOpen} onOpenChange={setIsProfPanelOpen}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle className="text-xl font-serif">Profissionais — {selectedService?.name}</DialogTitle>
          </DialogHeader>
          <div className="py-2">
            {selectedService && (
              <ServiceProfessionalsPanel
                serviceId={selectedService.id}
                serviceName={selectedService.name}
              />
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsProfPanelOpen(false)}>Fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <AlertDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir serviço?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação não pode ser desfeita. O serviço <strong>{selectedService?.name}</strong> será removido do catálogo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700 text-white">
              Sim, excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
