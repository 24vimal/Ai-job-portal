"use client";

import { useState, useEffect, useCallback } from "react";
import { PageShell } from "@/components/sidebar";
import { CheckCircle2, Globe, MapPin, Users, Building2, Search } from "lucide-react";
import { useApp } from "@/lib/app-context";
import Link from "next/link";

export default function AdminCompaniesPage() {
  const { user } = useApp();
  const [companies, setCompanies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [toastMsg, setToastMsg] = useState("");

  const loadCompanies = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/admin/companies");
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setCompanies(data.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCompanies();
  }, [loadCompanies]);

  async function toggleVerify(companyId: string, currentVerified: boolean, companyName: string) {
    try {
      const res = await fetch("/api/admin/companies", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId, verified: !currentVerified }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        alert(data.error?.message || "Failed to update company verification");
        return;
      }
      setToastMsg(`Verification for ${companyName} updated to ${!currentVerified ? "Verified" : "Unverified"}`);
      setTimeout(() => setToastMsg(""), 4000);
      await loadCompanies();
    } catch {
      alert("Network error updating verification");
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

  const filtered = companies.filter((c) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      c.name?.toLowerCase().includes(q) ||
      c.industry?.toLowerCase().includes(q) ||
      c.location?.toLowerCase().includes(q)
    );
  });

  return (
    <PageShell
      title="Company Management"
      subtitle={`${companies.length} registered employer organizations in local database`}
    >
      {toastMsg && (
        <div style={{ background: "var(--emerald-light)", border: "1px solid #6ee7b7", borderRadius: 10, padding: "12px 16px", marginBottom: 16, display: "flex", alignItems: "center", gap: 8, fontSize: 14 }}>
          <CheckCircle2 size={16} style={{ color: "var(--emerald)" }} />
          <span style={{ color: "var(--emerald)", fontWeight: 600 }}>{toastMsg}</span>
        </div>
      )}

      {/* Stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 14, marginBottom: 20 }}>
        <div className="stat-card">
          <div className="stat-value">{companies.length}</div>
          <div className="stat-label">Total Companies</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ color: "var(--emerald)" }}>
            {companies.filter((c) => c.verified).length}
          </div>
          <div className="stat-label">Verified Trust Badged</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ color: "var(--amber)" }}>
            {companies.filter((c) => !c.verified).length}
          </div>
          <div className="stat-label">Pending Verification</div>
        </div>
      </div>

      {/* Search */}
      <div style={{ marginBottom: 16 }}>
        <div className="search-bar" style={{ maxWidth: 340 }}>
          <Search size={15} style={{ color: "var(--muted-2)", flexShrink: 0 }} />
          <input
            id="admin-company-search"
            placeholder="Search companies..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <div style={{ padding: 40, textAlign: "center", color: "var(--muted)" }}>Loading companies...</div>
      ) : filtered.length === 0 ? (
        <div className="empty-state card-flat" style={{ padding: 40 }}>
          <div className="empty-icon"><Building2 size={22} /></div>
          <p style={{ color: "var(--muted)" }}>No companies match search criteria</p>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", gap: 16 }}>
          {filtered.map((company) => (
            <div key={company.id} className="card" style={{ padding: 20 }}>
              <div style={{ display: "flex", gap: 14, alignItems: "flex-start", marginBottom: 14 }}>
                <div style={{ width: 48, height: 48, background: "var(--ink)", color: "#fff", borderRadius: 12, display: "grid", placeItems: "center", fontWeight: 800, fontSize: 20, flexShrink: 0 }}>
                  {company.name?.[0] || "C"}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 3 }}>
                    <span style={{ fontWeight: 700, fontSize: 15 }}>{company.name}</span>
                    {company.verified && (
                      <span className="badge badge-emerald" style={{ fontSize: 10 }}>
                        <CheckCircle2 size={9} /> Verified
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 13, color: "var(--muted)" }}>{company.industry || "General Industry"}</div>
                </div>
              </div>

              <div style={{ display: "flex", gap: 14, fontSize: 12, color: "var(--muted)", marginBottom: 14, flexWrap: "wrap" }}>
                <span><MapPin size={11} style={{ display: "inline" }} /> {company.location || "Location not set"}</span>
                <span><Users size={11} style={{ display: "inline" }} /> {company.size || "Company size"}</span>
              </div>

              <p style={{ fontSize: 13, color: "var(--ink-2)", lineHeight: 1.6, marginBottom: 16 }}>
                {company.description ? (company.description.length > 120 ? `${company.description.slice(0, 120)}...` : company.description) : "No description provided."}
              </p>

              <div style={{ display: "flex", gap: 8 }}>
                <button
                  className={`btn btn-sm ${company.verified ? "btn-outline" : "btn-primary"}`}
                  onClick={() => toggleVerify(company.id, company.verified, company.name)}
                >
                  <CheckCircle2 size={13} />
                  {company.verified ? "Revoke Verification" : "Verify Employer"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </PageShell>
  );
}
