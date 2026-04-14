import { useEffect } from "react";
import { Moon, Sun, Bell, Menu } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { Link, useLocation } from "wouter";
import { useListAppointments, getListAppointmentsQueryKey } from "@workspace/api-client-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { useQueryClient } from "@tanstack/react-query";

const TENANT_ID = "bde9f46e-812c-44e7-bd08-532518422e5e";

const navMap: Record<string, string> = {
  "/dashboard": "Início",
  "/notifications": "Notificações",
  "/agenda": "Agenda",
  "/clients": "Clientes",
  "/professionals": "Profissionais",
  "/services": "Serviços",
  "/settings": "Configurações",
};

interface HeaderProps {
  onMenuClick?: () => void;
}

export function Header({ onMenuClick }: HeaderProps) {
  const { theme, setTheme } = useTheme();
  const [location] = useLocation();
  const { session } = useAuth();
  const queryClient = useQueryClient();

  // Count pending appointments for bell badge
  const { data: pendingAppointments } = useListAppointments({ status: "pending" });

  const pendingCount = pendingAppointments?.length ?? 0;
  const currentTitle = navMap[location] || "Atrevida Studio C&R";

  // Real-time subscription: new appointments update the pending count
  useEffect(() => {
    if (!session) return;

    const channel = supabase
      .channel("header-appointments")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "appointments",
          filter: `tenant_id=eq.${TENANT_ID}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: getListAppointmentsQueryKey() });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [session, queryClient]);

  return (
    <header className="h-16 border-b bg-card flex items-center justify-between px-4 md:px-6 sticky top-0 z-10">
      <div className="flex items-center gap-3">
        {/* Hamburger — mobile only */}
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden text-muted-foreground hover:text-foreground"
          onClick={onMenuClick}
          aria-label="Abrir menu"
        >
          <Menu className="h-5 w-5" />
        </Button>
        <h2 className="text-lg md:text-xl font-semibold text-[#2D5A3D] dark:text-[#7CB87A]">
          {currentTitle}
        </h2>
        <span className="text-sm font-serif text-muted-foreground hidden lg:inline-block italic opacity-50">
          Atrevida Studio C&R
        </span>
      </div>

      <div className="flex items-center gap-4">
        <Link href="/notifications">
          <Button variant="ghost" size="icon" className="relative text-muted-foreground hover:text-foreground">
            <Bell className="h-5 w-5" />
            {pendingCount > 0 && (
              <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#C9A84C] text-[10px] font-bold text-[#1A1A1A]">
                {pendingCount > 9 ? "9+" : pendingCount}
              </span>
            )}
          </Button>
        </Link>

        <Button
          variant="ghost"
          size="icon"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          className="text-muted-foreground hover:text-foreground"
        >
          <Sun className="h-5 w-5 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
          <Moon className="absolute h-5 w-5 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
          <span className="sr-only">Alternar tema</span>
        </Button>
      </div>
    </header>
  );
}
