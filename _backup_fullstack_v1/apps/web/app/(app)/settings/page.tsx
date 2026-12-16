"use client";

import { PageShell } from "@/components/sidebar";
import { useApp } from "@/lib/app-context";
import { Save, Bell, Lock, Eye, EyeOff, CheckCircle2 } from "lucide-react";
import { useState } from "react";

export default function SettingsPage() {
  const { user } = useApp();
  const [notifs, setNotifs] = useState({ newApplicant: true, statusChange: true, weeklyReport: false, marketing: false });
  const [showPass, setShowPass] = useState(false);
  const [saved, setSaved] = useState(false);

  function toggle(key: keyof typeof notifs) { setNotifs(n => ({ ...n, [key]: !n[key] })); }

  async function handleSave() {
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  return (
    <PageShell title="Settings" subtitle="Manage your account preferences"
      actions={
        <button id="btn-save-settings" className="btn btn-primary" onClick={handleSave}>
          {saved ? <><CheckCircle2 size={15} /> Saved!</> : <><Save size={15} /> Save Changes</>}
        </button>
      }
    >
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 22 }}>

        {/* Account */}
        <div className="card-flat" style={{ padding: 22 }}>
          <h2 style={{ fontSize: 14, fontWeight: 700, marginBottom: 16, display: "flex", alignItems: "center", gap: 8 }}>
            <Lock size={15} style={{ color: "var(--muted)" }} /> Account & Security
          </h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div>
              <label className="label" htmlFor="settings-email">Email address</label>
              <input id="settings-email" className="input" defaultValue={user?.email} type="email" />
            </div>
            <div>
              <label className="label" htmlFor="settings-current-pass">Current password</label>
              <div style={{ position: "relative" }}>
                <input id="settings-current-pass" className="input" type={showPass ? "text" : "password"} placeholder="Enter current password" />
                <button type="button" onClick={() => setShowPass(!showPass)} style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "var(--muted)" }}>
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            <div>
              <label className="label" htmlFor="settings-new-pass">New password</label>
              <input id="settings-new-pass" className="input" type="password" placeholder="At least 12 characters" />
            </div>
            <button id="btn-change-password" className="btn btn-outline" style={{ alignSelf: "flex-start" }}>Update password</button>
          </div>
        </div>

        {/* Notifications */}
        <div className="card-flat" style={{ padding: 22 }}>
          <h2 style={{ fontSize: 14, fontWeight: 700, marginBottom: 16, display: "flex", alignItems: "center", gap: 8 }}>
            <Bell size={15} style={{ color: "var(--muted)" }} /> Notification Preferences
          </h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {[
              { key: "newApplicant", label: "New applicant", desc: "When someone applies to your job" },
              { key: "statusChange", label: "Status updates", desc: "When an application status changes" },
              { key: "weeklyReport", label: "Weekly report", desc: "Summary of activity each Monday" },
              { key: "marketing", label: "Product updates", desc: "New features and announcements" },
            ].map(({ key, label, desc }) => (
              <div key={key} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 500 }}>{label}</div>
                  <div style={{ fontSize: 12, color: "var(--muted)" }}>{desc}</div>
                </div>
                <button
                  id={`toggle-notif-${key}`}
                  type="button"
                  onClick={() => toggle(key as keyof typeof notifs)}
                  style={{
                    width: 42, height: 22, borderRadius: 99, border: "none", cursor: "pointer",
                    background: notifs[key as keyof typeof notifs] ? "var(--green)" : "var(--line)",
                    position: "relative", transition: "background .2s", flexShrink: 0
                  }}
                >
                  <div style={{
                    position: "absolute", top: 2, left: notifs[key as keyof typeof notifs] ? "calc(100% - 20px)" : 2,
                    width: 18, height: 18, borderRadius: "50%", background: "white",
                    transition: "left .2s", boxShadow: "0 1px 2px rgba(0,0,0,.2)"
                  }} />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Danger zone */}
        <div className="card-flat" style={{ padding: 22, borderColor: "#fecaca" }}>
          <h2 style={{ fontSize: 14, fontWeight: 700, marginBottom: 6, color: "var(--red)" }}>Danger Zone</h2>
          <p style={{ fontSize: 13, color: "var(--muted)", marginBottom: 14 }}>Once you delete your account, all data is permanently removed. This cannot be undone.</p>
          <button id="btn-delete-account" className="btn btn-danger">Delete my account</button>
        </div>
      </div>
    </PageShell>
  );
}
