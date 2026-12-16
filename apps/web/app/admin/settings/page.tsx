"use client";

import { PageShell } from "@/components/sidebar";
import { Shield, Bell, Database, Mail, Save, CheckCircle2, AlertTriangle } from "lucide-react";
import { useState } from "react";

export default function AdminSettingsPage() {
  const [saved, setSaved] = useState(false);
  const [settings, setSettings] = useState({
    allowRegistration: true,
    requireEmailVerification: true,
    autoAiScreening: true,
    weeklyDigest: true,
    maintenanceMode: false,
    maxJobsPerRecruiter: 20,
    aiMatchThreshold: 60,
  });

  function toggle(key: keyof typeof settings) {
    setSettings(s => ({ ...s, [key]: !s[key] }));
  }

  async function handleSave() {
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  return (
    <PageShell
      title="Platform Settings"
      subtitle="Global configuration for Hirable"
      actions={
        <button id="btn-save-admin-settings" className="btn btn-primary" onClick={handleSave}>
          {saved ? <><CheckCircle2 size={15} /> Saved!</> : <><Save size={15} /> Save Changes</>}
        </button>
      }
    >
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 22 }}>

        {/* Access control */}
        <div className="card-flat" style={{ padding: 22 }}>
          <h2 style={{ fontSize: 14, fontWeight: 700, marginBottom: 16, display: "flex", alignItems: "center", gap: 8 }}>
            <Shield size={15} style={{ color: "var(--muted)" }} /> Access Control
          </h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {[
              { key: "allowRegistration", label: "Allow new registrations", desc: "New users can sign up for accounts" },
              { key: "requireEmailVerification", label: "Require email verification", desc: "Users must verify email before access" },
              { key: "maintenanceMode", label: "Maintenance mode", desc: "Take the platform offline for all non-admins" },
            ].map(({ key, label, desc }) => (
              <div key={key} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 500 }}>{label}</div>
                  <div style={{ fontSize: 12, color: "var(--muted)" }}>{desc}</div>
                </div>
                <button
                  id={`toggle-${key}`}
                  type="button"
                  onClick={() => toggle(key as keyof typeof settings)}
                  style={{
                    width: 44, height: 24, borderRadius: 99, border: "none", cursor: "pointer",
                    background: settings[key as keyof typeof settings] ? (key === "maintenanceMode" ? "var(--red)" : "var(--green)") : "var(--line)",
                    position: "relative", transition: "background .2s", flexShrink: 0,
                  }}
                >
                  <div style={{
                    position: "absolute", top: 2,
                    left: settings[key as keyof typeof settings] ? "calc(100% - 22px)" : 2,
                    width: 20, height: 20, borderRadius: "50%", background: "white",
                    transition: "left .2s", boxShadow: "0 1px 3px rgba(0,0,0,.2)"
                  }} />
                </button>
              </div>
            ))}

            {settings.maintenanceMode && (
              <div style={{ background: "var(--red-light)", border: "1px solid #fecaca", borderRadius: 10, padding: "10px 14px", display: "flex", gap: 8, alignItems: "flex-start" }}>
                <AlertTriangle size={14} style={{ color: "var(--red)", flexShrink: 0, marginTop: 1 }} />
                <span style={{ fontSize: 13, color: "var(--red)" }}>Maintenance mode is ON. Regular users cannot access the platform.</span>
              </div>
            )}
          </div>
        </div>

        {/* AI settings */}
        <div className="card-flat" style={{ padding: 22 }}>
          <h2 style={{ fontSize: 14, fontWeight: 700, marginBottom: 16, display: "flex", alignItems: "center", gap: 8 }}>
            <Database size={15} style={{ color: "var(--muted)" }} /> AI & Matching
          </h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 500 }}>Auto AI screening</div>
                <div style={{ fontSize: 12, color: "var(--muted)" }}>Score new applications automatically on submit</div>
              </div>
              <button id="toggle-autoAiScreening" type="button" onClick={() => toggle("autoAiScreening")}
                style={{ width: 44, height: 24, borderRadius: 99, border: "none", cursor: "pointer", background: settings.autoAiScreening ? "var(--green)" : "var(--line)", position: "relative", transition: "background .2s", flexShrink: 0 }}>
                <div style={{ position: "absolute", top: 2, left: settings.autoAiScreening ? "calc(100% - 22px)" : 2, width: 20, height: 20, borderRadius: "50%", background: "white", transition: "left .2s", boxShadow: "0 1px 3px rgba(0,0,0,.2)" }} />
              </button>
            </div>

            <div>
              <label className="label" htmlFor="ai-threshold">
                Minimum AI match threshold: <strong>{settings.aiMatchThreshold}%</strong>
              </label>
              <input
                id="ai-threshold"
                type="range"
                min={0} max={100} step={5}
                value={settings.aiMatchThreshold}
                onChange={e => setSettings(s => ({ ...s, aiMatchThreshold: Number(e.target.value) }))}
                style={{ width: "100%", accentColor: "var(--green)" }}
              />
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--muted)" }}>
                <span>0% — show all</span><span>100% — perfect only</span>
              </div>
            </div>

            <div>
              <label className="label" htmlFor="max-jobs">Max jobs per recruiter: <strong>{settings.maxJobsPerRecruiter}</strong></label>
              <input
                id="max-jobs"
                type="range"
                min={1} max={100} step={1}
                value={settings.maxJobsPerRecruiter}
                onChange={e => setSettings(s => ({ ...s, maxJobsPerRecruiter: Number(e.target.value) }))}
                style={{ width: "100%", accentColor: "var(--green)" }}
              />
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--muted)" }}>
                <span>1</span><span>100</span>
              </div>
            </div>
          </div>
        </div>

        {/* Email / notifications */}
        <div className="card-flat" style={{ padding: 22 }}>
          <h2 style={{ fontSize: 14, fontWeight: 700, marginBottom: 16, display: "flex", alignItems: "center", gap: 8 }}>
            <Mail size={15} style={{ color: "var(--muted)" }} /> Email & Notifications
          </h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 500 }}>Weekly digest email</div>
                <div style={{ fontSize: 12, color: "var(--muted)" }}>Send all users a weekly activity summary</div>
              </div>
              <button id="toggle-weeklyDigest" type="button" onClick={() => toggle("weeklyDigest")}
                style={{ width: 44, height: 24, borderRadius: 99, border: "none", cursor: "pointer", background: settings.weeklyDigest ? "var(--green)" : "var(--line)", position: "relative", transition: "background .2s", flexShrink: 0 }}>
                <div style={{ position: "absolute", top: 2, left: settings.weeklyDigest ? "calc(100% - 22px)" : 2, width: 20, height: 20, borderRadius: "50%", background: "white", transition: "left .2s", boxShadow: "0 1px 3px rgba(0,0,0,.2)" }} />
              </button>
            </div>

            <div>
              <label className="label" htmlFor="admin-reply-email">Reply-to email</label>
              <input id="admin-reply-email" className="input" defaultValue="noreply@hirable.com" type="email" />
            </div>
            <div>
              <label className="label" htmlFor="admin-support-email">Support email</label>
              <input id="admin-support-email" className="input" defaultValue="support@hirable.com" type="email" />
            </div>
          </div>
        </div>

        {/* Platform info */}
        <div className="card-flat" style={{ padding: 22 }}>
          <h2 style={{ fontSize: 14, fontWeight: 700, marginBottom: 16 }}>Platform Info</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {[
              { label: "Version", value: "0.1.0-beta" },
              { label: "Environment", value: "Development" },
              { label: "Next.js", value: "15.5.27" },
              { label: "Phase", value: "Phase 2 (Frontend complete)" },
              { label: "AWS Region", value: "Not connected (demo mode)" },
            ].map(({ label, value }) => (
              <div key={label} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, padding: "8px 0", borderBottom: "1px solid var(--line)" }}>
                <span style={{ color: "var(--muted)" }}>{label}</span>
                <span style={{ fontWeight: 600 }}>{value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </PageShell>
  );
}
