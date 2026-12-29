import { useState, type FormEvent } from 'react';
import { Bot, Loader2, Send, Sparkles, User } from 'lucide-react';
import { apiRequest } from '../lib/api';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  source?: 'ai' | 'database';
  timestamp: string;
}

const SUGGESTED_QUESTIONS = [
  'Which segment generates the highest revenue?',
  'How many customers are at high churn risk?',
  'What is the top performing product category?',
  'How many total customers and orders do we have?',
  'What is next month’s revenue forecast?',
  'Who are the top 5 highest-spending customers?',
];

export function ChatbotPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Hello! I am your RetailIQ Analytics Assistant. Ask me anything about your live customer database — segments, revenue, churn risk, categories, CLV, or forecasts. Every answer is grounded strictly in your actual SQLite records.',
      source: 'database',
      timestamp: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const sendQuestion = async (questionText: string) => {
    const q = questionText.trim();
    if (!q || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: q,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await apiRequest<{
        answer: string;
        source: 'ai' | 'database';
        timestamp: string;
      }>('/api/ai/chatbot', {
        method: 'POST',
        body: JSON.stringify({ question: q }),
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.answer,
          source: res.source,
          timestamp: res.timestamp,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: err instanceof Error ? err.message : 'Unable to query analytics right now.',
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendQuestion(input);
  };

  return (
    <div className="max-w-4xl mx-auto flex flex-col h-[calc(100vh-140px)] min-h-[540px] rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 shadow-[0_4px_20px_rgba(30,27,75,0.04)] overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 bg-gradient-to-r from-[#172554] via-[#2E1065] to-[#4C1D95] text-white flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
            <Bot className="w-5 h-5 text-teal-300" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold">AI Analytics Chatbot</h2>
            <p className="text-xs text-indigo-100/80">
              Grounded strictly in live SQLite customer, ML, and forecast metrics
            </p>
          </div>
        </div>
        <span className="hidden sm:inline-flex items-center gap-1 text-[11px] bg-white/15 px-2.5 py-1 rounded-lg">
          <Sparkles className="w-3.5 h-3.5 text-teal-300" /> Verified DB Answers
        </span>
      </div>

      {/* Suggested prompts */}
      <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 flex flex-wrap gap-2 shrink-0">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={loading}
            onClick={() => sendQuestion(q)}
            className="text-xs px-3 py-1.5 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-purple-400 hover:text-purple-700 dark:hover:text-teal-300 transition-colors disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Chat Messages */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex items-start gap-3 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}
          >
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                m.role === 'user'
                  ? 'bg-[#4C1D95] text-white'
                  : 'bg-[#F3EEFC] dark:bg-purple-950/60 text-[#4C1D95] dark:text-teal-300'
              }`}
            >
              {m.role === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
            </div>
            <div
              className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                m.role === 'user'
                  ? 'bg-[#4C1D95] text-white rounded-tr-sm'
                  : 'bg-slate-100 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 rounded-tl-sm'
              }`}
            >
              <div>{m.text}</div>
              {m.role === 'assistant' && m.source && (
                <div className="mt-1.5 text-[10px] text-slate-400">
                  Source: {m.source === 'ai' ? 'AI + Live Database Context' : 'Direct SQLite Analytics Engine'}
                </div>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex items-center gap-2 text-xs text-slate-500 pl-11">
            <Loader2 className="w-4 h-4 animate-spin text-purple-600" />
            Querying live retail database...
          </div>
        )}
      </div>

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2.5 shrink-0"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about revenue, segments, churn risk, CLV, or categories..."
          className="flex-1 h-11 px-4 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/40"
        />
        <button
          type="submit"
          disabled={!input.trim() || loading}
          className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-[#4C1D95] hover:bg-[#3B0764] disabled:opacity-50 text-white text-sm font-medium"
        >
          <Send className="w-4 h-4" />
          Ask
        </button>
      </form>
    </div>
  );
}
