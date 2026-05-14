import { useAuth } from "@workspace/replit-auth-web";
import { useEffect } from "react";
import { useLocation } from "wouter";
import { Skeleton } from "@/components/ui/skeleton";

export default function Landing() {
  const { isAuthenticated, isLoading, login } = useAuth();
  const [, navigate] = useLocation();

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      navigate("/dashboard");
    }
  }, [isLoading, isAuthenticated, navigate]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="space-y-3 w-48">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-4 w-3/4 mx-auto" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="flex items-center justify-between px-8 py-5 border-b border-border/50 glass-panel">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
            <span className="text-primary-foreground font-bold text-sm">A</span>
          </div>
          <span className="font-bold text-lg tracking-tight">APEX</span>
        </div>
        <button
          onClick={login}
          className="px-5 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:bg-primary/90 transition-colors"
        >
          Sign in
        </button>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-6 text-center gap-8">
        <div className="space-y-4 max-w-xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-border bg-muted/50 text-xs text-muted-foreground font-medium">
            Personal Finance Dashboard
          </div>
          <h1 className="text-5xl font-bold tracking-tight text-foreground leading-tight">
            Your money,
            <br />
            <span className="text-primary">crystal clear.</span>
          </h1>
          <p className="text-muted-foreground text-lg leading-relaxed">
            Track income and expenses, analyze trends, and generate reports — all in one clean, focused dashboard.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            onClick={login}
            className="px-8 py-3 bg-primary text-primary-foreground font-semibold rounded-lg hover:bg-primary/90 transition-all shadow-sm hover:shadow-md"
          >
            Get started
          </button>
          <button
            onClick={login}
            className="px-8 py-3 bg-secondary text-secondary-foreground font-semibold rounded-lg hover:bg-secondary/80 transition-all border border-border"
          >
            Sign in to existing account
          </button>
        </div>

        <div className="grid grid-cols-3 gap-6 max-w-xl w-full mt-4">
          {[
            { label: "Income tracking", desc: "Log every source of revenue" },
            { label: "Expense control", desc: "Understand where money goes" },
            { label: "Reports & PDF export", desc: "Detailed financial reports" },
          ].map((item) => (
            <div
              key={item.label}
              className="glass-card rounded-xl p-4 text-left space-y-1"
            >
              <p className="text-sm font-semibold text-foreground">{item.label}</p>
              <p className="text-xs text-muted-foreground">{item.desc}</p>
            </div>
          ))}
        </div>
      </main>

      <footer className="py-6 text-center text-xs text-muted-foreground border-t border-border/50">
        APEX Finance — built for clarity
      </footer>
    </div>
  );
}
