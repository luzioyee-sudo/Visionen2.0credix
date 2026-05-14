import AppLayout from "@/components/layout/AppLayout";
import { useAuth } from "@workspace/replit-auth-web";
import {
  useGetTransactionStats,
  useGetMonthlyBreakdown,
  useGetTransactionsByCategory,
  useListTransactions,
  getGetTransactionStatsQueryKey,
  getGetMonthlyBreakdownQueryKey,
  getGetTransactionsByCategoryQueryKey,
  getListTransactionsQueryKey,
} from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { TrendingUp, TrendingDown, DollarSign, Hash } from "lucide-react";

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function StatCard({
  label,
  value,
  icon: Icon,
  color,
  loading,
}: {
  label: string;
  value: string;
  icon: React.ElementType;
  color: string;
  loading: boolean;
}) {
  return (
    <div className="glass-card rounded-xl p-5 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{label}</span>
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${color}`}>
          <Icon size={15} />
        </div>
      </div>
      {loading ? (
        <Skeleton className="h-7 w-24" />
      ) : (
        <p className="text-2xl font-bold text-foreground tracking-tight">{value}</p>
      )}
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();

  const stats = useGetTransactionStats({
    query: { queryKey: getGetTransactionStatsQueryKey(), enabled: !!user },
  });

  const monthly = useGetMonthlyBreakdown({
    query: { queryKey: getGetMonthlyBreakdownQueryKey(), enabled: !!user },
  });

  const byCategory = useGetTransactionsByCategory({
    query: { queryKey: getGetTransactionsByCategoryQueryKey(), enabled: !!user },
  });

  const recent = useListTransactions(
    { limit: 5 },
    { query: { queryKey: getListTransactionsQueryKey({ limit: 5 }), enabled: !!user } },
  );

  const s = stats.data;
  const monthlyData = monthly.data ?? [];
  const categoryData = (byCategory.data ?? [])
    .filter((c) => c.type === "expense")
    .sort((a, b) => b.total - a.total)
    .slice(0, 6);

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            Good {getTimeOfDay()}, {user?.firstName ?? "there"}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">Here is your financial overview</p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Total income"
            value={s ? formatCurrency(s.totalIncome) : "$0"}
            icon={TrendingUp}
            color="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
            loading={stats.isLoading}
          />
          <StatCard
            label="Total expenses"
            value={s ? formatCurrency(s.totalExpense) : "$0"}
            icon={TrendingDown}
            color="bg-red-500/10 text-red-500"
            loading={stats.isLoading}
          />
          <StatCard
            label="Net profit"
            value={s ? formatCurrency(s.netProfit) : "$0"}
            icon={DollarSign}
            color="bg-primary/10 text-primary"
            loading={stats.isLoading}
          />
          <StatCard
            label="Transactions"
            value={s ? String(s.transactionCount) : "0"}
            icon={Hash}
            color="bg-secondary text-secondary-foreground"
            loading={stats.isLoading}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          <div className="lg:col-span-3 glass-card rounded-xl p-5">
            <h2 className="text-sm font-semibold text-foreground mb-4">Monthly Overview</h2>
            {monthly.isLoading ? (
              <Skeleton className="h-52 w-full" />
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={monthlyData} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                  <defs>
                    <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.05} />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                  <Tooltip formatter={(v: number) => formatCurrency(v)} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Area type="monotone" dataKey="income" stroke="#10b981" fill="url(#incomeGrad)" strokeWidth={2} />
                  <Area type="monotone" dataKey="expense" stroke="#ef4444" fill="url(#expenseGrad)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="lg:col-span-2 glass-card rounded-xl p-5">
            <h2 className="text-sm font-semibold text-foreground mb-4">Top Expense Categories</h2>
            {byCategory.isLoading ? (
              <Skeleton className="h-52 w-full" />
            ) : categoryData.length === 0 ? (
              <div className="h-52 flex items-center justify-center text-muted-foreground text-sm">
                No expense data
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={categoryData} layout="vertical" margin={{ top: 0, right: 8, bottom: 0, left: 0 }}>
                  <XAxis type="number" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                  <YAxis type="category" dataKey="category" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={80} />
                  <Tooltip formatter={(v: number) => formatCurrency(v)} />
                  <Bar dataKey="total" fill="#ef4444" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="glass-card rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-foreground">Recent Transactions</h2>
            <a href="/transactions" className="text-xs text-primary hover:underline">View all</a>
          </div>
          {recent.isLoading ? (
            <div className="space-y-3">
              {[...Array(4)].map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : !recent.data?.length ? (
            <p className="text-center text-muted-foreground text-sm py-8">No transactions yet</p>
          ) : (
            <div className="space-y-2">
              {recent.data.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between py-2 border-b border-border/40 last:border-0"
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-2 h-2 rounded-full ${tx.type === "income" ? "bg-emerald-500" : "bg-red-500"}`} />
                    <div>
                      <p className="text-sm font-medium text-foreground leading-tight">{tx.description}</p>
                      <p className="text-xs text-muted-foreground">{tx.category} · {formatDate(tx.date)}</p>
                    </div>
                  </div>
                  <span
                    className={`text-sm font-semibold tabular-nums ${
                      tx.type === "income" ? "text-emerald-600 dark:text-emerald-400" : "text-red-500"
                    }`}
                  >
                    {tx.type === "income" ? "+" : "-"}{formatCurrency(tx.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}

function getTimeOfDay() {
  const h = new Date().getHours();
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  return "evening";
}
