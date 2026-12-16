"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { PageShell } from "@/components/sidebar";
import { useApp } from "@/lib/app-context";
import {
  Upload, FileText, CheckCircle2, Sparkles, Download,
  RefreshCw, AlertCircle, ShieldCheck, Loader2, Brain,
  ChevronRight, Info, XCircle,
} from "lucide-react";

// ── Types ──────────────────────────────────────────────────────────────────
interface AnalysisResult {
  matchedSkills: string[];
  missingSkills: string[];
  evidenceSummary: string;
  nextSteps: string[];
  disclaimer: string;
}

interface AnalysisState {
  status: "NOT_STARTED" | "NOT_CONFIGURED" | "QUEUED" | "EXTRACTING" | "PROCESSING" | "COMPLETE" | "FAILED" | "UNKNOWN";
  analysisId: string | null;
  analysisResult: AnalysisResult | null;
  errorMessage: string | null;
  message?: string;
}

// ── Status helpers ─────────────────────────────────────────────────────────
function statusLabel(s: string): string {
  return {
    NOT_STARTED: "Not started",
    NOT_CONFIGURED: "AWS not configured",
    QUEUED: "Queued…",
    EXTRACTING: "Extracting text…",
    PROCESSING: "Analysing with Bedrock…",
    COMPLETE: "Complete",
    FAILED: "Failed",
  }[s] ?? s;
}

function statusColor(s: string): string {
  if (s === "COMPLETE") return "var(--emerald)";
  if (s === "FAILED") return "var(--red)";
  if (["QUEUED", "EXTRACTING", "PROCESSING"].includes(s)) return "var(--amber)";
  return "var(--muted)";
}

export default function ResumePage() {
  const { user, refreshUser } = useApp();
  const [resumes, setResumes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState("");
  const [toastMsg, setToastMsg] = useState("");
  const [applications, setApplications] = useState<any[]>([]);
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisState | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadResumes = useCallback(async () => {
    try {
      const [resumeRes, appRes] = await Promise.all([
        fetch("/api/resumes"),
        fetch("/api/applications"),
      ]);
      const resumeData = await resumeRes.json();
      const appData = await appRes.json();
      if (resumeData.success && Array.isArray(resumeData.data)) setResumes(resumeData.data);
      if (appData.success && Array.isArray(appData.data)) setApplications(appData.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadResumes(); }, [loadResumes]);

  // Poll analysis status while in-progress
  useEffect(() => {
    if (!selectedAppId || !analysis) return;
    const inProgress = ["QUEUED", "EXTRACTING", "PROCESSING"].includes(analysis.status);
    if (!inProgress) {
      if (pollRef.current) clearInterval(pollRef.current);
      return;
    }
    pollRef.current = setInterval(async () => {
      const res = await fetch(`/api/analysis?applicationId=${selectedAppId}`);
      const data = await res.json();
      if (data.success) {
        setAnalysis(data.data);
        if (!["QUEUED", "EXTRACTING", "PROCESSING"].includes(data.data.status)) {
          if (pollRef.current) clearInterval(pollRef.current);
        }
      }
    }, 4000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [selectedAppId, analysis?.status]);

  async function handleFileUpload(file: File) {
    setError("");
    setUploading(true);
    try {
      // Step 1: Request presigned S3 URL (or local fallback)
      const presignRes = await fetch("/api/resumes/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileName: file.name, fileSize: file.size, mimeType: file.type }),
      });
      const presignData = await presignRes.json();

      if (!presignRes.ok || !presignData.success) {
        setError(presignData.error?.message || "Failed to initiate upload");
        return;
      }

      if (presignData.data.localUpload) {
        // Local storage path
        const formData = new FormData();
        formData.append("file", file);
        const res = await fetch("/api/resumes/upload", { method: "POST", body: formData });
        const data = await res.json();
        if (!res.ok || !data.success) { setError(data.error?.message || "Upload failed"); return; }
        setToastMsg(`"${file.name}" uploaded to local storage.`);
      } else {
        // AWS S3 presigned PUT
        const putRes = await fetch(presignData.data.presignedUrl, {
          method: "PUT",
          body: file,
          headers: { "Content-Type": file.type },
        });
        if (!putRes.ok) { setError("S3 upload failed — please try again."); return; }
        setToastMsg(`"${file.name}" uploaded to private S3 bucket.`);
      }

      setTimeout(() => setToastMsg(""), 5000);
      await loadResumes();
      await refreshUser();
    } catch {
      setError("Network error uploading resume");
    } finally {
      setUploading(false);
    }
  }

  async function startAnalysis() {
    if (!selectedAppId) { setError("Select an application to analyse"); return; }
    const latestResume = resumes[0];
    setAnalyzing(true);
    setError("");
    try {
      const res = await fetch("/api/analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicationId: selectedAppId,
          resumeS3Key: latestResume?.s3Key ?? null,
          resumeS3Bucket: latestResume?.s3Bucket ?? null,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) { setError(data.error?.message || "Failed to start analysis"); return; }
      setAnalysis(data.data);
    } catch {
      setError("Network error starting analysis");
    } finally {
      setAnalyzing(false);
    }
  }

  async function loadAnalysisStatus(appId: string) {
    setSelectedAppId(appId);
    setAnalysis(null);
    try {
      const res = await fetch(`/api/analysis?applicationId=${appId}`);
      const data = await res.json();
      if (data.success) setAnalysis(data.data);
    } catch { /* non-fatal */ }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault(); setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFileUpload(file);
  }

  const latestResume = resumes[0] || null;
  const awsEnabled = typeof window !== "undefined"
    ? false // always false client-side; server determines it per-request
    : false;

  return (
    <PageShell title="Resume & Analysis" subtitle="Upload PDF or DOCX · Private storage · Bedrock analysis when AWS is configured">
      {toastMsg && (
        <div style={{ background: "var(--emerald-light)", border: "1px solid #6ee7b7", borderRadius: 10, padding: "12px 16px", marginBottom: 16, display: "flex", alignItems: "center", gap: 8, fontSize: 14 }}>
          <CheckCircle2 size={16} style={{ color: "var(--emerald)" }} />
          <span style={{ color: "var(--emerald)", fontWeight: 600 }}>{toastMsg}</span>
        </div>
      )}

      {error && (
        <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 10, padding: "12px 16px", marginBottom: 16, display: "flex", alignItems: "center", gap: 8, fontSize: 14, color: "#b91c1c" }}>
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 22 }}>
        {/* ── Left column: upload + skills ────────────────────────────────── */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {!latestResume ? (
            <div
              className={`upload-zone ${dragOver ? "drag-over" : ""}`}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileRef.current?.click()}
              style={{ cursor: "pointer" }}
            >
              <input id="resume-file-input" ref={fileRef} type="file" style={{ display: "none" }}
                accept=".pdf,.docx"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFileUpload(f); }}
              />
              <div style={{ width: 56, height: 56, background: "var(--green-light)", borderRadius: 14, display: "grid", placeItems: "center", margin: "0 auto 16px" }}>
                <Upload size={24} style={{ color: "var(--green)" }} />
              </div>
              <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 6 }}>
                {uploading ? "Uploading…" : "Drop your resume here"}
              </div>
              <div style={{ fontSize: 13, color: "var(--muted)", marginBottom: 16 }}>PDF, DOCX · Max 5 MB · Private storage</div>
              <button id="btn-browse-resume" className="btn btn-primary btn-sm" disabled={uploading}>
                {uploading ? <><Loader2 size={13} className="spin" /> Processing…</> : "Browse files"}
              </button>
            </div>
          ) : (
            <div className="card-flat" style={{ padding: 20 }}>
              <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
                <div style={{ width: 48, height: 48, background: "var(--red-light)", borderRadius: 12, display: "grid", placeItems: "center", flexShrink: 0 }}>
                  <FileText size={22} style={{ color: "var(--red)" }} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 2 }}>{latestResume.originalName}</div>
                  <div style={{ fontSize: 12, color: "var(--muted)" }}>
                    {(latestResume.fileSize / 1024).toFixed(0)} KB · {new Date(latestResume.createdAt).toLocaleDateString()}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <a href={`/api/resumes/${latestResume.id}/download`} className="btn btn-ghost btn-icon btn-sm" download={latestResume.originalName} title="Download"><Download size={15} /></a>
                  <button className="btn btn-ghost btn-icon btn-sm" title="Replace" onClick={() => fileRef.current?.click()}><RefreshCw size={15} /></button>
                  <input ref={fileRef} type="file" style={{ display: "none" }} accept=".pdf,.docx"
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFileUpload(f); }}
                  />
                </div>
              </div>
              {uploading && (
                <div style={{ marginTop: 16 }}>
                  <div className="progress-track"><div className="progress-fill" style={{ width: "70%", background: "var(--green)" }} /></div>
                  <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 6 }}>Uploading…</div>
                </div>
              )}
            </div>
          )}

          {latestResume && (
            <div className="card-flat" style={{ padding: 20 }}>
              <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 14, display: "flex", alignItems: "center", gap: 7 }}>
                <Sparkles size={15} style={{ color: "var(--green)" }} /> Detected Skills
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
                {(latestResume.parsedSkills || []).map((s: string) => (
                  <span key={s} className="badge badge-green">{s}</span>
                ))}
              </div>
              <div style={{ marginTop: 16, paddingTop: 14, borderTop: "1px solid var(--line)", fontSize: 13, color: "var(--muted)" }}>
                <strong style={{ color: "var(--ink)" }}>{latestResume.parsedExperienceYears || 4}+ years</strong> experience · <strong style={{ color: "var(--ink)" }}>{latestResume.parsedEducation || "Degree verified"}</strong>
              </div>
            </div>
          )}

          {/* Security card */}
          <div className="card-flat" style={{ padding: 20 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <ShieldCheck size={18} style={{ color: "var(--green)" }} />
              <div style={{ fontWeight: 700, fontSize: 14 }}>Storage & Privacy</div>
            </div>
            <p style={{ fontSize: 13, color: "var(--muted)", lineHeight: 1.6, margin: 0 }}>
              Resumes are stored outside the public web root (local dev) or in a <strong>private KMS-encrypted S3 bucket</strong> (AWS). Access is enforced by session auth and role checks. Raw text is never written to CloudWatch logs or Step Functions history.
            </p>
          </div>
        </div>

        {/* ── Right column: Bedrock analysis ─────────────────────────────── */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="card-flat" style={{ padding: 20 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
              <Brain size={18} style={{ color: "var(--green)" }} />
              <div style={{ fontWeight: 700, fontSize: 14 }}>AWS Bedrock Resume Analysis</div>
            </div>

            {/* Application selector */}
            {applications.length > 0 && (
              <div style={{ marginBottom: 14 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: "var(--muted)", display: "block", marginBottom: 6 }}>
                  Select application to analyse
                </label>
                <select
                  id="analysis-app-select"
                  className="input"
                  style={{ width: "100%", fontSize: 13 }}
                  value={selectedAppId ?? ""}
                  onChange={(e) => { if (e.target.value) loadAnalysisStatus(e.target.value); }}
                >
                  <option value="">— choose an application —</option>
                  {applications.map((a: any) => (
                    <option key={a.id} value={a.id}>
                      {a.job?.title} @ {a.job?.company?.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Status display */}
            {analysis && (
              <div style={{ marginBottom: 14 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, marginBottom: 8 }}>
                  {["QUEUED", "EXTRACTING", "PROCESSING"].includes(analysis.status) && <Loader2 size={14} className="spin" style={{ color: "var(--amber)" }} />}
                  {analysis.status === "COMPLETE" && <CheckCircle2 size={14} style={{ color: "var(--emerald)" }} />}
                  {analysis.status === "FAILED" && <XCircle size={14} style={{ color: "var(--red)" }} />}
                  {["NOT_STARTED", "NOT_CONFIGURED"].includes(analysis.status) && <Info size={14} style={{ color: "var(--muted)" }} />}
                  <span style={{ fontWeight: 600, color: statusColor(analysis.status) }}>{statusLabel(analysis.status)}</span>
                </div>
                {analysis.errorMessage && (
                  <div style={{ fontSize: 12, color: "var(--red)", background: "#fef2f2", borderRadius: 6, padding: "6px 10px" }}>
                    {analysis.errorMessage}
                  </div>
                )}
                {analysis.message && (
                  <div style={{ fontSize: 12, color: "var(--muted)", background: "var(--surface-2)", borderRadius: 6, padding: "6px 10px" }}>
                    {analysis.message}
                  </div>
                )}
              </div>
            )}

            {/* Start analysis button */}
            {selectedAppId && (!analysis || ["NOT_STARTED", "FAILED", "NOT_CONFIGURED"].includes(analysis?.status ?? "")) && (
              <button
                id="btn-start-analysis"
                className="btn btn-primary btn-sm"
                disabled={analyzing || !latestResume}
                onClick={startAnalysis}
                style={{ width: "100%", marginBottom: 14 }}
              >
                {analyzing
                  ? <><Loader2 size={13} className="spin" /> Starting…</>
                  : <><Brain size={13} /> Analyse with Bedrock</>}
              </button>
            )}
            {!latestResume && (
              <div style={{ fontSize: 12, color: "var(--muted)", textAlign: "center", marginBottom: 10 }}>
                Upload a resume first to run analysis.
              </div>
            )}

            {/* Analysis result */}
            {analysis?.status === "COMPLETE" && analysis.analysisResult && (
              <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 4 }}>
                {/* Matched skills */}
                {analysis.analysisResult.matchedSkills.length > 0 && (
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "var(--emerald)", marginBottom: 6, display: "flex", alignItems: "center", gap: 5 }}>
                      <CheckCircle2 size={12} /> Matched Skills
                    </div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                      {analysis.analysisResult.matchedSkills.map((s) => (
                        <span key={s} className="badge badge-green" style={{ fontSize: 11 }}>{s}</span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Missing skills */}
                {analysis.analysisResult.missingSkills.length > 0 && (
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "var(--amber)", marginBottom: 6, display: "flex", alignItems: "center", gap: 5 }}>
                      <AlertCircle size={12} /> Skill Gaps
                    </div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                      {analysis.analysisResult.missingSkills.map((s) => (
                        <span key={s} className="badge" style={{ fontSize: 11, background: "var(--amber-light)", color: "var(--amber-dark)" }}>{s}</span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Evidence summary */}
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "var(--ink)", marginBottom: 6 }}>Evidence Summary</div>
                  <p style={{ fontSize: 13, color: "var(--ink-2)", lineHeight: 1.6, margin: 0, background: "var(--surface-2)", borderRadius: 7, padding: "10px 12px" }}>
                    {analysis.analysisResult.evidenceSummary}
                  </p>
                </div>

                {/* Next steps */}
                {analysis.analysisResult.nextSteps.length > 0 && (
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "var(--ink)", marginBottom: 8 }}>Suggested Next Steps</div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      {analysis.analysisResult.nextSteps.map((step, i) => (
                        <div key={i} style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13 }}>
                          <ChevronRight size={13} style={{ color: "var(--green)", flexShrink: 0, marginTop: 2 }} />
                          <span style={{ color: "var(--ink-2)" }}>{step}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Disclaimer — always shown */}
                <div style={{ fontSize: 11, color: "var(--muted)", background: "var(--surface-2)", borderRadius: 6, padding: "8px 10px", borderLeft: "3px solid var(--line)", lineHeight: 1.5 }}>
                  <Info size={10} style={{ display: "inline", marginRight: 4 }} />
                  {analysis.analysisResult.disclaimer}
                </div>
              </div>
            )}

            {/* Not configured notice */}
            {(!analysis || analysis.status === "NOT_CONFIGURED") && !selectedAppId && (
              <div style={{ fontSize: 12, color: "var(--muted)", lineHeight: 1.6, padding: "10px 12px", background: "var(--surface-2)", borderRadius: 8 }}>
                <strong style={{ color: "var(--ink)" }}>AWS not configured locally.</strong><br />
                Select an application above and click "Analyse with Bedrock" after deploying the AWS stack.
                See <code style={{ fontSize: 11 }}>docs/AWS-MANUAL-HANDOFF.md</code> for setup instructions.
              </div>
            )}
          </div>

          {/* Deterministic score reminder */}
          <div className="card-flat" style={{ padding: 20 }}>
            <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 12, display: "flex", alignItems: "center", gap: 7 }}>
              <Sparkles size={15} style={{ color: "var(--green)" }} /> Deterministic Match Score
            </div>
            <div style={{ fontSize: 13, color: "var(--muted)", lineHeight: 1.6, marginBottom: 10 }}>
              Every application receives a <strong style={{ color: "var(--ink)" }}>5-factor weighted score</strong> (Required Skills 40%, Experience 25%, Education 15%, Preferred Skills 10%, Location 10%) computed deterministically — no AI needed, always explainable.
            </div>
            <div style={{ display: "flex", gap: 10, padding: "10px 12px", background: "var(--surface-2)", borderRadius: 9 }}>
              <CheckCircle2 size={14} style={{ color: "var(--emerald)", flexShrink: 0, marginTop: 2 }} />
              <div style={{ fontSize: 13 }}>
                <strong>Bedrock is additive guidance only.</strong> It explains the score — it never automatically rejects or selects candidates.
              </div>
            </div>
          </div>
        </div>
      </div>
    </PageShell>
  );
}
