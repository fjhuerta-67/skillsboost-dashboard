import { CatalogItem, Team, Member, LearningActivity } from '../types';

export const MOCK_CATALOG: CatalogItem[] = [
  // AI & Machine Learning
  {
    content_id: 'gcp-genai-gemini-fundamentals',
    content_type: 'Course',
    name: 'Introduction to Generative AI & Gemini Architecture',
    description: 'Learn the fundamentals of generative models, multimodal understanding, and Google Gemini architecture.',
    duration: 90,
    level: 'introductory',
    available_locales: ['English', 'Spanish', 'Japanese'],
    url: 'https://www.skills.google/course_templates/101',
    category: 'AI & Machine Learning',
  },
  {
    content_id: 'gcp-prompt-engineering-agentic',
    content_type: 'Lab',
    name: 'Hands-on: Prompt Engineering & Agentic Workflows with Gemini API',
    description: 'Build reasoning agents with function calling, structured outputs, and grounding.',
    duration: 60,
    level: 'intermediate',
    available_locales: ['English'],
    url: 'https://www.skills.google/focuses/202?parent=catalog',
    category: 'AI & Machine Learning',
  },
  {
    content_id: 'gcp-vertex-ai-pipelines',
    content_type: 'Course',
    name: 'Production MLOps with Vertex AI Pipelines',
    description: 'End-to-end model training, registry, continuous deployment, and evaluation.',
    duration: 120,
    level: 'advanced',
    available_locales: ['English'],
    url: 'https://www.skills.google/course_templates/303',
    category: 'AI & Machine Learning',
  },
  {
    content_id: 'gcp-vertex-rag-vector-search',
    content_type: 'Lab',
    name: 'Lab: Grounded Enterprise RAG with Vertex AI Vector Search',
    description: 'Index enterprise documents, generate embeddings, and deploy low-latency grounded search.',
    duration: 60,
    level: 'intermediate',
    available_locales: ['English', 'Spanish'],
    url: 'https://www.skills.google/focuses/304?parent=catalog',
    category: 'AI & Machine Learning',
  },
  {
    content_id: 'gcp-adk-multiagent-lab',
    content_type: 'Lab',
    name: 'Lab: Building Multi-Agent Systems with Google ADK & MCP',
    description: 'Orchestrate tool-using agents with Model Context Protocol and Vertex AI Agent Engine.',
    duration: 75,
    level: 'advanced',
    available_locales: ['English'],
    url: 'https://www.skills.google/focuses/305?parent=catalog',
    category: 'AI & Machine Learning',
  },
  {
    content_id: 'gcp-genai-evaluation-safety',
    content_type: 'Lab',
    name: 'Lab: Evaluating & Guardrailing GenAI Models in Vertex AI',
    description: 'Measure groundedness, latency, and safety filters with Vertex AI GenAI Evaluation Service.',
    duration: 45,
    level: 'advanced',
    available_locales: ['English'],
    url: 'https://www.skills.google/focuses/306?parent=catalog',
    category: 'AI & Machine Learning',
  },

  // Containers & Kubernetes
  {
    content_id: 'gcp-gke-foundations',
    content_type: 'Course',
    name: 'Architecting with Google Kubernetes Engine (GKE)',
    description: 'Deploy, scale, and manage microservices on GKE Autopilot and Standard clusters.',
    duration: 120,
    level: 'intermediate',
    available_locales: ['English', 'Spanish'],
    url: 'https://www.skills.google/course_templates/404',
    category: 'Containers & Kubernetes',
  },
  {
    content_id: 'gcp-cloud-run-microservices',
    content_type: 'Lab',
    name: 'Containerized Microservices on Cloud Run & Eventarc',
    description: 'Build serverless APIs with autoscaling to zero, traffic splitting, and event triggers.',
    duration: 60,
    level: 'intermediate',
    available_locales: ['English'],
    url: 'https://www.skills.google/focuses/505?parent=catalog',
    category: 'Containers & Kubernetes',
  },
  {
    content_id: 'gcp-docker-artifact-registry',
    content_type: 'Lab',
    name: 'Lab: Containerizing Workloads with Artifact Registry & Cloud Build',
    description: 'Build, scan, and publish secure container images to Artifact Registry.',
    duration: 45,
    level: 'introductory',
    available_locales: ['English', 'Spanish'],
    url: 'https://www.skills.google/focuses/506?parent=catalog',
    category: 'Containers & Kubernetes',
  },
  {
    content_id: 'gcp-gke-autopilot-autoscaling',
    content_type: 'Lab',
    name: 'Lab: Pod Autoscaling & Workload Identity on GKE Autopilot',
    description: 'Configure Horizontal Pod Autoscaling and keyless IAM access with Workload Identity.',
    duration: 60,
    level: 'advanced',
    available_locales: ['English'],
    url: 'https://www.skills.google/focuses/507?parent=catalog',
    category: 'Containers & Kubernetes',
  },
  {
    content_id: 'gcp-service-mesh-networking',
    content_type: 'Course',
    name: 'Kubernetes Networking, Ingress & Cloud Service Mesh',
    description: 'Zero-trust mTLS traffic routing, Gateway API, and multi-cluster resilience.',
    duration: 90,
    level: 'advanced',
    available_locales: ['English'],
    url: 'https://www.skills.google/course_templates/508',
    category: 'Containers & Kubernetes',
  },

  // Data & Analytics
  {
    content_id: 'gcp-bigquery-lakehouse',
    content_type: 'Course',
    name: 'Modern Data Warehousing & Lakehouse with BigQuery',
    description: 'Petabyte-scale querying, partitioning, clustering, and BigLake Iceberg federated catalogs.',
    duration: 120,
    level: 'intermediate',
    available_locales: ['English', 'Spanish'],
    url: 'https://www.skills.google/course_templates/606',
    category: 'Data & Analytics',
  },
  {
    content_id: 'gcp-bigquery-ml-lab',
    content_type: 'Lab',
    name: 'Lab: In-Database Machine Learning with BigQuery ML',
    description: 'Train classification, forecasting, and text embeddings directly using SQL.',
    duration: 60,
    level: 'intermediate',
    available_locales: ['English'],
    url: 'https://www.skills.google/focuses/707?parent=catalog',
    category: 'Data & Analytics',
  },
  {
    content_id: 'gcp-bigquery-foundations-lab',
    content_type: 'Lab',
    name: 'Lab: Exploring & Partitioning Analytical Datasets in BigQuery',
    description: 'Optimize SQL query performance and cost controls using partitioned and clustered tables.',
    duration: 45,
    level: 'introductory',
    available_locales: ['English', 'Spanish'],
    url: 'https://www.skills.google/focuses/708?parent=catalog',
    category: 'Data & Analytics',
  },
  {
    content_id: 'gcp-dataflow-streaming-pipelines',
    content_type: 'Course',
    name: 'Real-Time Streaming Analytics with Pub/Sub & Dataflow',
    description: 'Build fault-tolerant streaming ETL pipelines with Apache Beam and Dataflow.',
    duration: 90,
    level: 'intermediate',
    available_locales: ['English'],
    url: 'https://www.skills.google/course_templates/709',
    category: 'Data & Analytics',
  },
  {
    content_id: 'gcp-looker-semantic-bi',
    content_type: 'Lab',
    name: 'Lab: Executive BI Dashboards & Governance with Looker',
    description: 'Model governed metrics and build interactive executive scorecards over BigQuery.',
    duration: 60,
    level: 'introductory',
    available_locales: ['English', 'Spanish'],
    url: 'https://www.skills.google/focuses/710?parent=catalog',
    category: 'Data & Analytics',
  },
  {
    content_id: 'gcp-dataform-elt-governance',
    content_type: 'Lab',
    name: 'Lab: Declarative SQL Pipelines & Data Quality with Dataform',
    description: 'Version-control SQLX transformations, assertions, and lineage in BigQuery.',
    duration: 60,
    level: 'advanced',
    available_locales: ['English'],
    url: 'https://www.skills.google/focuses/711?parent=catalog',
    category: 'Data & Analytics',
  },

  // Cloud Security & IAM
  {
    content_id: 'gcp-security-iam-kms',
    content_type: 'Course',
    name: 'Hardening Security: IAM, Workload Identity, and Cloud KMS',
    description: 'Zero Trust architecture, least privilege access, audit logging, and encryption at rest.',
    duration: 90,
    level: 'advanced',
    available_locales: ['English'],
    url: 'https://www.skills.google/course_templates/808',
    category: 'Cloud Security & IAM',
  },
  {
    content_id: 'gcp-iam-least-privilege-lab',
    content_type: 'Lab',
    name: 'Lab: Configuring Least-Privilege IAM & Service Accounts',
    description: 'Audit permissions, custom roles, and IAM policy bindings without service account keys.',
    duration: 45,
    level: 'introductory',
    available_locales: ['English', 'Spanish'],
    url: 'https://www.skills.google/focuses/809?parent=catalog',
    category: 'Cloud Security & IAM',
  },
  {
    content_id: 'gcp-vpc-service-controls-lab',
    content_type: 'Lab',
    name: 'Lab: Data Exfiltration Prevention with VPC Service Controls',
    description: 'Establish security perimeters around BigQuery, Cloud Storage, and Vertex AI.',
    duration: 60,
    level: 'advanced',
    available_locales: ['English'],
    url: 'https://www.skills.google/focuses/810?parent=catalog',
    category: 'Cloud Security & IAM',
  },
  {
    content_id: 'gcp-scc-cloud-armor',
    content_type: 'Course',
    name: 'Threat Detection with Security Command Center & Cloud Armor',
    description: 'Continuous posture management, WAF rules, and automated vulnerability remediation.',
    duration: 90,
    level: 'intermediate',
    available_locales: ['English'],
    url: 'https://www.skills.google/course_templates/811',
    category: 'Cloud Security & IAM',
  },

  // DevOps & SRE
  {
    content_id: 'gcp-devops-sre-observability',
    content_type: 'Course',
    name: 'Site Reliability Engineering (SRE): SLOs and Cloud Monitoring',
    description: 'Define meaningful Service Level Objectives, error budgets, and synthetic alerting.',
    duration: 90,
    level: 'intermediate',
    available_locales: ['English', 'Spanish'],
    url: 'https://www.skills.google/course_templates/909',
    category: 'DevOps & SRE',
  },
  {
    content_id: 'gcp-terraform-iac',
    content_type: 'Lab',
    name: 'Lab: Infrastructure as Code with Terraform and Cloud Foundation',
    description: 'Automate multi-tier VPCs, firewall rules, and compute instances with Terraform state in GCS.',
    duration: 60,
    level: 'intermediate',
    available_locales: ['English'],
    url: 'https://www.skills.google/focuses/1010?parent=catalog',
    category: 'DevOps & SRE',
  },
  {
    content_id: 'gcp-cicd-cloud-deploy-lab',
    content_type: 'Lab',
    name: 'Lab: Progressive Delivery Pipelines with Cloud Build & Cloud Deploy',
    description: 'Automate canary rollouts, approvals, and instant rollbacks for Cloud Run and GKE.',
    duration: 60,
    level: 'advanced',
    available_locales: ['English'],
    url: 'https://www.skills.google/focuses/1011?parent=catalog',
    category: 'DevOps & SRE',
  },
  {
    content_id: 'gcp-logging-trace-debugging',
    content_type: 'Lab',
    name: 'Lab: Distributed Tracing & Log Analytics in Cloud Operations',
    description: 'Diagnose latency bottlenecks across microservices using Cloud Trace and Log Explorer.',
    duration: 45,
    level: 'introductory',
    available_locales: ['English', 'Spanish'],
    url: 'https://www.skills.google/focuses/1012?parent=catalog',
    category: 'DevOps & SRE',
  },

  // Cloud Infrastructure
  {
    content_id: 'gcp-core-infra-foundations',
    content_type: 'Course',
    name: 'Google Cloud Core Infrastructure: Compute, Storage & VPC',
    description: 'Essential architecture foundations across Compute Engine, Cloud Storage, and global VPC networking.',
    duration: 90,
    level: 'introductory',
    available_locales: ['English', 'Spanish'],
    url: 'https://www.skills.google/course_templates/1101',
    category: 'Cloud Infrastructure',
  },
  {
    content_id: 'gcp-hybrid-vpc-load-balancing',
    content_type: 'Lab',
    name: 'Lab: Global Load Balancing & Hybrid VPC Connectivity',
    description: 'Configure global HTTPS load balancers, Cloud NAT, and private service connect.',
    duration: 60,
    level: 'intermediate',
    available_locales: ['English'],
    url: 'https://www.skills.google/focuses/1102?parent=catalog',
    category: 'Cloud Infrastructure',
  },
  {
    content_id: 'gcp-finops-cost-optimization',
    content_type: 'Course',
    name: 'Cloud FinOps, Committed Use Discounts & Architecture Sizing',
    description: 'Optimize cloud unit economics with billing exports, rightsizing, and resilient HA patterns.',
    duration: 75,
    level: 'intermediate',
    available_locales: ['English', 'Spanish'],
    url: 'https://www.skills.google/course_templates/1103',
    category: 'Cloud Infrastructure',
  },
  {
    content_id: 'gcp-pro-architect-cert-prep',
    content_type: 'Path',
    name: 'Professional Cloud Architect Certification Journey',
    description: 'Comprehensive preparation path for the Google Cloud Professional Cloud Architect certification.',
    duration: 480,
    level: 'advanced',
    available_locales: ['English'],
    url: 'https://www.skills.google/paths/11',
    category: 'Cloud Infrastructure',
  },
  {
    content_id: 'gcp-cert-pro-cloud-developer',
    content_type: 'Certification',
    name: 'Google Cloud Certified Professional Cloud Developer Exam Assessment',
    description: 'Official assessment and practice exam for Professional Cloud Developer.',
    duration: 90,
    level: 'advanced',
    available_locales: ['English'],
    url: 'https://www.skills.google/course_templates/1212',
    category: 'Cloud Infrastructure',
  },
];

export const MOCK_TEAMS: Team[] = [
  {
    name: 'Cloud Solutions & Architecture',
    slug: 'cloud-architecture',
    description: 'Designing resilient enterprise cloud architectures and multi-region migrations.',
    active: true,
  },
  {
    name: 'Data & AI Engineering',
    slug: 'data-ai-engineering',
    description: 'Building generative AI agents, data pipelines, and analytics lakes.',
    active: true,
  },
  {
    name: 'Cybersecurity & Governance',
    slug: 'security-compliance',
    description: 'Zero Trust enforcement, vulnerability posture management, and IAM hardening.',
    active: true,
  },
  {
    name: 'Platform & Site Reliability (SRE)',
    slug: 'devops-sre',
    description: 'Infrastructure automation, Kubernetes fleet operations, and reliability engineering.',
    active: true,
  },
  {
    name: 'Modern App Development',
    slug: 'app-development',
    description: 'Building microservices, mobile backends, and modern customer portals.',
    active: true,
  },
];

export const MOCK_MEMBERS: Member[] = [
  // Cloud Solutions & Architecture
  { first_name: 'Elena', last_name: 'Rostova', email: 'elena.rostova@company.com', status: 'active', team_slug: 'cloud-architecture', team_name: 'Cloud Solutions & Architecture' },
  { first_name: 'Carlos', last_name: 'Mendez', email: 'carlos.mendez@company.com', status: 'active', team_slug: 'cloud-architecture', team_name: 'Cloud Solutions & Architecture' },
  { first_name: 'Sarah', last_name: 'Jenkins', email: 'sarah.jenkins@company.com', status: 'active', team_slug: 'cloud-architecture', team_name: 'Cloud Solutions & Architecture' },
  { first_name: 'Hiroshi', last_name: 'Tanaka', email: 'hiroshi.tanaka@company.com', status: 'active', team_slug: 'cloud-architecture', team_name: 'Cloud Solutions & Architecture' },

  // Data & AI Engineering
  { first_name: 'Amina', last_name: 'Al-Mansoor', email: 'amina.mansoor@company.com', status: 'active', team_slug: 'data-ai-engineering', team_name: 'Data & AI Engineering' },
  { first_name: 'Mateo', last_name: 'Silva', email: 'mateo.silva@company.com', status: 'active', team_slug: 'data-ai-engineering', team_name: 'Data & AI Engineering' },
  { first_name: 'Priya', last_name: 'Sharma', email: 'priya.sharma@company.com', status: 'active', team_slug: 'data-ai-engineering', team_name: 'Data & AI Engineering' },
  { first_name: 'Liam', last_name: 'O\'Connor', email: 'liam.oconnor@company.com', status: 'active', team_slug: 'data-ai-engineering', team_name: 'Data & AI Engineering' },
  { first_name: 'Wei', last_name: 'Chen', email: 'wei.chen@company.com', status: 'active', team_slug: 'data-ai-engineering', team_name: 'Data & AI Engineering' },

  // Cybersecurity & Governance
  { first_name: 'Marcus', last_name: 'Vance', email: 'marcus.vance@company.com', status: 'active', team_slug: 'security-compliance', team_name: 'Cybersecurity & Governance' },
  { first_name: 'Olga', last_name: 'Petrova', email: 'olga.petrova@company.com', status: 'active', team_slug: 'security-compliance', team_name: 'Cybersecurity & Governance' },
  { first_name: 'Devon', last_name: 'Brooks', email: 'devon.brooks@company.com', status: 'active', team_slug: 'security-compliance', team_name: 'Cybersecurity & Governance' },

  // Platform & SRE
  { first_name: 'Kenji', last_name: 'Sato', email: 'kenji.sato@company.com', status: 'active', team_slug: 'devops-sre', team_name: 'Platform & Site Reliability (SRE)' },
  { first_name: 'Fatima', last_name: 'Zahra', email: 'fatima.zahra@company.com', status: 'active', team_slug: 'devops-sre', team_name: 'Platform & Site Reliability (SRE)' },
  { first_name: 'Alex', last_name: 'Novak', email: 'alex.novak@company.com', status: 'active', team_slug: 'devops-sre', team_name: 'Platform & Site Reliability (SRE)' },
  { first_name: 'Chloe', last_name: 'Dupont', email: 'chloe.dupont@company.com', status: 'active', team_slug: 'devops-sre', team_name: 'Platform & Site Reliability (SRE)' },

  // Modern App Development
  { first_name: 'Lucas', last_name: 'Gomez', email: 'lucas.gomez@company.com', status: 'active', team_slug: 'app-development', team_name: 'Modern App Development' },
  { first_name: 'Ananya', last_name: 'Iyer', email: 'ananya.iyer@company.com', status: 'active', team_slug: 'app-development', team_name: 'Modern App Development' },
  { first_name: 'Jordan', last_name: 'Lee', email: 'jordan.lee@company.com', status: 'active', team_slug: 'app-development', team_name: 'Modern App Development' },
];

/**
 * Generate synthetic realistic activities over the past 90 days
 */
export function generateMockActivities(): LearningActivity[] {
  const activities: LearningActivity[] = [];
  const now = new Date('2026-11-17T12:00:00Z').getTime();
  const dayMs = 24 * 60 * 60 * 1000;

  // Curated activity patterns matching team specializations
  const memberActivityProfiles: Record<string, { courses: string[]; completionsMultiplier: number }> = {
    'amina.mansoor@company.com': {
      courses: ['gcp-genai-gemini-fundamentals', 'gcp-prompt-engineering-agentic', 'gcp-vertex-ai-pipelines', 'gcp-bigquery-ml-lab', 'gcp-bigquery-lakehouse'],
      completionsMultiplier: 2.2,
    },
    'priya.sharma@company.com': {
      courses: ['gcp-bigquery-lakehouse', 'gcp-bigquery-ml-lab', 'gcp-vertex-ai-pipelines', 'gcp-genai-gemini-fundamentals'],
      completionsMultiplier: 1.8,
    },
    'elena.rostova@company.com': {
      courses: ['gcp-pro-architect-cert-prep', 'gcp-gke-foundations', 'gcp-security-iam-kms', 'gcp-cloud-run-microservices'],
      completionsMultiplier: 2.0,
    },
    'kenji.sato@company.com': {
      courses: ['gcp-gke-foundations', 'gcp-terraform-iac', 'gcp-devops-sre-observability', 'gcp-cloud-run-microservices'],
      completionsMultiplier: 1.9,
    },
    'marcus.vance@company.com': {
      courses: ['gcp-security-iam-kms', 'gcp-gke-foundations', 'gcp-terraform-iac'],
      completionsMultiplier: 1.5,
    },
    'lucas.gomez@company.com': {
      courses: ['gcp-cloud-run-microservices', 'gcp-prompt-engineering-agentic', 'gcp-cert-pro-cloud-developer'],
      completionsMultiplier: 1.4,
    },
  };

  let idCounter = 1000;

  for (const member of MOCK_MEMBERS) {
    const profile = memberActivityProfiles[member.email] || {
      courses: MOCK_CATALOG.map((c) => c.content_id),
      completionsMultiplier: 1.0,
    };

    const count = Math.floor((3 + Math.random() * 5) * profile.completionsMultiplier);

    for (let i = 0; i < count; i++) {
      const courseId = profile.courses[i % profile.courses.length];
      const catalogItem = MOCK_CATALOG.find((c) => c.content_id === courseId) || MOCK_CATALOG[0];

      // Stagger activities across past 90 days
      const daysAgo = Math.floor(Math.random() * 85) + 1;
      const startDate = new Date(now - daysAgo * dayMs - Math.random() * 10000000);
      const isCompleted = Math.random() > 0.12; // 88% completion rate
      const isPassed = isCompleted ? (Math.random() > 0.08 ? 'true' : 'false') : 'false';
      const durationMinutes = catalogItem.duration ? Math.round(catalogItem.duration * (0.8 + Math.random() * 0.4)) : 60;
      const completedDate = new Date(startDate.getTime() + durationMinutes * 60 * 1000);

      const maxScore = catalogItem.content_type === 'Lab' || catalogItem.content_type === 'Exam' ? '100.0' : '1.0';
      const givenScore = isPassed === 'true'
        ? (maxScore === '100.0' ? (80 + Math.floor(Math.random() * 21)).toFixed(1) : '1.0')
        : (maxScore === '100.0' ? (30 + Math.floor(Math.random() * 40)).toFixed(1) : '0.0');

      activities.push({
        id: `act-${idCounter++}`,
        Member: member.email,
        Activity: catalogItem.name,
        'Activity Type': catalogItem.content_type,
        Passed: isPassed,
        'Given Score': givenScore,
        'Maximum Score': maxScore,
        'Date started': startDate.toISOString().replace('T', ' ').substring(0, 19) + ' UTC',
        'Date completed': isCompleted ? completedDate.toISOString().replace('T', ' ').substring(0, 19) + ' UTC' : '',
        'Content ID': catalogItem.content_id,
        'Learning time (minutes)': isCompleted ? durationMinutes : Math.floor(durationMinutes * 0.3),
        'Content Url': catalogItem.url,
        category: catalogItem.category,
        team_slug: member.team_slug,
        team_name: member.team_name,
        memberName: `${member.first_name} ${member.last_name}`,
      });
    }
  }

  // Sort chronologically desc
  return activities.sort((a, b) => new Date(b['Date started']).getTime() - new Date(a['Date started']).getTime());
}
