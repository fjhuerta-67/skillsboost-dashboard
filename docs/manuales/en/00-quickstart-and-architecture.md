# Google Skills for Organizations — Executive Analytics, Talent & Agentic AI Suite (v1.4)

Comprehensive enterprise platform for executive learning analytics, license ROI optimization, bidirectional operations on **Google Skills for Organizations API v2**, and agentic connectors for **Google Cloud Gemini Enterprise (`OpenAPI 3.0`, `MCP`, and `A2A`)** — engineered for both **Local Mode** and **Google Cloud Run + BigQuery Data Warehouse + Vertex AI (Gemini)**.

---

## Cloud-Native Architecture on Google Cloud

The solution implements a high-performance hybrid architecture governed by **Terraform**:

1. **Google BigQuery (`skillsboost_analytics`)**: Official *Source of Truth* with 8 monthly-partitioned and clustered tables, idempotent incremental deduplication (`MERGE`), historical license snapshots, and **4 ready-to-query SQL views for Looker Studio and Connected Sheets**.
2. **Google Cloud Run (Web Service + Agentic Gateway)**: Express + React 19 SPA with **18 interactive modules**, bilingual UI (**English `EN` / Spanish `ES`**), dynamic **OpenAPI 3.0.3 (`/openapi.json`)**, **Remote Model Context Protocol server (`POST /mcp`)**, and **Agent2Agent card (`/.well-known/agent.json`)**. Hydrates in-memory indexes from BigQuery at startup for sub-millisecond response times.
3. **Cloud Run Job + Cloud Scheduler**: Unattended background worker executing nightly syncs (up to 60 min for enterprise organizations with 500–2,000+ seats) without impacting web responsiveness.
4. **Vertex AI / Gemini + Secret Manager**: Weekly AI learning path design, individual certification readiness diagnostics, activation nudge campaigns, monthly board reports, and conversational intelligence authenticated via Service Account (ADC) with zero browser-exposed keys.

---

## Platform Map — 18 Active Modules

| Block | Module | Primary Purpose |
| :--- | :--- | :--- |
| **Analytics** | **1. Executive Overview (`#overall`)** | Global KPIs, learning hours, Skill Badges, top learners, and monthly velocity timeline. |
| **Analytics** | **2. Activity Tracking (`#tracking`)** | Filterable transactional log of courses/labs, 14-day velocity trends, and curriculum compliance auditing. |
| **Analytics** | **3. Adoption & Licenses (`#adoption`)** | Current-year contract funnel vs. all-time history, unused seats, and +30-day churn risk. |
| **Analytics** | **4. Teams & Profiles (`#teams`)** | Team-level KPIs, individual learner drilldown, and AI certification eligibility assessment. |
| **Analytics** | **5. Benchmarking (`#benchmarking`)** | Composite efficiency ranking (`0-100`) across teams and high-friction lab detection. |
| **Analytics** | **6. Skill Matrix (`#matrix`)** | Team × 6 Cloud Domains heatmap and automated critical skill gap detection. |
| **Analytics** | **7. Learning Pulse (`#pulse`)** | Business-hours vs. after-hours and weekend study habits (*Learning Pulse* heatmap). |
| **Talent & Action** | **8. Certifications (`#certifications`)** | Official certification track progress and *Voucher-Ready* candidate prioritization. |
| **Talent & Action** | **9. AI Learning Paths (`#curriculum`)** | Weekly AI curriculum builder, one-click cohort push to Google Skills, and *Deep-Link* kits. |
| **Talent & Action** | **10. Google Skills Admin (`#admin`)** | Create official teams, update descriptions, bulk-enroll learners, and assign/revoke seats in bulk. |
| **Talent & Action** | **11. Talent Finder (`#talent`)** | Internal directory of verified SMEs (*Gold, Silver, and Bronze Cloud Champions*). |
| **Talent & Action** | **12. Nudge Campaigns (`#campaigns`)** | Smart learner segmentation and AI-generated Email or Google Chat outreach copy. |
| **Talent & Action** | **13. XP League & Badges (`#gamification`)** | Corporate gamification, Hall of Fame, XP leaderboard, and milestone badges. |
| **Talent & Action** | **14. Catalog (`#catalog`)** | Searchable explorer of official courses, hands-on labs, learning paths, and exams. |
| **Executive & AI** | **15. ROI Simulator (`#finance`)** | Interactive financial modeling for license reclamation savings and voucher budgeting. |
| **Executive & AI** | **16. OKRs & Reports (`#goals`)** | Quarterly team OKRs, AI monthly executive board report, and UTF-8 CSV exports for Excel. |
| **Executive & AI** | **17. Intelligence Chat (`#ai`)** | Conversational executive advisor grounded in live organization metrics. |
| **Executive & AI** | **18. API & Gemini Enterprise (`#api`)** | Scoped `sbk_...` (`SHA-256`) keys, OpenAPI 3.0 spec, Remote MCP (`/mcp`), A2A card, and Live Playground. |

---

## Quickstart Commands

```bash
# Local development or instant Demo Mode
npm install
cp .env.example .env
npm run dev

# Guided Google Cloud deployment wizard (Terraform IaC)
npm run deploy:wizard

# BigQuery Data Warehouse initialization & sync utilities
GCP_PROJECT_ID="your-gcp-project" npm run data:init-bq
GCP_PROJECT_ID="your-gcp-project" npm run data:push-bq
GCP_PROJECT_ID="your-gcp-project" npm run data:pull-bq
```
