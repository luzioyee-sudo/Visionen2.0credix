import AppLayout from "@/components/layout/AppLayout";
import { useAuth } from "@workspace/replit-auth-web";
import { useTheme } from "@/lib/theme";
import { Sun, Moon, Shield, Bell, Palette } from "lucide-react";

export default function Settings() {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();

  return (
    <AppLayout>
      <div className="max-w-xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Settings</h1>
          <p className="text-sm text-muted-foreground">Manage your preferences</p>
        </div>

        <div className="glass-card rounded-xl divide-y divide-border/50">
          <div className="p-5">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                <Palette size={15} className="text-primary" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">Appearance</p>
                <p className="text-xs text-muted-foreground">Customize how APEX looks</p>
              </div>
            </div>
            <button
              onClick={toggleTheme}
              className="flex items-center justify-between w-full p-3 rounded-lg border border-border bg-background hover:bg-accent transition-colors"
            >
              <div className="flex items-center gap-3">
                {theme === "dark" ? <Moon size={16} className="text-foreground" /> : <Sun size={16} className="text-foreground" />}
                <div className="text-left">
                  <p className="text-sm font-medium text-foreground">
                    {theme === "dark" ? "Dark mode" : "Light mode"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Switch to {theme === "dark" ? "light" : "dark"} mode
                  </p>
                </div>
              </div>
              <div
                className={`w-10 h-5.5 rounded-full transition-colors flex items-center px-0.5 ${
                  theme === "dark" ? "bg-primary" : "bg-muted"
                }`}
              >
                <div
                  className={`w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${
                    theme === "dark" ? "translate-x-4.5" : "translate-x-0"
                  }`}
                />
              </div>
            </button>
          </div>

          <div className="p-5">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center">
                <Shield size={15} className="text-muted-foreground" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">Account</p>
                <p className="text-xs text-muted-foreground">Your account information</p>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                <span className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Email</span>
                <span className="text-sm text-foreground">{user?.email ?? "—"}</span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                <span className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Auth provider</span>
                <span className="text-sm text-foreground">Replit</span>
              </div>
            </div>
          </div>

          <div className="p-5">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center">
                <Bell size={15} className="text-muted-foreground" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">Notifications</p>
                <p className="text-xs text-muted-foreground">Email alerts and reminders — coming soon</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
