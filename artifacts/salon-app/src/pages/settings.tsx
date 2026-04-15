import { useState, useEffect, useCallback } from "react";
import { useTheme } from "next-themes";
import { QRCodeSVG } from "qrcode.react";
import { useGetCurrentTenant, useGetMe, getGetCurrentTenantQueryKey, getGetMeQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import {
  Store,
  Phone,
  Shield,
  User,
  Clock,
  Copy,
  Check,
  Sun,
  Moon,
  QrCode,
  Palette,
  Settings2,
  LogOut,
  KeyRound,
  Loader2,
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

// Personalization contact number (update this to your own WhatsApp number)
const PERSONALIZATION_WHATSAPP = "5561998649369";

interface TenantSettings {
  id: string;
  tenantId: string;
  intervalMinutesDefault: number;
  maxBookingDaysAhead: number;
  autoConfirm: boolean;
  timezone: string;
  createdAt: string;
  updatedAt: string;
}

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token;
  const base = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";
  const res = await fetch(`${base}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options?.headers,
    },
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<T>;
}

export default function Settings() {
  const { data: tenant, isLoading: loadingTenant } = useGetCurrentTenant({
    query: { queryKey: getGetCurrentTenantQueryKey() },
  });
  const { data: user, isLoading: loadingUser } = useGetMe({
    query: { queryKey: getGetMeQueryKey() },
  });

  const { theme, setTheme } = useTheme();
  const { signOut } = useAuth();
  const { toast } = useToast();

  // Tenant settings state
  const [settings, setSettings] = useState<TenantSettings | null>(null);
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);

  // Form values
  const [intervalMinutes, setIntervalMinutes] = useState(10);
  const [maxDaysAhead, setMaxDaysAhead] = useState(30);
  const [autoConfirm, setAutoConfirm] = useState(false);
  const [timezone, setTimezone] = useState("UTC-3");

  // UI states
  const [urlCopied, setUrlCopied] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const bookingUrl = tenant
    ? `${window.location.origin}${import.meta.env.BASE_URL ?? "/"}book/${tenant.slug}`
    : "";

  // Fetch tenant settings on mount
  const fetchSettings = useCallback(async () => {
    setLoadingSettings(true);
    try {
      const data = await apiFetch<TenantSettings>("/api/tenant-settings");
      setSettings(data);
      setIntervalMinutes(data.intervalMinutesDefault);
      setMaxDaysAhead(data.maxBookingDaysAhead);
      setAutoConfirm(data.autoConfirm);
      setTimezone(data.timezone ?? "UTC-3");
    } catch {
      toast({ title: "Erro ao carregar preferências.", variant: "destructive" });
    } finally {
      setLoadingSettings(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  // Copy booking URL to clipboard
  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(bookingUrl);
      setUrlCopied(true);
      setTimeout(() => setUrlCopied(false), 2000);
    } catch {
      toast({ title: "Não foi possível copiar o link.", variant: "destructive" });
    }
  };

  // Save system preferences
  const handleSaveSettings = async () => {
    setSavingSettings(true);
    try {
      const updated = await apiFetch<TenantSettings>("/api/tenant-settings", {
        method: "PUT",
        body: JSON.stringify({
          intervalMinutesDefault: intervalMinutes,
          maxBookingDaysAhead: maxDaysAhead,
          autoConfirm,
          timezone,
        }),
      });
      setSettings(updated);
      toast({ title: "Preferências salvas com sucesso." });
    } catch {
      toast({ title: "Erro ao salvar preferências.", variant: "destructive" });
    } finally {
      setSavingSettings(false);
    }
  };

  // Send password reset email
  const handlePasswordReset = async () => {
    if (!user?.email) return;
    setSendingReset(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(user.email, {
        redirectTo: `${window.location.origin}/login`,
      });
      if (error) throw error;
      setResetSent(true);
      toast({ title: "E-mail de redefinição enviado!" });
    } catch {
      toast({ title: "Erro ao enviar e-mail de redefinição.", variant: "destructive" });
    } finally {
      setSendingReset(false);
    }
  };

  // Logout
  const handleLogout = async () => {
    setLoggingOut(true);
    await signOut();
  };

  // Personalization WhatsApp
  const handlePersonalizationRequest = () => {
    const salonName = tenant?.name ?? "meu salão";
    const msg = encodeURIComponent(
      `Olá! Sou o(a) administrador(a) do ${salonName} e gostaria de solicitar uma personalização no meu sistema. Podem me ajudar?`
    );
    window.open(`https://wa.me/${PERSONALIZATION_WHATSAPP}?text=${msg}`, "_blank");
  };

  const isDark = theme === "dark";

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="text-3xl font-serif font-bold text-[#2D5A3D] dark:text-[#7CB87A]">
          Configurações
        </h1>
        <p className="text-muted-foreground mt-1">
          Gerencie as informações do seu negócio e sua conta.
        </p>
      </div>

      {/* ── Business Profile ────────────────────────────────────────── */}
      <Card className="border-border/50 shadow-sm">
        <CardHeader className="bg-muted/30 border-b pb-4">
          <CardTitle className="text-lg flex items-center gap-2 text-[#2D5A3D] dark:text-[#7CB87A]">
            <Store className="h-5 w-5 text-[#C9A84C]" /> Dados do Salão
          </CardTitle>
          <CardDescription>Informações públicas do seu estabelecimento.</CardDescription>
        </CardHeader>
        <CardContent className="pt-6 space-y-6">
          {loadingTenant ? (
            <div className="animate-pulse space-y-4">
              <div className="h-10 bg-muted rounded w-full" />
              <div className="h-10 bg-muted rounded w-full" />
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-6">
              {/* Left: fields + URL */}
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Nome do Estabelecimento</Label>
                  <Input
                    value={tenant?.name || ""}
                    readOnly
                    className="bg-muted/50 cursor-not-allowed font-semibold text-[#2D5A3D] dark:text-[#7CB87A]"
                  />
                </div>
                <div className="space-y-2">
                  <Label>WhatsApp de Contato</Label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      value={tenant?.whatsappContact || "Não informado"}
                      readOnly
                      className="pl-10 bg-muted/50 cursor-not-allowed"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Link de Agendamento Público</Label>
                  <div className="flex gap-2">
                    <Input
                      value={bookingUrl}
                      readOnly
                      className="bg-muted/50 cursor-not-allowed text-sm font-mono text-[#2D5A3D] dark:text-[#7CB87A] flex-1 min-w-0"
                    />
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={handleCopyUrl}
                      title="Copiar link"
                      className="shrink-0 border-[#C9A84C]/40 hover:bg-[#C9A84C]/10"
                    >
                      {urlCopied ? (
                        <Check className="h-4 w-4 text-[#C9A84C]" />
                      ) : (
                        <Copy className="h-4 w-4 text-muted-foreground" />
                      )}
                    </Button>
                  </div>
                  {urlCopied && (
                    <p className="text-xs text-[#C9A84C] font-medium">Copiado! ✓</p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    Compartilhe este link com seus clientes para que eles possam agendar online.
                  </p>
                </div>
                <div className="pt-2 flex items-center text-sm text-muted-foreground border-t">
                  <Clock className="h-4 w-4 mr-2" />
                  Conta criada em{" "}
                  {tenant?.createdAt
                    ? format(new Date(tenant.createdAt), "MMMM 'de' yyyy", { locale: ptBR })
                    : ""}
                </div>
              </div>

              {/* Right: QR Code */}
              {bookingUrl && (
                <div className="flex flex-col items-center justify-center gap-3 p-4 border border-dashed border-[#2D5A3D]/30 rounded-xl bg-white dark:bg-[#1A1A1A]">
                  <div className="flex items-center gap-2 text-sm font-medium text-[#2D5A3D] dark:text-[#7CB87A]">
                    <QrCode className="h-4 w-4 text-[#C9A84C]" />
                    QR Code do Agendamento
                  </div>
                  <QRCodeSVG
                    value={bookingUrl}
                    size={160}
                    fgColor="#2D5A3D"
                    bgColor="transparent"
                    level="M"
                  />
                  <p className="text-xs text-center text-muted-foreground">
                    Imprima ou exiba este QR Code para que seus clientes escaneiem e agendem diretamente.
                  </p>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── System Preferences ──────────────────────────────────────── */}
      <Card className="border-border/50 shadow-sm">
        <CardHeader className="bg-muted/30 border-b pb-4">
          <CardTitle className="text-lg flex items-center gap-2 text-[#2D5A3D] dark:text-[#7CB87A]">
            <Settings2 className="h-5 w-5 text-[#C9A84C]" /> Preferências do Sistema
          </CardTitle>
          <CardDescription>Ajuste as regras de funcionamento do agendamento online.</CardDescription>
        </CardHeader>
        <CardContent className="pt-6 space-y-6">
          {loadingSettings ? (
            <div className="animate-pulse space-y-4">
              <div className="h-10 bg-muted rounded w-full" />
              <div className="h-10 bg-muted rounded w-full" />
              <div className="h-10 bg-muted rounded w-2/3" />
            </div>
          ) : (
            <>
              <div className="grid sm:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="interval-minutes">
                    Intervalo padrão entre atendimentos (min)
                  </Label>
                  <Input
                    id="interval-minutes"
                    type="number"
                    min={0}
                    max={120}
                    step={5}
                    value={intervalMinutes}
                    onChange={(e) => setIntervalMinutes(Number(e.target.value))}
                  />
                  <p className="text-xs text-muted-foreground">
                    Tempo de folga entre atendimentos. Profissionais com configuração própria não são afetados.
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="max-days">
                    Máximo de dias para agendamento antecipado
                  </Label>
                  <Input
                    id="max-days"
                    type="number"
                    min={1}
                    max={365}
                    value={maxDaysAhead}
                    onChange={(e) => setMaxDaysAhead(Number(e.target.value))}
                  />
                  <p className="text-xs text-muted-foreground">
                    Clientes não poderão escolher datas além deste prazo no calendário público.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between p-4 rounded-lg border border-border/50 bg-muted/20">
                <div className="space-y-0.5">
                  <Label htmlFor="auto-confirm" className="text-sm font-medium cursor-pointer">
                    Confirmação automática de agendamentos
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Quando ativado, novos agendamentos são confirmados automaticamente sem aprovação manual.
                  </p>
                </div>
                <Switch
                  id="auto-confirm"
                  checked={autoConfirm}
                  onCheckedChange={setAutoConfirm}
                  className="data-[state=checked]:bg-[#2D5A3D]"
                />
              </div>

              {/* Timezone selector */}
              <div className="space-y-2">
                <Label htmlFor="timezone" className="text-sm font-medium">
                  Fuso Horário do Salão
                </Label>
                <select
                  id="timezone"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-[#2D5A3D]/30"
                >
                  <option value="UTC-2">UTC-2 (Fernando de Noronha)</option>
                  <option value="UTC-3">UTC-3 (Brasília — padrão)</option>
                  <option value="UTC-4">UTC-4 (Manaus / Cuiabá)</option>
                  <option value="UTC-5">UTC-5 (Acre / Rio Branco)</option>
                </select>
                <p className="text-xs text-muted-foreground">
                  Horários já passados serão ocultados no agendamento público conforme este fuso.
                </p>
              </div>

              <div className="flex justify-end">
                <Button
                  onClick={handleSaveSettings}
                  disabled={savingSettings}
                  className="bg-[#2D5A3D] hover:bg-[#2D5A3D]/90 text-white"
                >
                  {savingSettings ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Salvando...
                    </>
                  ) : (
                    "Salvar Preferências"
                  )}
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* ── Personalization ─────────────────────────────────────────── */}
      <Card className="border-border/50 shadow-sm">
        <CardHeader className="bg-muted/30 border-b pb-4">
          <CardTitle className="text-lg flex items-center gap-2 text-[#2D5A3D] dark:text-[#7CB87A]">
            <Palette className="h-5 w-5 text-[#C9A84C]" /> Personalização
          </CardTitle>
          <CardDescription>Identidade visual atual do sistema.</CardDescription>
        </CardHeader>
        <CardContent className="pt-6 space-y-6">
          {/* Color swatches */}
          <div className="flex flex-wrap gap-6">
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-lg border border-border/50 shadow-sm shrink-0"
                style={{ backgroundColor: "#2D5A3D" }}
              />
              <div>
                <p className="text-sm font-medium">Verde Escuro</p>
                <p className="text-xs text-muted-foreground font-mono">#2D5A3D</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-lg border border-border/50 shadow-sm shrink-0"
                style={{ backgroundColor: "#C9A84C" }}
              />
              <div>
                <p className="text-sm font-medium">Dourado</p>
                <p className="text-xs text-muted-foreground font-mono">#C9A84C</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-lg border border-border/50 shadow-sm shrink-0"
                style={{ backgroundColor: "#7CB87A" }}
              />
              <div>
                <p className="text-sm font-medium">Verde Claro</p>
                <p className="text-xs text-muted-foreground font-mono">#7CB87A</p>
              </div>
            </div>
          </div>

          {/* Salon name preview */}
          <div className="p-4 rounded-lg border border-[#2D5A3D]/20 bg-[#2D5A3D]/5">
            <p className="text-xs text-muted-foreground mb-1">Nome exibido no sistema</p>
            <p className="text-xl font-serif font-bold text-[#2D5A3D] dark:text-[#7CB87A]">
              {tenant?.name ?? "Atrevida Studio C&R"}
            </p>
          </div>

          {/* Info text */}
          <div className="p-4 rounded-lg bg-muted/30 border border-border/50 text-sm text-muted-foreground leading-relaxed">
            Para personalizar as cores, logo, nome ou qualquer elemento visual do seu sistema,
            entre em contato com nossa equipe. Realizamos as alterações para você com agilidade.
            Alterações podem ter um custo adicional dependendo do escopo solicitado.
          </div>

          <Button
            onClick={handlePersonalizationRequest}
            className="bg-[#2D5A3D] hover:bg-[#2D5A3D]/90 text-white w-full sm:w-auto"
          >
            Solicitar Personalização 💚
          </Button>
        </CardContent>
      </Card>

      {/* ── Appearance ──────────────────────────────────────────────── */}
      <Card className="border-border/50 shadow-sm">
        <CardHeader className="bg-muted/30 border-b pb-4">
          <CardTitle className="text-lg flex items-center gap-2 text-[#2D5A3D] dark:text-[#7CB87A]">
            {isDark ? (
              <Moon className="h-5 w-5 text-[#C9A84C]" />
            ) : (
              <Sun className="h-5 w-5 text-[#C9A84C]" />
            )}
            Aparência
          </CardTitle>
          <CardDescription>Escolha o tema do painel administrativo.</CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between p-4 rounded-lg border border-border/50 bg-muted/20">
            <div className="flex items-center gap-3">
              {isDark ? (
                <Moon className="h-5 w-5 text-muted-foreground" />
              ) : (
                <Sun className="h-5 w-5 text-muted-foreground" />
              )}
              <div className="space-y-0.5">
                <Label
                  className="text-sm font-medium cursor-pointer"
                  onClick={() => setTheme(isDark ? "light" : "dark")}
                >
                  {isDark ? "Modo Escuro" : "Modo Claro"}
                </Label>
                <p className="text-xs text-muted-foreground">
                  {isDark
                    ? "Interface com fundo escuro, ideal para ambientes com pouca luz."
                    : "Interface com fundo claro, ideal para ambientes iluminados."}
                </p>
              </div>
            </div>
            <Switch
              checked={isDark}
              onCheckedChange={(checked) => setTheme(checked ? "dark" : "light")}
              className="data-[state=checked]:bg-[#2D5A3D]"
            />
          </div>
        </CardContent>
      </Card>

      {/* ── Account ─────────────────────────────────────────────────── */}
      <Card className="border-border/50 shadow-sm">
        <CardHeader className="bg-muted/30 border-b pb-4">
          <CardTitle className="text-lg flex items-center gap-2 text-[#2D5A3D] dark:text-[#7CB87A]">
            <User className="h-5 w-5 text-[#C9A84C]" /> Sua Conta
          </CardTitle>
          <CardDescription>Credenciais de acesso e segurança.</CardDescription>
        </CardHeader>
        <CardContent className="pt-6 space-y-5">
          {loadingUser ? (
            <div className="animate-pulse space-y-4">
              <div className="h-10 bg-muted rounded w-full" />
              <div className="h-10 bg-muted rounded w-2/3" />
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <Label>E-mail de Acesso</Label>
                <div className="relative">
                  <Shield className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={user?.email || ""}
                    readOnly
                    className="pl-10 bg-muted/50 cursor-not-allowed font-mono text-sm"
                  />
                </div>
              </div>

              <div className="p-4 bg-[#C9A84C]/10 border border-[#C9A84C]/30 rounded-lg">
                <h4 className="font-medium text-[#1A1A1A] dark:text-[#C9A84C] flex items-center gap-2">
                  <Shield className="h-4 w-4" /> Conta Administrador
                </h4>
                <p className="text-sm mt-1 text-muted-foreground">
                  Você tem acesso total às configurações do{" "}
                  <strong>{tenant?.name}</strong>.
                </p>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row gap-3 border-t">
                <Button
                  variant="outline"
                  onClick={handlePasswordReset}
                  disabled={sendingReset || resetSent}
                  className="flex-1 border-[#2D5A3D]/30 text-[#2D5A3D] dark:text-[#7CB87A] hover:bg-[#2D5A3D]/5"
                >
                  {sendingReset ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Enviando...
                    </>
                  ) : resetSent ? (
                    <>
                      <Check className="h-4 w-4 mr-2 text-[#C9A84C]" />
                      E-mail de redefinição enviado!
                    </>
                  ) : (
                    <>
                      <KeyRound className="h-4 w-4 mr-2" />
                      Alterar Senha
                    </>
                  )}
                </Button>

                <Button
                  variant="outline"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="flex-1 border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400 dark:hover:bg-rose-950"
                >
                  {loggingOut ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Saindo...
                    </>
                  ) : (
                    <>
                      <LogOut className="h-4 w-4 mr-2" />
                      Sair
                    </>
                  )}
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
