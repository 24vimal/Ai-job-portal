"use client";

import { useState, useEffect, useCallback } from "react";
import { PageShell } from "@/components/sidebar";
import { Search, PauseCircle, CheckCircle2, AlertCircle } from "lucide-react";
import { useApp } from "@/lib/app-context";
import Link from "next/link";

export default function AdminJobsPage() {
  const { user } = useApp();
  const [jobs, setJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [toastMsg, setToastMsg] = useState("");

  const loadJobs = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/admin/jobs");
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setJobs(data.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  async function toggleStatus(jobId: string, currentStatus: string, title: string) {
    const nextStatus = currentStatus === "PUBLISHED" ? "PAUSED" : "PUBLISHED";
    try {
      const res = await fetch("/api/admin/jobs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId, status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        alert(data.error?.message || "Failed to update job status");
        return;
      }
      setToastMsg(`Job "${title}" updated to ${nextStatus}`);
      setTimeout(() => setToastMsg(""), 4000);
      await loadJobs();
    } catch {
      alert("Network error updating job status");
    }
  }

  if (user?.role !== "ADMIN") {
    return (
      <PageShell title="Admin Access Required" subtitle="Restricted Control Plane">
        <div className="card-flat" style={{ padding: 32, textAlign: "center" }}>
          <p style={{ color: "var(--muted)", marginBottom: 16 }}>Administrator privilege required.</p>
          <Link href="/dashboard"><button className="btn btn-primary">Go to Dashboard</button></Link>
        </div>
      </PageShell>
    );
  }

  const filtered = jobs.filter((j) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      j.title?.toLowerCase().includes(q) ||
      j.company?.name?.toLowerCase().includes(q) ||
      j.location?.toLowerCase().includes(q)
    );
  });

  return (
    <PageShell title="Platform Job Management" subtitle={`${jobs.length} total job listings in local database`}>
      {toastMsg && (
        <div style={{ background: "var(--emerald-light)", border: "1px solid #6ee7b7", borderRadius: 10, padding: "12px 16px", marginBottom: 16, display: "flex", alignItems: "center", gap: 8, fontSize: 14 }}>
          <CheckCircle2 size={16} style={{ color: "var(--emerald)" }} />
          <span style={{ color: "var(--emerald)", fontWeight: 600 }}>{toastMsg}</span>
        </div>
      )}

      <div style={{ marginBottom: 16 }}>
        <div className="search-bar" style={{ maxWidth: 340 }}>
          <Search size={15} style={{ color: "var(--muted-2)", flexShrink: 0 }} />
          <input
            id="admin-job-search"
            placeholder="Search jobs or employers..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14, marginBottom: 20 }}>
        {[
          { label: "Total Jobs", value: jobs.length },
          { label: "Published Active", value: jobs.filter((j) => j.status === "PUBLISHED").length, color: "var(--emerald)" },
          { label: "Paused", value: jobs.filter((j) => j.status === "PAUSED").length, color: "var(--amber)" },
          { label: "Total Applicants", value: jobs.reduce((s, j) => s + (j.applicantCount || 0), 0), color: "var(--blue)" },
        ].map(({ label, value, color }) => (
          <div key={label} className="stat-card">
            <div className="stat-value" style={{ color }}>{value}</div>
            <div className="stat-label">{label}</div>
          </div>
        ))}
      </div>

      <div className="card-flat" style={{ overflow: "hidden" }}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Job Title</th>
                <th>Company</th>
                <th>Work Mode</th>
                <th>Salary Range</th>
                <th>Applicants</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} style={{ textAlign: "center", padding: 24, color: "var(--muted)" }}>Loading jobs...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={7} style={{ textAlign: "center", padding: 32, color: "var(--muted)" }}>No jobs found</td></tr>
              ) : (
                filtered.map((job) => (
                  <tr key={job.id}>
                    <td>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{job.title}</div>
                      <div style={{ fontSize: 11, color: "var(--muted)" }}>
                        {job.employmentType.replace("_", " ")} &bull; Posted {new Date(job.createdAt).toLocaleDateString()}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <div style={{ width: 26, height: 26, background: "var(--ink)", color: "#fff", borderRadius: 6, display: "grid", placeItems: "center", fontSize: 11, fontWeight: 700 }}>
                          {job.company?.name?.[0] || "C"}
                        </div>
                        <span style={{ fontSize: 13 }}>{job.company?.name}</span>
                        {job.company?.verified && <CheckCircle2 size={12} style={{ color: "var(--emerald)" }} />}
                      </div>
                    </td>
                    <td><span className="badge badge-gray">{job.workMode}</span></td>
                    <td style={{ fontSize: 13, fontWeight: 600 }}>
                      {job.salaryMin && job.salaryMax
                        ? `$${(job.salaryMin / 1000).toFixed(0)}k - $${(job.salaryMax / 1000).toFixed(0)}k`
                        : "Undisclosed"}
                    </td>
                    <td style={{ fontWeight: 600 }}>{job.applicantCount || 0}</td>
                    <td>
                      <span className={`badge ${job.status === "PUBLISHED" ? "badge-emerald" : "badge-amber"}`}>
                        {job.status}
                      </span>
                    </td>
                    <td>
                      <button
                        className="btn btn-outline btn-sm"
                        onClick={() => toggleStatus(job.id, job.status, job.title)}
                      >
                        {job.status === "PUBLISHED" ? <PauseCircle size={13} /> : <CheckCircle2 size={13} />}
                        {job.status === "PUBLISHED" ? "Pause" : "Publish"}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </PageShell>
  );
}
