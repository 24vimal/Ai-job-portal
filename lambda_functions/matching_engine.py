"""
Deterministic 5-Factor Explainable Job Matching Engine
Authoritative score computation:
  1. Required Skills (40%)
  2. Experience Match (25%)
  3. Education Match (15%)
  4. Preferred Skills (10%)
  5. Location & Work Mode (10%)
"""

import re
from typing import Dict, List, Any, Tuple


# Experience level mappings in years
EXPERIENCE_YEARS_MAP = {
    "entry": 0,
    "junior": 1,
    "mid": 3,
    "senior": 5,
    "lead": 7,
    "principal": 10,
    "executive": 12
}

# Education level hierarchy ranking
EDUCATION_RANK_MAP = {
    "none": 0,
    "high school": 1,
    "associate": 2,
    "bachelor": 3,
    "master": 4,
    "phd": 5,
    "doctorate": 5
}


def normalize_skill(skill: str) -> str:
    """Normalize skill name for fuzzy matching."""
    return re.sub(r"[^a-z0-9#+]", "", skill.lower())


def extract_skills_from_text(text: str, known_skills: List[str]) -> List[str]:
    """Scan resume plain text for known technical skills."""
    if not text:
        return []
    
    text_lower = text.lower()
    found = set()
    
    for skill in known_skills:
        pattern = r"\b" + re.escape(skill.lower()) + r"\b"
        if re.search(pattern, text_lower):
            found.add(skill)
            
    return sorted(list(found))


def calculate_match(resume_data: Dict[str, Any], job_data: Dict[str, Any]) -> Dict[str, Any]:
    """
    Computes a deterministic 0-100 match score and provides a breakdown.
    
    resume_data: {
        "skills": ["Python", "AWS", "SQL", ...],
        "experienceYears": 4,
        "education": "Bachelor of Science",
        "location": "San Francisco, CA",
        "workMode": "remote" # remote, hybrid, onsite
    }
    
    job_data: {
        "requiredSkills": ["Python", "AWS", "DynamoDB"],
        "preferredSkills": ["Docker", "Terraform"],
        "experienceLevel": "mid", # entry, junior, mid, senior, lead
        "minExperienceYears": 3,
        "educationRequired": "bachelor",
        "location": "Remote, US",
        "workMode": "remote"
    }
    """
    # 1. Required Skills Match (40 points max)
    user_skills_norm = {normalize_skill(s): s for s in resume_data.get("skills", [])}
    req_skills = job_data.get("requiredSkills", [])
    
    matched_req = []
    missing_req = []
    
    if req_skills:
        for r_skill in req_skills:
            if normalize_skill(r_skill) in user_skills_norm:
                matched_req.append(r_skill)
            else:
                missing_req.append(r_skill)
        req_ratio = len(matched_req) / len(req_skills)
    else:
        req_ratio = 1.0
        
    score_req = req_ratio * 40.0

    # 2. Preferred Skills Match (10 points max)
    pref_skills = job_data.get("preferredSkills", [])
    matched_pref = []
    
    if pref_skills:
        for p_skill in pref_skills:
            if normalize_skill(p_skill) in user_skills_norm:
                matched_pref.append(p_skill)
        pref_ratio = len(matched_pref) / len(pref_skills)
    else:
        pref_ratio = 1.0
        
    score_pref = pref_ratio * 10.0

    # 3. Experience Match (25 points max)
    candidate_exp = float(resume_data.get("experienceYears", 0))
    job_min_exp = float(job_data.get("minExperienceYears", 
        EXPERIENCE_YEARS_MAP.get(job_data.get("experienceLevel", "entry").lower(), 0)))
    
    if candidate_exp >= job_min_exp:
        score_exp = 25.0
    elif job_min_exp > 0:
        score_exp = max(0.0, (candidate_exp / job_min_exp) * 25.0)
    else:
        score_exp = 25.0

    # 4. Education Match (15 points max)
    cand_edu_text = resume_data.get("education", "").lower()
    job_edu_req = job_data.get("educationRequired", "none").lower()
    
    cand_rank = 0
    for key, rank in EDUCATION_RANK_MAP.items():
        if key in cand_edu_text:
            cand_rank = max(cand_rank, rank)
            
    job_rank = EDUCATION_RANK_MAP.get(job_edu_req, 0)
    
    if cand_rank >= job_rank or job_rank == 0:
        score_edu = 15.0
    else:
        score_edu = max(5.0, (cand_rank / job_rank) * 15.0)

    # 5. Location & Work Mode Match (10 points max)
    job_mode = job_data.get("workMode", "remote").lower()
    cand_mode = resume_data.get("workMode", "remote").lower()
    
    if job_mode == "remote" or cand_mode == "remote" or job_mode == cand_mode:
        score_loc = 10.0
    else:
        # Check location substring match
        cand_loc = resume_data.get("location", "").lower()
        job_loc = job_data.get("location", "").lower()
        if cand_loc and job_loc and (cand_loc in job_loc or job_loc in cand_loc):
            score_loc = 10.0
        else:
            score_loc = 5.0

    # Total weighted score
    total_score = round(score_req + score_exp + score_edu + score_pref + score_loc)
    total_score = max(0, min(100, total_score))

    # Construct explainable feedback summary
    feedback = []
    if missing_req:
        feedback.append(f"Consider acquiring experience in required skills: {', '.join(missing_req)}.")
    if candidate_exp < job_min_exp:
        diff = round(job_min_exp - candidate_exp, 1)
        feedback.append(f"Position seeks ~{job_min_exp} years of experience ({diff} years above profile).")
    if not feedback:
        feedback.append("Excellent alignment with core qualifications and technical requirements.")

    return {
        "overallScore": total_score,
        "breakdown": {
            "requiredSkills": round(score_req, 1),
            "experience": round(score_exp, 1),
            "education": round(score_edu, 1),
            "preferredSkills": round(score_pref, 1),
            "locationAndWorkMode": round(score_loc, 1)
        },
        "matchedSkills": matched_req + matched_pref,
        "missingSkills": missing_req,
        "recommendations": feedback
    }
