"use client";

import { useState, useEffect } from "react";
import { PageShell } from "@/components/sidebar";
import { useApp } from "@/lib/app-context";
import { Save, Plus, X, Globe, Github, Linkedin, MapPin, Briefcase, GraduationCap, CheckCircle2 } from "lucide-react";

export default function ProfilePage() {
  const { user, refreshUser } = useApp();

  const [form, setForm] = useState({
    name: "",
    headline: "",
    summary: "",
    location: "",
    phone: "",
    linkedinUrl: "",
    githubUrl: "",
    portfolioUrl: "",
  });
  const [skills, setSkills] = useState<string[]>([]);
  const [newSkill, setNewSkill] = useState("");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/profile")
      .then((res) => res.json())
      .then((json) => {
        if (json.success && json.data) {
          const d = json.data;
          setForm({
            name: d.name || "",
            headline: d.headline || "",
            summary: d.summary || "",
            location: d.location || "",
            phone: d.phone || "",
            linkedinUrl: d.linkedinUrl || "",
            githubUrl: d.githubUrl || "",
            portfolioUrl: d.portfolioUrl || "",
          });
          setSkills(d.skills || []);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  function set(key: string, value: any) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function addSkill() {
    const s = newSkill.trim();
    if (s && !skills.includes(s)) setSkills((prev) => [...prev, s]);
    setNewSkill("");
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          skills,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setSaved(true);
        setTimeout(() => setSaved(false), 3000);
        await refreshUser();
      } else {
        alert(data.error?.message || "Failed to update profile");
      }
    } catch {
      alert("Network error updating profile");
    } finally {
      setSaving(false);
    }
  }

  return (
    <PageShell
      title="My Seeker Profile"
      subtitle="Edit your candidate profile and skill competencies in PostgreSQL / SQLite"
      actions={
        <button
          id="btn-save-profile"
          form="profile-form"
          type="submit"
          className="btn btn-primary"
          disabled={saving}
        >
          {saved ? <><CheckCircle2 size={15} /> Saved to DB!</> : saving ? "Saving..." : <><Save size={15} /> Save Changes</>}
        </button>
      }
    >
      <form id="profile-form" onSubmit={handleSave}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 22 }}>
          {/* Left Column */}
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div className="card-flat" style={{ padding: 22 }}>
              <h2 style={{ fontSize: 14, fontWeight: 700, marginBottom: 16 }}>Basic Information</h2>
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div>
                  <label className="label" htmlFor="profile-name">Full name</label>
                  <input id="profile-name" className="input" value={form.name} onChange={(e) => set("name", e.target.value)} required />
                </div>
                <div>
                  <label className="label" htmlFor="profile-headline">Professional headline</label>
                  <input id="profile-headline" className="input" value={form.headline} onChange={(e) => set("headline", e.target.value)} placeholder="Senior Full Stack Engineer &bull; React &bull; Node.js &bull; AWS" />
                </div>
                <div>
                  <label className="label" htmlFor="profile-summary">Summary & Bio</label>
                  <textarea id="profile-summary" className="input" value={form.summary} onChange={(e) => set("summary", e.target.value)} rows={4} placeholder="Summarize your experience, passion, and accomplishments..." />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <div>
                    <label className="label" htmlFor="profile-location"><MapPin size={12} style={{ display: "inline", marginRight: 4 }} />Location</label>
                    <input id="profile-location" className="input" value={form.location} onChange={(e) => set("location", e.target.value)} placeholder="San Francisco, CA" />
                  </div>
                  <div>
                    <label className="label" htmlFor="profile-phone">Phone number</label>
                    <input id="profile-phone" className="input" value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+1 (555) 000-0000" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column */}
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            {/* Skills */}
            <div className="card-flat" style={{ padding: 22 }}>
              <h2 style={{ fontSize: 14, fontWeight: 700, marginBottom: 16 }}>Skills & Competencies (AI Match Signals)</h2>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginBottom: 12 }}>
                {skills.map((s) => (
                  <span key={s} className="badge badge-green" style={{ gap: 5 }}>
                    {s}
                    <button
                      type="button"
                      id={`btn-remove-skill-${s}`}
                      onClick={() => setSkills((prev) => prev.filter((x) => x !== s))}
                      style={{ background: "none", border: "none", cursor: "pointer", color: "inherit", padding: 0, lineHeight: 1 }}
                    >
                      <X size={11} />
                    </button>
                  </span>
                ))}
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  id="add-skill-input"
                  className="input"
                  value={newSkill}
                  onChange={(e) => setNewSkill(e.target.value)}
                  placeholder="Add skill (e.g. Next.js, Docker, Python)..."
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addSkill())}
                  style={{ flex: 1 }}
                />
                <button id="btn-add-skill" type="button" className="btn btn-secondary" onClick={addSkill}>
                  <Plus size={15} /> Add
                </button>
              </div>
            </div>

            {/* Links */}
            <div className="card-flat" style={{ padding: 22 }}>
              <h2 style={{ fontSize: 14, fontWeight: 700, marginBottom: 16 }}>Social & Portfolio Links</h2>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div>
                  <label className="label" htmlFor="profile-linkedin" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <Linkedin size={14} /> LinkedIn URL
                  </label>
                  <input id="profile-linkedin" className="input" value={form.linkedinUrl} onChange={(e) => set("linkedinUrl", e.target.value)} placeholder="https://linkedin.com/in/username" />
                </div>
                <div>
                  <label className="label" htmlFor="profile-github" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <Github size={14} /> GitHub URL
                  </label>
                  <input id="profile-github" className="input" value={form.githubUrl} onChange={(e) => set("githubUrl", e.target.value)} placeholder="https://github.com/username" />
                </div>
                <div>
                  <label className="label" htmlFor="profile-portfolio" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <Globe size={14} /> Portfolio URL
                  </label>
                  <input id="profile-portfolio" className="input" value={form.portfolioUrl} onChange={(e) => set("portfolioUrl", e.target.value)} placeholder="https://myportfolio.dev" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </form>
    </PageShell>
  );
}
