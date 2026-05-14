import { useState, useRef, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import AppLayout from "@/components/layout/AppLayout";
import { useAuth } from "@workspace/replit-auth-web";
import {
  useListAnthropicConversations,
  useCreateAnthropicConversation,
  useDeleteAnthropicConversation,
  getListAnthropicConversationsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Trash2, Plus, Send, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  action?: { type: string; params: Record<string, string> } | null;
  insight?: string | null;
}

interface ParsedResponse {
  message: string;
  action?: { type: string; params?: { page?: string } } | null;
  params?: { page?: string } | null;
  insight?: string | null;
}

const SUGGESTED_PROMPTS = [
  "ما هو وضعنا المالي الآن؟",
  "Show me recent expenses",
  "Am I profitable this month?",
  "روح لصفحة التقارير",
  "What are my top income categories?",
];

function TypingDots() {
  return (
    <div className="flex items-center gap-1 py-1">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="w-1.5 h-1.5 rounded-full bg-[#6c63ff] animate-bounce"
          style={{ animationDelay: `${i * 0.15}s`, animationDuration: "0.8s" }}
        />
      ))}
    </div>
  );
}

function AssistantAvatar() {
  return (
    <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 bg-[#6c63ff]/20 border border-[#6c63ff]/40">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
        <path
          d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14H9V8h2v8zm4 0h-2V8h2v8z"
          fill="#6c63ff"
        />
        <circle cx="8.5" cy="6" r="1.5" fill="#00d4aa" />
        <circle cx="15.5" cy="6" r="1.5" fill="#00d4aa" />
      </svg>
    </div>
  );
}

function UserAvatar({ initial }: { initial: string }) {
  return (
    <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 bg-[#6c63ff] text-white text-[11px] font-bold">
      {initial}
    </div>
  );
}

export default function Assistant() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const qc = useQueryClient();

  const [activeConvId, setActiveConvId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const { data: conversations, isLoading: convsLoading } = useListAnthropicConversations({
    query: { queryKey: getListAnthropicConversationsQueryKey(), enabled: !!user },
  });

  const createConv = useCreateAnthropicConversation({
    mutation: {
      onSuccess: (conv) => {
        qc.invalidateQueries({ queryKey: getListAnthropicConversationsQueryKey() });
        setActiveConvId(conv.id);
        setMessages([]);
      },
    },
  });

  const deleteConv = useDeleteAnthropicConversation({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListAnthropicConversationsQueryKey() });
        if (activeConvId) setActiveConvId(null);
        setMessages([]);
      },
    },
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamingContent]);

  const handleNewConversation = () => {
    createConv.mutate({ data: { title: "Financial chat" } });
  };

  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim() || isStreaming) return;

      let convId = activeConvId;
      if (!convId) {
        const created = await new Promise<number>((resolve) => {
          createConv.mutate(
            { data: { title: text.slice(0, 40) } },
            {
              onSuccess: (c) => {
                resolve(c.id);
              },
            },
          );
        });
        convId = created;
        setActiveConvId(created);
      }

      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: "user",
        content: text,
      };
      setMessages((prev) => [...prev, userMsg]);
      setInput("");
      setIsStreaming(true);
      setStreamingContent("");

      const abort = new AbortController();
      abortRef.current = abort;

      try {
        const res = await fetch(`/api/anthropic/conversations/${convId}/messages`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          signal: abort.signal,
          body: JSON.stringify({ content: text }),
        });

        if (!res.ok || !res.body) {
          throw new Error(`HTTP ${res.status}`);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let accumulated = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const data = JSON.parse(line.slice(6));
            if (data.content) {
              accumulated += data.content;
              setStreamingContent(accumulated);
            } else if (data.done) {
              let parsed: ParsedResponse = { message: accumulated };
              try {
                const cleaned = accumulated.trim();
                const jsonStr = cleaned.startsWith("{") ? cleaned : cleaned.slice(cleaned.indexOf("{"));
                parsed = JSON.parse(jsonStr);
              } catch {
                parsed = { message: accumulated };
              }

              const assistantMsg: ChatMessage = {
                id: `a-${Date.now()}`,
                role: "assistant",
                content: parsed.message || accumulated,
                action: parsed.action
                  ? { type: parsed.action.type ?? "navigate", params: parsed.params ?? {} }
                  : parsed.params
                    ? { type: "navigate", params: parsed.params }
                    : null,
                insight: parsed.insight,
              };

              setMessages((prev) => [...prev, assistantMsg]);
              setStreamingContent("");

              if (parsed.action === "navigate" && parsed.params?.page) {
                setTimeout(() => navigate(`/${parsed.params!.page}`), 600);
              }
            } else if (data.error) {
              throw new Error(data.error);
            }
          }
        }
      } catch (err: unknown) {
        if ((err as Error)?.name !== "AbortError") {
          setMessages((prev) => [
            ...prev,
            {
              id: `err-${Date.now()}`,
              role: "assistant",
              content:
                "Sorry, something went wrong. Please try again.",
            },
          ]);
        }
        setStreamingContent("");
      } finally {
        setIsStreaming(false);
        abortRef.current = null;
      }
    },
    [activeConvId, isStreaming, createConv, navigate],
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const userInitial = (user?.firstName?.[0] ?? user?.email?.[0] ?? "U").toUpperCase();

  return (
    <AppLayout>
      <div className="flex gap-4 h-[calc(100vh-96px)]">
        <aside className="w-56 shrink-0 flex flex-col gap-2">
          <button
            onClick={handleNewConversation}
            disabled={createConv.isPending}
            className="flex items-center gap-2 w-full px-3 py-2.5 rounded-lg bg-[#6c63ff] text-white text-sm font-semibold hover:bg-[#5a52e0] transition-colors"
          >
            <Plus size={15} />
            New conversation
          </button>

          <div className="flex-1 overflow-y-auto space-y-1 mt-1">
            {convsLoading ? (
              <div className="space-y-2 px-1">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="h-9 rounded-lg bg-[#1a1a24] animate-pulse" />
                ))}
              </div>
            ) : !conversations?.length ? (
              <p className="text-xs text-[#6b6b8a] text-center mt-4 px-2">
                No conversations yet
              </p>
            ) : (
              conversations.map((conv) => (
                <div
                  key={conv.id}
                  onClick={() => {
                    setActiveConvId(conv.id);
                    setMessages([]);
                  }}
                  className={cn(
                    "group flex items-center justify-between px-3 py-2 rounded-lg text-xs cursor-pointer transition-colors",
                    activeConvId === conv.id
                      ? "bg-[#6c63ff]/20 text-[#6c63ff] border border-[#6c63ff]/30"
                      : "text-[#6b6b8a] hover:bg-[#1a1a24] hover:text-[#e8e8f0]",
                  )}
                >
                  <span className="truncate flex-1">{conv.title}</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteConv.mutate({ id: conv.id });
                    }}
                    className="opacity-0 group-hover:opacity-100 transition-opacity ml-1 text-[#6b6b8a] hover:text-[#ff6b6b]"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))
            )}
          </div>
        </aside>

        <div className="flex-1 flex flex-col min-w-0 rounded-2xl overflow-hidden border border-[#2a2a3a] bg-[#0a0a0f]">
          <div className="flex items-center gap-3 px-5 py-4 border-b border-[#2a2a3a] bg-[#111118]">
            <div className="relative">
              <div className="w-9 h-9 rounded-xl bg-[#6c63ff]/20 border border-[#6c63ff]/40 flex items-center justify-center">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <path d="M12 3C7 3 3 7 3 12s4 9 9 9 9-4 9-9-4-9-9-9z" stroke="#6c63ff" strokeWidth="1.5" fill="none"/>
                  <circle cx="9" cy="10" r="1.5" fill="#6c63ff"/>
                  <circle cx="15" cy="10" r="1.5" fill="#6c63ff"/>
                  <path d="M9 15s1 1.5 3 1.5 3-1.5 3-1.5" stroke="#00d4aa" strokeWidth="1.5" strokeLinecap="round"/>
                  <path d="M12 3V1M12 23v-2M21 12h2M1 12H3" stroke="#6c63ff" strokeWidth="1" strokeLinecap="round" opacity="0.4"/>
                </svg>
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#00d4aa] border-2 border-[#111118]" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#e8e8f0]">Credix Assistant</p>
              <p className="text-[11px] text-[#00d4aa]">Online · Financial AI</p>
            </div>
            <div className="ml-auto flex items-center gap-1.5">
              <Sparkles size={13} className="text-[#6c63ff]" />
              <span className="text-[11px] text-[#6b6b8a]">claude-sonnet</span>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            {messages.length === 0 && !isStreaming && (
              <div className="flex flex-col items-center justify-center h-full gap-6 text-center">
                <div className="space-y-2">
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-[#6c63ff]/15 border border-[#6c63ff]/30 flex items-center justify-center">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
                      <path d="M12 3C7 3 3 7 3 12s4 9 9 9 9-4 9-9-4-9-9-9z" stroke="#6c63ff" strokeWidth="1.5" fill="none"/>
                      <circle cx="9" cy="10" r="1.5" fill="#6c63ff"/>
                      <circle cx="15" cy="10" r="1.5" fill="#6c63ff"/>
                      <path d="M9 15s1 1.5 3 1.5 3-1.5 3-1.5" stroke="#00d4aa" strokeWidth="1.5" strokeLinecap="round"/>
                    </svg>
                  </div>
                  <p className="text-[#e8e8f0] font-semibold text-sm">Hi, I'm Credix Assistant</p>
                  <p className="text-[#6b6b8a] text-xs max-w-xs">
                    Ask me anything about your finances, or tell me to navigate to any page.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-2 w-full max-w-sm">
                  {SUGGESTED_PROMPTS.map((p) => (
                    <button
                      key={p}
                      onClick={() => sendMessage(p)}
                      className="text-left px-4 py-2.5 rounded-xl border border-[#2a2a3a] bg-[#111118] text-xs text-[#6b6b8a] hover:border-[#6c63ff]/50 hover:text-[#e8e8f0] hover:bg-[#1a1a24] transition-all"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  "flex gap-2.5 animate-in fade-in slide-in-from-bottom-2 duration-200",
                  msg.role === "user" ? "flex-row-reverse" : "flex-row",
                )}
              >
                {msg.role === "assistant" ? (
                  <AssistantAvatar />
                ) : (
                  <UserAvatar initial={userInitial} />
                )}
                <div className={cn("flex flex-col gap-1 max-w-[78%]", msg.role === "user" ? "items-end" : "items-start")}>
                  <div
                    className={cn(
                      "px-4 py-2.5 rounded-2xl text-sm leading-relaxed",
                      msg.role === "user"
                        ? "bg-[#6c63ff] text-white rounded-tr-sm"
                        : "bg-[#1a1a24] text-[#e8e8f0] border border-[#2a2a3a] rounded-tl-sm",
                    )}
                  >
                    {msg.content}
                  </div>
                  {msg.action && (
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#6c63ff]/10 border border-[#6c63ff]/20">
                      <span className="text-[10px] text-[#6c63ff] font-mono">
                        ⚡ {msg.action.type}({msg.action.params?.page ?? ""})
                      </span>
                    </div>
                  )}
                  {msg.insight && (
                    <div className="flex items-start gap-1.5 px-3 py-2 rounded-xl bg-[#00d4aa]/5 border border-[#00d4aa]/20 max-w-full">
                      <span className="text-[10px] text-[#00d4aa] leading-relaxed">
                        {msg.insight}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {isStreaming && (
              <div className="flex gap-2.5 animate-in fade-in slide-in-from-bottom-2 duration-200">
                <AssistantAvatar />
                <div className="bg-[#1a1a24] border border-[#2a2a3a] px-4 py-2.5 rounded-2xl rounded-tl-sm max-w-[78%]">
                  {streamingContent ? (
                    <p className="text-sm text-[#e8e8f0] leading-relaxed">{streamingContent}</p>
                  ) : (
                    <TypingDots />
                  )}
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {messages.length > 0 && !isStreaming && (
            <div className="px-5 pb-3 flex flex-wrap gap-1.5">
              {SUGGESTED_PROMPTS.slice(0, 3).map((p) => (
                <button
                  key={p}
                  onClick={() => sendMessage(p)}
                  className="px-3 py-1 rounded-full border border-[#2a2a3a] bg-[#111118] text-[11px] text-[#6b6b8a] hover:border-[#6c63ff]/50 hover:text-[#e8e8f0] transition-all"
                >
                  {p}
                </button>
              ))}
            </div>
          )}

          <div className="px-4 pb-4">
            <div className="flex items-end gap-2 rounded-xl border border-[#2a2a3a] bg-[#111118] px-3 py-2 focus-within:border-[#6c63ff]/60 transition-colors">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask Credix anything..."
                rows={1}
                disabled={isStreaming}
                className="flex-1 resize-none bg-transparent text-sm text-[#e8e8f0] placeholder:text-[#3a3a5a] focus:outline-none max-h-32 overflow-y-auto leading-relaxed"
                style={{ fieldSizing: "content" } as React.CSSProperties}
              />
              <button
                onClick={() => sendMessage(input)}
                disabled={isStreaming || !input.trim()}
                className="w-8 h-8 rounded-lg bg-[#6c63ff] text-white flex items-center justify-center hover:bg-[#5a52e0] transition-colors disabled:opacity-40 shrink-0"
              >
                <Send size={14} />
              </button>
            </div>
            <p className="text-[10px] text-[#3a3a5a] text-center mt-1.5">
              Enter to send · Shift+Enter for new line
            </p>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
