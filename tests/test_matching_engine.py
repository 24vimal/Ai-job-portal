"""
Unit Tests for Deterministic 5-Factor Job Matching Engine
"""

import unittest
import sys
import os

# Add lambda_functions to path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "lambda_functions")))

from matching_engine import (
    calculate_match,
    normalize_skill,
    extract_skills_from_text
)


class TestMatchingEngine(unittest.TestCase):

    def setUp(self):
        self.sample_job = {
            "title": "Cloud Engineer",
            "requiredSkills": ["Python", "AWS", "DynamoDB"],
            "preferredSkills": ["Terraform", "Docker"],
            "experienceLevel": "mid",
            "minExperienceYears": 3,
            "educationRequired": "bachelor",
            "location": "Remote, US",
            "workMode": "remote"
        }

    def test_perfect_match_score(self):
        """A candidate with all required + preferred skills, 5 yrs exp, BS degree, remote."""
        perfect_candidate = {
            "skills": ["Python", "AWS", "DynamoDB", "Terraform", "Docker"],
            "experienceYears": 5,
            "education": "Bachelor of Science in Computer Science",
            "location": "Remote",
            "workMode": "remote"
        }
        res = calculate_match(perfect_candidate, self.sample_job)
        self.assertEqual(res["overallScore"], 100)
        self.assertEqual(len(res["missingSkills"]), 0)
        self.assertEqual(len(res["matchedSkills"]), 5)

    def test_partial_skills_match(self):
        """Candidate has 2 of 3 required skills, no preferred skills."""
        candidate = {
            "skills": ["Python", "AWS"],
            "experienceYears": 3,
            "education": "Bachelor of Science",
            "location": "Remote",
            "workMode": "remote"
        }
        res = calculate_match(candidate, self.sample_job)
        # Required skills: 2/3 * 40 = 26.7
        # Preferred: 0/2 * 10 = 0
        # Experience: 3/3 * 25 = 25
        # Education: 15
        # Location: 10
        # Total approx: 26.7 + 0 + 25 + 15 + 10 = 76.7 -> 77
        self.assertTrue(70 <= res["overallScore"] <= 80)
        self.assertIn("DynamoDB", res["missingSkills"])
        self.assertIn("Python", res["matchedSkills"])

    def test_experience_penalty(self):
        """Candidate with only 1 year experience for a 3-year requirement."""
        candidate = {
            "skills": ["Python", "AWS", "DynamoDB", "Terraform", "Docker"],
            "experienceYears": 1,
            "education": "Bachelor of Science",
            "location": "Remote",
            "workMode": "remote"
        }
        res = calculate_match(candidate, self.sample_job)
        # Exp score should be proportional: (1/3) * 25 = 8.3
        self.assertTrue(res["breakdown"]["experience"] < 10.0)
        self.assertTrue(res["overallScore"] < 90)

    def test_skill_normalization(self):
        """Verify fuzzy skill casing and symbol handling."""
        self.assertEqual(normalize_skill("C++"), "c++")
        self.assertEqual(normalize_skill("Node.js"), "nodejs")
        self.assertEqual(normalize_skill("  PYTHON  "), "python")
        self.assertEqual(normalize_skill("C#"), "c#")

    def test_extract_skills_from_text(self):
        """Extract skills from plain text string."""
        sample_text = "Senior developer experienced in Python, AWS Cloud, and SQL databases with Git."
        known = ["Python", "AWS", "SQL", "Git", "Kubernetes", "Rust"]
        extracted = extract_skills_from_text(sample_text, known)
        self.assertIn("Python", extracted)
        self.assertIn("AWS", extracted)
        self.assertIn("SQL", extracted)
        self.assertIn("Git", extracted)
        self.assertNotIn("Rust", extracted)


if __name__ == "__main__":
    unittest.main()
