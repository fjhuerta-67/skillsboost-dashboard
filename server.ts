import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';

// Load .env
try {
  const envPath = path.join(process.cwd(), '.env');
  if (fs.existsSync(envPath)) {
    const envLines = fs.readFileSync(envPath, 'utf8').split('\n');
    for (const line of envLines) {
      const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
      if (match && process.env[match[1]] === undefined) {
        process.env[match[1]] = (match[2] || '').trim().replace(/^['"]|['"]$/g, '');
      }
    }
  }
} catch (e) {
  console.warn('Could not load .env file:', e);
}

import crypto from 'crypto';
import { storage } from './src/lib/storage';
import { syncService } from './src/lib/sync-service';
import { geminiAgent } from './src/lib/gemini-agent';
import {
  AppLanguage,
  normalizeLanguage,
  translateLabel,
  translateBackendText,
} from './src/lib/i18n';

function resolveRequestLang(req: express.Request): AppLanguage {
  const explicit = req.body?.lang || req.query?.lang;
  if (explicit) return normalizeLanguage(explicit, 'es');
  const accept = String(req.headers['accept-language'] || '').toLowerCase();
  if (accept.startsWith('en')) return 'en';
  return 'es';
}

async function startServer() {
  await storage.init();

  const app = express();
  app.set('trust proxy', true);
  const PORT = parseInt(process.env.PORT || '3000', 10);

  // Cloud Run / Kubernetes liveness & readiness probe (always unauthenticated)
  app.get('/healthz', async (_req, res) => {
    try {
      const rt = storage.getRuntimeInfo();
      const status = await storage.getSyncStatus();
      res.status(200).json({
        ok: true,
        runtimeEnv: rt.runtimeEnv,
        storageBackend: rt.storageBackend,
        gcsBucket: rt.gcsBucket || null,
        bqDataset:
          rt.storageBackend === 'bigquery' && rt.bqProjectId
            ? `${rt.bqProjectId}.${rt.bqDatasetId}`
            : null,
        geminiAuthMode: geminiAgent.getAuthMode(),
        activities: status?.counts?.activities || 0,
      });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Cloud Run Sync Job webhook to invalidate & reload RAM cache across instances
  app.post('/api/cron/refresh-cache', express.json(), async (req, res) => {
    try {
      const expectedToken = (process.env.CRON_REFRESH_TOKEN || '').trim();
      if (expectedToken) {
        const provided = String(req.headers['x-cron-token'] || '');
        const a = Buffer.from(provided);
        const b = Buffer.from(expectedToken);
        if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
          return res.status(401).json({ ok: false, error: 'Token de refresco inválido' });
        }
      }
      const refreshed = await storage.refreshFromCloudIfNeeded(true);
      if (refreshed) geminiAgent.clearCaches();
      const status = await storage.getSyncStatus();
      return res.json({ ok: true, refreshed, counts: status.counts });
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Optional HTTP Basic Auth guard when DASHBOARD_ACCESS_PASSWORD is set (useful on Cloud Run without IAP)
  const accessPassword = (process.env.DASHBOARD_ACCESS_PASSWORD || '').trim();
  if (accessPassword) {
    app.use((req, res, next) => {
      if (
        req.path.startsWith('/api/v1/') ||
        req.path === '/mcp' ||
        req.path === '/openapi.json' ||
        req.path === '/.well-known/agent.json'
      ) {
        return next();
      }
      const authHeader = req.headers.authorization || '';
      if (authHeader.startsWith('Basic ')) {
        const decoded = Buffer.from(authHeader.slice(6), 'base64').toString('utf8');
        const colonIdx = decoded.indexOf(':');
        const providedPass = colonIdx >= 0 ? decoded.slice(colonIdx + 1) : decoded;
        const a = Buffer.from(providedPass);
        const b = Buffer.from(accessPassword);
        if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
          return next();
        }
      }
      res.setHeader('WWW-Authenticate', 'Basic realm="Google Skills for Organizations v1.3"');
      return res.status(401).send('Autenticación requerida para acceder al tablero.');
    });
  }

  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // ==========================================
  // API ROUTES
  // ==========================================

  // Status and connectivity
  app.get('/api/status', async (_req, res) => {
    try {
      await storage.refreshFromCloudIfNeeded(false);
      const status = await storage.getSyncStatus();
      const apiCfg = storage.getApiConfig();
      const rt = storage.getRuntimeInfo();
      res.json({
        ok: true,
        status,
        isSyncing: syncService.isSyncing(),
        orgStats: storage.getOrgStats() || null,
        contractedLicenses: apiCfg.contractedLicenses || 500,
        geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
        hasSkillsCredentials: Boolean(
          apiCfg.accessKey &&
          apiCfg.secretKey &&
          apiCfg.organizationSlug
        ),
        organizationSlug: apiCfg.organizationSlug || '',
        runtime: {
          env: rt.runtimeEnv,
          storageBackend: rt.storageBackend,
          gcsBucket: rt.gcsBucket || null,
          bqDataset:
            rt.storageBackend === 'bigquery' && rt.bqProjectId
              ? `${rt.bqProjectId}.${rt.bqDatasetId}`
              : null,
          geminiAuthMode: geminiAgent.getAuthMode(),
          isCloudRun: rt.isCloudRun,
          lockSettings: rt.lockSettingsInCloud,
        },
      });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Settings Management (Secret Key is always masked on read)
  app.get('/api/settings', async (_req, res) => {
    try {
      const config = storage.getMaskedApiConfig();
      res.json({ ok: true, config });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/settings', async (req, res) => {
    try {
      let { accessKey, secretKey, organizationSlug, baseUrl, contractedLicenses } = req.body || {};
      const rt = storage.getRuntimeInfo();
      const currentCfg = storage.getApiConfig();

      const parsedLicenses =
        contractedLicenses !== undefined && Number(contractedLicenses) > 0
          ? Math.round(Number(contractedLicenses))
          : undefined;

      // In locked Cloud mode, Secret Manager owns API keys; only allow updating contractedLicenses
      if (rt.lockSettingsInCloud) {
        storage.saveApiConfig({
          ...(parsedLicenses ? { contractedLicenses: parsedLicenses } : {}),
        });
        geminiAgent.clearCaches();
        await storage.flushCloudPersist();
        return res.json({ ok: true, config: storage.getMaskedApiConfig() });
      }

      if (organizationSlug) {
        const urlMatch = organizationSlug.match(/organization\/([^/]+)/);
        if (urlMatch) {
          organizationSlug = urlMatch[1];
        }
        organizationSlug = organizationSlug.trim().replace(/^\/+|\/+$/g, '');
      }

      const trimmedSecret = typeof secretKey === 'string' ? secretKey.trim() : '';
      const isMaskedSecret = trimmedSecret.startsWith('••••') || trimmedSecret === '';
      const resolvedSecret = isMaskedSecret ? currentCfg.secretKey : trimmedSecret;

      storage.saveApiConfig({
        accessKey: accessKey !== undefined ? accessKey.trim() : currentCfg.accessKey,
        secretKey: resolvedSecret,
        organizationSlug:
          organizationSlug !== undefined ? organizationSlug.trim() : currentCfg.organizationSlug,
        baseUrl: baseUrl?.trim() || currentCfg.baseUrl || 'https://www.skills.google/api/v2',
        ...(parsedLicenses ? { contractedLicenses: parsedLicenses } : {}),
      });
      geminiAgent.clearCaches();
      await storage.flushCloudPersist();
      res.json({ ok: true, config: storage.getMaskedApiConfig() });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/settings/test', async (req, res) => {
    try {
      let { accessKey, secretKey, organizationSlug, baseUrl } = req.body || {};
      const currentCfg = storage.getApiConfig();

      if (organizationSlug) {
        const urlMatch = organizationSlug.match(/organization\/([^/]+)/);
        if (urlMatch) {
          organizationSlug = urlMatch[1];
        }
        organizationSlug = organizationSlug.trim().replace(/^\/+|\/+$/g, '');
      } else {
        organizationSlug = currentCfg.organizationSlug;
      }

      const trimmedSecret = typeof secretKey === 'string' ? secretKey.trim() : '';
      const resolvedSecret =
        !trimmedSecret || trimmedSecret.startsWith('••••') ? currentCfg.secretKey : trimmedSecret;
      const resolvedAccessKey = (accessKey || '').trim() || currentCfg.accessKey;

      const { SkillsApiClient } = await import('./src/lib/skills-client');
      const testClient = new SkillsApiClient({
        accessKey: resolvedAccessKey,
        secretKey: resolvedSecret,
        organizationSlug,
        baseUrl: (baseUrl || '').trim() || currentCfg.baseUrl,
      });

      await testClient.getAuthToken(true);
      let catalogTested = false;
      let itemCount = 0;

      if (organizationSlug) {
        try {
          const items = await testClient.fetchLearningCatalog(1, 5);
          catalogTested = true;
          itemCount = items.length;
        } catch (catErr: any) {
          return res.json({
            ok: false,
            authenticated: true,
            error: `La autenticación fue exitosa, pero la solicitud de catálogo para el slug '${organizationSlug}' falló: ${catErr.message}. Verifica el slug de la organización.`,
          });
        }
      }

      res.json({
        ok: true,
        authenticated: true,
        catalogTested,
        itemCount,
        message: catalogTested
          ? `¡Conexión verificada! Conectado exitosamente a la API de Google Skills y catálogo recuperado para '${organizationSlug}'.`
          : `¡Autenticación exitosa! La Clave de Acceso y la Clave Secreta están activas. Ingresa el slug de la organización para obtener sus datos.`,
      });
    } catch (err: any) {
      res.json({ ok: false, error: err.message });
    }
  });

  // Trigger sync (Live async background worker or immediate Demo toggle)
  app.post('/api/sync', async (req, res) => {
    try {
      const { forceDemo, startDate, endDate } = req.body || {};
      const apiCfg = storage.getApiConfig();
      const canRunLive = Boolean(
        !forceDemo && apiCfg.accessKey && apiCfg.secretKey && apiCfg.organizationSlug
      );

      if (!canRunLive) {
        const status = await syncService.sync({ forceDemo: true });
        geminiAgent.clearCaches();
        return res.json({ ok: true, async: false, status });
      }

      if (syncService.isSyncing()) {
        const status = await storage.getSyncStatus();
        return res.json({ ok: true, async: true, status });
      }

      const initialStatus = await storage.updateSyncStatus({
        status: 'syncing',
        message:
          'Iniciando sincronización histórica completa con Google Skills API v2 (puede tardar de 2 a 5 minutos)...',
      });

      // Run in background so large enterprise org reports do not hit HTTP request timeouts
      syncService
        .sync({ forceDemo: false, startDate, endDate })
        .then(() => geminiAgent.clearCaches())
        .catch((err) => console.error('Background sync error:', err));

      res.json({ ok: true, async: true, status: initialStatus });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Catalog
  app.get('/api/catalog', async (req, res) => {
    try {
      const catalog = await storage.getCatalog();
      res.json({ ok: true, catalog });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Module 1: Overall Dashboard Stats
  app.get('/api/analytics/overall', async (req, res) => {
    try {
      const stats = await storage.computeOverallStats();
      res.json({ ok: true, stats });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Module 2: Team Analytics
  app.get('/api/analytics/teams', async (req, res) => {
    try {
      const teamSlug = req.query.slug as string | undefined;
      const teams = await storage.computeTeamStats(teamSlug);
      res.json({ ok: true, teams });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Members list
  app.get('/api/analytics/members', async (req, res) => {
    try {
      const members = await storage.getMembers();
      res.json({ ok: true, members });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Module 2 Drilldown: Individual Member
  app.get('/api/analytics/members/:email', async (req, res) => {
    try {
      const email = decodeURIComponent(req.params.email);
      const drilldown = await storage.computeMemberDrilldown(email);
      if (!drilldown) {
        return res.status(404).json({ ok: false, error: 'Estudiante no encontrado' });
      }
      res.json({ ok: true, member: drilldown });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Module 2 AI Profile Summary & Certification Readiness (Google Gemini)
  app.get('/api/analytics/members/:email/ai-summary', async (req, res) => {
    try {
      const email = decodeURIComponent(req.params.email);
      const forceRefresh = req.query.refresh === 'true';
      const lang = resolveRequestLang(req);
      const summary = await geminiAgent.generateMemberSummary(email, forceRefresh, lang);
      if (!summary) {
        return res
          .status(404)
          .json({ ok: false, error: lang === 'en' ? 'Learner not found' : 'Learner no encontrado' });
      }
      res.json({ ok: true, summary });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/ai/member-summary', async (req, res) => {
    try {
      const email = String(req.body?.email || '').trim();
      const forceRefresh = Boolean(req.body?.forceRefresh || req.body?.refresh);
      const lang = resolveRequestLang(req);
      if (!email) {
        return res
          .status(400)
          .json({ ok: false, error: lang === 'en' ? 'Email is required' : 'Se requiere correo' });
      }
      const summary = await geminiAgent.generateMemberSummary(email, forceRefresh, lang);
      if (!summary) {
        return res
          .status(404)
          .json({ ok: false, error: lang === 'en' ? 'Learner not found' : 'Estudiante no encontrado' });
      }
      res.json({ ok: true, summary });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // NEW DASHBOARD 1: Adoption, Licenses & Retention (ROI)
  app.get('/api/analytics/adoption', async (req, res) => {
    try {
      const adoption = await storage.computeAdoptionStats();
      res.json({ ok: true, adoption });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // NEW DASHBOARD 2: Skill Gap Matrix & Technical Maturity
  app.get('/api/analytics/skill-matrix', async (req, res) => {
    try {
      const matrix = await storage.computeSkillMatrix();
      res.json({ ok: true, matrix });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // NEW DASHBOARD 3: Learning Paths & Certification Readiness
  app.get('/api/analytics/certifications', async (req, res) => {
    try {
      const certifications = await storage.computeCertificationStats();
      res.json({ ok: true, certifications });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // NEW DASHBOARD 4: Executive Team Benchmarking
  app.get('/api/analytics/benchmarking', async (req, res) => {
    try {
      const benchmarking = await storage.computeBenchmarkingStats();
      res.json({ ok: true, benchmarking });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // NEW DASHBOARD 5: Quarterly Goals / OKRs CRUD & Progress
  app.get('/api/goals', async (req, res) => {
    try {
      const progress = await storage.computeGoalsProgress();
      res.json({ ok: true, ...progress });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/goals', async (req, res) => {
    try {
      const body = req.body || {};
      const goal = {
        id: body.id || `okr-${Date.now()}`,
        team_slug: body.team_slug || 'org-all',
        title: (body.title || 'Nueva Meta Trimestral').trim(),
        targetHoursPerMember: Number(body.targetHoursPerMember) || 5,
        targetAdoptionRate: Number(body.targetAdoptionRate) || 60,
        targetCategory: body.targetCategory || undefined,
        targetCategoryCompletions: body.targetCategoryCompletions ? Number(body.targetCategoryCompletions) : undefined,
        quarterLabel: (body.quarterLabel || 'Q4 2026').trim(),
      };
      await storage.upsertGoal(goal);
      const progress = await storage.computeGoalsProgress();
      res.json({ ok: true, ...progress });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.delete('/api/goals/:id', async (req, res) => {
    try {
      await storage.deleteGoal(req.params.id);
      const progress = await storage.computeGoalsProgress();
      res.json({ ok: true, ...progress });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Executive CSV Data Export (Activities or Roster Adoption)
  app.get('/api/export/csv', async (req, res) => {
    try {
      const type = (req.query.type as string) || 'activities';
      const lang = resolveRequestLang(req);
      const isEn = lang === 'en';
      const escapeCsv = (val: unknown) => {
        const rawStr = val === null || val === undefined ? '' : String(val);
        const safeStr =
          /^[=+\-@]/.test(rawStr) && !/^-\d+(\.\d+)?$/.test(rawStr) ? `'${rawStr}` : rawStr;
        if (safeStr.includes(',') || safeStr.includes('"') || safeStr.includes('\n')) {
          return `"${safeStr.replace(/"/g, '""')}"`;
        }
        return safeStr;
      };

      let csvContent = '\uFEFF'; // UTF-8 BOM for Excel
      let filename = isEn ? `skills-report-${type}.csv` : `reporte-skills-${type}.csv`;

      if (type === 'adoption') {
        const adoption = await storage.computeAdoptionStats();
        csvContent +=
          (isEn
            ? [
                'Full Name',
                'Email',
                'Team',
                'Invitation Status',
                'Usage Status',
                'Activities Started',
                'Activities Completed',
                'Hours Spent',
                'Last Activity',
                'Days Inactive',
              ]
            : [
                'Nombre',
                'Correo Electronico',
                'Equipo',
                'Estado Invitacion',
                'Estado Uso',
                'Actividades Iniciadas',
                'Actividades Completadas',
                'Horas Invertidas',
                'Ultima Actividad',
                'Dias Sin Actividad',
              ]
          ).join(',') + '\n';

        for (const m of adoption.memberStatuses) {
          csvContent +=
            [
              escapeCsv(m.name),
              escapeCsv(m.email),
              escapeCsv(translateBackendText(m.team_name, lang)),
              escapeCsv(translateLabel(m.inviteStatus, lang)),
              escapeCsv(translateBackendText(m.riskStatus, lang)),
              m.activitiesStarted,
              m.activitiesCompleted,
              m.hoursSpent,
              escapeCsv(m.lastActivityDate || (isEn ? 'No activity' : 'Sin actividad')),
              m.daysSinceLastActivity ?? 'N/A',
            ].join(',') + '\n';
        }
        filename = isEn ? 'license-adoption-report.csv' : 'reporte-adopcion-licencias.csv';
      } else {
        const activities = await storage.getActivities();
        csvContent +=
          (isEn
            ? [
                'Learner',
                'Email',
                'Team',
                'Activity',
                'Type',
                'Category',
                'Parent Path / Certification',
                'Passed',
                'Score',
                'Max Score',
                'Minutes Spent',
                'Date Started',
                'Date Completed',
              ]
            : [
                'Estudiante',
                'Correo Electronico',
                'Equipo',
                'Actividad',
                'Tipo',
                'Categoria',
                'Ruta / Certificacion Padre',
                'Aprobado',
                'Calificacion',
                'Puntaje Maximo',
                'Minutos Invertidos',
                'Fecha Inicio',
                'Fecha Finalizacion',
              ]
          ).join(',') + '\n';

        for (const a of activities) {
          csvContent +=
            [
              escapeCsv(a.memberName || a.Member),
              escapeCsv(a.Member),
              escapeCsv(
                translateBackendText(a.team_name || 'Miembro de la Organización', lang)
              ),
              escapeCsv(a.Activity),
              escapeCsv(translateLabel(a['Activity Type'], lang)),
              escapeCsv(translateLabel(a.category || '', lang)),
              escapeCsv(a['Parent Name'] || ''),
              a.Passed === 'true' ? (isEn ? 'Yes' : 'Sí') : 'No',
              escapeCsv(a['Given Score']),
              escapeCsv(a['Maximum Score']),
              escapeCsv(a['Learning time (minutes)']),
              escapeCsv(a['Date started']),
              escapeCsv(a['Date completed']),
            ].join(',') + '\n';
        }
        filename = isEn ? 'training-activities-log.csv' : 'sabana-actividades-capacitacion.csv';
      }

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(csvContent);
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Executive Monthly AI Summary Generator
  app.post(['/api/ai/executive-report', '/api/reports/executive-summary'], async (req, res) => {
    try {
      const lang = resolveRequestLang(req);
      const result = await geminiAgent.generateExecutiveReport(lang);
      res.json({ ok: true, ...result });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // NEW DASHBOARD 6: AI Curriculum Builder
  app.get('/api/curricula', async (req, res) => {
    try {
      const curricula = await storage.getCurricula();
      res.json({ ok: true, curricula });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.post(['/api/ai/curriculum', '/api/curricula/generate'], async (req, res) => {
    try {
      const lang = resolveRequestLang(req);
      const { teamSlug, targetRole, weeksCount, hoursPerWeek } = req.body || {};
      const defaultRole =
        lang === 'en' ? 'Cloud & Generative AI Architect' : 'Arquitecto Cloud e IA Generativa';
      const plan = await geminiAgent.generateCurriculumPlan({
        teamSlug: teamSlug || 'org-all',
        targetRole: (targetRole || defaultRole).trim(),
        weeksCount: Math.min(12, Math.max(1, Number(weeksCount) || 4)),
        hoursPerWeek: Math.min(20, Math.max(1, Number(hoursPerWeek) || 3)),
        lang,
      });
      const curricula = await storage.getCurricula();
      res.json({ ok: true, plan, curricula });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.delete('/api/curricula/:id', async (req, res) => {
    try {
      const curricula = await storage.deleteCurriculum(req.params.id);
      res.json({ ok: true, curricula });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // NEW DASHBOARD 7: Nudge & Engagement Hub
  app.get('/api/campaigns/segments', async (req, res) => {
    try {
      const segments = await storage.computeNudgeSegments();
      res.json({ ok: true, segments });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.post(['/api/ai/nudge-campaign', '/api/campaigns/generate'], async (req, res) => {
    try {
      const lang = resolveRequestLang(req);
      const { segmentId, channel, tone } = req.body || {};
      const draft = await geminiAgent.generateNudgeCampaign({
        segmentId: segmentId || 'inactive_zero',
        channel: channel === 'chat' ? 'chat' : 'email',
        tone: tone || 'motivacional',
        lang,
      });
      res.json({ ok: true, draft });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // NEW DASHBOARD 8: Internal Talent Finder & SME Directory
  app.get('/api/analytics/talent', async (req, res) => {
    try {
      const q = (req.query.q as string) || '';
      const directory = await storage.searchInternalTalent(q);
      res.json({ ok: true, directory });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // NEW DASHBOARD 9: Gamification & Enterprise Cloud League
  app.get('/api/analytics/gamification', async (req, res) => {
    try {
      const gamification = await storage.computeGamificationStats();
      res.json({ ok: true, gamification });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // NEW DASHBOARD 10: Learning Pulse & Study Habits Heatmap
  app.get('/api/analytics/learning-pulse', async (req, res) => {
    try {
      const pulse = await storage.computeLearningPulse();
      res.json({ ok: true, pulse });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // NEW DASHBOARD 11: Financial Simulator Baseline
  app.get('/api/analytics/finance', async (req, res) => {
    try {
      const finance = await storage.computeFinanceBaseline();
      res.json({ ok: true, finance });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Module 3: Google Gemini Intelligence Engine
  app.post('/api/ai/query', async (req, res) => {
    try {
      const lang = resolveRequestLang(req);
      const { query, history } = req.body || {};
      if (!query || typeof query !== 'string') {
        return res.status(400).json({
          ok: false,
          error: lang === 'en' ? 'A text query is required' : 'Se requiere una consulta de texto',
        });
      }
      const response = await geminiAgent.query(query, history, lang);
      res.json({ ok: true, ...response });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // ==========================================
  // MODULE 12: GOOGLE SKILLS ADMIN CONSOLE & COHORT PUSH
  // ==========================================
  const parseEmailBatch = (raw: unknown): string[] => {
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
  };

  const slugifyTeam = (input: string): string =>
    (input || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60);

  app.get('/api/admin/skills/overview', async (_req, res) => {
    try {
      const { SkillsApiClient } = await import('./src/lib/skills-client');
      const client = new SkillsApiClient();
      const overview = await storage.getAdminSkillsOverview(client.isConfigured());
      res.json({ ok: true, overview });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/admin/skills/teams', async (req, res) => {
    try {
      const { name, slug, description } = req.body || {};
      const cleanName = String(name || '').trim();
      const cleanSlug = slugifyTeam(String(slug || cleanName));
      const cleanDesc = String(description || `Cohorte / Equipo ${cleanName}`).trim();

      if (!cleanName || !cleanSlug) {
        return res.status(400).json({
          ok: false,
          error: 'Se requiere un nombre y un identificador (slug) válido para el equipo.',
        });
      }

      const { SkillsApiClient } = await import('./src/lib/skills-client');
      const client = new SkillsApiClient();
      const isLive = client.isConfigured();

      if (isLive) {
        await client.createTeam({
          name: cleanName,
          slug: cleanSlug,
          description: cleanDesc,
        });
      }

      const team = storage.upsertTeamRecord({
        name: cleanName,
        slug: cleanSlug,
        description: cleanDesc,
        active: true,
      });

      storage.recordAdminLog({
        action: 'create_team',
        mode: isLive ? 'live' : 'demo',
        team_slug: team.slug,
        team_name: team.name,
        summary: `Equipo "${team.name}" (${team.slug}) creado exitosamente.`,
        affectedCount: 1,
      });

      await storage.flushCloudPersist();
      const overview = await storage.getAdminSkillsOverview(isLive);
      res.json({ ok: true, mode: isLive ? 'live' : 'demo', team, overview });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.put('/api/admin/skills/teams/:slug', async (req, res) => {
    try {
      const teamSlug = decodeURIComponent(req.params.slug).trim();
      const { name, description, active } = req.body || {};

      const { SkillsApiClient } = await import('./src/lib/skills-client');
      const client = new SkillsApiClient();
      const isLive = client.isConfigured();

      if (isLive) {
        if (name !== undefined || description !== undefined) {
          await client.updateTeam(teamSlug, {
            ...(name !== undefined ? { name: String(name).trim() } : {}),
            ...(description !== undefined ? { description: String(description).trim() } : {}),
          });
        }
        if (typeof active === 'boolean') {
          await client.setTeamActiveState(teamSlug, active);
        }
      }

      const updated = storage.updateTeamRecord(teamSlug, {
        ...(name !== undefined ? { name: String(name) } : {}),
        ...(description !== undefined ? { description: String(description) } : {}),
        ...(typeof active === 'boolean' ? { active } : {}),
      });

      if (!updated) {
        return res.status(404).json({ ok: false, error: 'Equipo no encontrado.' });
      }

      storage.recordAdminLog({
        action: typeof active === 'boolean' && name === undefined && description === undefined
          ? 'toggle_team_state'
          : 'update_team',
        mode: isLive ? 'live' : 'demo',
        team_slug: updated.slug,
        team_name: updated.name,
        summary:
          typeof active === 'boolean' && name === undefined && description === undefined
            ? `Estado del equipo "${updated.name}" actualizado a ${active ? 'Habilitado' : 'Archivado'}.`
            : `Nombre y/o descripción actualizados en el equipo "${updated.name}".`,
      });

      await storage.flushCloudPersist();
      const overview = await storage.getAdminSkillsOverview(isLive);
      res.json({ ok: true, mode: isLive ? 'live' : 'demo', team: updated, overview });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/admin/skills/teams/:slug/enroll', async (req, res) => {
    try {
      const teamSlug = decodeURIComponent(req.params.slug).trim();
      const emails = parseEmailBatch(req.body?.emails);
      const assignLicenses = req.body?.assignLicenses !== false;

      if (emails.length === 0) {
        return res.status(400).json({
          ok: false,
          error: 'Ingresa al menos un correo electrónico válido para inscribir.',
        });
      }

      const { SkillsApiClient } = await import('./src/lib/skills-client');
      const client = new SkillsApiClient();
      const isLive = client.isConfigured();

      if (isLive) {
        await client.inviteTeamMembers(teamSlug, emails);
        if (assignLicenses) {
          await client.assignTeamLicenses(teamSlug, emails);
        }
      }

      const stats = storage.enrollTeamMembersRecords(teamSlug, emails, assignLicenses);
      const teams = await storage.getTeams();
      const teamName = teams.find((t) => t.slug === teamSlug)?.name || teamSlug;

      storage.recordAdminLog({
        action: 'enroll_members',
        mode: isLive ? 'live' : 'demo',
        team_slug: teamSlug,
        team_name: teamName,
        summary: `Inscritos ${emails.length} colaborador(es) en "${teamName}"${
          assignLicenses ? ' con activación inmediata de licencia en bloque.' : ' (invitación enviada).'
        }`,
        affectedCount: emails.length,
      });

      await storage.flushCloudPersist();
      const overview = await storage.getAdminSkillsOverview(isLive);
      res.json({ ok: true, mode: isLive ? 'live' : 'demo', enrolled: emails.length, stats, overview });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.put('/api/admin/skills/teams/:slug/licenses', async (req, res) => {
    try {
      const teamSlug = decodeURIComponent(req.params.slug).trim();
      const emails = parseEmailBatch(req.body?.emails);
      const action: 'assign' | 'remove' = req.body?.action === 'remove' ? 'remove' : 'assign';

      if (emails.length === 0) {
        return res.status(400).json({
          ok: false,
          error: 'Selecciona al menos un correo electrónico para gestionar licencias.',
        });
      }

      const { SkillsApiClient } = await import('./src/lib/skills-client');
      const client = new SkillsApiClient();
      const isLive = client.isConfigured();

      if (isLive) {
        if (action === 'assign') {
          await client.assignTeamLicenses(teamSlug, emails);
        } else {
          await client.removeTeamLicenses(teamSlug, emails);
        }
      }

      const result = storage.updateTeamMemberLicenses(teamSlug, emails, action);
      const teams = await storage.getTeams();
      const teamName = teams.find((t) => t.slug === teamSlug)?.name || teamSlug;

      storage.recordAdminLog({
        action: action === 'assign' ? 'assign_licenses' : 'remove_licenses',
        mode: isLive ? 'live' : 'demo',
        team_slug: teamSlug,
        team_name: teamName,
        summary:
          action === 'assign'
            ? `Activadas ${emails.length} licencia(s) en bloque para "${teamName}".`
            : `Liberadas ${emails.length} licencia(s) en bloque en "${teamName}".`,
        affectedCount: emails.length,
      });

      await storage.flushCloudPersist();
      const overview = await storage.getAdminSkillsOverview(isLive);
      res.json({ ok: true, mode: isLive ? 'live' : 'demo', ...result, overview });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Automated Curriculum Cohort Push to Google Skills
  app.post('/api/curricula/:id/deploy', async (req, res) => {
    try {
      const planId = decodeURIComponent(req.params.id).trim();
      const curricula = await storage.getCurricula();
      const plan = curricula.find((c) => c.id === planId);
      if (!plan) {
        return res.status(404).json({ ok: false, error: 'Ruta curricular no encontrada.' });
      }

      const {
        createNewTeam = true,
        teamName,
        teamSlug,
        description,
        emails: rawEmails,
        assignLicenses = true,
      } = req.body || {};

      const emails = parseEmailBatch(rawEmails);
      const defaultCohortName = `Ruta IA: ${plan.targetRole}`.slice(0, 80);
      const resolvedName = String(teamName || defaultCohortName).trim();
      const resolvedSlug = createNewTeam
        ? slugifyTeam(String(teamSlug || resolvedName))
        : String(teamSlug || plan.team_slug).trim();

      if (!resolvedSlug || resolvedSlug === 'org-all') {
        return res.status(400).json({
          ok: false,
          error: 'Especifica un equipo destino o crea una nueva cohorte para empujar la ruta.',
        });
      }

      const defaultDescription = [
        `${plan.targetRole} (${plan.weeksCount} semanas • ${plan.hoursPerWeek}h/sem).`,
        plan.executiveSummary,
        ...plan.weeks.map(
          (w) =>
            `S${w.weekNumber} ${w.theme}: ` +
            w.modules.map((m) => `${m.name} (${m.url})`).join(' | ')
        ),
      ]
        .join(' ')
        .slice(0, 950);

      const resolvedDesc = String(description || defaultDescription).trim();

      const { SkillsApiClient } = await import('./src/lib/skills-client');
      const client = new SkillsApiClient();
      const isLive = client.isConfigured();

      if (isLive) {
        if (createNewTeam) {
          try {
            await client.createTeam({
              name: resolvedName,
              slug: resolvedSlug,
              description: resolvedDesc,
            });
          } catch {
            // If slug already exists in Google Skills, update its description gracefully
            await client.updateTeam(resolvedSlug, {
              name: resolvedName,
              description: resolvedDesc,
            });
          }
        } else {
          await client.updateTeam(resolvedSlug, {
            description: resolvedDesc,
          });
        }

        if (emails.length > 0) {
          await client.inviteTeamMembers(resolvedSlug, emails);
          if (assignLicenses) {
            await client.assignTeamLicenses(resolvedSlug, emails);
          }
        }
      }

      const teamObj = createNewTeam
        ? storage.upsertTeamRecord({
            name: resolvedName,
            slug: resolvedSlug,
            description: resolvedDesc,
            active: true,
          })
        : storage.updateTeamRecord(resolvedSlug, { description: resolvedDesc }) ||
          storage.upsertTeamRecord({
            name: resolvedName,
            slug: resolvedSlug,
            description: resolvedDesc,
            active: true,
          });

      if (emails.length > 0) {
        storage.enrollTeamMembersRecords(teamObj.slug, emails, Boolean(assignLicenses));
      }

      const updatedPlan = {
        ...plan,
        team_slug: teamObj.slug,
        team_name: teamObj.name,
        deployedTeamSlug: teamObj.slug,
        deployedTeamName: teamObj.name,
        deployedAt: new Date().toISOString(),
        deploymentMode: (isLive ? 'live' : 'demo') as 'live' | 'demo',
        enrolledCount:
          emails.length > 0
            ? emails.length
            : (await storage.getMembers()).filter((m) => m.team_slug === teamObj.slug).length,
        licensesAssignedCount: assignLicenses ? emails.length : 0,
      };

      const updatedCurricula = await storage.saveCurriculum(updatedPlan);

      storage.recordAdminLog({
        action: 'deploy_curriculum',
        mode: isLive ? 'live' : 'demo',
        team_slug: teamObj.slug,
        team_name: teamObj.name,
        summary: `Ruta "${plan.targetRole}" empujada a cohorte "${teamObj.name}" (${
          emails.length
        } alumno(s) inscrito(s)${assignLicenses && emails.length > 0 ? ' con licencia activa' : ''}).`,
        affectedCount: emails.length || 1,
      });

      await storage.flushCloudPersist();
      const compliance = await storage.computeCurriculumCompliance();
      res.json({
        ok: true,
        mode: isLive ? 'live' : 'demo',
        plan: updatedPlan,
        curricula: updatedCurricula,
        compliance,
      });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // ==========================================
  // MODULE 13: CURRICULUM COMPLIANCE & ACTIVITY TRACKING DASHBOARDS
  // ==========================================
  app.get('/api/analytics/curriculum-compliance', async (req, res) => {
    try {
      const planId = (req.query.planId as string) || undefined;
      const compliance = await storage.computeCurriculumCompliance(planId);
      res.json({ ok: true, ...compliance });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.get('/api/analytics/activity-tracking', async (req, res) => {
    try {
      const statusRaw = (req.query.status as string) || 'all';
      const validStatus = ['all', 'passed', 'in_progress', 'failed'].includes(statusRaw)
        ? (statusRaw as 'all' | 'passed' | 'in_progress' | 'failed')
        : 'all';
      const tracking = await storage.computeActivityTrackingStats({
        q: (req.query.q as string) || '',
        teamSlug: (req.query.teamSlug as string) || 'all',
        activityType: (req.query.activityType as string) || 'all',
        category: (req.query.category as string) || 'all',
        status: validStatus,
        startDate: (req.query.startDate as string) || '',
        endDate: (req.query.endDate as string) || '',
        page: Number(req.query.page) || 1,
        pageSize: Number(req.query.pageSize) || 50,
      });
      res.json({ ok: true, tracking });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // ==========================================
  // MODULE 14: GEMINI ENTERPRISE API, OPENAPI 3.0, MCP SERVER & A2A
  // ==========================================
  const resolvePublicBaseUrl = (req: express.Request): string => {
    const configured = (process.env.CLOUD_RUN_SERVICE_URL || '').trim().replace(/\/+$/, '');
    if (configured) return configured;
    const hostHeader = String(req.headers['x-forwarded-host'] || req.get('host') || `localhost:${PORT}`)
      .split(',')[0]
      .trim();
    const isCloudHost = Boolean(process.env.K_SERVICE) || hostHeader.endsWith('.run.app');
    const protoHeader = isCloudHost
      ? 'https'
      : String(req.headers['x-forwarded-proto'] || req.protocol || 'http')
          .split(',')[0]
          .trim();
    return `${protoHeader}://${hostHeader}`;
  };

  const authenticateAgentRequest = (
    req: express.Request,
    res: express.Response,
    requiredScope: 'analytics:read' | 'skills:write'
  ): { ok: boolean; scopes: ('analytics:read' | 'skills:write')[] } => {
    const isEn = resolveRequestLang(req) === 'en';
    const authHeader = String(req.headers.authorization || '').trim();
    const xApiKey = String(req.headers['x-api-key'] || '').trim();
    const bearerToken = authHeader.toLowerCase().startsWith('bearer ')
      ? authHeader.slice(7).trim()
      : '';
    const candidateToken = bearerToken || xApiKey;

    if (candidateToken) {
      const check = storage.verifyAgentApiKey(candidateToken);
      if (!check.valid) {
        res.status(401).json({
          ok: false,
          error: isEn
            ? 'Invalid or revoked API Key. Generate an active key in the "API & Gemini Enterprise" tab.'
            : 'API Key inválida o revocada. Genera una llave activa en la pestaña "API & Gemini Enterprise".',
        });
        return { ok: false, scopes: [] };
      }
      if (!check.scopes.includes(requiredScope)) {
        res.status(403).json({
          ok: false,
          error: isEn
            ? `Insufficient permissions: this operation requires scope "${requiredScope}".`
            : `Permiso insuficiente: esta operación requiere el scope "${requiredScope}".`,
        });
        return { ok: false, scopes: [] };
      }
      return { ok: true, scopes: check.scopes };
    }

    // Allow authenticated Google Cloud Run IAP callers (OAuth2 / OIDC Service Account)
    const hasIapAssertion = Boolean(req.headers['x-goog-iap-jwt-assertion']);
    if (hasIapAssertion) {
      return { ok: true, scopes: ['analytics:read', 'skills:write'] };
    }

    res.status(401).json({
      ok: false,
      error: isEn
        ? 'Authentication required: send "Authorization: Bearer sbk_..." (or "X-API-Key") or connect via OAuth/OIDC with Cloud Run IAP.'
        : 'Autenticación requerida: envía "Authorization: Bearer sbk_..." (o "X-API-Key") o conecta mediante OAuth/OIDC con Cloud Run IAP.',
    });
    return { ok: false, scopes: [] };
  };

  // UI Management: List, Create & Revoke SHA-256 Agent API Keys
  app.get('/api/admin/api-keys', async (req, res) => {
    try {
      const lang = resolveRequestLang(req);
      const { getLocalizedToolsCatalog } = await import('./src/lib/agent-api');
      const baseUrl = resolvePublicBaseUrl(req);
      const rt = storage.getRuntimeInfo();
      res.json({
        ok: true,
        overview: {
          baseUrl,
          openApiUrl: `${baseUrl}/openapi.json`,
          mcpEndpointUrl: `${baseUrl}/mcp`,
          a2aAgentCardUrl: `${baseUrl}/.well-known/agent.json`,
          hasEnvMasterKey: Boolean((process.env.AGENT_API_KEY || '').trim()),
          isCloudRun: rt.isCloudRun,
          keys: storage.listAgentApiKeys(),
          toolsCatalog: getLocalizedToolsCatalog(lang).map((t) => ({
            name: t.name,
            method: t.method,
            restPath: t.restPath,
            requiredScope: t.requiredScope,
            description: t.summary,
          })),
        },
      });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/admin/api-keys', async (req, res) => {
    try {
      const { name, allowWrite, scopes: requestedScopes } = req.body || {};
      const wantsWrite =
        Boolean(allowWrite) ||
        (Array.isArray(requestedScopes) && requestedScopes.includes('skills:write'));
      const scopes: ('analytics:read' | 'skills:write')[] = wantsWrite
        ? ['analytics:read', 'skills:write']
        : ['analytics:read'];
      const created = storage.createAgentApiKey(String(name || 'Gemini Enterprise Agent'), scopes);
      await storage.flushCloudPersist();
      res.json({
        ok: true,
        rawKey: created.rawKey,
        record: created.record,
        keys: storage.listAgentApiKeys(),
      });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.delete('/api/admin/api-keys/:id', async (req, res) => {
    try {
      const keys = storage.revokeAgentApiKey(decodeURIComponent(req.params.id));
      await storage.flushCloudPersist();
      res.json({ ok: true, keys });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Internal UI Playground endpoint (protected by Dashboard Basic Auth / IAP, never exposed as an unauthenticated header bypass)
  app.post('/api/admin/playground', async (req, res) => {
    try {
      const lang = resolveRequestLang(req);
      const isEn = lang === 'en';
      const { toolName, args, apiKey } = req.body || {};
      const { AGENT_TOOLS_CATALOG, executeAgentTool } = await import('./src/lib/agent-api');
      const toolDef = AGENT_TOOLS_CATALOG.find((t) => t.name === String(toolName || ''));
      if (!toolDef) {
        return res.status(400).json({
          ok: false,
          error: isEn ? `Unknown tool: ${toolName}` : `Herramienta desconocida: ${toolName}`,
        });
      }

      const trimmedKey = String(apiKey || '').trim();
      if (trimmedKey) {
        const check = storage.verifyAgentApiKey(trimmedKey);
        if (!check.valid) {
          return res.status(401).json({
            ok: false,
            error: isEn
              ? 'Invalid or revoked API Key provided in Playground.'
              : 'La API Key ingresada en el probador es inválida o fue revocada.',
          });
        }
        if (!check.scopes.includes(toolDef.requiredScope)) {
          return res.status(403).json({
            ok: false,
            error: isEn
              ? `Insufficient scope: tool "${toolDef.name}" requires "${toolDef.requiredScope}".`
              : `Scope insuficiente: la herramienta "${toolDef.name}" requiere "${toolDef.requiredScope}".`,
          });
        }
      } else if (toolDef.requiredScope !== 'analytics:read') {
        return res.status(403).json({
          ok: false,
          error: isEn
            ? `Write operations require pasting an active API Key with scope "${toolDef.requiredScope}".`
            : `Las operaciones de escritura requieren pegar una API Key activa con scope "${toolDef.requiredScope}".`,
        });
      }

      const data = await executeAgentTool(toolDef.name, { ...(args || {}), lang });
      return res.json({ ok: true, tool: toolDef.name, data });
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Public Discovery Contracts: OpenAPI 3.0.3 & A2A Agent Card
  app.get(['/openapi.json', '/api/v1/openapi.json'], async (req, res) => {
    try {
      const lang = resolveRequestLang(req);
      const { buildOpenApiSpec } = await import('./src/lib/agent-api');
      res.json(buildOpenApiSpec(resolvePublicBaseUrl(req), lang));
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.get('/.well-known/agent.json', async (req, res) => {
    try {
      const lang = resolveRequestLang(req);
      const { buildA2AAgentCard } = await import('./src/lib/agent-api');
      res.json(buildA2AAgentCard(resolvePublicBaseUrl(req), lang));
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // REST v1 Agent Endpoints (for Gemini Enterprise OpenAPI Tools & ADK)
  app.get('/api/v1/agent/kpis', async (req, res) => {
    if (!authenticateAgentRequest(req, res, 'analytics:read').ok) return;
    try {
      const { executeAgentTool } = await import('./src/lib/agent-api');
      const data = await executeAgentTool('get_organization_kpis', {});
      res.json({ ok: true, tool: 'get_organization_kpis', data });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.get('/api/v1/agent/teams', async (req, res) => {
    if (!authenticateAgentRequest(req, res, 'analytics:read').ok) return;
    try {
      const { executeAgentTool } = await import('./src/lib/agent-api');
      const data = await executeAgentTool('list_teams_and_benchmarks', {
        teamSlug: req.query.teamSlug,
      });
      res.json({ ok: true, tool: 'list_teams_and_benchmarks', data });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.get('/api/v1/agent/talent', async (req, res) => {
    if (!authenticateAgentRequest(req, res, 'analytics:read').ok) return;
    try {
      const { executeAgentTool } = await import('./src/lib/agent-api');
      const data = await executeAgentTool('search_cloud_talent_and_vouchers', {
        skill: req.query.skill,
        limit: req.query.limit,
      });
      res.json({ ok: true, tool: 'search_cloud_talent_and_vouchers', data });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.get('/api/v1/agent/members/:email', async (req, res) => {
    if (!authenticateAgentRequest(req, res, 'analytics:read').ok) return;
    try {
      const { executeAgentTool } = await import('./src/lib/agent-api');
      const data = await executeAgentTool('get_member_learning_profile', {
        email: decodeURIComponent(req.params.email),
      });
      res.json({ ok: true, tool: 'get_member_learning_profile', data });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.get('/api/v1/agent/compliance', async (req, res) => {
    if (!authenticateAgentRequest(req, res, 'analytics:read').ok) return;
    try {
      const { executeAgentTool } = await import('./src/lib/agent-api');
      const data = await executeAgentTool('get_curriculum_cohort_compliance', {
        planId: req.query.planId,
      });
      res.json({ ok: true, tool: 'get_curriculum_cohort_compliance', data });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.get('/api/v1/agent/activities', async (req, res) => {
    if (!authenticateAgentRequest(req, res, 'analytics:read').ok) return;
    try {
      const { executeAgentTool } = await import('./src/lib/agent-api');
      const data = await executeAgentTool('query_learning_activities', {
        q: req.query.q,
        teamSlug: req.query.teamSlug,
        status: req.query.status,
        limit: req.query.limit,
      });
      res.json({ ok: true, tool: 'query_learning_activities', data });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/v1/agent/ask', async (req, res) => {
    if (!authenticateAgentRequest(req, res, 'analytics:read').ok) return;
    try {
      const lang = resolveRequestLang(req);
      const { executeAgentTool } = await import('./src/lib/agent-api');
      const data = await executeAgentTool('ask_skills_intelligence_advisor', {
        ...(req.body || {}),
        lang,
      });
      res.json({ ok: true, tool: 'ask_skills_intelligence_advisor', data });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/v1/agent/curricula/generate', async (req, res) => {
    if (!authenticateAgentRequest(req, res, 'skills:write').ok) return;
    try {
      const lang = resolveRequestLang(req);
      const { executeAgentTool } = await import('./src/lib/agent-api');
      const data = await executeAgentTool('generate_ai_learning_path', {
        ...(req.body || {}),
        lang,
      });
      res.json({ ok: true, tool: 'generate_ai_learning_path', data });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/v1/agent/cohorts/deploy', async (req, res) => {
    if (!authenticateAgentRequest(req, res, 'skills:write').ok) return;
    try {
      const { executeAgentTool } = await import('./src/lib/agent-api');
      const data = await executeAgentTool('deploy_cohort_to_google_skills', req.body || {});
      res.json({ ok: true, tool: 'deploy_cohort_to_google_skills', data });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/v1/agent/licenses/bulk', async (req, res) => {
    if (!authenticateAgentRequest(req, res, 'skills:write').ok) return;
    try {
      const { executeAgentTool } = await import('./src/lib/agent-api');
      const data = await executeAgentTool('manage_team_licenses_bulk', req.body || {});
      res.json({ ok: true, tool: 'manage_team_licenses_bulk', data });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Remote Model Context Protocol (MCP) Streamable HTTP Endpoint
  app.get('/mcp', (req, res) => {
    const lang = resolveRequestLang(req);
    const acceptHeader = String(req.headers.accept || '').toLowerCase();
    if (acceptHeader.includes('text/event-stream')) {
      res.setHeader('Allow', 'POST');
      return res.status(405).json({
        error:
          lang === 'en'
            ? 'Method Not Allowed: standalone SSE stream is not offered; send JSON-RPC 2.0 via POST /mcp.'
            : 'Method Not Allowed: este servidor no ofrece flujo SSE independiente; envía JSON-RPC 2.0 vía POST /mcp.',
      });
    }
    res.status(200).json({
      protocol: 'mcp-streamable-http',
      version: '2025-03-26',
      server: 'skillsboost-lxp-mcp-server',
      endpoint: `${resolvePublicBaseUrl(req)}/mcp`,
      hint:
        lang === 'en'
          ? 'Send JSON-RPC 2.0 requests via POST /mcp with Authorization: Bearer sbk_...'
          : 'Envía solicitudes JSON-RPC 2.0 vía POST /mcp con Authorization: Bearer sbk_...',
    });
  });

  app.post('/mcp', async (req, res) => {
    const auth = authenticateAgentRequest(req, res, 'analytics:read');
    if (!auth.ok) return;
    try {
      const lang = resolveRequestLang(req);
      const { handleMcpJsonRpc } = await import('./src/lib/agent-api');
      const out = await handleMcpJsonRpc(req.body, auth.scopes, resolvePublicBaseUrl(req), lang);
      if (out.body === undefined) {
        return res.status(out.status).end();
      }
      return res.status(out.status).json(out.body);
    } catch (err: any) {
      return res.status(500).json({
        jsonrpc: '2.0',
        id: req.body?.id ?? null,
        error: { code: -32603, message: err.message },
      });
    }
  });

  // A2A (Agent-to-Agent) Task / Message Endpoint
  app.post('/api/v1/a2a', async (req, res) => {
    if (!authenticateAgentRequest(req, res, 'analytics:read').ok) return;
    try {
      const lang = resolveRequestLang(req);
      const body = req.body || {};
      const rpcId = body.id ?? `a2a-${Date.now()}`;
      const params = body.params || body;
      const rawMsg = params?.message;
      const textPart =
        (Array.isArray(rawMsg?.parts)
          ? rawMsg.parts.find((p: any) => typeof p?.text === 'string')?.text
          : '') ||
        (typeof rawMsg?.text === 'string' ? rawMsg.text : '') ||
        (typeof rawMsg === 'string' ? rawMsg : '') ||
        (typeof params?.input === 'string' ? params.input : '') ||
        (typeof params?.question === 'string' ? params.question : '') ||
        '';

      if (!String(textPart).trim()) {
        return res.status(400).json({
          jsonrpc: '2.0',
          id: rpcId,
          error: {
            code: -32602,
            message:
              lang === 'en'
                ? 'A text message is required in params.message.parts.'
                : 'Se requiere un mensaje de texto en params.message.parts.',
          },
        });
      }

      const aiResponse = await geminiAgent.query(String(textPart).trim(), undefined, lang);
      return res.json({
        jsonrpc: '2.0',
        id: rpcId,
        result: {
          id: params?.id || `task-${Date.now()}`,
          status: { state: 'completed', timestamp: new Date().toISOString() },
          artifacts: [
            {
              name: 'skills-intelligence-verdict',
              parts: [{ type: 'text', text: aiResponse.answer }],
            },
          ],
          metadata: aiResponse.metricsContext || {},
        },
      });
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Interactive Manuals & Documentation Center API
  app.get('/api/manuals', (req, res) => {
    try {
      const lang = resolveRequestLang(req);
      const isEn = lang === 'en';
      const manualsDir = path.join(process.cwd(), 'docs', 'manuales');
      const enManualsDir = path.join(manualsDir, 'en');

      const catalogDefs = isEn
        ? [
            {
              id: 'quickstart',
              title: 'Executive Overview & Architecture',
              subtitle: 'Cloud Run + BigQuery architecture, 18-module map, and quickstart CLI',
              badge: 'Quickstart',
              filePath: path.join(enManualsDir, '00-quickstart-and-architecture.md'),
              fallbackPath: path.join(process.cwd(), 'README.md'),
              filename: 'README.en.md',
            },
            {
              id: 'user-guide',
              title: '01 • Executive & LXP User Guide',
              subtitle: 'Functional guide to all 18 modules, compliance tracking, and KPI rules',
              badge: 'Users & Leaders',
              filePath: path.join(enManualsDir, '01-executive-and-lxp-user-guide.md'),
              fallbackPath: path.join(manualsDir, '01-manual-usuario-ejecutivo-y-lxp.md'),
              filename: '01-executive-and-lxp-user-guide.md',
            },
            {
              id: 'admin-cloud',
              title: '02 • Administration & Cloud Run Operations',
              subtitle: 'Daily ops, Secret Manager, IAP, Cloud Run Jobs, backups, and support',
              badge: 'IT / Operations',
              filePath: path.join(enManualsDir, '02-admin-and-cloud-run-operations.md'),
              fallbackPath: path.join(manualsDir, '02-manual-administrador-y-operacion-cloud.md'),
              filename: '02-admin-and-cloud-run-operations.md',
            },
            {
              id: 'bigquery-bi',
              title: '03 • BigQuery Dictionary & Looker Studio',
              subtitle: 'Partitioned data warehouse schema, analytical SQL views, and BI setup',
              badge: 'Data & BI',
              filePath: path.join(enManualsDir, '03-bigquery-dictionary-and-looker.md'),
              fallbackPath: path.join(manualsDir, '03-manual-datos-bigquery-y-looker.md'),
              filename: '03-bigquery-dictionary-and-looker.md',
            },
            {
              id: 'terraform-iac',
              title: '04 • Interactive Terraform & IaC Guide',
              subtitle: 'Guided deployment wizard (deploy:wizard), Terraform modules, and CI/CD',
              badge: 'DevOps / IaC',
              filePath: path.join(enManualsDir, '04-interactive-terraform-iac.md'),
              fallbackPath: path.join(manualsDir, '04-manual-terraform-interactivo.md'),
              filename: '04-interactive-terraform-iac.md',
            },
            {
              id: 'gemini-enterprise',
              title: '05 • Gemini Enterprise, OpenAPI 3.0 & MCP Guide',
              subtitle: 'Step-by-step guide to connect Agents via OpenAPI 3.0, Remote MCP & A2A',
              badge: 'AI Agents / API',
              filePath: path.join(enManualsDir, '05-gemini-enterprise-api-mcp.md'),
              fallbackPath: path.join(manualsDir, '05-manual-gemini-enterprise-api-mcp.md'),
              filename: '05-gemini-enterprise-api-mcp.md',
            },
          ]
        : [
            {
              id: 'quickstart',
              title: 'Resumen General y Arquitectura',
              subtitle: 'Visión ejecutiva, arquitectura Cloud Run + BigQuery y comandos rápidos',
              badge: 'Inicio Rápido',
              filePath: path.join(process.cwd(), 'README.md'),
              fallbackPath: path.join(process.cwd(), 'README.md'),
              filename: 'README.md',
            },
            {
              id: 'user-guide',
              title: '01 • Manual de Usuario Ejecutivo y LXP',
              subtitle: 'Guía funcional de los 18 módulos, seguimiento de rutas y reglas de negocio',
              badge: 'Usuarios y Líderes',
              filePath: path.join(manualsDir, '01-manual-usuario-ejecutivo-y-lxp.md'),
              fallbackPath: path.join(manualsDir, '01-manual-usuario-ejecutivo-y-lxp.md'),
              filename: '01-manual-usuario-ejecutivo-y-lxp.md',
            },
            {
              id: 'admin-cloud',
              title: '02 • Manual de Administración y Cloud Run',
              subtitle: 'Operación diaria, Secret Manager, Cloud Run Jobs, respaldos y soporte',
              badge: 'TI / Operaciones',
              filePath: path.join(manualsDir, '02-manual-administrador-y-operacion-cloud.md'),
              fallbackPath: path.join(manualsDir, '02-manual-administrador-y-operacion-cloud.md'),
              filename: '02-manual-administrador-y-operacion-cloud.md',
            },
            {
              id: 'bigquery-bi',
              title: '03 • Diccionario BigQuery y Looker Studio',
              subtitle: 'Modelo estrella particionado, vistas SQL analíticas y conexión BI',
              badge: 'Datos y BI',
              filePath: path.join(manualsDir, '03-manual-datos-bigquery-y-looker.md'),
              fallbackPath: path.join(manualsDir, '03-manual-datos-bigquery-y-looker.md'),
              filename: '03-manual-datos-bigquery-y-looker.md',
            },
            {
              id: 'terraform-iac',
              title: '04 • Manual de Terraform Interactivo',
              subtitle: 'Despliegue guiado paso a paso (deploy:wizard), módulos IaC y CI/CD',
              badge: 'DevOps / IaC',
              filePath: path.join(manualsDir, '04-manual-terraform-interactivo.md'),
              fallbackPath: path.join(manualsDir, '04-manual-terraform-interactivo.md'),
              filename: '04-manual-terraform-interactivo.md',
            },
            {
              id: 'gemini-enterprise',
              title: '05 • Integración con Gemini Enterprise, API y MCP',
              subtitle: 'Guía paso a paso para conectar Agentes vía OpenAPI 3.0, Servidor MCP Remoto y A2A',
              badge: 'Agentes IA / API',
              filePath: path.join(manualsDir, '05-manual-gemini-enterprise-api-mcp.md'),
              fallbackPath: path.join(manualsDir, '05-manual-gemini-enterprise-api-mcp.md'),
              filename: '05-manual-gemini-enterprise-api-mcp.md',
            },
          ];

      const manuals = catalogDefs
        .map((d) => {
          const resolvedPath = fs.existsSync(d.filePath) ? d.filePath : d.fallbackPath;
          if (!fs.existsSync(resolvedPath)) return null;
          return {
            id: d.id,
            title: d.title,
            subtitle: d.subtitle,
            badge: d.badge,
            filename: d.filename,
            content: fs.readFileSync(resolvedPath, 'utf8'),
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x));

      res.json({ ok: true, manuals });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // ==========================================
  // VITE OR STATIC FRONTEND SERVING
  // ==========================================
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        watch: {
          ignored: ['**/.data/**', '**/terraform/**'],
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const rt = storage.getRuntimeInfo();
  const server = app.listen(PORT, '0.0.0.0', () => {
    const storageDesc =
      rt.storageBackend === 'bigquery'
        ? `Google BigQuery (${rt.bqProjectId}.${rt.bqDatasetId})`
        : rt.storageBackend === 'gcs'
        ? `Google Cloud Storage (gs://${rt.gcsBucket}/${rt.gcsObject})`
        : `Disco Local (${rt.localStoreFile})`;
    const aiDesc =
      geminiAgent.getAuthMode() === 'vertex_ai'
        ? `Vertex AI ADC (${process.env.GEMINI_MODEL || 'gemini-2.5-flash'})`
        : `Gemini API (${process.env.GEMINI_MODEL || 'gemini-2.5-flash'})`;
    console.log(`\n======================================================`);
    console.log(`🚀 Google Skills for Organizations v1.1 activo en: http://localhost:${PORT}`);
    console.log(`🌐 Entorno de Ejecución: ${rt.runtimeEnv === 'cloud' ? 'Google Cloud (Cloud Run)' : 'Modo Local'}`);
    console.log(`💾 Persistencia de Datos: ${storageDesc}`);
    console.log(`🤖 Módulo de Inteligencia: ${aiDesc}`);
    console.log(`📊 Fuente: ${storage.getApiConfig().accessKey ? 'API de Google Skills en Vivo' : 'Datos de Demostración'}`);
    console.log(`======================================================\n`);
  });

  const gracefulShutdown = async (signal: string) => {
    console.log(`\n🛑 Señal ${signal} recibida. Asegurando persistencia antes de cerrar...`);
    try {
      await storage.flushCloudPersist();
    } catch {
      // ignore
    }
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 4000).unref();
  };

  process.on('SIGTERM', () => void gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => void gracefulShutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('Error fatal al iniciar el servidor:', err);
  process.exit(1);
});
