import { describe, it, expect } from "vitest";
import { calculateAiMatchScore } from "../lib/services/ai-matching";

describe("AI Deterministic Job Matching Engine", () => {
  const sampleJob = {
    requiredSkills: ["TypeScript", "React", "Node.js", "PostgreSQL"],
    preferredSkills: ["AWS", "Docker", "GraphQL"],
    experienceYears: 4,
    educationLevel: "Bachelor's Degree",
    location: "San Francisco, CA",
    workMode: "REMOTE",
  };

  it("calculates 100% match score for perfect candidate", () => {
    const perfectCandidate = {
      skills: ["TypeScript", "React", "Node.js", "PostgreSQL", "AWS", "Docker", "GraphQL"],
      experienceYears: 6,
      educationLevel: "Bachelor's Degree in CS",
      location: "San Francisco, CA",
    };

    const match = calculateAiMatchScore(perfectCandidate, sampleJob);
    expect(match.totalScore).toBe(100);
    expect(match.requiredSkillsScore).toBe(40);
    expect(match.experienceScore).toBe(25);
    expect(match.educationScore).toBe(15);
    expect(match.preferredSkillsScore).toBe(10);
    expect(match.locationScore).toBe(10);
    expect(match.missingRequiredSkills.length).toBe(0);
  });

  it("penalizes missing required skills accurately (40% weight)", () => {
    const partialCandidate = {
      skills: ["TypeScript", "React"], // 2 out of 4 skills = 50% * 40 = 20
      experienceYears: 4,
      educationLevel: "Bachelor's Degree",
      location: "San Francisco, CA",
    };

    const match = calculateAiMatchScore(partialCandidate, sampleJob);
    expect(match.requiredSkillsScore).toBe(20);
    expect(match.missingRequiredSkills).toEqual(["node.js", "postgresql"]);
    expect(match.matchedRequiredSkills).toEqual(["typescript", "react"]);
  });

  it("scales experience score proportionally (25% weight)", () => {
    const juniorCandidate = {
      skills: ["TypeScript", "React", "Node.js", "PostgreSQL"],
      experienceYears: 2, // 2/4 = 50% * 25 = 13 (rounded)
      educationLevel: "Bachelor's Degree",
      location: "San Francisco, CA",
    };

    const match = calculateAiMatchScore(juniorCandidate, sampleJob);
    expect(match.experienceScore).toBe(13);
  });

  it("handles remote work mode compatibility with any location", () => {
    const remoteCandidate = {
      skills: ["TypeScript", "React", "Node.js", "PostgreSQL"],
      experienceYears: 4,
      location: "Tokyo, Japan",
    };

    const match = calculateAiMatchScore(remoteCandidate, {
      ...sampleJob,
      workMode: "REMOTE",
    });
    expect(match.locationScore).toBe(10);
  });
});
