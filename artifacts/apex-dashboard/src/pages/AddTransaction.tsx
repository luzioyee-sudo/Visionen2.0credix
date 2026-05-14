import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import AppLayout from "@/components/layout/AppLayout";
import {
  useCreateTransaction,
  getListTransactionsQueryKey,
  getGetTransactionStatsQueryKey,
  getGetMonthlyBreakdownQueryKey,
  getGetTransactionsByCategoryQueryKey,
} from "@workspace/api-client-react";

const CATEGORIES = ["Payment", "Software", "Consulting", "Supplies", "Refund", "Salary", "Investment", "Utilities", "Marketing", "Other"];

export default function AddTransaction() {
  const qc = useQueryClient();
  const [, navigate] = useLocation();

  const [form, setForm] = useState({
    description: "",
    amount: "",
    type: "expense" as "income" | "expense",
    category: "Payment",
    date: new Date().toISOString().split("T")[0],
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const mutation = useCreateTransaction({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListTransactionsQueryKey() });
        qc.invalidateQueries({ queryKey: getGetTransactionStatsQueryKey() });
        qc.invalidateQueries({ queryKey: getGetMonthlyBreakdownQueryKey() });
        qc.invalidateQueries({ queryKey: getGetTransactionsByCategoryQueryKey() });
        navigate("/transactions");
      },
    },
  });

  function validate() {
    const errs: Record<string, string> = {};
    if (!form.description.trim()) errs.description = "Description is required";
    if (!form.amount || isNaN(parseFloat(form.amount)) || parseFloat(form.amount) <= 0) {
      errs.amount = "Enter a valid positive amount";
    }
    if (!form.date) errs.date = "Date is required";
    return errs;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) {
      setErrors(errs);
      return;
    }
    setErrors({});
    mutation.mutate({
      data: {
        description: form.description.trim(),
        amount: parseFloat(form.amount),
        type: form.type,
        category: form.category,
        date: new Date(form.date).toISOString(),
      },
    });
  }

  function set(field: string) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      setForm((f) => ({ ...f, [field]: e.target.value }));
      setErrors((err) => {
        const copy = { ...err };
        delete copy[field];
        return copy;
      });
    };
  }

  return (
    <AppLayout>
      <div className="max-w-lg">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-foreground">Add transaction</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Log a new income or expense entry</p>
        </div>

        <form onSubmit={handleSubmit} className="glass-card rounded-xl p-6 space-y-5">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-foreground">Type</label>
            <div className="flex rounded-lg border border-border overflow-hidden">
              {(["income", "expense"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, type: t }))}
                  className={`flex-1 py-2.5 text-sm font-medium capitalize transition-colors ${
                    form.type === t
                      ? t === "income"
                        ? "bg-emerald-600 text-white"
                        : "bg-red-500 text-white"
                      : "bg-background text-muted-foreground hover:bg-accent"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium text-foreground" htmlFor="description">
              Description
            </label>
            <input
              id="description"
              type="text"
              placeholder="e.g. Client payment, Office supplies..."
              value={form.description}
              onChange={set("description")}
              className="w-full px-3 py-2.5 text-sm bg-input border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring transition-all"
            />
            {errors.description && <p className="text-xs text-destructive">{errors.description}</p>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-foreground" htmlFor="amount">
                Amount (USD)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">$</span>
                <input
                  id="amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder="0.00"
                  value={form.amount}
                  onChange={set("amount")}
                  className="w-full pl-7 pr-3 py-2.5 text-sm bg-input border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring transition-all"
                />
              </div>
              {errors.amount && <p className="text-xs text-destructive">{errors.amount}</p>}
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-foreground" htmlFor="date">
                Date
              </label>
              <input
                id="date"
                type="date"
                value={form.date}
                onChange={set("date")}
                className="w-full px-3 py-2.5 text-sm bg-input border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring transition-all"
              />
              {errors.date && <p className="text-xs text-destructive">{errors.date}</p>}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium text-foreground" htmlFor="category">
              Category
            </label>
            <select
              id="category"
              value={form.category}
              onChange={set("category")}
              className="w-full px-3 py-2.5 text-sm bg-input border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring transition-all"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              disabled={mutation.isPending}
              className="flex-1 py-2.5 bg-primary text-primary-foreground text-sm font-semibold rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {mutation.isPending ? "Saving..." : "Save transaction"}
            </button>
            <button
              type="button"
              onClick={() => navigate("/transactions")}
              className="px-6 py-2.5 bg-secondary text-secondary-foreground text-sm font-medium rounded-lg hover:bg-secondary/80 transition-colors border border-border"
            >
              Cancel
            </button>
          </div>

          {mutation.isError && (
            <p className="text-xs text-destructive text-center">Failed to save. Please try again.</p>
          )}
        </form>
      </div>
    </AppLayout>
  );
}
