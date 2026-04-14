import { Link, useLocation } from "wouter";
import { 
  Home, 
  Bell, 
  Calendar, 
  Users, 
  UserCheck, 
  Scissors, 
  Settings,
  LogOut,
  X,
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

interface SidebarProps {
  onClose?: () => void;
}

export function Sidebar({ onClose }: SidebarProps) {
  const [location] = useLocation();
  const { signOut } = useAuth();

  const handleNavClick = () => {
    onClose?.();
  };

  return (
    <div className="w-64 h-full bg-[#2D5A3D] text-white flex flex-col border-r border-[#1A3A26]">
      <div className="p-6 flex items-start justify-between">
        <h1 className="font-serif text-2xl font-semibold text-[#C9A84C] text-center flex-1">
          Atrevida Studio C&R
        </h1>
        {/* Close button — only visible on mobile */}
        <button
          className="md:hidden -mr-2 -mt-1 p-1 rounded text-white/60 hover:text-white transition-colors"
          onClick={onClose}
          aria-label="Fechar menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="h-px w-full bg-[#C9A84C]/30 mx-0" />

      <nav className="flex-1 px-4 py-2 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = location === item.href;
          const Icon = item.icon;
          
          return (
            <Link key={item.href} href={item.href} onClick={handleNavClick}>
              <div 
                className={cn(
                  "flex items-center gap-3 px-3 py-3 rounded-md transition-colors cursor-pointer min-h-[48px]",
                  isActive 
                    ? "bg-[#C9A84C] text-[#1A1A1A] font-medium" 
                    : "text-white/80 hover:bg-white/10 hover:text-white"
                )}
                data-testid={`nav-${item.label.toLowerCase()}`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span>{item.label}</span>
              </div>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10">
        <Button 
          variant="ghost" 
          className="w-full flex items-center justify-start gap-3 text-white/80 hover:bg-white/10 hover:text-white px-3 min-h-[48px]"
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
