"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, ApiClientError } from "@/lib/client-api";
import { createRequestSchema } from "@/lib/validation";
import type { RequestItem } from "@/lib/types";

export function RequestForm() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [sourceText, setSourceText] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [extractError, setExtractError] = useState("");
  const [saving, setSaving] = useState(false);
  const [extracting, setExtracting] = useState(false);

  async function saveDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const parsed = createRequestSchema.safeParse({ title, description });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      parsed.error.issues.forEach((issue) => { next[String(issue.path[0])] = issue.message; });
      setFieldErrors(next);
      return;
    }
    setFieldErrors({});
    setSaving(true);
    try {
      const request = await apiFetch<RequestItem>("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      router.push(`/dashboard/requests/${request.id}`);
      router.refresh();
    } catch (cause) {
      if (cause instanceof ApiClientError) {
        const next: Record<string, string> = {};
        cause.details?.forEach((detail) => { next[detail.field] = detail.message; });
        setFieldErrors(next);
        setError(cause.message);
      } else setError("The draft could not be saved. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  async function extractDetails() {
    setExtractError("");
    setError("");
    setExtracting(true);
    try {
      const extracted = await apiFetch<{ title: string; description: string }>("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: sourceText }),
      });
      setTitle(extracted.title);
      setDescription(extracted.description);
      setFieldErrors({});
    } catch (cause) {
      setExtractError(cause instanceof ApiClientError ? cause.message : "Extraction is unavailable. You can enter the request manually.");
    } finally {
      setExtracting(false);
    }
  }

  return (
    <div className="form-page">
      <div className="page-heading-row">
        <div><p className="eyebrow">Creator workspace</p><h1>New request</h1><p className="page-subtitle">Save a draft now and submit it when it is ready for review.</p></div>
      </div>
      <div className="form-card">
        <form onSubmit={saveDraft} noValidate>
          {error && <p className="notice notice-error" role="alert">{error}</p>}
          <div className="field-group">
            <label htmlFor="request-title">Title</label>
            <input id="request-title" name="title" value={title} maxLength={120} onChange={(event) => setTitle(event.target.value)} aria-invalid={Boolean(fieldErrors.title)} aria-describedby={fieldErrors.title ? "title-error" : undefined} />
            {fieldErrors.title && <p className="field-error" id="title-error">{fieldErrors.title}</p>}
            <span className="field-hint">3 to 120 characters</span>
          </div>
          <div className="field-group">
            <label htmlFor="request-description">Description</label>
            <textarea id="request-description" name="description" rows={7} maxLength={2000} value={description} onChange={(event) => setDescription(event.target.value)} aria-invalid={Boolean(fieldErrors.description)} aria-describedby={fieldErrors.description ? "description-error" : undefined} />
            {fieldErrors.description && <p className="field-error" id="description-error">{fieldErrors.description}</p>}
            <span className="field-hint">10 to 2,000 characters</span>
          </div>
          <div className="form-actions">
            <Link className="button button-secondary" href="/dashboard">Cancel</Link>
            <button className="button button-primary" type="submit" disabled={saving || extracting}>{saving ? "Saving…" : "Save as draft"}</button>
          </div>
        </form>

        <details className="extract-panel">
          <summary>Extract request details from a description</summary>
          <p className="extract-intro">Use Gemini to organize your notes into editable request fields. Review the result before saving.</p>
          <label htmlFor="source-text">Notes or natural-language request</label>
          <textarea id="source-text" rows={4} maxLength={4000} value={sourceText} onChange={(event) => setSourceText(event.target.value)} placeholder="Describe the request in your own words…" />
          {extractError && <p className="notice notice-error" role="alert">{extractError}</p>}
          <button className="button button-secondary" type="button" disabled={extracting || saving || sourceText.trim().length < 10} onClick={extractDetails}>{extracting ? "Extracting…" : "Extract details"}</button>
        </details>
      </div>
    </div>
  );
}
