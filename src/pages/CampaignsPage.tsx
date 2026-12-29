import { useEffect, useState, type FormEvent } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Loader2, Pencil, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { DashboardSkeleton, ErrorBanner } from '../components/LoadingState';
import { apiRequest, formatCurrency, formatDate } from '../lib/api';
import {
  SEGMENT_COLORS,
  SEGMENT_LIST,
  type AppSettings,
  type Campaign,
  type SegmentName,
} from '../types';

interface CampaignsPageProps {
  darkMode: boolean;
  refreshKey: number;
  onDataChanged: () => void;
  prefill: {
    segment: SegmentName;
    channel: Campaign['channel'];
    message: string;
  } | null;
  onClearPrefill: () => void;
}

function defaultEndDate(startIso: string, days = 14): string {
  const d = new Date(`${startIso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return startIso;
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function durationDays(startIso: string, endIso: string): number {
  const s = new Date(`${startIso}T00:00:00Z`);
  const e = new Date(`${(endIso || startIso)}T00:00:00Z`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return 1;
  return Math.max(1, Math.round((e.getTime() - s.getTime()) / 86400000) + 1);
}

const TODAY_ISO = new Date().toISOString().slice(0, 10);

const DEFAULT_FORM = {
  name: '',
  targetSegment: 'Loyal Customers' as SegmentName,
  channel: 'Email' as Campaign['channel'],
  status: 'Active' as Campaign['status'],
  budget: '2000',
  discountPercent: '15',
  launchDate: TODAY_ISO,
  endDate: defaultEndDate(TODAY_ISO, 14),
  message: '',
};

export function CampaignsPage({
  darkMode,
  refreshKey,
  onDataChanged,
  prefill,
  onClearPrefill,
}: CampaignsPageProps) {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [currency, setCurrency] = useState<AppSettings['currency']>('USD');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Campaign | null>(null);
  const [form, setForm] = useState(DEFAULT_FORM);
  const [saving, setSaving] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ campaigns: Campaign[]; currency: AppSettings['currency'] }>(
        '/api/campaigns'
      );
      setCampaigns(res.campaigns);
      setCurrency(res.currency);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load campaigns.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [refreshKey]);

  useEffect(() => {
    if (prefill) {
      setEditing(null);
      setForm({
        name: `${prefill.segment.replace(' Customers', '')} Retention Drive`,
        targetSegment: prefill.segment,
        channel: prefill.channel,
        status: 'Scheduled',
        budget: '2000',
        discountPercent: '15',
        launchDate: TODAY_ISO,
        endDate: defaultEndDate(TODAY_ISO, 14),
        message: prefill.message,
      });
      setFormError(null);
      setModalOpen(true);
      onClearPrefill();
    }
  }, [prefill, onClearPrefill]);

  const handleGenerateAiCopy = async () => {
    setAiLoading(true);
    setFormError(null);
    try {
      const res = await apiRequest<{
        headline: string;
        subjectLine: string;
        message: string;
        callToAction: string;
      }>('/api/ai/campaign-copy', {
        method: 'POST',
        body: JSON.stringify({
          targetSegment: form.targetSegment,
          channel: form.channel,
          goal: form.name || undefined,
        }),
      });
      setForm((prev) => ({
        ...prev,
        name: prev.name || res.headline,
        message: `${res.message} ${res.callToAction}`,
      }));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'AI message suggestion failed.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const payload = {
        name: form.name.trim(),
        targetSegment: form.targetSegment,
        channel: form.channel,
        status: form.status,
        budget: Number(form.budget),
        discountPercent: Number(form.discountPercent) || 0,
        launchDate: form.launchDate,
        endDate: form.endDate >= form.launchDate ? form.endDate : form.launchDate,
        message: form.message.trim(),
      };
      if (editing) {
        await apiRequest(`/api/campaigns/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/api/campaigns', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setModalOpen(false);
      await load();
      onDataChanged();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save campaign.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiRequest(`/api/campaigns/${id}`, { method: 'DELETE' });
      setConfirmDeleteId(null);
      await load();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete campaign.');
    }
  };

  if (loading) return <DashboardSkeleton />;
  if (error) return <ErrorBanner message={error} onRetry={load} />;

  const totalBudget = campaigns.reduce((s, c) => s + c.budget, 0);
  const totalEstRev = campaigns.reduce((s, c) => s + c.estimatedRevenue, 0);
  const avgOpen = campaigns.length
    ? Math.round((campaigns.reduce((s, c) => s + c.estimatedOpenRate, 0) / campaigns.length) * 10) / 10
    : 0;
  const roi = totalBudget > 0 ? Math.round(((totalEstRev - totalBudget) / totalBudget) * 100) : 0;

  const gridColor = darkMode ? '#1E293B' : '#EEF0F6';
  const axisColor = darkMode ? '#94A3B8' : '#64748B';
  const tooltipBg = darkMode ? '#0F172A' : '#FFFFFF';
  const tooltipBorder = darkMode ? '#334155' : '#E2E8F0';
  const tooltipText = darkMode ? '#F8FAFC' : '#1E1B4B';

  return (
    <div className="space-y-6">
      {/* Header + Action */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#1E1B4B] dark:text-white">
            Campaign Performance &amp; Planner
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Target live K-Means segments with discount offers, AI-assisted copy, and simulated ROI estimates for demo planning.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setForm(DEFAULT_FORM);
            setFormError(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#4C1D95] hover:bg-[#3B0764] text-white text-sm font-medium whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          New Campaign
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="rounded-2xl bg-[#F3EEFC] dark:bg-[#1B1732] p-5">
          <div className="text-xs font-medium text-[#5B21B6] dark:text-purple-300">Total Campaigns</div>
          <div className="mt-1.5 font-mono text-3xl font-semibold text-[#1E1B4B] dark:text-white tabular-nums">
            {campaigns.length}
          </div>
          <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            {campaigns.filter((c) => c.status === 'Active').length} currently active
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Allocated Budget</div>
          <div className="mt-1.5 font-mono text-3xl font-semibold text-[#1E1B4B] dark:text-white tabular-nums">
            {formatCurrency(totalBudget, currency, true)}
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Estimated Revenue</div>
          <div className="mt-1.5 font-mono text-3xl font-semibold text-teal-600 dark:text-teal-400 tabular-nums">
            {formatCurrency(totalEstRev, currency, true)}
          </div>
          <div className="mt-1 text-xs text-teal-700 dark:text-teal-400 tabular-nums">
            Projected ROI {roi}%
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Avg. Open Rate</div>
          <div className="mt-1.5 font-mono text-3xl font-semibold text-[#1E1B4B] dark:text-white tabular-nums">
            {avgOpen}%
          </div>
        </div>
      </div>

      {/* Budget vs Estimated Revenue Chart */}
      {campaigns.length > 0 && (
        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6">
          <h3 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white mb-4">
            Budget vs. Estimated Revenue by Campaign
          </h3>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={campaigns.slice(0, 8)} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(s: string) => (s.length > 18 ? `${s.slice(0, 16)}…` : s)}
                />
                <YAxis
                  tick={{ fontSize: 11.5, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatCurrency(v, currency, true)}
                  width={62}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: tooltipText,
                  }}
                  formatter={(v, name) => [formatCurrency(Number(v), currency), name]}
                />
                <Bar dataKey="budget" name="Budget" fill="#6D28D9" radius={[6, 6, 0, 0]} barSize={22} />
                <Bar dataKey="estimatedRevenue" name="Est. Revenue" fill="#14B8A6" radius={[6, 6, 0, 0]} barSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Campaign Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {campaigns.map((camp) => (
          <div
            key={camp.id}
            className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-5 shadow-[0_4px_20px_rgba(30,27,75,0.04)] flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: SEGMENT_COLORS[camp.targetSegment] }}
                    />
                    <span>{camp.targetSegment}</span>
                    <span aria-hidden="true">·</span>
                    <span>{camp.channel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{camp.status}</span>
                  </div>
                  <h3 className="mt-1 font-display text-base font-bold text-[#1E1B4B] dark:text-white">
                    {camp.name}
                  </h3>
                </div>

                {confirmDeleteId === camp.id ? (
                  <div className="inline-flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleDelete(camp.id)}
                      className="px-2.5 py-1 text-xs rounded-lg bg-rose-600 text-white"
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2 py-1 text-xs rounded-lg border border-slate-300 dark:border-slate-700"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(camp);
                        setForm({
                          name: camp.name,
                          targetSegment: camp.targetSegment,
                          channel: camp.channel,
                          status: camp.status,
                          budget: String(camp.budget),
                          discountPercent: String(camp.discountPercent ?? 10),
                          launchDate: camp.launchDate,
                          endDate: camp.endDate || camp.launchDate,
                          message: camp.message,
                        });
                        setFormError(null);
                        setModalOpen(true);
                      }}
                      aria-label={`Edit ${camp.name}`}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-[#4C1D95] dark:hover:text-teal-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(camp.id)}
                      aria-label={`Delete ${camp.name}`}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {camp.message}
              </p>
            </div>

            <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-4 gap-2 text-xs">
              <div>
                <div className="text-slate-400">Audience · Offer</div>
                <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white mt-0.5">
                  {camp.audienceSize} · {camp.discountPercent ?? 0}% off
                </div>
              </div>
              <div>
                <div className="text-slate-400">ROI (Est.)</div>
                <div className="font-mono font-semibold tabular-nums text-purple-700 dark:text-purple-300 mt-0.5">
                  {camp.budget > 0 ? Math.round(((camp.estimatedRevenue - camp.budget) / camp.budget) * 100) : 0}%
                </div>
              </div>
              <div>
                <div className="text-slate-400">Sim. Revenue</div>
                <div className="font-mono font-semibold tabular-nums text-teal-700 dark:text-teal-400 mt-0.5">
                  {formatCurrency(camp.estimatedRevenue, currency)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-slate-400">
                  Duration ({durationDays(camp.launchDate, camp.endDate)}d)
                </div>
                <div className="font-mono text-slate-700 dark:text-slate-300 mt-0.5 whitespace-nowrap">
                  {formatDate(camp.launchDate).replace(/, \d{4}$/, '')} –{' '}
                  {formatDate(camp.endDate || camp.launchDate).replace(/, \d{4}$/, '')}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Create / Edit Campaign Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]">
          <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-display text-lg font-bold text-[#1E1B4B] dark:text-white">
                {editing ? 'Edit Marketing Campaign' : 'Create Marketing Campaign'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Campaign Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Weekend Loyalty Points Boost"
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Target Segment
                  </label>
                  <select
                    value={form.targetSegment}
                    onChange={(e) => setForm({ ...form, targetSegment: e.target.value as SegmentName })}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm text-slate-900 dark:text-white"
                  >
                    {SEGMENT_LIST.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Channel
                  </label>
                  <select
                    value={form.channel}
                    onChange={(e) =>
                      setForm({ ...form, channel: e.target.value as Campaign['channel'] })
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm text-slate-900 dark:text-white"
                  >
                    <option value="Email">Email</option>
                    <option value="SMS">SMS</option>
                    <option value="Push Notification">Push Notification</option>
                    <option value="Omnichannel">Omnichannel</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Budget (USD base)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={form.budget}
                    onChange={(e) => setForm({ ...form, budget: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as Campaign['status'] })
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm text-slate-900 dark:text-white"
                  >
                    <option value="Draft">Draft</option>
                    <option value="Scheduled">Scheduled</option>
                    <option value="Active">Active</option>
                    <option value="Completed">Completed</option>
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
                    value={form.discountPercent}
                    onChange={(e) => setForm({ ...form, discountPercent: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Start Date
                  </label>
                  <input
                    type="date"
                    required
                    value={form.launchDate}
                    onChange={(e) => {
                      const nextStart = e.target.value;
                      setForm((prev) => ({
                        ...prev,
                        launchDate: nextStart,
                        endDate: prev.endDate < nextStart ? nextStart : prev.endDate,
                      }));
                    }}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm font-mono text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    End Date ({durationDays(form.launchDate, form.endDate)} days)
                  </label>
                  <input
                    type="date"
                    required
                    min={form.launchDate}
                    value={form.endDate}
                    onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm font-mono text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Promotional Message *
                  </label>
                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={handleGenerateAiCopy}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5B1493] dark:text-teal-300 hover:underline disabled:opacity-60"
                  >
                    {aiLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    Suggest with AI
                  </button>
                </div>
                <textarea
                  rows={4}
                  required
                  minLength={10}
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  placeholder="Write a tailored offer message for this segment..."
                  className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm text-slate-900 dark:text-white resize-none"
                />
              </div>

              {formError && (
                <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                  {formError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#4C1D95] hover:bg-[#3B0764] disabled:opacity-60 text-white text-sm font-medium"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editing ? 'Update Campaign' : 'Launch Campaign'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
