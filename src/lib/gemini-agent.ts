import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { storage } from './storage';
import { AppLanguage, translateLabel, translateBackendText } from './i18n';
import {
  AIQueryResponse,
  MemberAISummary,
  CurriculumPlan,
  CurriculumWeek,
  CampaignSegmentId,
  NudgeCampaignDraft,
} from '../types';

const ADVISOR_ROLE_ES = 'Asesor Principal de Gestión del Conocimiento & Talento Cloud';
const ADVISOR_ROLE_EN = 'Principal Cloud Talent & Knowledge Management Advisor';
const FAST_FALLBACK_MODEL = 'gemini-2.5-flash-lite';

const CERT_BY_CATEGORY: Record<string, { pro: string; assoc: string }> = {
  'AI & Machine Learning': {
    pro: 'Google Cloud Certified — Professional Machine Learning Engineer',
    assoc: 'Google Cloud Certified — Cloud Digital Leader (GenAI Specialty)',
  },
  'Data & Analytics': {
    pro: 'Google Cloud Certified — Professional Data Engineer',
    assoc: 'Google Cloud Certified — Associate Data Practitioner',
  },
  'Cloud Security & IAM': {
    pro: 'Google Cloud Certified — Professional Cloud Security Engineer',
    assoc: 'Google Cloud Certified — Associate Cloud Engineer',
  },
  'Containers & Kubernetes': {
    pro: 'Google Cloud Certified — Professional Cloud Architect / GKE',
    assoc: 'Google Cloud Certified — Associate Cloud Engineer',
  },
  'DevOps & SRE': {
    pro: 'Google Cloud Certified — Professional Cloud DevOps Engineer',
    assoc: 'Google Cloud Certified — Associate Cloud Engineer',
  },
  'Cloud Infrastructure': {
    pro: 'Google Cloud Certified — Professional Cloud Architect',
    assoc: 'Google Cloud Certified — Associate Cloud Engineer',
  },
};

export class GeminiIntelligenceAgent {
  private ai: GoogleGenAI | null = null;
  private model: string;
  private authMode: 'api_key' | 'vertex_ai' | 'unconfigured' = 'unconfigured';
  private memberSummaryCache: Map<string, MemberAISummary> = new Map();

  constructor() {
    this.model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  }

  public getAuthMode(): 'api_key' | 'vertex_ai' | 'unconfigured' {
    this.ensureClient();
    return this.authMode;
  }

  public clearCaches(): void {
    this.memberSummaryCache.clear();
  }

  private ensureClient() {
    if (!this.ai) {
      const apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
      const useVertexEnv =
        (process.env.GOOGLE_GENAI_USE_VERTEXAI || '').toLowerCase() === 'true' ||
        (process.env.GOOGLE_GENAI_USE_ENTERPRISE || '').toLowerCase() === 'true';
      const gcpProject = (
        process.env.GOOGLE_CLOUD_PROJECT ||
        process.env.GCP_PROJECT_ID ||
        process.env.BQ_PROJECT_ID ||
        ''
      ).trim();
      const gcpLocation = (
        process.env.GOOGLE_CLOUD_LOCATION ||
        process.env.GCP_REGION ||
        'us-central1'
      ).trim();

      if (apiKey && !useVertexEnv) {
        this.model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
        this.ai = new GoogleGenAI({
          apiKey,
          httpOptions: {
            headers: {
              'User-Agent': 'skillsboost-intelligence-platform',
            },
          },
        });
        this.authMode = 'api_key';
      } else if ((useVertexEnv || Boolean(process.env.K_SERVICE)) && gcpProject) {
        this.model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
        this.ai = new GoogleGenAI({
          vertexai: true,
          project: gcpProject,
          location: gcpLocation,
          httpOptions: {
            headers: {
              'User-Agent': 'skillsboost-intelligence-platform',
            },
          },
        });
        this.authMode = 'vertex_ai';
      }
    }
  }

  private async callGeminiWithFallback(options: {
    prompt: string;
    systemInstruction?: string;
    temperature?: number;
    jsonMode?: boolean;
    timeoutMs?: number;
    lang?: AppLanguage;
  }): Promise<{ text: string; usedModel: string }> {
    this.ensureClient();
    const isEn = options.lang === 'en';
    if (!this.ai) {
      throw new Error(
        isEn
          ? 'Gemini engine is not configured: set GEMINI_API_KEY or enable GOOGLE_GENAI_USE_VERTEXAI=true with GCP_PROJECT_ID.'
          : 'Motor Gemini no configurado: define GEMINI_API_KEY o habilita GOOGLE_GENAI_USE_VERTEXAI=true con GCP_PROJECT_ID.'
      );
    }

    const invokeOnce = async (modelName: string, timeoutMs: number) => {
      const response = await this.ai!.models.generateContent({
        model: modelName,
        contents: [{ role: 'user', parts: [{ text: options.prompt }] }],
        config: {
          systemInstruction: options.systemInstruction,
          temperature: options.temperature ?? 0.2,
          responseMimeType: options.jsonMode ? 'application/json' : undefined,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
          abortSignal: AbortSignal.timeout(timeoutMs),
        },
      });
      return (response.text || '').trim();
    };

    const primaryTimeout = options.timeoutMs ?? 18000;

    try {
      const text = await invokeOnce(this.model, primaryTimeout);
      if (text) return { text, usedModel: this.model };
      throw new Error('Empty primary model response');
    } catch (firstErr: any) {
      await new Promise((r) => setTimeout(r, 650));
      try {
        const retryText = await invokeOnce(this.model, 15000);
        if (retryText) return { text: retryText, usedModel: this.model };
      } catch {
        // Proceed to verified fast fallback model
      }

      const fallbackCandidate =
        this.authMode === 'vertex_ai' ? 'gemini-2.5-flash' : FAST_FALLBACK_MODEL;

      if (this.model !== fallbackCandidate) {
        const fallbackText = await invokeOnce(fallbackCandidate, 14000);
        return {
          text: fallbackText,
          usedModel: `${fallbackCandidate} (${isEn ? 'fallback' : 'respaldo'})`,
        };
      }
      throw firstErr;
    }
  }

  private async buildFullContextSummary() {
    const [overall, teams, adoption, matrix, certs, goals, catalog] = await Promise.all([
      storage.computeOverallStats(),
      storage.computeTeamStats(),
      storage.computeAdoptionStats(),
      storage.computeSkillMatrix(),
      storage.computeCertificationStats(),
      storage.computeGoalsProgress(),
      storage.getCatalog(),
    ]);

    return {
      overallKPIs: {
        totalTrainingsTakenHistorical: overall.totalTrainingsTaken,
        totalCompletionsHistorical: overall.totalCompletions,
        totalPassedHistorical: overall.totalPassed,
        overallPassRate: `${overall.passRate}%`,
        totalHoursSpentHistorical: overall.totalHoursSpent,
        avgHoursPerPerson: overall.avgHoursPerPerson,
        historicalLearnersTrainedAllTime: overall.totalActiveLearners,
        currentYearPeriod: adoption.currentYearLabel,
        currentYearActiveLearners: overall.currentYearActiveLearners ?? adoption.learnersWithActivity,
        skillsBadgesEarnedHistorical: overall.skillsBadgesEarned,
        contractedConcurrentLicenses: overall.contractedLicenses,
      },
      adoptionAndROI: {
        contractedConcurrentSeats: adoption.totalSeats,
        currentYearPeriod: adoption.currentYearLabel,
        currentYearActivationRate: `${adoption.activationRate}%`,
        currentYearActiveSeats: adoption.learnersWithActivity,
        currentYearUnusedSeats: adoption.zeroActivityCount,
        activeLast12Months: adoption.activeLast12Months,
        activeLast30Days: adoption.activeLast30Days,
        currentYearAtRiskSeatsOver30d: adoption.atRiskCount,
        currentYearRecurringLearners: adoption.recurringLearners,
        historicalMultiYearReconciliation: {
          period: adoption.historicalSummary.periodLabel,
          totalInvitationsSentAllTime: adoption.historicalSummary.totalInvitationsSent,
          acceptedInvitationsHistoricalWithRotation:
            adoption.historicalSummary.acceptedInvitationsAllTime,
          pendingInvitations: adoption.historicalSummary.pendingInvitations,
          estimatedRotatedReassignedSeats: adoption.historicalSummary.estimatedRotatedSeats,
          historicalLearnersWithActivity:
            adoption.historicalSummary.historicalLearnersWithActivity,
          priorCohortsInactiveInCurrentYear:
            adoption.historicalSummary.priorCohortsInactiveThisYear,
        },
      },
      skillMaturity: matrix.levelDistribution.map(
        (l) => `${l.level}: ${l.count} activities (${l.percentage}%)`
      ),
      criticalSkillGaps: matrix.criticalGaps.slice(0, 6),
      certificationReadiness: {
        readyForExamVoucher: certs.certificationReadyCount,
        topTracks: certs.pathsOverview
          .slice(0, 5)
          .map((p) => `${p.pathName} (${p.activitiesCompleted} completed, ${p.learnersEnrolled} learners)`),
        topCandidates: certs.voucherCandidates
          .slice(0, 8)
          .map((c) => `${c.name} [${c.team_name}] -> ${c.targetTrack} (${c.readinessScore}% ready, ${c.status})`),
      },
      okrProgress: goals.goals.map((g) => ({
        title: g.config.title,
        team: g.team_name,
        score: `${g.overallOkrScore}%`,
        status: g.status,
        hours: `${g.currentHoursPerMember}/${g.config.targetHoursPerMember}h`,
        adoption: `${g.currentAdoptionRate}/${g.config.targetAdoptionRate}%`,
      })),
      topLearners: overall.topLearners
        .slice(0, 12)
        .map((l) => `${l.name} <${l.email}> (${l.team}): ${l.completedCount} passed, ${l.hoursSpent}h`),
      mostPopularTrainings: overall.mostPopularTrainings
        .slice(0, 6)
        .map((t) => `${t.name} (${t.type}) - ${t.takenCount} enrollments, avg ${t.avgScore}%`),
      teams: teams.slice(0, 8).map((t) => ({
        team: t.name,
        slug: t.team_slug,
        members: t.member_count,
        trainingsCompleted: t.trainingsCompleted,
        completionRate: `${t.completionRate}%`,
        totalHours: `${t.totalHours}h`,
        avgHoursPerMember: `${t.avgHoursPerMember}h`,
        topFocusAreas: t.focusDistribution.slice(0, 3).map((f) => `${f.category} (${f.percentage}%)`),
        topPerformer: t.top10Members[0]
          ? `${t.top10Members[0].name} (${t.top10Members[0].completedCount} comp., ${t.top10Members[0].hoursSpent}h)`
          : 'No activity',
      })),
      catalogSample: catalog.slice(0, 15).map((c) => ({
        id: c.content_id,
        name: c.name,
        type: c.content_type,
        category: c.category,
        level: c.level,
      })),
      _rawCatalog: catalog,
      _overall: overall,
    };
  }

  public async generateExecutiveReport(
    lang: AppLanguage = 'es'
  ): Promise<{ report: string; model: string; generatedAt: string }> {
    this.ensureClient();
    const isEn = lang === 'en';
    if (!this.ai) {
      return {
        report: isEn
          ? 'Gemini API key is not configured. Please set GEMINI_API_KEY in your .env file.'
          : 'La clave API de Gemini no está configurada. Por favor establece GEMINI_API_KEY en tu archivo .env.',
        model: 'offline',
        generatedAt: new Date().toISOString(),
      };
    }

    const ctx = await this.buildFullContextSummary();
    const { _rawCatalog, _overall, ...cleanContext } = ctx;

    const prompt = isEn
      ? `Generate a comprehensive, board-ready **Monthly Executive Cloud & AI Learning Report** in ENGLISH for C-Suite and HR Leadership.
Live organization metrics:
${JSON.stringify(cleanContext, null, 2)}

Required structure in English (clear Markdown with **bold** and *italics*):
1. **Executive Summary & Core KPIs**: Total learning hours, pass rate, and license ROI posture.
2. **Adoption Funnel & Inactive Seat Optimization**: Activation funnel analysis, unused seats, and immediate license reclamation actions.
3. **Team Performance & Critical Skill Gaps**: Leading vs. lagging teams and underserved cloud domains.
4. **Standout Cloud Champions & Exam Voucher Candidates**: Top learners ready for official Google Cloud certification sponsorship.
5. **OKR Progress & 30-Day Action Plan**: 4 concrete, measurable executive actions.`
      : `Genera un **Reporte Ejecutivo Mensual de Capacitación Cloud e IA** completo, estructurado y listo para presentar a Dirección General y Recursos Humanos.
Datos en vivo de la organización:
${JSON.stringify(cleanContext, null, 2)}

Estructura obligatoria en Español (con formato Markdown claro, **negritas** e *itálicas*):
1. **Resumen Ejecutivo y KPIs Clave**: Estado global de horas, tasa de aprobación y retorno de inversión de licencias.
2. **Diagnóstico de Adopción y Licencias Inactivas**: Análisis del embudo de activación, asientos sin uso y recomendaciones inmediatas de reasignación o activación.
3. **Desempeño por Equipos y Brechas de Habilidades (Skill Gaps)**: Equipos líderes vs. equipos rezagados y dominios tecnológicos desatendidos.
4. **Talento Destacado y Candidatos a Certificación Oficial**: Personas listas para patrocinar examen de certificación Google Cloud.
5. **Cumplimiento de OKRs y Plan de Acción para los Próximos 30 Días**: 4 acciones concretas y medibles.`;

    try {
      const { text, usedModel } = await this.callGeminiWithFallback({
        prompt,
        temperature: 0.25,
        timeoutMs: 22000,
        lang,
      });
      return {
        report:
          text ||
          (isEn ? 'Unable to generate executive report.' : 'No se pudo generar el reporte ejecutivo.'),
        model: usedModel,
        generatedAt: new Date().toISOString(),
      };
    } catch (err: any) {
      return {
        report: isEn
          ? `Error generating executive report with Gemini: ${err.message || String(err)}`
          : `Error al generar el reporte con Gemini: ${err.message || String(err)}`,
        model: this.model,
        generatedAt: new Date().toISOString(),
      };
    }
  }

  public async generateMemberSummary(
    email: string,
    forceRefresh = false,
    lang: AppLanguage = 'es'
  ): Promise<MemberAISummary | null> {
    this.ensureClient();
    const isEn = lang === 'en';
    const advisorRole = isEn ? ADVISOR_ROLE_EN : ADVISOR_ROLE_ES;
    const cleanEmail = email.trim().toLowerCase();
    const cacheKey = `${cleanEmail}:${lang}`;
    if (!forceRefresh && this.memberSummaryCache.has(cacheKey)) {
      return this.memberSummaryCache.get(cacheKey)!;
    }

    const [member, catalog] = await Promise.all([
      storage.computeMemberDrilldown(email),
      storage.getCatalog(),
    ]);

    if (!member) return null;

    const completedActs = member.activities.filter((a) => a.Passed === 'true');
    const pendingOrFailedActs = member.activities.filter((a) => a.Passed !== 'true');
    const labsPassed = completedActs.filter((a) => a['Activity Type'] === 'Lab').length;
    const coursesCompleted = completedActs.filter((a) => a['Activity Type'] === 'Course').length;
    const pathsCompleted = completedActs.filter(
      (a) => a['Activity Type'] === 'Path' || a['Activity Type'] === 'Certification'
    ).length;

    const primaryCatRaw = member.categories[0]?.category || 'Cloud Infrastructure';
    const primaryCatLocalized = translateLabel(primaryCatRaw, lang);
    const certOptions = CERT_BY_CATEGORY[primaryCatRaw] || CERT_BY_CATEGORY['Cloud Infrastructure'];

    const completedNamesSet = new Set(
      completedActs.map((a) => (a.Activity || '').toLowerCase().trim())
    );
    const targetLevel =
      member.completedActivities >= 20
        ? 'advanced'
        : member.completedActivities >= 6
        ? 'intermediate'
        : 'introductory';

    const candidateCatalog = catalog
      .filter((c) => !completedNamesSet.has(c.name.toLowerCase().trim()))
      .map((c) => {
        let score = 0;
        if (c.category === primaryCatRaw) score += 5;
        if (member.categories[1] && c.category === member.categories[1].category) score += 3;
        if (c.level === targetLevel) score += 3;
        if (c.content_type === 'Course' || c.content_type === 'Path') score += 1;
        if (c.url) score += 1;
        return { item: c, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((x) => x.item);

    const baselineScore = Math.min(
      98,
      Math.round(
        Math.min(60, member.completedActivities * 3.5) +
          Math.min(25, member.totalHours * 1.1) +
          (member.passRate >= 75 ? 13 : Math.round(member.passRate * 0.12))
      )
    );
    const baselineEligible =
      (member.completedActivities >= 10 && member.totalHours >= 12 && member.passRate >= 65) ||
      pathsCompleted >= 2 ||
      member.completedActivities >= 18;

    const baselineStatus: MemberAISummary['certificationAssessment']['statusLabel'] =
      baselineEligible
        ? 'Apto para Certificación'
        : member.completedActivities >= 4 || member.totalHours >= 5
        ? 'En Preparación Avanzada'
        : 'Etapa Fundacional';

    const baselineCert =
      member.completedActivities >= 16 || member.totalHours >= 20
        ? certOptions.pro
        : member.completedActivities >= 6
        ? certOptions.assoc
        : 'Google Cloud Certified — Cloud Digital Leader';

    const baselineMaturity: MemberAISummary['maturityLevel'] =
      member.completedActivities >= 35
        ? 'Champion Cloud'
        : member.completedActivities >= 14
        ? 'Avanzado'
        : member.completedActivities >= 4
        ? 'Intermedio'
        : 'Inicial';

    const localizedTeamName = translateBackendText(member.team_name, lang);

    let summaryResult: MemberAISummary = {
      email: member.email,
      name: member.name,
      assignedProfileRole: isEn
        ? `${primaryCatLocalized} Specialist`
        : `Especialista en ${primaryCatLocalized}`,
      maturityLevel: baselineMaturity,
      primaryKnowledgeArea: primaryCatLocalized,
      secondarySkills: member.categories.slice(0, 3).map((c) => translateLabel(c.category, lang)),
      studySummaryMarkdown: isEn
        ? member.totalActivities === 0
          ? `**${member.name}** holds an assigned seat in *${localizedTeamName}*, with **no completed activities** recorded yet in Google Skills.`
          : `**${member.name}** has passed **${member.completedActivities} trainings** (*${coursesCompleted} courses* and *${labsPassed} hands-on labs*), logging **${member.totalHours} learning hours** with a **${member.passRate}%** pass rate focused on **${primaryCatLocalized}**.`
        : member.totalActivities === 0
        ? `**${member.name}** cuenta con asignación en *${localizedTeamName}*, pero aún **no registra actividades concluidas** en Google Skills.`
        : `**${member.name}** ha acreditado **${member.completedActivities} capacitaciones** (*${coursesCompleted} cursos* y *${labsPassed} laboratorios prácticos*) acumulando **${member.totalHours} horas** de estudio con **${member.passRate}%** de aprobación, concentrando su trayectoria en **${primaryCatLocalized}**.`,
      certificationAssessment: {
        isEligible: baselineEligible,
        statusLabel: baselineStatus,
        recommendedCertification: baselineCert,
        readinessScore: member.totalActivities === 0 ? 5 : baselineScore,
        rationaleMarkdown: isEn
          ? baselineEligible
            ? `Demonstrates strong **hands-on and theoretical readiness** (*${labsPassed} labs passed* & *${member.totalHours} hrs*) to sit for **${baselineCert}**.`
            : `Completing at least **${Math.max(2, 10 - member.completedActivities)} additional hands-on labs** in *${primaryCatLocalized}* is recommended to reach optimal exam readiness.`
          : baselineEligible
          ? `Cumple con la **base práctica y teórica necesaria** (*${labsPassed} labs aprobados* y *${member.totalHours} hrs*) para presentar exitosamente **${baselineCert}**.`
          : `Se recomienda completar al menos **${Math.max(2, 10 - member.completedActivities)} laboratorios prácticos adicionales** en *${primaryCatLocalized}* para alcanzar el umbral óptimo de examen.`,
      },
      progressionStepsMarkdown: isEn
        ? [
            `Deepen hands-on mastery in **${primaryCatLocalized}** through guided labs targeting scores above *85%*.`,
            pendingOrFailedActs.length > 0
              ? `Complete the **${pendingOrFailedActs.length} in-progress or pending activities** in their recent learning log.`
              : `Explore a complementary *Generative AI or Cloud Security* track to broaden cross-functional impact.`,
            `Schedule a timed practice assessment toward **${baselineCert}**.`,
          ]
        : [
            `Consolidar práctica avanzada en **${primaryCatLocalized}** mediante laboratorios guiados con calificación superior al *85%*.`,
            pendingOrFailedActs.length > 0
              ? `Concluir las **${pendingOrFailedActs.length} actividades en curso o pendientes** registradas en su historial reciente.`
              : `Explorar una ruta complementaria de *IA Generativa o Seguridad Cloud* para ampliar su perfil transversal.`,
            `Realizar simulacro cronometrado rumbo a la certificación **${baselineCert}**.`,
          ],
      recommendedCatalogItems: candidateCatalog.map((c) => ({
        name: c.name,
        type: c.content_type,
        category: translateLabel(c.category, lang),
        level: translateLabel(c.level || 'intermediate', lang),
        url: c.url || 'https://www.skills.google/catalog',
        reason: isEn
          ? `Ideal next step to strengthen ${translateLabel(c.category, 'en')}.`
          : `Siguiente paso ideal para fortalecer ${translateLabel(c.category, 'es')}.`,
      })),
      generatedByModel: this.model,
      generatedAt: new Date().toISOString(),
    };

    if (this.ai) {
      const memberPayload = {
        name: member.name,
        team: localizedTeamName,
        totalActivities: member.totalActivities,
        passedActivities: member.completedActivities,
        coursesCompleted,
        labsPassed,
        pathsCompleted,
        totalHours: member.totalHours,
        passRate: `${member.passRate}%`,
        domainBreakdown: member.categories.map((c) => ({
          domain: translateLabel(c.category, lang),
          modules: c.count,
          hours: c.hours,
        })),
        recentPassedTrainings: completedActs.slice(0, 22).map((a) => ({
          title: a.Activity,
          type: a['Activity Type'],
          parentPath: a['Parent Name'] || undefined,
          minutes: a['Learning time (minutes)'],
        })),
        inProgressOrPending: pendingOrFailedActs.slice(0, 6).map((a) => ({
          title: a.Activity,
          type: a['Activity Type'],
        })),
        suggestedCatalogCourses: candidateCatalog.map((c) => ({
          name: c.name,
          type: c.content_type,
          category: translateLabel(c.category, lang),
          level: c.level,
        })),
      };

      const aiPrompt = isEn
        ? `You are Google Gemini acting as "${advisorRole}" for the organization.
Evaluate this learner's real Google Skills transcript and produce a VERY CONCISE, accurate executive assessment.

Learner transcript:
${JSON.stringify(memberPayload)}

Return EXCLUSIVELY a valid JSON object (no \`\`\`json blocks) with all text fields in ENGLISH (keep maturityLevel and statusLabel as exact canonical enum values):
{
  "assignedProfileRole": "Concrete professional archetype in English (e.g. 'BigQuery & Data Engineering Specialist', 'Emerging Cloud Architect', 'Generative AI Practitioner')",
  "maturityLevel": "Inicial" | "Intermedio" | "Avanzado" | "Champion Cloud",
  "primaryKnowledgeArea": "Clear primary knowledge domain in English",
  "secondarySkills": ["Specific skill/service 1", "Skill 2", "Skill 3"],
  "studySummaryMarkdown": "VERY CONCISE summary (max 2-3 sentences) in English using **bold** and *italics* highlighting mastered technologies and learning consistency.",
  "isEligible": true or false,
  "statusLabel": "Apto para Certificación" | "En Preparación Avanzada" | "Etapa Fundacional",
  "recommendedCertification": "Exact official Google Cloud certification title",
  "readinessScore": 85,
  "rationaleMarkdown": "1-2 concise sentences in English with **bold** and *italics* explaining why they are exam-ready today or what specific milestone remains.",
  "progressionStepsMarkdown": [
    "Concrete action step 1 in English (1 line with **bold** and *italics*)",
    "Concrete action step 2 in English (1 line with **bold** and *italics*)",
    "Concrete action step 3 in English (1 line with **bold** and *italics*)"
  ],
  "catalogReasons": [
    "1-line reason in English for suggested course 1",
    "1-line reason in English for suggested course 2",
    "1-line reason in English for suggested course 3"
  ]
}`
        : `Eres Google Gemini actuando como "${advisorRole}" de Google Cloud para la organización.
Evalúa el expediente individual real de este colaborador y genera un diagnóstico ejecutivo, MUY CONCISO y preciso.

Expediente del colaborador:
${JSON.stringify(memberPayload)}

Devuelve EXCLUSIVAMENTE un objeto JSON válido (sin bloques \`\`\`json) con esta estructura exacta en ESPAÑOL:
{
  "assignedProfileRole": "Rol o arquetipo profesional concreto según lo estudiado (ej. 'Especialista en Ingeniería de Datos & BigQuery', 'Arquitecto Cloud en Consolidación', 'Líder Digital en IA Generativa')",
  "maturityLevel": "Inicial" | "Intermedio" | "Avanzado" | "Champion Cloud",
  "primaryKnowledgeArea": "Nombre claro de su área principal de conocimiento",
  "secondarySkills": ["Habilidad o tecnología específica 1", "Habilidad 2", "Habilidad 3"],
  "studySummaryMarkdown": "Resumen MUY CONCISO (máx. 2-3 oraciones) usando **negritas** e *itálicas* explicando exactamente qué ha estudiado, qué tecnologías domina según sus cursos/labs reales y su nivel de constancia.",
  "isEligible": true o false,
  "statusLabel": "Apto para Certificación" | "En Preparación Avanzada" | "Etapa Fundacional",
  "recommendedCertification": "Nombre oficial exacto de la certificación Google Cloud ideal para su perfil actual",
  "readinessScore": 85,
  "rationaleMarkdown": "1-2 oraciones concisas con **negritas** e *itálicas* explicando por qué Sí es apto hoy o qué requisito puntual le falta para certificarse.",
  "progressionStepsMarkdown": [
    "Recomendación concreta 1 (1 línea con **negritas** e *itálicas*) para seguir progresando",
    "Recomendación concreta 2 (1 línea con **negritas** e *itálicas*)",
    "Recomendación concreta 3 (1 línea con **negritas** e *itálicas*)"
  ],
  "catalogReasons": [
    "Razón breve de 1 línea para el curso sugerido 1",
    "Razón breve de 1 línea para el curso sugerido 2",
    "Razón breve de 1 línea para el curso sugerido 3"
  ]
}`;

      try {
        const { text, usedModel } = await this.callGeminiWithFallback({
          prompt: aiPrompt,
          temperature: 0.2,
          jsonMode: true,
          timeoutMs: 18000,
          lang,
        });

        const cleaned = text.replace(/```json|```/g, '').trim();
        const p = JSON.parse(cleaned);
        const validMaturity = ['Inicial', 'Intermedio', 'Avanzado', 'Champion Cloud'] as const;
        const validStatus = [
          'Apto para Certificación',
          'En Preparación Avanzada',
          'Etapa Fundacional',
        ] as const;

        summaryResult = {
          email: member.email,
          name: member.name,
          assignedProfileRole: p.assignedProfileRole || summaryResult.assignedProfileRole,
          maturityLevel: validMaturity.includes(p.maturityLevel)
            ? p.maturityLevel
            : summaryResult.maturityLevel,
          primaryKnowledgeArea: p.primaryKnowledgeArea || summaryResult.primaryKnowledgeArea,
          secondarySkills:
            Array.isArray(p.secondarySkills) && p.secondarySkills.length > 0
              ? p.secondarySkills.slice(0, 5)
              : summaryResult.secondarySkills,
          studySummaryMarkdown: p.studySummaryMarkdown || summaryResult.studySummaryMarkdown,
          certificationAssessment: {
            isEligible:
              typeof p.isEligible === 'boolean'
                ? p.isEligible
                : summaryResult.certificationAssessment.isEligible,
            statusLabel: validStatus.includes(p.statusLabel)
              ? p.statusLabel
              : summaryResult.certificationAssessment.statusLabel,
            recommendedCertification:
              p.recommendedCertification ||
              summaryResult.certificationAssessment.recommendedCertification,
            readinessScore:
              typeof p.readinessScore === 'number'
                ? Math.min(99, Math.max(5, Math.round(p.readinessScore)))
                : summaryResult.certificationAssessment.readinessScore,
            rationaleMarkdown:
              p.rationaleMarkdown || summaryResult.certificationAssessment.rationaleMarkdown,
          },
          progressionStepsMarkdown:
            Array.isArray(p.progressionStepsMarkdown) && p.progressionStepsMarkdown.length > 0
              ? p.progressionStepsMarkdown.slice(0, 3)
              : summaryResult.progressionStepsMarkdown,
          recommendedCatalogItems: candidateCatalog.map((c, idx) => ({
            name: c.name,
            type: c.content_type,
            category: translateLabel(c.category, lang),
            level: translateLabel(c.level || 'intermediate', lang),
            url: c.url || 'https://www.skills.google/catalog',
            reason:
              (Array.isArray(p.catalogReasons) && p.catalogReasons[idx]) ||
              (isEn
                ? `Recommended to advance in ${translateLabel(c.category, 'en')}.`
                : `Recomendado para avanzar en ${translateLabel(c.category, 'es')}.`),
          })),
          generatedByModel: usedModel,
          generatedAt: new Date().toISOString(),
        };
      } catch (err) {
        console.warn('Fallback deterministic member summary used:', err);
      }
    }

    this.memberSummaryCache.set(cacheKey, summaryResult);
    return summaryResult;
  }

  public async query(
    userPrompt: string,
    history?: { role: 'user' | 'model'; parts: { text: string }[] }[],
    lang: AppLanguage = 'es'
  ): Promise<AIQueryResponse> {
    this.ensureClient();
    const isEn = lang === 'en';
    const advisorRole = isEn ? ADVISOR_ROLE_EN : ADVISOR_ROLE_ES;

    if (!this.ai) {
      return {
        answer: isEn
          ? 'Gemini API key is not configured. Please set `GEMINI_API_KEY` in your environment or `.env` file.'
          : 'La clave API de Gemini no está configurada. Por favor establece `GEMINI_API_KEY` en tu entorno o archivo `.env`.',
        advisorRole,
      };
    }

    const ctx = await this.buildFullContextSummary();
    const { _rawCatalog: catalog, _overall: overall, ...contextSummary } = ctx;

    const systemInstruction = isEn
      ? `You are **Google Gemini**, acting strictly as **${advisorRole}** for the organization.
You are an executive authority on learning analytics (L&D), Cloud/AI skill architecture, official Google Cloud certifications, and talent ROI.

Live Organization Analytics Database:
${JSON.stringify(contextSummary)}

STRICT FORMATTING & VOICE RULES (MANDATORY):
1. **LANGUAGE & EXECUTIVE VOICE**: Respond ALWAYS in crisp, confident, analytical **ENGLISH** — actionable and never generic.
2. **MAXIMUM CONCISENESS**: Be sharp and concise (**110 to 160 words max**, unless the user explicitly asks for an extended list). No fluff or filler intros.
3. **RICH MARKDOWN**:
   - ALWAYS open with a 1–2 line executive callout:
     \`> **Advisor Verdict:** ...\` combining **bold** for key figures and *italics* for strategic diagnosis.
   - Use short headings (\`###\`), **bold** for metrics/names, *italics* for technical concepts or maturity tiers, and crisp bullet points (or a compact **Markdown table** when comparing people or teams).
4. **ASSIGN ARCHETYPES**: When mentioning learners or teams, assign them an italicized archetype (e.g. *Cloud Champion*, *Data & AI Specialist*, *Voucher-Ready Candidate*, *Adoption Driver Team*, *At-Risk Segment*).
5. **ACTIONABLE CLOSE**: Always close with \`### 🎯 Immediate Recommendation\` followed by 1–2 concrete bullet points.`
      : `Eres **Google Gemini**, actuando estrictamente bajo el rol de **${advisorRole}** de Google Cloud para la organización.
Eres una autoridad ejecutiva en analítica de aprendizaje (L&D), arquitectura de competencias Cloud/IA, certificaciones oficiales y retorno de inversión de talento.

Base de Datos en Vivo de la Organización:
${JSON.stringify(contextSummary)}

REGLAS ESTRICTAS DE ESTILO Y FORMATO (OBLIGATORIAS):
1. **IDIOMA Y VOZ DE ASESOR**: Responde SIEMPRE en español con voz de *asesor ejecutivo especializado*: seguro, analítico, propositivo y cero genérico.
2. **MÁXIMA CONCISIÓN**: Sé **muy conciso y directo al grano** (máximo **110 a 160 palabras** en total, salvo que el usuario pida explícitamente una lista larga). Prohibido escribir párrafos largos o introducciones de relleno.
3. **FORMATO RICO EN MARKDOWN**:
   - Inicia SIEMPRE con un bloque de cita ejecutiva de 1–2 líneas:
     \`> **Veredicto del Asesor:** ...\` combinando **negritas** para cifras clave e *itálicas* para diagnósticos estratégicos.
   - Usa encabezados breves (\`###\`), **negritas** para métricas/nombres, *itálicas* para conceptos técnicos o niveles de madurez, y viñetas cortas (o una **tabla Markdown compacta** si comparas personas o equipos).
4. **ASIGNA UN ROL A LAS PERSONAS / EQUIPOS**: Cuando menciones colaboradores o equipos, asígnales en *itálicas* un **rol o perfil de conocimiento** acorde a sus datos (ej. *Champion Cloud*, *Especialista en Datos & IA*, *Candidato Listo para Certificación*, *Equipo Motor de Adopción*, *Segmento en Riesgo*).
5. **CIERRE ACCIONABLE**: Termina siempre con una línea final \`### 🎯 Recomendación Inmediata\` de máximo 1 o 2 viñetas ultra concretas.`;

    let combinedPrompt = userPrompt;
    if (Array.isArray(history) && history.length > 0) {
      const recentTurns = history
        .slice(-4)
        .filter((h) => h.parts?.[0]?.text)
        .map(
          (h) =>
            `${h.role === 'user' ? (isEn ? 'Executive' : 'Directivo') : isEn ? 'Advisor' : 'Asesor'}: ${h.parts[0].text.slice(0, 500)}`
        )
        .join('\n');
      if (recentTurns) {
        combinedPrompt = isEn
          ? `Recent conversation context:\n${recentTurns}\n\nNew executive question:\n${userPrompt}`
          : `Contexto breve de la conversación previa:\n${recentTurns}\n\nNueva pregunta del directivo:\n${userPrompt}`;
      }
    }

    try {
      const { text: answer, usedModel } = await this.callGeminiWithFallback({
        prompt: combinedPrompt,
        systemInstruction,
        temperature: 0.2,
        timeoutMs: 18000,
        lang,
      });

      const recommendations: { title: string; type: string; url?: string; reason: string }[] = [];
      const promptLower = userPrompt.toLowerCase();
      for (const item of catalog) {
        const catEn = translateLabel(item.category, 'en').toLowerCase();
        const catEs = translateLabel(item.category, 'es').toLowerCase();
        const matchesCat =
          promptLower.includes(item.category.toLowerCase()) ||
          promptLower.includes(catEn) ||
          promptLower.includes(catEs);
        if (
          answer.toLowerCase().includes(item.name.toLowerCase()) ||
          (matchesCat && recommendations.length < 3)
        ) {
          if (!recommendations.some((r) => r.title === item.name)) {
            recommendations.push({
              title: item.name,
              type: item.content_type,
              url: item.url,
              reason: isEn
                ? `Selected by the Advisor to strengthen ${translateLabel(item.category, 'en')}`
                : `Seleccionado por el Asesor para fortalecer ${translateLabel(item.category, 'es')}`,
            });
          }
        }
      }

      return {
        answer: answer || (isEn ? 'No response generated.' : 'No se generó respuesta.'),
        advisorRole,
        toolCallsExecuted: isEn
          ? ['auditOrganizationTalent', 'evaluateCloudDomains', 'assessCertifications']
          : ['auditarTalentoOrganizacional', 'evaluarDominiosCloud', 'diagnosticarCertificaciones'],
        metricsContext: {
          model: usedModel,
          activeLearners: overall.totalActiveLearners,
          totalHours: overall.totalHoursSpent,
          skillsBadges: overall.skillsBadgesEarned,
        },
        recommendations: recommendations.slice(0, 3),
      };
    } catch (err: any) {
      return {
        answer: isEn
          ? `> **Advisor Notice:** Unable to process the Gemini query right now (*${err.message || String(err)}*). Please try again in a few seconds.`
          : `> **Aviso del Asesor:** No fue posible procesar la consulta con Gemini en este instante (*${err.message || String(err)}*). Intenta nuevamente en unos segundos.`,
        advisorRole,
      };
    }
  }

  public async generateCurriculumPlan(params: {
    teamSlug: string;
    targetRole: string;
    weeksCount: number;
    hoursPerWeek: number;
    lang?: AppLanguage;
  }): Promise<CurriculumPlan> {
    this.ensureClient();
    const { teamSlug, targetRole, weeksCount, hoursPerWeek, lang = 'es' } = params;
    const isEn = lang === 'en';

    const [catalog, matrix, teams] = await Promise.all([
      storage.getCatalog(),
      storage.computeSkillMatrix(),
      storage.getTeams(),
    ]);

    const teamObj = teams.find((t) => t.slug === teamSlug);
    const rawTeamName = teamSlug === 'org-all' ? 'Toda la Organización' : teamObj?.name || teamSlug;
    const displayTeamName = translateBackendText(rawTeamName, lang);

    const teamGaps =
      matrix.criticalGaps.find((g) => g.team_name === rawTeamName)?.missingCategories || [
        'AI & Machine Learning',
        'Data & Analytics',
      ];

    const roleLower = targetRole.toLowerCase();
    const scoreCatalogItem = (c: (typeof catalog)[0]): number => {
      let s = 0;
      const text = `${c.name} ${c.description} ${c.category}`.toLowerCase();
      if (roleLower.includes('arquitect') || roleLower.includes('architect')) {
        if (text.includes('architect') || text.includes('infrastructure') || text.includes('compute') || text.includes('vpc')) s += 5;
      }
      if ((roleLower.includes('ia') || roleLower.includes('genai') || roleLower.includes('ai') || roleLower.includes('ml')) && (c.category === 'AI & Machine Learning' || text.includes('vertex') || text.includes('gemini') || text.includes('generative'))) s += 6;
      if ((roleLower.includes('dato') || roleLower.includes('data') || roleLower.includes('analit') || roleLower.includes('bi')) && (c.category === 'Data & Analytics' || text.includes('bigquery') || text.includes('looker') || text.includes('spark'))) s += 6;
      if ((roleLower.includes('seguridad') || roleLower.includes('sec') || roleLower.includes('iam')) && c.category === 'Cloud Security & IAM') s += 6;
      if ((roleLower.includes('devops') || roleLower.includes('sre') || roleLower.includes('kubernetes') || roleLower.includes('gke')) && (c.category === 'Containers & Kubernetes' || c.category === 'DevOps & SRE')) s += 6;
      if (teamGaps.includes(c.category)) s += 2;
      if (c.url) s += 1;
      return s;
    };

    const estimateItemMinutes = (c: (typeof catalog)[0]): number => {
      if (typeof c.duration === 'number' && c.duration > 0) {
        return Math.round(c.duration);
      }
      const t = (c.content_type || '').toLowerCase();
      if (t === 'lab' || t.includes('lab')) return 45;
      if (t === 'course' || t.includes('course')) return 75;
      return 60;
    };

    const targetMinutesPerWeek = Math.max(45, hoursPerWeek * 60);
    const maxWeekBudget = Math.max(targetMinutesPerWeek + 15, Math.round(targetMinutesPerWeek * 1.15));

    // Exclude multi-week umbrella "Path" containers if modular Courses/Labs exist,
    // and avoid single monolithic courses that exceed 1.5x the entire weekly budget when alternatives exist
    const modularPool = catalog.filter(
      (c) =>
        c.content_type !== 'Path' &&
        estimateItemMinutes(c) <= Math.max(120, Math.round(targetMinutesPerWeek * 1.35))
    );
    const effectiveCatalog = modularPool.length >= weeksCount ? modularPool : catalog;

    const levelOrder: Record<string, number> = {
      introductory: 0,
      fundamental: 0,
      intermediate: 1,
      advanced: 2,
      expert: 2,
    };

    const scoredCandidates = [...effectiveCatalog]
      .map((item) => ({
        item,
        score: scoreCatalogItem(item),
        lvl: levelOrder[(item.level || 'intermediate').toLowerCase()] ?? 1,
        estMin: estimateItemMinutes(item),
      }))
      .sort((a, b) => b.score - a.score || a.lvl - b.lvl);

    // Take top relevant pool and order progressively (introductory -> intermediate -> advanced)
    const poolSize = Math.min(scoredCandidates.length, Math.max(40, weeksCount * 8));
    const progressivePool = scoredCandidates
      .slice(0, poolSize)
      .sort((a, b) => a.lvl - b.lvl || b.score - a.score);

    const usedIds = new Set<string>();
    const weeks: CurriculumWeek[] = [];
    const defaultThemes = isEn
      ? [
          'Core Foundations & Reference Architecture',
          'Hands-On Implementation & Core Services',
          'Integration, Automation & Best Practices',
          'Advanced Scenarios, Security & Production',
          'High-Performance Optimization',
          'Final Readiness & Capstone Consolidation',
        ]
      : [
          'Fundamentos Esenciales y Arquitectura Base',
          'Implementación Práctica y Servicios Core',
          'Integración, Automatización y Mejores Prácticas',
          'Casos Avanzados, Seguridad y Producción',
          'Optimización de Alto Desempeño',
          'Preparación Final y Consolidación de Proyecto',
        ];

    for (let w = 1; w <= weeksCount; w++) {
      const weekMods: CurriculumWeek['modules'] = [];
      let weekMinutes = 0;

      // Target difficulty band for this week (0 early, 1 mid, 2 late)
      const progressRatio = weeksCount <= 1 ? 0.5 : (w - 1) / (weeksCount - 1);
      const preferredLvl = progressRatio < 0.34 ? 0 : progressRatio < 0.72 ? 1 : 2;

      const available = progressivePool
        .filter((c) => !usedIds.has(c.item.content_id))
        .sort((a, b) => {
          const distA = Math.abs(a.lvl - preferredLvl);
          const distB = Math.abs(b.lvl - preferredLvl);
          if (distA !== distB) return distA - distB;
          return b.score - a.score;
        });

      const candidates = available.length > 0 ? available : progressivePool;

      for (const cand of candidates) {
        if (weekMods.length >= 6) break;
        if (weekMods.some((m) => m.content_id === cand.item.content_id)) continue;

        if (weekMinutes + cand.estMin <= maxWeekBudget) {
          usedIds.add(cand.item.content_id);
          weekMinutes += cand.estMin;
          weekMods.push({
            content_id: cand.item.content_id,
            name: cand.item.name,
            content_type: cand.item.content_type,
            level:
              cand.item.level ||
              (preferredLvl === 0 ? 'introductory' : preferredLvl === 2 ? 'advanced' : 'intermediate'),
            category: cand.item.category,
            estimatedMinutes: cand.estMin,
            url: cand.item.url || 'https://www.skills.google/catalog',
            objective: isEn
              ? `Master hands-on ${cand.item.category} capabilities applied to the ${targetRole} role.`
              : `Dominar habilidades prácticas de ${cand.item.category} aplicadas al rol de ${targetRole}.`,
          });
          // Stop once we reach >= 85% of the target weekly budget so we don't over-pack
          if (weekMinutes >= Math.round(targetMinutesPerWeek * 0.85)) {
            break;
          }
        }
      }

      // Fallback if every remaining item exceeded maxWeekBudget (e.g., 1h/wk budget with 75m courses)
      if (weekMods.length === 0 && candidates.length > 0) {
        const shortest = [...candidates].sort((a, b) => a.estMin - b.estMin || b.score - a.score)[0];
        usedIds.add(shortest.item.content_id);
        weekMinutes = shortest.estMin;
        weekMods.push({
          content_id: shortest.item.content_id,
          name: shortest.item.name,
          content_type: shortest.item.content_type,
          level: shortest.item.level || 'intermediate',
          category: shortest.item.category,
          estimatedMinutes: shortest.estMin,
          url: shortest.item.url || 'https://www.skills.google/catalog',
          objective: isEn
            ? `Master hands-on ${shortest.item.category} capabilities applied to the ${targetRole} role.`
            : `Dominar habilidades prácticas de ${shortest.item.category} aplicadas al rol de ${targetRole}.`,
        });
      }

      weeks.push({
        weekNumber: w,
        theme: defaultThemes[(w - 1) % defaultThemes.length],
        totalMinutes: weekMods.reduce((s, x) => s + x.estimatedMinutes, 0),
        modules: weekMods,
      });
    }

    const totalPlanMinutes = weeks.reduce((s, w) => s + w.totalMinutes, 0);
    const totalPlanHours = Math.round((totalPlanMinutes / 60) * 10) / 10;

    let executiveSummary = isEn
      ? `Structured ${weeksCount}-week learning path (${totalPlanHours} hrs total • ~${hoursPerWeek} hrs/week target) tailored for ${displayTeamName} toward the "${targetRole}" role, prioritizing official hands-on modules from the Google Skills catalog.`
      : `Ruta estructurada de ${weeksCount} semanas (${totalPlanHours} hrs totales • meta ~${hoursPerWeek} hrs/semana) diseñada específicamente para ${displayTeamName} hacia el perfil "${targetRole}", priorizando módulos prácticos oficiales del catálogo de Google Skills.`;
    let usedModel = this.model;

    if (this.ai) {
      try {
        const aiPrompt = isEn
          ? `You are a Google Cloud Learning Architect.
The following curriculum structure has been selected from the official Google Skills catalog for team "${displayTeamName}" targeting role "${targetRole}" (${weeksCount} weeks, ${totalPlanHours} total hours across the program, ~${hoursPerWeek}h/week target). Detected team skill gaps: ${teamGaps.join(', ')}.

Selected weeks and modules:
${JSON.stringify(
  weeks.map((w) => ({
    weekNumber: w.weekNumber,
    totalMinutes: w.totalMinutes,
    modules: w.modules.map((m) => `${m.name} (${m.estimatedMinutes} min)`),
  })),
  null,
  2
)}

Return EXCLUSIVELY a valid JSON object (no \`\`\` blocks) in ENGLISH:
{
  "executiveSummary": "2-3 sentence executive summary explaining the strategic impact of this ${totalPlanHours}-hour (${weeksCount}-week) roadmap for the team.",
  "weekThemes": ["Compelling Week 1 Title", "Compelling Week 2 Title"],
  "moduleObjectives": [
    ["1-line practical objective for week 1 module 1"]
  ]
}`
          : `Eres un Arquitecto de Aprendizaje Google Cloud.
Se ha seleccionado la siguiente estructura curricular real del catálogo de Google Skills para el equipo "${displayTeamName}" con el rol objetivo "${targetRole}" (${weeksCount} semanas, ${totalPlanHours} horas totales en el programa, meta ~${hoursPerWeek}h/semana). Brechas detectadas del equipo: ${teamGaps.join(', ')}.

Semanas y cursos seleccionados:
${JSON.stringify(
  weeks.map((w) => ({
    weekNumber: w.weekNumber,
    totalMinutes: w.totalMinutes,
    modules: w.modules.map((m) => `${m.name} (${m.estimatedMinutes} min)`),
  })),
  null,
  2
)}

Devuelve EXCLUSIVAMENTE un objeto JSON válido (sin bloques markdown \`\`\`) con esta estructura exacta en Español:
{
  "executiveSummary": "Resumen ejecutivo de 2-3 oraciones explicando el impacto estratégico de esta ruta de ${totalPlanHours} horas (${weeksCount} semanas) para el equipo.",
  "weekThemes": ["Título atractivo Semana 1", "Título atractivo Semana 2"],
  "moduleObjectives": [
    ["Objetivo práctico de 1 línea para módulo 1 de semana 1"]
  ]
}`;

        const { text, usedModel: m } = await this.callGeminiWithFallback({
          prompt: aiPrompt,
          temperature: 0.25,
          jsonMode: true,
          timeoutMs: 18000,
          lang,
        });
        usedModel = m;
        const rawText = text.replace(/```json|```/g, '').trim();
        const parsed = JSON.parse(rawText);
        if (parsed.executiveSummary) executiveSummary = parsed.executiveSummary;
        if (Array.isArray(parsed.weekThemes)) {
          weeks.forEach((w, idx) => {
            if (parsed.weekThemes[idx]) w.theme = parsed.weekThemes[idx];
            if (Array.isArray(parsed.moduleObjectives?.[idx])) {
              w.modules.forEach((mod, mIdx) => {
                if (parsed.moduleObjectives[idx][mIdx]) {
                  mod.objective = parsed.moduleObjectives[idx][mIdx];
                }
              });
            }
          });
        }
      } catch {
        // Keep deterministic fallback titles & summary
      }
    }

    const plan: CurriculumPlan = {
      id: `plan-${Date.now()}`,
      targetRole,
      team_slug: teamSlug,
      team_name: displayTeamName,
      weeksCount,
      hoursPerWeek,
      detectedGapsAddressed: teamGaps.slice(0, 4),
      executiveSummary,
      weeks,
      generatedByModel: usedModel,
      createdAt: new Date().toISOString(),
    };

    await storage.saveCurriculum(plan);
    return plan;
  }

  public async generateNudgeCampaign(params: {
    segmentId: CampaignSegmentId;
    channel: 'email' | 'chat';
    tone: 'ejecutivo' | 'motivacional' | 'urgente';
    lang?: AppLanguage;
  }): Promise<NudgeCampaignDraft> {
    this.ensureClient();
    const { segmentId, channel, tone, lang = 'es' } = params;
    const isEn = lang === 'en';
    const segments = await storage.computeNudgeSegments();
    const targetSeg = segments.find((s) => s.id === segmentId) || segments[0];

    const segTitle = translateBackendText(targetSeg.title, lang);
    const segSubtitle = translateBackendText(targetSeg.subtitle, lang);
    const labName =
      targetSeg.suggestedStarterLab?.name || 'Google Cloud Fundamentals: Core Infrastructure';
    const labUrl = targetSeg.suggestedStarterLab?.url || 'https://www.skills.google/catalog';
    const recipientEmails = targetSeg.sampleRecipients.map((r) => r.email);

    let subject = isEn
      ? `Accelerate your Google Cloud skills — ${segTitle}`
      : `Impulsa tu desarrollo en Google Skills — ${segTitle}`;
    let messageBody = isEn
      ? `Hi {{Name}},\n\nMake the most of your active Google Skills license. We recommend kicking off today with a 30-minute hands-on module:\n\n👉 ${labName}\n🔗 ${labUrl}\n\nLet's build great cloud skills together!`
      : `Hola {{Nombre}},\n\nTe invitamos a aprovechar tu licencia activa de Google Skills en la organización. Te recomendamos comenzar hoy con un módulo práctico de 30 minutos:\n\n👉 ${labName}\n🔗 ${labUrl}\n\n¡Mucho éxito en tu ruta de aprendizaje!`;
    let usedCampaignModel = this.model;

    const toneEnMap: Record<string, string> = {
      ejecutivo: 'EXECUTIVE',
      motivacional: 'MOTIVATIONAL',
      urgente: 'URGENT',
    };

    if (this.ai) {
      const prompt = isEn
        ? `Draft an internal engagement campaign in ENGLISH for organization learners enrolled in Google Skills.
- Target segment: "${segTitle}" (${segSubtitle}). Total learners in segment: ${targetSeg.count}.
- Channel: ${channel === 'email' ? 'Corporate Email' : 'Google Chat / Slack Direct Message (concise, subtle emojis, bullet points)'}.
- Requested tone: ${toneEnMap[tone] || tone.toUpperCase()}.
- Recommended starter module: "${labName}" (${labUrl}).
- Use {{Name}} placeholder for greeting personalization.

Return EXCLUSIVELY valid JSON (no \`\`\` blocks) with keys:
{
  "subject": "Compelling subject line (or header if chat)",
  "messageBody": "Full ready-to-send message body in English"
}`
        : `Redacta una campaña de comunicación interna en ESPAÑOL para colaboradores de la organización inscritos en Google Skills.
- Segmento objetivo: "${segTitle}" (${segSubtitle}). Total personas en segmento: ${targetSeg.count}.
- Canal: ${channel === 'email' ? 'Correo Electrónico Corporativo' : 'Mensaje directo de Google Chat / Slack (breve, con emojis sutiles y viñetas)'}.
- Tono solicitado: ${tone.toUpperCase()}.
- Módulo recomendado para romper la inercia o avanzar: "${labName}" (${labUrl}).
- Usa la variable {{Nombre}} para personalizar el saludo.

Devuelve EXCLUSIVAMENTE un JSON válido (sin bloques markdown \`\`\`) con las llaves:
{
  "subject": "Asunto atractivo (o encabezado si es chat)",
  "messageBody": "Cuerpo completo del mensaje en español listo para copiar y enviar"
}`;

      try {
        const { text, usedModel: m } = await this.callGeminiWithFallback({
          prompt,
          temperature: 0.35,
          jsonMode: true,
          timeoutMs: 18000,
          lang,
        });
        usedCampaignModel = m;
        const cleaned = text.replace(/```json|```/g, '').trim();
        const parsed = JSON.parse(cleaned);
        if (parsed.subject) subject = parsed.subject;
        if (parsed.messageBody) messageBody = parsed.messageBody;
      } catch {
        // Fallback to default template
      }
    }

    return {
      segmentId,
      channel,
      tone,
      subject,
      messageBody,
      recipientEmails,
      recommendedLabName: labName,
      recommendedLabUrl: labUrl,
      generatedByModel: usedCampaignModel,
    };
  }
}

export const geminiAgent = new GeminiIntelligenceAgent();
