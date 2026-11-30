# Manual 02: Cloud Run Administration, Security & Operations Guide

Operational guide for Cloud Architects, DevOps/SRE engineers, and Google Skills contract administrators managing **SkillsBoost Executive & LXP Suite** on Google Cloud.

---

## 1. Environment Variables & Secret Manager Configuration

| Variable | Recommended Value in Production | Purpose |
| :--- | :--- | :--- |
| `APP_ENV` | `cloud` | Enables cloud runtime badges and production behavior. |
| `STORAGE_BACKEND` | `bigquery` *(or `gcs` / `local`)* | Selects the primary persistence engine (`skillsboost_analytics`). |
| `GCP_PROJECT_ID` | `your-gcp-project` | Target Google Cloud project for BigQuery and Vertex AI. |
| `BQ_DATASET_ID` | `skillsboost_analytics` | Partitioned BigQuery dataset storing synced records, OKRs, and curricula. |
| `GOOGLE_GENAI_USE_VERTEXAI` | `true` | Authenticates Gemini via Cloud Run Service Account (ADC) with zero API keys. |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Default generative model for executive analytics and curriculum generation. |
| `SKILLS_ACCESS_KEY` | *(Secret Manager)* | Google Skills API v2 `AK_...` public identifier. |
| `SKILLS_SECRET_KEY` | *(Secret Manager)* | Google Skills API v2 `SK_...` signing key (never exposed to browser). |
| `SKILLS_ORGANIZATION_SLUG` | `your-org-slug` | Organization slug in `https://www.skills.google/organization/{slug}`. |
| `SKILLS_CONTRACTED_LICENSES` | `500` *(or your pool size)* | Annual concurrent seat cap used for ROI and adoption funnel metrics. |
| `LOCK_SETTINGS_IN_CLOUD` | `true` | Locks credential inputs in the web UI while keeping them managed via Secret Manager. |
| `AGENT_API_KEY` | *(Optional Secret Manager)* | Static master API key for Gemini Enterprise / ADK agents (`analytics:read` + `skills:write`). |

---

## 2. Defense-in-Depth Security Layers

1. **Identity-Aware Proxy (`--iap`) on Cloud Run**:
   - Restricts web access to authorized Google Workspace identities (`roles/iap.httpsResourceAccessor`) before traffic reaches the container.
2. **HTTP Basic Auth Fallback (`DASHBOARD_ACCESS_PASSWORD`)**:
   - Optional secondary password gate for non-IAP deployments. Agentic routes (`/api/v1/*`, `/mcp`, `/openapi.json`, `/.well-known/agent.json`) automatically bypass browser Basic Auth and enforce cryptographic `SHA-256` Agent API Keys instead.
3. **Least-Privilege Service Accounts**:
   - Dedicated runtime Service Account with `roles/bigquery.dataEditor`, `roles/bigquery.jobUser`, `roles/aiplatform.user`, and `roles/secretmanager.secretAccessor`.

---

## 3. Automated Nightly Sync (Cloud Run Job + Cloud Scheduler)

For enterprise organizations with thousands of historical records:
- **Cloud Run Job (`skillsboost-sync-job`)** runs `npm run sync:job` (`tsx scripts/run-sync-job.ts`) with an extended timeout (`3600s`), streaming pages from Google Skills API v2 directly into BigQuery via idempotent `MERGE` statements.
- Upon completion, if `CLOUD_RUN_WEB_URL` and `INTERNAL_SYNC_TOKEN` are set, the job triggers `POST /api/internal/reload-cache` so the web service refreshes its in-memory analytics cache with zero downtime.

---

## 4. Health Checks & Troubleshooting

- **Liveness / Readiness Probe**: `GET /healthz` returns `200 OK` with active storage backend, record counts, and last sync timestamp.
- **401 / 403 on Google Skills Sync**: Verify in the **API Keys** modal (`Test Connection`) that `SKILLS_ACCESS_KEY`, `SKILLS_SECRET_KEY`, and `SKILLS_ORGANIZATION_SLUG` match the values issued in your Google Skills organization settings.
- **Vertex AI 404 / Permission Denied**: Confirm the Vertex AI API (`aiplatform.googleapis.com`) is enabled in `GCP_PROJECT_ID` and the Cloud Run runtime Service Account holds `roles/aiplatform.user`.
