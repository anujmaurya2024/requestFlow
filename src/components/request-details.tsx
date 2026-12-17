"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch, ApiClientError } from "@/lib/client-api";
import type { RequestItem, TransitionAction, UserRole } from "@/lib/types";
import { StatusBadge } from "@/components/status-badge";

const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const actionLabels: Record<TransitionAction, string> = {
  submit: "Submit for review",
  approve: "Approve request",
  reject: "Reject request",
  cancel: "Cancel request",
};

function availableActions(request: RequestItem, role: UserRole): TransitionAction[] {
  if (role === "creator") {
    if (request.status === "draft") return ["submit", "cancel"];
    if (request.status === "submitted" || request.status === "rejected") return ["cancel"];
    return [];
  }
  return request.status === "submitted" ? ["approve", "reject"] : [];
}

export function RequestDetails({ id, role }: { id: string; role: UserRole }) {
  const [request, setRequest] = useState<RequestItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<TransitionAction | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    apiFetch<RequestItem>(`/api/requests/${encodeURIComponent(id)}`)
      .then((data) => { if (active) setRequest(data); })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof ApiClientError ? cause.message : "The request could not be loaded. Check your connection and try again.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  const actions = request ? availableActions(request, role) : [];

  async function runAction(action: TransitionAction) {
    const confirmation = action === "approve" ? "Approve this request?" : action === "reject" ? "Reject this request?" : action === "cancel" ? "Cancel this request? This cannot be undone." : "Submit this request for review?";
    if (!window.confirm(confirmation)) return;
    setBusyAction(action);
    setError("");
    setNotice("");
    try {
      const updated = await apiFetch<RequestItem>(`/api/requests/${encodeURIComponent(id)}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      setRequest(updated);
      setNotice(`${actionLabels[action]} completed.`);
    } catch (cause) {
      setError(cause instanceof ApiClientError ? cause.message : "The request could not be updated. Refresh and try again.");
    } finally {
      setBusyAction(null);
    }
  }

  if (loading) return <section className="detail-card" role="status">Loading request…</section>;
  if (error && !request) return <section className="detail-card"><div className="notice notice-error" role="alert">{error}</div><Link className="button button-secondary" href="/dashboard">Back to requests</Link></section>;
  if (!request) return <section className="detail-card"><h1>Request unavailable</h1><p>This request could not be found.</p><Link className="button button-secondary" href="/dashboard">Back to requests</Link></section>;

  return (
    <div className="detail-page">
      <p className="eyebrow">{role === "creator" ? "My request" : "Review request"}</p>
      <div className="detail-heading">
        <div><h1>{request.title}</h1><StatusBadge status={request.status} /></div>
        <Link className="button button-secondary" href="/dashboard">Back to requests</Link>
      </div>
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      {notice && <p className="notice notice-success" role="status">{notice}</p>}
      <section className="detail-card" aria-labelledby="description-heading">
        <h2 id="description-heading">Description</h2>
        <p className="request-description">{request.description}</p>
      </section>
      <section className="detail-card" aria-labelledby="details-heading">
        <h2 id="details-heading">Request information</h2>
        <dl className="details-grid">
          <div><dt>Created</dt><dd>{dateTime.format(new Date(request.createdAt))}</dd></div>
          <div><dt>Last updated</dt><dd>{dateTime.format(new Date(request.updatedAt))}</dd></div>
          {role === "reviewer" && <div><dt>Creator reference</dt><dd>{request.createdBy.slice(0, 8)}</dd></div>}
        </dl>
      </section>
      {actions.length > 0 && <section className="workflow-actions" aria-label="Available actions">
        <h2>Next step</h2>
        <div className="form-actions">
          {actions.map((action) => <button key={action} type="button" className={`button ${action === "approve" || action === "submit" ? "button-primary" : "button-secondary"}`} onClick={() => runAction(action)} disabled={busyAction !== null}>
            {busyAction === action ? "Updating…" : actionLabels[action]}
          </button>)}
        </div>
      </section>}
    </div>
  );
}
