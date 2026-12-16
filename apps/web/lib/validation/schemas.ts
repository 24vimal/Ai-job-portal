import { z } from "zod";

export const RegisterSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters long"),
  name: z.string().min(2, "Name must be at least 2 characters"),
  role: z.enum(["JOB_SEEKER", "RECRUITER"]).default("JOB_SEEKER"),
  companyName: z.string().optional(),
});

export const LoginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

export const UpdateProfileSchema = z.object({
  name: z.string().min(2).optional(),
  phone: z.string().optional().nullable(),
  location: z.string().optional().nullable(),
  headline: z.string().optional().nullable(),
  summary: z.string().optional().nullable(),
  skills: z.array(z.string()).optional(),
  education: z.any().optional(),
  experience: z.any().optional(),
  projects: z.any().optional(),
  certifications: z.any().optional(),
  linkedinUrl: z.string().url().optional().nullable().or(z.literal("")),
  githubUrl: z.string().url().optional().nullable().or(z.literal("")),
  portfolioUrl: z.string().url().optional().nullable().or(z.literal("")),
});

export const CreateJobSchema = z.object({
  title: z.string().min(3, "Title must be at least 3 characters"),
  description: z.string().min(20, "Description must be at least 20 characters"),
  location: z.string().min(2, "Location is required"),
  workMode: z.enum(["REMOTE", "HYBRID", "ONSITE"]).default("REMOTE"),
  employmentType: z.enum(["FULL_TIME", "PART_TIME", "CONTRACT", "INTERNSHIP"]).default("FULL_TIME"),
  salaryMin: z.number().int().nonnegative().optional().nullable(),
  salaryMax: z.number().int().nonnegative().optional().nullable(),
  currency: z.string().default("USD"),
  experienceYears: z.number().int().nonnegative().default(0),
  requiredSkills: z.array(z.string()).min(1, "At least one required skill is needed"),
  preferredSkills: z.array(z.string()).optional().default([]),
  educationLevel: z.string().optional().nullable(),
  deadline: z.string().optional().nullable(),
  status: z.enum(["DRAFT", "PUBLISHED", "PAUSED", "CLOSED", "ARCHIVED"]).default("PUBLISHED"),
});

export const UpdateJobSchema = CreateJobSchema.partial();

export const ApplyJobSchema = z.object({
  jobId: z.string().min(1, "Job ID is required"),
  resumeId: z.string().optional().nullable(),
  coverLetter: z.string().max(2000, "Cover letter too long").optional().nullable(),
});

export const UpdateApplicationStatusSchema = z.object({
  status: z.enum(["APPLIED", "UNDER_REVIEW", "SHORTLISTED", "INTERVIEW", "SELECTED", "REJECTED"]),
  notes: z.string().optional().nullable(),
});

export const UpdateCompanySchema = z.object({
  name: z.string().min(2).optional(),
  website: z.string().url().optional().nullable().or(z.literal("")),
  industry: z.string().optional().nullable(),
  size: z.string().optional().nullable(),
  location: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
});
