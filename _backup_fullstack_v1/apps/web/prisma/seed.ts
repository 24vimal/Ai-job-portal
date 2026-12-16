import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { calculateAiMatchScore } from "../lib/services/ai-matching";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding database...");

  // Clean existing records in order
  await prisma.auditLog.deleteMany({});
  await prisma.notification.deleteMany({});
  await prisma.savedJob.deleteMany({});
  await prisma.applicationStatusHistory.deleteMany({});
  await prisma.application.deleteMany({});
  await prisma.resume.deleteMany({});
  await prisma.job.deleteMany({});
  await prisma.company.deleteMany({});
  await prisma.user.deleteMany({});

  const defaultPasswordHash = await bcrypt.hash("Password@123", 10);
  const adminPasswordHash = await bcrypt.hash("Admin@123456", 10);

  // 1. Admin User
  const admin = await prisma.user.create({
    data: {
      email: "admin@hirable.com",
      passwordHash: adminPasswordHash,
      name: "Admin User",
      role: "ADMIN",
      status: "ACTIVE",
    },
  });

  // 2. Recruiters & Companies
  const recruiter1 = await prisma.user.create({
    data: {
      email: "priya@vercel.com",
      passwordHash: defaultPasswordHash,
      name: "Priya Sharma",
      role: "RECRUITER",
      status: "ACTIVE",
      company: {
        create: {
          name: "Vercel",
          website: "https://vercel.com",
          industry: "Cloud & Developer Tools",
          size: "500-1000",
          location: "San Francisco, CA",
          description: "Develop. Preview. Ship. The frontend cloud platform.",
          verified: true,
        },
      },
    },
    include: { company: true },
  });

  const recruiter2 = await prisma.user.create({
    data: {
      email: "marcus@stripe.com",
      passwordHash: defaultPasswordHash,
      name: "Marcus Vance",
      role: "RECRUITER",
      status: "ACTIVE",
      company: {
        create: {
          name: "Stripe",
          website: "https://stripe.com",
          industry: "Fintech & Payments",
          size: "5000+",
          location: "San Francisco, CA",
          description: "Financial infrastructure for the internet.",
          verified: true,
        },
      },
    },
    include: { company: true },
  });

  // 3. Job Seeker
  const seeker = await prisma.user.create({
    data: {
      email: "alex@example.com",
      passwordHash: defaultPasswordHash,
      name: "Alex Morgan",
      role: "JOB_SEEKER",
      status: "ACTIVE",
      phone: "+1 (555) 234-5678",
      location: "San Francisco, CA",
      headline: "Senior Full Stack Engineer | React, Next.js, Node.js, AWS",
      summary: "Passionate full-stack developer with 5+ years of experience building modern cloud applications.",
      skills: JSON.stringify(["TypeScript", "React", "Next.js", "Node.js", "PostgreSQL", "Tailwind CSS", "AWS", "Docker"]),
      experience: JSON.stringify([
        {
          title: "Senior Software Engineer",
          company: "Acme Cloud Corp",
          location: "San Francisco, CA",
          startDate: "2022-01",
          endDate: "Present",
          description: "Led development of real-time cloud management dashboards using Next.js, TypeScript, and AWS.",
        },
        {
          title: "Full Stack Developer",
          company: "TechPulse Labs",
          location: "Remote",
          startDate: "2019-06",
          endDate: "2021-12",
          description: "Built scalable REST & GraphQL APIs with Node.js and PostgreSQL.",
        },
      ]),
      education: JSON.stringify([
        {
          degree: "B.S. in Computer Science",
          institution: "University of California, Berkeley",
          year: "2019",
        },
      ]),
      projects: JSON.stringify([
        {
          name: "AI Job Portal Platform",
          description: "Next.js 15 full-stack recruitment portal with role-based auth and deterministic matching.",
          link: "https://github.com/example/ai-job-portal",
        },
      ]),
      linkedinUrl: "https://linkedin.com/in/alexmorgan-dev",
      githubUrl: "https://github.com/alexmorgan-dev",
      portfolioUrl: "https://alexmorgan.dev",
    },
  });

  // 4. Jobs
  const job1 = await prisma.job.create({
    data: {
      title: "Senior Full Stack Engineer",
      description: "We are looking for a Senior Full Stack Engineer to join our core Next.js platform team. You will build cutting-edge developer tools and scalable web applications.",
      companyId: recruiter1.company!.id,
      recruiterId: recruiter1.id,
      location: "San Francisco, CA",
      workMode: "HYBRID",
      employmentType: "FULL_TIME",
      salaryMin: 160000,
      salaryMax: 195000,
      currency: "USD",
      experienceYears: 4,
      requiredSkills: JSON.stringify(["TypeScript", "React", "Next.js", "Node.js", "PostgreSQL"]),
      preferredSkills: JSON.stringify(["AWS", "Tailwind CSS", "GraphQL"]),
      educationLevel: "Bachelor's Degree",
      status: "PUBLISHED",
      viewsCount: 142,
    },
  });

  const job2 = await prisma.job.create({
    data: {
      title: "Lead Frontend Architect",
      description: "Shape the future of developer tooling and high-performance web experiences. Deep knowledge of React internals, TypeScript, and performance optimization required.",
      companyId: recruiter1.company!.id,
      recruiterId: recruiter1.id,
      location: "Remote",
      workMode: "REMOTE",
      employmentType: "FULL_TIME",
      salaryMin: 180000,
      salaryMax: 225000,
      currency: "USD",
      experienceYears: 6,
      requiredSkills: JSON.stringify(["React", "TypeScript", "Next.js", "Tailwind CSS"]),
      preferredSkills: JSON.stringify(["Performance Optimization", "WebAssembly", "Turbopack"]),
      educationLevel: "Bachelor's Degree",
      status: "PUBLISHED",
      viewsCount: 98,
    },
  });

  const job3 = await prisma.job.create({
    data: {
      title: "Backend Infrastructure Engineer",
      description: "Design high-reliability payment pipelines processing billions in transaction volume. Requires strong systems background and distributed systems expertise.",
      companyId: recruiter2.company!.id,
      recruiterId: recruiter2.id,
      location: "San Francisco, CA",
      workMode: "HYBRID",
      employmentType: "FULL_TIME",
      salaryMin: 175000,
      salaryMax: 210000,
      currency: "USD",
      experienceYears: 5,
      requiredSkills: JSON.stringify(["Node.js", "PostgreSQL", "AWS", "Docker", "Distributed Systems"]),
      preferredSkills: JSON.stringify(["Kubernetes", "Kafka", "Redis"]),
      educationLevel: "Bachelor's Degree",
      status: "PUBLISHED",
      viewsCount: 215,
    },
  });

  // 5. Resume for Seeker
  const resume = await prisma.resume.create({
    data: {
      userId: seeker.id,
      fileName: `${seeker.id}_resume_sample.pdf`,
      originalName: "Alex_Morgan_Resume_2026.pdf",
      mimeType: "application/pdf",
      fileSize: 245000,
      filePath: "./storage/resumes/sample.pdf",
      parsedSkills: JSON.stringify(["TypeScript", "React", "Next.js", "Node.js", "PostgreSQL", "AWS", "Docker"]),
      parsedExperienceYears: 5,
      parsedEducation: "B.S. in Computer Science",
      parsedText: "Alex Morgan - Senior Full Stack Engineer with 5+ years experience building React, Next.js, Node.js and AWS cloud systems.",
      parsingStatus: "PARSED",
    },
  });

  // 6. Calculate deterministic match score for Job 1
  const seekerSkills = JSON.parse(seeker.skills || "[]");
  const job1ReqSkills = JSON.parse(job1.requiredSkills || "[]");
  const job1PrefSkills = JSON.parse(job1.preferredSkills || "[]");

  const match1 = calculateAiMatchScore(
    {
      skills: seekerSkills,
      experienceYears: 5,
      educationLevel: "Bachelor's Degree",
      location: seeker.location || undefined,
    },
    {
      requiredSkills: job1ReqSkills,
      preferredSkills: job1PrefSkills,
      experienceYears: job1.experienceYears,
      educationLevel: job1.educationLevel,
      location: job1.location,
      workMode: job1.workMode,
    }
  );

  // 7. Applications
  const application1 = await prisma.application.create({
    data: {
      jobId: job1.id,
      applicantId: seeker.id,
      resumeId: resume.id,
      coverLetter: "I'm extremely excited about this role at Vercel. I have extensive experience building production Next.js and full-stack systems.",
      status: "UNDER_REVIEW",
      aiMatchScore: match1.totalScore,
      matchBreakdown: JSON.stringify(match1),
      notes: "Strong candidate with full tech stack alignment.",
    },
  });

  await prisma.applicationStatusHistory.create({
    data: {
      applicationId: application1.id,
      status: "APPLIED",
      notes: "Application submitted by candidate",
      changedById: seeker.id,
    },
  });

  await prisma.applicationStatusHistory.create({
    data: {
      applicationId: application1.id,
      status: "UNDER_REVIEW",
      notes: "Resume passed initial review. Scheduling technical screen.",
      changedById: recruiter1.id,
    },
  });

  // 8. Saved Job
  await prisma.savedJob.create({
    data: {
      userId: seeker.id,
      jobId: job2.id,
    },
  });

  // 9. Notifications
  await prisma.notification.create({
    data: {
      userId: seeker.id,
      title: "Application Status Update",
      message: "Your application for Senior Full Stack Engineer at Vercel is now Under Review!",
      link: "/applications",
      read: false,
      type: "APPLICATION_UPDATE",
    },
  });

  // 10. Audit Log
  await prisma.auditLog.create({
    data: {
      userId: admin.id,
      action: "SYSTEM_INITIALIZED",
      entityType: "SYSTEM",
      details: JSON.stringify({ message: "Initial database seed completed successfully" }),
    },
  });

  console.log("✅ Seed completed successfully!");
  console.log(`👤 Admin User: ${admin.email} (Password: Admin@123456)`);
  console.log(`💼 Recruiter: ${recruiter1.email} (Password: Password@123)`);
  console.log(`🔍 Job Seeker: ${seeker.email} (Password: Password@123)`);
}

main()
  .catch((e) => {
    console.error("❌ Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
