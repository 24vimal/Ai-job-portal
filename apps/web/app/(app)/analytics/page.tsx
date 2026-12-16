"use client";

import { useState } from "react";
import { JOBS, COMPANIES, APPLICATIONS, USERS } from "@/lib/mock-data";
import { PageShell } from "@/components/sidebar";
import { TrendingUp, Eye, Users, Briefcase, BarChart3, ArrowUp, ArrowDown, Calendar } from "lucide-react";

function MiniBar({ value, max, color }: { value: number; max: number; color: string }) {
  return (
    <div className="progress-track" style={{ height: 8 }}>
      <div className="progress-fill" style={{ width: `${(value / max) * 100}%`, background: color }} />
    </div>
  );
}

export default function AnalyticsPage() {
  const [period, setPeriod] = useState<"7d" | "30d" | "90d">("30d");

  const totalViews = JOBS.reduce((s, j) => s + j.views, 0);
  const totalApps = JOBS.reduce((s, j) => s + j.applicantCount, 0);
  const activeJobs = JOBS.filter(j => j.status === "active").length;
  const convRate = ((totalApps / totalViews) * 100).toFixed(1);

  const topJobs = [...JOBS].sort((a, b) => b.applicantCount - a.applicantCount).slice(0, 5);

  return (
    <PageShell title="Analytics" subtitle="Performance overview for your job postings"
      actions={
        <div className="tabs">
          {(["7d", "30d", "90d"] as const).map(p => (
            <button key={p} id={`period-${p}`} className={`tab-btn ${period === p ? "active" : ""}`} onClick={() => setPeriod(p)}>
              {p === "7d" ? "7 days" : p === "30d" ? "30 days" : "90 days"}
            </button>
          ))}
        </div>
      }
    >
      {/* KPIs */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16, marginBottom: 28 }}>
        {[
          { icon: <Eye size={18} style={{ color: "var(--blue)" }} />, value: totalViews.toLocaleString(), label: "Total Job Views", change: "+18%", up: true, bg: "var(--blue-light)" },
          { icon: <Users size={18} style={{ color: "var(--purple)" }} />, value: totalApps, label: "Applications", change: "+12%", up: true, bg: "var(--purple-light)" },
          { icon: <Briefcase size={18} style={{ color: "var(--green)" }} />, value: activeJobs, label: "Active Jobs", change: "+2", up: true, bg: "var(--green-light)" },
          { icon: <TrendingUp size={18} style={{ color: "var(--amber)" }} />, value: `${convRate}%`, label: "Conversion Rate", change: "-0.3%", up: false, bg: "var(--amber-light)" },
        ].map(({ icon, value, label, change, up, bg }) => (
          <div key={label} className="stat-card">
            <div style={{ width: 38, height: 38, background: bg, borderRadius: 10, display: "grid", placeItems: "center", marginBottom: 12 }}>{icon}</div>
            <div className="stat-value">{value}</div>
            <div className="stat-label">{label}</div>
            <div className={`stat-change ${up ? "up" : "down"}`} style={{ display: "flex", alignItems: "center", gap: 4 }}>
              {up ? <ArrowUp size={11} /> : <ArrowDown size={11} />} {change} vs last period
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 22, marginBottom: 22 }}>

        {/* Weekly chart (simulated) */}
        <div className="card-flat" style={{ padding: 22 }}>
          <h2 style={{ fontSize: 14, fontWeight: 700, marginBottom: 16 }}>Applications over time</h2>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 6, height: 120 }}>
            {[12, 18, 8, 25, 30, 22, 15, 28, 35, 20, 14, 32, 27, 38].map((v, i) => (
              <div key={i} style={{ flex: 1, background: i === 13 ? "var(--green)" : "var(--green-mid)", borderRadius: "4px 4px 0 0", height: `${(v / 38) * 100}%`, minHeight: 4, transition: "background .2s" }}
                onMouseEnter={e => (e.currentTarget.style.background = "var(--green)")}
                onMouseLeave={e => (e.currentTarget.style.background = i === 13 ? "var(--green)" : "var(--green-mid)")}
              />
            ))}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--muted)", marginTop: 8 }}>
            <span>Sep 24</span><span>Oct 7</span>
          </div>
        </div>

        {/* Status breakdown */}
        <div className="card-flat" style={{ padding: 22 }}>
          <h2 style={{ fontSize: 14, fontWeight: 700, marginBottom: 16 }}>Pipeline breakdown</h2>
          {[
            { label: "Applied", count: 5, color: "var(--blue)" },
            { label: "Reviewing", count: 1, color: "var(--amber)" },
            { label: "Interview", count: 1, color: "var(--purple)" },
            { label: "Offer", count: 1, color: "var(--emerald)" },
            { label: "Rejected", count: 1, color: "var(--red)" },
          ].map(({ label, count, color }) => (
            <div key={label} style={{ marginBottom: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 5 }}>
                <span style={{ color: "var(--muted)" }}>{label}</span>
                <span style={{ fontWeight: 700, color }}>{count}</span>
              </div>
              <MiniBar value={count} max={5} color={color} />
            </div>
          ))}
        </div>
      </div>

      {/* Top performing jobs */}
      <div className="card-flat" style={{ overflow: "hidden" }}>
        <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--line)" }}>
          <h2 style={{ fontSize: 14, fontWeight: 700 }}>Top Performing Jobs</h2>
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr>
              <th>Job Title</th><th>Views</th><th>Applications</th><th>Conversion</th><th>Avg AI Score</th><th>Status</th>
            </tr></thead>
            <tbody>
              {topJobs.map(job => {
                const conv = ((job.applicantCount / job.views) * 100).toFixed(1);
                return (
                  <tr key={job.id}>
                    <td>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{job.title}</div>
                      <div style={{ fontSize: 12, color: "var(--muted)" }}>{job.locationType} · {job.type}</div>
                    </td>
                    <td style={{ fontWeight: 600 }}>{job.views.toLocaleString()}</td>
                    <td style={{ fontWeight: 600 }}>{job.applicantCount}</td>
                    <td>
                      <span style={{ fontSize: 13, fontWeight: 600, color: Number(conv) > 3 ? "var(--emerald)" : "var(--amber)" }}>{conv}%</span>
                    </td>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <div className="progress-track" style={{ width: 60 }}>
                          <div className="progress-fill" style={{ width: `${job.aiScore}%`, background: "var(--green)" }} />
                        </div>
                        <span style={{ fontSize: 12, fontWeight: 600 }}>{job.aiScore}%</span>
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${job.status === "active" ? "badge-emerald" : "badge-amber"}`}>{job.status}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </PageShell>
  );
}
