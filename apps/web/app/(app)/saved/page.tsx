"use client";

import { useState, useEffect } from "react";
import { PageShell } from "@/components/sidebar";
import { Bookmark, Sparkles, MapPin, DollarSign, Clock, Briefcase, ArrowRight } from "lucide-react";
import Link from "next/link";

export default function SavedJobsPage() {
  const [savedJobs, setSavedJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  async function loadSavedJobs() {
    try {
      const res = await fetch("/api/saved-jobs");
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setSavedJobs(data.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSavedJobs();
  }, []);

  async function handleUnsave(jobId: string) {
    try {
      await fetch(`/api/jobs/${jobId}/save`, { method: "DELETE" });
      setSavedJobs((prev) => prev.filter((j) => j.id !== jobId));
    } catch (err) {
      console.error(err);
    }
  }

  return (
    <PageShell title="Saved Jobs" subtitle={`${savedJobs.length} persistent bookmarked positions`}>
      {loading ? (
        <div style={{ padding: 40, textAlign: "center", color: "var(--muted)" }}>Loading saved jobs...</div>
      ) : savedJobs.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon"><Bookmark size={24} /></div>
          <div style={{ fontWeight: 600 }}>No saved jobs yet</div>
          <p style={{ color: "var(--muted)", fontSize: 13, marginBottom: 12 }}>Bookmark jobs you like while browsing to revisit them here.</p>
          <Link href="/jobs"><button id="btn-browse-saved" className="btn btn-primary btn-sm">Browse Jobs</button></Link>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", gap: 16 }}>
          {savedJobs.map((job) => (
            <div key={job.id} className="card" style={{ padding: 20 }}>
              <div style={{ display: "flex", gap: 12, alignItems: "flex-start", marginBottom: 14 }}>
                <div className="company-logo" style={{ background: "var(--ink)", color: "#fff", width: 42, height: 42, borderRadius: 11, fontSize: 16 }}>
                  {job.company?.name?.[0] || "J"}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 2 }}>{job.title}</div>
                  <div style={{ fontSize: 13, color: "var(--muted)" }}>{job.company?.name}</div>
                </div>
                <button
                  id={`btn-unsave-${job.id}`}
                  className="btn btn-ghost btn-icon btn-sm"
                  onClick={() => handleUnsave(job.id)}
                  title="Remove from saved"
                >
                  <Bookmark size={15} fill="var(--green)" style={{ color: "var(--green)" }} />
                </button>
              </div>

              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
                <span className="badge badge-gray"><MapPin size={10} /> {job.location} ({job.workMode})</span>
                {job.salaryMin && job.salaryMax && (
                  <span className="badge badge-gray"><DollarSign size={10} /> ${(job.salaryMin / 1000).toFixed(0)}k - ${(job.salaryMax / 1000).toFixed(0)}k</span>
                )}
                <span className="badge badge-gray"><Clock size={10} /> {job.employmentType.replace("_", " ")}</span>
              </div>

              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 16 }}>
                {(job.requiredSkills || []).slice(0, 3).map((t: string) => (
                  <span key={t} className="tag">{t}</span>
                ))}
              </div>

              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, paddingTop: 10, borderTop: "1px solid var(--line)" }}>
                <span style={{ fontSize: 12, color: "var(--muted)" }}>
                  Saved on {new Date(job.savedAt || Date.now()).toLocaleDateString()}
                </span>
                <Link href="/jobs">
                  <button className="btn btn-primary btn-sm">View & Apply <ArrowRight size={12} /></button>
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </PageShell>
  );
}
