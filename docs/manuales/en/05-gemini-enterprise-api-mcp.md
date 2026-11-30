# Manual 05: Gemini Enterprise, OpenAPI 3.0, Remote MCP & A2A Integration Guide

Welcome to the **Official Agentic Integration Manual** for **SkillsBoost Executive & LXP Suite**. This guide walks step by step through connecting the platform as a Tool, **Model Context Protocol (MCP)** server, or **Agent2Agent (A2A)** specialist inside **Google Cloud Gemini Enterprise** (formerly *Google Agentspace*), **Vertex AI Agent Builder**, **Google Agent Development Kit (ADK)**, and **Gemini CLI**.

---

## 1. Architecture: Why Connect This Gateway Instead of Raw Google Skills API v2?

Connecting an LLM agent directly to `https://www.skills.google/api/v2` is impractical for interactive chat because the upstream reporting API returns multi-thousand-row paginated logs that take minutes to fetch and overflow model context windows.

Exposing **SkillsBoost Executive & LXP Suite** as your agentic middleware provides four key advantages:

1. **Sub-Millisecond, LLM-Compacted Payloads (`< 4 KB`)**: Pre-aggregated in-memory indexes backed by **BigQuery (`skillsboost_analytics`)** return clean executive JSON tailored for reasoning models.
2. **Three Simultaneous Open Standards**:
   - **OpenAPI 3.0.3 Tooling (`GET /openapi.json?lang=en` + `/api/v1/agent/*`)**: Native standard for Actions / Extensions in **Gemini Enterprise** and **Vertex AI Agent Builder**.
   - **Remote MCP Server (`POST /mcp` — Streamable HTTP JSON-RPC 2.0 `2025-03-26`)**: Zero-glue automatic discovery of all 10 tools in **Gemini Enterprise**, **Google ADK (`MCPToolset`)**, and **Gemini CLI**.
   - **Google A2A Protocol (`GET /.well-known/agent.json?lang=en` + `POST /api/v1/a2a`)**: Enables multi-agent orchestrators to delegate natural-language talent questions directly to the built-in Cloud Talent Advisor.
3. **Least-Privilege Scopes (`analytics:read` vs. `skills:write`)**: Issue read-only keys to general executive agents and restrict `skills:write` to administrative agents with *Human-in-the-Loop* confirmation.
4. **Zero Exposure of Master Contract Secrets**: Agents authenticate with revocable `sbk_...` tokens hashed with `SHA-256` and never see your organization's `SKILLS_SECRET_KEY`.

---

## 2. Issuing & Governing Agent API Keys (`sbk_...`)

1. Open the web portal and navigate to **Executive & AI → `API & Gemini Enterprise` (`#api`)**.
2. Under **Agent API Key Management**:
   - Enter a descriptive label (e.g., `HR Gemini Enterprise Agent`).
   - **`analytics:read`** is enabled by default (KPIs, teams, talent finder, license utilization, activity logs, compliance).
   - Check **`skills:write`** **only** if this agent should generate AI curricula, push cohorts to Google Skills, or bulk-assign/revoke licenses.
3. Click **Generate API Key (`sbk_...`)** and copy the secret immediately. Only its irreversible `SHA-256` digest is stored; click the trash icon (**Revoke**) anytime to invalidate a key instantaneously without restarting Cloud Run.
4. **Optional Static Key via Secret Manager**: Set `AGENT_API_KEY` in Cloud Run to allow a corporate master token alongside UI-managed keys.

Send the key on any agentic request using either header:
```http
Authorization: Bearer sbk_your_generated_key_here
```
or:
```http
X-API-Key: sbk_your_generated_key_here
```

---

## 3. Step-by-Step: Connect in Google Cloud Gemini Enterprise via OpenAPI 3.0

### Step 1: Download the English OpenAPI 3.0.3 Specification
In the **`API & Gemini Enterprise` (`#api`)** tab (while in `EN` mode), click **Download `openapi.json`** or fetch:
```text
https://skillsboost-dashboard-xxxx.us-central1.run.app/openapi.json?lang=en
```

### Step 2: Register the OpenAPI Tool in Gemini Enterprise
1. In **Google Cloud Console**, open **Gemini Enterprise → Agents → Create Agent** (or open an existing agent → **Tools / Actions → Add Tool → OpenAPI**).
2. Name the tool `SkillsBoost Talent & LXP Connector` and upload `openapi.json`.
3. Under **Authentication**, choose **API Key / Bearer Token** (backed by Secret Manager) → Header `Authorization: Bearer sbk_...` (or `X-API-Key`).
4. **Enable Human-in-the-Loop Confirmation for Write Operations**:
   - Locate the 3 mutating `POST` operations requiring `skills:write`:
     - `generate_ai_learning_path` (`POST /api/v1/agent/curricula/generate`)
     - `deploy_cohort_to_google_skills` (`POST /api/v1/agent/cohorts/deploy`)
     - `manage_team_licenses_bulk` (`POST /api/v1/agent/licenses/bulk`)
   - Check **"Require user confirmation before execution"** on all three so Gemini Enterprise displays an approval card before creating cohorts or modifying live seats.

---

## 4. Step-by-Step: Connect via Remote MCP Server (`/mcp`)

### 4.1 Direct MCP Connection in Gemini Enterprise
1. Select **Add Tool → Model Context Protocol (MCP) Server**.
2. Configure:
   - **Transport**: `Streamable HTTP`
   - **Server URL**: `https://skillsboost-dashboard-xxxx.us-central1.run.app/mcp?lang=en`
   - **Headers**: `Authorization: Bearer sbk_your_key_here`
3. Note: Keys with `analytics:read` automatically discover the **7 read tools**, while keys with `skills:write` discover all **10 tools**.

### 4.2 Google Agent Development Kit (Python ADK)

```python
from google.adk.agents import LlmAgent
from google.adk.tools.mcp_tool.mcp_toolset import MCPToolset, StreamableHTTPConnectionParams

SKILLS_MCP_URL = "https://skillsboost-dashboard-xxxx.us-central1.run.app/mcp?lang=en"
SKILLS_API_KEY = "sbk_replace_with_your_key"

skills_tools = MCPToolset(
    connection_params=StreamableHTTPConnectionParams(
        url=SKILLS_MCP_URL,
        headers={"Authorization": f"Bearer {SKILLS_API_KEY}"},
    )
)

root_agent = LlmAgent(
    model="gemini-2.5-flash",
    name="cloud_talent_copilot",
    instruction=(
        "You are the Executive Cloud Talent & Certifications Copilot. "
        "Always ground metrics using SkillsBoost MCP tools before answering. "
        "Request explicit confirmation before deploying cohorts or modifying licenses."
    ),
    tools=[skills_tools],
)
```

### 4.3 Gemini CLI (`~/.gemini/settings.json`)

```json
{
  "mcpServers": {
    "skillsboost-lxp": {
      "httpUrl": "https://skillsboost-dashboard-xxxx.us-central1.run.app/mcp?lang=en",
      "headers": {
        "Authorization": "Bearer sbk_replace_with_your_key"
      }
    }
  }
}
```

---

## 5. Cloud Run Identity-Aware Proxy (`--iap`) Considerations

When `skillsboost-dashboard` is protected by **Cloud Run IAP (`--iap`)**:
1. Grant the **Agent Service Account** the IAM role **`IAP-secured Web App User` (`roles/iap.httpsResourceAccessor`)** on the `skillsboost-dashboard` Cloud Run service:
   ```bash
   gcloud run services add-iam-policy-binding skillsboost-dashboard \
     --project="your-gcp-project" \
     --region="us-central1" \
     --member="serviceAccount:enterprise-agent@your-gcp-project.iam.gserviceaccount.com" \
     --role="roles/iap.httpsResourceAccessor"
   ```
2. Configure OIDC / Service Account authentication in Gemini Enterprise to traverse IAP, and pass `X-API-Key: sbk_...` to enforce application-level `analytics:read` / `skills:write` scopes.

---

## 6. Complete 10-Tool Catalog & Recommended System Instructions

| Tool (`MCP` / `operationId`) | REST Endpoint | Required Scope | Purpose |
| :--- | :--- | :--- | :--- |
| `get_organization_kpis` | `GET /api/v1/agent/kpis` | `analytics:read` | Executive snapshot: hours, pass rate, unused seats, skill gaps, and OKRs. |
| `list_teams_and_benchmarks` | `GET /api/v1/agent/teams` | `analytics:read` | Team adoption, average hours, and composite efficiency score (`0-100`). |
| `search_cloud_talent_and_vouchers` | `GET /api/v1/agent/talent` | `analytics:read` | Verified internal *Cloud Champions* by skill and exam voucher candidates. |
| `get_member_learning_profile` | `GET /api/v1/agent/members/{email}` | `analytics:read` | Individual learner transcript and AI certification readiness profile. |
| `get_curriculum_cohort_compliance` | `GET /api/v1/agent/compliance` | `analytics:read` | Automated completion % across AI learning paths and cohorts. |
| `query_learning_activities` | `GET /api/v1/agent/activities` | `analytics:read` | Filtered recent courses/labs with direct Google Skills *deep-links*. |
| `ask_skills_intelligence_advisor` | `POST /api/v1/agent/ask` | `analytics:read` | Natural-language strategic query to the Gemini Cloud Talent Advisor. |
| `generate_ai_learning_path` | `POST /api/v1/agent/curricula/generate` | `skills:write` | Generates and saves a weekly AI learning path from the official catalog. |
| `deploy_cohort_to_google_skills` | `POST /api/v1/agent/cohorts/deploy` | `skills:write` | Creates/updates a Google Skills cohort with deep-links, invites emails, and assigns seats. |
| `manage_team_licenses_bulk` | `POST /api/v1/agent/licenses/bulk` | `skills:write` | Bulk-assigns (`assign`) or reclaims (`remove`) Google Skills seats. |

### Recommended Agent System Instructions

```text
You are the Corporate Cloud Learning & Talent Advisor connected to SkillsBoost Executive & LXP Suite.
Operating rules:
1. Always ground executive metrics by calling `get_organization_kpis`, `list_teams_and_benchmarks`, or `get_curriculum_cohort_compliance` first. Never fabricate numbers or course titles.
2. When asked for internal SMEs or exam-ready certification candidates, call `search_cloud_talent_and_vouchers`.
3. Before invoking write operations (`deploy_cohort_to_google_skills`, `manage_team_licenses_bulk`, or `generate_ai_learning_path`), summarize the target cohort name, email list, and seat count, and request explicit user confirmation.
```
