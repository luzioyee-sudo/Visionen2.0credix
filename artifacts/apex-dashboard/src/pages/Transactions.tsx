import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import AppLayout from "@/components/layout/AppLayout";
import { useAuth } from "@workspace/replit-auth-web";
import {
  useListTransactions,
  useDeleteTransaction,
  useUpdateTransaction,
  getListTransactionsQueryKey,
  getGetTransactionStatsQueryKey,
} from "@workspace/api-client-react";
import type { Transaction } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Trash2, Pencil, X, Check, Search } from "lucide-react";
import { Link } from "wouter";

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);
}

function formatDate(d: string) {
  return new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

const CATEGORIES = ["Payment", "Software", "Consulting", "Supplies", "Refund", "Salary", "Investment", "Utilities", "Marketing", "Other"];

type FilterType = "all" | "income" | "expense";

interface EditState {
  id: string;
  description: string;
  amount: string;
  type: "income" | "expense";
  category: string;
}

export default function Transactions() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [, navigate] = useLocation();

  const [filter, setFilter] = useState<FilterType>("all");
  const [search, setSearch] = useState("");
  const [editState, setEditState] = useState<EditState | null>(null);

  const params = {
    ...(filter !== "all" ? { type: filter } : {}),
    ...(search ? { search } : {}),
    limit: 100,
  };

  const { data: transactions, isLoading } = useListTransactions(params, {
    query: { queryKey: getListTransactionsQueryKey(params), enabled: !!user },
  });

  const deleteMutation = useDeleteTransaction({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListTransactionsQueryKey() });
        qc.invalidateQueries({ queryKey: getGetTransactionStatsQueryKey() });
      },
    },
  });

  const updateMutation = useUpdateTransaction({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListTransactionsQueryKey() });
        qc.invalidateQueries({ queryKey: getGetTransactionStatsQueryKey() });
        setEditState(null);
      },
    },
  });

  function startEdit(tx: Transaction) {
    setEditState({
      id: tx.id,
      description: tx.description,
      amount: String(tx.amount),
      type: tx.type as "income" | "expense",
      category: tx.category,
    });
  }

  function saveEdit() {
    if (!editState) return;
    updateMutation.mutate({
      id: editState.id,
      data: {
        description: editState.description,
        amount: parseFloat(editState.amount),
        type: editState.type,
        category: editState.category,
      },
    });
  }

  return (
    <AppLayout>
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Transactions</h1>
            <p className="text-sm text-muted-foreground">Manage your income and expenses</p>
          </div>
          <Link href="/add-transaction">
            <a className="px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:bg-primary/90 transition-colors">
              Add transaction
            </a>
          </Link>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search transactions..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-sm bg-input border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring transition-all"
            />
          </div>
          <div className="flex rounded-lg border border-border overflow-hidden">
            {(["all", "income", "expense"] as FilterType[]).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-4 py-2 text-sm font-medium capitalize transition-colors ${
                  filter === f
                    ? "bg-primary text-primary-foreground"
                    : "bg-background text-muted-foreground hover:bg-accent hover:text-foreground"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="glass-card rounded-xl overflow-hidden">
          {isLoading ? (
            <div className="p-5 space-y-3">
              {[...Array(6)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : !transactions?.length ? (
            <div className="p-12 text-center">
              <p className="text-muted-foreground text-sm">No transactions found</p>
              <Link href="/add-transaction">
                <a className="inline-block mt-3 text-sm text-primary hover:underline">Add your first transaction</a>
              </Link>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/50 text-muted-foreground">
                  <th className="text-left px-5 py-3 font-medium">Description</th>
                  <th className="text-left px-3 py-3 font-medium">Category</th>
                  <th className="text-left px-3 py-3 font-medium">Date</th>
                  <th className="text-right px-5 py-3 font-medium">Amount</th>
                  <th className="px-3 py-3" />
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => {
                  const isEditing = editState?.id === tx.id;
                  return (
                    <tr
                      key={tx.id}
                      className="border-b border-border/30 last:border-0 hover:bg-accent/30 transition-colors"
                    >
                      <td className="px-5 py-3">
                        {isEditing ? (
                          <input
                            value={editState.description}
                            onChange={(e) => setEditState((s) => s && { ...s, description: e.target.value })}
                            className="w-full bg-input border border-border rounded px-2 py-1 text-sm"
                          />
                        ) : (
                          <span className="font-medium text-foreground">{tx.description}</span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        {isEditing ? (
                          <select
                            value={editState.category}
                            onChange={(e) => setEditState((s) => s && { ...s, category: e.target.value })}
                            className="bg-input border border-border rounded px-2 py-1 text-sm"
                          >
                            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                          </select>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-secondary text-secondary-foreground">
                            {tx.category}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-muted-foreground">
                        {formatDate(tx.date)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        {isEditing ? (
                          <div className="flex items-center justify-end gap-2">
                            <select
                              value={editState.type}
                              onChange={(e) => setEditState((s) => s && { ...s, type: e.target.value as "income" | "expense" })}
                              className="bg-input border border-border rounded px-2 py-1 text-sm"
                            >
                              <option value="income">Income</option>
                              <option value="expense">Expense</option>
                            </select>
                            <input
                              type="number"
                              value={editState.amount}
                              onChange={(e) => setEditState((s) => s && { ...s, amount: e.target.value })}
                              className="w-24 bg-input border border-border rounded px-2 py-1 text-sm text-right"
                            />
                          </div>
                        ) : (
                          <span
                            className={`font-semibold tabular-nums ${
                              tx.type === "income"
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-red-500"
                            }`}
                          >
                            {tx.type === "income" ? "+" : "-"}{formatCurrency(tx.amount)}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-1 justify-end">
                          {isEditing ? (
                            <>
                              <button
                                onClick={saveEdit}
                                disabled={updateMutation.isPending}
                                className="p-1.5 rounded hover:bg-emerald-500/10 text-emerald-600 transition-colors"
                              >
                                <Check size={14} />
                              </button>
                              <button
                                onClick={() => setEditState(null)}
                                className="p-1.5 rounded hover:bg-accent text-muted-foreground transition-colors"
                              >
                                <X size={14} />
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                onClick={() => startEdit(tx)}
                                className="p-1.5 rounded hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
                              >
                                <Pencil size={14} />
                              </button>
                              <button
                                onClick={() => deleteMutation.mutate({ id: tx.id })}
                                disabled={deleteMutation.isPending}
                                className="p-1.5 rounded hover:bg-red-500/10 text-muted-foreground hover:text-red-500 transition-colors"
                              >
                                <Trash2 size={14} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
