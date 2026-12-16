"use client";

import { useEffect, useState } from "react";
import { PageShell } from "@/components/sidebar";
import { useApp } from "@/lib/app-context";
import { CheckCircle2, Briefcase, XCircle, ChevronRight, Sparkles, MessageSquare, History } from "lucide-react";
import Link from "next/link";

const STATUS_PIPELINE = [
  { key: "APPLIED", label: "Applied" },
  { key: "UNDER_REVIEW", label: "Review" },
  { key: "SHORTLISTED", label: "Shortlisted" },
  { key: "INTERVIEW", label: "Interview" },
  { key: "SELECTED", label: "Offer / Hired" },
];

function StatusTimeline({ status }: { status: string }) {
  if (status === "REJECTED") {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--red)", padding: "8px 0" }}>
        <XCircle size={15} /> Position not moved forward
      </div>
    );
  }

  const activeIdx = STATUS_PIPELINE.findIndex((p) => p.key === status);

  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: 0, marginTop: 10 }}>
      {STATUS_PIPELINE.map((step, i) => {
        const isDone = i <= activeIdx;
        const isActive = i === activeIdx;
        return (
          <div key={step.key} className="status-step">
            <div className={`status-dot ${isDone ? (isActive ? "active" : "done") : ""}`}>
              {isDone && !isActive ? <CheckCircle2 size={12} /> : <span style={{ fontWeight: 700, fontSize: 10 }}>{i + 1}</span>}
            </div>
            <span style={{ fontSize: 10, fontWeight: isActive ? 700 : 500, color: isActive ? "var(--purple)" : isDone ? "var(--ink)" : "var(--muted)", textAlign: "center" }}>
              {step.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function ApplicationCard({ app }: { app: any }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="card-flat animate-fade" style={{ padding: 0, overflow: "hidden" }}>
      <div
        style={{ padding: "18px 20px", display: "flex", gap: 14, alignItems: "flex-start", cursor: "pointer" }}
        onClick={() => setExpanded(!expanded)}
      >
        <div className="company-logo" style={{ background: "var(--ink)", color: "#fff", width: 46, height: 46, borderRadius: 12, fontSize: 16 }}>
          {app.job?.company?.name?.[0] || "J"}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8, marginBottom: 4 }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>{app.job?.title || "Role"}</div>
              <div style={{ fontSize: 13, color: "var(--muted)" }}>{app.job?.company?.name} &bull; {app.job?.location}</div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
              <span className={`badge ${app.status === "SELECTED" ? "badge-emerald" : app.status === "REJECTED" ? "badge-red" : "badge-amber"}`}>
                {app.status.replace("_", " ")}
              </span>
              <ChevronRight size={16} style={{ color: "var(--muted-2)", transform: expanded ? "rotate(90deg)" : "", transition: "transform .2s" }} />
            </div>
          </div>

          <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 4 }}>
            Submitted on {new Date(app.createdAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
          </div>

          <StatusTimeline status={app.status} />
        </div>
      </div>

      {expanded && (
        <div style={{ padding: "0 20px 20px 80px", borderTop: "1px solid var(--line)", paddingTop: 16 }} className="animate-fade">
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 14 }}>
            <div style={{ background: "var(--surface-2)", borderRadius: 10, padding: "12px 14px" }}>
              <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 4, fontWeight: 500 }}>AI Match Score</div>
              <div style={{ fontSize: 18, fontWeight: 800, color: "var(--green)" }}>{app.aiMatchScore || 85}%</div>
              <div className="progress-track" style={{ marginTop: 6 }}>
                <div className="progress-fill" style={{ width: `${app.aiMatchScore || 85}%`, background: "var(--green)" }} />
              </div>
            </div>
            <div style={{ background: "var(--surface-2)", borderRadius: 10, padding: "12px 14px" }}>
              <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 4, fontWeight: 500 }}>Verified Storage</div>
              <div style={{ fontSize: 13, fontWeight: 600 }}>Local Server Record #{(app.id).slice(-6)}</div>
            </div>
          </div>

          {app.coverLetter && (
            <div style={{ background: "var(--surface-2)", borderRadius: 10, padding: "12px 14px", marginBottom: 12 }}>
              <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 6, fontWeight: 500, display: "flex", alignItems: "center", gap: 5 }}>
                <MessageSquare size={11} /> Cover letter submitted
              </div>
              <p style={{ fontSize: 13, lineHeight: 1.6, color: "var(--ink-2)" }}>{app.coverLetter}</p>
            </div>
          )}

          {app.history && app.history.length > 0 && (
            <div style={{ background: "var(--surface-2)", borderRadius: 10, padding: "12px 14px" }}>
              <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 8, fontWeight: 600, display: "flex", alignItems: "center", gap: 5 }}>
                <History size={12} /> Status Audit Trail
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {app.history.map((h: any) => (
                  <div key={h.id} style={{ fontSize: 12, display: "flex", justifyContent: "space-between" }}>
                    <span><strong>{h.status.replace("_", " ")}</strong> — {h.notes || "Status updated"}</span>
                    <span style={{ color: "var(--muted)" }}>{new Date(h.createdAt).toLocaleDateString()}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function ApplicationsPage() {
  const { user } = useApp();
  const [applications, setApplications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("ALL");

  useEffect(() => {
    fetch("/api/applications")
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.data)) {
          setApplications(data.data);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const filtered = applications.filter((a) => {
    if (filter === "ALL") return true;
    if (filter === "ACTIVE") return !["SELECTED", "REJECTED"].includes(a.status);
    return a.status === filter;
  });

  return (
    <PageShell title="My Applications" subtitle="Real-time pipeline and status history from local database">
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 14, marginBottom: 24 }}>
        {[
          { key: "ALL", label: "All Applications", count: applications.length, color: "var(--ink)" },
          { key: "ACTIVE", label: "Active Pipeline", count: applications.filter((a) => !["SELECTED", "REJECTED"].includes(a.status)).length, color: "var(--blue)" },
          { key: "SELECTED", label: "Offers / Hired", count: applications.filter((a) => a.status === "SELECTED").length, color: "var(--emerald)" },
          { key: "REJECTED", label: "Closed", count: applications.filter((a) => a.status === "REJECTED").length, color: "var(--muted)" },
        ].map(({ key, label, count, color }) => (
          <div
            key={key}
            className="stat-card"
            style={{
              cursor: "pointer",
              borderColor: filter === key ? "var(--green)" : undefined,
              boxShadow: filter === key ? "0 0 0 3px rgba(23,107,80,.1)" : undefined,
            }}
            onClick={() => setFilter(key)}
          >
            <div className="stat-value" style={{ color }}>{count}</div>
            <div className="stat-label">{label}</div>
          </div>
        ))}
      </div>

      {loading ? (
        <div style={{ padding: 40, textAlign: "center", color: "var(--muted)" }}>Loading your applications...</div>
      ) : filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon"><Briefcase size={22} /></div>
          <p style={{ color: "var(--muted)", marginBottom: 12 }}>No applications in this category</p>
          <Link href="/jobs"><button className="btn btn-primary btn-sm">Explore Open Jobs</button></Link>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {filtered.map((app) => (
            <ApplicationCard key={app.id} app={app} />
          ))}
        </div>
      )}
    </PageShell>
  );
}
