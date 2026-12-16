// ─── Mock data store – replaces AWS/DB layer for Phase 2 frontend dev ───────

export type Role = "JOB_SEEKER" | "RECRUITER" | "ADMIN";

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  avatar?: string;
  createdAt: string;
  status: "active" | "suspended";
}

export interface Company {
  id: string;
  name: string;
  logo: string;
  industry: string;
  size: string;
  location: string;
  website: string;
  description: string;
  verified: boolean;
}

export interface Job {
  id: string;
  title: string;
  companyId: string;
  recruiterId: string;
  location: string;
  locationType: "Remote" | "Hybrid" | "On-site";
  type: "Full-time" | "Part-time" | "Contract" | "Internship";
  salaryMin: number;
  salaryMax: number;
  currency: string;
  description: string;
  requirements: string[];
  niceToHave: string[];
  tags: string[];
  postedAt: string;
  deadline: string;
  status: "active" | "paused" | "closed";
  applicantCount: number;
  views: number;
  aiScore?: number; // 0–100, computed per seeker
}

export interface Application {
  id: string;
  jobId: string;
  seekerId: string;
  resumeFileName: string;
  coverLetter: string;
  appliedAt: string;
  status: "applied" | "reviewing" | "interview" | "offer" | "rejected";
  aiScore: number; // recruiter-side AI screening score
  recruiterNotes: string;
}

export interface SeekersProfile {
  userId: string;
  headline: string;
  bio: string;
  skills: string[];
  experience: number; // years
  education: string;
  location: string;
  resumeFileName: string;
  resumeUploadedAt: string;
  linkedIn: string;
  github: string;
  portfolio: string;
  openToWork: boolean;
  preferredRoles: string[];
  preferredLocations: string[];
}

// ─── Seed data ────────────────────────────────────────────────────────────────

export const COMPANIES: Company[] = [
  {
    id: "c1",
    name: "Vercel",
    logo: "V",
    industry: "Developer Tools",
    size: "201–500",
    location: "San Francisco, CA",
    website: "vercel.com",
    description: "Vercel is the platform for frontend developers, providing the speed and reliability innovators need to create at the moment of inspiration.",
    verified: true,
  },
  {
    id: "c2",
    name: "Linear",
    logo: "L",
    industry: "Productivity Software",
    size: "51–200",
    location: "San Francisco, CA",
    website: "linear.app",
    description: "Linear is the issue tracking tool that streamlines software projects, sprints, tasks, and bug tracking.",
    verified: true,
  },
  {
    id: "c3",
    name: "Stripe",
    logo: "S",
    industry: "Fintech",
    size: "5000+",
    location: "Dublin, Ireland",
    website: "stripe.com",
    description: "Stripe is a financial infrastructure platform for businesses.",
    verified: true,
  },
  {
    id: "c4",
    name: "Notion",
    logo: "N",
    industry: "Productivity Software",
    size: "501–1000",
    location: "San Francisco, CA",
    website: "notion.so",
    description: "Notion is an all-in-one workspace where you can write, plan, collaborate and get organized.",
    verified: true,
  },
  {
    id: "c5",
    name: "Figma",
    logo: "F",
    industry: "Design Tools",
    size: "1001–5000",
    location: "San Francisco, CA",
    website: "figma.com",
    description: "Figma is a collaborative interface design tool.",
    verified: true,
  },
  {
    id: "c6",
    name: "Loom",
    logo: "L",
    industry: "Communication",
    size: "201–500",
    location: "San Francisco, CA",
    website: "loom.com",
    description: "Loom is a video messaging tool that helps you get your message across through instantly shareable videos.",
    verified: false,
  },
];

export const JOBS: Job[] = [
  {
    id: "j1",
    title: "Senior Frontend Engineer",
    companyId: "c1",
    recruiterId: "r1",
    location: "San Francisco, CA",
    locationType: "Remote",
    type: "Full-time",
    salaryMin: 180000,
    salaryMax: 240000,
    currency: "USD",
    description: "Join the Vercel DX team to build tools that millions of developers love. You'll work across Next.js, our dashboard, and internal tooling.",
    requirements: ["5+ years of frontend experience", "Deep React knowledge", "TypeScript expert", "Performance optimization experience"],
    niceToHave: ["Experience with Next.js App Router", "Open source contributions", "Design sensibility"],
    tags: ["React", "TypeScript", "Next.js", "CSS"],
    postedAt: "2026-09-28",
    deadline: "2026-11-01",
    status: "active",
    applicantCount: 47,
    views: 1230,
    aiScore: 94,
  },
  {
    id: "j2",
    title: "Product Designer",
    companyId: "c2",
    recruiterId: "r1",
    location: "Remote",
    locationType: "Remote",
    type: "Full-time",
    salaryMin: 140000,
    salaryMax: 180000,
    currency: "USD",
    description: "Shape the future of how software teams plan and track their work. You'll collaborate directly with engineering and work on every surface of the Linear product.",
    requirements: ["4+ years of product design", "Figma proficiency", "Strong systems thinking", "User research experience"],
    niceToHave: ["SaaS B2B experience", "Motion design skills", "Developer empathy"],
    tags: ["Figma", "UX", "Product Design", "Design Systems"],
    postedAt: "2026-10-01",
    deadline: "2026-11-15",
    status: "active",
    applicantCount: 33,
    views: 890,
    aiScore: 78,
  },
  {
    id: "j3",
    title: "Backend Engineer – Payments",
    companyId: "c3",
    recruiterId: "r2",
    location: "Dublin, Ireland",
    locationType: "Hybrid",
    type: "Full-time",
    salaryMin: 120000,
    salaryMax: 170000,
    currency: "EUR",
    description: "Work on critical payments infrastructure that processes billions of dollars every day. You'll design reliable, scalable services.",
    requirements: ["6+ years backend experience", "Distributed systems knowledge", "Go or Java", "SQL and NoSQL databases"],
    niceToHave: ["Financial domain experience", "RFC/ADR writing", "On-call experience"],
    tags: ["Go", "Java", "Payments", "Distributed Systems"],
    postedAt: "2026-09-15",
    deadline: "2026-10-31",
    status: "active",
    applicantCount: 62,
    views: 2100,
    aiScore: 61,
  },
  {
    id: "j4",
    title: "Full-Stack Engineer",
    companyId: "c4",
    recruiterId: "r2",
    location: "New York, NY",
    locationType: "Hybrid",
    type: "Full-time",
    salaryMin: 155000,
    salaryMax: 210000,
    currency: "USD",
    description: "Help build Notion's core editing experience. Work on a product used by millions of teams worldwide.",
    requirements: ["4+ years full-stack experience", "React and Node.js", "PostgreSQL", "Experience with real-time systems"],
    niceToHave: ["Rich text editor experience (ProseMirror/Slate)", "WebSocket expertise", "CRDT/OT knowledge"],
    tags: ["React", "Node.js", "PostgreSQL", "Real-time"],
    postedAt: "2026-10-03",
    deadline: "2026-11-20",
    status: "active",
    applicantCount: 28,
    views: 760,
    aiScore: 87,
  },
  {
    id: "j5",
    title: "Staff Design Engineer",
    companyId: "c5",
    recruiterId: "r1",
    location: "San Francisco, CA",
    locationType: "On-site",
    type: "Full-time",
    salaryMin: 220000,
    salaryMax: 300000,
    currency: "USD",
    description: "Bridge design and engineering at Figma. Build design tools, plugin APIs, and infrastructure used by designers worldwide.",
    requirements: ["8+ years of experience", "Deep CSS and browser APIs", "C++ or Rust preferred", "Graphics or rendering experience"],
    niceToHave: ["WebGL experience", "Plugin system design", "Performance profiling"],
    tags: ["C++", "Rust", "WebGL", "Design Tools"],
    postedAt: "2026-09-20",
    deadline: "2026-10-25",
    status: "active",
    applicantCount: 19,
    views: 540,
    aiScore: 55,
  },
  {
    id: "j6",
    title: "iOS Engineer",
    companyId: "c6",
    recruiterId: "r2",
    location: "Remote",
    locationType: "Remote",
    type: "Full-time",
    salaryMin: 130000,
    salaryMax: 175000,
    currency: "USD",
    description: "Build the next generation of Loom's mobile recording experience. Own features end to end from design to deployment.",
    requirements: ["3+ years iOS experience", "Swift and Objective-C", "AVFoundation knowledge", "App Store release experience"],
    niceToHave: ["Video editing experience", "Metal framework", "SwiftUI"],
    tags: ["Swift", "iOS", "AVFoundation", "Mobile"],
    postedAt: "2026-10-05",
    deadline: "2026-11-10",
    status: "active",
    applicantCount: 14,
    views: 310,
    aiScore: 42,
  },
  {
    id: "j7",
    title: "Machine Learning Engineer",
    companyId: "c1",
    recruiterId: "r1",
    location: "Remote",
    locationType: "Remote",
    type: "Full-time",
    salaryMin: 200000,
    salaryMax: 270000,
    currency: "USD",
    description: "Build AI-powered features for Vercel's platform — intelligent caching, anomaly detection, and smart deployment strategies.",
    requirements: ["4+ years ML experience", "Python", "PyTorch or JAX", "MLOps and production deployment"],
    niceToHave: ["LLM fine-tuning experience", "Inference optimization", "Edge ML"],
    tags: ["Python", "PyTorch", "ML", "AI"],
    postedAt: "2026-10-06",
    deadline: "2026-12-01",
    status: "active",
    applicantCount: 38,
    views: 980,
    aiScore: 72,
  },
  {
    id: "j8",
    title: "Engineering Manager",
    companyId: "c3",
    recruiterId: "r2",
    location: "New York, NY",
    locationType: "Hybrid",
    type: "Full-time",
    salaryMin: 240000,
    salaryMax: 320000,
    currency: "USD",
    description: "Lead a team of 8 engineers building Stripe's next-generation billing platform. Own hiring, technical direction, and team culture.",
    requirements: ["3+ years of engineering management", "Strong technical background", "Experience with distributed teams", "Excellent communicator"],
    niceToHave: ["Fintech background", "OKR/goal-setting experience", "Hiring at scale"],
    tags: ["Management", "Leadership", "Payments", "Distributed Systems"],
    postedAt: "2026-09-25",
    deadline: "2026-11-05",
    status: "paused",
    applicantCount: 9,
    views: 280,
    aiScore: 30,
  },
];

export const APPLICATIONS: Application[] = [
  {
    id: "a1",
    jobId: "j1",
    seekerId: "s1",
    resumeFileName: "alex_morgan_resume.pdf",
    coverLetter: "I've been following Vercel's work closely and am excited by the impact Next.js has had on the web. My 6 years building React applications at scale would make me a strong contributor to the DX team.",
    appliedAt: "2026-10-01",
    status: "interview",
    aiScore: 94,
    recruiterNotes: "Strong candidate, great portfolio. Scheduled for technical round.",
  },
  {
    id: "a2",
    jobId: "j4",
    seekerId: "s1",
    resumeFileName: "alex_morgan_resume.pdf",
    coverLetter: "Notion is a product I use daily. I'm particularly excited about the real-time editing challenges — I've worked extensively with CRDTs in a previous role.",
    appliedAt: "2026-10-04",
    status: "reviewing",
    aiScore: 87,
    recruiterNotes: "",
  },
  {
    id: "a3",
    jobId: "j7",
    seekerId: "s1",
    resumeFileName: "alex_morgan_resume.pdf",
    coverLetter: "Building AI features at the infrastructure level is exactly where I want to grow. My experience with Python and ML tooling aligns well with this role.",
    appliedAt: "2026-10-06",
    status: "applied",
    aiScore: 72,
    recruiterNotes: "",
  },
  {
    id: "a4",
    jobId: "j2",
    seekerId: "s2",
    resumeFileName: "jordan_resume.pdf",
    coverLetter: "Design is how I think. I'd love to bring clarity and elegance to Linear's already beautiful product.",
    appliedAt: "2026-10-02",
    status: "offer",
    aiScore: 91,
    recruiterNotes: "Exceptional portfolio. Moving to offer stage.",
  },
  {
    id: "a5",
    jobId: "j3",
    seekerId: "s2",
    resumeFileName: "jordan_resume.pdf",
    coverLetter: "",
    appliedAt: "2026-09-20",
    status: "rejected",
    aiScore: 40,
    recruiterNotes: "Doesn't have enough backend experience.",
  },
];

export const SEEKER_PROFILES: SeekersProfile[] = [
  {
    userId: "s1",
    headline: "Senior Frontend Engineer · React · TypeScript · Next.js",
    bio: "I build fast, accessible, and beautiful user interfaces. 6 years of experience turning complex problems into elegant products. Previously at Shopify and Figma.",
    skills: ["React", "TypeScript", "Next.js", "GraphQL", "CSS", "Vite", "Testing", "Node.js"],
    experience: 6,
    education: "BSc Computer Science, University of Waterloo",
    location: "Toronto, Canada",
    resumeFileName: "alex_morgan_resume.pdf",
    resumeUploadedAt: "2026-09-15",
    linkedIn: "linkedin.com/in/alexmorgan",
    github: "github.com/alexmorgan",
    portfolio: "alexmorgan.dev",
    openToWork: true,
    preferredRoles: ["Frontend Engineer", "Full-Stack Engineer", "Staff Engineer"],
    preferredLocations: ["Remote", "San Francisco", "Toronto"],
  },
];

export const USERS: User[] = [
  { id: "s1", name: "Alex Morgan", email: "alex@example.com", role: "JOB_SEEKER", createdAt: "2026-09-01", status: "active" },
  { id: "s2", name: "Jordan Lee", email: "jordan@example.com", role: "JOB_SEEKER", createdAt: "2026-09-10", status: "active" },
  { id: "r1", name: "Priya Sharma", email: "priya@vercel.com", role: "RECRUITER", createdAt: "2026-08-15", status: "active" },
  { id: "r2", name: "Tom Weston", email: "tom@stripe.com", role: "RECRUITER", createdAt: "2026-08-20", status: "active" },
  { id: "a1", name: "Admin User", email: "admin@hirable.com", role: "ADMIN", createdAt: "2026-07-01", status: "active" },
  { id: "s3", name: "Casey Kim", email: "casey@example.com", role: "JOB_SEEKER", createdAt: "2026-09-18", status: "active" },
  { id: "s4", name: "Morgan Chen", email: "morgan@example.com", role: "JOB_SEEKER", createdAt: "2026-09-22", status: "suspended" },
  { id: "r3", name: "Dana White", email: "dana@notion.com", role: "RECRUITER", createdAt: "2026-09-05", status: "active" },
];

// ─── Helper functions ─────────────────────────────────────────────────────────

export function getCompany(id: string) { return COMPANIES.find((c) => c.id === id); }
export function getJob(id: string) { return JOBS.find((j) => j.id === id); }
export function getApplicationsForSeeker(seekerId: string) { return APPLICATIONS.filter((a) => a.seekerId === seekerId); }
export function getApplicationsForJob(jobId: string) { return APPLICATIONS.filter((a) => a.jobId === jobId); }
export function getJobsForRecruiter(recruiterId: string) { return JOBS.filter((j) => j.recruiterId === recruiterId); }
export function getSeekerProfile(userId: string) { return SEEKER_PROFILES.find((p) => p.userId === userId); }

export function getAiMatchLabel(score: number) {
  if (score >= 85) return { label: "Excellent match", color: "#176b50" };
  if (score >= 70) return { label: "Good match", color: "#2d7dd2" };
  if (score >= 50) return { label: "Fair match", color: "#d97706" };
  return { label: "Low match", color: "#dc2626" };
}

export function formatSalary(min: number, max: number, currency: string) {
  const fmt = (n: number) => n >= 1000 ? `${Math.round(n / 1000)}k` : n.toString();
  const symbols: Record<string, string> = { USD: "$", EUR: "€", GBP: "£" };
  const sym = symbols[currency] ?? currency;
  return `${sym}${fmt(min)} – ${sym}${fmt(max)}`;
}

export const STATUS_LABELS: Record<Application["status"], { label: string; color: string; bg: string }> = {
  applied:   { label: "Applied",    color: "#3b82f6", bg: "#eff6ff" },
  reviewing: { label: "Reviewing",  color: "#d97706", bg: "#fffbeb" },
  interview: { label: "Interview",  color: "#7c3aed", bg: "#f5f3ff" },
  offer:     { label: "Offer! 🎉",  color: "#059669", bg: "#ecfdf5" },
  rejected:  { label: "Not moved forward", color: "#dc2626", bg: "#fef2f2" },
};
