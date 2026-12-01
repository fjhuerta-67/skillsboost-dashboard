import { storage } from './storage';
import { geminiAgent } from './gemini-agent';
import { SkillsApiClient } from './skills-client';
import { AppLanguage, normalizeLanguage } from './i18n';
import { ApiKeyScope } from '../types';

export interface AgentToolDefinition {
  name: string;
  method: 'GET' | 'POST';
  restPath: string;
  requiredScope: ApiKeyScope;
  summary: string;
  description: string;
  inputSchema: Record<string, any>;
}

function slugifyCohort(input: string): string {
  return (input || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

function parseEmailsList(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return Array.from(
      new Set(
        raw
          .flatMap((x) => String(x || '').split(/[\s,;]+/))
          .map((e) => e.trim().toLowerCase())
          .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
      )
    );
  }
  if (typeof raw === 'string') {
    return Array.from(
      new Set(
        raw
          .split(/[\s,;]+/)
          .map((e) => e.trim().toLowerCase())
          .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
      )
    );
  }
  return [];
}

export const AGENT_TOOLS_CATALOG: AgentToolDefinition[] = [
  {
    name: 'get_organization_kpis',
    method: 'GET',
    restPath: '/api/v1/agent/kpis',
    requiredScope: 'analytics:read',
    summary: 'Obtener KPIs ejecutivos de adopción, ROI de licencias, brechas y OKRs',
    description:
      'Devuelve el diagnóstico ejecutivo consolidado de la organización en Google Skills: horas entrenadas, tasa de aprobación, licencias contratadas vs. activas y sin uso, brechas críticas de habilidades y avance de OKRs trimestrales.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'list_teams_and_benchmarks',
    method: 'GET',
    restPath: '/api/v1/agent/teams',
    requiredScope: 'analytics:read',
    summary: 'Consultar desempeño, horas y ranking de eficiencia por equipo o cohorte',
    description:
      'Lista todos los equipos y cohortes registrados con número de integrantes, tasa de adopción, horas promedio por persona, índice de eficiencia (0-100) y áreas tecnológicas dominantes.',
    inputSchema: {
      type: 'object',
      properties: {
        teamSlug: {
          type: 'string',
          description: 'Opcional. Slug exacto del equipo o cohorte a consultar.',
        },
      },
    },
  },
  {
    name: 'search_cloud_talent_and_vouchers',
    method: 'GET',
    restPath: '/api/v1/agent/talent',
    requiredScope: 'analytics:read',
    summary: 'Buscar expertos internos (Cloud Champions) y candidatos listos para certificación',
    description:
      'Encuentra especialistas verificados por tecnología (ej. BigQuery, Vertex AI, Kubernetes, Seguridad) junto con los candidatos priorizados para patrocinio de examen oficial de certificación Google Cloud.',
    inputSchema: {
      type: 'object',
      properties: {
        skill: {
          type: 'string',
          description: 'Palabra clave tecnológica o dominio (ej. "BigQuery", "Vertex AI", "GKE").',
        },
        limit: {
          type: 'integer',
          description: 'Máximo de especialistas a devolver (1 a 30, por defecto 12).',
        },
      },
    },
  },
  {
    name: 'get_member_learning_profile',
    method: 'GET',
    restPath: '/api/v1/agent/members/{email}',
    requiredScope: 'analytics:read',
    summary: 'Consultar expediente individual y elegibilidad de certificación de un colaborador',
    description:
      'Recupera el expediente de capacitación de un colaborador por correo electrónico, incluyendo horas totales, actividades aprobadas, dominios principales y evaluación con IA de preparación para certificación.',
    inputSchema: {
      type: 'object',
      required: ['email'],
      properties: {
        email: {
          type: 'string',
          description: 'Correo electrónico corporativo del colaborador.',
        },
      },
    },
  },
  {
    name: 'get_curriculum_cohort_compliance',
    method: 'GET',
    restPath: '/api/v1/agent/compliance',
    requiredScope: 'analytics:read',
    summary: 'Medir cumplimiento automático de rutas curriculares y avance por cohorte',
    description:
      'Cruza automáticamente los módulos de las rutas de aprendizaje con IA contra las actividades completadas en Google Skills, devolviendo % de avance global, semanal, por módulo y top alumnos.',
    inputSchema: {
      type: 'object',
      properties: {
        planId: {
          type: 'string',
          description: 'Opcional. ID específico de la ruta curricular a inspeccionar.',
        },
      },
    },
  },
  {
    name: 'query_learning_activities',
    method: 'GET',
    restPath: '/api/v1/agent/activities',
    requiredScope: 'analytics:read',
    summary: 'Consultar actividades recientes filtradas con deep-links directos a Google Skills',
    description:
      'Filtra laboratorios, cursos y rutas por búsqueda, equipo, estado (passed, in_progress, failed) o dominio, entregando KPIs del segmento y enlaces directos (deep-links) a Google Skills.',
    inputSchema: {
      type: 'object',
      properties: {
        q: {
          type: 'string',
          description: 'Texto de búsqueda por colaborador, correo o título del curso/laboratorio.',
        },
        teamSlug: {
          type: 'string',
          description: 'Slug del equipo para filtrar (o "all" para todos).',
        },
        status: {
          type: 'string',
          enum: ['all', 'passed', 'in_progress', 'failed'],
          description: 'Estado de acreditación de la actividad.',
        },
        limit: {
          type: 'integer',
          description: 'Cantidad máxima de registros a retornar (máx. 40, por defecto 15).',
        },
      },
    },
  },
  {
    name: 'ask_skills_intelligence_advisor',
    method: 'POST',
    restPath: '/api/v1/agent/ask',
    requiredScope: 'analytics:read',
    summary: 'Hacer una pregunta estratégica abierta al Asesor de Talento Cloud con Gemini',
    description:
      'Envía una pregunta analítica o ejecutiva en lenguaje natural al motor asesor interno con contexto en vivo de toda la organización y catálogo oficial.',
    inputSchema: {
      type: 'object',
      required: ['question'],
      properties: {
        question: {
          type: 'string',
          description: 'Pregunta ejecutiva en lenguaje natural sobre capacitación, ROI o talento.',
        },
      },
    },
  },
  {
    name: 'generate_ai_learning_path',
    method: 'POST',
    restPath: '/api/v1/agent/curricula/generate',
    requiredScope: 'skills:write',
    summary: 'Diseñar y guardar una nueva Ruta de Aprendizaje semanal con IA sobre el catálogo oficial',
    description:
      'Construye un plan curricular estructurado semana por semana con cursos y laboratorios reales del catálogo de Google Skills y deep-links listos para ejecutar.',
    inputSchema: {
      type: 'object',
      required: ['targetRole'],
      properties: {
        targetRole: {
          type: 'string',
          description: 'Rol o competencia objetivo (ej. "Ingeniero de Datos en BigQuery").',
        },
        teamSlug: {
          type: 'string',
          description: 'Slug del equipo destinatario (por defecto "org-all").',
        },
        weeksCount: {
          type: 'integer',
          description: 'Duración del plan en semanas (1 a 12, por defecto 4).',
        },
        hoursPerWeek: {
          type: 'integer',
          description: 'Disponibilidad semanal en horas (1 a 20, por defecto 3).',
        },
      },
    },
  },
  {
    name: 'deploy_cohort_to_google_skills',
    method: 'POST',
    restPath: '/api/v1/agent/cohorts/deploy',
    requiredScope: 'skills:write',
    summary: 'Empujar una ruta o cohorte a Google Skills, inscribir correos y activar licencias en bloque',
    description:
      'Crea o actualiza un equipo/cohorte en Google Skills API v2 (incluyendo resumen y deep-links en su descripción), inscribe a los colaboradores indicados y activa sus licencias en bloque.',
    inputSchema: {
      type: 'object',
      required: ['cohortName'],
      properties: {
        planId: {
          type: 'string',
          description: 'Opcional. ID de una ruta curricular existente para vincular sus deep-links y tracking.',
        },
        cohortName: {
          type: 'string',
          description: 'Nombre visible del equipo o cohorte en Google Skills.',
        },
        cohortSlug: {
          type: 'string',
          description: 'Opcional. Slug identificador del equipo (se autogenera si se omite).',
        },
        description: {
          type: 'string',
          description: 'Descripción del equipo o guía de estudio en Google Skills.',
        },
        emails: {
          type: 'array',
          items: { type: 'string' },
          description: 'Lista de correos electrónicos corporativos a inscribir en la cohorte.',
        },
        assignLicenses: {
          type: 'boolean',
          description: 'Si es true (por defecto), asigna licencia activa inmediatamente en bloque.',
        },
      },
    },
  },
  {
    name: 'manage_team_licenses_bulk',
    method: 'POST',
    restPath: '/api/v1/agent/licenses/bulk',
    requiredScope: 'skills:write',
    summary: 'Activar o liberar licencias en bloque para miembros de un equipo en Google Skills',
    description:
      'Ejecuta la asignación masiva (assign) o liberación (remove) de licencias de Google Skills sobre una lista de correos electrónicos dentro de un equipo.',
    inputSchema: {
      type: 'object',
      required: ['teamSlug', 'emails', 'action'],
      properties: {
        teamSlug: {
          type: 'string',
          description: 'Slug del equipo en Google Skills.',
        },
        emails: {
          type: 'array',
          items: { type: 'string' },
          description: 'Correos electrónicos a los que se activará o liberará licencia.',
        },
        action: {
          type: 'string',
          enum: ['assign', 'remove'],
          description: '"assign" para activar licencias o "remove" para liberarlas.',
        },
      },
    },
  },
];

export async function executeAgentTool(
  toolName: string,
  args: Record<string, any> = {}
): Promise<any> {
  switch (toolName) {
    case 'get_organization_kpis': {
      const [overall, adoption, matrix, certs, goals, syncStatus] = await Promise.all([
        storage.computeOverallStats(),
        storage.computeAdoptionStats(),
        storage.computeSkillMatrix(),
        storage.computeCertificationStats(),
        storage.computeGoalsProgress(),
        storage.getSyncStatus(),
      ]);

      return {
        dataSourceMode: syncStatus.mode,
        lastSyncAt: syncStatus.lastSyncAt,
        kpis: {
          totalActivitiesHistorical: overall.totalTrainingsTaken,
          totalPassedHistorical: overall.totalCompletions,
          passRatePct: overall.passRate,
          totalHoursSpent: overall.totalHoursSpent,
          avgHoursPerLearner: overall.avgHoursPerPerson,
          skillsBadgesEarned: overall.skillsBadgesEarned || 0,
        },
        licenseROI: {
          period: adoption.currentYearLabel,
          contractedLicenses: adoption.contractedLicenses,
          activeSeatsCurrentYear: adoption.learnersWithActivity,
          unusedSeatsCurrentYear: adoption.zeroActivityCount,
          atRiskOver30Days: adoption.atRiskCount,
          activationRatePct: adoption.activationRate,
        },
        certificationPipeline: {
          voucherReadyCount: certs.certificationReadyCount,
          trackedOfficialPaths: certs.totalPathsTracked,
        },
        criticalSkillGaps: matrix.criticalGaps.slice(0, 6),
        okrs: goals.goals.map((g) => ({
          id: g.config.id,
          title: g.config.title,
          team: g.team_name,
          scorePct: g.overallOkrScore,
          status: g.status,
        })),
      };
    }

    case 'list_teams_and_benchmarks': {
      const slug = args.teamSlug ? String(args.teamSlug).trim() : undefined;
      const [teams, bench] = await Promise.all([
        storage.computeTeamStats(slug),
        storage.computeBenchmarkingStats(),
      ]);
      const rankBySlug = new Map(bench.rankings.map((r) => [r.team_slug, r]));
      return {
        orgBenchmarks: {
          avgHoursPerMember: bench.orgAvgHoursPerMember,
          avgAdoptionRatePct: bench.orgAvgAdoptionRate,
          avgPassRatePct: bench.orgAvgPassRate,
        },
        teams: teams.map((t) => {
          const b = rankBySlug.get(t.team_slug);
          return {
            slug: t.team_slug,
            name: t.name,
            description: t.description,
            memberCount: t.member_count,
            participationRatePct: b?.participationRate ?? 0,
            efficiencyScore: b?.efficiencyScore ?? 0,
            rank: b?.rank ?? null,
            trainingsCompleted: t.trainingsCompleted,
            completionRatePct: t.completionRate,
            totalHours: t.totalHours,
            avgHoursPerMember: t.avgHoursPerMember,
            topDomains: t.focusDistribution.slice(0, 3),
          };
        }),
      };
    }

    case 'search_cloud_talent_and_vouchers': {
      const skill = String(args.skill || '').trim();
      const limit = Math.min(30, Math.max(1, Number(args.limit) || 12));
      const [talent, certs] = await Promise.all([
        storage.searchInternalTalent(skill),
        storage.computeCertificationStats(),
      ]);
      return {
        query: skill || 'all',
        expertsFound: talent.experts.slice(0, limit).map((e) => ({
          name: e.name,
          email: e.email,
          team: e.team_name,
          tier: e.championTier,
          relevantHours: e.relevantHours,
          passedLabsCount: e.passedLabsCount,
          avgScorePct: e.avgScore,
          topSkills: e.topSkills,
        })),
        voucherReadyCandidates: certs.voucherCandidates.slice(0, limit),
      };
    }

    case 'get_member_learning_profile': {
      const email = String(args.email || '').trim();
      if (!email) {
        throw new Error('El parámetro "email" es obligatorio.');
      }
      const [drilldown, aiSummary] = await Promise.all([
        storage.computeMemberDrilldown(email),
        geminiAgent.generateMemberSummary(email, false),
      ]);
      if (!drilldown) {
        return { found: false, error: `No se encontró expediente para ${email}` };
      }
      return {
        found: true,
        profile: {
          email: drilldown.email,
          name: drilldown.name,
          team: drilldown.team_name,
          totalActivities: drilldown.totalActivities,
          completedActivities: drilldown.completedActivities,
          totalHours: drilldown.totalHours,
          passRatePct: drilldown.passRate,
          domains: drilldown.categories,
          recentActivities: drilldown.activities.slice(0, 12).map((a) => ({
            title: a.Activity,
            type: a['Activity Type'],
            passed: a.Passed === 'true',
            minutes: a['Learning time (minutes)'],
            completedAt: a['Date completed'],
          })),
        },
        aiAssessment: aiSummary,
      };
    }

    case 'get_curriculum_cohort_compliance': {
      const planId = args.planId ? String(args.planId).trim() : undefined;
      const compliance = await storage.computeCurriculumCompliance(planId);
      return {
        totalCurriculaTracked: compliance.plans.length,
        plans: compliance.plans.map((p) => ({
          planId: p.planId,
          targetRole: p.targetRole,
          cohortSlug: p.deployedTeamSlug || p.team_slug,
          cohortName: p.team_name,
          overallCompletionPct: p.overallCompletionPct,
          targetLearnersCount: p.targetLearnersCount,
          completedLearnersCount: p.completedLearnersCount,
          inProgressLearnersCount: p.inProgressLearnersCount,
          notStartedLearnersCount: p.notStartedLearnersCount,
          totalHoursInvested: p.totalHoursInvested,
          weeks: p.weeks.map((w) => ({
            weekNumber: w.weekNumber,
            theme: w.theme,
            completionRatePct: w.completionRatePct,
            modules: w.modules.map((m) => ({
              name: m.name,
              type: m.content_type,
              url: m.url,
              completedLearnersCount: m.completedLearnersCount,
              completionRatePct: m.completionRatePct,
            })),
          })),
          topLearners: p.learners.slice(0, 20),
        })),
      };
    }

    case 'query_learning_activities': {
      const limit = Math.min(40, Math.max(1, Number(args.limit) || 15));
      const statusRaw = String(args.status || 'all');
      const validStatus = ['all', 'passed', 'in_progress', 'failed'].includes(statusRaw)
        ? (statusRaw as 'all' | 'passed' | 'in_progress' | 'failed')
        : 'all';
      const trk = await storage.computeActivityTrackingStats({
        q: String(args.q || ''),
        teamSlug: String(args.teamSlug || 'all'),
        status: validStatus,
        page: 1,
        pageSize: limit,
      });
      return {
        kpis: trk.kpis,
        byType: trk.byType,
        activities: trk.items,
      };
    }

    case 'ask_skills_intelligence_advisor': {
      const question = String(args.question || args.query || '').trim();
      if (!question) {
        throw new Error('Parameter "question" is required.');
      }
      const lang = normalizeLanguage(args.lang, 'es');
      return geminiAgent.query(question, undefined, lang);
    }

    case 'generate_ai_learning_path': {
      const targetRole = String(args.targetRole || '').trim();
      if (!targetRole) {
        throw new Error('Parameter "targetRole" is required.');
      }
      const plan = await geminiAgent.generateCurriculumPlan({
        teamSlug: String(args.teamSlug || 'org-all').trim(),
        targetRole,
        weeksCount: Math.min(12, Math.max(1, Number(args.weeksCount) || 4)),
        hoursPerWeek: Math.min(20, Math.max(1, Number(args.hoursPerWeek) || 3)),
        lang: normalizeLanguage(args.lang, 'es'),
      });
      return { created: true, plan };
    }

    case 'deploy_cohort_to_google_skills': {
      const cohortName = String(args.cohortName || '').trim();
      if (!cohortName) {
        throw new Error('El parámetro "cohortName" es obligatorio.');
      }
      const cohortSlug = slugifyCohort(String(args.cohortSlug || cohortName));
      const emails = parseEmailsList(args.emails);
      const assignLicenses = args.assignLicenses !== false;
      const curricula = await storage.getCurricula();
      const linkedPlan = args.planId
        ? curricula.find((c) => c.id === String(args.planId).trim())
        : undefined;

      const defaultDesc = linkedPlan
        ? `${linkedPlan.targetRole} (${linkedPlan.weeksCount} sem). ${linkedPlan.executiveSummary} ` +
          linkedPlan.weeks
            .map(
              (w) =>
                `S${w.weekNumber}: ` + w.modules.map((m) => `${m.name} (${m.url})`).join(' | ')
            )
            .join(' ')
        : `Cohorte de entrenamiento en Google Skills: ${cohortName}`;

      const finalDesc = String(args.description || defaultDesc).trim().slice(0, 950);

      const client = new SkillsApiClient();
      const isLive = client.isConfigured();

      if (isLive) {
        try {
          await client.createTeam({
            name: cohortName,
            slug: cohortSlug,
            description: finalDesc,
          });
        } catch {
          await client.updateTeam(cohortSlug, {
            name: cohortName,
            description: finalDesc,
          });
        }
        if (emails.length > 0) {
          await client.inviteTeamMembers(cohortSlug, emails);
          if (assignLicenses) {
            await client.assignTeamLicenses(cohortSlug, emails);
          }
        }
      }

      const team = storage.upsertTeamRecord({
        name: cohortName,
        slug: cohortSlug,
        description: finalDesc,
        active: true,
      });

      if (emails.length > 0) {
        storage.enrollTeamMembersRecords(team.slug, emails, assignLicenses);
      }

      if (linkedPlan) {
        await storage.saveCurriculum({
          ...linkedPlan,
          team_slug: team.slug,
          team_name: team.name,
          deployedTeamSlug: team.slug,
          deployedTeamName: team.name,
          deployedAt: new Date().toISOString(),
          deploymentMode: isLive ? 'live' : 'demo',
          enrolledCount: emails.length,
          licensesAssignedCount: assignLicenses ? emails.length : 0,
        });
      }

      storage.recordAdminLog({
        action: 'deploy_curriculum',
        mode: isLive ? 'live' : 'demo',
        team_slug: team.slug,
        team_name: team.name,
        summary: `[API Agente] Cohorte "${team.name}" desplegada (${emails.length} correo(s)${
          assignLicenses && emails.length > 0 ? ' con licencia activa' : ''
        }).`,
        affectedCount: emails.length || 1,
      });

      await storage.flushCloudPersist();

      return {
        deployed: true,
        mode: isLive ? 'live' : 'demo',
        cohort: team,
        enrolledEmailsCount: emails.length,
        licensesAssigned: assignLicenses ? emails.length : 0,
        linkedPlanId: linkedPlan?.id || null,
      };
    }

    case 'manage_team_licenses_bulk': {
      const teamSlug = String(args.teamSlug || '').trim();
      const emails = parseEmailsList(args.emails);
      const action: 'assign' | 'remove' = args.action === 'remove' ? 'remove' : 'assign';

      if (!teamSlug || emails.length === 0) {
        throw new Error('Se requieren "teamSlug" y al menos un correo válido en "emails".');
      }

      const client = new SkillsApiClient();
      const isLive = client.isConfigured();

      if (isLive) {
        if (action === 'assign') {
          await client.assignTeamLicenses(teamSlug, emails);
        } else {
          await client.removeTeamLicenses(teamSlug, emails);
        }
      }

      const res = storage.updateTeamMemberLicenses(teamSlug, emails, action);
      storage.recordAdminLog({
        action: action === 'assign' ? 'assign_licenses' : 'remove_licenses',
        mode: isLive ? 'live' : 'demo',
        team_slug: teamSlug,
        team_name: teamSlug,
        summary: `[API Agente] ${
          action === 'assign' ? 'Activadas' : 'Liberadas'
        } ${emails.length} licencia(s) en "${teamSlug}".`,
        affectedCount: emails.length,
      });
      await storage.flushCloudPersist();

      return {
        ok: true,
        mode: isLive ? 'live' : 'demo',
        teamSlug,
        action,
        processedEmails: emails.length,
        updatedRecords: res.updated,
      };
    }

    default:
      throw new Error(`Herramienta de agente desconocida: "${toolName}"`);
  }
}

const TOOL_EN_META: Record<string, { summary: string; description: string }> = {
  get_organization_kpis: {
    summary: 'Get executive KPIs for adoption, license ROI, skill gaps, and OKRs',
    description:
      'Returns the consolidated executive snapshot of the organization in Google Skills: learning hours, pass rate, contracted vs. active/unused seats, critical skill gaps, and quarterly OKR progress.',
  },
  list_teams_and_benchmarks: {
    summary: 'List team and cohort performance, hours, and efficiency benchmarks',
    description:
      'Lists all registered teams and cohorts with member counts, adoption rates, average hours per learner, composite efficiency score (0-100), and top cloud domains.',
  },
  search_cloud_talent_and_vouchers: {
    summary: 'Search verified internal experts (Cloud Champions) and exam voucher candidates',
    description:
      'Finds verified specialists by technology (e.g. BigQuery, Vertex AI, Kubernetes, Security) along with prioritized candidates ready for official Google Cloud certification sponsorship.',
  },
  get_member_learning_profile: {
    summary: 'Get an individual learner transcript and AI certification readiness profile',
    description:
      'Retrieves a learner training transcript by corporate email, including total hours, passed activities, primary domains, and AI certification readiness assessment.',
  },
  get_curriculum_cohort_compliance: {
    summary: 'Measure automated learning path compliance and cohort completion progress',
    description:
      'Cross-references AI learning path modules against real completed activities in Google Skills, returning overall, weekly, per-module, and per-learner completion percentages.',
  },
  query_learning_activities: {
    summary: 'Query filtered recent learning activities with direct Google Skills deep-links',
    description:
      'Filters labs, courses, and paths by keyword, team, status (passed, in_progress, failed), or domain, returning segment KPIs and direct deep-links to Google Skills.',
  },
  ask_skills_intelligence_advisor: {
    summary: 'Ask an open strategic question to the Gemini Cloud Talent Advisor',
    description:
      'Sends a natural-language analytical or executive question to the internal advisor engine grounded in live organization metrics and catalog.',
  },
  generate_ai_learning_path: {
    summary: 'Design and save a new weekly AI Learning Path from the official catalog',
    description:
      'Builds a structured week-by-week curriculum plan using real courses and hands-on labs from the Google Skills catalog with ready-to-launch deep-links.',
  },
  deploy_cohort_to_google_skills: {
    summary: 'Push a learning path or cohort to Google Skills, enroll emails, and bulk-assign licenses',
    description:
      'Creates or updates a team/cohort in Google Skills API v2 (injecting summary and deep-links into its description), invites learners, and activates their licenses in bulk.',
  },
  manage_team_licenses_bulk: {
    summary: 'Bulk-assign or revoke Google Skills licenses for team members',
    description:
      'Executes bulk license assignment (assign) or reclamation (remove) in Google Skills across a list of corporate emails within a team.',
  },
};

const PARAM_EN_DESC: Record<string, Record<string, string>> = {
  list_teams_and_benchmarks: {
    teamSlug: 'Optional. Exact slug of the team or cohort to inspect.',
  },
  search_cloud_talent_and_vouchers: {
    skill: 'Technology keyword or cloud domain (e.g. "BigQuery", "Vertex AI", "GKE").',
    limit: 'Maximum number of verified specialists to return (1 to 30, default 12).',
  },
  get_member_learning_profile: {
    email: 'Corporate email address of the learner.',
  },
  get_curriculum_cohort_compliance: {
    planId: 'Optional. Specific learning path ID to inspect.',
  },
  query_learning_activities: {
    q: 'Search text by learner name, email, or course/lab title.',
    teamSlug: 'Team slug to filter by (or "all" for all teams).',
    status: 'Activity accreditation status.',
    limit: 'Maximum number of activity rows to return (max 40, default 15).',
  },
  ask_skills_intelligence_advisor: {
    question: 'Natural-language executive question about training, ROI, or cloud talent.',
  },
  generate_ai_learning_path: {
    targetRole: 'Target job role or competency (e.g. "BigQuery Data Engineer").',
    teamSlug: 'Recipient team slug (defaults to "org-all").',
    weeksCount: 'Curriculum duration in weeks (1 to 12, default 4).',
    hoursPerWeek: 'Weekly study budget in hours (1 to 20, default 3).',
  },
  deploy_cohort_to_google_skills: {
    planId: 'Optional. Existing learning path ID to link its deep-links and cohort tracking.',
    cohortName: 'Display name of the team or cohort in Google Skills.',
    cohortSlug: 'Optional. Team identifier slug (auto-generated if omitted).',
    description: 'Team description or study guide injected into Google Skills.',
    emails: 'List of corporate email addresses to enroll in the cohort.',
    assignLicenses: 'If true (default), activates licenses immediately in bulk.',
  },
  manage_team_licenses_bulk: {
    teamSlug: 'Team slug in Google Skills.',
    emails: 'Corporate email addresses whose licenses will be assigned or revoked.',
    action: '"assign" to activate licenses or "remove" to reclaim them.',
  },
};

export function getLocalizedToolsCatalog(lang: AppLanguage = 'es'): AgentToolDefinition[] {
  if (lang !== 'en') return AGENT_TOOLS_CATALOG;
  return AGENT_TOOLS_CATALOG.map((t) => {
    const paramTranslations = PARAM_EN_DESC[t.name] || {};
    const origProps = t.inputSchema?.properties || {};
    const localizedProps: Record<string, any> = {};
    for (const [k, v] of Object.entries<any>(origProps)) {
      localizedProps[k] = {
        ...v,
        ...(paramTranslations[k] ? { description: paramTranslations[k] } : {}),
      };
    }
    return {
      ...t,
      summary: TOOL_EN_META[t.name]?.summary || t.summary,
      description: TOOL_EN_META[t.name]?.description || t.description,
      inputSchema: {
        ...t.inputSchema,
        properties: localizedProps,
      },
    };
  });
}

/**
 * Generates a dynamic OpenAPI 3.0.3 specification ready to import as an OpenAPI Tool
 * in Google Cloud Gemini Enterprise or Vertex AI Agent Builder.
 */
export function buildOpenApiSpec(
  baseUrl: string,
  lang: AppLanguage = 'es'
): Record<string, any> {
  const isEn = lang === 'en';
  const paths: Record<string, any> = {};
  const catalog = getLocalizedToolsCatalog(lang);

  for (const tool of catalog) {
    const methodLower = tool.method.toLowerCase();
    const pathKey = tool.restPath;
    if (!paths[pathKey]) paths[pathKey] = {};

    const parameters: any[] = [];
    let requestBody: any = undefined;

    if (tool.method === 'GET') {
      const props = tool.inputSchema.properties || {};
      const reqList: string[] = tool.inputSchema.required || [];
      for (const [propName, propSpec] of Object.entries<any>(props)) {
        const isPathParam = pathKey.includes(`{${propName}}`);
        parameters.push({
          name: propName,
          in: isPathParam ? 'path' : 'query',
          required: isPathParam || reqList.includes(propName),
          description: propSpec.description || '',
          schema: {
            type: propSpec.type || 'string',
            ...(propSpec.enum ? { enum: propSpec.enum } : {}),
          },
        });
      }
    } else {
      requestBody = {
        required: true,
        content: {
          'application/json': {
            schema: tool.inputSchema,
          },
        },
      };
    }

    paths[pathKey][methodLower] = {
      operationId: tool.name,
      summary: tool.summary,
      description: `${tool.description} (${isEn ? 'Required scope' : 'Scope requerido'}: ${tool.requiredScope})`,
      tags: [tool.requiredScope === 'skills:write' ? 'SkillsAdminWrite' : 'SkillsAnalyticsRead'],
      ...(parameters.length > 0 ? { parameters } : {}),
      ...(requestBody ? { requestBody } : {}),
      responses: {
        '200': {
          description: isEn
            ? 'Structured response optimized for Gemini Enterprise agents'
            : 'Respuesta estructurada para el agente de Gemini Enterprise',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  ok: { type: 'boolean' },
                  tool: { type: 'string' },
                  data: { type: 'object', additionalProperties: true },
                },
              },
            },
          },
        },
        '401': { description: isEn ? 'Missing or invalid API Key' : 'API Key faltante o inválida' },
        '403': {
          description: isEn
            ? 'API Key lacks the required scope for this operation'
            : 'La API Key no cuenta con el scope requerido para esta acción',
        },
      },
    };
  }

  return {
    openapi: '3.0.3',
    info: {
      title: 'Google Skills for Organizations — Gemini Enterprise Agent API',
      version: '1.4.2',
      description: isEn
        ? 'Enterprise API optimized for Google Cloud Gemini Enterprise, Vertex AI Agent Builder, and Google ADK agents. Delivers sub-millisecond analytics (license ROI, skill gaps, Cloud Champions, activity tracking, and cohort compliance) plus live administrative actions against Google Skills API v2.'
        : 'API empresarial optimizada para agentes de Google Cloud Gemini Enterprise, Vertex AI Agent Builder y Google ADK. Permite consultar analítica en milisegundos (ROI de licencias, brechas de habilidades, Champions Cloud, seguimiento de actividades y cumplimiento de cohortes) y ejecutar acciones administrativas hacia Google Skills API v2.',
    },
    servers: [
      {
        url: baseUrl,
        description: isEn
          ? 'Active SkillsBoost LXP Intelligence Suite instance'
          : 'Instancia activa de SkillsBoost LXP Intelligence Suite',
      },
    ],
    security: [{ BearerApiKey: [] }, { ApiKeyHeader: [] }],
    components: {
      securitySchemes: {
        BearerApiKey: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'API_KEY',
          description: isEn
            ? 'Provide a key generated in the "API & Gemini Enterprise" tab (sbk_... prefix) or the configured AGENT_API_KEY.'
            : 'Ingresa una llave generada en la pestaña "API & Gemini Enterprise" (prefijo sbk_...) o el valor configurado en AGENT_API_KEY.',
        },
        ApiKeyHeader: {
          type: 'apiKey',
          in: 'header',
          name: 'X-API-Key',
          description: isEn
            ? 'Alternative API key header (X-API-Key: sbk_...) supported across all /api/v1/agent/*, /mcp, and /api/v1/a2a endpoints.'
            : 'Encabezado alternativo de API Key (X-API-Key: sbk_...) soportado en todos los endpoints /api/v1/agent/*, /mcp y /api/v1/a2a.',
        },
      },
    },
    paths,
  };
}

/**
 * Generates the Agent-to-Agent (A2A) discovery card (/.well-known/agent.json)
 */
export function buildA2AAgentCard(
  baseUrl: string,
  lang: AppLanguage = 'es'
): Record<string, any> {
  const isEn = lang === 'en';
  return {
    name: 'Google Skills LXP & Cloud Talent Intelligence Agent',
    description: isEn
      ? 'Specialist agent for Google Skills license adoption & ROI, technical skill gap detection, Google Cloud certification readiness, AI curriculum design, and cohort provisioning.'
      : 'Agente especialista en adopción de licencias Google Skills, detección de brechas técnicas, elegibilidad de certificaciones Google Cloud, diseño de rutas curriculares con IA y administración de cohortes.',
    url: `${baseUrl}/api/v1/a2a`,
    version: '1.4.2',
    protocolVersion: '0.2.1',
    capabilities: {
      streaming: false,
      pushNotifications: false,
      stateTransitionHistory: false,
    },
    defaultInputModes: ['text/plain', 'application/json'],
    defaultOutputModes: ['text/markdown', 'application/json'],
    authentication: {
      schemes: ['Bearer', 'ApiKey'],
    },
    skills: [
      {
        id: 'license-roi-and-adoption',
        name: isEn
          ? 'License Adoption & ROI Diagnostics'
          : 'Diagnóstico de Adopción y ROI de Licencias',
        description: isEn
          ? 'Audits active, unused, and at-risk seats (>30 days inactive) and recommends license reclamation.'
          : 'Audita asientos activos, inactivos y en riesgo (>30 días) y recomienda reasignaciones.',
        tags: ['licenses', 'roi', 'adoption', 'skills'],
        examples: [
          isEn
            ? 'How many unused licenses do we have this year and which teams have the lowest adoption?'
            : '¿Cuántas licencias tenemos sin uso este año y qué equipos tienen menor adopción?',
        ],
      },
      {
        id: 'talent-and-certification-readiness',
        name: isEn
          ? 'Cloud Champions Finder & Certification Readiness'
          : 'Buscador de Cloud Champions y Candidatos a Certificación',
        description: isEn
          ? 'Identifies verified internal specialists by cloud technology and voucher-ready certification candidates.'
          : 'Identifica expertos internos verificados por tecnología y candidatos listos para voucher.',
        tags: ['certifications', 'talent', 'champions', 'bigquery', 'vertex-ai'],
        examples: [
          isEn
            ? 'Who is ready to sit for the Professional Data Engineer certification exam?'
            : '¿Quiénes están listos para presentar examen de certificación de Data Engineer?',
        ],
      },
      {
        id: 'cohort-curriculum-and-compliance',
        name: isEn
          ? 'AI Curriculum Design, Cohort Push & Compliance Tracking'
          : 'Diseño de Rutas IA, Empuje de Cohortes y Seguimiento',
        description: isEn
          ? 'Designs weekly learning paths with deep-links, provisions cohorts in Google Skills, and tracks completion %.'
          : 'Diseña rutas semanales con deep-links, crea cohortes en Google Skills y mide el % de avance.',
        tags: ['curriculum', 'cohorts', 'compliance', 'deep-links'],
        examples: [
          isEn
            ? 'What is the completion percentage across our active learning paths?'
            : '¿Cuál es el porcentaje de avance de nuestras rutas curriculares activas?',
        ],
      },
    ],
  };
}

/**
 * Handles Model Context Protocol (MCP) Streamable HTTP JSON-RPC 2.0 requests (/mcp)
 */
export async function handleMcpJsonRpc(
  payload: any,
  grantedScopes: ApiKeyScope[],
  baseUrl: string,
  lang: AppLanguage = 'es'
): Promise<{ status: number; body?: any }> {
  const isEn = lang === 'en';
  const localizedCatalog = getLocalizedToolsCatalog(lang);

  if (Array.isArray(payload) && payload.length === 0) {
    return {
      status: 400,
      body: {
        jsonrpc: '2.0',
        id: null,
        error: {
          code: -32600,
          message: isEn ? 'Empty JSON-RPC batch is invalid.' : 'Lote JSON-RPC vacío inválido.',
        },
      },
    };
  }

  const processSingle = async (rpc: any) => {
    const isNotification = rpc && typeof rpc === 'object' && !('id' in rpc);
    const id = isNotification ? undefined : rpc?.id ?? null;
    const method = String(rpc?.method || '');
    const params = rpc?.params || {};

    if (!rpc || rpc.jsonrpc !== '2.0' || !method) {
      return {
        jsonrpc: '2.0',
        id: id ?? null,
        error: {
          code: -32600,
          message: isEn ? 'Invalid JSON-RPC 2.0 request.' : 'Solicitud JSON-RPC 2.0 inválida.',
        },
      };
    }

    // JSON-RPC 2.0 Notifications (no "id" property) require no response object
    if (isNotification || (id === null && method.startsWith('notifications/'))) {
      return null;
    }

    try {
      if (method === 'initialize') {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: params.protocolVersion || '2025-03-26',
            serverInfo: {
              name: 'skillsboost-lxp-mcp-server',
              version: '1.4.2',
            },
            capabilities: {
              tools: { listChanged: false },
              resources: { subscribe: false, listChanged: false },
            },
          },
        };
      }

      if (method === 'ping') {
        return { jsonrpc: '2.0', id, result: {} };
      }

      if (method === 'tools/list') {
        const visibleTools = localizedCatalog
          .filter((t) => grantedScopes.includes(t.requiredScope))
          .map((t) => ({
            name: t.name,
            description: `[${t.requiredScope}] ${t.description}`,
            inputSchema: t.inputSchema,
          }));
        return {
          jsonrpc: '2.0',
          id,
          result: { tools: visibleTools },
        };
      }

      if (method === 'tools/call') {
        const toolName = String(params.name || '');
        const toolDef = AGENT_TOOLS_CATALOG.find((t) => t.name === toolName);
        if (!toolDef) {
          return {
            jsonrpc: '2.0',
            id,
            error: {
              code: -32602,
              message: isEn
                ? `MCP tool not found: ${toolName}`
                : `Herramienta MCP no encontrada: ${toolName}`,
            },
          };
        }
        if (!grantedScopes.includes(toolDef.requiredScope)) {
          return {
            jsonrpc: '2.0',
            id,
            result: {
              isError: true,
              content: [
                {
                  type: 'text',
                  text: isEn
                    ? `Permission denied: tool "${toolName}" requires scope "${toolDef.requiredScope}".`
                    : `Permiso denegado: la herramienta "${toolName}" requiere el scope "${toolDef.requiredScope}".`,
                },
              ],
            },
          };
        }

        const output = await executeAgentTool(toolName, {
          ...(params.arguments || {}),
          lang,
        });
        return {
          jsonrpc: '2.0',
          id,
          result: {
            isError: false,
            content: [
              {
                type: 'text',
                text: JSON.stringify(output, null, 2),
              },
            ],
          },
        };
      }

      if (method === 'resources/list') {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            resources: [
              {
                uri: 'skillsboost://kpis/executive-summary',
                name: isEn
                  ? 'Google Skills Executive KPIs & License ROI Summary'
                  : 'Resumen Ejecutivo de KPIs y Licencias Google Skills',
                mimeType: 'application/json',
                description: isEn
                  ? 'Live snapshot of hours, pass rate, license adoption, and quarterly OKRs.'
                  : 'Estado actual de horas, aprobación, adopción de licencias y OKRs.',
              },
              {
                uri: `${baseUrl}/openapi.json`,
                name: isEn ? 'OpenAPI 3.0.3 Specification' : 'Especificación OpenAPI 3.0.3',
                mimeType: 'application/json',
                description: isEn
                  ? 'Complete OpenAPI contract for Gemini Enterprise agents.'
                  : 'Contrato OpenAPI completo para agentes de Gemini Enterprise.',
              },
            ],
          },
        };
      }

      if (method === 'resources/read') {
        const uri = String(params.uri || '');
        if (uri === 'skillsboost://kpis/executive-summary') {
          const data = await executeAgentTool('get_organization_kpis', {});
          return {
            jsonrpc: '2.0',
            id,
            result: {
              contents: [
                {
                  uri,
                  mimeType: 'application/json',
                  text: JSON.stringify(data, null, 2),
                },
              ],
            },
          };
        }
        if (uri === `${baseUrl}/openapi.json` || uri.endsWith('/openapi.json')) {
          const spec = buildOpenApiSpec(baseUrl, lang);
          return {
            jsonrpc: '2.0',
            id,
            result: {
              contents: [
                {
                  uri,
                  mimeType: 'application/json',
                  text: JSON.stringify(spec, null, 2),
                },
              ],
            },
          };
        }
        return {
          jsonrpc: '2.0',
          id,
          error: {
            code: -32602,
            message: isEn ? `MCP resource not found: ${uri}` : `Recurso MCP no encontrado: ${uri}`,
          },
        };
      }

      return {
        jsonrpc: '2.0',
        id,
        error: {
          code: -32601,
          message: isEn ? `Unsupported MCP method: ${method}` : `Método MCP no soportado: ${method}`,
        },
      };
    } catch (err: any) {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          isError: true,
          content: [
            {
              type: 'text',
              text: isEn
                ? `Error executing ${method}: ${err.message}`
                : `Error ejecutando ${method}: ${err.message}`,
            },
          ],
        },
      };
    }
  };

  if (Array.isArray(payload)) {
    const results = (await Promise.all(payload.map(processSingle))).filter(Boolean);
    return results.length > 0 ? { status: 200, body: results } : { status: 202 };
  }

  const singleRes = await processSingle(payload);
  return singleRes ? { status: 200, body: singleRes } : { status: 202 };
}
