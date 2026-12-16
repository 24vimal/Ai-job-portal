"use client";

import { useState } from "react";
import { X, Briefcase, CheckCircle2, Plus, Trash2 } from "lucide-react";

interface PostJobModalProps {
  onClose: () => void;
  onSuccess: (title: string) => void;
}

const SKILL_SUGGESTIONS = ["React", "TypeScript", "Node.js", "Python", "Go", "Figma", "SQL", "AWS", "Docker", "GraphQL"];

export function PostJobModal({ onClose, onSuccess }: PostJobModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    title: "",
    locationType: "Remote",
    type: "Full-time",
    location: "",
    salaryMin: "",
    salaryMax: "",
    currency: "USD",
    description: "",
    deadline: "",
  });
  const [requirements, setRequirements] = useState<string[]>([""]);
  const [tags, setTags] = useState<string[]>([]);

  function set(key: string, value: string) { setForm(f => ({ ...f, [key]: value })); }

  function addRequirement() { setRequirements(r => [...r, ""]); }
  function updateReq(i: number, v: string) { setRequirements(r => r.map((x, j) => j === i ? v : x)); }
  function removeReq(i: number) { setRequirements(r => r.filter((_, j) => j !== i)); }

  function toggleTag(t: string) {
    setTags(prev => prev.includes(t) ? prev.filter(x => x !== t) : [...prev, t]);
  }

  async function handleSubmit() {
    setSubmitting(true);
    try {
      const payload = {
        title: form.title,
        location: form.location,
        workMode: form.locationType.toUpperCase() === "ON-SITE" ? "ONSITE" : form.locationType.toUpperCase(),
        employmentType: form.type.toUpperCase().replace("-", "_"),
        salaryMin: form.salaryMin ? parseInt(form.salaryMin) : null,
        salaryMax: form.salaryMax ? parseInt(form.salaryMax) : null,
        currency: form.currency,
        deadline: form.deadline || null,
        description: form.description,
        requiredSkills: tags.length > 0 ? tags : ["General Engineering"],
        preferredSkills: requirements.filter(r => r.trim().length > 0),
        status: "PUBLISHED",
      };

      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        alert(data.error?.message || "Failed to post job");
        return;
      }

      onSuccess(form.title);
    } catch (err) {
      alert("Network error while creating job");
    } finally {
      setSubmitting(false);
    }
  }

  const isStep1Valid = form.title && form.location && form.locationType;
  const isStep2Valid = form.description && requirements.filter(r => r.trim()).length > 0;

  return (
    <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal" style={{ maxWidth: 620 }}>
        {/* Header */}
        <div className="modal-header">
          <div>
            <div style={{ fontWeight: 700, fontSize: 17 }}>Post a New Job</div>
            <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 2 }}>Step {step} of 3</div>
          </div>
          <button id="btn-close-post-job" className="btn btn-ghost btn-icon btn-sm" onClick={onClose}><X size={18} /></button>
        </div>

        {/* Step indicator */}
        <div style={{ display: "flex", padding: "0 24px", gap: 0 }}>
          {[1, 2, 3].map(s => (
            <div key={s} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, paddingBottom: 16 }}>
              <div style={{
                width: 28, height: 28, borderRadius: "50%",
                background: step > s ? "var(--green)" : step === s ? "var(--ink)" : "var(--line)",
                color: step >= s ? "#fff" : "var(--muted)",
                display: "grid", placeItems: "center", fontSize: 12, fontWeight: 700,
                transition: "background .2s",
              }}>
                {step > s ? <CheckCircle2 size={14} /> : s}
              </div>
              <span style={{ fontSize: 11, fontWeight: 500, color: step === s ? "var(--ink)" : "var(--muted)" }}>
                {s === 1 ? "Basics" : s === 2 ? "Details" : "Review"}
              </span>
            </div>
          ))}
        </div>

        <div className="modal-body" style={{ paddingTop: 4 }}>
          {/* Step 1: Basics */}
          {step === 1 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }} className="animate-fade">
              <div>
                <label className="label" htmlFor="new-job-title">Job title *</label>
                <input id="new-job-title" className="input" value={form.title} onChange={e => set("title", e.target.value)} placeholder="e.g. Senior Frontend Engineer" />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div>
                  <label className="label" htmlFor="new-job-loc-type">Work type *</label>
                  <select id="new-job-loc-type" className="input" value={form.locationType} onChange={e => set("locationType", e.target.value)}>
                    {["Remote", "Hybrid", "On-site"].map(t => <option key={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="new-job-type">Employment type *</label>
                  <select id="new-job-type" className="input" value={form.type} onChange={e => set("type", e.target.value)}>
                    {["Full-time", "Part-time", "Contract", "Internship"].map(t => <option key={t}>{t}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="label" htmlFor="new-job-location">Location *</label>
                <input id="new-job-location" className="input" value={form.location} onChange={e => set("location", e.target.value)} placeholder="e.g. San Francisco, CA or Remote" />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 80px", gap: 12 }}>
                <div>
                  <label className="label" htmlFor="new-job-salary-min">Salary min</label>
                  <input id="new-job-salary-min" className="input" type="number" value={form.salaryMin} onChange={e => set("salaryMin", e.target.value)} placeholder="120000" />
                </div>
                <div>
                  <label className="label" htmlFor="new-job-salary-max">Salary max</label>
                  <input id="new-job-salary-max" className="input" type="number" value={form.salaryMax} onChange={e => set("salaryMax", e.target.value)} placeholder="180000" />
                </div>
                <div>
                  <label className="label" htmlFor="new-job-currency">Currency</label>
                  <select id="new-job-currency" className="input" value={form.currency} onChange={e => set("currency", e.target.value)}>
                    {["USD", "EUR", "GBP"].map(c => <option key={c}>{c}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="label" htmlFor="new-job-deadline">Application deadline</label>
                <input id="new-job-deadline" className="input" type="date" value={form.deadline} onChange={e => set("deadline", e.target.value)} />
              </div>
            </div>
          )}

          {/* Step 2: Details */}
          {step === 2 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }} className="animate-fade">
              <div>
                <label className="label" htmlFor="new-job-description">Job description *</label>
                <textarea id="new-job-description" className="input" value={form.description} onChange={e => set("description", e.target.value)} rows={5} placeholder="Describe the role, team, and what the candidate will work on…" />
              </div>

              <div>
                <label className="label">Requirements *</label>
                <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                  {requirements.map((r, i) => (
                    <div key={i} style={{ display: "flex", gap: 7 }}>
                      <input
                        id={`requirement-${i}`}
                        className="input"
                        value={r}
                        onChange={e => updateReq(i, e.target.value)}
                        placeholder={`Requirement ${i + 1}`}
                        style={{ flex: 1 }}
                      />
                      {requirements.length > 1 && (
                        <button type="button" id={`btn-remove-req-${i}`} className="btn btn-danger btn-icon btn-sm" onClick={() => removeReq(i)}>
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  ))}
                  <button type="button" id="btn-add-requirement" className="btn btn-outline btn-sm" onClick={addRequirement} style={{ alignSelf: "flex-start" }}>
                    <Plus size={13} /> Add requirement
                  </button>
                </div>
              </div>

              <div>
                <label className="label">Skills & tags</label>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
                  {SKILL_SUGGESTIONS.map(t => (
                    <button
                      key={t}
                      type="button"
                      id={`tag-${t}`}
                      className={`btn btn-sm ${tags.includes(t) ? "btn-primary" : "btn-outline"}`}
                      onClick={() => toggleTag(t)}
                    >
                      {tags.includes(t) && <CheckCircle2 size={11} />} {t}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Review */}
          {step === 3 && (
            <div className="animate-fade" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ background: "var(--surface-2)", borderRadius: 12, padding: 18 }}>
                <div style={{ fontWeight: 800, fontSize: 18, marginBottom: 4 }}>{form.title}</div>
                <div style={{ fontSize: 13, color: "var(--muted)", marginBottom: 14 }}>
                  {form.locationType} · {form.type} · {form.location}
                </div>
                {(form.salaryMin || form.salaryMax) && (
                  <div style={{ fontSize: 13, marginBottom: 10 }}>
                    <strong>Salary:</strong> ${form.salaryMin || "?"} – ${form.salaryMax || "?"} {form.currency}
                  </div>
                )}
                {form.description && (
                  <p style={{ fontSize: 13, lineHeight: 1.6, color: "var(--ink-2)", marginBottom: 12 }}>
                    {form.description.slice(0, 200)}{form.description.length > 200 ? "…" : ""}
                  </p>
                )}
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {tags.map(t => <span key={t} className="tag">{t}</span>)}
                </div>
              </div>

              <div style={{ background: "var(--green-light)", border: "1px solid var(--green-mid)", borderRadius: 10, padding: "12px 16px", fontSize: 13, color: "var(--green)" }}>
                <CheckCircle2 size={14} style={{ display: "inline", marginRight: 6 }} />
                Job will be listed immediately and AI match scores will be computed for existing seekers.
              </div>

              <div>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>Requirements ({requirements.filter(r => r.trim()).length})</div>
                <ul style={{ paddingLeft: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 5 }}>
                  {requirements.filter(r => r.trim()).map((r, i) => (
                    <li key={i} style={{ display: "flex", gap: 8, fontSize: 13, color: "var(--ink-2)" }}>
                      <CheckCircle2 size={13} style={{ color: "var(--green)", marginTop: 2, flexShrink: 0 }} /> {r}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="modal-footer">
          {step > 1 && (
            <button id="btn-prev-step" className="btn btn-outline" onClick={() => setStep(s => (s - 1) as 1 | 2 | 3)}>← Back</button>
          )}
          <button id="btn-cancel-post-job" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          {step < 3 ? (
            <button
              id="btn-next-step"
              className="btn btn-primary"
              onClick={() => setStep(s => (s + 1) as 1 | 2 | 3)}
              disabled={step === 1 ? !isStep1Valid : !isStep2Valid}
            >
              Next →
            </button>
          ) : (
            <button id="btn-publish-job" className="btn btn-primary" disabled={submitting} onClick={handleSubmit}>
              <Briefcase size={15} />
              {submitting ? "Publishing…" : "Publish Job"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
