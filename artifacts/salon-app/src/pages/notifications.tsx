import { useState } from "react";
import { useListNotifications, useMarkNotificationRead, getListNotificationsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Bell, Calendar, Info, BellRing, CheckCircle2 } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

export default function Notifications() {
  const queryClient = useQueryClient();
  const { data: notifications, isLoading } = useListNotifications({
    query: { queryKey: getListNotificationsQueryKey() }
  });
  
  const markAsRead = useMarkNotificationRead();

  const handleMarkAsRead = (id: string) => {
    markAsRead.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListNotificationsQueryKey() });
      }
    });
  };

  const getIcon = (type: string) => {
    switch (type) {
      case "appointment": return <Calendar className="h-5 w-5 text-blue-500" />;
      case "reminder": return <BellRing className="h-5 w-5 text-yellow-500" />;
      case "system": return <Info className="h-5 w-5 text-gray-500" />;
      default: return <Bell className="h-5 w-5 text-gray-500" />;
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-3xl font-serif font-bold text-[#2D5A3D] dark:text-[#7CB87A]">Notificações</h1>
        <p className="text-muted-foreground mt-1">Acompanhe as atualizações e lembretes do sistema.</p>
      </div>

      <div className="space-y-4">
        {isLoading ? (
          <div className="text-center py-12 text-muted-foreground">Carregando notificações...</div>
        ) : notifications?.length === 0 ? (
          <Card className="bg-muted/30 border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-12">
              <CheckCircle2 className="h-12 w-12 text-muted-foreground/50 mb-4" />
              <p className="text-lg font-medium text-foreground">Tudo em dia!</p>
              <p className="text-sm text-muted-foreground">Você não possui novas notificações.</p>
            </CardContent>
          </Card>
        ) : (
          notifications?.map((notification) => (
            <Card 
              key={notification.id} 
              className={`transition-colors ${!notification.read ? 'border-l-4 border-l-[#C9A84C] bg-[#C9A84C]/5 dark:bg-[#C9A84C]/10' : 'opacity-70'}`}
            >
              <CardHeader className="p-4 pb-2 flex flex-row items-start justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className="mt-1 p-2 bg-background rounded-full shadow-sm">
                    {getIcon(notification.type)}
                  </div>
                  <div>
                    <CardTitle className="text-lg">{notification.title}</CardTitle>
                    <CardDescription className="mt-1 flex items-center gap-2">
                      <span>{format(new Date(notification.createdAt), "dd 'de' MMMM 'às' HH:mm", { locale: ptBR })}</span>
                      {!notification.read && (
                        <span className="bg-[#C9A84C] text-[#1A1A1A] text-[10px] uppercase font-bold px-2 py-0.5 rounded-full">Nova</span>
                      )}
                    </CardDescription>
                  </div>
                </div>
                {!notification.read && (
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => handleMarkAsRead(notification.id)}
                    className="text-[#2D5A3D] hover:text-[#1A3A26] hover:bg-[#2D5A3D]/10 dark:text-[#7CB87A] dark:hover:text-[#9DD89B]"
                  >
                    Marcar como lida
                  </Button>
                )}
              </CardHeader>
              <CardContent className="p-4 pt-0 pl-16">
                <p className="text-foreground">{notification.message}</p>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
