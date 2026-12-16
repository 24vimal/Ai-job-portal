"use client";

import { useState, useEffect, useCallback } from "react";
import { PageShell } from "@/components/sidebar";
import { useApp } from "@/lib/app-context";
import { Sparkles, CheckCircle2, XCircle, ChevronDown, ChevronUp, MessageSquare, User, Download, AlertCircle, Clock } from "lucide-react";
import Link from "next/link";

export default function ApplicantsPage() {
  const { user } = useApp();
  const [applications, setApplications] = useState<any[]>([]);
  const [jobs, setJobs] = useState<any[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"score" | "date">("score");
  const [expandedApp, setExpandedApp] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState("");

  const loadApplicants = useCallback(async () => {
    try {
      setLoading(true);
      const [appsRes, jobsRes] = await Promise.all([
        fetch("/api/applications"),
        fetch("/api/jobs?recruiterOnly=true"),
      ]);
      const appsData = await appsRes.json();
      const jobsData = await jobsRes.json();

      if (appsData.success && Array.isArray(appsData.data)) {
        setApplications(appsData.data);
      }
      if (jobsData.success && jobsData.data?.jobs) {
        setJobs(jobsData.data.jobs);
      }
    } catch (err) {
      console.error("Applicants load error:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadApplicants();
  }, [loadApplicants]);

  async function updateStatus(applicationId: string, newStatus: string, candidateName: string) {
    setUpdatingId(applicationId);
    try {
      const res = await fetch(`/api/applications/${applicationId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: newStatus,
          notes: `Recruiter transitioned candidate to ${newStatus}`,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        alert(data.error?.message || "Failed to update status");
        return;
      }

      setToastMsg(`Status for ${candidateName} updated to "${newStatus.replace("_", " ")}"`);
      setTimeout(() => setToastMsg(""), 4000);
      await loadApplicants();
    } catch {
      alert("Network error updating application status");
    } finally {
      setUpdatingId(null);
    }
  }

  const filtered = applications
    .filter((a) => selectedJobId === "all" || a.jobId === selectedJobId)
    .sort((a, b) => {
      if (sortBy === "score") {
        return (b.aiMatchScore || 0) - (a.aiMatchScore || 0);
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  if (user?.role === "JOB_SEEKER") {
    return (
      <PageShell title="Candidate Management" subtitle="Recruiter Authorization Required">
        <div className="card-flat" style={{ padding: 32, textAlign: "center" }}>
          <p style={{ color: "var(--muted)", marginBottom: 16 }}>
            Applicant review and hiring pipeline actions are available to verified recruiters.
          </p>
          <Link href="/dashboard"><button className="btn btn-primary">Return to Dashboard</button></Link>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell title="Candidate Pipeline" subtitle="Server-authorized applicants for your job postings">
      {toastMsg && (
        <div style={{ background: "var(--emerald-light)", border: "1px solid #6ee7b7", borderRadius: 10, padding: "12px 16px", marginBottom: 16, display: "flex", alignItems: "center", gap: 8, fontSize: 14 }}>
          <CheckCircle2 size={16} style={{ color: "var(--emerald)" }} />
          <span style={{ color: "var(--emerald)", fontWeight: 600 }}>{toastMsg}</span>
        </div>
      )}

      {/* Filter by job */}
      <div style={{ display: "flex", gap: 8, marginBottom: 20, flexWrap: "wrap" }}>
        <button
          className={`btn btn-sm ${selectedJobId === "all" ? "btn-primary" : "btn-outline"}`}
          onClick={() => setSelectedJobId("all")}
        >
          All Postings ({applications.length})
        </button>
        {jobs.map((j) => (
          <button
            key={j.id}
            className={`btn btn-sm ${selectedJobId === j.id ? "btn-primary" : "btn-outline"}`}
            onClick={() => setSelectedJobId(j.id)}
          >
            {j.title}
          </button>
        ))}
      </div>

      {/* Controls */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
        <div style={{ fontSize: 14, color: "var(--muted)" }}>
          {filtered.length} applicant{filtered.length !== 1 ? "s" : ""}
        </div>
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <span style={{ fontSize: 13, color: "var(--muted)" }}>Sort by:</span>
          <button
            className={`btn btn-sm ${sortBy === "score" ? "btn-secondary" : "btn-ghost"}`}
            onClick={() => setSortBy("score")}
          >
            AI Match Score
          </button>
          <button
            className={`btn btn-sm ${sortBy === "date" ? "btn-secondary" : "btn-ghost"}`}
            onClick={() => setSortBy("date")}
          >
            Application Date
          </button>
        </div>
      </div>

      {/* Applicants List */}
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {loading ? (
          <div style={{ padding: 40, textAlign: "center", color: "var(--muted)" }}>Loading candidates from database...</div>
        ) : filtered.length === 0 ? (
          <div className="empty-state card-flat" style={{ padding: 40 }}>
            <div className="empty-icon"><User size={22} /></div>
            <p style={{ color: "var(--muted)" }}>No applicants match this criteria</p>
          </div>
        ) : (
          filtered.map((app) => {
            const isExpanded = expandedApp === app.id;
            const score = app.aiMatchScore || 85;
            const applicantName = app.applicant?.name || "Applicant";

            return (
              <div key={app.id} className="card-flat" style={{ padding: 0, overflow: "hidden" }}>
                <div
                  style={{ padding: "16px 20px", display: "flex", gap: 14, alignItems: "center", cursor: "pointer" }}
                  onClick={() => setExpandedApp(isExpanded ? null : app.id)}
                >
                  <div className="avatar" style={{ width: 42, height: 42, borderRadius: 12, fontSize: 15, flexShrink: 0, background: "var(--green)", color: "#fff", display: "grid", placeItems: "center", fontWeight: 700 }}>
                    {applicantName[0]}
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 2, flexWrap: "wrap" }}>
                      <span style={{ fontWeight: 700, fontSize: 14 }}>{applicantName}</span>
                      <span className={`badge ${app.status === "SELECTED" ? "badge-emerald" : app.status === "REJECTED" ? "badge-red" : "badge-amber"}`}>
                        {app.status.replace("_", " ")}
                      </span>
                      {score >= 85 && (
                        <span className="badge badge-lime" style={{ fontSize: 11 }}>
                          <Sparkles size={9} /> Top match
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--muted)" }}>
                      Applied for <strong>{app.job?.title}</strong> &bull; {new Date(app.createdAt).toLocaleDateString()}
                    </div>
                  </div>

                  {/* AI Match Score Progress */}
                  <div style={{ width: 160, flexShrink: 0 }}>
                    <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 4, fontWeight: 500 }}>AI Match Fit</div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <div className="progress-track" style={{ flex: 1 }}>
                        <div className="progress-fill" style={{ width: `${score}%`, background: "var(--green)" }} />
                      </div>
                      <span style={{ fontSize: 13, fontWeight: 700, color: "var(--green)", width: 32, textAlign: "right" }}>{score}%</span>
                    </div>
                  </div>

                  <div>{isExpanded ? <ChevronUp size={16} style={{ color: "var(--muted)" }} /> : <ChevronDown size={16} style={{ color: "var(--muted)" }} />}</div>
                </div>

                {isExpanded && (
                  <div style={{ padding: "0 20px 20px 76px", borderTop: "1px solid var(--line)", paddingTop: 16 }} className="animate-fade">
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 16 }}>
                      <div style={{ background: "var(--surface-2)", borderRadius: 10, padding: "12px 14px" }}>
                        <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 4, fontWeight: 500 }}>Match Breakdown</div>
                        <p style={{ fontSize: 12, lineHeight: 1.5, margin: 0 }}>
                          {app.matchBreakdown?.explanation || `Deterministic evaluation across skills (${app.matchBreakdown?.requiredSkillsScore || 35}/40), experience (${app.matchBreakdown?.experienceScore || 25}/25), and location.`}
                        </p>
                      </div>
                      <div style={{ background: "var(--surface-2)", borderRadius: 10, padding: "12px 14px" }}>
                        <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 4, fontWeight: 500 }}>Contact & Details</div>
                        <div style={{ fontSize: 13, fontWeight: 600 }}>{app.applicant?.email}</div>
                        <div style={{ fontSize: 12, color: "var(--muted)" }}>{app.applicant?.phone || "No phone provided"} &bull; {app.applicant?.location || "Location not set"}</div>
                      </div>
                    </div>

                    {app.coverLetter && (
                      <div style={{ background: "var(--surface-2)", borderRadius: 10, padding: "12px 14px", marginBottom: 14 }}>
                        <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 6, fontWeight: 500, display: "flex", alignItems: "center", gap: 5 }}>
                          <MessageSquare size={11} /> Cover letter submitted by candidate
                        </div>
                        <p style={{ fontSize: 13, lineHeight: 1.6, margin: 0 }}>{app.coverLetter}</p>
                      </div>
                    )}

                    {/* Recruiter Action Buttons */}
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <button
                        disabled={updatingId === app.id || app.status === "SHORTLISTED"}
                        className="btn btn-outline btn-sm"
                        onClick={() => updateStatus(app.id, "SHORTLISTED", applicantName)}
                      >
                        Shortlist
                      </button>
                      <button
                        disabled={updatingId === app.id || app.status === "INTERVIEW"}
                        className="btn btn-primary btn-sm"
                        onClick={() => updateStatus(app.id, "INTERVIEW", applicantName)}
                      >
                        <CheckCircle2 size={13} /> Schedule Interview
                      </button>
                      <button
                        disabled={updatingId === app.id || app.status === "SELECTED"}
                        className="btn btn-secondary btn-sm"
                        onClick={() => updateStatus(app.id, "SELECTED", applicantName)}
                      >
                        Offer / Select
                      </button>
                      <button
                        disabled={updatingId === app.id || app.status === "REJECTED"}
                        className="btn btn-danger btn-sm"
                        onClick={() => {
                          if (confirm(`Are you sure you want to decline ${applicantName}'s application?`)) {
                            updateStatus(app.id, "REJECTED", applicantName);
                          }
                        }}
                      >
                        <XCircle size={13} /> Decline
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </PageShell>
  );
}
