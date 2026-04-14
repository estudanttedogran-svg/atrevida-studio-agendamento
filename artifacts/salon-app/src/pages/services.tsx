import { useState } from "react";
import { useListServices, useCreateService, useUpdateService, useDeleteService, getListServicesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Plus, MoreVertical, Edit2, Trash2, Clock, DollarSign, Scissors } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export default function Services() {
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [selectedService, setSelectedService] = useState<any>(null);
  
  const [formData, setFormData] = useState({ 
    name: "", 
    description: "", 
    durationMinutes: 60, 
    price: 0, 
    category: "",
    active: true
  });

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
    createSvc.mutate({ 
      data: {
        ...formData,
        price: Number(formData.price),
        durationMinutes: Number(formData.durationMinutes)
      } 
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListServicesQueryKey() });
        setIsAddOpen(false);
        setFormData({ name: "", description: "", durationMinutes: 60, price: 0, category: "", active: true });
        toast({ title: "Serviço adicionado com sucesso." });
      }
    });
  };

  const handleUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedService) return;
    updateSvc.mutate({ 
      id: selectedService.id, 
      data: {
        ...formData,
        price: Number(formData.price),
        durationMinutes: Number(formData.durationMinutes)
      } 
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListServicesQueryKey() });
        setIsEditOpen(false);
        toast({ title: "Serviço atualizado com sucesso." });
      }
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

  const openEdit = (svc: any) => {
    setSelectedService(svc);
    setFormData({ 
      name: svc.name, 
      description: svc.description || "", 
      durationMinutes: svc.durationMinutes, 
      price: svc.price,
      category: svc.category || "",
      active: svc.active
    });
    setIsEditOpen(true);
  };

  const openDelete = (svc: any) => {
    setSelectedService(svc);
    setIsDeleteOpen(true);
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
  };

  // Group services by category
  const servicesByCategory = services?.reduce((acc: any, svc) => {
    const cat = svc.category || "Outros";
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(svc);
    return acc;
  }, {});

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-[#2D5A3D] dark:text-[#7CB87A]">Catálogo de Serviços</h1>
          <p className="text-muted-foreground mt-1">Gerencie os serviços oferecidos e seus valores.</p>
        </div>

        <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
          <DialogTrigger asChild>
            <Button className="bg-[#2D5A3D] hover:bg-[#1A3A26] text-white">
              <Plus className="h-4 w-4 mr-2" /> Novo Serviço
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Adicionar Serviço</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="name">Nome do Serviço *</Label>
                <Input id="name" required value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="price">Valor (R$) *</Label>
                  <Input id="price" type="number" step="0.01" required value={formData.price} onChange={e => setFormData({...formData, price: Number(e.target.value)})} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="duration">Duração (min) *</Label>
                  <Input id="duration" type="number" required value={formData.durationMinutes} onChange={e => setFormData({...formData, durationMinutes: Number(e.target.value)})} />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="category">Categoria</Label>
                <Input id="category" value={formData.category} onChange={e => setFormData({...formData, category: e.target.value})} placeholder="Cabelo, Unhas, Estética..." />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Descrição</Label>
                <Textarea id="description" value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)}>Cancelar</Button>
                <Button type="submit" className="bg-[#C9A84C] hover:bg-[#B8973B] text-[#1A1A1A]" disabled={createSvc.isPending}>Salvar</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Carregando serviços...</div>
      ) : !services || services.length === 0 ? (
        <Card className="bg-muted/30 border-dashed text-center py-12">
          <CardContent>
            <Scissors className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
            <p className="text-lg font-medium">Nenhum serviço cadastrado</p>
            <p className="text-sm text-muted-foreground">Adicione seu primeiro serviço ao catálogo.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-8">
          {Object.entries(servicesByCategory || {}).map(([category, svcs]: [string, any]) => (
            <div key={category} className="space-y-4">
              <h2 className="text-xl font-serif text-[#C9A84C] border-b border-[#C9A84C]/30 pb-2">{category}</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {svcs.map((svc: any) => (
                  <Card key={svc.id} className={`hover:shadow-md transition-shadow border-l-4 ${svc.active ? 'border-l-[#2D5A3D]' : 'border-l-gray-300 opacity-70'}`}>
                    <CardHeader className="p-4 pb-2 flex flex-row items-start justify-between">
                      <div className="pr-4">
                        <CardTitle className="text-lg">{svc.name}</CardTitle>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" className="h-8 w-8 p-0 flex-shrink-0">
                            <span className="sr-only">Abrir menu</span>
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => openEdit(svc)}>
                            <Edit2 className="mr-2 h-4 w-4" /> Editar
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openDelete(svc)} className="text-red-600">
                            <Trash2 className="mr-2 h-4 w-4" /> Excluir
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </CardHeader>
                    <CardContent className="p-4 pt-2">
                      <div className="text-sm text-muted-foreground mb-4 h-10 line-clamp-2">
                        {svc.description || "Sem descrição"}
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t mt-auto">
                        <div className="flex items-center text-sm font-medium text-[#2D5A3D] dark:text-[#7CB87A]">
                          <Clock className="h-4 w-4 mr-1.5 opacity-70" />
                          {svc.durationMinutes} min
                        </div>
                        <div className="flex items-center font-semibold text-lg text-foreground">
                          {formatCurrency(svc.price)}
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
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Editar Serviço</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUpdate} className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="edit-name">Nome do Serviço *</Label>
              <Input id="edit-name" required value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-price">Valor (R$) *</Label>
                <Input id="edit-price" type="number" step="0.01" required value={formData.price} onChange={e => setFormData({...formData, price: Number(e.target.value)})} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-duration">Duração (min) *</Label>
                <Input id="edit-duration" type="number" required value={formData.durationMinutes} onChange={e => setFormData({...formData, durationMinutes: Number(e.target.value)})} />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-category">Categoria</Label>
              <Input id="edit-category" value={formData.category} onChange={e => setFormData({...formData, category: e.target.value})} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-description">Descrição</Label>
              <Textarea id="edit-description" value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} />
            </div>
            <div className="flex items-center gap-2 mt-4 p-3 bg-muted rounded-md">
              <input 
                type="checkbox" 
                id="edit-active" 
                checked={formData.active} 
                onChange={e => setFormData({...formData, active: e.target.checked})} 
                className="h-4 w-4 rounded border-gray-300 text-[#2D5A3D] focus:ring-[#2D5A3D]"
              />
              <Label htmlFor="edit-active" className="font-normal cursor-pointer">Serviço Disponível</Label>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsEditOpen(false)}>Cancelar</Button>
              <Button type="submit" className="bg-[#C9A84C] hover:bg-[#B8973B] text-[#1A1A1A]" disabled={updateSvc.isPending}>Salvar Alterações</Button>
            </DialogFooter>
          </form>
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
