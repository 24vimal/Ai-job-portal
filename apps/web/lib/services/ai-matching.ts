export interface CandidateProfile {
  skills?: string[];
  experienceYears?: number;
  educationLevel?: string;
  location?: string;
}

export interface JobRequirements {
  requiredSkills: string[];
  preferredSkills?: string[];
  experienceYears: number;
  educationLevel?: string | null;
  location: string;
  workMode: string;
}

export interface MatchBreakdown {
  requiredSkillsScore: number;
  experienceScore: number;
  educationScore: number;
  preferredSkillsScore: number;
  locationScore: number;
  totalScore: number;
  matchedRequiredSkills: string[];
  missingRequiredSkills: string[];
  matchedPreferredSkills: string[];
  explanation: string;
}

export function calculateAiMatchScore(
  candidate: CandidateProfile,
  job: JobRequirements
): MatchBreakdown {
  const candidateSkills = (candidate.skills || []).map((s) => s.trim().toLowerCase());
  const reqSkills = (job.requiredSkills || []).map((s) => s.trim().toLowerCase());
  const prefSkills = (job.preferredSkills || []).map((s) => s.trim().toLowerCase());

  // 1. Required Skills Match (40%)
  const matchedRequired: string[] = [];
  const missingRequired: string[] = [];

  for (const s of reqSkills) {
    if (candidateSkills.some((cs) => cs.includes(s) || s.includes(cs))) {
      matchedRequired.push(s);
    } else {
      missingRequired.push(s);
    }
  }

  const requiredSkillsRatio = reqSkills.length > 0 ? matchedRequired.length / reqSkills.length : 1;
  const requiredSkillsScore = Math.round(requiredSkillsRatio * 40);

  // 2. Experience Match (25%)
  const candExp = candidate.experienceYears || 0;
  const reqExp = job.experienceYears || 0;
  let experienceRatio = 1;

  if (reqExp > 0) {
    if (candExp >= reqExp) {
      experienceRatio = 1;
    } else {
      experienceRatio = Math.max(0, candExp / reqExp);
    }
  }
  const experienceScore = Math.round(experienceRatio * 25);

  // 3. Education Match (15%)
  let educationScore = 15;
  if (job.educationLevel && candidate.educationLevel) {
    const jobEdu = job.educationLevel.toLowerCase();
    const candEdu = candidate.educationLevel.toLowerCase();
    if (candEdu.includes("phd") || candEdu.includes("doctorate")) {
      educationScore = 15;
    } else if (candEdu.includes("master") && !jobEdu.includes("phd")) {
      educationScore = 15;
    } else if (candEdu.includes("bachelor") && (jobEdu.includes("bachelor") || jobEdu.includes("associate"))) {
      educationScore = 15;
    } else {
      educationScore = 10;
    }
  }

  // 4. Preferred Skills Match (10%)
  const matchedPreferred: string[] = [];
  for (const s of prefSkills) {
    if (candidateSkills.some((cs) => cs.includes(s) || s.includes(cs))) {
      matchedPreferred.push(s);
    }
  }
  const preferredSkillsRatio = prefSkills.length > 0 ? matchedPreferred.length / prefSkills.length : 1;
  const preferredSkillsScore = Math.round(preferredSkillsRatio * 10);

  // 5. Location / Work Mode Compatibility (10%)
  let locationScore = 10;
  if (job.workMode !== "REMOTE") {
    const candLoc = (candidate.location || "").toLowerCase();
    const jobLoc = job.location.toLowerCase();
    if (!candLoc || (!candLoc.includes(jobLoc) && !jobLoc.includes(candLoc))) {
      locationScore = job.workMode === "HYBRID" ? 5 : 2;
    }
  }

  const totalScore = Math.min(
    100,
    Math.max(0, requiredSkillsScore + experienceScore + educationScore + preferredSkillsScore + locationScore)
  );

  const explanation = `Score calculated using 5 deterministic weighted factors: ` +
    `Required Skills (${requiredSkillsScore}/40), ` +
    `Experience (${experienceScore}/25), ` +
    `Education (${educationScore}/15), ` +
    `Preferred Skills (${preferredSkillsScore}/10), ` +
    `Location & Work Mode (${locationScore}/10).`;

  return {
    requiredSkillsScore,
    experienceScore,
    educationScore,
    preferredSkillsScore,
    locationScore,
    totalScore,
    matchedRequiredSkills: matchedRequired,
    missingRequiredSkills: missingRequired,
    matchedPreferredSkills: matchedPreferred,
    explanation,
  };
}
