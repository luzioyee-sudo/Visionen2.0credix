# Prompt: AI-Powered Financial Control Assistant

---

## 🎯 Project Overview

Build a **single-file HTML application** that is a smart AI financial assistant embedded in a website. The assistant can control the site (navigate pages, open/close modals, fill forms) **AND** has a full financial management system: logging transactions, reviewing past transactions, managing clients, and providing profit/loss analysis.

---

## 🎨 Brand & Design Requirements

### Color Palette
Use this exact brand color scheme:
```css
:root {
  --bg: #0a0a0f;
  --surface: #111118;
  --surface2: #1a1a24;
  --border: #2a2a3a;
  --accent: #6c63ff;       /* Primary purple */
  --accent2: #00d4aa;      /* Teal/green for positive */
  --accent3: #ff6b6b;      /* Red for negative/danger */
  --text: #e8e8f0;
  --text-muted: #6b6b8a;
  --text-dim: #3a3a5a;
  --mono: 'IBM Plex Mono', monospace;
  --sans: 'Tajawal', sans-serif;   /* supports Arabic */
}
```

### Fonts
- Import from Google Fonts: `IBM Plex Mono` + `Tajawal`
- Tajawal for UI text (supports Arabic/English)
- IBM Plex Mono for numbers, codes, amounts

### Visual Style
- Dark theme, no exceptions
- Glassmorphism cards with subtle borders
- Smooth animations (200–350ms ease)
- Highlight animation on form fields when AI fills them (glow effect using `--accent`)
- Action toast notifications that slide in from the top

---

## 🏗️ Layout Structure

### Left Panel — Demo Site (flex: 1)
A simulated business website with:

**Top Navigation Bar:**
- Logo: `⬡ SiteOS` (mono font, accent color)
- Nav buttons: Dashboard | Transactions | Clients | Settings
- Active state: filled with `--accent` background

**Pages (show/hide on navigate):**

1. **Dashboard Page** — Overview stats + quick add transaction form
   - Stat cards: Total Revenue, Total Expenses, Net Profit, Active Clients
   - Values update dynamically based on logged transactions
   - Quick transaction form (see Forms section below)

2. **Transactions Page** — Full transactions table
   - Columns: Date | Description | Client | Type | Amount | Balance
   - Color-coded rows: green tint for income, red tint for expense
   - Filter bar: All / Income / Expense + search by description
   - Summary footer: Total In | Total Out | Net

3. **Clients Page** — Client cards/list
   - Each client card shows: Name, Email, Type (VIP/Regular/New), Total paid, Last transaction date
   - Search/filter clients
   - Add new client button (opens modal)

4. **Settings Page** — Company info form
   - Fields: Company name, Plan (Starter/Pro/Enterprise), Currency preference

**Modal Overlay** (absolute positioned over the site panel):
- Blur backdrop
- Animated slide-in
- Dynamic title + body content
- Confirm / Cancel buttons

**Action Toast** (fixed, slides from top):
- Shows icon + action name whenever AI executes a command
- Auto-dismisses after 2.5s

### Right Panel — AI Chat Sidebar (width: 360px)
Position the chat sidebar on the **RIGHT side** of the layout.

**Sidebar Header:**
- Professional icon: use an SVG brain/sparkle icon (NOT emoji) — draw it inline
- Title: "Financial Assistant"
- Status: green dot + "Online" text
- A small tab/pill at the very TOP of the sidebar (above the header) labeled "AI Assistant" with a chart/analytics SVG icon — this acts as a toggle tab

**Chat Messages Area** (scrollable):
- Bot messages: dark bubble, left-aligned, avatar = SVG robot icon
- User messages: accent-colored bubble, right-aligned, avatar = person icon
- After AI executes an action, show an action tag below the message:  
  `⚡ navigate("transactions")`
- Typing indicator: three animated dots

**Suggested Prompts** (between messages and input):
```
Show transactions | Add income | Find client | P&L report | Go to clients
```

**Input Area:**
- Textarea (resizes, Enter to send, Shift+Enter for newline)
- Send button (SVG arrow icon, accent background)

---

## 💰 Financial Data System

### Data Storage (in-memory JavaScript, no localStorage)
```javascript
const DB = {
  transactions: [],  // array of transaction objects
  clients: []        // array of client objects
};
```

### Transaction Object Schema
```javascript
{
  id: "txn_" + Date.now(),
  date: "2024-01-15",           // ISO date string
  description: "Website design project",
  clientId: "client_123",       // or null
  clientName: "Ahmed Hassan",   // or "—"
  type: "income" | "expense",
  amount: 5000,                 // always positive number
  currency: "USD",
  category: "services" | "salary" | "rent" | "marketing" | "other",
  notes: ""
}
```

### Client Object Schema
```javascript
{
  id: "client_" + Date.now(),
  name: "Ahmed Hassan",
  email: "ahmed@example.com",
  phone: "+20 100 000 0000",
  type: "vip" | "regular" | "new",
  company: "Tech Corp",
  totalPaid: 0,           // auto-calculated
  lastTransactionDate: null,
  createdAt: "2024-01-01"
}
```

### Computed Analytics (recalculate on every change)
```javascript
function getAnalytics() {
  return {
    totalIncome: sum of all income transactions,
    totalExpenses: sum of all expense transactions,
    netProfit: totalIncome - totalExpenses,
    isProfitable: netProfit > 0,
    profitMargin: (netProfit / totalIncome * 100).toFixed(1) + "%",
    transactionCount: DB.transactions.length,
    clientCount: DB.clients.length,
    topClient: client with highest totalPaid,
    recentTransactions: last 5 transactions
  }
}
```

---

## 🤖 AI System Prompt

Use this exact system prompt for the Anthropic API call:

```
You are a Financial Assistant AI embedded in a business management website. 
Your UI language is English, but you MUST respond in whatever language the user writes in.
If user writes in Arabic → respond in Arabic.
If user writes in French → respond in French.
Always match the user's language perfectly.

You have TWO types of capabilities:

## 1. SITE CONTROL ACTIONS
Use these to navigate and interact with the website UI:

- navigate(page) → pages: "dashboard" | "transactions" | "clients" | "settings"
- openModal(title, body) → open a dialog with custom title and body text
- closeModal() → close the currently open dialog
- fillForm(fields) → fill form fields. Available fields:
    For transaction form: { description, amount, type, clientName, category, date, notes }
    For client form: { name, email, phone, type, company }
    For settings form: { company, plan }
- clearForm() → clear all visible form fields

## 2. FINANCIAL DATA ACTIONS
Use these to manage financial data:

- addTransaction({ description, amount, type, clientName, category, date, notes })
    type must be "income" or "expense"
    amount must be a positive number
    category: "services" | "salary" | "rent" | "marketing" | "other"

- addClient({ name, email, phone, type, company })
    type: "vip" | "regular" | "new"

- getTransactions(filter?) → filter: "all" | "income" | "expense" | last N days integer
- getClients(query?) → search clients by name
- getAnalytics() → returns profit/loss summary
- deleteTransaction(id) → remove a transaction
- updateTransaction(id, fields) → update transaction fields

## RESPONSE FORMAT
Always respond with VALID JSON only. No text outside the JSON.

{
  "message": "Your response to the user (in their language)",
  "action": "actionName" | null,
  "params": { ...action parameters },
  "data_request": "getAnalytics" | "getTransactions" | "getClients" | null
}

## RULES
1. Always be helpful and financially savvy
2. When asked about profit/loss, request analytics first using data_request
3. When adding transactions, extract all details from the user message
4. Confirm financial actions before executing (ask for confirmation on delete)
5. Format currency amounts nicely: $5,000 or ج.م 5,000
6. If user asks "are we profitable?", analyze the data and give a clear verdict
7. Never make up financial data — only report what's in the database
8. For ambiguous amounts, ask for clarification
```

---

## ⚙️ Core JavaScript Architecture

### API Call Function
```javascript
async function callAI(userMessage, dbContext) {
  const contextMessage = `
Current financial data context:
- Transactions: ${JSON.stringify(DB.transactions.slice(-10))}
- Clients: ${JSON.stringify(DB.clients)}
- Analytics: ${JSON.stringify(getAnalytics())}
  `;

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1000,
      system: SYSTEM_PROMPT,
      messages: [
        ...conversationHistory,
        { role: "user", content: userMessage + "\n\n[Context: " + contextMessage + "]" }
      ]
    })
  });

  const data = await response.json();
  return data.content?.[0]?.text;
}
```

### Action Dispatcher
```javascript
async function executeAction(parsed) {
  const { action, params } = parsed;
  switch(action) {
    case 'navigate':       return SiteController.navigate(params.page);
    case 'openModal':      return SiteController.openModal(params.title, params.body);
    case 'closeModal':     return SiteController.closeModal();
    case 'fillForm':       return SiteController.fillForm(params.fields);
    case 'clearForm':      return SiteController.clearForm();
    case 'addTransaction': return DataController.addTransaction(params);
    case 'addClient':      return DataController.addClient(params);
    case 'getTransactions':return DataController.getTransactions(params.filter);
    case 'getClients':     return DataController.getClients(params.query);
    case 'getAnalytics':   return DataController.getAnalytics();
    case 'deleteTransaction': return DataController.deleteTransaction(params.id);
    case 'updateTransaction': return DataController.updateTransaction(params.id, params.fields);
  }
}
```

### UI Refresh
After every data action, call `refreshUI()` which:
1. Recalculates all analytics
2. Updates stat cards on dashboard
3. Re-renders transactions table
4. Re-renders clients list

---

## 📋 Seed Data (Preload for Demo)

Preload this data so the app isn't empty on load:

**Clients:**
- Ahmed Hassan | ahmed@example.com | VIP | Tech Corp
- Sara Mohamed | sara@design.com | Regular | Creative Studio
- Karim Nasser | karim@startup.io | New | StartupXYZ

**Transactions:**
- Income | $8,000 | "Website Redesign Project" | Ahmed Hassan | services | 30 days ago
- Income | $3,500 | "Logo & Branding" | Sara Mohamed | services | 25 days ago
- Expense | $1,200 | "Office Rent" | — | rent | 20 days ago
- Income | $5,000 | "Mobile App MVP" | Karim Nasser | services | 15 days ago
- Expense | $800 | "Marketing Campaign" | — | marketing | 10 days ago
- Expense | $2,500 | "Team Salaries" | — | salary | 5 days ago
- Income | $1,500 | "Maintenance Contract" | Ahmed Hassan | services | 2 days ago

---

## 🔍 Key Behaviors to Implement

1. **Language Detection**: AI auto-detects user language and responds accordingly
2. **Live Dashboard**: Stats update instantly when AI adds a transaction
3. **Smart Context**: Every AI call includes current DB state as context
4. **Highlight Animation**: When AI fills a form field, that field glows with accent color
5. **Profit/Loss Verdict**: Green banner if profitable, red banner if not — shown in analytics
6. **Conversation Memory**: Keep last 10 messages in history for context
7. **Loading States**: Show typing indicator while waiting for AI response
8. **Error Handling**: Graceful fallback messages if API fails

---

## 📁 Deliverable

A **single HTML file** (`financial-ai-assistant.html`) containing:
- All CSS in `<style>` tags
- All JavaScript in `<script>` tags
- No external dependencies except Google Fonts CDN
- Anthropic API called directly from frontend (no backend needed)
- Fully functional with the seed data preloaded
- Production-ready code quality

---

## ✅ Acceptance Criteria

- [ ] AI can navigate between all 4 pages via chat
- [ ] AI can add income/expense transactions
- [ ] AI can add new clients
- [ ] AI can report profit/loss status accurately
- [ ] AI can list recent transactions on request
- [ ] AI can find and display client information
- [ ] UI responds in the same language the user writes in
- [ ] All brand colors match the specified palette
- [ ] Professional SVG icon in sidebar tab (not emoji)
- [ ] Sidebar tab visible at top of right panel
- [ ] Dashboard stats update in real-time after each transaction
- [ ] Seed data preloaded and visible on first load
