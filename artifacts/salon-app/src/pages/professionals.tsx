import { useState, KeyboardEvent } from "react";
import {
  useListProfessionals,
  useCreateProfessional,
  useUpdateProfessional,
  useDeleteProfessional,
  useListServiceProfessionals,
  useCreateServiceProfessional,
  useDeleteServiceProfessional,
  useListServices,
  getListProfessionalsQueryKey,
  getListServiceProfessionalsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Plus, MoreVertical, Edit2, Trash2, Phone, Clock, UserCheck, X, ChevronDown, MessageCircle } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Switch } from "@/components/ui/switch";

const DAYS_OF_WEEK = [
  { value: "segunda", label: "Seg" },
  { value: "terca", label: "Ter" },
  { value: "quarta", label: "Qua" },
  { value: "quinta", label: "Qui" },
  { value: "sexta", label: "Sex" },
  { value: "sabado", label: "Sáb" },
  { value: "domingo", label: "Dom" },
];

const SPECIALTY_SUGGESTIONS = [
  "Coloração", "Corte", "Mechas", "Manicure", "Pedicure",
  "Nail Art", "Escova", "Tratamentos", "Penteados", "Balayage",
];

type FormData = {
  name: string;
  bio: string;
  whatsapp: string;
  specialties: string[];
  specialtyInput: string;
  workingDays: string[];
  workingHoursStart: string;
  workingHoursEnd: string;
  intervalMinutes: number;
  active: boolean;
};

const DEFAULT_FORM: FormData = {
  name: "",
  bio: "",
  whatsapp: "",
  specialties: [],
  specialtyInput: "",
  workingDays: ["segunda", "terca", "quarta", "quinta", "sexta"],
  workingHoursStart: "09:00",
  workingHoursEnd: "18:00",
  intervalMinutes: 10,
  active: true,
};

function getInitials(name: string) {
  return name.split(" ").map(n => n[0]).join("").substring(0, 2).toUpperCase();
}

function DayToggle({ value, selected, onToggle }: { value: string; selected: boolean; onToggle: () => void }) {
  const day = DAYS_OF_WEEK.find(d => d.value === value);
  return (
    <button
      type="button"
      onClick={onToggle}
      className={`w-9 h-9 rounded-full text-xs font-medium transition-colors ${
        selected
          ? "bg-[#2D5A3D] text-white"
          : "bg-muted text-muted-foreground hover:bg-muted/70"
      }`}
    >
      {day?.label}
    </button>
  );
}

function ProfessionalForm({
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
  const addSpecialty = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed || formData.specialties.includes(trimmed)) return;
    setFormData({ ...formData, specialties: [...formData.specialties, trimmed], specialtyInput: "" });
  };

  const handleSpecialtyKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addSpecialty(formData.specialtyInput);
    }
  };

  const removeSpecialty = (sp: string) => {
    setFormData({ ...formData, specialties: formData.specialties.filter(s => s !== sp) });
  };

  const toggleDay = (day: string) => {
    const days = formData.workingDays.includes(day)
      ? formData.workingDays.filter(d => d !== day)
      : [...formData.workingDays, day];
    setFormData({ ...formData, workingDays: days });
  };

  return (
    <form onSubmit={onSubmit}>
      <ScrollArea className="max-h-[70vh] pr-4">
        <div className="space-y-5 py-2">
          <div className="space-y-2">
            <Label htmlFor="prof-name">Nome Completo *</Label>
            <Input
              id="prof-name"
              required
              value={formData.name}
              onChange={e => setFormData({ ...formData, name: e.target.value })}
              placeholder="Ex: Carol Ribeiro"
            />
          </div>

          <div className="space-y-2">
            <Label>Especialidades *</Label>
            <div className="flex flex-wrap gap-1.5 min-h-8 p-2 border rounded-md bg-background">
              {formData.specialties.map(sp => (
                <span
                  key={sp}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-[#2D5A3D]/10 text-[#2D5A3D] dark:text-[#7CB87A] border border-[#2D5A3D]/20"
                >
                  {sp}
                  <button type="button" onClick={() => removeSpecialty(sp)}>
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
              <input
                className="flex-1 min-w-24 outline-none bg-transparent text-sm placeholder:text-muted-foreground"
                placeholder="Digite e pressione Enter ou vírgula..."
                value={formData.specialtyInput}
                onChange={e => setFormData({ ...formData, specialtyInput: e.target.value })}
                onKeyDown={handleSpecialtyKey}
                onBlur={() => formData.specialtyInput.trim() && addSpecialty(formData.specialtyInput)}
              />
            </div>
            <div className="flex flex-wrap gap-1 mt-1">
              {SPECIALTY_SUGGESTIONS.filter(s => !formData.specialties.includes(s)).map(s => (
                <button
                  key={s}
                  type="button"
                  onClick={() => addSpecialty(s)}
                  className="px-2 py-0.5 rounded-full text-xs border border-dashed border-muted-foreground/40 text-muted-foreground hover:border-[#2D5A3D] hover:text-[#2D5A3D] transition-colors"
                >
                  + {s}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="prof-bio">Mini Bio <span className="text-muted-foreground text-xs">(visível para clientes)</span></Label>
            <Textarea
              id="prof-bio"
              maxLength={300}
              rows={3}
              value={formData.bio}
              onChange={e => setFormData({ ...formData, bio: e.target.value })}
              placeholder="Breve descrição da profissional..."
            />
            <p className="text-xs text-muted-foreground text-right">{formData.bio.length}/300</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="prof-whatsapp">WhatsApp</Label>
            <Input
              id="prof-whatsapp"
              value={formData.whatsapp}
              onChange={e => setFormData({ ...formData, whatsapp: e.target.value })}
              placeholder="(48) 99999-9999"
            />
          </div>

          <div className="space-y-3">
            <Label>Dias de Atendimento</Label>
            <div className="flex gap-2 flex-wrap">
              {DAYS_OF_WEEK.map(d => (
                <DayToggle
                  key={d.value}
                  value={d.value}
                  selected={formData.workingDays.includes(d.value)}
                  onToggle={() => toggleDay(d.value)}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="prof-start">Início do Atendimento</Label>
              <Input
                id="prof-start"
                type="time"
                value={formData.workingHoursStart}
                onChange={e => setFormData({ ...formData, workingHoursStart: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="prof-end">Fim do Atendimento</Label>
              <Input
                id="prof-end"
                type="time"
                value={formData.workingHoursEnd}
                onChange={e => setFormData({ ...formData, workingHoursEnd: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="prof-interval">Intervalo entre Serviços (minutos)</Label>
            <Input
              id="prof-interval"
              type="number"
              min={0}
              max={60}
              value={formData.intervalMinutes}
              onChange={e => setFormData({ ...formData, intervalMinutes: Number(e.target.value) })}
            />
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

export default function Professionals() {
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [selectedProf, setSelectedProf] = useState<any>(null);
  const [detailProf, setDetailProf] = useState<any>(null);
  const [formData, setFormData] = useState<FormData>(DEFAULT_FORM);

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: professionals, isLoading } = useListProfessionals({
    query: { queryKey: getListProfessionalsQueryKey() }
  });

  const createProf = useCreateProfessional();
  const updateProf = useUpdateProfessional();
  const deleteProf = useDeleteProfessional();

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const { specialtyInput, ...rest } = formData;
    createProf.mutate({ data: rest }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListProfessionalsQueryKey() });
        setIsAddOpen(false);
        setFormData(DEFAULT_FORM);
        toast({ title: "Profissional adicionada com sucesso." });
      },
      onError: () => toast({ title: "Erro ao adicionar profissional.", variant: "destructive" }),
    });
  };

  const handleUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProf) return;
    const { specialtyInput, ...rest } = formData;
    updateProf.mutate({ id: selectedProf.id, data: rest }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListProfessionalsQueryKey() });
        setIsEditOpen(false);
        toast({ title: "Profissional atualizada com sucesso." });
      },
      onError: () => toast({ title: "Erro ao atualizar profissional.", variant: "destructive" }),
    });
  };

  const handleDelete = () => {
    if (!selectedProf) return;
    deleteProf.mutate({ id: selectedProf.id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListProfessionalsQueryKey() });
        setIsDeleteOpen(false);
        toast({ title: "Profissional removida com sucesso." });
      }
    });
  };

  const openEdit = (prof: any) => {
    setSelectedProf(prof);
    setFormData({
      name: prof.name || "",
      bio: prof.bio || "",
      whatsapp: prof.whatsapp || "",
      specialties: prof.specialties || [],
      specialtyInput: "",
      workingDays: prof.workingDays || ["segunda", "terca", "quarta", "quinta", "sexta"],
      workingHoursStart: prof.workingHoursStart || "09:00",
      workingHoursEnd: prof.workingHoursEnd || "18:00",
      intervalMinutes: prof.intervalMinutes || 10,
      active: prof.active,
    });
    setIsEditOpen(true);
  };

  const handleToggleActive = (prof: any) => {
    updateProf.mutate({ id: prof.id, data: { active: !prof.active } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListProfessionalsQueryKey() });
        toast({ title: prof.active ? "Profissional inativada." : "Profissional ativada." });
      }
    });
  };

  const formatWorkingDays = (days: string[]) => {
    if (!days || days.length === 0) return "Sem dias configurados";
    const dayLabels: Record<string, string> = {
      segunda: "Seg", terca: "Ter", quarta: "Qua",
      quinta: "Qui", sexta: "Sex", sabado: "Sáb", domingo: "Dom"
    };
    return days.map(d => dayLabels[d] || d).join(", ");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-[#2D5A3D] dark:text-[#7CB87A]">Equipe</h1>
          <p className="text-muted-foreground mt-1">Gerencie as profissionais do salão.</p>
        </div>

        <Dialog open={isAddOpen} onOpenChange={(o) => { setIsAddOpen(o); if (!o) setFormData(DEFAULT_FORM); }}>
          <DialogTrigger asChild>
            <Button className="bg-[#2D5A3D] hover:bg-[#1A3A26] text-white">
              <Plus className="h-4 w-4 mr-2" /> Adicionar Profissional
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[520px]">
            <DialogHeader>
              <DialogTitle className="text-xl font-serif">Nova Profissional</DialogTitle>
            </DialogHeader>
            <ProfessionalForm
              formData={formData}
              setFormData={setFormData}
              onSubmit={handleCreate}
              isPending={createProf.isPending}
              onCancel={() => setIsAddOpen(false)}
              submitLabel="Adicionar Profissional"
            />
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Carregando profissionais...</div>
      ) : professionals?.length === 0 ? (
        <Card className="bg-muted/30 border-dashed text-center py-16">
          <CardContent>
            <div className="w-16 h-16 rounded-full bg-[#2D5A3D]/10 flex items-center justify-center mx-auto mb-4">
              <UserCheck className="h-8 w-8 text-[#2D5A3D]/40 dark:text-[#7CB87A]/40" />
            </div>
            <p className="text-lg font-medium mb-1">Nenhum profissional cadastrado ainda</p>
            <p className="text-sm text-muted-foreground mb-5">Adicione sua equipe para começar a receber agendamentos.</p>
            <Button
              className="bg-[#2D5A3D] hover:bg-[#2D5A3D]/90 text-white gap-2"
              onClick={() => setIsAddOpen(true)}
            >
              <UserCheck className="h-4 w-4" /> Adicionar Profissional
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {professionals?.map((prof) => (
            <Card
              key={prof.id}
              className={`overflow-hidden hover:shadow-md transition-all cursor-pointer ${!prof.active ? "opacity-60" : ""}`}
              onClick={() => setDetailProf(prof)}
            >
              <div className="h-1.5 bg-gradient-to-r from-[#2D5A3D] to-[#7CB87A]"></div>
              <CardHeader className="p-5 pb-3 flex flex-row justify-between items-start">
                <div className="flex gap-3 items-start flex-1 min-w-0">
                  <Avatar className="h-14 w-14 border-2 border-[#C9A84C]/30 flex-shrink-0">
                    <AvatarImage src={prof.avatarUrl ?? undefined} />
                    <AvatarFallback className="bg-[#2D5A3D]/10 text-[#2D5A3D] dark:text-[#7CB87A] font-semibold text-lg">
                      {getInitials(prof.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <CardTitle className="text-base font-semibold leading-tight">{prof.name}</CardTitle>
                    {!prof.active && (
                      <Badge variant="secondary" className="mt-1 text-xs bg-muted text-muted-foreground">Inativa</Badge>
                    )}
                    {prof.active && (
                      <Badge className="mt-1 text-xs bg-[#2D5A3D]/10 text-[#2D5A3D] dark:text-[#7CB87A] border-0">Ativa</Badge>
                    )}
                  </div>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                    <Button variant="ghost" className="h-8 w-8 p-0 flex-shrink-0">
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={(e) => { e.stopPropagation(); openEdit(prof); }}>
                      <Edit2 className="mr-2 h-4 w-4" /> Editar
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={(e) => { e.stopPropagation(); handleToggleActive(prof); }}>
                      <Switch className="mr-2 h-4 w-4" />
                      {prof.active ? "Inativar" : "Ativar"}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={(e) => { e.stopPropagation(); setSelectedProf(prof); setIsDeleteOpen(true); }} className="text-red-600">
                      <Trash2 className="mr-2 h-4 w-4" /> Excluir
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </CardHeader>
              <CardContent className="p-5 pt-0 space-y-3">
                {prof.specialties && prof.specialties.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {prof.specialties.map((spec, i) => (
                      <Badge key={i} variant="outline" className="text-xs bg-[#7CB87A]/10 text-[#2D5A3D] dark:text-[#7CB87A] border-[#7CB87A]/30">
                        {spec}
                      </Badge>
                    ))}
                  </div>
                )}

                {prof.bio && (
                  <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">{prof.bio}</p>
                )}

                <div className="pt-2 border-t space-y-1.5">
                  <div className="flex items-center text-xs text-muted-foreground">
                    <Clock className="mr-1.5 h-3.5 w-3.5 text-[#C9A84C]" />
                    {prof.workingHoursStart} – {prof.workingHoursEnd}
                    <span className="mx-1.5 text-muted-foreground/40">|</span>
                    <span>{formatWorkingDays(prof.workingDays)}</span>
                  </div>
                  {prof.whatsapp && (
                    <div className="flex items-center text-xs text-muted-foreground">
                      <Phone className="mr-1.5 h-3.5 w-3.5 text-[#C9A84C]" />
                      {prof.whatsapp}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Edit Dialog */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle className="text-xl font-serif">Editar Profissional</DialogTitle>
          </DialogHeader>
          <ProfessionalForm
            formData={formData}
            setFormData={setFormData}
            onSubmit={handleUpdate}
            isPending={updateProf.isPending}
            onCancel={() => setIsEditOpen(false)}
            submitLabel="Salvar Alterações"
          />
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <AlertDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir profissional?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação não pode ser desfeita. A profissional <strong>{selectedProf?.name}</strong> será removida do sistema. Considere inativá-la para manter o histórico de agendamentos.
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

      {/* Professional detail sheet */}
      <Sheet open={!!detailProf} onOpenChange={(o) => !o && setDetailProf(null)}>
        <SheetContent className="w-full sm:max-w-md overflow-y-auto">
          {detailProf && (
            <>
              <SheetHeader className="pb-2">
                <div className="flex items-center gap-4 mt-2">
                  <Avatar className="h-16 w-16 border-2 border-[#C9A84C]/40">
                    <AvatarImage src={detailProf.avatarUrl ?? undefined} />
                    <AvatarFallback className="bg-[#2D5A3D]/10 text-[#2D5A3D] dark:text-[#7CB87A] font-semibold text-xl">
                      {getInitials(detailProf.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <SheetTitle className="text-xl font-semibold font-[Cormorant_Garamond]">{detailProf.name}</SheetTitle>
                    <Badge className={`mt-1 text-xs border-0 ${detailProf.active ? "bg-[#2D5A3D]/10 text-[#2D5A3D] dark:text-[#7CB87A]" : "bg-muted text-muted-foreground"}`}>
                      {detailProf.active ? "Ativa" : "Inativa"}
                    </Badge>
                  </div>
                </div>
              </SheetHeader>

              <div className="mt-6 space-y-5">
                {/* Bio */}
                {detailProf.bio && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Sobre</p>
                    <p className="text-sm leading-relaxed">{detailProf.bio}</p>
                  </div>
                )}

                {/* Specialties */}
                {detailProf.specialties?.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Especialidades</p>
                    <div className="flex flex-wrap gap-1.5">
                      {detailProf.specialties.map((s: string, i: number) => (
                        <Badge key={i} variant="outline" className="text-xs bg-[#7CB87A]/10 text-[#2D5A3D] dark:text-[#7CB87A] border-[#7CB87A]/30">
                          {s}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {/* Working hours */}
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Horário de Trabalho</p>
                  <div className="flex items-center text-sm gap-2">
                    <Clock className="h-4 w-4 text-[#C9A84C]" />
                    <span>{detailProf.workingHoursStart} – {detailProf.workingHoursEnd}</span>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1 ml-6">{formatWorkingDays(detailProf.workingDays)}</p>
                </div>

                {/* Contact */}
                {detailProf.whatsapp && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Contato</p>
                    <a
                      href={`https://wa.me/55${detailProf.whatsapp.replace(/\D/g, "")}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 text-sm text-[#2D5A3D] dark:text-[#7CB87A] hover:underline"
                    >
                      <MessageCircle className="h-4 w-4 text-[#C9A84C]" />
                      {detailProf.whatsapp}
                    </a>
                  </div>
                )}

                {/* Commission */}
                {detailProf.commissionRate != null && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Comissão</p>
                    <p className="text-sm">{detailProf.commissionRate}%</p>
                  </div>
                )}

                {/* Actions */}
                <div className="pt-2 border-t flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1 gap-1.5 border-[#2D5A3D]/30 text-[#2D5A3D] dark:text-[#7CB87A]"
                    onClick={() => { setDetailProf(null); openEdit(detailProf); }}
                  >
                    <Edit2 className="h-3.5 w-3.5" /> Editar
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1 gap-1.5"
                    onClick={() => { setDetailProf(null); handleToggleActive(detailProf); }}
                  >
                    {detailProf.active ? "Inativar" : "Ativar"}
                  </Button>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
