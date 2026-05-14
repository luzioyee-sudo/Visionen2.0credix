import { Router, type IRouter, type Request, type Response } from "express";
import { db, transactionsTable } from "@workspace/db";
import { eq, and, desc, ilike, sql } from "drizzle-orm";
import {
  CreateTransactionBody,
  UpdateTransactionBody,
  UpdateTransactionParams,
  DeleteTransactionParams,
  ListTransactionsQueryParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

function requireAuth(req: Request, res: Response): string | null {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return null;
  }
  return req.user!.id;
}

router.get("/transactions", async (req: Request, res: Response) => {
  const userId = requireAuth(req, res);
  if (!userId) return;

  const params = ListTransactionsQueryParams.safeParse(req.query);
  const limit = params.success ? (params.data.limit ?? 50) : 50;
  const offset = params.success ? (params.data.offset ?? 0) : 0;
  const typeFilter = params.success ? params.data.type : undefined;
  const categoryFilter = params.success ? params.data.category : undefined;
  const searchFilter = params.success ? params.data.search : undefined;

  const conditions = [eq(transactionsTable.userId, userId)];
  if (typeFilter) conditions.push(eq(transactionsTable.type, typeFilter));
  if (categoryFilter) conditions.push(eq(transactionsTable.category, categoryFilter));
  if (searchFilter) conditions.push(ilike(transactionsTable.description, `%${searchFilter}%`));

  const rows = await db
    .select()
    .from(transactionsTable)
    .where(and(...conditions))
    .orderBy(desc(transactionsTable.date))
    .limit(limit)
    .offset(offset);

  const result = rows.map((r) => ({
    ...r,
    amount: Number(r.amount),
    date: r.date.toISOString(),
    createdAt: r.createdAt.toISOString(),
  }));

  res.json(result);
});

router.post("/transactions", async (req: Request, res: Response) => {
  const userId = requireAuth(req, res);
  if (!userId) return;

  const parsed = CreateTransactionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { description, amount, type, category, date } = parsed.data;

  const [row] = await db
    .insert(transactionsTable)
    .values({
      userId,
      description,
      amount: String(amount),
      type,
      category,
      date: new Date(date),
    })
    .returning();

  res.status(201).json({
    ...row,
    amount: Number(row.amount),
    date: row.date.toISOString(),
    createdAt: row.createdAt.toISOString(),
  });
});

router.get("/transactions/stats", async (req: Request, res: Response) => {
  const userId = requireAuth(req, res);
  if (!userId) return;

  const rows = await db
    .select()
    .from(transactionsTable)
    .where(eq(transactionsTable.userId, userId));

  let totalIncome = 0;
  let totalExpense = 0;
  for (const r of rows) {
    const amt = Number(r.amount);
    if (r.type === "income") totalIncome += amt;
    else totalExpense += amt;
  }

  res.json({
    totalIncome,
    totalExpense,
    netProfit: totalIncome - totalExpense,
    transactionCount: rows.length,
  });
});

router.get("/transactions/monthly", async (req: Request, res: Response) => {
  const userId = requireAuth(req, res);
  if (!userId) return;

  const rows = await db
    .select()
    .from(transactionsTable)
    .where(eq(transactionsTable.userId, userId))
    .orderBy(transactionsTable.date);

  const monthlyMap: Record<string, { month: string; year: number; income: number; expense: number }> = {};

  for (const r of rows) {
    const d = new Date(r.date);
    const month = d.toLocaleString("default", { month: "short" });
    const year = d.getFullYear();
    const key = `${year}-${month}`;
    if (!monthlyMap[key]) monthlyMap[key] = { month, year, income: 0, expense: 0 };
    const amt = Number(r.amount);
    if (r.type === "income") monthlyMap[key].income += amt;
    else monthlyMap[key].expense += amt;
  }

  res.json(Object.values(monthlyMap).slice(-12));
});

router.get("/transactions/by-category", async (req: Request, res: Response) => {
  const userId = requireAuth(req, res);
  if (!userId) return;

  const rows = await db
    .select({
      category: transactionsTable.category,
      type: transactionsTable.type,
      total: sql<number>`sum(${transactionsTable.amount})::numeric`,
      count: sql<number>`count(*)::int`,
    })
    .from(transactionsTable)
    .where(eq(transactionsTable.userId, userId))
    .groupBy(transactionsTable.category, transactionsTable.type);

  res.json(rows.map((r) => ({ ...r, total: Number(r.total) })));
});

router.put("/transactions/:id", async (req: Request, res: Response) => {
  const userId = requireAuth(req, res);
  if (!userId) return;

  const params = UpdateTransactionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  const parsed = UpdateTransactionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const updates: Record<string, unknown> = {};
  const { description, amount, type, category, date } = parsed.data;
  if (description !== undefined) updates.description = description;
  if (amount !== undefined) updates.amount = String(amount);
  if (type !== undefined) updates.type = type;
  if (category !== undefined) updates.category = category;
  if (date !== undefined) updates.date = new Date(date);

  const [row] = await db
    .update(transactionsTable)
    .set(updates)
    .where(
      and(
        eq(transactionsTable.id, params.data.id),
        eq(transactionsTable.userId, userId),
      ),
    )
    .returning();

  if (!row) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  res.json({
    ...row,
    amount: Number(row.amount),
    date: row.date.toISOString(),
    createdAt: row.createdAt.toISOString(),
  });
});

router.delete("/transactions/:id", async (req: Request, res: Response) => {
  const userId = requireAuth(req, res);
  if (!userId) return;

  const params = DeleteTransactionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  const [row] = await db
    .delete(transactionsTable)
    .where(
      and(
        eq(transactionsTable.id, params.data.id),
        eq(transactionsTable.userId, userId),
      ),
    )
    .returning();

  if (!row) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  res.json({ success: true });
});

export default router;
