import { Router, type IRouter, type Request, type Response } from "express";
import { db, transactionsTable } from "@workspace/db";
import { eq, and, gte, lte } from "drizzle-orm";

const router: IRouter = Router();

router.get("/reports", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const userId = req.user!.id;

  const now = new Date();
  const startDate = req.query.startDate
    ? new Date(req.query.startDate as string)
    : new Date(now.getFullYear(), now.getMonth(), 1);
  const endDate = req.query.endDate
    ? new Date(req.query.endDate as string)
    : now;

  const rows = await db
    .select()
    .from(transactionsTable)
    .where(
      and(
        eq(transactionsTable.userId, userId),
        gte(transactionsTable.date, startDate),
        lte(transactionsTable.date, endDate),
      ),
    );

  let revenues = 0;
  let expenses = 0;
  const categoryMap: Record<string, { income: number; expense: number; incomeCount: number; expenseCount: number }> = {};
  const monthlyMap: Record<string, { month: string; year: number; income: number; expense: number }> = {};

  for (const r of rows) {
    const amt = Number(r.amount);
    const cat = r.category;

    if (!categoryMap[cat]) categoryMap[cat] = { income: 0, expense: 0, incomeCount: 0, expenseCount: 0 };

    if (r.type === "income") {
      revenues += amt;
      categoryMap[cat].income += amt;
      categoryMap[cat].incomeCount += 1;
    } else {
      expenses += amt;
      categoryMap[cat].expense += amt;
      categoryMap[cat].expenseCount += 1;
    }

    const d = new Date(r.date);
    const month = d.toLocaleString("default", { month: "short" });
    const year = d.getFullYear();
    const key = `${year}-${month}`;
    if (!monthlyMap[key]) monthlyMap[key] = { month, year, income: 0, expense: 0 };
    if (r.type === "income") monthlyMap[key].income += amt;
    else monthlyMap[key].expense += amt;
  }

  const topIncomeCategories = Object.entries(categoryMap)
    .filter(([, v]) => v.income > 0)
    .map(([category, v]) => ({ category, type: "income" as const, total: v.income, count: v.incomeCount }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);

  const topExpenseCategories = Object.entries(categoryMap)
    .filter(([, v]) => v.expense > 0)
    .map(([category, v]) => ({ category, type: "expense" as const, total: v.expense, count: v.expenseCount }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);

  res.json({
    periodStart: startDate.toISOString().split("T")[0],
    periodEnd: endDate.toISOString().split("T")[0],
    incomeStatement: {
      revenues,
      expenses,
      netIncome: revenues - expenses,
    },
    topIncomeCategories,
    topExpenseCategories,
    monthlyTrend: Object.values(monthlyMap).slice(-12),
  });
});

export default router;
