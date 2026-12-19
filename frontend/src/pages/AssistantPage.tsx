import React, { useState } from "react";
import { Brain, Loader2, Send, Shield, Sparkles } from "lucide-react";
import { Card } from "@/components/ui/Primitives";
import { cn } from "@/lib/utils";
import { api } from "@/services/api";
import type { RecalledMemory } from "@/types";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  recalled_memories?: RecalledMemory[];
  reflection_summary?: string | null;
  memory_mode?: string;
  grounded_in_memory?: boolean;
}

const SUGGESTED_QUESTIONS = [
  "Have we experienced an AWS or API key leak before?",
  "What are our most common security risks?",
  "How did we resolve similar incidents?",
  "What patterns have you learned about our organization?",
  "What should our security team prioritize?",
];

export function AssistantPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "I am Sentinel, your organizational security memory assistant. Ask me about past knowledge leaks, recurring patterns, remediation outcomes, or security priorities. I always query Hindsight memory first and never fabricate historical incidents.",
      grounded_in_memory: true,
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const sendQuestion = async (text: string) => {
    const q = text.trim();
    if (!q || loading) return;

    const nextMessages: ChatMessage[] = [...messages, { role: "user", content: q }];
    setMessages(nextMessages);
    setInput("");
    setLoading(true);

    try {
      const history = nextMessages.map((m) => ({ role: m.role, content: m.content }));
      const res = await api.askSentinel(q, history);
      setMessages([
        ...nextMessages,
        {
          role: "assistant",
          content: res.answer,
          recalled_memories: res.recalled_memories,
          reflection_summary: res.reflection_summary,
          memory_mode: res.memory_mode,
          grounded_in_memory: res.grounded_in_memory,
        },
      ]);
    } catch (err) {
      setMessages([
        ...nextMessages,
        {
          role: "assistant",
          content: err instanceof Error ? `Error querying Sentinel: ${err.message}` : "Failed to contact Sentinel.",
          grounded_in_memory: false,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Sentinel — AI Security Assistant</h1>
        <p className="text-xs text-slate-400">
          Memory-grounded cybersecurity analyst powered by Hindsight recall + reflect and Groq reasoning.
        </p>
      </div>

      {/* Suggested Prompts */}
      <div className="flex flex-wrap gap-2">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            onClick={() => sendQuestion(q)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0D1322] px-3 py-1.5 text-xs text-slate-300 transition hover:border-blue-500/40 hover:text-white"
          >
            <Sparkles className="h-3 w-3 text-blue-400" />
            {q}
          </button>
        ))}
      </div>

      {/* Chat Thread */}
      <Card className="flex h-[560px] flex-col overflow-hidden">
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={cn("flex flex-col", msg.role === "user" ? "items-end" : "items-start")}
            >
              <div
                className={cn(
                  "max-w-3xl rounded-2xl px-4 py-3 text-xs leading-relaxed",
                  msg.role === "user"
                    ? "bg-blue-600 text-white"
                    : "border border-slate-800 bg-[#080C17] text-slate-200"
                )}
              >
                <div className="mb-1 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider opacity-75">
                  {msg.role === "assistant" ? (
                    <>
                      <Shield className="h-3 w-3 text-blue-400" /> Sentinel
                    </>
                  ) : (
                    "Security Analyst"
                  )}
                </div>
                <div className="whitespace-pre-wrap">{msg.content}</div>

                {/* Recalled Memory Grounding Box */}
                {msg.role === "assistant" && msg.recalled_memories && (
                  <div className="mt-3 border-t border-slate-800 pt-2.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-blue-300">
                      <Brain className="h-3.5 w-3.5" />
                      {msg.recalled_memories.length > 0
                        ? `Grounded in ${msg.recalled_memories.length} Recalled Memory Item(s) (${msg.memory_mode})`
                        : "No matching historical memory found"}
                    </div>
                    {msg.recalled_memories.length > 0 && (
                      <div className="mt-1.5 space-y-1">
                        {msg.recalled_memories.slice(0, 3).map((mem) => (
                          <div key={mem.memory_id} className="rounded bg-[#0D1322] px-2.5 py-1.5 text-[11px] text-slate-300">
                            <span className="font-mono text-blue-300">[{mem.memory_id}]</span> {mem.text}
                          </div>
                        ))}
                      </div>
                    )}
                    {msg.reflection_summary && (
                      <div className="mt-2 rounded bg-purple-500/10 px-2.5 py-1.5 text-[11px] text-purple-200">
                        <strong>Hindsight Reflect:</strong> {msg.reflection_summary}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
              Querying Hindsight memory and synthesizing response...
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion(input);
          }}
          className="flex gap-2 border-t border-slate-800 bg-[#090E1A] p-4"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask Sentinel about organizational leak history, common risks, or past remediations..."
            className="flex-1 rounded-xl border border-slate-800 bg-[#070B14] px-4 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:border-blue-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            Ask
          </button>
        </form>
      </Card>
    </div>
  );
}
