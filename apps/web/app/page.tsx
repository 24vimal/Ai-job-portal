"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Sparkles, Briefcase, Users, Shield, Zap, TrendingUp, Star, ArrowRight } from "lucide-react";
import { useApp, Role } from "@/lib/app-context";

function StatBubble({ value, label }: { value: string; label: string }) {
  return (
    <div style={{ textAlign: "center" }}>
      <div style={{ fontSize: 28, fontWeight: 800, color: "var(--lime)", lineHeight: 1.1 }}>{value}</div>
      <div style={{ fontSize: 12, color: "rgba(255,255,255,.65)", marginTop: 3 }}>{label}</div>
    </div>
  );
}

interface FeaturedJob {
  id: string;
  title: string;
  location: string;
  workMode: string;
  salaryMin?: number;
  salaryMax?: number;
  currency: string;
  company: { name: string };
  aiMatch?: { score: number } | null;
}

export default function LandingPage() {
  const { user, demoLogin } = useApp();
  const router = useRouter();
  const [jobs, setJobs] = useState<FeaturedJob[]>([]);
  const [loadingRole, setLoadingRole] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/jobs?limit=4")
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.data?.jobs) {
          setJobs(data.data.jobs);
        }
      })
      .catch(() => {});
  }, []);

  async function handleDemoLogin(role: Role) {
    setLoadingRole(role);
    try {
      await demoLogin(role);
      router.push("/dashboard");
    } finally {
      setLoadingRole(null);
    }
  }

  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(135deg, #0a1f17 0%, #0e2d22 40%, #123e32 70%, #1a5230 100%)" }}>
      {/* Navigation */}
      <header style={{ padding: "18px 40px", display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: "1px solid rgba(255,255,255,.08)" }}>
        <Link href="/" style={{ display: "flex", alignItems: "center", gap: 10, textDecoration: "none" }}>
          <div style={{ width: 36, height: 36, background: "var(--lime)", borderRadius: 10, display: "grid", placeItems: "center", color: "#1a3d20", fontWeight: 800, fontSize: 16 }}>H</div>
          <span style={{ color: "#fff", fontWeight: 700, fontSize: 18 }}>hirable</span>
          <span style={{ fontSize: 10, fontWeight: 500, background: "rgba(255,255,255,.12)", color: "rgba(255,255,255,.7)", borderRadius: 99, padding: "2px 8px", letterSpacing: ".1em" }}>Full-Stack</span>
        </Link>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          {user ? (
            <Link href="/dashboard" className="btn" style={{ background: "var(--lime)", color: "#1a3d20", fontWeight: 700, textDecoration: "none" }}>
              Dashboard ({user.name.split(" ")[0]}) &rarr;
            </Link>
          ) : (
            <>
              <Link href="/login" id="btn-login-nav" className="btn btn-outline" style={{ borderColor: "rgba(255,255,255,.2)", color: "rgba(255,255,255,.85)", textDecoration: "none" }}>
                Sign in
              </Link>
              <Link href="/register" id="btn-signup-nav" className="btn" style={{ background: "var(--lime)", color: "#1a3d20", fontWeight: 700, textDecoration: "none" }}>
                Get started
              </Link>
            </>
          )}
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section style={{ padding: "80px 40px 60px", maxWidth: 1100, margin: "0 auto", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 60, alignItems: "center" }}>
          <div className="animate-fade">
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "rgba(217,239,146,.12)", border: "1px solid rgba(217,239,146,.25)", borderRadius: 99, padding: "6px 14px", marginBottom: 24 }}>
              <Sparkles size={13} style={{ color: "var(--lime)" }} />
              <span style={{ fontSize: 12, color: "rgba(255,255,255,.8)", fontWeight: 500 }}>Deterministic AI Matching &bull; Local PostgreSQL / SQLite Ready</span>
            </div>
            <h1 className="serif" style={{ fontSize: 56, color: "#fff", lineHeight: 1.07, letterSpacing: "-.02em", marginBottom: 20 }}>
              Good work should find <em style={{ color: "var(--lime)", fontStyle: "italic" }}>good people.</em>
            </h1>
            <p style={{ color: "rgba(255,255,255,.65)", fontSize: 16, lineHeight: 1.7, marginBottom: 36, maxWidth: 480 }}>
              A calmer way to find your next role, meet thoughtful teams, and make every application count — powered by explainable AI and persistent local data.
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 420 }}>
              <p style={{ fontSize: 12, fontWeight: 600, color: "rgba(255,255,255,.5)", textTransform: "uppercase", letterSpacing: ".08em" }}>⚡ Quick Dev Role Login (Database Seeded) &rarr;</p>
              <div style={{ display: "flex", gap: 10 }}>
                <button
                  id="btn-demo-seeker"
                  disabled={loadingRole !== null}
                  className="btn btn-lg"
                  style={{ background: "var(--lime)", color: "#1a3d20", fontWeight: 700, flex: 1 }}
                  onClick={() => handleDemoLogin("JOB_SEEKER")}
                >
                  <Briefcase size={17} /> {loadingRole === "JOB_SEEKER" ? "Signing in..." : "Job Seeker"}
                </button>
                <button
                  id="btn-demo-recruiter"
                  disabled={loadingRole !== null}
                  className="btn btn-lg"
                  style={{ background: "rgba(255,255,255,.1)", color: "#fff", border: "1px solid rgba(255,255,255,.2)", flex: 1 }}
                  onClick={() => handleDemoLogin("RECRUITER")}
                >
                  <Users size={17} /> {loadingRole === "RECRUITER" ? "Signing in..." : "Recruiter"}
                </button>
              </div>
              <button
                id="btn-demo-admin"
                disabled={loadingRole !== null}
                className="btn"
                style={{ background: "rgba(255,255,255,.06)", color: "rgba(255,255,255,.6)", border: "1px solid rgba(255,255,255,.1)", fontSize: 13 }}
                onClick={() => handleDemoLogin("ADMIN")}
              >
                <Shield size={14} /> {loadingRole === "ADMIN" ? "Signing in..." : "Admin view (Audit & Users)"}
              </button>
            </div>
          </div>

          {/* Featured Live Jobs Feed */}
          <div className="animate-fade" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: "rgba(255,255,255,.45)", textTransform: "uppercase", letterSpacing: ".1em", marginBottom: 4 }}>
              Live Database Openings ({jobs.length})
            </div>
            {jobs.length > 0 ? (
              jobs.map((job) => (
                <div
                  key={job.id}
                  onClick={() => router.push("/jobs")}
                  className="glass-card"
                  style={{ padding: "18px 20px", display: "flex", gap: 14, alignItems: "flex-start", cursor: "pointer", transition: "transform .2s" }}
                  onMouseEnter={(e) => (e.currentTarget.style.transform = "translateY(-2px)")}
                  onMouseLeave={(e) => (e.currentTarget.style.transform = "")}
                >
                  <div style={{ width: 42, height: 42, background: "var(--lime)", color: "#1a3d20", borderRadius: 10, display: "grid", placeItems: "center", fontWeight: 800, fontSize: 17, flexShrink: 0 }}>
                    {job.company?.name?.[0] || "J"}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 14, color: "#fff", marginBottom: 2 }}>{job.title}</div>
                    <div style={{ fontSize: 12, color: "rgba(255,255,255,.65)" }}>{job.company?.name} &bull; {job.location} ({job.workMode})</div>
                    <div style={{ marginTop: 8, display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {job.salaryMin && job.salaryMax && (
                        <span style={{ fontSize: 11, background: "rgba(255,255,255,.12)", color: "rgba(255,255,255,.9)", borderRadius: 6, padding: "2px 8px" }}>
                          ${(job.salaryMin / 1000).toFixed(0)}k - ${(job.salaryMax / 1000).toFixed(0)}k
                        </span>
                      )}
                      <span style={{ fontSize: 11, background: "rgba(217,239,146,.2)", color: "var(--lime)", borderRadius: 6, padding: "2px 8px", display: "flex", alignItems: "center", gap: 4 }}>
                        <Sparkles size={9} /> Explainable AI Match
                      </span>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="glass-card" style={{ padding: "24px", textAlign: "center", color: "rgba(255,255,255,.6)" }}>
                Loading jobs from local database...
              </div>
            )}
          </div>
        </section>

        {/* Stats */}
        <section style={{ borderTop: "1px solid rgba(255,255,255,.08)", borderBottom: "1px solid rgba(255,255,255,.08)", padding: "40px 40px", display: "flex", justifyContent: "center", gap: 80, flexWrap: "wrap" }}>
          <StatBubble value="100%" label="Database Persistence" />
          <StatBubble value="5-Factor" label="AI Explainable Engine" />
          <StatBubble value="Strict" label="RBAC Access Control" />
          <StatBubble value="AWS-Ready" label="CDK Architecture" />
        </section>

        {/* Features */}
        <section style={{ padding: "80px 40px", maxWidth: 1100, margin: "0 auto" }}>
          <h2 className="serif" style={{ color: "#fff", fontSize: 38, textAlign: "center", marginBottom: 12 }}>Why teams choose Hirable</h2>
          <p style={{ color: "rgba(255,255,255,.5)", textAlign: "center", marginBottom: 52, fontSize: 15 }}>
            Designed for quality and transparency. Every feature backed by a real server API.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 24 }}>
            {[
              { icon: <Sparkles size={22} style={{ color: "var(--lime)" }} />, title: "Deterministic AI Matching", desc: "Every job calculates your fit percentage across 5 weighted factors with transparent reasoning." },
              { icon: <Zap size={22} style={{ color: "var(--lime)" }} />, title: "Server-Side Verification", desc: "Recruiter ownership, seeker application integrity, and secure HTTP-only session cookies." },
              { icon: <TrendingUp size={22} style={{ color: "var(--lime)" }} />, title: "Real-time Metrics & Audit", desc: "Track platform views, applications, and status history with complete audit logging." },
              { icon: <Shield size={22} style={{ color: "var(--lime)" }} />, title: "Private Resume Storage", desc: "Resumes stored securely outside the public web root with mime validation and role-gated streaming." },
              { icon: <Star size={22} style={{ color: "var(--lime)" }} />, title: "Status History Trail", desc: "Every application status change records who made the change, timestamp, and optional notes." },
              { icon: <ArrowRight size={22} style={{ color: "var(--lime)" }} />, title: "AWS Deployment Ready", desc: "Complete CDK Phase 1 foundation stack and step-by-step manual AWS handoff documentation." },
            ].map(({ icon, title, desc }) => (
              <div key={title} className="glass-card" style={{ padding: "24px" }}>
                <div style={{ marginBottom: 14 }}>{icon}</div>
                <div style={{ fontWeight: 700, color: "#fff", marginBottom: 8 }}>{title}</div>
                <div style={{ fontSize: 13, color: "rgba(255,255,255,.55)", lineHeight: 1.6 }}>{desc}</div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer style={{ borderTop: "1px solid rgba(255,255,255,.08)", padding: "28px 40px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16 }}>
        <span style={{ fontSize: 13, color: "rgba(255,255,255,.35)" }}>&copy; 2026 Hirable Platform. Full-stack recruitment portal.</span>
        <div style={{ display: "flex", gap: 20 }}>
          <Link href="/login" style={{ fontSize: 13, color: "rgba(255,255,255,.6)", textDecoration: "none" }}>Sign In</Link>
          <Link href="/register" style={{ fontSize: 13, color: "rgba(255,255,255,.6)", textDecoration: "none" }}>Register</Link>
        </div>
      </footer>
    </div>
  );
}
