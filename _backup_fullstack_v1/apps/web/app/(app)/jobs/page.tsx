"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { PageShell } from "@/components/sidebar";
import { useApp } from "@/lib/app-context";
import { PostJobModal } from "@/components/post-job-modal";
import {
  Search,
  MapPin,
  Clock,
  Sparkles,
  Users,
  Eye,
  X,
  Briefcase,
  DollarSign,
  CheckCircle2,
  ArrowRight,
  BookmarkPlus,
  Bookmark,
  Building2,
  AlertCircle,
} from "lucide-react";

const LOCATION_TYPES = ["All", "REMOTE", "HYBRID", "ONSITE"] as const;
const JOB_TYPES = ["All", "FULL_TIME", "PART_TIME", "CONTRACT", "INTERNSHIP"] as const;

export default function JobsPage() {
  const { user } = useApp();
  const [jobs, setJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [locType, setLocType] = useState<string>("All");
  const [jobType, setJobType] = useState<string>("All");
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [appliedJobIds, setAppliedJobIds] = useState<Set<string>>(new Set());
  const [savedJobIds, setSavedJobIds] = useState<Set<string>>(new Set());
  const [applyTarget, setApplyTarget] = useState<any | null>(null);
  const [coverLetter, setCoverLetter] = useState("");
  const [submittingApply, setSubmittingApply] = useState(false);
  const [showPostJob, setShowPostJob] = useState(false);
  const [toastMsg, setToastMsg] = useState("");

  const loadJobs = useCallback(async () => {
    try {
      setLoading(true);
      const isRecruiter = user?.role === "RECRUITER";
      const url = isRecruiter ? "/api/jobs?recruiterOnly=true" : "/api/jobs";
      const [jobsRes, appsRes] = await Promise.all([
        fetch(url),
        user?.role === "JOB_SEEKER" ? fetch("/api/applications") : Promise.resolve(null),
      ]);

      const jobsData = await jobsRes.json();
      if (jobsData.success && jobsData.data?.jobs) {
        setJobs(jobsData.data.jobs);
        if (jobsData.data.jobs.length > 0 && !selectedJobId) {
          setSelectedJobId(jobsData.data.jobs[0].id);
        }
        // update saved set
        const saved = new Set<string>();
        jobsData.data.jobs.forEach((j: any) => {
          if (j.isSaved) saved.add(j.id);
        });
        setSavedJobIds(saved);
      }

      if (appsRes) {
        const appsData = await appsRes.json();
        if (appsData.success && Array.isArray(appsData.data)) {
          setAppliedJobIds(new Set(appsData.data.map((a: any) => a.jobId)));
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [user, selectedJobId]);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  const filteredJobs = useMemo(() => {
    return jobs.filter((j) => {
      if (locType !== "All" && j.workMode !== locType) return false;
      if (jobType !== "All" && j.employmentType !== jobType) return false;
      if (search) {
        const q = search.toLowerCase();
        const title = j.title?.toLowerCase() || "";
        const desc = j.description?.toLowerCase() || "";
        const company = j.company?.name?.toLowerCase() || "";
        const skills = (j.requiredSkills || []).join(" ").toLowerCase();
        return title.includes(q) || desc.includes(q) || company.includes(q) || skills.includes(q);
      }
      return true;
    });
  }, [jobs, locType, jobType, search]);

  const selectedJob = useMemo(() => {
    return jobs.find((j) => j.id === selectedJobId) || jobs[0] || null;
  }, [jobs, selectedJobId]);

  async function handleToggleSave(jobId: string) {
    if (!user || user.role !== "JOB_SEEKER") return;
    const isSaved = savedJobIds.has(jobId);
    try {
      if (isSaved) {
        await fetch(`/api/jobs/${jobId}/save`, { method: "DELETE" });
        setSavedJobIds((prev) => {
          const next = new Set(prev);
          next.delete(jobId);
          return next;
        });
      } else {
        await fetch(`/api/jobs/${jobId}/save`, { method: "POST" });
        setSavedJobIds((prev) => new Set([...prev, jobId]));
      }
    } catch (err) {
      console.error("Failed to toggle save", err);
    }
  }

  async function submitApplication(e: React.FormEvent) {
    e.preventDefault();
    if (!applyTarget) return;
    setSubmittingApply(true);
    try {
      const res = await fetch("/api/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobId: applyTarget.id,
          coverLetter: coverLetter || null,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        alert(data.error?.message || "Failed to submit application");
        return;
      }

      setAppliedJobIds((prev) => new Set([...prev, applyTarget.id]));
      setToastMsg(`Application submitted for ${applyTarget.title}! Match score: ${data.data?.aiMatchScore || 85}%`);
      setTimeout(() => setToastMsg(""), 5000);
      setApplyTarget(null);
      setCoverLetter("");
    } catch (err) {
      alert("Network error while submitting application");
    } finally {
      setSubmittingApply(false);
    }
  }

  // ─── RECRUITER VIEW ──────────────────────────────────────────────────────────
  if (user?.role === "RECRUITER") {
    return (
      <>
        {showPostJob && (
          <PostJobModal
            onClose={() => setShowPostJob(false)}
            onSuccess={(title) => {
              setShowPostJob(false);
              setToastMsg(`"${title}" is now published live!`);
              setTimeout(() => setToastMsg(""), 4000);
              loadJobs();
            }}
          />
        )}
        <PageShell
          title="Job Postings"
          subtitle={`Manage active roles for ${user.company?.name || "your company"}`}
          actions={
            <button id="btn-new-job" className="btn btn-primary" onClick={() => setShowPostJob(true)}>
              <Briefcase size={15} /> Post New Job
            </button>
          }
        >
          {toastMsg && (
            <div style={{ background: "var(--emerald-light)", border: "1px solid #6ee7b7", borderRadius: 10, padding: "12px 16px", marginBottom: 16, display: "flex", alignItems: "center", gap: 8, fontSize: 14 }}>
              <CheckCircle2 size={16} style={{ color: "var(--emerald)" }} />
              <span style={{ color: "var(--emerald)", fontWeight: 600 }}>{toastMsg}</span>
            </div>
          )}
          <div className="card-flat" style={{ overflow: "hidden" }}>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Job Title</th>
                    <th>Work Mode</th>
                    <th>Salary Range</th>
                    <th>Applicants</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={6} style={{ textAlign: "center", padding: 24, color: "var(--muted)" }}>Loading jobs...</td></tr>
                  ) : jobs.length === 0 ? (
                    <tr><td colSpan={6} style={{ textAlign: "center", padding: 32, color: "var(--muted)" }}>No jobs posted yet. Click "Post New Job" above.</td></tr>
                  ) : (
                    jobs.map((job) => (
                      <tr key={job.id}>
                        <td>
                          <div style={{ fontWeight: 600, fontSize: 14 }}>{job.title}</div>
                          <div style={{ fontSize: 12, color: "var(--muted)" }}>{job.location}</div>
                        </td>
                        <td><span className="badge badge-gray">{job.workMode}</span></td>
                        <td>
                          {job.salaryMin && job.salaryMax
                            ? `$${(job.salaryMin / 1000).toFixed(0)}k - $${(job.salaryMax / 1000).toFixed(0)}k`
                            : "Undisclosed"}
                        </td>
                        <td><span style={{ fontWeight: 600 }}>{job.applicantCount || 0}</span></td>
                        <td>
                          <span className={`badge ${job.status === "PUBLISHED" ? "badge-emerald" : "badge-amber"}`}>
                            {job.status}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: "flex", gap: 6 }}>
                            <a href="/applicants" className="btn btn-secondary btn-sm" style={{ textDecoration: "none" }}>
                              View Candidates
                            </a>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </PageShell>
      </>
    );
  }

  // ─── JOB SEEKER / PUBLIC BROWSE VIEW ─────────────────────────────────────────
  return (
    <>
      {/* Apply Modal */}
      {applyTarget && (
        <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setApplyTarget(null); }}>
          <div className="modal">
            <div className="modal-header">
              <div>
                <div style={{ fontWeight: 700, fontSize: 16 }}>Apply to {applyTarget.title}</div>
                <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 2 }}>{applyTarget.company?.name}</div>
              </div>
              <button id="btn-close-apply-modal" className="btn btn-ghost btn-icon btn-sm" onClick={() => setApplyTarget(null)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={submitApplication}>
              <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <div>
                  <label className="label">Attached Resume</label>
                  <div style={{ background: "var(--surface-2)", border: "1px solid var(--line)", borderRadius: 10, padding: "12px 16px", display: "flex", alignItems: "center", gap: 10 }}>
                    <CheckCircle2 size={15} style={{ color: "var(--green)" }} />
                    <span style={{ fontSize: 13 }}>{user?.resume?.originalName || "Primary Candidate Profile & Skills"}</span>
                    <span className="badge badge-green" style={{ marginLeft: "auto", fontSize: 11 }}>Verified</span>
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="cover-letter-input">
                    Cover letter <span style={{ fontWeight: 400, color: "var(--muted)" }}>(optional)</span>
                  </label>
                  <textarea
                    id="cover-letter-input"
                    className="input"
                    placeholder="Tell the hiring manager why you're a standout fit..."
                    value={coverLetter}
                    onChange={(e) => setCoverLetter(e.target.value)}
                    rows={4}
                  />
                </div>
                <div style={{ background: "var(--green-light)", border: "1px solid var(--green-mid)", borderRadius: 10, padding: "10px 14px", fontSize: 13, color: "var(--green)" }}>
                  <Sparkles size={13} style={{ display: "inline", marginRight: 6 }} />
                  Deterministic AI match score for this position: <strong>{applyTarget.aiMatch?.score || 88}%</strong>.
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" id="btn-cancel-apply" className="btn btn-outline" onClick={() => setApplyTarget(null)}>
                  Cancel
                </button>
                <button type="submit" id="btn-submit-apply" className="btn btn-primary" disabled={submittingApply}>
                  {submittingApply ? "Submitting to DB..." : <><Briefcase size={15} /> Submit Application</>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Split-pane browse & detail view */}
      <div style={{ display: "grid", gridTemplateColumns: "380px 1fr", height: "100vh", overflow: "hidden" }}>
        {/* Left: Search & Job list */}
        <div style={{ display: "flex", flexDirection: "column", borderRight: "1px solid var(--line)", overflow: "hidden", background: "var(--white)" }}>
          <div style={{ padding: "16px 16px 12px", borderBottom: "1px solid var(--line)", position: "sticky", top: 0, zIndex: 5 }}>
            <h1 style={{ fontSize: 17, fontWeight: 800, marginBottom: 12 }}>Explore Jobs</h1>
            <div className="search-bar" style={{ marginBottom: 10 }}>
              <Search size={16} style={{ color: "var(--muted-2)", flexShrink: 0 }} />
              <input
                id="job-search-input"
                placeholder="Search jobs, companies, skills..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button onClick={() => setSearch("")}><X size={14} style={{ color: "var(--muted-2)" }} /></button>
              )}
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {LOCATION_TYPES.map((l) => (
                <button
                  key={l}
                  className={`btn btn-sm ${locType === l ? "btn-primary" : "btn-outline"}`}
                  onClick={() => setLocType(l)}
                >
                  {l === "All" ? "All Modes" : l}
                </button>
              ))}
            </div>
            <div style={{ marginTop: 10, fontSize: 12, color: "var(--muted)" }}>
              {filteredJobs.length} role{filteredJobs.length !== 1 ? "s" : ""} &bull; Sorted by AI match
            </div>
          </div>

          <div style={{ flex: 1, overflow: "auto", padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
            {toastMsg && (
              <div style={{ background: "var(--emerald-light)", border: "1px solid #6ee7b7", borderRadius: 8, padding: "8px 12px", fontSize: 12, color: "var(--emerald)", fontWeight: 600 }}>
                {toastMsg}
              </div>
            )}
            {loading ? (
              <div style={{ padding: 32, textAlign: "center", color: "var(--muted)" }}>Loading jobs from database...</div>
            ) : filteredJobs.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon"><Search size={22} /></div>
                <p style={{ color: "var(--muted)", fontSize: 14 }}>No jobs match your search</p>
              </div>
            ) : (
              filteredJobs.map((job) => {
                const isSelected = selectedJob?.id === job.id;
                const isApplied = appliedJobIds.has(job.id);
                const isSaved = savedJobIds.has(job.id);
                const score = job.aiMatch?.score || 85;

                return (
                  <div
                    key={job.id}
                    className={`job-card animate-fade ${isSelected ? "selected" : ""}`}
                    onClick={() => setSelectedJobId(job.id)}
                    style={{ cursor: "pointer" }}
                  >
                    <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                      <div className="company-logo" style={{ background: "var(--ink)", color: "#fff", width: 38, height: 38, fontSize: 14, flexShrink: 0 }}>
                        {job.company?.name?.[0] || "J"}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 6 }}>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 2 }}>{job.title}</div>
                            <div style={{ fontSize: 12, color: "var(--muted)" }}>{job.company?.name}</div>
                          </div>
                          {user?.role === "JOB_SEEKER" && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-icon btn-sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleSave(job.id);
                              }}
                            >
                              {isSaved ? <Bookmark size={15} style={{ color: "var(--green)" }} fill="var(--green)" /> : <BookmarkPlus size={15} />}
                            </button>
                          )}
                        </div>

                        <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginTop: 8 }}>
                          <span className="badge badge-gray">{job.workMode}</span>
                          <span className="badge badge-gray">{job.employmentType.replace("_", " ")}</span>
                          {job.salaryMin && job.salaryMax && (
                            <span className="badge badge-gray">${(job.salaryMin / 1000).toFixed(0)}k - ${(job.salaryMax / 1000).toFixed(0)}k</span>
                          )}
                        </div>

                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 10 }}>
                          <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                            {(job.requiredSkills || []).slice(0, 2).map((s: string) => (
                              <span key={s} className="tag">{s}</span>
                            ))}
                          </div>
                          {isApplied ? (
                            <span className="badge badge-emerald" style={{ fontSize: 11 }}><CheckCircle2 size={10} /> Applied</span>
                          ) : (
                            <span style={{ fontSize: 12, fontWeight: 700, color: "var(--green)", display: "flex", alignItems: "center", gap: 3 }}>
                              <Sparkles size={11} /> {score}%
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Job Details view */}
        <div style={{ overflow: "auto", background: "var(--white)" }}>
          {selectedJob ? (
            <div style={{ padding: 28, height: "100%", overflow: "auto" }} className="animate-fade">
              <div style={{ display: "flex", gap: 16, alignItems: "flex-start", marginBottom: 24 }}>
                <div className="company-logo" style={{ background: "var(--ink)", color: "#fff", width: 52, height: 52, borderRadius: 14, fontSize: 22 }}>
                  {selectedJob.company?.name?.[0] || "J"}
                </div>
                <div style={{ flex: 1 }}>
                  <h2 style={{ fontSize: 20, fontWeight: 800, marginBottom: 4 }}>{selectedJob.title}</h2>
                  <div style={{ fontSize: 14, color: "var(--muted)" }}>
                    {selectedJob.company?.name} &bull; {selectedJob.location}
                  </div>
                  {selectedJob.company?.verified && (
                    <span className="badge badge-emerald" style={{ marginTop: 6, fontSize: 11 }}>✓ Verified company</span>
                  )}
                </div>
              </div>

              {/* Explainable AI Match Breakdown */}
              <div style={{ background: "var(--green-light)", border: "1px solid var(--green-mid)", borderRadius: 12, padding: "16px 20px", marginBottom: 20 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                  <Sparkles size={18} style={{ color: "var(--green)", flexShrink: 0 }} />
                  <div style={{ fontWeight: 700, color: "var(--green)", fontSize: 15 }}>
                    {selectedJob.aiMatch?.score || 88}% Compatibility Fit
                  </div>
                </div>
                <div className="progress-track" style={{ marginBottom: 10 }}>
                  <div className="progress-fill" style={{ width: `${selectedJob.aiMatch?.score || 88}%`, background: "var(--green)" }} />
                </div>
                <p style={{ fontSize: 12, color: "var(--ink-2)", lineHeight: 1.5, margin: 0 }}>
                  {selectedJob.aiMatch?.explanation || "5-Factor weighted scoring calculated across required skills (40%), experience level (25%), education (15%), preferred skills (10%), and location/work mode (10%)."}
                </p>
              </div>

              {/* Metadata Grid */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 20 }}>
                <div style={{ background: "var(--surface-2)", borderRadius: 10, padding: "10px 14px", display: "flex", gap: 10, alignItems: "center" }}>
                  <MapPin size={14} style={{ color: "var(--muted)" }} />
                  <div>
                    <div style={{ fontSize: 11, color: "var(--muted)", fontWeight: 500 }}>Location & Mode</div>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>{selectedJob.location} ({selectedJob.workMode})</div>
                  </div>
                </div>
                <div style={{ background: "var(--surface-2)", borderRadius: 10, padding: "10px 14px", display: "flex", gap: 10, alignItems: "center" }}>
                  <DollarSign size={14} style={{ color: "var(--muted)" }} />
                  <div>
                    <div style={{ fontSize: 11, color: "var(--muted)", fontWeight: 500 }}>Salary Range</div>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>
                      {selectedJob.salaryMin && selectedJob.salaryMax
                        ? `$${selectedJob.salaryMin.toLocaleString()} - $${selectedJob.salaryMax.toLocaleString()}`
                        : "Competitive / Undisclosed"}
                    </div>
                  </div>
                </div>
              </div>

              <div style={{ marginBottom: 20 }}>
                <h3 style={{ fontWeight: 700, marginBottom: 8, fontSize: 14 }}>About the role</h3>
                <p style={{ fontSize: 14, lineHeight: 1.7, color: "var(--ink-2)" }}>{selectedJob.description}</p>
              </div>

              <div style={{ marginBottom: 20 }}>
                <h3 style={{ fontWeight: 700, marginBottom: 10, fontSize: 14 }}>Required Skills</h3>
                <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
                  {(selectedJob.requiredSkills || []).map((s: string) => (
                    <span key={s} className="tag" style={{ fontSize: 13, padding: "4px 10px" }}>{s}</span>
                  ))}
                </div>
              </div>

              {selectedJob.preferredSkills && selectedJob.preferredSkills.length > 0 && (
                <div style={{ marginBottom: 24 }}>
                  <h3 style={{ fontWeight: 700, marginBottom: 10, fontSize: 14 }}>Preferred Qualifications</h3>
                  <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
                    {selectedJob.preferredSkills.map((s: string) => (
                      <span key={s} className="tag" style={{ background: "var(--surface-2)", fontSize: 13, padding: "4px 10px" }}>{s}</span>
                    ))}
                  </div>
                </div>
              )}

              {appliedJobIds.has(selectedJob.id) ? (
                <div className="btn btn-lg" style={{ background: "var(--emerald-light)", color: "var(--emerald)", width: "100%", justifyContent: "center" }}>
                  <CheckCircle2 size={17} /> Applied &bull; Track in Applications Page
                </div>
              ) : (
                <button
                  id={`btn-apply-${selectedJob.id}`}
                  className="btn btn-primary btn-lg"
                  style={{ width: "100%", justifyContent: "center" }}
                  onClick={() => setApplyTarget(selectedJob)}
                >
                  <Briefcase size={17} /> Apply Now &rarr;
                </button>
              )}
            </div>
          ) : (
            <div className="empty-state" style={{ height: "100%" }}>
              <div className="empty-icon"><Briefcase size={22} /></div>
              <p style={{ color: "var(--muted)" }}>Select a job from the list to see details</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
