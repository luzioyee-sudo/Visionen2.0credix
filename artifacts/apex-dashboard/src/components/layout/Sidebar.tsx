import { Link, useLocation } from "wouter";
import { useTheme } from "@/lib/theme";
import { useAuth } from "@workspace/replit-auth-web";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  ArrowLeftRight,
  BarChart3,
  User,
  Settings,
  LogOut,
  Sun,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  PlusCircle,
} from "lucide-react";
import { useState } from "react";

function CredixIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className="shrink-0">
      <path d="M12 3C7 3 3 7 3 12s4 9 9 9 9-4 9-9-4-9-9-9z" stroke="currentColor" strokeWidth="1.5" fill="none" />
      <circle cx="9" cy="10" r="1.5" fill="currentColor" />
      <circle cx="15" cy="10" r="1.5" fill="currentColor" />
      <path d="M9 15s1 1.5 3 1.5 3-1.5 3-1.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M12 3V1M12 23v-2" stroke="currentColor" strokeWidth="1" strokeLinecap="round" opacity="0.5" />
    </svg>
  );
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, special: false },
  { href: "/transactions", label: "Transactions", icon: ArrowLeftRight, special: false },
  { href: "/add-transaction", label: "Add Transaction", icon: PlusCircle, special: false },
  { href: "/reports", label: "Reports", icon: BarChart3, special: false },
  { href: "/profile", label: "Profile", icon: User, special: false },
  { href: "/settings", label: "Settings", icon: Settings, special: false },
  { href: "/assistant", label: "Credix Assistant", icon: CredixIcon, special: true },
];

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export default function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const [location] = useLocation();
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();

  return (
    <aside
      className={cn(
        "flex flex-col h-full glass-panel border-r border-border/50 transition-all duration-300 select-none",
        collapsed ? "w-[60px]" : "w-[220px]",
      )}
    >
      <div className="flex items-center h-[52px] px-4 gap-2 border-b border-border/50 shrink-0">
        <div className="flex items-center gap-1.5">
          <span className="traffic-light traffic-red" />
          <span className="traffic-light traffic-yellow" />
          <span className="traffic-light traffic-green" />
        </div>
        {!collapsed && (
          <span className="ml-2 font-bold tracking-tight text-foreground text-sm">
            APEX
          </span>
        )}
        <button
          onClick={onToggle}
          className="ml-auto text-muted-foreground hover:text-foreground transition-colors"
          aria-label="Toggle sidebar"
        >
          {collapsed ? (
            <PanelLeftOpen size={15} />
          ) : (
            <PanelLeftClose size={15} />
          )}
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5">
        {NAV_ITEMS.map(({ href, label, icon: Icon, special }) => {
          const active = location === href || location.startsWith(href + "/");
          if (special) {
            return (
              <Link key={href} href={href}>
                <a
                  className={cn(
                    "flex items-center gap-3 px-2 py-2 rounded-lg text-sm font-medium transition-all duration-200 mt-2",
                    active
                      ? "bg-[#6c63ff]/20 text-[#6c63ff] border border-[#6c63ff]/40"
                      : "text-[#6c63ff]/70 hover:bg-[#6c63ff]/10 hover:text-[#6c63ff] border border-transparent hover:border-[#6c63ff]/20",
                    collapsed && "justify-center px-0",
                  )}
                  title={collapsed ? label : undefined}
                >
                  <span className={cn(active && "animate-pulse")}>
                    <Icon size={16} />
                  </span>
                  {!collapsed && (
                    <span className="flex items-center gap-1.5">
                      {label}
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-[#6c63ff]/20 text-[#6c63ff] leading-none">
                        AI
                      </span>
                    </span>
                  )}
                </a>
              </Link>
            );
          }
          return (
            <Link key={href} href={href}>
              <a
                className={cn(
                  "flex items-center gap-3 px-2 py-2 rounded-lg text-sm font-medium transition-all duration-150",
                  active
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground",
                  collapsed && "justify-center px-0",
                )}
                title={collapsed ? label : undefined}
              >
                <Icon size={16} className="shrink-0" />
                {!collapsed && <span>{label}</span>}
              </a>
            </Link>
          );
        })}
      </nav>

      <div className="p-2 border-t border-border/50 space-y-1 shrink-0">
        <button
          onClick={toggleTheme}
          className={cn(
            "flex items-center gap-3 w-full px-2 py-2 rounded-lg text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-all",
            collapsed && "justify-center px-0",
          )}
          title={collapsed ? "Toggle theme" : undefined}
        >
          {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          {!collapsed && <span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>}
        </button>

        {user && (
          <div
            className={cn(
              "flex items-center gap-2 px-2 py-2",
              collapsed && "justify-center",
            )}
          >
            {user.profileImageUrl ? (
              <img
                src={user.profileImageUrl}
                alt="avatar"
                className="w-6 h-6 rounded-full object-cover shrink-0"
              />
            ) : (
              <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
                <span className="text-[10px] font-bold text-primary">
                  {(user.firstName?.[0] ?? user.email?.[0] ?? "U").toUpperCase()}
                </span>
              </div>
            )}
            {!collapsed && (
              <span className="text-xs text-foreground font-medium truncate flex-1">
                {user.firstName ?? user.email ?? "User"}
              </span>
            )}
          </div>
        )}

        <button
          onClick={logout}
          className={cn(
            "flex items-center gap-3 w-full px-2 py-2 rounded-lg text-sm font-medium text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-all",
            collapsed && "justify-center px-0",
          )}
          title={collapsed ? "Sign out" : undefined}
        >
          <LogOut size={16} />
          {!collapsed && <span>Sign out</span>}
        </button>
      </div>
    </aside>
  );
}
