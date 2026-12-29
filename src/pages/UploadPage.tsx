import { useMemo, useRef, useState, type DragEvent } from 'react';
import { readSheet } from 'read-excel-file/browser';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { PageKey } from '../types';

interface UploadPageProps {
  onDataChanged: () => void;
  onNavigate: (page: PageKey) => void;
}

interface EditableRow {
  rowKey: number;
  customerId: string;
  name: string;
  email: string;
  age: string;
  gender: string;
  city: string;
  purchaseFrequency: string;
  totalSpending: string;
  firstPurchaseDate: string;
  lastPurchaseDate: string;
  productCategory: string;
}

interface RowIssue {
  rowKey: number;
  field: keyof EditableRow;
  message: string;
  severity: 'error' | 'warning';
}

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function normalizeDateStr(val: unknown): string {
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }
  if (typeof val === 'number') {
    const d = new Date(Math.round((val - 25569) * 86400 * 1000));
    if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  }
  const str = String(val ?? '').trim();
  if (!str) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  return str; // Keep invalid text so quality checker flags it
}

function isValidIsoDate(str: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const d = new Date(`${str}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === str;
}

function parseCsvMatrix(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((c) => c.length > 0)) rows.push(row);
  }
  return rows;
}

function matrixToObjects(matrix: unknown[][]): Array<Record<string, unknown>> {
  if (matrix.length < 2) return [];
  const headers = matrix[0].map((h) => String(h ?? '').trim());
  return matrix.slice(1).map((vals) => {
    const obj: Record<string, unknown> = {};
    headers.forEach((h, i) => {
      if (h) obj[h] = vals[i];
    });
    return obj;
  });
}

function validateRows(rows: EditableRow[]): RowIssue[] {
  const issues: RowIssue[] = [];
  const idCounts = new Map<string, number>();
  const emailCounts = new Map<string, number>();

  for (const r of rows) {
    if (r.customerId.trim()) {
      const k = r.customerId.trim().toLowerCase();
      idCounts.set(k, (idCounts.get(k) || 0) + 1);
    }
    if (r.email.trim()) {
      const k = r.email.trim().toLowerCase();
      emailCounts.set(k, (emailCounts.get(k) || 0) + 1);
    }
  }

  for (const r of rows) {
    if (!r.name.trim()) {
      issues.push({ rowKey: r.rowKey, field: 'name', message: 'Missing customer name', severity: 'error' });
    }
    if (r.customerId.trim() && (idCounts.get(r.customerId.trim().toLowerCase()) || 0) > 1) {
      issues.push({ rowKey: r.rowKey, field: 'customerId', message: `Duplicate ID "${r.customerId}"`, severity: 'warning' });
    }
    if (r.email.trim()) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email.trim())) {
        issues.push({ rowKey: r.rowKey, field: 'email', message: 'Invalid email format', severity: 'error' });
      } else if ((emailCounts.get(r.email.trim().toLowerCase()) || 0) > 1) {
        issues.push({ rowKey: r.rowKey, field: 'email', message: 'Duplicate email address', severity: 'warning' });
      }
    }
    const ageNum = Number(r.age);
    if (!r.age.trim() || !Number.isFinite(ageNum) || ageNum < 16 || ageNum > 110) {
      issues.push({ rowKey: r.rowKey, field: 'age', message: 'Age must be a number (16–110)', severity: 'error' });
    }
    const freqNum = Number(r.purchaseFrequency);
    if (!r.purchaseFrequency.trim() || !Number.isFinite(freqNum) || freqNum < 1) {
      issues.push({ rowKey: r.rowKey, field: 'purchaseFrequency', message: 'Frequency must be ≥ 1', severity: 'error' });
    }
    const spendClean = r.totalSpending.replace(/[^0-9.-]/g, '');
    const spendNum = Number(spendClean);
    if (!spendClean || !Number.isFinite(spendNum) || spendNum < 0) {
      issues.push({ rowKey: r.rowKey, field: 'totalSpending', message: 'Invalid spending amount', severity: 'error' });
    }
    if (!isValidIsoDate(r.lastPurchaseDate)) {
      issues.push({ rowKey: r.rowKey, field: 'lastPurchaseDate', message: 'Invalid date (use YYYY-MM-DD)', severity: 'error' });
    }
    if (r.firstPurchaseDate && !isValidIsoDate(r.firstPurchaseDate)) {
      issues.push({ rowKey: r.rowKey, field: 'firstPurchaseDate', message: 'Invalid first date (YYYY-MM-DD)', severity: 'error' });
    }
    if (!r.productCategory.trim()) {
      issues.push({ rowKey: r.rowKey, field: 'productCategory', message: 'Missing product category', severity: 'warning' });
    }
  }
  return issues;
}

export function UploadPage({ onDataChanged, onNavigate }: UploadPageProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [rows, setRows] = useState<EditableRow[]>([]);
  const [mode, setMode] = useState<'append' | 'replace'>('append');
  const [showOnlyIssues, setShowOnlyIssues] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    imported: number;
    updated: number;
    totalCustomers: number;
    silhouetteScore: number;
  } | null>(null);

  const issues = useMemo(() => validateRows(rows), [rows]);
  const errorCount = useMemo(() => issues.filter((i) => i.severity === 'error').length, [issues]);
  const warningCount = useMemo(() => issues.filter((i) => i.severity === 'warning').length, [issues]);

  const issueMap = useMemo(() => {
    const map = new Map<string, RowIssue>();
    for (const iss of issues) map.set(`${iss.rowKey}:${iss.field}`, iss);
    return map;
  }, [issues]);

  const rowHasIssue = useMemo(() => {
    const set = new Set<number>();
    for (const iss of issues) set.add(iss.rowKey);
    return set;
  }, [issues]);

  const visibleRows = useMemo(
    () => (showOnlyIssues ? rows.filter((r) => rowHasIssue.has(r.rowKey)) : rows),
    [rows, showOnlyIssues, rowHasIssue]
  );

  const handleFile = async (file: File) => {
    setError(null);
    setResult(null);
    try {
      const ext = file.name.split('.').pop()?.toLowerCase();
      if (!ext || !['csv', 'xlsx'].includes(ext)) {
        throw new Error('Unsupported file format. Please upload a .csv or .xlsx file.');
      }

      let rawRows: Array<Record<string, unknown>> = [];
      if (ext === 'csv') {
        const text = await file.text();
        rawRows = matrixToObjects(parseCsvMatrix(text));
      } else {
        const sheetRows = await readSheet(file);
        rawRows = matrixToObjects(sheetRows as unknown[][]);
      }

      if (rawRows.length === 0) throw new Error('The uploaded file appears to be empty.');

      const parsed: EditableRow[] = rawRows.map((raw, idx) => {
        const entries: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(raw)) entries[normalizeHeader(k)] = v;
        const pick = (...keys: string[]) => {
          for (const k of keys) {
            if (entries[k] !== undefined && String(entries[k]).trim() !== '') return entries[k];
          }
          return '';
        };
        const lastDate = normalizeDateStr(pick('lastpurchasedate', 'lastpurchase', 'lastorderdate', 'date'));
        const firstDate = normalizeDateStr(pick('firstpurchasedate', 'firstpurchase', 'joineddate'));
        return {
          rowKey: idx + 1,
          customerId: String(pick('customerid', 'custid', 'id') || '').trim(),
          name: String(pick('name', 'customername', 'fullname', 'customer') || '').trim(),
          email: String(pick('email', 'emailaddress') || '').trim(),
          age: String(pick('age') || '').trim(),
          gender: String(pick('gender', 'sex') || 'Unspecified').trim(),
          city: String(pick('city', 'location', 'region') || 'Mumbai').trim(),
          purchaseFrequency: String(
            pick('purchasefrequency', 'frequency', 'orders', 'ordercount', 'purchases') || ''
          ).trim(),
          totalSpending: String(
            pick('totalspending', 'spending', 'totalspend', 'revenue', 'monetary', 'amount') || ''
          ).replace(/[^0-9.-]/g, ''),
          firstPurchaseDate: firstDate || lastDate,
          lastPurchaseDate: lastDate,
          productCategory: String(
            pick('productcategory', 'category', 'preferredcategory', 'department') || ''
          ).trim(),
        };
      });

      setFileName(file.name);
      setRows(parsed);

      const foundIssues = validateRows(parsed);
      const foundErrors = foundIssues.filter((i) => i.severity === 'error').length;
      if (foundErrors > 0) {
        apiRequest('/api/notifications/event', {
          method: 'POST',
          body: JSON.stringify({
            type: 'dataset_failed',
            title: 'Dataset Validation Warnings',
            message: `${file.name} has ${foundErrors} error(s) requiring review before import.`,
          }),
        }).catch(() => {});
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to parse file.';
      setError(msg);
      setRows([]);
      setFileName(null);
      apiRequest('/api/notifications/event', {
        method: 'POST',
        body: JSON.stringify({
          type: 'dataset_failed',
          title: 'Dataset Upload Failed',
          message: `${file.name}: ${msg}`,
        }),
      }).catch(() => {});
    }
  };

  const updateCell = (rowKey: number, field: keyof EditableRow, value: string) => {
    setRows((prev) => prev.map((r) => (r.rowKey === rowKey ? { ...r, [field]: value } : r)));
  };

  const removeRow = (rowKey: number) => {
    setRows((prev) => prev.filter((r) => r.rowKey !== rowKey));
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const handleImport = async () => {
    if (rows.length === 0) return;
    if (errorCount > 0) {
      setError(`Please fix or remove the ${errorCount} validation error(s) highlighted in red before importing.`);
      setShowOnlyIssues(true);
      apiRequest('/api/notifications/event', {
        method: 'POST',
        body: JSON.stringify({
          type: 'dataset_failed',
          title: 'Import Blocked by Validation',
          message: `Resolve ${errorCount} data quality error(s) in ${fileName || 'uploaded dataset'} before importing.`,
        }),
      }).catch(() => {});
      return;
    }

    setUploading(true);
    setError(null);
    try {
      const payloadRows = rows.map((r) => ({
        customerId: r.customerId.trim() || undefined,
        name: r.name.trim(),
        email: r.email.trim(),
        age: Math.round(Number(r.age)),
        gender: r.gender || 'Unspecified',
        city: r.city || 'Mumbai',
        purchaseFrequency: Math.round(Number(r.purchaseFrequency)),
        totalSpending: Number(r.totalSpending),
        firstPurchaseDate: r.firstPurchaseDate || r.lastPurchaseDate,
        lastPurchaseDate: r.lastPurchaseDate,
        productCategory: r.productCategory.trim() || 'Apparel',
      }));

      const res = await apiRequest<{
        imported: number;
        updated: number;
        totalCustomers: number;
        segmentation: { silhouetteScore: number };
      }>('/api/customers/bulk', {
        method: 'POST',
        body: JSON.stringify({ mode, records: payloadRows }),
      });

      setResult({
        imported: res.imported,
        updated: res.updated,
        totalCustomers: res.totalCustomers,
        silhouetteScore: res.segmentation.silhouetteScore,
      });
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bulk import failed.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6 shadow-[0_4px_20px_rgba(30,27,75,0.04)]">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-lg font-bold text-[#1E1B4B] dark:text-white">
              Dataset Upload &amp; Quality Checker
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Upload CSV or Excel files. Preview records, catch missing values, duplicates, invalid dates, or bad numbers, and edit cells inline before importing.
            </p>
          </div>
          <a
            href="/api/customers/sample-csv"
            download
            className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#F3EEFC] dark:bg-purple-950/60 text-[#4C1D95] dark:text-purple-200 hover:bg-purple-200/80 dark:hover:bg-purple-900/60 text-sm font-medium transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Download Sample CSV
          </a>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() => inputRef.current?.click()}
          className={`rounded-2xl border-2 border-dashed p-9 text-center cursor-pointer transition-colors ${
            dragging
              ? 'border-[#5B1493] bg-[#F3EEFC]/70 dark:bg-purple-950/30'
              : 'border-slate-300 dark:border-slate-700 hover:border-[#6D28D9] dark:hover:border-purple-500 bg-slate-50/60 dark:bg-slate-900/30'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".csv,.xlsx"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file);
            }}
          />
          <div className="w-12 h-12 rounded-2xl bg-[#F3EEFC] dark:bg-purple-950/70 text-[#5B1493] dark:text-teal-300 flex items-center justify-center mx-auto mb-3">
            {fileName ? <FileSpreadsheet className="w-6 h-6" /> : <Upload className="w-6 h-6" />}
          </div>
          <div className="font-display font-semibold text-slate-900 dark:text-white">
            {fileName ? fileName : 'Drop your CSV or Excel file here, or click to browse'}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
            Columns: Customer ID, Name, Email, Age, Purchase Frequency, Total Spending, First Purchase Date, Last Purchase Date, Product Category
          </div>
        </div>

        {error && (
          <div role="alert" className="mt-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        {result && (
          <div className="mt-5 rounded-xl bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
              <div className="text-sm text-teal-950 dark:text-teal-100">
                <div className="font-semibold">Dataset imported, clustered, and churn risk updated</div>
                <div className="text-xs text-teal-800 dark:text-teal-300 mt-0.5 tabular-nums">
                  {result.imported} added · {result.updated} updated · {result.totalCustomers} total records · Silhouette {result.silhouetteScore.toFixed(3)}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('segmentation')}
              className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium whitespace-nowrap shrink-0"
            >
              View Segments
            </button>
          </div>
        )}

        {rows.length > 0 && (
          <div className="mt-6 space-y-4">
            {/* Quality Checker Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-3.5 flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-500">Rows Detected</div>
                  <div className="font-mono text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                    {rows.length}
                  </div>
                </div>
                <FileSpreadsheet className="w-5 h-5 text-indigo-500" />
              </div>
              <div className={`rounded-xl border p-3.5 flex items-center justify-between ${errorCount > 0 ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800' : 'bg-teal-50 dark:bg-teal-950/30 border-teal-200 dark:border-teal-800'}`}>
                <div>
                  <div className={`text-xs ${errorCount > 0 ? 'text-rose-700 dark:text-rose-300' : 'text-teal-700 dark:text-teal-300'}`}>
                    Blocking Errors
                  </div>
                  <div className={`font-mono text-xl font-bold tabular-nums ${errorCount > 0 ? 'text-rose-700 dark:text-rose-300' : 'text-teal-700 dark:text-teal-300'}`}>
                    {errorCount}
                  </div>
                </div>
                {errorCount > 0 ? (
                  <ShieldAlert className="w-5 h-5 text-rose-600" />
                ) : (
                  <CheckCircle2 className="w-5 h-5 text-teal-600" />
                )}
              </div>
              <div className={`rounded-xl border p-3.5 flex items-center justify-between ${warningCount > 0 ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800' : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'}`}>
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Duplicates / Warnings</div>
                  <div className={`font-mono text-xl font-bold tabular-nums ${warningCount > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-slate-700 dark:text-slate-300'}`}>
                    {warningCount}
                  </div>
                </div>
                <AlertTriangle className={`w-5 h-5 ${warningCount > 0 ? 'text-amber-600' : 'text-slate-400'}`} />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showOnlyIssues}
                  onChange={(e) => setShowOnlyIssues(e.target.checked)}
                  className="rounded border-slate-300 text-purple-700"
                />
                Show only rows with errors/warnings ({rowHasIssue.size})
              </label>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium">
                  <button
                    type="button"
                    onClick={() => setMode('append')}
                    className={`px-3 py-1.5 rounded-md transition-colors ${
                      mode === 'append'
                        ? 'bg-white dark:bg-[#131A2A] text-[#4C1D95] dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Append / Update
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('replace')}
                    className={`px-3 py-1.5 rounded-md transition-colors ${
                      mode === 'replace'
                        ? 'bg-white dark:bg-[#131A2A] text-[#4C1D95] dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Replace Dataset
                  </button>
                </div>

                <button
                  type="button"
                  disabled={uploading || errorCount > 0}
                  onClick={handleImport}
                  className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#4C1D95] hover:bg-[#3B0764] disabled:opacity-50 text-white text-sm font-medium whitespace-nowrap"
                >
                  {uploading && <Loader2 className="w-4 h-4 animate-spin" />}
                  Import &amp; Run K-Means
                </button>
              </div>
            </div>

            {issues.length > 0 && (
              <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/70 p-3 text-xs space-y-1 max-h-32 overflow-y-auto">
                {issues.slice(0, 12).map((iss, idx) => (
                  <div key={idx} className={iss.severity === 'error' ? 'text-rose-700 dark:text-rose-300' : 'text-amber-800 dark:text-amber-300'}>
                    <strong>Row {iss.rowKey}</strong> ({iss.field}): {iss.message}
                  </div>
                ))}
                {issues.length > 12 && (
                  <div className="text-slate-500">…and {issues.length - 12} more validation message(s). Edit cells inline below to resolve.</div>
                )}
              </div>
            )}

            {/* Inline Editable Preview Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-400">
                  <tr>
                    <th className="py-2.5 px-2 font-medium">#</th>
                    <th className="py-2.5 px-2 font-medium">Customer ID</th>
                    <th className="py-2.5 px-2 font-medium">Name</th>
                    <th className="py-2.5 px-2 font-medium">Email</th>
                    <th className="py-2.5 px-2 font-medium">Age</th>
                    <th className="py-2.5 px-2 font-medium">Freq</th>
                    <th className="py-2.5 px-2 font-medium">Spending</th>
                    <th className="py-2.5 px-2 font-medium">Last Purchase</th>
                    <th className="py-2.5 px-2 font-medium">Category</th>
                    <th className="py-2.5 px-2 font-medium text-right">Drop</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {visibleRows.slice(0, 30).map((r) => {
                    const cellClass = (field: keyof EditableRow) => {
                      const iss = issueMap.get(`${r.rowKey}:${field}`);
                      return `w-full px-2 py-1 rounded border text-xs bg-white dark:bg-slate-900 ${
                        iss?.severity === 'error'
                          ? 'border-rose-500 ring-1 ring-rose-400/50 text-rose-700 dark:text-rose-200'
                          : iss?.severity === 'warning'
                          ? 'border-amber-400 text-amber-800 dark:text-amber-200'
                          : 'border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white'
                      }`;
                    };

                    return (
                      <tr key={r.rowKey}>
                        <td className="py-1.5 px-2 font-mono text-slate-400">{r.rowKey}</td>
                        <td className="py-1.5 px-2 min-w-[95px]">
                          <input
                            value={r.customerId}
                            onChange={(e) => updateCell(r.rowKey, 'customerId', e.target.value)}
                            className={cellClass('customerId')}
                            placeholder="Auto"
                          />
                        </td>
                        <td className="py-1.5 px-2 min-w-[130px]">
                          <input
                            value={r.name}
                            onChange={(e) => updateCell(r.rowKey, 'name', e.target.value)}
                            className={cellClass('name')}
                          />
                        </td>
                        <td className="py-1.5 px-2 min-w-[160px]">
                          <input
                            value={r.email}
                            onChange={(e) => updateCell(r.rowKey, 'email', e.target.value)}
                            className={cellClass('email')}
                          />
                        </td>
                        <td className="py-1.5 px-2 min-w-[60px]">
                          <input
                            value={r.age}
                            onChange={(e) => updateCell(r.rowKey, 'age', e.target.value)}
                            className={cellClass('age')}
                          />
                        </td>
                        <td className="py-1.5 px-2 min-w-[60px]">
                          <input
                            value={r.purchaseFrequency}
                            onChange={(e) => updateCell(r.rowKey, 'purchaseFrequency', e.target.value)}
                            className={cellClass('purchaseFrequency')}
                          />
                        </td>
                        <td className="py-1.5 px-2 min-w-[85px]">
                          <input
                            value={r.totalSpending}
                            onChange={(e) => updateCell(r.rowKey, 'totalSpending', e.target.value)}
                            className={cellClass('totalSpending')}
                          />
                        </td>
                        <td className="py-1.5 px-2 min-w-[115px]">
                          <input
                            value={r.lastPurchaseDate}
                            onChange={(e) => updateCell(r.rowKey, 'lastPurchaseDate', e.target.value)}
                            className={cellClass('lastPurchaseDate')}
                            placeholder="YYYY-MM-DD"
                          />
                        </td>
                        <td className="py-1.5 px-2 min-w-[115px]">
                          <input
                            value={r.productCategory}
                            onChange={(e) => updateCell(r.rowKey, 'productCategory', e.target.value)}
                            className={cellClass('productCategory')}
                          />
                        </td>
                        <td className="py-1.5 px-2 text-right">
                          <button
                            type="button"
                            onClick={() => removeRow(r.rowKey)}
                            aria-label={`Remove row ${r.rowKey}`}
                            className="p-1 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {visibleRows.length > 30 && (
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Showing first 30 of {visibleRows.length} rows for inline editing.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
