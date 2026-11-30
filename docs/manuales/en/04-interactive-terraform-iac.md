# Manual 04: Interactive Terraform & Infrastructure-as-Code (IaC) Guide

Step-by-step guide to provision the complete **Google Cloud Run + BigQuery + Cloud Run Sync Job + Cloud Scheduler + Secret Manager + Artifact Registry** stack using the interactive wizard or standard Terraform CLI.

---

## 1. Option A: Guided Interactive Wizard (`deploy:wizard`)

Run the interactive deployment assistant from the project root:

```bash
# Live guided deployment
npm run deploy:wizard

# Dry-run preview (generates terraform/terraform.tfvars without touching cloud resources)
npm run deploy:wizard -- --dry-run
```

The wizard validates `gcloud` authentication, enables required Google Cloud APIs (`run`, `bigquery`, `aiplatform`, `secretmanager`, `cloudscheduler`, `artifactregistry`, `cloudbuild`), builds the container image, and applies Terraform automatically.

---

## 2. Option B: Standard Terraform CLI (`terraform/`)

```bash
cd terraform
cp terraform.tfvars.example terraform.tfvars
# Edit terraform.tfvars with your project_id, region, and organization slug
terraform init
terraform plan
terraform apply
```

### Key Terraform Variables (`terraform/variables.tf`)

| Variable | Default | Description |
| :--- | :--- | :--- |
| `project_id` | *(Required)* | Target Google Cloud Project ID. |
| `region` | `"us-central1"` | Primary region for Cloud Run, Cloud Build, and Artifact Registry. |
| `bq_dataset_id` | `"skillsboost_analytics"` | BigQuery Data Warehouse dataset name. |
| `contracted_licenses` | `500` | Concurrent annual Google Skills seat pool. |
| `gemini_model` | `"gemini-2.5-flash"` | Vertex AI Gemini model identifier. |
| `sync_cron_schedule` | `"0 3 * * *"` | Nightly Cloud Scheduler cron expression (`03:00` daily). |
| `enable_iap` | `true` | Protects the Cloud Run web service behind Identity-Aware Proxy. |

---

## 3. Safe Teardown & State Management

- Recommended: Configure a remote GCS backend (`backend "gcs"`) in `terraform/main.tf` for team collaboration and CI/CD pipelines.
- Note that `bigquery_dataset` includes deletion protection by default so historical learning records are never accidentally dropped during infrastructure updates.
