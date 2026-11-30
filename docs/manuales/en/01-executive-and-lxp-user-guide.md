# Manual 01: Executive, Analytics & LXP User Guide

Welcome to the **Official User Guide** for **Google Skills for Organizations Dashboard**. This manual explains how to leverage all **18 strategic modules** to maximize training contract ROI, operate cohorts live on Google Skills API v2, accelerate official Google Cloud certifications, and connect **Gemini Enterprise** agents.

---

## 1. Global Navigation & Top Status Bar

### 1.1 Header Indicators & Controls
- **Environment Badge (`Cloud Run • BigQuery`)**: Confirms the portal is running on Google Cloud Run backed by your corporate BigQuery Data Warehouse.
- **AI Engine Badge (`Vertex AI Gemini` / `Google Gemini`)**: Displays the active generative model powering talent assessments, AI learning paths, and executive chat.
- **Data Mode (`Live API` vs. `Demo Data`)**:
  - **Live API (Green)**: Displays real records synced from your Google Skills organization.
  - **Demo Data (Amber)**: Displays realistic synthetic data for walkthroughs or testing without touching live records.
- **Language Toggle (`🌐 EN | ES`)**: Switches the entire interface, charts, AI outputs, CSV exports, and manuals between **English** and **Spanish** instantaneously (`0 ms`) and remembers your choice. You can also share direct links with `?lang=en` or `?lang=es`.
- **`Manuals` Button**: Opens this searchable Documentation Center with one-click Markdown (`.md`) download.
- **`API Keys` Button**: Configures Google Skills API v2 credentials and your **Annual Contracted License Pool**. When `LOCK_SETTINGS_IN_CLOUD=true`, API secrets remain locked in Google Secret Manager.
- **`Sync` Button**: Triggers a live synchronization against Google Skills API v2 with real-time progress updates.

---

## 2. Block 1: Analytics Modules (Tabs 1–7)

### Module 1: Executive Overview (`#overall`)
- **Core KPI Cards**: Activities Started & Passed, Global Pass Rate (`Passed === "true"`), Total Learning Hours & Average Hours per Learner, Current-Year Active Learners vs. Unused Seats, and Official **Skill Badges**.
- **Interactive Leaderboards & Charts**: Click any learner in *Top Performers* to jump directly into their individual transcript and AI Readiness Profile.

### Module 2: Activity Tracking & Compliance (`#tracking`)
- **Recent Activity Log**: Filter courses and hands-on labs by team, accreditation status (*Passed*, *In Progress*, *Failed*), content type, domain, and date range, complete with 14-day velocity charts, direct **Open ↗** links to Google Skills, and filtered CSV export.
- **Assigned Path Compliance**: Automatically cross-references every AI curriculum against actual synced completions per cohort member (`Completed >= 80%`, `In Progress`, `Not Started`).

### Module 3: Adoption & Licenses — ROI (`#adoption`)
- Separates **Current Contract Year Utilization** from **Multi-Year Historical Invitations** (accounting for rotated seats).
- Classifies every seat into **Active** (`<= 30` days), **At Risk** (`> 30` days inactive), **Prior Cohort** (active in prior years, `0` modules this year), or **Unused** (`0` all-time minutes — top priority for seat reclamation).

### Module 4: Teams & Profiles (`#teams`)
- Groups unassigned organization-level seats under **`General Organization (Unassigned)`** so 100% of your license pool is visible.
- **Individual Drilldown & AI Assessment**: Generates maturity tier (*Initial, Intermediate, Advanced, Cloud Champion*), certification readiness score (`0–100`), and 3 tailored next-step modules from the catalog.

### Module 5: Executive Benchmarking (`#benchmarking`)
- Ranks teams fairly on a **Composite Efficiency Score (`0–100`)**: Active Participation (`40%`), Avg Hours per Member (`35%`), and Pass Rate (`25%`), plus a **High-Friction Lab Detector**.

### Module 6: Skill Matrix (`#matrix`)
- Cross-tabulates every team across the **6 Core Google Cloud Domains** (*Cloud Infrastructure, Data & Analytics, AI & Machine Learning, Cloud Security & IAM, Containers & Kubernetes, DevOps & SRE*) and highlights critical coverage gaps.

### Module 7: Learning Pulse (`#pulse`)
- Analyzes timestamps adjusted to `CORPORATE_UTC_OFFSET` to quantify learning during **Business Hours (Mon–Fri 08:00–19:00)** vs. **After-Hours** and **Weekends**, issuing automated policy recommendations (such as protected Friday learning blocks).

---

## 3. Block 2: Talent & Action — LXP Modules (Tabs 8–14)

- **Module 8 — Certifications (`#certifications`)**: Prioritizes **Voucher-Ready** vs. **Advanced Progress** candidates across official Google Cloud certification tracks.
- **Module 9 — AI Learning Paths (`#curriculum`)**: Generates week-by-week curricula grounded exclusively in real Google Skills catalog items, with one-click **"Push Cohort to Google Skills"** (creating/updating the team description with deep-links and bulk-activating seats).
- **Module 10 — Google Skills Admin (`#admin`)**: Bidirectional console over Google Skills API v2 to create official teams (`POST /teams`), edit descriptions (`PUT /teams/{slug}`), bulk-invite emails, and bulk-assign or revoke licenses.
- **Module 11 — Talent Finder (`#talent`)**: Search internal SMEs verified through passed hands-on labs (*Gold, Silver, Bronze*).
- **Module 12 — Nudge Campaigns (`#campaigns`)**: Drafts targeted Email or Google Chat outreach with Gemini for *Unused Licenses*, *At-Risk Learners*, *Voucher Candidates*, or *Cloud Champions*.
- **Module 13 — XP League & Badges (`#gamification`)**: Corporate leaderboard awarding XP for passed labs, completed courses, and `100%` scores.
- **Module 14 — Catalog (`#catalog`)**: Multi-facet search across all contracted courses, labs, paths, and exams.

---

## 4. Block 3: Executive & AI Modules (Tabs 15–18)

- **Module 15 — ROI Simulator (`#finance`)**: Models annual seat cost, exam voucher budget, and external training value equivalence.
- **Module 16 — OKRs & Reports (`#goals`)**: Quarterly OKR tracker (`Achieved`, `On Track`, `At Risk`, `Behind`), one-click **AI Monthly Executive Report**, and Excel-ready UTF-8 CSV exports.
- **Module 17 — Intelligence Chat (`#ai`)**: Natural-language executive advisor connected live to your organization metrics.
- **Module 18 — API & Gemini Enterprise (`#api`)**: Issue/revoke `sbk_...` (`SHA-256`) keys, download `openapi.json`, copy MCP & Python ADK snippets, and test endpoints in the Live Playground *(see Manual 05)*.

---

## 5. Official Calculation Glossary

- **Passed / Accredited Activity (`isSuccessfulCompletion`)**: In Google Skills API v2, abandoned or failed lab attempts also populate `Date completed` with `Passed = "false"`. For executive accuracy, an activity counts as **completed/passed strictly when `Passed === "true"`**.
- **Annual Activation Rate (`activationRate`)**: `(Unique learners with activity in the current year / Contracted license pool) × 100`.
