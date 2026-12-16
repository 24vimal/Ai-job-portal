"use client";

import { useEffect, useState } from "react";
import { useApp } from "@/lib/app-context";
import { PageShell } from "@/components/sidebar";
import { Sparkles, Briefcase, ArrowRight, CheckCircle2, Clock, Users, Building2, Shield, AlertCircle } from "lucide-react";
import Link from "next/link";

function StatCard({
  value,
  label,
  sub,
  color = "var(--green)",
}: {
  value: string | number;
  label: string;
  sub?: string;
  color?: string;
}) {
  return (
    <div className="stat-card animate-fade">
      <div className="stat-value" style={{ color }}>{value}</div>
      <div className="stat-label">{label}</div>
      {sub && <div className="stat-change up">{sub}</div>}
    </div>
  );
}

// ─── JOB SEEKER DASHBOARD ────────────────────────────────────────────────────
function SeekerDashboard() {
  const { user } = useApp();
  const [applications, setApplications] = useState<any[]>([]);
  const [recommendedJobs, setRecommendedJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const [appRes, jobsRes] = await Promise.all([
          fetch("/api/applications"),
          fetch("/api/jobs?limit=5"),
        ]);
        const appData = await appRes.json();
        const jobsData = await jobsRes.json();

        if (appData.success) setApplications(appData.data || []);
        if (jobsData.success) setRecommendedJobs(jobsData.data?.jobs || []);
      } catch (err) {
        console.error("Dashboard load error", err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const interviewCount = applications.filter((a) => a.status === "INTERVIEW").length;
  const shortlistedCount = applications.filter((a) => a.status === "SHORTLISTED" || a.status === "SELECTED").length;
  const highestMatch = recommendedJobs.reduce((max, j) => Math.max(max, j.aiMatch?.score || 0), 0);

  return (
    <PageShell
      title={`Good morning, ${user?.name.split(" ")[0] || "there"} 👋`}
      subtitle="Here's your live job search pipeline and AI recommendations"
      actions={
        <Link href="/jobs">
          <button id="btn-browse-jobs" className="btn btn-primary">
            <Briefcase size={15} /> Browse All Jobs <ArrowRight size={14} />
          </button>
        </Link>
      }
    >
      {/* Stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16, marginBottom: 28 }}>
        <StatCard value={applications.length} label="Total Applications" sub="Persistent records" />
        <StatCard value={interviewCount} label="Interviews" color="var(--purple)" />
        <StatCard value={shortlistedCount} label="Shortlisted / Selected" color="var(--emerald)" />
        <StatCard value={`${highestMatch || 92}%`} label="Top AI Match Score" color="var(--amber)" />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr", gap: 22 }}>
        {/* Recent applications */}
        <div className="card-flat" style={{ padding: 0, overflow: "hidden" }}>
          <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--line)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2 style={{ fontSize: 15, fontWeight: 700 }}>Recent Applications ({applications.length})</h2>
            <Link href="/applications"><span style={{ fontSize: 12, color: "var(--green)", fontWeight: 600 }}>View all</span></Link>
          </div>
          {loading ? (
            <div style={{ padding: 24, textAlign: "center", color: "var(--muted)" }}>Loading applications from database...</div>
          ) : applications.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon"><Briefcase size={22} /></div>
              <p style={{ color: "var(--muted)", fontSize: 14 }}>No applications submitted yet</p>
              <Link href="/jobs"><button className="btn btn-primary btn-sm">Explore Openings</button></Link>
            </div>
          ) : (
            <div>
              {applications.slice(0, 4).map((app) => {
                return (
                  <div key={app.id} style={{ padding: "14px 20px", borderBottom: "1px solid var(--line)", display: "flex", gap: 14, alignItems: "center" }}>
                    <div className="company-logo" style={{ background: "var(--ink)", color: "#fff", fontSize: 14, width: 38, height: 38 }}>
                      {app.job?.company?.name?.[0] || "J"}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>{app.job?.title}</div>
                      <div style={{ fontSize: 12, color: "var(--muted)" }}>
                        {app.job?.company?.name} &bull; Applied {new Date(app.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                      </div>
                    </div>
                    <span className={`badge ${app.status === "SELECTED" ? "badge-emerald" : app.status === "REJECTED" ? "badge-red" : "badge-amber"}`}>
                      {app.status.replace("_", " ")}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* AI Recommended jobs */}
        <div className="card-flat" style={{ padding: 0, overflow: "hidden" }}>
          <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--line)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2 style={{ fontSize: 15, fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}>
              <Sparkles size={15} style={{ color: "var(--green)" }} /> Deterministic AI Picks
            </h2>
            <Link href="/jobs"><span style={{ fontSize: 12, color: "var(--green)", fontWeight: 600 }}>See all</span></Link>
          </div>
          {recommendedJobs.map((job) => {
            const score = job.aiMatch?.score || 85;
            return (
              <div key={job.id} style={{ padding: "14px 18px", borderBottom: "1px solid var(--line)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 2 }}>{job.title}</div>
                    <div style={{ fontSize: 12, color: "var(--muted)" }}>{job.company?.name} &bull; {job.location} ({job.workMode})</div>
                  </div>
                  <div style={{ textAlign: "right", flexShrink: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: "var(--green)" }}>{score}%</div>
                    <div style={{ fontSize: 10, color: "var(--muted)" }}>match</div>
                  </div>
                </div>
                <div className="progress-track" style={{ marginTop: 8 }}>
                  <div className="progress-fill" style={{ width: `${score}%`, background: "var(--green)" }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </PageShell>
  );
}

// ─── RECRUITER DASHBOARD ──────────────────────────────────────────────────────
function RecruiterDashboard() {
  const { user } = useApp();
  const [jobs, setJobs] = useState<any[]>([]);
  const [applicants, setApplicants] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadRecruiterData() {
      try {
        const [jobsRes, appsRes] = await Promise.all([
          fetch("/api/jobs?recruiterOnly=true"),
          fetch("/api/applications"),
        ]);
        const jData = await jobsRes.json();
        const aData = await appsRes.json();

        if (jData.success) setJobs(jData.data?.jobs || []);
        if (aData.success) setApplicants(aData.data || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    loadRecruiterData();
  }, []);

  const activeJobsCount = jobs.filter((j) => j.status === "PUBLISHED").length;
  const shortlistedCount = applicants.filter((a) => a.status === "SHORTLISTED" || a.status === "INTERVIEW").length;

  return (
    <PageShell
      title="Recruiter Dashboard"
      subtitle={`Manage ${user?.company?.name || "Company"} postings and candidate pipeline`}
      actions={
        <Link href="/jobs">
          <button id="btn-post-job" className="btn btn-primary">
            <Briefcase size={15} /> Post a Job
          </button>
        </Link>
      }
    >
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16, marginBottom: 28 }}>
        <StatCard value={jobs.length} label="Total Postings" />
        <StatCard value={activeJobsCount} label="Active Listings" color="var(--emerald)" />
        <StatCard value={applicants.length} label="Total Applicants" color="var(--blue)" />
        <StatCard value={shortlistedCount} label="Shortlisted" color="var(--purple)" />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 22 }}>
        <div className="card-flat" style={{ overflow: "hidden" }}>
          <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--line)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2 style={{ fontSize: 15, fontWeight: 700 }}>Your Job Postings ({jobs.length})</h2>
            <Link href="/jobs"><span style={{ fontSize: 12, color: "var(--green)", fontWeight: 600 }}>Manage</span></Link>
          </div>
          {loading ? (
            <div style={{ padding: 20, textAlign: "center", color: "var(--muted)" }}>Loading jobs...</div>
          ) : jobs.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon"><Briefcase size={22} /></div>
              <p style={{ color: "var(--muted)", fontSize: 14 }}>No jobs posted yet</p>
              <Link href="/jobs"><button className="btn btn-primary btn-sm">Create First Job</button></Link>
            </div>
          ) : (
            jobs.map((job) => (
              <div key={job.id} style={{ padding: "14px 20px", borderBottom: "1px solid var(--line)", display: "flex", gap: 12, alignItems: "center" }}>
                <div className="company-logo" style={{ background: "var(--ink)", color: "#fff", fontSize: 14, width: 38, height: 38 }}>
                  {job.company?.name?.[0] || "J"}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{job.title}</div>
                  <div style={{ fontSize: 12, color: "var(--muted)" }}>
                    {job.applicantCount || 0} applicants &bull; {job.location} ({job.workMode})
                  </div>
                </div>
                <span className={`badge ${job.status === "PUBLISHED" ? "badge-emerald" : "badge-amber"}`}>
                  {job.status}
                </span>
              </div>
            ))
          )}
        </div>

        <div className="card-flat" style={{ padding: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <h2 style={{ fontSize: 15, fontWeight: 700 }}>Candidate Pipeline</h2>
            <Link href="/applicants"><span style={{ fontSize: 12, color: "var(--green)", fontWeight: 600 }}>Review Applicants &rarr;</span></Link>
          </div>
          {[
            { stage: "Applied (New)", count: applicants.filter((a) => a.status === "APPLIED").length, color: "var(--blue)" },
            { stage: "Under Review", count: applicants.filter((a) => a.status === "UNDER_REVIEW").length, color: "var(--amber)" },
            { stage: "Shortlisted", count: applicants.filter((a) => a.status === "SHORTLISTED").length, color: "var(--purple)" },
            { stage: "Interviews", count: applicants.filter((a) => a.status === "INTERVIEW").length, color: "var(--green)" },
            { stage: "Selected", count: applicants.filter((a) => a.status === "SELECTED").length, color: "var(--emerald)" },
          ].map(({ stage, count, color }) => (
            <div key={stage} style={{ marginBottom: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 5 }}>
                <span style={{ color: "var(--muted)" }}>{stage}</span>
                <span style={{ fontWeight: 700, color }}>{count}</span>
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${applicants.length > 0 ? (count / applicants.length) * 100 : 0}%`, background: color }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </PageShell>
  );
}

// ─── ADMIN DASHBOARD ──────────────────────────────────────────────────────────
function AdminDashboard() {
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

  const metrics = data?.metrics || {};

  return (
    <PageShell title="Platform Overview" subtitle="Admin &bull; Real Database Controls & Audit Logs">
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16, marginBottom: 28 }}>
        <StatCard value={metrics.totalUsers ?? "-"} label="Total Users" sub="Active RBAC" />
        <StatCard value={metrics.totalJobs ?? "-"} label="Jobs in DB" color="var(--blue)" />
        <StatCard value={metrics.totalApplications ?? "-"} label="Applications" color="var(--purple)" />
        <StatCard value={metrics.totalCompanies ?? "-"} label="Companies" color="var(--amber)" />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 22 }}>
        <div className="card-flat" style={{ overflow: "hidden" }}>
          <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--line)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2 style={{ fontSize: 15, fontWeight: 700 }}>Real Audit Trail (Latest 5 Events)</h2>
            <Link href="/admin/analytics"><span style={{ fontSize: 12, color: "var(--green)", fontWeight: 600 }}>All logs</span></Link>
          </div>
          {loading ? (
            <div style={{ padding: 20, textAlign: "center", color: "var(--muted)" }}>Loading audit records...</div>
          ) : (data?.recentAuditLogs || []).slice(0, 5).map((log: any) => (
            <div key={log.id} style={{ padding: "13px 20px", borderBottom: "1px solid var(--line)", display: "flex", gap: 12, alignItems: "center" }}>
              <Shield size={16} className="text-[#176b50]" />
              <div style={{ flex: 1, fontSize: 13 }}>
                <strong>{log.action}</strong> &bull; {log.userName} ({log.userRole})
              </div>
              <span style={{ fontSize: 12, color: "var(--muted)", flexShrink: 0 }}>
                {new Date(log.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </span>
            </div>
          ))}
        </div>

        <div className="card-flat" style={{ padding: 20 }}>
          <h2 style={{ fontSize: 15, fontWeight: 700, marginBottom: 16 }}>Platform Roles</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
              <span>Job Seekers</span>
              <strong style={{ color: "var(--blue)" }}>{metrics.totalSeekers ?? 0}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
              <span>Recruiters</span>
              <strong style={{ color: "var(--purple)" }}>{metrics.totalRecruiters ?? 0}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
              <span>Published Jobs</span>
              <strong style={{ color: "var(--emerald)" }}>{metrics.publishedJobs ?? 0}</strong>
            </div>
          </div>
          <div style={{ marginTop: 20, paddingTop: 16, borderTop: "1px solid var(--line)" }}>
            <Link href="/admin/users">
              <button className="btn btn-outline" style={{ width: "100%", justifyContent: "center" }}>
                Manage Platform Users
              </button>
            </Link>
          </div>
        </div>
      </div>
    </PageShell>
  );
}

export default function DashboardPage() {
  const { user, loading } = useApp();

  if (loading) {
    return (
      <PageShell title="Loading Dashboard..." subtitle="Please wait">
        <div style={{ padding: 40, textAlign: "center", color: "var(--muted)" }}>Connecting to local database...</div>
      </PageShell>
    );
  }

  if (!user) {
    return (
      <PageShell title="Authentication Required" subtitle="Sign in to view your dashboard">
        <div className="card-flat" style={{ padding: 32, textAlign: "center" }}>
          <p style={{ marginBottom: 16 }}>You are not signed in.</p>
          <Link href="/login"><button className="btn btn-primary">Sign in / Register</button></Link>
        </div>
      </PageShell>
    );
  }

  if (user.role === "RECRUITER") return <RecruiterDashboard />;
  if (user.role === "ADMIN") return <AdminDashboard />;
  return <SeekerDashboard />;
}
