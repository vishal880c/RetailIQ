import { useEffect, useState } from 'react';
import { Check, Copy, Gift, Timer, Zap } from 'lucide-react';

const REWARDS = [
  { code: 'WELCOME10', label: '10% OFF', color: '#7c3aed' },
  { code: 'RETAIL15', label: '15% OFF', color: '#0ea5e9' },
  { code: 'FESTIVE20', label: '20% OFF', color: '#ec4899' },
  { code: 'VIP25', label: '25% OFF', color: '#f59e0b' },
  { code: 'WELCOME10', label: 'FREE SHIP', color: '#10b981' },
  { code: 'RETAIL15', label: '₹150 OFF', color: '#6366f1' },
];

export function FlashSaleWidget() {
  const [secondsLeft, setSecondsLeft] = useState(3 * 3600 + 42 * 60 + 18);
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [won, setWon] = useState<(typeof REWARDS)[number] | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const id = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 3 * 3600));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const hh = String(Math.floor(secondsLeft / 3600)).padStart(2, '0');
  const mm = String(Math.floor((secondsLeft % 3600) / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  const handleSpin = () => {
    if (spinning) return;
    setSpinning(true);
    setCopied(false);
    const prizeIndex = Math.floor(Math.random() * REWARDS.length);
    const sliceDeg = 360 / REWARDS.length;
    const extraDeg = 1440 + (360 - prizeIndex * sliceDeg - sliceDeg / 2);
    setRotation((prev) => prev + extraDeg);
    setTimeout(() => {
      setWon(REWARDS[prizeIndex]);
      setSpinning(false);
    }, 2800);
  };

  const handleCopy = () => {
    if (!won) return;
    navigator.clipboard?.writeText(won.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section className="relative overflow-hidden rounded-2xl border border-fuchsia-300/60 bg-gradient-to-r from-violet-700 via-fuchsia-600 to-orange-500 p-5 text-white shadow-lg dark:border-fuchsia-700/50">
      {won && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {Array.from({ length: 18 }).map((_, i) => (
            <span
              key={i}
              className="riq-confetti"
              style={{
                left: `${(i * 17) % 100}%`,
                top: `${(i * 11) % 30}%`,
                backgroundColor: ['#fde047', '#34d399', '#38bdf8', '#f472b6', '#ffffff'][i % 5],
                animationDelay: `${(i % 6) * 0.1}s`,
              }}
            />
          ))}
        </div>
      )}
      <div className="flex flex-col items-center justify-between gap-6 md:flex-row">
        {/* Flash Sale Countdown */}
        <div className="space-y-2.5 text-center md:text-left">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-extrabold backdrop-blur-sm">
            <Zap className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />
            LIVE FLASH SALE · ENDING SOON
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            Spin &amp; Win Instant Coupons!
          </h2>
          <p className="max-w-md text-xs text-white/90 sm:text-sm">
            Spin the lucky wheel to unlock up to <strong>25% OFF</strong> on Electronics, Grocery, Fashion &amp; Pharmacy orders.
          </p>

          <div className="flex items-center justify-center gap-2 pt-1 md:justify-start">
            <Timer className="h-4 w-4 text-amber-200" />
            {[
              { val: hh, lbl: 'HRS' },
              { val: mm, lbl: 'MIN' },
              { val: ss, lbl: 'SEC' },
            ].map((t) => (
              <div
                key={t.lbl}
                className="flex flex-col items-center rounded-xl bg-slate-950/35 px-3 py-1.5 backdrop-blur-sm"
              >
                <span className="font-mono text-lg font-extrabold leading-none">{t.val}</span>
                <span className="text-[9px] font-bold text-amber-200">{t.lbl}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Spin the Wheel */}
        <div className="flex flex-col items-center gap-3">
          <div className="relative flex h-32 w-32 items-center justify-center">
            <div className="absolute -top-2 z-10 h-0 w-0 border-x-[8px] border-t-[14px] border-x-transparent border-t-amber-300 drop-shadow" />
            <div
              style={{
                transform: `rotate(${rotation}deg)`,
                transition: spinning ? 'transform 2.8s cubic-bezier(0.17, 0.67, 0.12, 0.99)' : 'none',
                background:
                  'conic-gradient(#7c3aed 0deg 60deg, #0ea5e9 60deg 120deg, #ec4899 120deg 180deg, #f59e0b 180deg 240deg, #10b981 240deg 300deg, #6366f1 300deg 360deg)',
              }}
              className="h-full w-full rounded-full border-4 border-white shadow-xl"
            />
            <button
              type="button"
              onClick={handleSpin}
              disabled={spinning}
              className="absolute z-10 flex h-12 w-12 items-center justify-center rounded-full bg-white text-[10px] font-extrabold text-violet-700 shadow-md hover:scale-105 disabled:opacity-70"
            >
              {spinning ? '...' : 'SPIN'}
            </button>
          </div>

          {won ? (
            <div className="flex items-center gap-2 rounded-xl bg-white/95 px-3 py-1.5 text-xs font-bold text-slate-900 shadow-md">
              <Gift className="h-3.5 w-3.5 text-fuchsia-600" />
              <span>Won {won.label}:</span>
              <code className="rounded bg-violet-100 px-1.5 py-0.5 font-mono text-violet-700">
                {won.code}
              </code>
              <button
                type="button"
                onClick={handleCopy}
                className="text-violet-700 hover:text-violet-900"
                title="Copy coupon code"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          ) : (
            <span className="text-[11px] font-semibold text-white/90">
              Click SPIN to claim your reward!
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
