import { useState } from 'react';
import { Bot, MessageCircle, Mic, MicOff, Send, Sparkles, X } from 'lucide-react';

interface ShoppingAssistantWidgetProps {
  onNavigate: (view: 'catalog' | 'grocery' | 'pharmacy' | 'sell' | 'recommendations') => void;
}

interface ChatMsg {
  from: 'bot' | 'user';
  text: string;
  action?: { label: string; view: 'catalog' | 'grocery' | 'pharmacy' | 'sell' | 'recommendations' };
}

function getReply(input: string): ChatMsg {
  const q = input.toLowerCase();
  if (q.includes('grocery') || q.includes('milk') || q.includes('sabzi') || q.includes('fruit') || q.includes('atta') || q.includes('blinkit')) {
    return {
      from: 'bot',
      text: 'Hamare ⚡ Grocery section mein 85+ daily essentials (fruits, veg, Amul dairy, atta, rice, snacks) 10-min express delivery ke saath available hain!',
      action: { label: 'Open ⚡ Grocery', view: 'grocery' },
    };
  }
  if (q.includes('medicine') || q.includes('dawa') || q.includes('pharmacy') || q.includes('doctor') || q.includes('hospital') || q.includes('clinic') || q.includes('rx')) {
    return {
      from: 'bot',
      text: '💊 Pharmacy page par 86+ medicines, Prescription (Rx) upload + dosage guide, OpenFDA drug info aur nearby hospitals/clinics live search kar sakte hain.',
      action: { label: 'Open 💊 Pharmacy', view: 'pharmacy' },
    };
  }
  if (q.includes('sell') || q.includes('bech') || q.includes('seller') || q.includes('list')) {
    return {
      from: 'bot',
      text: 'Aap 🏪 Sell tab par apna seller account register kar sakte hain. Admin approval ke baad aap apne products list karke views, sales aur revenue track kar payenge!',
      action: { label: 'Open 🏪 Sell Portal', view: 'sell' },
    };
  }
  if (q.includes('coupon') || q.includes('discount') || q.includes('offer') || q.includes('code')) {
    return {
      from: 'bot',
      text: 'Live Coupons: WELCOME10 (10% off), RETAIL15 (15% off), FESTIVE20 (20% off), aur VIP25 (25% off)! Checkout par apply karein.',
      action: { label: 'Browse Deals', view: 'catalog' },
    };
  }
  return {
    from: 'bot',
    text: 'Main aapki shopping, ⚡ Grocery, 💊 Pharmacy, coupons, ya 🏪 Selling mein help kar sakta hoon! Koi bhi sawaal poochhein.',
    action: { label: 'View AI Picks For You', view: 'recommendations' },
  };
}

export function ShoppingAssistantWidget({ onNavigate }: ShoppingAssistantWidgetProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [listening, setListening] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      from: 'bot',
      text: 'Namaste! Main RetailIQ AI Assistant hoon. Aaj kya dhoondh rahe hain — Grocery, Medicines, Offers ya Apna Samaan Bechna?',
    },
  ]);

  const startVoiceInput = () => {
    const SpeechRecognition =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setMessages((prev) => [
        ...prev,
        { from: 'bot', text: 'Voice input is browser mein supported nahi hai. Chrome/Edge try karein!' },
      ]);
      return;
    }
    const recognition = new (SpeechRecognition as new () => {
      lang: string;
      interimResults: boolean;
      onstart: () => void;
      onend: () => void;
      onerror: () => void;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      start: () => void;
    })();
    recognition.lang = 'en-IN';
    recognition.interimResults = false;
    recognition.onstart = () => setListening(true);
    recognition.onend = () => setListening(false);
    recognition.onerror = () => setListening(false);
    recognition.onresult = (e) => {
      const transcript = e.results?.[0]?.[0]?.transcript || '';
      if (transcript.trim()) {
        setMessages((prev) => [
          ...prev,
          { from: 'user', text: `🎤 ${transcript}` },
          getReply(transcript),
        ]);
      }
    };
    recognition.start();
  };

  const sendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    setMessages((prev) => [...prev, { from: 'user', text }, getReply(text)]);
    setInput('');
  };

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {open ? (
        <div className="flex h-[420px] w-[320px] flex-col overflow-hidden rounded-2xl border border-violet-300 bg-white shadow-2xl dark:border-violet-700/70 dark:bg-slate-900">
          <div className="flex items-center justify-between bg-gradient-to-r from-violet-600 via-fuchsia-600 to-teal-500 px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5" />
              <div>
                <p className="text-xs font-extrabold">RetailIQ AI Assistant</p>
                <p className="text-[10px] text-white/85">Online · Instant Help</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1 hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto p-3 text-xs">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${m.from === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3 py-2 leading-relaxed ${
                    m.from === 'user'
                      ? 'bg-violet-600 text-white'
                      : 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100'
                  }`}
                >
                  {m.text}
                </div>
                {m.action && (
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate(m.action!.view);
                      setOpen(false);
                    }}
                    className="mt-1 inline-flex items-center gap-1 rounded-full border border-violet-200 bg-violet-50 px-2.5 py-1 text-[10px] font-bold text-violet-700 hover:bg-violet-100 dark:border-violet-700 dark:bg-violet-950/50 dark:text-violet-300"
                  >
                    <Sparkles className="h-2.5 w-2.5" /> {m.action.label}
                  </button>
                )}
              </div>
            ))}
          </div>

          <form
            onSubmit={sendMessage}
            className="flex items-center gap-2 border-t border-slate-100 p-2.5 dark:border-slate-800"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about coupons, grocery, dawa..."
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs outline-none focus:border-violet-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <button
              type="button"
              onClick={startVoiceInput}
              title={listening ? 'Listening...' : 'Speak to AI Assistant'}
              className={`flex h-8 w-8 items-center justify-center rounded-xl transition ${
                listening
                  ? 'animate-pulse bg-rose-500 text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-600 hover:border-violet-400 hover:text-violet-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
            </button>
            <button
              type="submit"
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white hover:opacity-90"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-violet-600 via-fuchsia-600 to-teal-500 px-4 py-3 text-xs font-extrabold text-white shadow-lg shadow-violet-500/30 transition hover:scale-105"
        >
          <MessageCircle className="h-4 w-4" />
          <span>AI Help</span>
        </button>
      )}
    </div>
  );
}
