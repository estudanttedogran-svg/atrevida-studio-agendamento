import { useState, useEffect, useCallback, useMemo } from "react";
import {
  useListNotifications,
  useMarkNotificationRead,
  useListAppointments,
  useUpdateAppointment,
  useListReminders,
  useMarkReminderSent,
  getListNotificationsQueryKey,
  getListAppointmentsQueryKey,
  getListRemindersQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Bell,
  CheckCircle2,
  X,
  Check,
  MessageCircle,
  Clock,
  Phone,
  Scissors,
  User,
  BellRing,
  ListChecks,
  CheckCheck,
  Square,
  CheckSquare,
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  buildWhatsAppLink,
  buildAcceptMessage,
  buildRefuseMessage,
  buildChatMessage,
  buildReminderMessage,
} from "@/utils/whatsapp";

const TENANT_ID = "bde9f46e-812c-44e7-bd08-532518422e5e";

function formatFullDate(iso: string) {
  return format(new Date(iso), "EEEE, dd 'de' MMMM 'de' yyyy", { locale: ptBR });
}

function formatTime(iso: string) {
  return format(new Date(iso), "HH:mm");
}

function formatPrice(price: number) {
  return price.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function Notifications() {
  const [activeTab, setActiveTab] = useState<"pending" | "all">("pending");
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [readFilter, setReadFilter] = useState<"all" | "unread" | "read">("all");
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Fetch pending appointments
  const { data: pendingAppointments, isLoading: loadingPending } = useListAppointments(
    { status: "pending" },
    { query: { queryKey: [...getListAppointmentsQueryKey(), "pending"] } }
  );

  // Fetch all notifications
  const { data: notifications, isLoading: loadingNotifications } = useListNotifications({
    query: { queryKey: getListNotificationsQueryKey() },
  });

  // Fetch due reminders
  const { data: dueReminders } = useListReminders();

  const markAsRead = useMarkNotificationRead();
  const updateAppointment = useUpdateAppointment();
  const markReminderSent = useMarkReminderSent();

  // Real-time subscription to appointments table
  useEffect(() => {
    const channel = supabase
      .channel("appointments-realtime")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "appointments",
          filter: `tenant_id=eq.${TENANT_ID}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: getListAppointmentsQueryKey() });
          toast({
            title: "Novo agendamento recebido!",
            description: "Um novo agendamento está aguardando sua aprovação.",
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient, toast]);

  // Poll reminders every 30 minutes
  useEffect(() => {
    const interval = setInterval(() => {
      queryClient.invalidateQueries({ queryKey: getListRemindersQueryKey() });
    }, 30 * 60 * 1000);
    return () => clearInterval(interval);
  }, [queryClient]);

  // Optimistically remove appointment from pending list, roll back on error
  const optimisticRemove = useCallback(
    (aptId: string) => {
      const prevData = queryClient.getQueryData<NonNullable<typeof pendingAppointments>>(
        getListAppointmentsQueryKey({ status: "pending" })
      );
      queryClient.setQueryData(
        getListAppointmentsQueryKey({ status: "pending" }),
        (old: NonNullable<typeof pendingAppointments> | undefined) =>
          old ? old.filter((a) => a.id !== aptId) : old
      );
      return prevData;
    },
    [queryClient]
  );

  const handleAccept = useCallback(
    (apt: NonNullable<typeof pendingAppointments>[number]) => {
      const prevData = optimisticRemove(apt.id);

      // Fire WhatsApp immediately (optimistic)
      if (apt.clientPhone) {
        const firstName = apt.clientName.split(" ")[0];
        const formattedPrice = Number(apt.price).toLocaleString("pt-BR", {
          style: "currency",
          currency: "BRL",
        });
        const msg = buildAcceptMessage({
          firstName,
          serviceName: apt.serviceName,
          professionalName: apt.professionalName,
          fullDate: formatFullDate(apt.scheduledAt),
          time: formatTime(apt.scheduledAt),
          price: formattedPrice,
        });
        window.open(buildWhatsAppLink(apt.clientPhone, msg), "_blank");
      }

      updateAppointment.mutate(
        { id: apt.id, data: { status: "confirmed" } },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListAppointmentsQueryKey() });
            toast({ title: "Agendamento confirmado com sucesso." });
          },
          onError: () => {
            // Roll back optimistic update
            if (prevData !== undefined) {
              queryClient.setQueryData(getListAppointmentsQueryKey({ status: "pending" }), prevData);
            }
            toast({ title: "Erro ao confirmar agendamento. Tente novamente.", variant: "destructive" });
          },
        }
      );
    },
    [updateAppointment, queryClient, toast, optimisticRemove]
  );

  const handleRefuse = useCallback(
    (apt: NonNullable<typeof pendingAppointments>[number]) => {
      const prevData = optimisticRemove(apt.id);

      // Fire WhatsApp immediately (optimistic)
      if (apt.clientPhone) {
        const firstName = apt.clientName.split(" ")[0];
        const bookingUrl = `${window.location.origin}${import.meta.env.BASE_URL}book/atrevida-studio`;
        const msg = buildRefuseMessage({ firstName, bookingUrl });
        window.open(buildWhatsAppLink(apt.clientPhone, msg), "_blank");
      }

      updateAppointment.mutate(
        { id: apt.id, data: { status: "refused" } },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListAppointmentsQueryKey() });
            toast({ title: "Agendamento recusado." });
          },
          onError: () => {
            if (prevData !== undefined) {
              queryClient.setQueryData(getListAppointmentsQueryKey({ status: "pending" }), prevData);
            }
            toast({ title: "Erro ao recusar agendamento. Tente novamente.", variant: "destructive" });
          },
        }
      );
    },
    [updateAppointment, queryClient, toast, optimisticRemove]
  );

  const handleChat = useCallback(
    (apt: NonNullable<typeof pendingAppointments>[number]) => {
      if (!apt.clientPhone) return;
      const firstName = apt.clientName.split(" ")[0];
      const msg = buildChatMessage({
        firstName,
        serviceName: apt.serviceName,
        fullDate: formatFullDate(apt.scheduledAt),
        time: formatTime(apt.scheduledAt),
      });
      window.open(buildWhatsAppLink(apt.clientPhone, msg), "_blank");
    },
    []
  );

  const handleSendReminder = useCallback(
    (reminder: NonNullable<typeof dueReminders>[number]) => {
      markReminderSent.mutate(
        { id: reminder.id },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListRemindersQueryKey() });
            toast({ title: "Lembrete enviado." });
          },
        }
      );
      if (reminder.clientPhone) {
        const firstName = reminder.clientName.split(" ")[0];
        const msg = buildReminderMessage({
          firstName,
          serviceName: reminder.serviceName,
          professionalName: reminder.professionalName,
          fullDate: formatFullDate(reminder.scheduledAt),
          time: formatTime(reminder.scheduledAt),
        });
        window.open(buildWhatsAppLink(reminder.clientPhone, msg), "_blank");
      }
    },
    [markReminderSent, queryClient, toast]
  );

  const unreadCount = notifications?.filter((n) => !n.read).length ?? 0;
  const pendingCount = pendingAppointments?.length ?? 0;

  // Filtered notifications based on readFilter
  const filteredNotifications = useMemo(() => {
    if (!notifications) return [];
    if (readFilter === "unread") return notifications.filter((n) => !n.read);
    if (readFilter === "read") return notifications.filter((n) => n.read);
    return notifications;
  }, [notifications, readFilter]);

  // Mark all notifications as read
  const handleMarkAllRead = useCallback(() => {
    const unread = notifications?.filter((n) => !n.read) ?? [];
    if (!unread.length) return;
    Promise.all(
      unread.map((n) => markAsRead.mutateAsync({ id: n.id }))
    ).then(() => {
      queryClient.invalidateQueries({ queryKey: getListNotificationsQueryKey() });
      toast({ title: `${unread.length} notificações marcadas como lidas.` });
    }).catch(() => {
      toast({ title: "Erro ao marcar como lidas.", variant: "destructive" });
    });
  }, [notifications, markAsRead, queryClient, toast]);

  // Mark selected notifications as read
  const handleBulkMarkRead = useCallback(() => {
    const toMark = [...selectedIds];
    if (!toMark.length) return;
    Promise.all(
      toMark.map((id) => markAsRead.mutateAsync({ id }))
    ).then(() => {
      queryClient.invalidateQueries({ queryKey: getListNotificationsQueryKey() });
      setSelectedIds(new Set());
      setMultiSelectMode(false);
      toast({ title: `${toMark.length} notificações marcadas como lidas.` });
    }).catch(() => {
      toast({ title: "Erro ao marcar como lidas.", variant: "destructive" });
    });
  }, [selectedIds, markAsRead, queryClient, toast]);

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const tabClass = (tab: "pending" | "all") =>
    `px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
      activeTab === tab
        ? "border-[#C9A84C] text-[#C9A84C]"
        : "border-transparent text-muted-foreground hover:text-foreground"
    }`;

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div>
        <h1 className="text-3xl font-serif font-bold text-[#2D5A3D] dark:text-[#7CB87A]">
          Notificações
        </h1>
        <p className="text-muted-foreground mt-1">
          Central de aprovações e lembretes.
        </p>
      </div>

      {/* Due reminder alerts */}
      {dueReminders && dueReminders.length > 0 && (
        <div className="space-y-3">
          {dueReminders.map((reminder) => (
            <Card
              key={reminder.id}
              className="border-l-4 border-l-[#C9A84C] bg-[#C9A84C]/5 dark:bg-[#C9A84C]/10"
            >
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <BellRing className="h-5 w-5 text-[#C9A84C] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-sm">
                        Lembrete pendente — {reminder.clientName}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {reminder.serviceName} com {reminder.professionalName} —{" "}
                        {formatFullDate(reminder.scheduledAt)} às{" "}
                        {formatTime(reminder.scheduledAt)}
                      </p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    className="bg-[#C9A84C] hover:bg-[#B8973B] text-[#1A1A1A] shrink-0"
                    onClick={() => handleSendReminder(reminder)}
                    disabled={markReminderSent.isPending}
                  >
                    Enviar Lembrete
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Tabs */}
      <div className="border-b flex gap-1">
        <button className={tabClass("pending")} onClick={() => setActiveTab("pending")}>
          Pendentes
          {pendingCount > 0 && (
            <span className="ml-2 bg-[#C9A84C] text-[#1A1A1A] text-[10px] font-bold px-1.5 py-0.5 rounded-full">
              {pendingCount}
            </span>
          )}
        </button>
        <button className={tabClass("all")} onClick={() => setActiveTab("all")}>
          Todas
          {unreadCount > 0 && (
            <span className="ml-2 bg-muted text-muted-foreground text-[10px] font-bold px-1.5 py-0.5 rounded-full">
              {unreadCount} não lidas
            </span>
          )}
        </button>
      </div>

      {/* Pending appointments tab */}
      {activeTab === "pending" && (
        <div className="space-y-4">
          {loadingPending ? (
            <div className="text-center py-12 text-muted-foreground">Carregando...</div>
          ) : !pendingAppointments?.length ? (
            <Card className="bg-muted/30 border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-12">
                <CheckCircle2 className="h-12 w-12 text-muted-foreground/50 mb-4" />
                <p className="text-lg font-medium">Nenhum agendamento pendente</p>
                <p className="text-sm text-muted-foreground">
                  Todos os agendamentos foram processados.
                </p>
              </CardContent>
            </Card>
          ) : (
            pendingAppointments.map((apt) => (
              <Card
                key={apt.id}
                className="border border-[#C9A84C]/40 shadow-sm overflow-hidden"
              >
                <CardHeader className="p-4 pb-0">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-lg leading-tight">{apt.clientName}</p>
                      {apt.clientPhone && (
                        <a
                          href={`https://wa.me/55${apt.clientPhone.replace(/\D/g, "")}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 text-sm text-[#2D5A3D] dark:text-[#7CB87A] hover:underline mt-0.5"
                        >
                          <Phone className="h-3.5 w-3.5" />
                          {apt.clientPhone}
                        </a>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs text-muted-foreground">Recebido em</p>
                      <p className="text-xs font-medium">
                        {format(new Date(apt.createdAt), "dd/MM 'às' HH:mm", {
                          locale: ptBR,
                        })}
                      </p>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="p-4 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Scissors className="h-4 w-4 text-[#C9A84C] shrink-0" />
                      <span>
                        {apt.serviceName} —{" "}
                        <span className="font-semibold text-foreground">
                          {formatPrice(apt.price)}
                        </span>
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <User className="h-4 w-4 text-[#C9A84C] shrink-0" />
                      <span>
                        {apt.professionalName}
                        {apt.professionalSpecialties && apt.professionalSpecialties.length > 0 && (
                          <span className="ml-1 text-xs text-muted-foreground">
                            ({apt.professionalSpecialties.slice(0, 2).join(", ")})
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground sm:col-span-2">
                      <Clock className="h-4 w-4 text-[#C9A84C] shrink-0" />
                      <span className="capitalize">
                        {formatFullDate(apt.scheduledAt)} às {formatTime(apt.scheduledAt)}
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-2 pt-2 border-t flex-wrap">
                    <Button
                      size="sm"
                      className="bg-[#2D5A3D] hover:bg-[#1A3A26] text-white flex-1 sm:flex-none"
                      onClick={() => handleAccept(apt)}
                      disabled={updateAppointment.isPending}
                    >
                      <Check className="h-4 w-4 mr-1" />
                      Aceitar
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-rose-600 hover:text-rose-700 border-rose-200 hover:bg-rose-50 dark:hover:bg-rose-950/20 flex-1 sm:flex-none"
                      onClick={() => handleRefuse(apt)}
                      disabled={updateAppointment.isPending}
                    >
                      <X className="h-4 w-4 mr-1" />
                      Recusar
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-[#C9A84C] text-[#C9A84C] hover:bg-[#C9A84C]/10 flex-1 sm:flex-none"
                      onClick={() => handleChat(apt)}
                      disabled={!apt.clientPhone}
                    >
                      <MessageCircle className="h-4 w-4 mr-1" />
                      Conversar
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {/* All notifications tab */}
      {activeTab === "all" && (
        <div className="space-y-3">
          {/* Toolbar — filter + mark all + multi-select */}
          {notifications && notifications.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pb-1">
              {/* Read filter */}
              <div className="flex rounded-lg border border-border/50 overflow-hidden text-xs">
                {(["all", "unread", "read"] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setReadFilter(f)}
                    className={`px-3 py-1.5 font-medium transition-colors ${
                      readFilter === f
                        ? "bg-[#2D5A3D] text-white"
                        : "hover:bg-muted/50 text-muted-foreground"
                    }`}
                  >
                    {f === "all" ? "Todas" : f === "unread" ? "Não lidas" : "Lidas"}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 ml-auto">
                {/* Multi-select toggle */}
                <Button
                  variant={multiSelectMode ? "default" : "outline"}
                  size="sm"
                  className={`text-xs gap-1.5 h-8 ${multiSelectMode ? "bg-[#2D5A3D] text-white hover:bg-[#2D5A3D]/90" : ""}`}
                  onClick={() => {
                    setMultiSelectMode((m) => !m);
                    setSelectedIds(new Set());
                  }}
                >
                  <ListChecks className="h-3.5 w-3.5" />
                  {multiSelectMode ? "Cancelar seleção" : "Selecionar"}
                </Button>

                {/* Mark selected as read */}
                {multiSelectMode && selectedIds.size > 0 && (
                  <Button
                    size="sm"
                    className="text-xs gap-1.5 h-8 bg-[#C9A84C] hover:bg-[#B8973B] text-[#1A1A1A]"
                    onClick={handleBulkMarkRead}
                    disabled={markAsRead.isPending}
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Marcar {selectedIds.size} como lida{selectedIds.size > 1 ? "s" : ""}
                  </Button>
                )}

                {/* Mark all as read */}
                {!multiSelectMode && unreadCount > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-xs gap-1.5 h-8 border-[#2D5A3D]/30 text-[#2D5A3D] dark:text-[#7CB87A]"
                    onClick={handleMarkAllRead}
                    disabled={markAsRead.isPending}
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Marcar tudo como lido
                  </Button>
                )}
              </div>
            </div>
          )}

          {loadingNotifications ? (
            <div className="text-center py-12 text-muted-foreground">Carregando...</div>
          ) : !filteredNotifications.length ? (
            <Card className="bg-muted/30 border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Bell className="h-12 w-12 text-muted-foreground/50 mb-4" />
                <p className="text-lg font-medium">
                  {readFilter === "unread" ? "Nenhuma notificação não lida" :
                   readFilter === "read" ? "Nenhuma notificação lida" :
                   "Nenhuma notificação"}
                </p>
              </CardContent>
            </Card>
          ) : (
            filteredNotifications.map((notification) => (
              <Card
                key={notification.id}
                className={`transition-colors ${
                  !notification.read
                    ? "border-l-4 border-l-[#C9A84C] bg-[#C9A84C]/5 dark:bg-[#C9A84C]/10"
                    : "opacity-70"
                } ${multiSelectMode && selectedIds.has(notification.id) ? "ring-2 ring-[#2D5A3D]" : ""}`}
                onClick={multiSelectMode ? () => {
                  if (!notification.read) toggleSelect(notification.id);
                } : undefined}
                style={multiSelectMode && !notification.read ? { cursor: "pointer" } : undefined}
              >
                <CardContent className="p-4 flex items-start justify-between gap-4">
                  {/* Multi-select checkbox */}
                  {multiSelectMode && (
                    <div className="shrink-0 mt-0.5">
                      {notification.read ? (
                        <div className="w-5 h-5 rounded border border-muted bg-muted/30" />
                      ) : selectedIds.has(notification.id) ? (
                        <CheckSquare className="h-5 w-5 text-[#2D5A3D]" />
                      ) : (
                        <Square className="h-5 w-5 text-muted-foreground" />
                      )}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold">{notification.title}</p>
                    <p className="text-sm text-muted-foreground mt-0.5">
                      {notification.message}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1.5 flex items-center gap-1.5">
                      <Clock className="h-3 w-3" />
                      {format(new Date(notification.createdAt), "dd 'de' MMMM 'às' HH:mm", {
                        locale: ptBR,
                      })}
                      {!notification.read && (
                        <Badge
                          variant="outline"
                          className="ml-1 bg-[#C9A84C]/10 border-[#C9A84C]/30 text-[#C9A84C] text-[10px]"
                        >
                          Nova
                        </Badge>
                      )}
                    </p>
                  </div>
                  {!notification.read && !multiSelectMode && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        markAsRead.mutate(
                          { id: notification.id },
                          {
                            onSuccess: () =>
                              queryClient.invalidateQueries({
                                queryKey: getListNotificationsQueryKey(),
                              }),
                          }
                        )
                      }
                      className="text-[#2D5A3D] hover:text-[#1A3A26] shrink-0"
                    >
                      Marcar como lida
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}
    </div>
  );
}
