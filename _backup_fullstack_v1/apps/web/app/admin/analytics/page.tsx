"use client";

import { useEffect, useState } from "react";
import { PageShell } from "@/components/sidebar";
import { useApp } from "@/lib/app-context";
import { TrendingUp, Users, Briefcase, BarChart3, Shield, Clock } from "lucide-react";
import Link from "next/link";

export default function AdminAnalyticsPage() {
  const { user } = useApp();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/analytics")
      .then((res) => res.json())
      .then((json) => {
        if (json.success) setData(json.data);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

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

  const metrics = data?.metrics || {};
  const statusCounts = data?.applicationsByStatus || {};
  const auditLogs = data?.recentAuditLogs || [];

  return (
    <PageShell
      title="Platform Analytics & Audit Trail"
      subtitle="Complete database metrics and administrative audit logs"
    >
      {/* KPI row */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16, marginBottom: 24 }}>
        {[
          { icon: <Users size={18} style={{ color: "var(--blue)" }} />, value: metrics.totalUsers ?? "-", label: "Total Registered Users", change: `${metrics.totalSeekers ?? 0} Seekers &bull; ${metrics.totalRecruiters ?? 0} Recruiters`, bg: "var(--blue-light)" },
          { icon: <Briefcase size={18} style={{ color: "var(--green)" }} />, value: metrics.totalJobs ?? "-", label: "Jobs in Database", change: `${metrics.publishedJobs ?? 0} Active / Published`, bg: "var(--green-light)" },
          { icon: <BarChart3 size={18} style={{ color: "var(--purple)" }} />, value: metrics.totalApplications ?? "-", label: "Total Applications", change: "Persistent Records", bg: "var(--purple-light)" },
          { icon: <Shield size={18} style={{ color: "var(--amber)" }} />, value: metrics.totalCompanies ?? "-", label: "Verified Companies", change: "Employer Accounts", bg: "var(--amber-light)" },
        ].map(({ icon, value, label, change, bg }) => (
          <div key={label} className="stat-card">
            <div style={{ width: 38, height: 38, background: bg, borderRadius: 10, display: "grid", placeItems: "center", marginBottom: 12 }}>{icon}</div>
            <div className="stat-value">{value}</div>
            <div className="stat-label">{label}</div>
            <div className="stat-change up" style={{ fontSize: 11 }} dangerouslySetInnerHTML={{ __html: change }} />
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 22, marginBottom: 22 }}>
        {/* Application Funnel Status */}
        <div className="card-flat" style={{ padding: 22 }}>
          <h2 style={{ fontSize: 14, fontWeight: 700, marginBottom: 16 }}>Live Application Funnel</h2>
          {[
            { stage: "Applied (New)", count: statusCounts["APPLIED"] || 0, color: "var(--blue)" },
            { stage: "Under Review", count: statusCounts["UNDER_REVIEW"] || 0, color: "var(--amber)" },
            { stage: "Shortlisted", count: statusCounts["SHORTLISTED"] || 0, color: "var(--purple)" },
            { stage: "Interview", count: statusCounts["INTERVIEW"] || 0, color: "var(--green)" },
            { stage: "Selected / Hired", count: statusCounts["SELECTED"] || 0, color: "var(--emerald)" },
            { stage: "Rejected", count: statusCounts["REJECTED"] || 0, color: "var(--red)" },
          ].map(({ stage, count, color }) => {
            const total = metrics.totalApplications || 1;
            return (
              <div key={stage} style={{ marginBottom: 14 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 5 }}>
                  <span>{stage}</span>
                  <span style={{ fontWeight: 700, color }}>{count}</span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${(count / total) * 100}%`, background: color }} />
                </div>
              </div>
            );
          })}
        </div>

        {/* User Role Split */}
        <div className="card-flat" style={{ padding: 22 }}>
          <h2 style={{ fontSize: 14, fontWeight: 700, marginBottom: 16 }}>User Role Breakdown</h2>
          {[
            { label: "Job Seekers", count: metrics.totalSeekers || 0, total: metrics.totalUsers || 1, color: "var(--blue)" },
            { label: "Recruiters", count: metrics.totalRecruiters || 0, total: metrics.totalUsers || 1, color: "var(--purple)" },
            { label: "Admins", count: (metrics.totalUsers || 0) - (metrics.totalSeekers || 0) - (metrics.totalRecruiters || 0), total: metrics.totalUsers || 1, color: "var(--amber)" },
          ].map(({ label, count, total, color }) => (
            <div key={label} style={{ marginBottom: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 5 }}>
                <span>{label}</span>
                <span style={{ fontWeight: 700, color }}>{count} ({Math.round((count / total) * 100)}%)</span>
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${(count / total) * 100}%`, background: color }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="card-flat" style={{ overflow: "hidden" }}>
        <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--line)" }}>
          <h2 style={{ fontSize: 15, fontWeight: 700 }}>System Audit Logs (Recent Actions)</h2>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Action</th>
                <th>Entity Type</th>
                <th>Actor</th>
                <th>Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={4} style={{ textAlign: "center", padding: 24, color: "var(--muted)" }}>Loading audit records...</td></tr>
              ) : auditLogs.length === 0 ? (
                <tr><td colSpan={4} style={{ textAlign: "center", padding: 32, color: "var(--muted)" }}>No audit records found</td></tr>
              ) : (
                auditLogs.map((log: any) => (
                  <tr key={log.id}>
                    <td><strong>{log.action}</strong></td>
                    <td><span className="badge badge-gray">{log.entityType}</span></td>
                    <td style={{ fontSize: 13 }}>{log.userName} ({log.userRole}) &bull; {log.userEmail}</td>
                    <td style={{ color: "var(--muted)", fontSize: 13 }}>{new Date(log.createdAt).toLocaleString()}</td>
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
