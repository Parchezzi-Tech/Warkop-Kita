"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Code2,
  Loader2,
  RefreshCw,
  Search,
  Terminal,
} from "lucide-react";
import { AUDIT_ACTION_META } from "@/lib/audit";

interface SystemLogRow {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  metadata: Record<string, unknown> | null;
  actorId: string | null;
  actorName: string;
  createdAt: string;
}

const SYSTEM_FILTERS = [
  { key: "SYSTEM", label: "System, Auth & CMS" },
  { key: "AUTH", label: "Auth & RBAC" },
  { key: "CMS_CONFIG", label: "CMS & Config" },
  { key: "ALL_RAW", label: "All Events (Raw DB)" },
];

function formatIsoTimestamp(input: string): string {
  const d = new Date(input);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export default function AdminSystemLogsPage() {
  const [groupFilter, setGroupFilter] = useState("SYSTEM");
  const [search, setSearch] = useState("");
  const [logs, setLogs] = useState<SystemLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const loadLogs = useCallback(
    async (silent = false) => {
      if (!silent) setRefreshing(true);
      try {
        const params = new URLSearchParams({
          scope: "system",
          group: groupFilter,
          limit: "200",
        });
        const res = await fetch(`/api/admin/audit?${params.toString()}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (!res.ok)
          throw new Error(data.error || "Failed to fetch system logs.");
        setLogs(data.logs || []);
        setError(null);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to fetch system logs."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [groupFilter]
  );

  useEffect(() => {
    setLoading(true);
    loadLogs(true);
  }, [loadLogs]);

  useEffect(() => {
    const timer = setInterval(() => loadLogs(true), 10000);
    return () => clearInterval(timer);
  }, [loadLogs]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (log) =>
        log.action.toLowerCase().includes(q) ||
        log.entityType.toLowerCase().includes(q) ||
        (log.entityId || "").toLowerCase().includes(q) ||
        log.actorName.toLowerCase().includes(q) ||
        log.summary.toLowerCase().includes(q)
    );
  }, [logs, search]);

  function togglePayload(id: string) {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight text-fg">
              Log Sistem & Audit Teknis
            </h1>
            <span className="rounded border border-line bg-surface-elevated px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-fg-muted">
              ADMIN ONLY
            </span>
          </div>
          <p className="mt-0.5 text-sm text-fg-secondary">
            Inspeksi event teknis: autentikasi JWT/login, mutasi CMS &amp;
            StoreSetting, perubahan RBAC akun, entity ID, serta metadata JSON
            mentah dari database.
          </p>
        </div>
        <button
          type="button"
          onClick={() => loadLogs(false)}
          disabled={refreshing}
          className="admin-btn-secondary self-start sm:self-auto"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
          />
          <span>Sync Logs</span>
        </button>
      </div>

      {/* Filter Tabs + Quick Query */}
      <div className="flex flex-col gap-3 border-b border-line pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1.5 overflow-x-auto">
          {SYSTEM_FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setGroupFilter(f.key)}
              className={`shrink-0 rounded-md px-3 py-1.5 font-mono text-[11px] font-medium transition-colors ${
                groupFilter === f.key
                  ? "bg-fg text-canvas"
                  : "text-fg-secondary hover:bg-surface-elevated hover:text-fg"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-fg-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter action, entityId, actor..."
            className="admin-input py-1.5 pl-8 font-mono text-xs"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-rose-500/30 bg-rose-500/10 px-4 py-3 font-mono text-xs text-rose-300">
          [ERR] {error}
        </div>
      )}

      {loading ? (
        <div className="admin-panel flex min-h-[260px] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-fg-secondary" />
        </div>
      ) : filteredLogs.length === 0 ? (
        <div className="admin-panel flex min-h-[240px] flex-col items-center justify-center p-8 text-center">
          <Terminal className="h-7 w-7 text-fg-muted" />
          <p className="mt-2.5 text-sm font-medium text-fg">
            No matching system audit records
          </p>
          <p className="mt-1 font-mono text-xs text-fg-muted">
            scope=system · group={groupFilter} · rows=0
          </p>
        </div>
      ) : (
        <div className="admin-panel overflow-hidden">
          {/* Mobile Technical Log Feed */}
          <div className="divide-y divide-line md:hidden">
            {filteredLogs.map((log) => {
              const meta = AUDIT_ACTION_META[log.action];
              const hasMetadata =
                log.metadata && Object.keys(log.metadata).length > 0;
              const isExpanded = !!expandedIds[log.id];

              return (
                <div key={log.id} className="space-y-2 p-3.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded border border-line bg-surface-elevated px-2 py-0.5 font-mono text-[11px] text-fg">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${meta?.dotClass || "bg-zinc-400"}`}
                      />
                      {log.action}
                    </span>
                    <span className="font-mono text-[10px] text-fg-muted">
                      {formatIsoTimestamp(log.createdAt)}
                    </span>
                  </div>
                  <p className="text-fg-secondary">{log.summary}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono text-fg-muted">
                      {log.entityType}
                      {log.entityId ? `#${log.entityId.slice(0, 8)}` : ""} ·{" "}
                      {log.actorName}
                    </span>
                    {hasMetadata && (
                      <button
                        type="button"
                        onClick={() => togglePayload(log.id)}
                        className="inline-flex items-center gap-1 rounded border border-line bg-surface-elevated px-2 py-0.5 font-mono text-[10px] text-fg-secondary"
                      >
                        <Code2 className="h-3 w-3" />
                        <span>JSON</span>
                      </button>
                    )}
                  </div>
                  {hasMetadata && isExpanded && (
                    <pre className="overflow-x-auto rounded-md border border-line bg-canvas p-2.5 font-mono text-[10px] leading-relaxed text-emerald-300/90">
                      {JSON.stringify(log.metadata, null, 2)}
                    </pre>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop Technical Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-canvas/60 font-mono text-[11px] font-medium uppercase tracking-wider text-fg-muted">
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Action Enum</th>
                  <th className="px-4 py-3">Entity Target</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Event Detail &amp; Metadata</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredLogs.map((log) => {
                  const meta = AUDIT_ACTION_META[log.action];
                  const hasMetadata =
                    log.metadata && Object.keys(log.metadata).length > 0;
                  const isExpanded = !!expandedIds[log.id];

                  return (
                    <React.Fragment key={log.id}>
                      <tr className="align-top transition-colors hover:bg-surface-elevated/40">
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] tabular-nums text-fg-muted">
                          {formatIsoTimestamp(log.createdAt)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span className="inline-flex items-center gap-1.5 rounded border border-line bg-surface-elevated px-2 py-0.5 font-mono text-[11px] text-fg">
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${meta?.dotClass || "bg-zinc-400"}`}
                            />
                            {log.action}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-fg-secondary">
                          <span className="text-fg">{log.entityType}</span>
                          {log.entityId && (
                            <span className="text-fg-muted">
                              #
                              {log.entityId.length > 12
                                ? `${log.entityId.slice(0, 10)}…`
                                : log.entityId}
                            </span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <p className="font-medium text-fg">{log.actorName}</p>
                          {log.actorId && (
                            <p className="font-mono text-[10px] text-fg-muted">
                              uid:{log.actorId.slice(0, 10)}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-start justify-between gap-3">
                            <span className="text-fg-secondary">
                              {log.summary}
                            </span>
                            {hasMetadata && (
                              <button
                                type="button"
                                onClick={() => togglePayload(log.id)}
                                className="inline-flex shrink-0 items-center gap-1 rounded border border-line bg-surface-elevated px-2 py-0.5 font-mono text-[10px] text-fg-secondary hover:border-line-strong hover:text-fg"
                              >
                                <Code2 className="h-3 w-3" />
                                <span>JSON</span>
                                {isExpanded ? (
                                  <ChevronDown className="h-3 w-3" />
                                ) : (
                                  <ChevronRight className="h-3 w-3" />
                                )}
                              </button>
                            )}
                          </div>
                          {hasMetadata && isExpanded && (
                            <pre className="mt-2 overflow-x-auto rounded-md border border-line bg-canvas p-2.5 font-mono text-[11px] leading-relaxed text-emerald-300/90">
                              {JSON.stringify(log.metadata, null, 2)}
                            </pre>
                          )}
                        </td>
                      </tr>
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
