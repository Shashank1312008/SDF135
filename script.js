// Configure PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc =
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

// Expanded Domain Skill Taxonomy
const SKILL_TAXONOMY = [
  "python", "java", "c++", "c", "javascript", "typescript", "html", "css",
  "react", "node.js", "sql", "mysql", "postgresql", "mongodb", "git",
  "docker", "kubernetes", "aws", "azure", "linux", "rest api",
  "machine learning", "deep learning", "nlp", "data structures",
  "algorithms", "tensorflow", "pytorch", "pandas", "numpy", "agile",
  "system design", "oop", "unit testing", "ci/cd"
];

const STOP_WORDS = new Set([
  "the", "and", "to", "of", "a", "in", "for", "is", "on", "that", "by",
  "this", "with", "i", "you", "it", "not", "or", "be", "are", "from",
  "at", "as", "your", "all", "have", "new", "more", "an", "was", "we",
  "will", "can", "our", "using", "experience", "role", "work", "skills"
]);

let extractedResumeText = "";
let latestReport = null;

// Scroll Reveal Observer for smooth entrance transitions
const revealObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
      }
    });
  },
  { threshold: 0.12 }
);

document.querySelectorAll(".reveal").forEach((el) => revealObserver.observe(el));

// Live word count for Job Description
const jdInputEl = document.getElementById("jdInput");
jdInputEl.addEventListener("input", () => {
  const words = jdInputEl.value.trim().split(/\s+/).filter(Boolean);
  document.getElementById("jdWordCount").textContent = words.length;
});

// Drag and Drop support on Upload Box
const dropZone = document.getElementById("dropZone");
const fileInput = document.getElementById("resumeFile");

["dragenter", "dragover"].forEach((evt) => {
  dropZone.addEventListener(evt, (e) => {
    e.preventDefault();
    dropZone.classList.add("drag-over");
  });
});

["dragleave", "drop"].forEach((evt) => {
  dropZone.addEventListener(evt, (e) => {
    e.preventDefault();
    dropZone.classList.remove("drag-over");
  });
});

dropZone.addEventListener("drop", async (e) => {
  const file = e.dataTransfer.files[0];
  if (file) await handleFileSelection(file);
});

fileInput.addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (file) await handleFileSelection(file);
});

async function handleFileSelection(file) {
  hideError();
  document.getElementById("fileNameDisplay").textContent = `📄 Selected: ${file.name}`;
  try {
    extractedResumeText = await ResumeParser.extractText(file);
  } catch (err) {
    extractedResumeText = "";
    showError(err.message);
  }
}

// OOP Class 1: ResumeParser
class ResumeParser {
  static async extractText(file) {
    const maxBytes = 5 * 1024 * 1024;
    if (file.size > maxBytes) {
      throw new Error("File exceeds the 5 MB limit. Please upload a smaller file.");
    }

    const name = file.name.toLowerCase();
    if (name.endsWith(".txt")) {
      const text = await file.text();
      return this.cleanText(text);
    } else if (name.endsWith(".pdf")) {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      let fullText = "";
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        fullText += content.items.map((item) => item.str).join(" ") + "\n";
      }
      return this.cleanText(fullText);
    } else {
      throw new Error("Unsupported file format. Please upload a .PDF or .TXT resume.");
    }
  }

  static cleanText(text) {
    const cleaned = text.replace(/\s+/g, " ").trim();
    if (!cleaned) {
      throw new Error("No readable text found. The file may be empty or a scanned image PDF.");
    }
    return cleaned;
  }
}

// OOP Class 2: AnalysisEngine
class AnalysisEngine {
  static extractSkills(text) {
    const lower = text.toLowerCase();
    const found = new Set();
    for (const skill of SKILL_TAXONOMY) {
      const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(`\\b${escaped}\\b`, "i");
      if (regex.test(lower)) {
        found.add(skill);
      }
    }
    return found;
  }

  static computeCosineSimilarity(textA, textB) {
    const tokenize = (str) =>
      str
        .toLowerCase()
        .replace(/[^a-z0-9+#.\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length > 1 && !STOP_WORDS.has(w));

    const tokensA = tokenize(textA);
    const tokensB = tokenize(textB);
    if (!tokensA.length || !tokensB.length) return 0;

    const freqA = {};
    const freqB = {};
    const vocab = new Set([...tokensA, ...tokensB]);

    tokensA.forEach((t) => (freqA[t] = (freqA[t] || 0) + 1));
    tokensB.forEach((t) => (freqB[t] = (freqB[t] || 0) + 1));

    let dot = 0, magA = 0, magB = 0;
    vocab.forEach((word) => {
      const a = freqA[word] || 0;
      const b = freqB[word] || 0;
      dot += a * b;
      magA += a * a;
      magB += b * b;
    });

    const denom = Math.sqrt(magA) * Math.sqrt(magB);
    return denom === 0 ? 0 : Math.round((dot / denom) * 100);
  }

  static evaluate(resumeText, jdText) {
    const resumeSkills = this.extractSkills(resumeText);
    const jdSkills = this.extractSkills(jdText);

    const matched = [...jdSkills].filter((s) => resumeSkills.has(s)).sort();
    const missing = [...jdSkills].filter((s) => !resumeSkills.has(s)).sort();

    const skillScore = jdSkills.size > 0
      ? Math.round((matched.length / jdSkills.size) * 100)
      : 100;

    const similarityScore = this.computeCosineSimilarity(resumeText, jdText);
    const overallScore = Math.round(skillScore * 0.6 + similarityScore * 0.4);
    const resumeWordCount = resumeText.split(/\s+/).filter(Boolean).length;

    const recommendations = [];
    if (missing.length > 0) {
      recommendations.push(
        `Add projects, coursework, or measurable achievements demonstrating missing skills: ${missing.join(", ")}.`
      );
    }
    if (similarityScore < 45) {
      recommendations.push(
        "Mirror key domain terminology and action verbs from the job description in your summary and project bullet points."
      );
    }
    if (resumeWordCount < 80) {
      recommendations.push(
        "Expand project descriptions with problem statements, architecture choices, and quantitative outcomes."
      );
    }
    if (overallScore >= 75) {
      recommendations.push(
        "Strong candidate alignment! Highlight concrete performance metrics (e.g., accuracy %, latency reduction) to stand out further."
      );
    } else {
      recommendations.push(
        "Prioritize the most critical technical tools from the job posting near the top of your Skills section."
      );
    }

    return {
      overallScore,
      skillScore,
      similarityScore,
      resumeWordCount,
      matchedSkills: matched,
      missingSkills: missing,
      recommendations
    };
  }
}

// Smooth number count-up animation for score display
function animateScoreCounter(element, targetValue) {
  let current = 0;
  const step = Math.max(1, Math.ceil(targetValue / 30));
  const timer = setInterval(() => {
    current += step;
    if (current >= targetValue) {
      current = targetValue;
      clearInterval(timer);
    }
    element.textContent = `${current}%`;
  }, 20);
}

function runAnalysis() {
  hideError();
  const jdText = jdInputEl.value.trim();

  if (!extractedResumeText) {
    showError("Please upload a valid .PDF or .TXT resume (or click 'Load Sample Resume & JD').");
    return;
  }
  if (!jdText) {
    showError("Please enter a target Job Description before running analysis.");
    return;
  }

  latestReport = AnalysisEngine.evaluate(extractedResumeText, jdText);
  renderResults(latestReport);
}

function renderResults(report) {
  const resultsEl = document.getElementById("resultsSection");
  resultsEl.style.display = "block";

  animateScoreCounter(document.getElementById("overallScoreText"), report.overallScore);

  const ringColor =
    report.overallScore >= 75 ? "#10b981" : report.overallScore >= 50 ? "#38bdf8" : "#f59e0b";
  document.getElementById("scoreCircle").style.background =
    `conic-gradient(${ringColor} ${report.overallScore}%, var(--ring-track) ${report.overallScore}%)`;

  const verdictEl = document.getElementById("verdictBadge");
  if (report.overallScore >= 75) {
    verdictEl.textContent = "Strong Match";
    verdictEl.style.background = "rgba(16, 185, 129, 0.18)";
    verdictEl.style.color = "#6ee7b7";
  } else if (report.overallScore >= 50) {
    verdictEl.textContent = "Moderate Match";
    verdictEl.style.background = "rgba(56, 189, 248, 0.18)";
    verdictEl.style.color = "#38bdf8";
  } else {
    verdictEl.textContent = "Needs Tailoring";
    verdictEl.style.background = "rgba(245, 158, 11, 0.18)";
    verdictEl.style.color = "#fcd34d";
  }

  document.getElementById("skillScoreText").textContent = `${report.skillScore}%`;
  document.getElementById("skillBar").style.width = `${report.skillScore}%`;

  document.getElementById("simScoreText").textContent = `${report.similarityScore}%`;
  document.getElementById("simBar").style.width = `${report.similarityScore}%`;

  document.getElementById("resumeWordStat").textContent = report.resumeWordCount;
  document.getElementById("matchedCountStat").textContent = report.matchedSkills.length;
  document.getElementById("missingCountStat").textContent = report.missingSkills.length;

  const matchedEl = document.getElementById("matchedSkillsContainer");
  matchedEl.innerHTML = report.matchedSkills.length
    ? report.matchedSkills.map((s) => `<span class="tag tag-match">${s}</span>`).join("")
    : `<span style="color: var(--text-muted); font-size: 0.9rem;">No direct taxonomy matches found.</span>`;

  const missingEl = document.getElementById("missingSkillsContainer");
  missingEl.innerHTML = report.missingSkills.length
    ? report.missingSkills.map((s) => `<span class="tag tag-miss">${s}</span>`).join("")
    : `<span style="color: #6ee7b7; font-size: 0.9rem;">All required skills matched!</span>`;

  const tipsEl = document.getElementById("recommendationsList");
  tipsEl.innerHTML = report.recommendations.map((tip) => `<li>${tip}</li>`).join("");

  resultsEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function loadSampleData() {
  hideError();
  extractedResumeText =
    "B.Tech Computer Science and Engineering student experienced in Python, Java, Data Structures, Algorithms, SQL, Git, HTML, CSS, JavaScript, and OOP. Designed and implemented an AI Resume Analyser using NLP, cosine similarity, and machine learning pipelines alongside a full-stack Library Management System.";
  document.getElementById("fileNameDisplay").textContent = "📄 Loaded: Sample_Candidate_Resume.pdf";
  jdInputEl.value =
    "We are seeking a Software Engineering Intern proficient in Python, Data Structures, Algorithms, SQL, REST API, Docker, Git, Unit Testing, and Machine Learning fundamentals to build scalable backend services.";
  jdInputEl.dispatchEvent(new Event("input"));
}

function quickDemo() {
  loadSampleData();
  document.getElementById("analyser").scrollIntoView({ behavior: "smooth" });
  setTimeout(runAnalysis, 450);
}

function downloadReport() {
  if (!latestReport) return;
  const content = [
    "AI RESUME ANALYSER - CANDIDATE EVALUATION REPORT",
    "================================================",
    `Overall Match Score : ${latestReport.overallScore}%`,
    `Skill Match Score   : ${latestReport.skillScore}%`,
    `Semantic Similarity : ${latestReport.similarityScore}%`,
    `Resume Word Count   : ${latestReport.resumeWordCount}`,
    "",
    `Matched Skills      : ${latestReport.matchedSkills.join(", ") || "None"}`,
    `Missing Skills      : ${latestReport.missingSkills.join(", ") || "None"}`,
    "",
    "Actionable Recommendations:",
    ...latestReport.recommendations.map((r, i) => `${i + 1}. ${r}`)
  ].join("\n");

  const blob = new Blob([content], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "AI_Resume_Analysis_Report.txt";
  a.click();
  URL.revokeObjectURL(url);
}

function showError(msg) {
  const el = document.getElementById("errorAlert");
  el.textContent = `⚠️ ${msg}`;
  el.style.display = "block";
}

function hideError() {
  document.getElementById("errorAlert").style.display = "none";
}

function resetForm() {
  extractedResumeText = "";
  latestReport = null;
  fileInput.value = "";
  document.getElementById("fileNameDisplay").textContent = "";
  jdInputEl.value = "";
  document.getElementById("jdWordCount").textContent = "0";
  document.getElementById("resultsSection").style.display = "none";
  hideError();
}


/* ===== Enhancements v2 ===== */
window.addEventListener("load", () => setTimeout(() => document.getElementById("loader").classList.add("hide"), 500));
const navbar = document.querySelector(".navbar"), toTop = document.getElementById("toTop"), progress = document.getElementById("progress");
const navLinks = [...document.querySelectorAll(".nav-links a")];
window.addEventListener("scroll", () => {
  const h = document.documentElement;
  progress.style.width = (h.scrollTop / (h.scrollHeight - h.clientHeight)) * 100 + "%";
  navbar.classList.toggle("scrolled", h.scrollTop > 40);
  toTop.classList.toggle("show", h.scrollTop > 600);
  let current = "";
  navLinks.forEach((a) => { const s = document.querySelector(a.hash); if (s && s.getBoundingClientRect().top < 200) current = a.hash; });
  navLinks.forEach((a) => a.classList.toggle("active", a.hash === current));
}, { passive: true });
toTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

const glow = document.getElementById("cursorGlow");
window.addEventListener("pointermove", (e) => { glow.style.left = e.clientX + "px"; glow.style.top = e.clientY + "px"; });

const phrases = ["AI Precision", "ATS Insight", "Smart Scoring", "Clear Feedback"];
const rotator = document.getElementById("rotator");
let pi = 0;
setInterval(() => {
  rotator.classList.add("swap");
  setTimeout(() => { pi = (pi + 1) % phrases.length; rotator.textContent = phrases[pi]; rotator.classList.remove("swap"); }, 350);
}, 2800);

const countObs = new IntersectionObserver((entries) => {
  entries.forEach((en) => {
    if (!en.isIntersecting) return;
    const el = en.target, target = +el.dataset.count;
    let n = 0; const step = Math.max(1, Math.ceil(target / 40));
    const t = setInterval(() => { n = Math.min(target, n + step); el.textContent = n; if (n >= target) clearInterval(t); }, 35);
    countObs.unobserve(el);
  });
}, { threshold: 0.6 });
document.querySelectorAll("[data-count]").forEach((el) => countObs.observe(el));

if (matchMedia("(hover:hover)").matches) {
  document.querySelectorAll(".feature-card,.tip-card,.testi,.pipeline-step").forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      card.style.transition = "transform .1s";
      card.style.transform = `perspective(700px) rotateX(${-y * 8}deg) rotateY(${x * 8}deg) translateY(-6px)`;
    });
    card.addEventListener("pointerleave", () => { card.style.transition = "transform .4s"; card.style.transform = ""; });
  });
}

document.querySelectorAll(".faq-q").forEach((btn) => btn.addEventListener("click", () => {
  const item = btn.parentElement, ans = item.querySelector(".faq-a"), open = item.classList.toggle("open");
  ans.style.maxHeight = open ? ans.scrollHeight + "px" : 0;
}));

document.addEventListener("click", (e) => {
  const b = e.target.closest(".btn-primary,.btn-secondary,.btn-glass,.btn-outline");
  if (!b) return;
  const r = b.getBoundingClientRect(), s = Math.max(r.width, r.height), d = document.createElement("span");
  d.className = "ripple"; d.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px`;
  b.appendChild(d); setTimeout(() => d.remove(), 600);
});

new MutationObserver(() => {
  document.querySelectorAll("#matchedSkillsContainer .tag,#missingSkillsContainer .tag").forEach((t, i) => t.style.animationDelay = i * 60 + "ms");
  document.querySelectorAll("#recommendationsList li").forEach((t, i) => t.style.animationDelay = i * 120 + "ms");
}).observe(document.getElementById("resultsSection"), { childList: true, subtree: true });


/* ===== v3: theme, accent, confetti ===== */
const root = document.documentElement;
function setTheme(t) {
  root.classList.add("theme-anim"); root.dataset.theme = t;
  try { localStorage.setItem("rp-theme", t); } catch (e) {}
  setTimeout(() => root.classList.remove("theme-anim"), 700);
}
document.getElementById("themeToggle").addEventListener("click", () => setTheme(root.dataset.theme === "light" ? "dark" : "light"));
function setAccent(a) {
  root.classList.add("theme-anim");
  a === "ocean" ? root.removeAttribute("data-accent") : (root.dataset.accent = a);
  try { localStorage.setItem("rp-accent", a); } catch (e) {}
  document.querySelectorAll(".dot").forEach((d) => d.classList.toggle("on", d.dataset.accent === a));
  setTimeout(() => root.classList.remove("theme-anim"), 700);
}
document.querySelectorAll(".dot").forEach((d) => d.addEventListener("click", () => setAccent(d.dataset.accent)));
document.querySelector(`.dot[data-accent="${root.dataset.accent || "ocean"}"]`).classList.add("on");

function confetti() {
  const colors = ["#38bdf8", "#818cf8", "#c084fc", "#10b981", "#fbbf24", "#f472b6"];
  for (let i = 0; i < 70; i++) {
    const p = document.createElement("i");
    p.className = "confetti";
    p.style.cssText = `left:${Math.random() * 100}vw;background:${colors[i % 6]};--dx:${(Math.random() - 0.5) * 240}px;--r:${Math.random() * 720}deg;animation-duration:${1.8 + Math.random() * 1.6}s;animation-delay:${Math.random() * 0.3}s`;
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 3800);
  }
}
const _runAnalysis = runAnalysis;
runAnalysis = function () { _runAnalysis(); if (latestReport && latestReport.overallScore >= 75) confetti(); };
