import { useState } from "react";
import AppLayout from "@/components/layout/AppLayout";
import { useAuth } from "@workspace/replit-auth-web";
import {
  useGetReports,
  getGetReportsQueryKey,
} from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

function getDefaultRange() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() - 5, 1);
  return {
    startDate: start.toISOString().split("T")[0],
    endDate: now.toISOString().split("T")[0],
  };
}

export default function Reports() {
  const { user } = useAuth();
  const [range, setRange] = useState(getDefaultRange);

  const params = { startDate: range.startDate, endDate: range.endDate };

  const { data, isLoading } = useGetReports(params, {
    query: { queryKey: getGetReportsQueryKey(params), enabled: !!user },
  });

  const stmt = data?.incomeStatement;

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Reports</h1>
            <p className="text-sm text-muted-foreground">Financial summary for the selected period</p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={range.startDate}
              onChange={(e) => setRange((r) => ({ ...r, startDate: e.target.value }))}
              className="px-3 py-2 text-sm bg-input border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <span className="text-muted-foreground text-sm">to</span>
            <input
              type="date"
              value={range.endDate}
              onChange={(e) => setRange((r) => ({ ...r, endDate: e.target.value }))}
              className="px-3 py-2 text-sm bg-input border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4">
          {[
            { label: "Revenue", value: stmt?.revenues, color: "text-emerald-600 dark:text-emerald-400" },
            { label: "Expenses", value: stmt?.expenses, color: "text-red-500" },
            { label: "Net income", value: stmt?.netIncome, color: "text-primary" },
          ].map(({ label, value, color }) => (
            <div key={label} className="glass-card rounded-xl p-5">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">{label}</p>
              {isLoading ? (
                <Skeleton className="h-7 w-28" />
              ) : (
                <p className={`text-2xl font-bold ${color}`}>
                  {value !== undefined ? formatCurrency(value) : "$0"}
                </p>
              )}
            </div>
          ))}
        </div>

        <div className="glass-card rounded-xl p-5">
          <h2 className="text-sm font-semibold text-foreground mb-4">Monthly Trend</h2>
          {isLoading ? (
            <Skeleton className="h-56 w-full" />
          ) : !data?.monthlyTrend?.length ? (
            <div className="h-56 flex items-center justify-center text-muted-foreground text-sm">
              No data for this period
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={data.monthlyTrend} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="expGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ef4444" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.05} />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(v: number) => formatCurrency(v)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="income" stroke="#10b981" fill="url(#revenueGrad)" strokeWidth={2} />
                <Area type="monotone" dataKey="expense" stroke="#ef4444" fill="url(#expGrad)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="glass-card rounded-xl p-5">
            <h2 className="text-sm font-semibold text-foreground mb-4">Top Income Sources</h2>
            {isLoading ? (
              <div className="space-y-2">
                {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-8 w-full" />)}
              </div>
            ) : !data?.topIncomeCategories?.length ? (
              <p className="text-sm text-muted-foreground py-4 text-center">No income data</p>
            ) : (
              <div className="space-y-3">
                {data.topIncomeCategories.map((c) => (
                  <div key={c.category} className="flex items-center gap-3">
                    <div className="flex-1">
                      <div className="flex items-center justify-between text-sm mb-1">
                        <span className="font-medium text-foreground">{c.category}</span>
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold tabular-nums">
                          {formatCurrency(c.total)}
                        </span>
                      </div>
                      <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full"
                          style={{
                            width: `${Math.min(100, (c.total / (data.topIncomeCategories[0]?.total || 1)) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="glass-card rounded-xl p-5">
            <h2 className="text-sm font-semibold text-foreground mb-4">Top Expense Categories</h2>
            {isLoading ? (
              <div className="space-y-2">
                {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-8 w-full" />)}
              </div>
            ) : !data?.topExpenseCategories?.length ? (
              <p className="text-sm text-muted-foreground py-4 text-center">No expense data</p>
            ) : (
              <div className="space-y-3">
                {data.topExpenseCategories.map((c) => (
                  <div key={c.category} className="flex items-center gap-3">
                    <div className="flex-1">
                      <div className="flex items-center justify-between text-sm mb-1">
                        <span className="font-medium text-foreground">{c.category}</span>
                        <span className="text-red-500 font-semibold tabular-nums">
                          {formatCurrency(c.total)}
                        </span>
                      </div>
                      <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
                        <div
                          className="h-full bg-red-500 rounded-full"
                          style={{
                            width: `${Math.min(100, (c.total / (data.topExpenseCategories[0]?.total || 1)) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
