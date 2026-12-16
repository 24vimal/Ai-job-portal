"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BriefcaseBusiness,
  Check,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Mail,
  Sparkles,
  Building2,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { useApp } from "@/lib/app-context";
import { isAuthConfigured } from "@/lib/auth/configure";

type Mode = "login" | "register" | "forgot";
type Role = "JOB_SEEKER" | "RECRUITER";

export function AuthPanel() {
  const router = useRouter();
  const { user, login, register, logout, demoLogin, loading } = useApp();

  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [role, setRole] = useState<Role>("JOB_SEEKER");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [cognitoConfigured, setCognitoConfigured] = useState(false);

  useEffect(() => {
    setCognitoConfigured(isAuthConfigured());
  }, []);

  function switchMode(next: Mode) {
    setMode(next);
    setError("");
    setNotice("");
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");

    try {
      if (mode === "login") {
        const res = await login(email.trim(), password);
        if (!res.success) {
          setError(res.message || "Invalid credentials");
        } else {
          setNotice("Logged in successfully! Redirecting...");
          setTimeout(() => router.push("/dashboard"), 500);
        }
      } else if (mode === "register") {
        const res = await register({
          email: email.trim(),
          password,
          name: name.trim(),
          role,
          companyName: role === "RECRUITER" ? companyName.trim() : undefined,
        });
        if (!res.success) {
          setError(res.message || "Registration failed");
        } else {
          setNotice("Account created successfully! Redirecting...");
          setTimeout(() => router.push("/dashboard"), 500);
        }
      } else {
        setNotice("If an account exists with this email, reset instructions have been generated.");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "An error occurred");
    } finally {
      setBusy(false);
    }
  }

  async function handleQuickLogin(targetRole: "JOB_SEEKER" | "RECRUITER" | "ADMIN") {
    setBusy(true);
    try {
      await demoLogin(targetRole);
      router.push("/dashboard");
    } catch (err) {
      setError("Failed to authenticate with quick login");
    } finally {
      setBusy(false);
    }
  }

  const title =
    mode === "login"
      ? "Welcome back"
      : mode === "register"
      ? "Create your account"
      : "Reset your password";

  const subtitle =
    mode === "login"
      ? "Sign in to access your jobs, applications, and profile."
      : mode === "register"
      ? "Join Hirable with a local persistent account."
      : "Enter your email to request a password reset.";

  return (
    <main className="min-h-screen lg:grid lg:grid-cols-[1.05fr_.95fr]">
      <section className="relative hidden min-h-screen overflow-hidden bg-[#123e32] px-14 py-10 text-white lg:flex lg:flex-col lg:justify-between xl:px-20">
        <div className="absolute -right-36 top-36 h-[28rem] w-[28rem] rounded-full border border-white/10" />
        <div className="absolute -right-20 top-52 h-[22rem] w-[22rem] rounded-full border border-white/10" />
        <Link href="/" className="relative flex items-center gap-3 text-lg font-semibold tracking-tight">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#d9ef92] text-[#153e32]">
            <BriefcaseBusiness size={21} />
          </span>
          hirable
          <span className="ml-1 rounded-full border border-white/25 px-2 py-1 text-[10px] font-medium uppercase tracking-[.18em] text-white/75">
            Full-Stack
          </span>
        </Link>
        <div className="relative max-w-xl pb-16">
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/[.07] px-4 py-2 text-xs text-white/85">
            <Sparkles size={14} className="text-[#d9ef92]" /> Real Local Database & Auth Active
          </div>
          <h1 className="serif text-5xl leading-[1.08] tracking-tight xl:text-6xl">
            Good work should find <span className="italic text-[#d9ef92]">good people.</span>
          </h1>
          <p className="mt-6 max-w-md text-base leading-7 text-white/70">
            PostgreSQL-ready local recruitment platform with deterministic AI matching, resume uploads, and server-side RBAC.
          </p>
          <div className="mt-12 grid max-w-md grid-cols-3 gap-5 border-t border-white/15 pt-6">
            <div>
              <p className="text-2xl font-semibold">100<span className="text-[#d9ef92]">%</span></p>
              <p className="mt-1 text-xs text-white/55">Local Persistence</p>
            </div>
            <div>
              <p className="text-2xl font-semibold">5<span className="text-[#d9ef92]">-Factor</span></p>
              <p className="mt-1 text-xs text-white/55">AI Match Engine</p>
            </div>
            <div>
              <p className="text-2xl font-semibold">RBAC<span className="text-[#d9ef92]">✓</span></p>
              <p className="mt-1 text-xs text-white/55">Protected Routes</p>
            </div>
          </div>
        </div>
        <p className="relative text-xs text-white/45">Local Full-Stack Mode &bull; AWS Ready</p>
      </section>

      <section className="flex min-h-screen flex-col px-6 py-6 sm:px-10 lg:px-14 xl:px-20">
        <div className="flex items-center justify-between lg:justify-end">
          <Link href="/" className="flex items-center gap-2 font-semibold lg:hidden">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#d9ef92] text-[#153e32]">
              <BriefcaseBusiness size={19} />
            </span>
            hirable
          </Link>
          <p className="text-sm text-[#718078]">
            {mode === "login" ? "New to Hirable?" : "Already have an account?"}{" "}
            <button
              onClick={() => switchMode(mode === "login" ? "register" : "login")}
              className="ml-1 font-semibold text-[#176b50] hover:underline"
            >
              {mode === "login" ? "Create account" : "Sign in"}
            </button>
          </p>
        </div>

        <div className="mx-auto flex w-full max-w-[440px] flex-1 flex-col justify-center py-8">
          <div className="mb-6">
            <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-[#eaf3e9] text-[#176b50]">
              <LockKeyhole size={21} />
            </div>
            <h2 className="serif text-3xl tracking-tight sm:text-4xl">{title}</h2>
            <p className="mt-2 text-sm leading-6 text-[#718078]">{subtitle}</p>
          </div>

          {/* Quick Dev Login for seeded roles */}
          <div className="mb-6 rounded-2xl border border-[#d5ded8] bg-[#f8faf8] p-4">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#4a5a52]">
                ⚡ Quick Dev Login (Seeded DB)
              </span>
              <span className="rounded-full bg-[#176b50]/10 px-2 py-0.5 text-[10px] font-medium text-[#176b50]">
                Local Dev
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleQuickLogin("JOB_SEEKER")}
                className="flex flex-col items-center justify-center rounded-xl border border-[#dfe5df] bg-white p-2.5 text-center shadow-xs transition hover:border-[#176b50] hover:bg-[#f0f8f1] disabled:opacity-50"
              >
                <UserCheck size={16} className="text-[#176b50]" />
                <span className="mt-1 text-xs font-semibold text-[#17352d]">Seeker</span>
                <span className="text-[10px] text-[#718078]">Alex</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleQuickLogin("RECRUITER")}
                className="flex flex-col items-center justify-center rounded-xl border border-[#dfe5df] bg-white p-2.5 text-center shadow-xs transition hover:border-[#176b50] hover:bg-[#f0f8f1] disabled:opacity-50"
              >
                <Building2 size={16} className="text-[#176b50]" />
                <span className="mt-1 text-xs font-semibold text-[#17352d]">Recruiter</span>
                <span className="text-[10px] text-[#718078]">Priya</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleQuickLogin("ADMIN")}
                className="flex flex-col items-center justify-center rounded-xl border border-[#dfe5df] bg-white p-2.5 text-center shadow-xs transition hover:border-[#176b50] hover:bg-[#f0f8f1] disabled:opacity-50"
              >
                <ShieldCheck size={16} className="text-[#176b50]" />
                <span className="mt-1 text-xs font-semibold text-[#17352d]">Admin</span>
                <span className="text-[10px] text-[#718078]">Control</span>
              </button>
            </div>
          </div>

          {user && !loading ? (
            <div className="rounded-2xl border border-[#cfe4d6] bg-[#f0f8f1] p-5">
              <div className="flex items-center gap-2 font-semibold text-[#176b50]">
                <Check size={18} /> You’re signed in as {user.name} ({user.role})
              </div>
              <p className="mt-2 text-sm text-[#718078]">Account: {user.email}</p>
              <div className="mt-4 flex gap-3">
                <button
                  type="button"
                  onClick={() => router.push("/dashboard")}
                  className="rounded-xl bg-[#176b50] px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-[#11573f]"
                >
                  Go to Dashboard &rarr;
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    setNotice("You’re signed out.");
                  }}
                  className="rounded-xl border border-[#dfe5df] bg-white px-4 py-2 text-sm font-semibold text-[#718078] hover:bg-neutral-50"
                >
                  Sign out
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              {mode === "register" && (
                <>
                  <label className="block text-sm font-medium text-[#17352d]">
                    Your full name
                    <input
                      required
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Alex Morgan"
                      className={inputClass}
                    />
                  </label>
                  <label className="block text-sm font-medium text-[#17352d]">
                    I am registering as
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value as Role)}
                      className={inputClass}
                    >
                      <option value="JOB_SEEKER">Job Seeker (Browse & Apply)</option>
                      <option value="RECRUITER">Recruiter / Employer (Post Jobs)</option>
                    </select>
                  </label>
                  {role === "RECRUITER" && (
                    <label className="block text-sm font-medium text-[#17352d]">
                      Company name
                      <input
                        required
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder="e.g. Acme Corp"
                        className={inputClass}
                      />
                    </label>
                  )}
                </>
              )}

              <label className="block text-sm font-medium text-[#17352d]">
                Email address
                <span className="relative mt-1 block">
                  <Mail size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#96a29a]" />
                  <input
                    required
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className={`${inputClass} !mt-0 !pl-11`}
                  />
                </span>
              </label>

              {(mode === "login" || mode === "register") && (
                <label className="block text-sm font-medium text-[#17352d]">
                  Password
                  <span className="relative mt-1 block">
                    <LockKeyhole size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#96a29a]" />
                    <input
                      required
                      type={showPassword ? "text" : "password"}
                      autoComplete={mode === "login" ? "current-password" : "new-password"}
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === "register" ? "At least 8 characters" : "Enter your password"}
                      className={`${inputClass} !mt-0 !pl-11 !pr-12`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-[#96a29a] hover:text-[#17352d]"
                    >
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </span>
                </label>
              )}

              {mode === "login" && (
                <div className="-mt-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => switchMode("forgot")}
                    className="text-xs font-medium text-[#176b50] hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
              )}

              {error && (
                <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {error}
                </p>
              )}
              {notice && (
                <p role="status" className="rounded-xl border border-[#cfe4d6] bg-[#f0f8f1] px-4 py-3 text-sm text-[#176b50]">
                  {notice}
                </p>
              )}

              <button
                disabled={busy}
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#176b50] px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#11573f] disabled:opacity-60"
              >
                {busy ? <LoaderCircle size={17} className="animate-spin" /> : null}
                {busy
                  ? "Please wait..."
                  : mode === "login"
                  ? "Sign in with Email"
                  : mode === "register"
                  ? "Create Account"
                  : "Send Reset Link"}
                {!busy && <ArrowRight size={17} />}
              </button>

              {mode === "forgot" && (
                <button
                  type="button"
                  onClick={() => switchMode("login")}
                  className="flex w-full items-center justify-center gap-2 text-sm text-[#718078] hover:text-[#176b50]"
                >
                  <ArrowLeft size={15} /> Back to sign in
                </button>
              )}
            </form>
          )}

          {!cognitoConfigured && (
            <p className="mt-6 rounded-xl bg-[#f2f4f0] px-4 py-3 text-xs leading-5 text-[#718078]">
              <strong>Local Mode Active:</strong> Accounts and sessions are persisted in local SQLite/PostgreSQL. AWS Cognito values can be configured later in <code>.env.local</code>.
            </p>
          )}
        </div>

        <div className="flex justify-center gap-6 pb-2 text-xs text-[#96a29a]">
          <span>&copy; 2026 Hirable Platform</span>
          <span>&bull;</span>
          <span>Local Full-Stack</span>
        </div>
      </section>
    </main>
  );
}

const inputClass =
  "mt-1 w-full rounded-xl border border-[#dfe5df] bg-white px-4 py-3 text-sm text-[#17352d] outline-none transition placeholder:text-[#a1aca4] focus:border-[#62a486] focus:ring-4 focus:ring-[#176b50]/10";
