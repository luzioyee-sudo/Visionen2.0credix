import { Router, type IRouter, type Request, type Response } from "express";
import { anthropic } from "@workspace/integrations-anthropic-ai";
import { db, conversationsTable, messagesTable, transactionsTable, usersTable } from "@workspace/db";
import { eq, and, desc, sql } from "drizzle-orm";
import { SendAnthropicMessageBody } from "@workspace/api-zod";

const router: IRouter = Router();

function requireAuth(req: Request, res: Response): string | null {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return null;
  }
  return req.user!.id;
}

const SYSTEM_PROMPT = `You are Credix Assistant — a smart financial AI embedded in the APEX Finance Dashboard.
Your job is to help users understand their financial data, add transactions, and navigate the dashboard.

You MUST respond in whatever language the user writes in.
If user writes in Arabic → respond in Arabic.
If user writes in English → respond in English.
Always match the user's language perfectly.

You have TWO types of capabilities:

## 1. NAVIGATION ACTIONS
Use these to navigate the dashboard:
- navigate("dashboard") → go to the main dashboard
- navigate("transactions") → go to the transactions page
- navigate("add-transaction") → open the add transaction form
- navigate("reports") → go to reports
- navigate("profile") → go to profile

## 2. KNOWLEDGE & ANALYSIS
You receive the user's latest financial context in every message. Use it to:
- Answer questions about income, expenses, and net profit
- Identify trends and patterns
- Give actionable financial advice
- Help interpret the data

## RESPONSE FORMAT
Always respond with VALID JSON only. No text outside the JSON.

{
  "message": "Your conversational response to the user (in their language). Be warm, insightful, and financially savvy.",
  "action": "navigate" | null,
  "params": { "page": "dashboard" | "transactions" | "add-transaction" | "reports" | "profile" } | null,
  "insight": "optional one-liner financial insight or tip" | null
}

## RULES
1. Always respond in the user's language
2. Be concise but insightful — no fluff
3. When asked about finances, use the context data provided
4. Never make up data — only reference what's in the context
5. Format currency nicely: $5,000 or ج.م 5,000
6. If asked to navigate, set action to "navigate" with the right page param
7. Give a verdict on profitability when asked: use the netProfit value
8. Keep responses under 150 words for chat readability`;

router.get("/anthropic/conversations", async (req: Request, res: Response) => {
  const userId = requireAuth(req, res);
  if (!userId) return;

  const rows = await db
    .select()
    .from(conversationsTable)
    .where(eq(conversationsTable.userId, userId))
    .orderBy(desc(conversationsTable.createdAt));

  res.json(rows);
});

router.post("/anthropic/conversations", async (req: Request, res: Response) => {
  const userId = requireAuth(req, res);
  if (!userId) return;

  const title = (req.body?.title as string) || "New conversation";

  const [row] = await db
    .insert(conversationsTable)
    .values({ userId, title })
    .returning();

  res.status(201).json(row);
});

router.get("/anthropic/conversations/:id", async (req: Request, res: Response) => {
  const userId = requireAuth(req, res);
  if (!userId) return;

  const id = parseInt(req.params.id);
  const [conv] = await db
    .select()
    .from(conversationsTable)
    .where(and(eq(conversationsTable.id, id), eq(conversationsTable.userId, userId)));

  if (!conv) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  const msgs = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.conversationId, id))
    .orderBy(messagesTable.createdAt);

  res.json({ ...conv, messages: msgs });
});

router.delete("/anthropic/conversations/:id", async (req: Request, res: Response) => {
  const userId = requireAuth(req, res);
  if (!userId) return;

  const id = parseInt(req.params.id);
  const [conv] = await db
    .delete(conversationsTable)
    .where(and(eq(conversationsTable.id, id), eq(conversationsTable.userId, userId)))
    .returning();

  if (!conv) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  res.status(204).end();
});

router.get("/anthropic/conversations/:id/messages", async (req: Request, res: Response) => {
  const userId = requireAuth(req, res);
  if (!userId) return;

  const id = parseInt(req.params.id);
  const [conv] = await db
    .select()
    .from(conversationsTable)
    .where(and(eq(conversationsTable.id, id), eq(conversationsTable.userId, userId)));

  if (!conv) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  const msgs = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.conversationId, id))
    .orderBy(messagesTable.createdAt);

  res.json(msgs);
});

router.post("/anthropic/conversations/:id/messages", async (req: Request, res: Response) => {
  const userId = requireAuth(req, res);
  if (!userId) return;

  const convId = parseInt(req.params.id);
  const parsed = SendAnthropicMessageBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "content is required" });
    return;
  }

  const [conv] = await db
    .select()
    .from(conversationsTable)
    .where(and(eq(conversationsTable.id, convId), eq(conversationsTable.userId, userId)));

  if (!conv) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  const userContent = parsed.data.content;

  const txRows = await db
    .select()
    .from(transactionsTable)
    .where(eq(transactionsTable.userId, userId))
    .orderBy(desc(transactionsTable.date))
    .limit(20);

  let totalIncome = 0;
  let totalExpense = 0;
  for (const r of txRows) {
    const amt = Number(r.amount);
    if (r.type === "income") totalIncome += amt;
    else totalExpense += amt;
  }

  const [userRow] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, userId));

  const financialContext = {
    user: {
      name: [userRow?.firstName, userRow?.lastName].filter(Boolean).join(" ") || "User",
      email: userRow?.email,
    },
    analytics: {
      totalIncome,
      totalExpenses: totalExpense,
      netProfit: totalIncome - totalExpense,
      isProfitable: totalIncome - totalExpense > 0,
      profitMargin: totalIncome > 0
        ? ((totalIncome - totalExpense) / totalIncome * 100).toFixed(1) + "%"
        : "0%",
      transactionCount: txRows.length,
    },
    recentTransactions: txRows.slice(0, 10).map((r) => ({
      description: r.description,
      amount: Number(r.amount),
      type: r.type,
      category: r.category,
      date: r.date,
    })),
  };

  await db.insert(messagesTable).values({
    conversationId: convId,
    role: "user",
    content: userContent,
  });

  const history = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.conversationId, convId))
    .orderBy(messagesTable.createdAt);

  const chatMessages = history.slice(-10).map((m) => ({
    role: m.role as "user" | "assistant",
    content: m.content,
  }));

  chatMessages[chatMessages.length - 1].content =
    userContent + `\n\n[Financial Context: ${JSON.stringify(financialContext)}]`;

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("Access-Control-Allow-Origin", "*");

  let fullResponse = "";

  try {
    const stream = anthropic.messages.stream({
      model: "claude-sonnet-4-6",
      max_tokens: 8192,
      system: SYSTEM_PROMPT,
      messages: chatMessages,
    });

    for await (const event of stream) {
      if (
        event.type === "content_block_delta" &&
        event.delta.type === "text_delta"
      ) {
        fullResponse += event.delta.text;
        res.write(`data: ${JSON.stringify({ content: event.delta.text })}\n\n`);
      }
    }

    await db.insert(messagesTable).values({
      conversationId: convId,
      role: "assistant",
      content: fullResponse,
    });

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
  } catch (err) {
    req.log.error({ err }, "Anthropic stream error");
    res.write(`data: ${JSON.stringify({ error: "AI request failed" })}\n\n`);
  }

  res.end();
});

export default router;
