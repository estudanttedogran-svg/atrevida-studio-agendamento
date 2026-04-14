import { Link, useLocation } from "wouter";
import { 
  Home, 
  Bell, 
  Calendar, 
  Users, 
  UserCheck, 
  Scissors, 
  Settings,
  LogOut
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const navItems = [
  { href: "/dashboard", label: "Início", icon: Home },
  { href: "/notifications", label: "Notificações", icon: Bell },
  { href: "/agenda", label: "Agenda", icon: Calendar },
  { href: "/clients", label: "Clientes", icon: Users },
  { href: "/professionals", label: "Profissionais", icon: UserCheck },
  { href: "/services", label: "Serviços", icon: Scissors },
  { href: "/settings", label: "Configurações", icon: Settings },
];

export function Sidebar() {
  const [location] = useLocation();
  const { signOut } = useAuth();

  return (
    <div className="w-64 h-full bg-[#2D5A3D] text-white flex flex-col border-r border-[#1A3A26]">
      <div className="p-6">
        <h1 className="font-serif text-2xl font-semibold text-[#C9A84C] text-center">
          Atrevida Studio C&R
        </h1>
        <div className="h-px w-full bg-[#C9A84C]/30 mt-4" />
      </div>

      <nav className="flex-1 px-4 py-2 space-y-1">
        {navItems.map((item) => {
          const isActive = location === item.href;
          const Icon = item.icon;
          
          return (
            <Link key={item.href} href={item.href}>
              <div 
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-md transition-colors cursor-pointer",
                  isActive 
                    ? "bg-[#C9A84C] text-[#1A1A1A] font-medium" 
                    : "text-white/80 hover:bg-white/10 hover:text-white"
                )}
                data-testid={`nav-${item.label.toLowerCase()}`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </div>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10">
        <Button 
          variant="ghost" 
          className="w-full flex items-center justify-start gap-3 text-white/80 hover:bg-white/10 hover:text-white justify-start px-3"
          onClick={() => signOut()}
          data-testid="button-logout"
        >
          <LogOut className="w-5 h-5" />
          <span>Sair</span>
        </Button>
      </div>
    </div>
  );
}
