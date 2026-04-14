import { useState } from "react";
import { useListProfessionals, useCreateProfessional, useUpdateProfessional, useDeleteProfessional, getListProfessionalsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Plus, MoreVertical, Edit2, Trash2, Phone, Mail, Star, UserCheck } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export default function Professionals() {
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [selectedProf, setSelectedProf] = useState<any>(null);
  
  const [formData, setFormData] = useState({ name: "", email: "", phone: "", specialties: "", active: true });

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
    createProf.mutate({ 
      data: {
        ...formData,
        specialties: formData.specialties.split(",").map(s => s.trim()).filter(Boolean)
      } 
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListProfessionalsQueryKey() });
        setIsAddOpen(false);
        setFormData({ name: "", email: "", phone: "", specialties: "", active: true });
        toast({ title: "Profissional adicionado com sucesso." });
      }
    });
  };

  const handleUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProf) return;
    updateProf.mutate({ 
      id: selectedProf.id, 
      data: {
        ...formData,
        specialties: formData.specialties.split(",").map(s => s.trim()).filter(Boolean)
      } 
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListProfessionalsQueryKey() });
        setIsEditOpen(false);
        toast({ title: "Profissional atualizado com sucesso." });
      }
    });
  };

  const handleDelete = () => {
    if (!selectedProf) return;
    deleteProf.mutate({ id: selectedProf.id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListProfessionalsQueryKey() });
        setIsDeleteOpen(false);
        toast({ title: "Profissional removido com sucesso." });
      }
    });
  };

  const openEdit = (prof: any) => {
    setSelectedProf(prof);
    setFormData({ 
      name: prof.name, 
      email: prof.email || "", 
      phone: prof.phone || "", 
      specialties: prof.specialties?.join(", ") || "",
      active: prof.active
    });
    setIsEditOpen(true);
  };

  const openDelete = (prof: any) => {
    setSelectedProf(prof);
    setIsDeleteOpen(true);
  };

  const getInitials = (name: string) => {
    return name.split(" ").map(n => n[0]).join("").substring(0, 2).toUpperCase();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-[#2D5A3D] dark:text-[#7CB87A]">Equipe</h1>
          <p className="text-muted-foreground mt-1">Gerencie os profissionais do salão.</p>
        </div>

        <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
          <DialogTrigger asChild>
            <Button className="bg-[#2D5A3D] hover:bg-[#1A3A26] text-white">
              <Plus className="h-4 w-4 mr-2" /> Adicionar Profissional
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Novo Profissional</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="name">Nome Completo *</Label>
                <Input id="name" required value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="specialties">Especialidades (separadas por vírgula)</Label>
                <Input id="specialties" value={formData.specialties} onChange={e => setFormData({...formData, specialties: e.target.value})} placeholder="Corte, Coloração, Manicure..." />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">WhatsApp</Label>
                <Input id="phone" value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} placeholder="(00) 00000-0000" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">E-mail</Label>
                <Input id="email" type="email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)}>Cancelar</Button>
                <Button type="submit" className="bg-[#C9A84C] hover:bg-[#B8973B] text-[#1A1A1A]" disabled={createProf.isPending}>Salvar</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Carregando profissionais...</div>
      ) : professionals?.length === 0 ? (
        <Card className="bg-muted/30 border-dashed text-center py-12">
          <CardContent>
            <UserCheck className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
            <p className="text-lg font-medium">Nenhum profissional cadastrado</p>
            <p className="text-sm text-muted-foreground">Adicione o primeiro membro da sua equipe.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {professionals?.map((prof) => (
            <Card key={prof.id} className="overflow-hidden hover:shadow-md transition-all">
              <div className="h-2 bg-[#2D5A3D]"></div>
              <CardHeader className="p-5 pb-0 flex flex-row justify-between items-start">
                <div className="flex gap-4 items-center">
                  <Avatar className="h-12 w-12 border-2 border-[#C9A84C]/30">
                    <AvatarImage src={prof.avatarUrl || undefined} />
                    <AvatarFallback className="bg-[#2D5A3D]/10 text-[#2D5A3D] font-semibold">
                      {getInitials(prof.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <CardTitle className="text-lg">{prof.name}</CardTitle>
                    {!prof.active && (
                      <Badge variant="secondary" className="mt-1 text-xs bg-red-100 text-red-800">Inativo</Badge>
                    )}
                  </div>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="h-8 w-8 p-0 -mt-2 -mr-2">
                      <span className="sr-only">Abrir menu</span>
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => openEdit(prof)}>
                      <Edit2 className="mr-2 h-4 w-4" /> Editar
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => openDelete(prof)} className="text-red-600">
                      <Trash2 className="mr-2 h-4 w-4" /> Excluir
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </CardHeader>
              <CardContent className="p-5 space-y-4">
                {prof.specialties && prof.specialties.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {prof.specialties.map((spec, i) => (
                      <Badge key={i} variant="outline" className="bg-[#7CB87A]/10 text-[#2D5A3D] border-[#7CB87A]/30">
                        {spec}
                      </Badge>
                    ))}
                  </div>
                )}
                <div className="space-y-2 pt-2 border-t">
                  {prof.phone && (
                    <div className="flex items-center text-sm text-muted-foreground">
                      <Phone className="mr-2 h-4 w-4 text-[#C9A84C]" /> {prof.phone}
                    </div>
                  )}
                  {prof.email && (
                    <div className="flex items-center text-sm text-muted-foreground">
                      <Mail className="mr-2 h-4 w-4 text-[#C9A84C]" /> {prof.email}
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
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Editar Profissional</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUpdate} className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="edit-name">Nome Completo *</Label>
              <Input id="edit-name" required value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-specialties">Especialidades (separadas por vírgula)</Label>
              <Input id="edit-specialties" value={formData.specialties} onChange={e => setFormData({...formData, specialties: e.target.value})} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-phone">WhatsApp</Label>
              <Input id="edit-phone" value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-email">E-mail</Label>
              <Input id="edit-email" type="email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} />
            </div>
            <div className="flex items-center gap-2 mt-4 p-3 bg-muted rounded-md">
              <input 
                type="checkbox" 
                id="edit-active" 
                checked={formData.active} 
                onChange={e => setFormData({...formData, active: e.target.checked})} 
                className="h-4 w-4 rounded border-gray-300 text-[#2D5A3D] focus:ring-[#2D5A3D]"
              />
              <Label htmlFor="edit-active" className="font-normal cursor-pointer">Profissional Ativo</Label>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsEditOpen(false)}>Cancelar</Button>
              <Button type="submit" className="bg-[#C9A84C] hover:bg-[#B8973B] text-[#1A1A1A]" disabled={updateProf.isPending}>Salvar Alterações</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <AlertDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir profissional?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação não pode ser desfeita. O profissional <strong>{selectedProf?.name}</strong> será removido do sistema. Considere inativá-lo caso queira manter o histórico.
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
