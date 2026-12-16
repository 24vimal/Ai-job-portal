/**
 * AI Job Portal browser client.
 * Cloud sign-in uses Cognito Hosted UI; local role simulation is restricted to localhost.
 */

const APP_CONFIG = window.APP_CONFIG || {};
const IS_LOCAL_DEMO = ["localhost", "127.0.0.1"].includes(window.location.hostname);
const API_BASE_URL = (APP_CONFIG.apiBaseUrl || "").replace(/\/$/, "");

const LOCAL_USERS = {
  JOB_SEEKER: {
    userId: "local-user-seeker",
    name: "Alex Rivera",
    email: "alex@example.com",
    role: "JOB_SEEKER",
    skills: ["Python", "AWS", "DynamoDB", "SQL", "Git"],
    experienceYears: 4,
    education: "Bachelor of Science"
  },
  RECRUITER: {
    userId: "local-user-recruiter",
    name: "Priya Sharma",
    email: "priya@example.com",
    role: "RECRUITER",
    company: "CloudScale Systems"
  }
};

let currentRole = "JOB_SEEKER";
let currentUser = null;
let jobs = [];
let selectedJob = null;
let uploadedResumeKey = null;
let applications = [];
let recruiterApplications = [];
let recruiterJobs = [];
let selectedRecruiterJobId = null;
let applicationUserId = null;

const byId = (id) => document.getElementById(id);
const userRoleBadge = byId("userRoleBadge");
const btnLogin = byId("btnLogin");
const btnLogout = byId("btnLogout");
const btnToggleRole = byId("btnToggleRole");
const authBanner = byId("authBanner");
const tabJobs = byId("tabJobs");
const tabApplications = byId("tabApplications");
const tabUpload = byId("tabUpload");
const tabRecruiter = byId("tabRecruiter");
const seekerSection = byId("seekerSection");
const recruiterSection = byId("recruiterSection");
const resumeUploadCard = byId("resumeUploadCard");
const candidateDashboardSection = byId("candidateDashboardSection");
const jobsListEl = byId("jobsList");
const selectedJobTitleEl = byId("selectedJobTitle");
const selectedJobDetailsEl = byId("selectedJobDetails");
const btnApplyJob = byId("btnApplyJob");
const btnAnalyzeMatch = byId("btnAnalyzeMatch");
const matchResultCard = byId("matchResultCard");
const matchScoreEl = byId("matchScore");
const matchScoreBar = byId("matchScoreBar");
const matchedSkillsEl = byId("matchedSkills");
const missingSkillsEl = byId("missingSkills");
const recommendationsEl = byId("recommendations");
const resumeFileInput = byId("resumeFile");
const btnUploadResume = byId("btnUploadResume");
const uploadStatusBanner = byId("uploadStatusBanner");
const postJobForm = byId("postJobForm");
const postJobBanner = byId("postJobBanner");
const applicationsListEl = byId("applicationsList");
let recruiterApplicationsListEl = byId("recruiterApplicationsList");
const recruiterJobsListEl = byId("recruiterJobsList");
let recruiterApplicationsBanner = byId("recruiterApplicationsBanner");
let btnRefreshRecruiterApplications = byId("btnRefreshRecruiterApplications");
const recruiterAccessNotice = byId("recruiterAccessNotice");
const recruiterConsoleContent = byId("recruiterConsoleContent");
const btnRefreshRecruiterAccess = byId("btnRefreshRecruiterAccess");

document.addEventListener("DOMContentLoaded", initialize);

async function initialize() {
  ensureRecruiterApplicationsPanel();
  setupEventListeners();
  if (window.PortalAuth) {
    await window.PortalAuth.ready;
    try {
      await window.PortalAuth.getAccessToken();
    } catch (_) {
      // The next protected API call will ask the user to sign in again.
    }
  }
  await refreshAuthView();
  if (currentUser && currentUser.role === "RECRUITER") return;
  await loadJobs();
  if (currentUser && currentUser.role === "JOB_SEEKER") await loadApplications();
}

function ensureRecruiterApplicationsPanel() {
  if (recruiterApplicationsListEl || !recruiterSection) return;

  const panel = document.createElement("section");
  panel.className = "card";
  panel.setAttribute("aria-labelledby", "recruiterApplicationsTitle");

  const heading = document.createElement("div");
  heading.className = "card-title recruiter-applications-heading";
  const title = document.createElement("span");
  title.id = "recruiterApplicationsTitle";
  title.textContent = "Candidate Applications";
  const refreshButton = document.createElement("button");
  refreshButton.type = "button";
  refreshButton.className = "btn-secondary";
  refreshButton.id = "btnRefreshRecruiterApplications";
  refreshButton.textContent = "Refresh applicants";
  heading.append(title, refreshButton);

  const help = document.createElement("p");
  help.className = "recruiter-applications-help";
  help.textContent = "Applicants are shown for jobs you posted. Resume links are private and expire after five minutes.";
  const banner = document.createElement("div");
  banner.id = "recruiterApplicationsBanner";
  banner.className = "banner";
  banner.setAttribute("role", "status");
  banner.setAttribute("aria-live", "polite");
  const list = document.createElement("div");
  list.id = "recruiterApplicationsList";
  list.className = "applications-list";
  list.setAttribute("aria-live", "polite");
  list.textContent = "Open the Recruiter Console to load applications.";

  panel.append(heading, help, banner, list);
  (recruiterConsoleContent || recruiterSection).prepend(panel);
  recruiterApplicationsListEl = list;
  recruiterApplicationsBanner = banner;
  btnRefreshRecruiterApplications = refreshButton;
}

function setupEventListeners() {
  btnLogin.addEventListener("click", async () => {
    try {
      await window.PortalAuth.login();
    } catch (error) {
      showBanner(authBanner, "error", error.message);
    }
  });
  btnLogout.addEventListener("click", () => window.PortalAuth.logout());
  btnToggleRole.addEventListener("click", async () => {
    currentRole = currentRole === "JOB_SEEKER" ? "RECRUITER" : "JOB_SEEKER";
    currentUser = LOCAL_USERS[currentRole];
    await refreshAuthView();
  });

  tabJobs.addEventListener("click", () => switchTab("jobs"));
  tabApplications.addEventListener("click", () => switchTab("applications"));
  if (tabUpload) tabUpload.addEventListener("click", () => switchTab("upload"));
  tabRecruiter.addEventListener("click", () => switchTab("recruiter"));
  btnUploadResume.addEventListener("click", handleResumeUpload);
  btnApplyJob.addEventListener("click", handleApplyJob);
  btnAnalyzeMatch.addEventListener("click", handleRunAnalysis);
  byId("btnRefreshApplications").addEventListener("click", loadApplications);
  if (btnRefreshRecruiterApplications) btnRefreshRecruiterApplications.addEventListener("click", loadRecruiterApplications);
  byId("btnShowPostJob")?.addEventListener("click", () => { byId("recruiterPostJobCard").hidden = false; byId("jobTitleInput").focus(); });
  byId("btnHidePostJob")?.addEventListener("click", () => { byId("recruiterPostJobCard").hidden = true; });
  if (btnRefreshRecruiterAccess) btnRefreshRecruiterAccess.addEventListener("click", () => window.PortalAuth.logout());
  if (postJobForm) postJobForm.addEventListener("submit", handlePostJob);
}

async function refreshAuthView() {
  const authConfigured = Boolean(window.PortalAuth && window.PortalAuth.isConfigured);

  if (IS_LOCAL_DEMO) {
    currentUser = LOCAL_USERS[currentRole];
    btnToggleRole.hidden = false;
    btnLogin.hidden = true;
    btnLogout.hidden = true;
    userRoleBadge.textContent = `${currentUser.name} (${currentRole === "JOB_SEEKER" ? "Seeker" : "Recruiter"})`;
    showBanner(authBanner, "info", "Local demo mode: role switching and sample data work only on this computer.");
  } else if (!authConfigured) {
    currentUser = null;
    btnToggleRole.hidden = true;
    btnLogin.hidden = true;
    btnLogout.hidden = true;
    userRoleBadge.textContent = "Deployment settings needed";
    showBanner(authBanner, "error", "Edit frontend/config.js with the CloudFormation API and Cognito outputs before uploading the website.");
  } else {
    const identity = window.PortalAuth.getIdentity();
    currentUser = identity ? {
      userId: identity.sub,
      name: identity.name || identity.email || "Signed-in user",
      email: identity.email || "",
      role: identity.groups.includes("Recruiter") ? "RECRUITER" : "JOB_SEEKER"
    } : null;
    btnToggleRole.hidden = true;
    btnLogin.hidden = Boolean(currentUser);
    btnLogout.hidden = !currentUser;
    userRoleBadge.textContent = currentUser
      ? `${currentUser.email || currentUser.name} (${currentUser.role === "RECRUITER" ? "Recruiter" : "Seeker"})`
      : "Not signed in";
    if (window.PortalAuth.error) {
      showBanner(authBanner, "error", window.PortalAuth.error);
    } else if (!currentUser) {
      showBanner(authBanner, "info", "You can browse jobs now. Sign in to apply for a job or run a match analysis.");
    } else if (currentUser.role !== "RECRUITER") {
      showBanner(authBanner, "info", "Signed in as a job seeker. If you were just added to the Recruiter Cognito group, sign out and sign in again to refresh your access.");
    } else {
      hideBanner(authBanner);
    }
  }

  const isRecruiter = Boolean(currentUser && currentUser.role === "RECRUITER");
  // Keep the resume uploader out of the normal seeker dashboard. It is shown
  // only after the seeker chooses Apply or AI Match Analysis.
  if (resumeUploadCard) resumeUploadCard.hidden = true;
  tabJobs.hidden = isRecruiter;
  if (tabUpload) tabUpload.hidden = true;
  tabRecruiter.hidden = !isRecruiter;
  tabApplications.hidden = !currentUser || currentUser.role !== "JOB_SEEKER";
  if (recruiterAccessNotice) recruiterAccessNotice.hidden = !currentUser || currentUser.role === "RECRUITER";
  if (recruiterConsoleContent) recruiterConsoleContent.hidden = !currentUser || currentUser.role !== "RECRUITER";
  if (!currentUser || currentUser.role !== "RECRUITER") {
    if (recruiterSection.style.display !== "none") switchTab("jobs");
  } else if (recruiterSection.style.display === "none") {
    switchTab("recruiter");
  }
  if (!currentUser || currentUser.role !== "JOB_SEEKER") {
    if (candidateDashboardSection.style.display !== "none") switchTab("jobs");
  } else {
    byId("candidateGreeting").textContent = `Welcome, ${currentUser.name || "candidate"}`;
    byId("candidateSubtitle").textContent = currentUser.email || "Track your applications and follow their progress.";
  }
  const nextApplicationUserId = currentUser ? currentUser.userId : null;
  if (applicationUserId !== nextApplicationUserId) {
    applications = [];
    applicationUserId = nextApplicationUserId;
  }
  updateActionButtons();
}

function switchTab(tabName) {
  [tabApplications, tabJobs, tabUpload, tabRecruiter].filter(Boolean).forEach((tab) => tab.classList.remove("active"));
  if (tabName === "recruiter" && (!currentUser || currentUser.role !== "RECRUITER")) return;
  if (tabName === "applications" && (!currentUser || currentUser.role !== "JOB_SEEKER")) return;
  if ((tabName === "jobs" || tabName === "upload") && currentUser && currentUser.role === "RECRUITER") return;

  if (tabName === "applications") {
    seekerSection.style.display = "none";
    candidateDashboardSection.style.display = "block";
    recruiterSection.style.display = "none";
    tabApplications.classList.add("active");
    loadApplications();
  } else if (tabName === "jobs" || tabName === "upload") {
    candidateDashboardSection.style.display = "none";
    seekerSection.style.display = "grid";
    recruiterSection.style.display = "none";
    (tabName === "jobs" ? tabJobs : tabUpload)?.classList.add("active");
  } else if (tabName === "recruiter") {
    candidateDashboardSection.style.display = "none";
    seekerSection.style.display = "none";
    recruiterSection.style.display = "block";
    tabRecruiter.classList.add("active");
    if (currentUser.role === "RECRUITER") loadRecruiterApplications();
  }
}

function updateActionButtons() {
  const signedIn = IS_LOCAL_DEMO || Boolean(currentUser);
  const isSeeker = signedIn && (!currentUser || currentUser.role === "JOB_SEEKER");
  const alreadyApplied = Boolean(selectedJob && applications.some((application) => application.jobId === selectedJob.id));
  btnUploadResume.disabled = !isSeeker;
  btnApplyJob.disabled = !selectedJob || !isSeeker || alreadyApplied;
  btnApplyJob.textContent = alreadyApplied ? "Already Applied" : "Apply for Position";
  btnAnalyzeMatch.disabled = !selectedJob || !isSeeker;
}

function requestResumeUpload(message) {
  if (!resumeUploadCard || !resumeFileInput) {
    showBanner(authBanner, "error", "Resume upload is unavailable. Refresh the page or contact the project owner.");
    return;
  }
  resumeUploadCard.hidden = false;
  showBanner(uploadStatusBanner, "info", message);
  resumeUploadCard.scrollIntoView({ behavior: "smooth", block: "center" });
}

async function apiFetch(path, options = {}, requiresSignIn = false) {
  if (!IS_LOCAL_DEMO && !API_BASE_URL.startsWith("https://")) {
    throw new Error("Set apiBaseUrl in frontend/config.js from the CloudFormation output.");
  }
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");

  if (IS_LOCAL_DEMO) {
    headers.set("x-user-role", currentRole);
    headers.set("x-user-email", currentUser ? currentUser.email : "alex@example.com");
  } else if (requiresSignIn) {
    const token = await window.PortalAuth.getAccessToken();
    if (!token) throw new Error("Sign in before using this feature.");
    headers.set("Authorization", `Bearer ${token}`);
  }

  return fetch(`${API_BASE_URL}${path}`, { ...options, headers });
}

async function readApiResponse(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status}).`);
  return data;
}

async function loadJobs() {
  jobsListEl.textContent = "Loading jobs...";
  try {
    const response = await apiFetch("/api/jobs");
    const data = await readApiResponse(response);
    jobs = data.jobs || [];
    renderJobsList();
    if (jobs.length) selectJob(jobs[0]);
    else jobsListEl.textContent = "No jobs are available yet.";
  } catch (error) {
    jobsListEl.textContent = IS_LOCAL_DEMO
      ? `Could not load sample jobs: ${error.message}`
      : `Could not load jobs. Check the API URL in frontend/config.js. ${error.message}`;
  }
}

function renderJobsList() {
  jobsListEl.replaceChildren();
  jobs.forEach((job) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = `job-card ${selectedJob && selectedJob.id === job.id ? "selected" : ""}`;
    const title = document.createElement("div");
    title.className = "job-title";
    title.textContent = job.title || "Untitled position";
    const company = document.createElement("div");
    company.className = "job-company";
    company.textContent = `${job.company || "Company"} • ${job.location || "Location not set"} (${job.workMode || "onsite"})`;
    const meta = document.createElement("div");
    meta.className = "job-meta";
    const level = document.createElement("span");
    level.textContent = `Experience: ${job.experienceLevel || "Not specified"} (${job.minExperienceYears || 2}+ years)`;
    const salary = document.createElement("span");
    salary.textContent = `Salary: ${job.salaryRange || "Not specified"}`;
    meta.append(level, salary);
    const skills = document.createElement("div");
    skills.className = "skill-chips";
    (job.requiredSkills || []).forEach((skill) => skills.append(makeChip(skill)));
    card.append(title, company, meta, skills);
    card.addEventListener("click", () => selectJob(job));
    jobsListEl.append(card);
  });
}

function selectJob(job) {
  selectedJob = job;
  renderJobsList();
  selectedJobTitleEl.textContent = job.title || "Selected position";
  selectedJobDetailsEl.replaceChildren();

  const company = document.createElement("div");
  company.className = "job-company selected-job-company";
  company.textContent = `${job.company || "Company"} • ${job.location || "Location not set"}`;
  const description = document.createElement("p");
  description.className = "job-description";
  description.textContent = job.description || "No description provided.";
  const label = document.createElement("div");
  label.className = "feedback-title";
  label.textContent = "Required Technical Skills:";
  const skills = document.createElement("div");
  skills.className = "skill-chips selected-job-skills";
  (job.requiredSkills || []).forEach((skill) => skills.append(makeChip(skill)));
  selectedJobDetailsEl.append(company, description, label, skills);
  updateActionButtons();
}

async function handleResumeUpload() {
  const file = resumeFileInput.files[0];
  if (!file) {
    showBanner(uploadStatusBanner, "error", "Choose a PDF, DOCX, or TXT resume first.");
    return;
  }

  const contentType = file.type || contentTypeFor(file.name);
  showBanner(uploadStatusBanner, "info", "Requesting a short-lived upload URL...");
  btnUploadResume.disabled = true;
  try {
    const response = await apiFetch("/api/resumes/presign", {
      method: "POST",
      body: JSON.stringify({ fileName: file.name, contentType })
    }, !IS_LOCAL_DEMO);
    const data = await readApiResponse(response);
    if (!data.uploadUrl) throw new Error("The API did not return an upload URL.");

    const uploadResponse = await fetch(data.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": contentType },
      body: file
    });
    if (!uploadResponse.ok) throw new Error(`S3 upload failed (${uploadResponse.status}).`);

    uploadedResumeKey = data.s3Key;
    showBanner(uploadStatusBanner, "success", "Resume uploaded. The private S3 bucket applies its default KMS encryption.");
    updateActionButtons();
  } catch (error) {
    showBanner(uploadStatusBanner, "error", `Upload failed: ${error.message}`);
  } finally {
    updateActionButtons();
  }
}

async function handleApplyJob() {
  if (!selectedJob) return;
  if (!IS_LOCAL_DEMO && !uploadedResumeKey) {
    requestResumeUpload("Upload your resume to apply. After it finishes, choose Apply again.");
    return;
  }
  btnApplyJob.disabled = true;
  btnApplyJob.textContent = "Submitting application...";
  try {
    const response = await apiFetch("/api/applications", {
      method: "POST",
      body: JSON.stringify({
        jobId: selectedJob.id,
        applicantName: currentUser && currentUser.name,
        s3Key: uploadedResumeKey || "resumes/local/sample-resume.pdf"
      })
    }, !IS_LOCAL_DEMO);
    const data = await readApiResponse(response);
    window.alert(`Application submitted. ID: ${data.application.applicationId}`);
    const application = {
      applicationId: data.application.applicationId,
      jobId: selectedJob.id,
      status: data.application.status || "SUBMITTED",
      createdAt: data.application.createdAt || Math.floor(Date.now() / 1000)
    };
    applications = [application, ...applications.filter((item) => item.applicationId !== application.applicationId)];
    if (IS_LOCAL_DEMO) saveLocalApplications();
    renderApplications();
  } catch (error) {
    window.alert(`Application was not submitted: ${error.message}`);
  } finally {
    btnApplyJob.textContent = "Apply for Position";
    updateActionButtons();
  }
}

async function loadApplications() {
  if (!currentUser || currentUser.role !== "JOB_SEEKER") {
    applicationsListEl.textContent = "Sign in as a candidate to view your applications.";
    return;
  }

  applicationsListEl.textContent = "Loading your applications...";
  try {
    if (IS_LOCAL_DEMO) {
      applications = loadLocalApplications();
    } else {
      const response = await apiFetch("/api/applications", {}, true);
      const data = await readApiResponse(response);
      const serverApplications = data.applications || [];
      const merged = new Map(applications.map((item) => [item.applicationId, item]));
      serverApplications.forEach((item) => merged.set(item.applicationId, item));
      applications = Array.from(merged.values()).sort((left, right) => Number(right.createdAt || 0) - Number(left.createdAt || 0));
    }
    renderApplications();
    updateActionButtons();
  } catch (error) {
    applicationsListEl.textContent = `Could not load applications: ${error.message}`;
  }
}

async function loadRecruiterApplications() {
  if (!recruiterApplicationsListEl) return;
  if (!currentUser || currentUser.role !== "RECRUITER") {
    recruiterApplicationsListEl.textContent = "Sign in with a Recruiter account to view applicants.";
    return;
  }

  if (IS_LOCAL_DEMO) {
    recruiterJobsListEl.textContent = "Sign in to the AWS deployment to load your posted roles.";
    recruiterApplicationsListEl.textContent = "Applicant records are available in the AWS deployment.";
    return;
  }

  recruiterJobsListEl.textContent = "Loading your roles…";
  btnRefreshRecruiterApplications.disabled = true;
  hideBanner(recruiterApplicationsBanner);
  try {
    const response = await apiFetch("/api/recruiter/applications", {}, true);
    const data = await readApiResponse(response);
    recruiterJobs = data.jobs || [];
    recruiterApplications = data.applications || [];
    if (!recruiterJobs.some((job) => job.id === selectedRecruiterJobId)) selectedRecruiterJobId = recruiterJobs[0]?.id || null;
    renderRecruiterDashboard();
  } catch (error) {
    recruiterJobsListEl.textContent = "Could not load your roles.";
    recruiterApplicationsListEl.textContent = "Applicants could not be loaded.";
    showBanner(recruiterApplicationsBanner, "error", error.message);
  } finally {
    btnRefreshRecruiterApplications.disabled = false;
  }
}

function renderRecruiterDashboard() {
  const totalApplicants = recruiterJobs.reduce((total, job) => total + Number(job.applicantCount || 0), 0);
  byId("recruiterJobCount").textContent = recruiterJobs.length;
  byId("recruiterApplicantCount").textContent = totalApplicants;
  recruiterJobsListEl.replaceChildren();
  if (!recruiterJobs.length) {
    recruiterJobsListEl.textContent = "No roles posted yet. Use “Post a role” to create your first opening.";
  } else {
    recruiterJobs.forEach((job) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `recruiter-job-item${job.id === selectedRecruiterJobId ? " active" : ""}`;
      button.setAttribute("aria-pressed", String(job.id === selectedRecruiterJobId));
      const title = document.createElement("strong");
      title.textContent = job.title || "Position";
      const company = document.createElement("span");
      company.textContent = `${job.company || "Company"} · ${job.location || "Remote"}`;
      const count = document.createElement("small");
      count.textContent = `${Number(job.applicantCount || 0)} ${Number(job.applicantCount || 0) === 1 ? "applicant" : "applicants"}`;
      button.append(title, company, count);
      button.addEventListener("click", () => { selectedRecruiterJobId = job.id; renderRecruiterDashboard(); });
      recruiterJobsListEl.append(button);
    });
  }
  renderRecruiterApplications();
}

function renderRecruiterApplications() {
  recruiterApplicationsListEl.replaceChildren();
  const selectedJob = recruiterJobs.find((job) => job.id === selectedRecruiterJobId);
  const selectedApplications = recruiterApplications.filter((application) => application.jobId === selectedRecruiterJobId);
  byId("recruiterSelectedJobCount").textContent = selectedJob ? Number(selectedJob.applicantCount || 0) : "—";
  byId("recruiterSelectedJobMeta").textContent = selectedJob
    ? `${selectedJob.company || "Company"} · ${selectedJob.location || "Remote"} · Posted ${selectedJob.postedAt || "date unavailable"}`
    : "Choose one of your roles to see its applicants.";
  if (!selectedJob) {
    recruiterApplicationsListEl.textContent = "Post a role to start building your candidate pipeline.";
    return;
  }
  if (!selectedApplications.length) {
    recruiterApplicationsListEl.textContent = "No applicants yet for this role. Applicants will appear here when they apply.";
    return;
  }

  const tableWrap = document.createElement("div");
  tableWrap.className = "recruiter-table-wrap";
  const table = document.createElement("table");
  table.className = "recruiter-applications-table";
  const tableHead = document.createElement("thead");
  const headerRow = document.createElement("tr");
  ["Candidate", "Job", "Salary", "Applied", "Status", "Actions"].forEach((label) => {
    const header = document.createElement("th");
    header.scope = "col";
    header.textContent = label;
    headerRow.append(header);
  });
  tableHead.append(headerRow);
  const tableBody = document.createElement("tbody");

  selectedApplications.forEach((application) => {
    const row = document.createElement("tr");

    const candidateCell = document.createElement("td");
    candidateCell.className = "recruiter-candidate-cell";
    const name = document.createElement("strong");
    name.textContent = application.applicantName || "Candidate";
    const email = document.createElement("span");
    email.textContent = application.applicantEmail || "Email not provided";
    candidateCell.append(name, email);

    const jobCell = document.createElement("td");
    const job = document.createElement("span");
    job.textContent = `${application.jobTitle || "Position"} · ${application.company || "Company"}`;
    jobCell.append(job);

    const salaryCell = document.createElement("td");
    salaryCell.className = "recruiter-salary-cell";
    salaryCell.textContent = application.salaryRange || "Not specified";

    const appliedCell = document.createElement("td");
    const date = document.createElement("span");
    date.className = "application-date";
    date.textContent = formatApplicationDate(application.createdAt);
    appliedCell.append(date);

    const statusCell = document.createElement("td");
    const status = document.createElement("span");
    status.className = `application-status ${statusClass(application.status)}`;
    status.textContent = statusLabel(application.status);
    statusCell.append(status);

    const actionsCell = document.createElement("td");
    actionsCell.className = "recruiter-application-actions";
    const viewButton = document.createElement("button");
    viewButton.type = "button";
    viewButton.className = "btn-secondary";
    viewButton.textContent = "View resume";
    viewButton.addEventListener("click", () => handleViewCandidateResume(application.applicationId, viewButton));
    actionsCell.append(viewButton);

    row.append(candidateCell, jobCell, salaryCell, appliedCell, statusCell, actionsCell);
    tableBody.append(row);
  });

  table.append(tableHead, tableBody);
  tableWrap.append(table);
  recruiterApplicationsListEl.append(tableWrap);
}

async function handleViewCandidateResume(applicationId, button) {
  const resumeTab = window.open("about:blank", "_blank");
  if (!resumeTab) {
    showBanner(recruiterApplicationsBanner, "error", "Your browser blocked the resume tab. Allow pop-ups for this site and try again.");
    return;
  }
  resumeTab.opener = null;
  resumeTab.document.title = "Opening candidate resume";
  resumeTab.document.body.textContent = "Opening the private resume...";

  button.disabled = true;
  const originalText = button.textContent;
  button.textContent = "Opening...";
  hideBanner(recruiterApplicationsBanner);
  try {
    const response = await apiFetch(
      `/api/recruiter/applications/${encodeURIComponent(applicationId)}/resume`,
      {},
      true
    );
    const data = await readApiResponse(response);
    if (!data.viewUrl) throw new Error("The API did not return a resume link.");
    resumeTab.location.replace(data.viewUrl);
  } catch (error) {
    resumeTab.close();
    showBanner(recruiterApplicationsBanner, "error", error.message);
  } finally {
    button.disabled = false;
    button.textContent = originalText;
  }
}

function renderApplications() {
  renderApplicationStats(calculateApplicationStats(applications));
  applicationsListEl.replaceChildren();
  if (!applications.length) {
    applicationsListEl.textContent = "You have not applied to any jobs yet. Browse positions and select Apply Now to get started.";
    return;
  }

  applications.slice(0, 10).forEach((application) => {
    const job = jobs.find((item) => item.id === application.jobId);
    const row = document.createElement("article");
    row.className = "application-row";
    const details = document.createElement("div");
    details.className = "application-details";
    const title = document.createElement("strong");
    title.textContent = job ? job.title : "Position no longer available";
    const company = document.createElement("span");
    company.textContent = job ? (job.company || "Company") : `Job ID: ${application.jobId}`;
    const date = document.createElement("span");
    date.className = "application-date";
    date.textContent = `Applied ${formatApplicationDate(application.createdAt)}`;
    details.append(title, company, date);
    const status = document.createElement("span");
    status.className = `application-status ${statusClass(application.status)}`;
    status.textContent = statusLabel(application.status);
    row.append(details, status);
    applicationsListEl.append(row);
  });
  if (applications.length > 10) {
    const more = document.createElement("p");
    more.textContent = `Showing the 10 most recent of ${applications.length} applications.`;
    applicationsListEl.append(more);
  }
}

function renderApplicationStats(stats) {
  byId("statTotalApplications").textContent = stats.total ?? applications.length;
  byId("statAwaitingResponse").textContent = stats.awaitingResponse ?? 0;
  byId("statInterviews").textContent = stats.interviews ?? 0;
  byId("statOffers").textContent = stats.offers ?? 0;
  byId("statRejected").textContent = stats.rejected ?? 0;
}

function calculateApplicationStats(items) {
  const stats = { total: items.length, awaitingResponse: 0, interviews: 0, offers: 0, rejected: 0 };
  items.forEach((item) => {
    const status = String(item.status || "SUBMITTED").toUpperCase().replace(/[ -]/g, "_");
    if (["SUBMITTED", "PENDING", "IN_REVIEW", "REVIEWING", "UNDER_REVIEW"].includes(status)) stats.awaitingResponse += 1;
    else if (["INTERVIEW", "INTERVIEWING", "INTERVIEW_SCHEDULED"].includes(status)) stats.interviews += 1;
    else if (["OFFER", "OFFERED", "OFFER_ACCEPTED", "ACCEPTED"].includes(status)) stats.offers += 1;
    else if (["REJECTED", "DECLINED"].includes(status)) stats.rejected += 1;
  });
  return stats;
}

function localApplicationsKey() {
  return `ai-job-portal-applications-${currentUser ? currentUser.userId : "guest"}`;
}

function loadLocalApplications() {
  try {
    return JSON.parse(window.localStorage.getItem(localApplicationsKey()) || "[]");
  } catch (_) {
    return [];
  }
}

function saveLocalApplications() {
  window.localStorage.setItem(localApplicationsKey(), JSON.stringify(applications));
}

function formatApplicationDate(value) {
  const timestamp = Number(value);
  if (!Number.isFinite(timestamp) || timestamp <= 0) return "recently";
  return new Date(timestamp < 1000000000000 ? timestamp * 1000 : timestamp).toLocaleDateString(undefined, {
    year: "numeric", month: "short", day: "numeric"
  });
}

function statusLabel(status) {
  return String(status || "SUBMITTED").toLowerCase().replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function statusClass(status) {
  const value = String(status || "SUBMITTED").toUpperCase();
  if (["REJECTED", "DECLINED"].includes(value)) return "status-closed";
  if (["OFFER", "OFFERED", "OFFER_ACCEPTED", "ACCEPTED"].includes(value)) return "status-offer";
  if (["INTERVIEW", "INTERVIEWING", "INTERVIEW_SCHEDULED"].includes(value)) return "status-interview";
  return "status-pending";
}

async function handleRunAnalysis() {
  if (!selectedJob) return;
  if (!IS_LOCAL_DEMO && !uploadedResumeKey) {
    requestResumeUpload("Upload your resume to run AI Match Analysis. After it finishes, choose AI Match Analysis again.");
    return;
  }
  btnAnalyzeMatch.disabled = true;
  btnAnalyzeMatch.textContent = "Analyzing match...";
  matchResultCard.style.display = "block";
  matchScoreEl.textContent = "...";
  matchScoreBar.style.width = "15%";
  matchedSkillsEl.replaceChildren();
  missingSkillsEl.replaceChildren();
  recommendationsEl.textContent = "Comparing the resume with this job. This may take a little while.";

  try {
    const analysisRequest = {
      jobId: selectedJob.id,
      s3Key: uploadedResumeKey || "resumes/local/sample-resume.pdf"
    };
    if (IS_LOCAL_DEMO) analysisRequest.jobData = selectedJob;

    const response = await apiFetch("/api/analysis", {
      method: "POST",
      body: JSON.stringify(analysisRequest)
    }, !IS_LOCAL_DEMO);
    const data = await readApiResponse(response);
    let result = data.result;
    if (data.analysisId && data.status !== "COMPLETE") {
      result = await pollForAnalysis(data.analysisId);
    }
    if (!result) throw new Error("The analysis did not return a result.");
    displayAnalysisResult(result);
  } catch (error) {
    recommendationsEl.textContent = `Analysis failed: ${error.message}`;
  } finally {
    btnAnalyzeMatch.textContent = "Run AI Match Analysis";
    updateActionButtons();
  }
}

async function pollForAnalysis(analysisId) {
    for (let attempt = 0; attempt < 90; attempt += 1) {
    await delay(2000);
    const response = await apiFetch(`/api/analysis/${encodeURIComponent(analysisId)}`, {}, !IS_LOCAL_DEMO);
    const data = await readApiResponse(response);
    const result = data.result;
    if (result && result.status === "COMPLETE") return result;
    if (result && result.status === "FAILED") {
      const reason = typeof result.failureReason === "string" ? result.failureReason.trim() : "";
      throw new Error(reason || "The workflow reported a failure. Check the Lambda logs in CloudWatch.");
    }
    recommendationsEl.textContent = `Analysis is ${String((result && result.status) || "PROCESSING").toLowerCase()}...`;
  }
  throw new Error("Analysis is still running. Wait a little and try again.");
}

function displayAnalysisResult(result) {
  const score = Number(result.score ?? result.overallScore ?? 0);
  matchScoreEl.textContent = `${score}%`;
  matchScoreBar.style.width = `${Math.max(0, Math.min(100, score))}%`;
  matchedSkillsEl.replaceChildren(...(result.matchedSkills || []).map(makeChip));
  missingSkillsEl.replaceChildren(...(result.missingSkills || []).map(makeChip));
  recommendationsEl.replaceChildren();
  (result.recommendations || ["The analysis completed."]).forEach((recommendation) => {
    const item = document.createElement("div");
    item.className = "feedback-item";
    item.textContent = recommendation;
    recommendationsEl.append(item);
  });
}

async function handlePostJob(event) {
  event.preventDefault();
  const newJob = {
    title: byId("jobTitleInput").value.trim(),
    company: byId("companyInput").value.trim(),
    requiredSkills: byId("skillsInput").value.split(",").map((skill) => skill.trim()).filter(Boolean),
    description: byId("descInput").value.trim(),
    salaryRange: byId("salaryRangeInput").value.trim() || "Not specified",
    location: "Remote",
    workMode: "remote",
    experienceLevel: "Mid",
    minExperienceYears: 3
  };

  try {
    const response = await apiFetch("/api/jobs", { method: "POST", body: JSON.stringify(newJob) }, !IS_LOCAL_DEMO);
    const data = await readApiResponse(response);
    jobs.unshift(data.job);
    renderJobsList();
    showBanner(postJobBanner, "success", `Job "${newJob.title}" was published.`);
    postJobForm.reset();
    byId("recruiterPostJobCard").hidden = true;
    await loadRecruiterApplications();
  } catch (error) {
    showBanner(postJobBanner, "error", `Job was not published: ${error.message}`);
  }
}

function makeChip(value) {
  const chip = document.createElement("span");
  chip.className = "chip";
  chip.textContent = String(value);
  return chip;
}

function contentTypeFor(fileName) {
  const extension = fileName.split(".").pop().toLowerCase();
  if (extension === "pdf") return "application/pdf";
  if (extension === "docx") return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  return "text/plain";
}

function showBanner(element, type, message) {
  element.className = `banner ${type}`;
  element.textContent = message;
}

function hideBanner(element) {
  element.className = "banner";
  element.textContent = "";
}

function delay(milliseconds) {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}
