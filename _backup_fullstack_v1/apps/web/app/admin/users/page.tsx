"use client";

import { useState, useEffect, useCallback } from "react";
import { PageShell } from "@/components/sidebar";
import { Search, Shield, ShieldOff, AlertCircle, CheckCircle2 } from "lucide-react";
import { useApp } from "@/lib/app-context";
import Link from "next/link";

const ROLE_BADGE: Record<string, { label: string; className: string }> = {
  JOB_SEEKER: { label: "Job Seeker", className: "badge-blue" },
  RECRUITER: { label: "Recruiter", className: "badge-purple" },
  ADMIN: { label: "Admin", className: "badge-amber" },
};

export default function AdminUsersPage() {
  const { user } = useApp();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [toastMsg, setToastMsg] = useState("");

  const loadUsers = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/admin/users");
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setUsers(data.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  async function toggleStatus(userId: string, currentStatus: string, email: string) {
    const nextStatus = currentStatus === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        alert(data.error?.message || "Failed to update user status");
        return;
      }
      setToastMsg(`User ${email} status changed to ${nextStatus}`);
      setTimeout(() => setToastMsg(""), 4000);
      await loadUsers();
    } catch {
      alert("Network error updating user status");
    }
  }

  if (user?.role !== "ADMIN") {
    return (
      <PageShell title="Admin Access Required" subtitle="Restricted Control Plane">
        <div className="card-flat" style={{ padding: 32, textAlign: "center" }}>
          <p style={{ color: "var(--muted)", marginBottom: 16 }}>
            You must be authenticated as an Administrator to view and manage platform users.
          </p>
          <Link href="/dashboard"><button className="btn btn-primary">Go to Dashboard</button></Link>
        </div>
      </PageShell>
    );
  }

  const filtered = users.filter((u) => {
    if (roleFilter !== "ALL" && u.role !== roleFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      return u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <PageShell
      title="User Management"
      subtitle={`${users.length} registered users in local database (RBAC Enforced)`}
    >
      {toastMsg && (
        <div style={{ background: "var(--emerald-light)", border: "1px solid #6ee7b7", borderRadius: 10, padding: "12px 16px", marginBottom: 16, display: "flex", alignItems: "center", gap: 8, fontSize: 14 }}>
          <CheckCircle2 size={16} style={{ color: "var(--emerald)" }} />
          <span style={{ color: "var(--emerald)", fontWeight: 600 }}>{toastMsg}</span>
        </div>
      )}

      {/* Filters */}
      <div style={{ display: "flex", gap: 10, marginBottom: 18, flexWrap: "wrap" }}>
        <div className="search-bar" style={{ maxWidth: 320 }}>
          <Search size={15} style={{ color: "var(--muted-2)", flexShrink: 0 }} />
          <input
            id="admin-user-search"
            placeholder="Search by name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          {["ALL", "JOB_SEEKER", "RECRUITER", "ADMIN"].map((r) => (
            <button
              key={r}
              className={`btn btn-sm ${roleFilter === r ? "btn-primary" : "btn-outline"}`}
              onClick={() => setRoleFilter(r)}
            >
              {r === "ALL" ? "All roles" : ROLE_BADGE[r]?.label || r}
            </button>
          ))}
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 14, marginBottom: 20 }}>
        {[
          { label: "Total Users", value: users.length, color: "var(--ink)" },
          { label: "Job Seekers", value: users.filter((u) => u.role === "JOB_SEEKER").length, color: "var(--blue)" },
          { label: "Recruiters", value: users.filter((u) => u.role === "RECRUITER").length, color: "var(--purple)" },
          { label: "Suspended", value: users.filter((u) => u.status === "SUSPENDED").length, color: "var(--red)" },
        ].map(({ label, value, color }) => (
          <div key={label} className="stat-card">
            <div className="stat-value" style={{ color }}>{value}</div>
            <div className="stat-label">{label}</div>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="card-flat" style={{ overflow: "hidden" }}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>User</th>
                <th>Role</th>
                <th>Status</th>
                <th>Joined Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} style={{ textAlign: "center", padding: 24, color: "var(--muted)" }}>Loading users from database...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={5} style={{ textAlign: "center", padding: 32, color: "var(--muted)" }}>No users found</td></tr>
              ) : (
                filtered.map((u) => {
                  const rb = ROLE_BADGE[u.role] || { label: u.role, className: "badge-gray" };
                  return (
                    <tr key={u.id}>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <div className="avatar" style={{ width: 34, height: 34, borderRadius: 9, fontSize: 12, flexShrink: 0, background: "var(--green)", color: "#fff", display: "grid", placeItems: "center", fontWeight: 700 }}>
                            {u.name?.[0]}
                          </div>
                          <div>
                            <div style={{ fontWeight: 600, fontSize: 13 }}>{u.name}</div>
                            <div style={{ fontSize: 12, color: "var(--muted)" }}>{u.email}</div>
                          </div>
                        </div>
                      </td>
                      <td><span className={`badge ${rb.className}`}>{rb.label}</span></td>
                      <td>
                        <span className={`badge ${u.status === "ACTIVE" ? "badge-emerald" : "badge-red"}`}>
                          {u.status}
                        </span>
                      </td>
                      <td style={{ color: "var(--muted)", fontSize: 13 }}>
                        {new Date(u.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                      </td>
                      <td>
                        <button
                          disabled={u.id === user.id}
                          className={`btn btn-sm ${u.status === "ACTIVE" ? "btn-outline" : "btn-secondary"}`}
                          onClick={() => toggleStatus(u.id, u.status, u.email)}
                        >
                          {u.status === "ACTIVE" ? <ShieldOff size={13} /> : <Shield size={13} />}
                          {u.status === "ACTIVE" ? "Suspend" : "Reactivate"}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </PageShell>
  );
}
