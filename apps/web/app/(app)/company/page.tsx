"use client";

import { useState, useEffect } from "react";
import { PageShell } from "@/components/sidebar";
import { useApp } from "@/lib/app-context";
import { CheckCircle2, Globe, Users, Building2, MapPin, Save, AlertCircle } from "lucide-react";

export default function CompanyPage() {
  const { user, refreshUser } = useApp();
  const [form, setForm] = useState({
    name: "",
    website: "",
    industry: "",
    size: "51–200",
    location: "",
    description: "",
  });
  const [verified, setVerified] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/company")
      .then((res) => res.json())
      .then((json) => {
        if (json.success && json.data) {
          const c = json.data;
          setForm({
            name: c.name || "",
            website: c.website || "",
            industry: c.industry || "",
            size: c.size || "51–200",
            location: c.location || "",
            description: c.description || "",
          });
          setVerified(c.verified || false);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/company", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setSaved(true);
        setTimeout(() => setSaved(false), 2500);
        await refreshUser();
      } else {
        alert(data.error?.message || "Failed to update company");
      }
    } catch {
      alert("Network error updating company profile");
    } finally {
      setSaving(false);
    }
  }

  return (
    <PageShell
      title="Company Profile"
      subtitle="Manage your organization profile, verification status, and brand identity"
      actions={
        <button
          id="btn-save-company"
          form="company-form"
          type="submit"
          className="btn btn-primary"
          disabled={saving}
        >
          {saved ? <><CheckCircle2 size={15} /> Saved to DB!</> : saving ? "Saving..." : <><Save size={15} /> Save Details</>}
        </button>
      }
    >
      <form id="company-form" onSubmit={handleSave}>
        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 22 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div className="card-flat" style={{ padding: 22 }}>
              <h2 style={{ fontSize: 14, fontWeight: 700, marginBottom: 16 }}>Company Details</h2>
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div>
                  <label className="label" htmlFor="company-name">Company name</label>
                  <input
                    id="company-name"
                    className="input"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                  />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <div>
                    <label className="label" htmlFor="company-industry">Industry</label>
                    <input
                      id="company-industry"
                      className="input"
                      value={form.industry}
                      onChange={(e) => setForm({ ...form, industry: e.target.value })}
                      placeholder="e.g. Cloud & Developer Tools"
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="company-size">Company size</label>
                    <select
                      id="company-size"
                      className="input"
                      value={form.size}
                      onChange={(e) => setForm({ ...form, size: e.target.value })}
                    >
                      {["1–10", "11–50", "51–200", "201–500", "501–1000", "1001–5000", "5000+"].map((s) => (
                        <option key={s} value={s}>{s} employees</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="company-location">
                    <MapPin size={12} style={{ display: "inline", marginRight: 4 }} /> Headquarters Location
                  </label>
                  <input
                    id="company-location"
                    className="input"
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    placeholder="San Francisco, CA"
                  />
                </div>
                <div>
                  <label className="label" htmlFor="company-website">
                    <Globe size={12} style={{ display: "inline", marginRight: 4 }} /> Website URL
                  </label>
                  <input
                    id="company-website"
                    className="input"
                    value={form.website}
                    onChange={(e) => setForm({ ...form, website: e.target.value })}
                    placeholder="https://company.com"
                  />
                </div>
                <div>
                  <label className="label" htmlFor="company-description">About the company</label>
                  <textarea
                    id="company-description"
                    className="input"
                    rows={5}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="Describe your mission, product, culture, and benefits..."
                  />
                </div>
              </div>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {/* Live Preview Card */}
            <div className="card-flat" style={{ padding: 20 }}>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 14, color: "var(--muted)" }}>Candidate View Preview</div>
              <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 12 }}>
                <div style={{ width: 52, height: 52, background: "var(--ink)", color: "#fff", borderRadius: 14, display: "grid", placeItems: "center", fontWeight: 800, fontSize: 22 }}>
                  {form.name?.[0] || "C"}
                </div>
                <div>
                  <div style={{ fontWeight: 800, fontSize: 16 }}>{form.name || "Company Name"}</div>
                  <div style={{ fontSize: 12, color: "var(--muted)" }}>{form.industry || "Industry not set"}</div>
                  {verified && <span className="badge badge-emerald" style={{ fontSize: 11, marginTop: 4 }}><CheckCircle2 size={9} /> Verified</span>}
                </div>
              </div>
              <div style={{ display: "flex", gap: 12, fontSize: 12, color: "var(--muted)", marginBottom: 12, flexWrap: "wrap" }}>
                <span><MapPin size={11} style={{ display: "inline" }} /> {form.location || "Location"}</span>
                <span><Users size={11} style={{ display: "inline" }} /> {form.size}</span>
              </div>
              <p style={{ fontSize: 13, color: "var(--ink-2)", lineHeight: 1.6 }}>{form.description || "Company summary will appear here."}</p>
            </div>

            {/* Verification status */}
            <div className="card-flat" style={{ padding: 20 }}>
              <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 10 }}>Platform Verification</div>
              {verified ? (
                <div style={{ display: "flex", gap: 10, alignItems: "center", padding: "10px 12px", background: "var(--emerald-light)", borderRadius: 9 }}>
                  <CheckCircle2 size={16} style={{ color: "var(--emerald)", flexShrink: 0 }} />
                  <div style={{ fontSize: 13 }}>
                    <div style={{ fontWeight: 600, color: "var(--emerald)" }}>Verified Employer</div>
                    <div style={{ color: "var(--muted)", fontSize: 12 }}>Your job postings display the verified trust badge.</div>
                  </div>
                </div>
              ) : (
                <div style={{ fontSize: 13, color: "var(--muted)", lineHeight: 1.5 }}>
                  Verification is managed by platform administrators in the Admin portal.
                </div>
              )}
            </div>
          </div>
        </div>
      </form>
    </PageShell>
  );
}
