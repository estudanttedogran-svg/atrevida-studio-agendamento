import { useGetCurrentTenant, useGetMe, getGetCurrentTenantQueryKey, getGetMeQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Store, Phone, Shield, User, Clock } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

export default function Settings() {
  const { data: tenant, isLoading: loadingTenant } = useGetCurrentTenant({
    query: { queryKey: getGetCurrentTenantQueryKey() }
  });
  
  const { data: user, isLoading: loadingUser } = useGetMe({
    query: { queryKey: getGetMeQueryKey() }
  });

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="text-3xl font-serif font-bold text-[#2D5A3D] dark:text-[#7CB87A]">Configurações</h1>
        <p className="text-muted-foreground mt-1">Gerencie as informações do seu negócio e sua conta.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="border-border/50 shadow-sm">
          <CardHeader className="bg-muted/30 border-b pb-4">
            <CardTitle className="text-lg flex items-center gap-2 text-[#2D5A3D] dark:text-[#7CB87A]">
              <Store className="h-5 w-5 text-[#C9A84C]" /> Dados do Salão
            </CardTitle>
            <CardDescription>Informações públicas do seu estabelecimento.</CardDescription>
          </CardHeader>
          <CardContent className="pt-6 space-y-4">
            {loadingTenant ? (
              <div className="animate-pulse space-y-4">
                <div className="h-10 bg-muted rounded w-full"></div>
                <div className="h-10 bg-muted rounded w-full"></div>
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <Label>Nome do Estabelecimento</Label>
                  <Input value={tenant?.name || ""} readOnly className="bg-muted/50 cursor-not-allowed" />
                </div>
                <div className="space-y-2">
                  <Label>WhatsApp de Contato</Label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input value={tenant?.whatsappContact || "Não informado"} readOnly className="pl-10 bg-muted/50 cursor-not-allowed" />
                  </div>
                </div>
                <div className="pt-4 flex items-center text-sm text-muted-foreground border-t">
                  <Clock className="h-4 w-4 mr-2" />
                  Conta criada em {tenant?.createdAt ? format(new Date(tenant.createdAt), "MMMM 'de' yyyy", { locale: ptBR }) : ""}
                </div>
                <div className="pt-4 flex justify-end">
                  <Button variant="outline" disabled className="opacity-50">Solicitar Alteração</Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/50 shadow-sm">
          <CardHeader className="bg-muted/30 border-b pb-4">
            <CardTitle className="text-lg flex items-center gap-2 text-[#2D5A3D] dark:text-[#7CB87A]">
              <User className="h-5 w-5 text-[#C9A84C]" /> Sua Conta
            </CardTitle>
            <CardDescription>Credenciais de acesso ao sistema.</CardDescription>
          </CardHeader>
          <CardContent className="pt-6 space-y-4">
            {loadingUser ? (
              <div className="animate-pulse space-y-4">
                <div className="h-10 bg-muted rounded w-full"></div>
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <Label>E-mail de Acesso</Label>
                  <div className="relative">
                    <Shield className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input value={user?.email || ""} readOnly className="pl-10 bg-muted/50 cursor-not-allowed font-mono text-sm" />
                  </div>
                  <p className="text-xs text-muted-foreground pt-1">Este é o e-mail usado para login. Para alterar a senha, saia da conta e use a opção "Esqueci minha senha".</p>
                </div>
                
                <div className="mt-8 p-4 bg-[#C9A84C]/10 border border-[#C9A84C]/30 rounded-lg">
                  <h4 className="font-medium text-[#1A1A1A] dark:text-[#C9A84C] flex items-center gap-2">
                    <Shield className="h-4 w-4" /> Conta Administrador
                  </h4>
                  <p className="text-sm mt-1 text-muted-foreground">Você tem acesso total às configurações do <strong>{tenant?.name}</strong>.</p>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
