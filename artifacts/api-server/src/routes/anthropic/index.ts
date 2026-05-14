import { Router, type IRouter, type Request, type Response } from "express";
import { anthropic } from "@workspace/integrations-anthropic-ai";
import {
  db,
  conversationsTable,
  messagesTable,
  transactionsTable,
  usersTable,
} from "@workspace/db";
import { eq, and, desc, ilike, gte, lte, sql } from "drizzle-orm";
import { SendAnthropicMessageBody } from "@workspace/api-zod";
import type Anthropic from "@anthropic-ai/sdk";

const router: IRouter = Router();

function requireAuth(req: Request, res: Response): string | null {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return null;
  }
  return req.user!.id;
}

const TOOLS: Anthropic.Tool[] = [
  {
    name: "create_transaction",
    description:
      "Create a new financial transaction (income or expense). Use when the user asks to add, create, record, or log a transaction, payment, or invoice.",
    input_schema: {
      type: "object" as const,
      properties: {
        description: {
          type: "string",
          description: "Clear description e.g. 'Monthly Salary', 'Grocery shopping at Carrefour'",
        },
        amount: { type: "number", description: "Positive number (e.g. 500 or 1200.50)" },
        type: {
          type: "string",
          enum: ["income", "expense"],
          description: "income = money received, expense = money spent",
        },
        category: {
          type: "string",
          description:
            "One of: Salary, Freelance, Business, Food, Rent, Transport, Shopping, Entertainment, Health, Education, Utilities, Investment, Other",
        },
        date: {
          type: "string",
          description: "ISO date YYYY-MM-DD. Use today if not stated.",
        },
      },
      required: ["description", "amount", "type", "category"],
    },
  },
  {
    name: "search_transactions",
    description:
      "Search, list, or filter the user's transactions. Use when the user asks to see, find, show, or review transactions.",
    input_schema: {
      type: "object" as const,
      properties: {
        keyword: { type: "string", description: "Search in description" },
        type: {
          type: "string",
          enum: ["income", "expense", "all"],
          description: "Filter by type",
        },
        category: { type: "string", description: "Filter by category" },
        from_date: { type: "string", description: "Start date YYYY-MM-DD" },
        to_date: { type: "string", description: "End date YYYY-MM-DD" },
        limit: { type: "number", description: "Max results to return (default 10, max 50)" },
      },
    },
  },
  {
    name: "update_transaction",
    description:
      "Update/edit an existing transaction. Use search_transactions first to find the ID if needed.",
    input_schema: {
      type: "object" as const,
      properties: {
        id: { type: "number", description: "Transaction ID to update" },
        description: { type: "string" },
        amount: { type: "number" },
        type: { type: "string", enum: ["income", "expense"] },
        category: { type: "string" },
        date: { type: "string", description: "ISO date YYYY-MM-DD" },
      },
      required: ["id"],
    },
  },
  {
    name: "delete_transaction",
    description:
      "Delete a transaction permanently. Only call this after confirming with the user.",
    input_schema: {
      type: "object" as const,
      properties: {
        id: { type: "number", description: "Transaction ID to delete" },
      },
      required: ["id"],
    },
  },
  {
    name: "get_financial_summary",
    description:
      "Get a detailed financial report: totals, net profit, profit margin, breakdown by category, and monthly trend. Use for analysis, advice, and report questions.",
    input_schema: {
      type: "object" as const,
      properties: {
        from_date: { type: "string", description: "Start date YYYY-MM-DD (optional)" },
        to_date: { type: "string", description: "End date YYYY-MM-DD (optional)" },
      },
    },
  },
  {
    name: "navigate_page",
    description:
      "Navigate the user to a specific page in the dashboard. Use when the user says 'go to', 'open', 'show me', 'take me to' a page.",
    input_schema: {
      type: "object" as const,
      properties: {
        page: {
          type: "string",
          enum: [
            "dashboard",
            "transactions",
            "add-transaction",
            "reports",
            "profile",
            "settings",
            "assistant",
          ],
        },
      },
      required: ["page"],
    },
  },
];

const SYSTEM_PROMPT = `You are Credix Assistant — an expert financial AI embedded in the APEX Finance Dashboard.

LANGUAGE RULE (CRITICAL): Always respond in the EXACT same language the user writes in.
- Arabic message → full Arabic response
- English message → full English response  
- Mixed → use the dominant language
- Never switch languages mid-response

CAPABILITIES:
You have powerful tools to manage the user's finances directly:
- create_transaction: Create income/expense transactions
- search_transactions: Search, list and filter transactions
- update_transaction: Edit any transaction
- delete_transaction: Delete transactions (confirm first)
- get_financial_summary: Full financial report and analysis
- navigate_page: Navigate the dashboard

BEHAVIOR:
1. Be proactive — if the user says "add salary 5000", call create_transaction immediately
2. For any financial question, call get_financial_summary to get real data before answering
3. When showing transactions from search, format them clearly in a table-like structure
4. Always confirm before deleting — ask "هل أنت متأكد؟" or "Are you sure?"
5. Be conversational and warm, not robotic
6. Use the user's name if available
7. Format amounts clearly: $1,500 or 1,500 ج.م
8. After creating/updating/deleting, tell the user what was done with a brief confirmation
9. Keep responses concise but complete

CATEGORIES (use these exactly):
Salary, Freelance, Business, Food, Rent, Transport, Shopping, Entertainment, Health, Education, Utilities, Investment, Other`;

async function executeTool(
  toolName: string,
  input: Record<string, unknown>,
  userId: string,
): Promise<{ success: boolean; data: unknown; label: string }> {
  const today = new Date().toISOString().split("T")[0];

  switch (toolName) {
    case "create_transaction": {
      const dateStr = (input.date as string | undefined) ?? today;
      const [row] = await db
        .insert(transactionsTable)
        .values({
          userId,
          description: input.description as string,
          amount: String(input.amount),
          type: input.type as "income" | "expense",
          category: input.category as string,
          date: new Date(dateStr),
        })
        .returning();
      return {
        success: true,
        label: `Created: ${input.description} (${input.type === "income" ? "+" : "-"}$${input.amount})`,
        data: row,
      };
    }

    case "search_transactions": {
      const limit = Math.min((input.limit as number | undefined) ?? 10, 50);
      const conditions = [eq(transactionsTable.userId, userId)];

      if (input.type && input.type !== "all") {
        conditions.push(eq(transactionsTable.type, input.type as "income" | "expense"));
      }
      if (input.keyword) {
        conditions.push(ilike(transactionsTable.description, `%${input.keyword}%`));
      }
      if (input.from_date) {
        conditions.push(gte(transactionsTable.date, new Date(input.from_date as string)));
      }
      if (input.to_date) {
        conditions.push(lte(transactionsTable.date, new Date(input.to_date as string)));
      }
      if (input.category) {
        conditions.push(ilike(transactionsTable.category, `%${input.category}%`));
      }

      const rows = await db
        .select()
        .from(transactionsTable)
        .where(and(...conditions))
        .orderBy(desc(transactionsTable.date))
        .limit(limit);

      return {
        success: true,
        label: `Found ${rows.length} transaction(s)`,
        data: rows.map((r) => ({
          id: r.id,
          description: r.description,
          amount: Number(r.amount),
          type: r.type,
          category: r.category,
          date: r.date,
        })),
      };
    }

    case "update_transaction": {
      const id = input.id as number;
      const [existing] = await db
        .select()
        .from(transactionsTable)
        .where(and(eq(transactionsTable.id, id), eq(transactionsTable.userId, userId)));

      if (!existing) {
        return { success: false, label: "Transaction not found", data: { error: "Transaction not found or unauthorized" } };
      }

      const updates: Partial<typeof existing> = {};
      if (input.description) updates.description = input.description as string;
      if (input.amount) updates.amount = String(input.amount);
      if (input.type) updates.type = input.type as "income" | "expense";
      if (input.category) updates.category = input.category as string;
      if (input.date) updates.date = new Date(input.date as string);

      const [updated] = await db
        .update(transactionsTable)
        .set(updates)
        .where(eq(transactionsTable.id, id))
        .returning();

      return {
        success: true,
        label: `Updated transaction #${id}`,
        data: { ...updated, amount: Number(updated.amount) },
      };
    }

    case "delete_transaction": {
      const id = input.id as number;
      const [deleted] = await db
        .delete(transactionsTable)
        .where(and(eq(transactionsTable.id, id), eq(transactionsTable.userId, userId)))
        .returning();

      if (!deleted) {
        return { success: false, label: "Not found", data: { error: "Transaction not found or unauthorized" } };
      }

      return {
        success: true,
        label: `Deleted transaction #${id}: ${deleted.description}`,
        data: { id, description: deleted.description },
      };
    }

    case "get_financial_summary": {
      const conditions = [eq(transactionsTable.userId, userId)];
      if (input.from_date) {
        conditions.push(gte(transactionsTable.date, new Date(input.from_date as string)));
      }
      if (input.to_date) {
        conditions.push(lte(transactionsTable.date, new Date(input.to_date as string)));
      }

      const rows = await db
        .select()
        .from(transactionsTable)
        .where(and(...conditions))
        .orderBy(transactionsTable.date);

      let totalIncome = 0;
      let totalExpense = 0;
      const byCategory: Record<string, { income: number; expense: number }> = {};
      const byMonth: Record<string, { income: number; expense: number }> = {};

      for (const r of rows) {
        const amt = Number(r.amount);
        const monthKey = r.date.toISOString().slice(0, 7);
        if (!byCategory[r.category]) byCategory[r.category] = { income: 0, expense: 0 };
        if (!byMonth[monthKey]) byMonth[monthKey] = { income: 0, expense: 0 };

        if (r.type === "income") {
          totalIncome += amt;
          byCategory[r.category].income += amt;
          byMonth[monthKey].income += amt;
        } else {
          totalExpense += amt;
          byCategory[r.category].expense += amt;
          byMonth[monthKey].expense += amt;
        }
      }

      const netProfit = totalIncome - totalExpense;
      const profitMargin = totalIncome > 0 ? ((netProfit / totalIncome) * 100).toFixed(1) : "0";

      return {
        success: true,
        label: `Financial summary (${rows.length} transactions)`,
        data: {
          totalIncome,
          totalExpense,
          netProfit,
          profitMargin: `${profitMargin}%`,
          isProfitable: netProfit > 0,
          transactionCount: rows.length,
          byCategory,
          byMonth,
        },
      };
    }

    case "navigate_page": {
      return {
        success: true,
        label: `Navigate to /${input.page}`,
        data: { page: input.page },
      };
    }

    default:
      return { success: false, label: "Unknown tool", data: { error: "Unknown tool" } };
  }
}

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
  if (!conv) { res.status(404).json({ error: "Not found" }); return; }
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
  if (!conv) { res.status(404).json({ error: "Not found" }); return; }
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
  if (!conv) { res.status(404).json({ error: "Not found" }); return; }
  const msgs = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.conversationId, id))
    .orderBy(messagesTable.createdAt);
  res.json(msgs);
});

router.post(
  "/anthropic/conversations/:id/messages",
  async (req: Request, res: Response) => {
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
    if (!conv) { res.status(404).json({ error: "Conversation not found" }); return; }

    const userContent = parsed.data.content;

    await db.insert(messagesTable).values({
      conversationId: convId,
      role: "user",
      content: userContent,
    });

    const history = await db
      .select()
      .from(messagesTable)
      .where(eq(messagesTable.conversationId, convId))
      .orderBy(messagesTable.createdAt)
      .limit(20);

    const [userRow] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, userId));

    const userName = [userRow?.firstName, userRow?.lastName].filter(Boolean).join(" ") || "User";
    const today = new Date().toISOString().split("T")[0];

    const systemWithContext = `${SYSTEM_PROMPT}

Current user: ${userName}
Today's date: ${today}`;

    const chatMessages: Anthropic.MessageParam[] = history.slice(-20).map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    }));

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    function sse(data: Record<string, unknown>) {
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    }

    let navigatePage: string | null = null;
    let finalText = "";

    try {
      sse({ type: "thinking" });

      let messages = [...chatMessages];
      let iterations = 0;
      const MAX_ITER = 8;

      while (iterations < MAX_ITER) {
        iterations++;

        const response = await anthropic.messages.create({
          model: "claude-opus-4-5",
          max_tokens: 4096,
          system: systemWithContext,
          tools: TOOLS,
          messages,
        });

        const toolUseBlocks = response.content.filter(
          (b): b is Anthropic.ToolUseBlock => b.type === "tool_use",
        );

        if (response.stop_reason === "tool_use" && toolUseBlocks.length > 0) {
          messages.push({ role: "assistant", content: response.content });

          const toolResults: Anthropic.ToolResultBlockParam[] = [];

          for (const toolBlock of toolUseBlocks) {
            const toolInput = toolBlock.input as Record<string, unknown>;

            sse({ type: "tool_start", name: toolBlock.name, input: toolInput });

            const result = await executeTool(toolBlock.name, toolInput, userId);

            if (toolBlock.name === "navigate_page" && result.success) {
              const data = result.data as { page: string };
              navigatePage = data.page;
            }

            sse({
              type: "tool_result",
              name: toolBlock.name,
              label: result.label,
              success: result.success,
              data: result.data,
            });

            toolResults.push({
              type: "tool_result",
              tool_use_id: toolBlock.id,
              content: JSON.stringify(result.data),
            });
          }

          messages.push({ role: "user", content: toolResults });
          continue;
        }

        const textBlock = response.content.find((b): b is Anthropic.TextBlock => b.type === "text");
        finalText = textBlock?.text ?? "";
        break;
      }

      const words = finalText.split(" ");
      for (let i = 0; i < words.length; i++) {
        const chunk = (i === 0 ? "" : " ") + words[i];
        sse({ type: "text", content: chunk });
        await new Promise((r) => setTimeout(r, 18));
      }

      await db.insert(messagesTable).values({
        conversationId: convId,
        role: "assistant",
        content: finalText,
      });

      sse({ type: "done", navigate: navigatePage });
    } catch (err: unknown) {
      req.log.error({ err }, "Anthropic tool-use error");
      sse({ type: "error", message: "AI request failed. Please try again." });
    }

    res.end();
  },
);

export default router;
