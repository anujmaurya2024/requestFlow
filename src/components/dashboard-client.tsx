"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { apiFetch, ApiClientError } from "@/lib/client-api";
import type { RequestItem, RequestStatus, UserRole } from "@/lib/types";
import { requestStatuses } from "@/lib/types";
import { AppShell } from "@/components/app-shell";
import { StatusBadge } from "@/components/status-badge";

const statusLabels: Record<RequestStatus, string> = {
  draft: "Draft", submitted: "Submitted", approved: "Approved", rejected: "Rejected", cancelled: "Cancelled",
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value));
}

export function DashboardClient({ role }: { role: UserRole }) {
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [filter, setFilter] = useState<RequestStatus | "all">("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiFetch<RequestItem[]>("/api/requests")
      .then((data) => { if (active) setRequests(data); })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof ApiClientError ? cause.message : "Requests could not be loaded. Check your connection and try again.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const filtered = useMemo(() => filter === "all" ? requests : requests.filter((request) => request.status === filter), [requests, filter]);
  const count = (status: RequestStatus) => requests.filter((request) => request.status === status).length;
  const filters: (RequestStatus | "all")[] = role === "creator"
    ? ["all", ...requestStatuses]
    : ["all", "submitted", "approved", "rejected"];

  return (
    <AppShell role={role}>
      <div className="page-heading-row">
        <div>
          <p className="eyebrow">{role === "creator" ? "Creator workspace" : "Review workspace"}</p>
          <h1>{role === "creator" ? "My requests" : "Requests for review"}</h1>
          <p className="page-subtitle">{role === "creator" ? "Track each request from draft through its final decision." : "Review submitted requests and check previously reviewed items."}</p>
        </div>
        {role === "creator" && <Link className="button button-primary" href="/dashboard/requests/new">New request</Link>}
      </div>

      {!loading && !error && (
        <section className="stats-grid" aria-label="Request totals">
          {role === "creator" ? <>
            <Stat label="Total requests" value={requests.length} />
            <Stat label="Drafts" value={count("draft")} />
            <Stat label="Submitted" value={count("submitted")} />
            <Stat label="Approved" value={count("approved")} />
          </> : <>
            <Stat label="Awaiting review" value={count("submitted")} />
            <Stat label="Approved" value={count("approved")} />
            <Stat label="Rejected" value={count("rejected")} />
          </>}
        </section>
      )}

      <section className="table-panel" aria-labelledby="requests-heading">
        <div className="table-panel-heading">
          <h2 id="requests-heading">{role === "creator" ? "Request history" : "Review queue"}</h2>
          <span className="muted-text">{loading ? "Loading…" : `${filtered.length} ${filtered.length === 1 ? "request" : "requests"}`}</span>
        </div>
        <div className="filter-row" aria-label="Filter requests">
          {filters.map((status) => (
            <button key={status} type="button" className={`filter-button${filter === status ? " active" : ""}`} aria-pressed={filter === status} onClick={() => setFilter(status)}>
              {status === "all" ? "All statuses" : statusLabels[status]}
            </button>
          ))}
        </div>
        {error ? <div className="empty-state notice-error" role="alert"><p>{error}</p><button className="button button-secondary" onClick={() => window.location.reload()}>Try again</button></div>
          : loading ? <div className="empty-state" role="status">Loading requests…</div>
            : filtered.length === 0 ? <div className="empty-state"><h3>{requests.length === 0 ? "No requests yet" : "No requests match this filter"}</h3><p>{role === "creator" ? "Create a request to get started." : "Submitted requests will appear here."}</p></div>
              : <div className="table-scroll"><table className="request-table">
                <thead><tr><th scope="col">Request title</th><th scope="col">Status</th><th scope="col">Created</th><th scope="col">Last updated</th><th scope="col">Action</th></tr></thead>
                <tbody>{filtered.map((request) => <tr key={request.id}>
                  <td><Link className="request-title-link" href={`/dashboard/requests/${request.id}`}>{request.title}</Link></td>
                  <td><StatusBadge status={request.status} /></td>
                  <td>{formatDate(request.createdAt)}</td>
                  <td>{formatDate(request.updatedAt)}</td>
                  <td><Link className="table-action" href={`/dashboard/requests/${request.id}`}>{role === "reviewer" && request.status === "submitted" ? "Review" : "Open"}</Link></td>
                </tr>)}</tbody>
              </table></div>}
      </section>
    </AppShell>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return <div className="stat-card"><span>{label}</span><strong>{value}</strong></div>;
}
