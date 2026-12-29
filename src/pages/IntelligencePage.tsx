import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Copy,
  Loader2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { DashboardSkeleton, ErrorBanner } from '../components/LoadingState';
import { apiRequest, formatCurrency } from '../lib/api';
import {
  SEGMENT_LIST,
  type AppSettings,
  type IntelligenceItem,
  type SavedMessage,
  type SegmentName,
} from '../types';

interface IntelligencePageProps {
  refreshKey: number;
  onLaunchCampaign: (
    segment: SegmentName,
    channel: IntelligenceItem['primaryChannel'],
    message: string
  ) => void;
}

interface AiBrief {
  executiveSummary: string;
  keyOpportunities: string[];
  riskAlerts: string[];
}

const MSG_CHANNELS: SavedMessage['channel'][] = [
  'Email',
  'SMS',
  'WhatsApp',
  'Festival Offer',
  'Birthday Offer',
  'Retention',
];

export function IntelligencePage({ refreshKey, onLaunchCampaign }: IntelligencePageProps) {
  const [items, setItems] = useState<IntelligenceItem[]>([]);
  const [currency, setCurrency] = useState<AppSettings['currency']>('INR');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [brief, setBrief] = useState<AiBrief | null>(null);
  const [briefLoading, setBriefLoading] = useState(false);
  const [briefError, setBriefError] = useState<string | null>(null);

  // AI Marketing Message Generator state
  const [genChannel, setGenChannel] = useState<SavedMessage['channel']>('WhatsApp');
  const [genSegment, setGenSegment] = useState<SegmentName>('Loyal Customers');
  const [genDiscount, setGenDiscount] = useState('15');
  const [genGoal, setGenGoal] = useState('');
  const [genLoading, setGenLoading] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftSubject, setDraftSubject] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [draftSource, setDraftSource] = useState<'ai' | 'template'>('template');
  const [savedMessages, setSavedMessages] = useState<SavedMessage[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savingMsg, setSavingMsg] = useState(false);
  const [msgNotice, setMsgNotice] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, msgs] = await Promise.all([
        apiRequest<{ recommendations: IntelligenceItem[]; currency: AppSettings['currency'] }>(
          '/api/intelligence'
        ),
        apiRequest<{ messages: SavedMessage[] }>('/api/ai/messages'),
      ]);
      setItems(res.recommendations);
      setCurrency(res.currency);
      setSavedMessages(msgs.messages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load marketing intelligence.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [refreshKey]);

  const handleGenerateBrief = async () => {
    setBriefLoading(true);
    setBriefError(null);
    try {
      const res = await apiRequest<AiBrief>('/api/ai/behavior-brief', { method: 'POST' });
      setBrief(res);
    } catch (err) {
      setBriefError(err instanceof Error ? err.message : 'Unable to generate AI briefing.');
    } finally {
      setBriefLoading(false);
    }
  };

  const handleGenerateMessage = async () => {
    setGenLoading(true);
    setMsgNotice(null);
    try {
      const res = await apiRequest<{
        subject: string;
        body: string;
        source: 'ai' | 'template';
      }>('/api/ai/generate-message', {
        method: 'POST',
        body: JSON.stringify({
          channel: genChannel,
          targetSegment: genSegment,
          discountPercent: Number(genDiscount) || 0,
          goal: genGoal.trim() || undefined,
        }),
      });
      setDraftTitle(`${genChannel} · ${genSegment.replace(' Customers', '')}`);
      setDraftSubject(res.subject);
      setDraftBody(res.body);
      setDraftSource(res.source);
    } catch (err) {
      setMsgNotice(err instanceof Error ? err.message : 'Unable to generate message.');
    } finally {
      setGenLoading(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!draftBody.trim()) return;
    setSavingMsg(true);
    setMsgNotice(null);
    try {
      const res = await apiRequest<{ message: SavedMessage }>('/api/ai/messages', {
        method: 'POST',
        body: JSON.stringify({
          title: draftTitle.trim() || `${genChannel} Draft`,
          channel: genChannel,
          targetSegment: genSegment,
          discountPercent: Number(genDiscount) || 0,
          subject: draftSubject.trim(),
          body: draftBody.trim(),
          source: draftSource,
        }),
      });
      setSavedMessages((prev) => [res.message, ...prev]);
      setMsgNotice('Draft saved to library.');
    } catch (err) {
      setMsgNotice(err instanceof Error ? err.message : 'Failed to save draft.');
    } finally {
      setSavingMsg(false);
    }
  };

  const handleDeleteDraft = async (id: number) => {
    try {
      await apiRequest(`/api/ai/messages/${id}`, { method: 'DELETE' });
      setSavedMessages((prev) => prev.filter((m) => m.id !== id));
    } catch {
      // ignore
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  if (loading) return <DashboardSkeleton />;
  if (error) return <ErrorBanner message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      {/* Executive AI Brief Banner */}
      <div className="rounded-2xl bg-gradient-to-br from-[#45066F] via-[#3B0764] to-[#1E1B4B] p-6 sm:p-7 text-white shadow-[0_10px_28px_rgba(46,2,73,0.2)]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="font-display text-xl font-bold tracking-tight">
              Behavior-Based Marketing Intelligence
            </h2>
            <p className="text-sm text-purple-100/85 mt-1.5 leading-relaxed">
              Every recommendation is derived from your live K-Means clusters, RFM scores, and category affinities. Generate an executive briefing or craft personalized messages below.
            </p>
          </div>
          <button
            type="button"
            disabled={briefLoading}
            onClick={handleGenerateBrief}
            className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-teal-400 hover:bg-teal-300 disabled:opacity-60 text-[#0F172A] font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
          >
            {briefLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            Generate AI Executive Brief
          </button>
        </div>

        {briefError && (
          <div className="mt-4 rounded-xl bg-rose-950/60 border border-rose-400/40 px-4 py-3 text-sm text-rose-100">
            {briefError}
          </div>
        )}

        {brief && (
          <div className="mt-5 pt-5 border-t border-white/15 grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5">
              <div className="text-xs font-medium text-teal-300 mb-1.5">Executive Summary</div>
              <p className="text-sm text-purple-50 leading-relaxed">{brief.executiveSummary}</p>
            </div>
            <div className="lg:col-span-4">
              <div className="text-xs font-medium text-teal-300 mb-1.5">Key Opportunities</div>
              <ul className="space-y-1.5 text-sm text-purple-100/90">
                {brief.keyOpportunities.map((op, i) => (
                  <li key={i} className="leading-snug">· {op}</li>
                ))}
              </ul>
            </div>
            <div className="lg:col-span-3">
              <div className="text-xs font-medium text-amber-300 mb-1.5">Risk Alerts</div>
              <ul className="space-y-1.5 text-sm text-purple-100/90">
                {brief.riskAlerts.map((risk, i) => (
                  <li key={i} className="leading-snug">· {risk}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>

      {/* AI Marketing Message Generator */}
      <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6 shadow-[0_4px_20px_rgba(30,27,75,0.04)] space-y-5">
        <div>
          <h3 className="font-display text-lg font-bold text-[#1E1B4B] dark:text-white">
            AI Marketing Message Generator
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Generate tailored Email, SMS, WhatsApp, Festival, Birthday, or Retention messages. Edit, copy, or save drafts to your library.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Message Type / Channel
              </label>
              <div className="flex flex-wrap gap-1.5">
                {MSG_CHANNELS.map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setGenChannel(ch)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      genChannel === ch
                        ? 'bg-[#4C1D95] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {ch}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Target Segment
                </label>
                <select
                  value={genSegment}
                  onChange={(e) => setGenSegment(e.target.value as SegmentName)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-xs text-slate-900 dark:text-white"
                >
                  {SEGMENT_LIST.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Discount Offer (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={80}
                  value={genDiscount}
                  onChange={(e) => setGenDiscount(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-xs font-mono text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Optional Goal / Occasion
              </label>
              <input
                type="text"
                value={genGoal}
                onChange={(e) => setGenGoal(e.target.value)}
                placeholder="e.g. Diwali weekend flash sale"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-xs text-slate-900 dark:text-white"
              />
            </div>

            <button
              type="button"
              disabled={genLoading}
              onClick={handleGenerateMessage}
              className="w-full inline-flex items-center justify-center gap-2 h-10 rounded-xl bg-gradient-to-r from-[#4C1D95] to-[#4F46E5] hover:opacity-95 disabled:opacity-60 text-white text-sm font-medium"
            >
              {genLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              Generate Message
            </button>
          </div>

          <div className="lg:col-span-7 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="Draft title"
                className="h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-xs text-slate-900 dark:text-white"
              />
              <input
                type="text"
                value={draftSubject}
                onChange={(e) => setDraftSubject(e.target.value)}
                placeholder="Subject line / Header"
                className="h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-xs text-slate-900 dark:text-white"
              />
            </div>
            <textarea
              rows={5}
              value={draftBody}
              onChange={(e) => setDraftBody(e.target.value)}
              placeholder="Generated promotional copy will appear here — feel free to edit before copying or saving."
              className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm text-slate-900 dark:text-white resize-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500">
                {draftBody
                  ? `Source: ${draftSource === 'ai' ? 'AI Generated' : 'Smart Retail Template fallback'}`
                  : msgNotice || 'Ready to generate'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!draftBody.trim()}
                  onClick={() => handleCopy('active', `${draftSubject ? `${draftSubject}\n\n` : ''}${draftBody}`)}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 disabled:opacity-40"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {copiedId === 'active' ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  disabled={!draftBody.trim() || savingMsg}
                  onClick={handleSaveDraft}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-40 text-white text-xs font-medium"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  Save Draft
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Saved drafts library */}
        {savedMessages.length > 0 && (
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
              Saved Drafts ({savedMessages.length})
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {savedMessages.slice(0, 6).map((msg) => (
                <div
                  key={msg.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 p-3.5 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-white">
                        {msg.title}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {msg.channel} · {msg.targetSegment.replace(' Customers', '')} · {msg.discountPercent}% off
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleCopy(String(msg.id), `${msg.subject ? `${msg.subject}\n\n` : ''}${msg.body}`)}
                        className="p-1 text-slate-400 hover:text-teal-600"
                        title="Copy draft"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteDraft(msg.id)}
                        className="p-1 text-slate-400 hover:text-rose-600"
                        title="Delete draft"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">{msg.body}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Personalized Segment Playbooks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {items.map((item) => (
          <article
            key={item.segment}
            className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6 shadow-[0_4px_20px_rgba(30,27,75,0.04)] flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: item.color }} />
                    <span>{item.segment}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{item.customerCount} customers</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.priority} priority</span>
                  </div>
                  <h3 className="mt-1.5 font-display text-lg font-bold text-[#1E1B4B] dark:text-white">
                    {item.strategyTitle}
                  </h3>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-[11px] text-slate-400">Projected Lift</div>
                  <div className="font-mono text-base font-semibold text-teal-700 dark:text-teal-400 tabular-nums">
                    {formatCurrency(item.projectedRevenue, currency)}
                  </div>
                </div>
              </div>

              <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                <strong className="font-semibold text-slate-900 dark:text-white">Recommended Offer:</strong>{' '}
                {item.recommendedOffer}
              </p>

              <div className="mt-4 grid grid-cols-3 gap-3 py-3 border-y border-slate-100 dark:border-slate-800 text-xs">
                <div>
                  <div className="text-slate-400">Top Category</div>
                  <div className="font-medium text-slate-900 dark:text-white mt-0.5 truncate">
                    {item.topCategory}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Best Channel</div>
                  <div className="font-medium text-slate-900 dark:text-white mt-0.5">
                    {item.primaryChannel}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Est. Open · Conv</div>
                  <div className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                    {item.estimatedOpenRate}% · {item.estimatedConversionRate}%
                  </div>
                </div>
              </div>

              <ul className="mt-4 space-y-2">
                {item.actions.map((action, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                    <span>{action}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Avg spend {formatCurrency(item.avgSpending, currency)} · {item.avgRecencyDays}d recency
              </div>
              <button
                type="button"
                onClick={() => onLaunchCampaign(item.segment, item.primaryChannel, item.sampleMessage)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F3EEFC] dark:bg-purple-950/60 text-[#4C1D95] dark:text-purple-200 hover:bg-[#4C1D95] hover:text-white dark:hover:bg-purple-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                Create Campaign
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
