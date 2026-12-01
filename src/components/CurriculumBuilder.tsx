import React, { useEffect, useMemo, useState } from 'react';
import {
  CurriculumCompliancePlanReport,
  CurriculumPlan,
  TeamStats,
} from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import {
  Wand2,
  Clock,
  ExternalLink,
  Sparkles,
  Trash2,
  Copy,
  Check,
  Rocket,
  Download,
  BarChart3,
  X,
  CheckCircle2,
  AlertCircle,
  Users,
} from 'lucide-react';

interface CurriculumBuilderProps {
  teams: TeamStats[];
  savedCurricula: CurriculumPlan[];
  isLoading?: boolean;
  onRefreshCurricula: () => void | Promise<void>;
  onCurriculaUpdated?: React.Dispatch<React.SetStateAction<CurriculumPlan[]>>;
  onDataMutated?: () => void | Promise<void>;
  onOpenCompliance?: (planId: string) => void;
  geminiModel: string;
}

const PRESET_ROLES_BI: Array<{ es: string; en: string }> = [
  {
    es: 'Ingeniero de IA Generativa y Vertex AI',
    en: 'Generative AI & Vertex AI Engineer',
  },
  {
    es: 'Arquitecto de Datos en BigQuery y Looker',
    en: 'BigQuery & Looker Data Architect',
  },
  {
    es: 'Arquitecto Cloud Empresarial (PCA)',
    en: 'Enterprise Cloud Architect (PCA)',
  },
  {
    es: 'Especialista en Seguridad Cloud e IAM',
    en: 'Cloud Security & IAM Specialist',
  },
  {
    es: 'Ingeniero DevOps / SRE en Kubernetes (GKE)',
    en: 'Kubernetes (GKE) DevOps / SRE Engineer',
  },
  {
    es: 'Líder Digital en la Nube (Cloud Digital Leader)',
    en: 'Cloud Digital Leader',
  },
];

const WEEK_BADGE_COLORS = [
  'bg-[#E8F0FE] text-[#1967D2] border-[#D2E3FC]',
  'bg-[#FCE8E6] text-[#C5221F] border-[#FAD2CF]',
  'bg-[#FEF7E0] text-[#B06000] border-[#FEEFC3]',
  'bg-[#E6F4EA] text-[#137333] border-[#CEEAD6]',
];

function slugifyCohort(input: string): string {
  return (input || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 58);
}

export const CurriculumBuilder: React.FC<CurriculumBuilderProps> = ({
  teams,
  savedCurricula,
  isLoading = false,
  onRefreshCurricula,
  onCurriculaUpdated,
  onDataMutated,
  onOpenCompliance,
  geminiModel,
}) => {
  const { lang, locale, tr, tLabel, tData } = useLanguage();
  void locale;

  const [teamSlug, setTeamSlug] = useState<string>('org-all');
  const [targetRole, setTargetRole] = useState<string>(() =>
    lang === 'en' ? PRESET_ROLES_BI[0].en : PRESET_ROLES_BI[0].es
  );
  const [weeksCount, setWeeksCount] = useState<number>(4);
  const [hoursPerWeek, setHoursPerWeek] = useState<number>(3);
  const [generating, setGenerating] = useState<boolean>(false);
  const [activePlan, setActivePlan] = useState<CurriculumPlan | null>(savedCurricula[0] || null);
  const [copied, setCopied] = useState<boolean>(false);

  // Sync preset role input if user hasn't typed a custom role
  useEffect(() => {
    const match = PRESET_ROLES_BI.find((r) => r.es === targetRole || r.en === targetRole);
    if (match) {
      const next = lang === 'en' ? match.en : match.es;
      if (next !== targetRole) {
        setTargetRole(next);
      }
    }
  }, [lang, targetRole]);

  // Live compliance map by planId
  const [complianceByPlan, setComplianceByPlan] = useState<
    Record<string, CurriculumCompliancePlanReport>
  >({});

  // Cohort Push Modal State
  const [isPushModalOpen, setIsPushModalOpen] = useState<boolean>(false);
  const [pushCreateNew, setPushCreateNew] = useState<boolean>(true);
  const [pushCohortName, setPushCohortName] = useState<string>('');
  const [pushCohortSlug, setPushCohortSlug] = useState<string>('');
  const [pushExistingSlug, setPushExistingSlug] = useState<string>('');
  const [pushDescription, setPushDescription] = useState<string>('');
  const [pushEmails, setPushEmails] = useState<string>('');
  const [pushAssignLicenses, setPushAssignLicenses] = useState<boolean>(true);
  const [pushingCohort, setPushingCohort] = useState<boolean>(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const loadComplianceSummary = async () => {
    try {
      const res = await fetch('/api/analytics/curriculum-compliance');
      const data = await res.json();
      if (data.ok && Array.isArray(data.plans)) {
        const map: Record<string, CurriculumCompliancePlanReport> = {};
        for (const p of data.plans) {
          map[p.planId] = p;
        }
        setComplianceByPlan(map);
      }
    } catch {
      // ignore non-critical compliance prefetch errors
    }
  };

  useEffect(() => {
    void loadComplianceSummary();
  }, [savedCurricula.length]);

  useEffect(() => {
    if (!activePlan && savedCurricula.length > 0) {
      setActivePlan(savedCurricula[0]);
    } else if (activePlan) {
      const refreshed = savedCurricula.find((c) => c.id === activePlan.id);
      if (refreshed && refreshed !== activePlan) {
        setActivePlan(refreshed);
      }
    }
  }, [savedCurricula, activePlan]);

  const activeCompliance = useMemo(
    () => (activePlan ? complianceByPlan[activePlan.id] || null : null),
    [activePlan, complianceByPlan]
  );

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[450px] space-y-4">
        <div className="w-12 h-12 border-4 border-[#F3E8FD] border-t-[#9334E6] rounded-full animate-spin" />
        <p className="text-[#5F6368] text-sm font-medium">
          {tr(
            'Cargando diseñador de rutas curriculares...',
            'Loading AI curriculum designer...'
          )}
        </p>
      </div>
    );
  }

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetRole.trim()) return;
    setGenerating(true);
    setBanner(null);
    try {
      const res = await fetch('/api/ai/curriculum', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teamSlug,
          targetRole,
          weeksCount,
          hoursPerWeek,
          lang,
        }),
      });
      const data = await res.json();
      if (data.ok && data.plan) {
        setActivePlan(data.plan);
        if (onCurriculaUpdated && Array.isArray(data.curricula)) {
          onCurriculaUpdated(data.curricula);
        }
        await onRefreshCurricula();
        await loadComplianceSummary();
      } else {
        setBanner({
          type: 'error',
          message:
            data.error ||
            tr(
              'No se pudo generar la ruta curricular.',
              'Unable to generate the learning path.'
            ),
        });
      }
    } catch (err: any) {
      console.error('Error generating curriculum:', err);
      setBanner({
        type: 'error',
        message:
          err?.message ||
          tr(
            'Error de conexión al generar la ruta.',
            'Connection error while generating the learning path.'
          ),
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/curricula/${encodeURIComponent(id)}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.ok) {
        if (onCurriculaUpdated && Array.isArray(data.curricula)) {
          onCurriculaUpdated(data.curricula);
        }
        if (activePlan?.id === id) {
          setActivePlan(data.curricula?.[0] || null);
        }
        await onRefreshCurricula();
      }
    } catch (err) {
      console.error('Error deleting curriculum:', err);
    }
  };

  const openPushCohortModal = () => {
    if (!activePlan) return;
    const suggestedName = tr(
      `Ruta IA: ${activePlan.targetRole}`,
      `AI Path: ${activePlan.targetRole}`
    ).slice(0, 75);
    const suggestedSlug = activePlan.deployedTeamSlug || slugifyCohort(suggestedName);
    const defaultExisting =
      activePlan.team_slug !== 'org-all'
        ? activePlan.team_slug
        : teams[0]?.team_slug || '';
    const descLines = [
      tr(
        `${activePlan.targetRole} (${activePlan.weeksCount} semanas • ${activePlan.hoursPerWeek} hrs/sem).`,
        `${activePlan.targetRole} (${activePlan.weeksCount} weeks • ${activePlan.hoursPerWeek} hrs/wk).`
      ),
      activePlan.executiveSummary,
      ...activePlan.weeks.map(
        (w) =>
          tr(
            `Semana ${w.weekNumber} (${w.theme}): `,
            `Week ${w.weekNumber} (${w.theme}): `
          ) + w.modules.map((m) => `${m.name} -> ${m.url}`).join(' | ')
      ),
    ]
      .join('\n')
      .slice(0, 920);

    setPushCreateNew(!activePlan.deployedTeamSlug && activePlan.team_slug === 'org-all');
    setPushCohortName(suggestedName);
    setPushCohortSlug(suggestedSlug);
    setPushExistingSlug(activePlan.deployedTeamSlug || defaultExisting);
    setPushDescription(descLines);
    setPushEmails('');
    setPushAssignLicenses(true);
    setIsPushModalOpen(true);
  };

  const handleDeployCohort = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePlan) return;
    setPushingCohort(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/curricula/${encodeURIComponent(activePlan.id)}/deploy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          createNewTeam: pushCreateNew,
          teamName: pushCohortName,
          teamSlug: pushCreateNew ? pushCohortSlug : pushExistingSlug,
          description: pushDescription,
          emails: pushEmails,
          assignLicenses: pushAssignLicenses,
        }),
      });
      const data = await res.json();
      if (!data.ok) {
        throw new Error(
          data.error ||
            tr(
              'Error al empujar la ruta a Google Skills.',
              'Failed to push learning path to Google Skills.'
            )
        );
      }
      setActivePlan(data.plan);
      if (onCurriculaUpdated && Array.isArray(data.curricula)) {
        onCurriculaUpdated(data.curricula);
      }
      setIsPushModalOpen(false);
      setBanner({
        type: 'success',
        message:
          data.mode === 'live'
            ? tr(
                `Ruta empujada en vivo a Google Skills en la cohorte "${data.plan.deployedTeamName}" (${data.plan.deployedTeamSlug}).`,
                `Learning path pushed live to Google Skills cohort "${data.plan.deployedTeamName}" (${data.plan.deployedTeamSlug}).`
              )
            : tr(
                `Cohorte "${data.plan.deployedTeamName}" creada/actualizada en Modo Simulación Demo con tracking automático activo.`,
                `Cohort "${data.plan.deployedTeamName}" created/updated in Demo Simulation Mode with automated tracking enabled.`
              ),
      });
      await onRefreshCurricula();
      if (onDataMutated) await onDataMutated();
      await loadComplianceSummary();
    } catch (err: any) {
      setBanner({
        type: 'error',
        message:
          err?.message ||
          tr(
            'Error al empujar cohorte a Google Skills.',
            'Error pushing cohort to Google Skills.'
          ),
      });
    } finally {
      setPushingCohort(false);
    }
  };

  const sumWeekMinutes = (w: CurriculumPlan['weeks'][number]): number =>
    w.modules.reduce((acc, m) => acc + (Number(m.estimatedMinutes) || 0), 0);

  const sumPlanMinutes = (plan: CurriculumPlan): number =>
    plan.weeks.reduce((acc, w) => acc + sumWeekMinutes(w), 0);

  const formatHrsAndMins = (mins: number): string => {
    const hrs = Math.round((mins / 60) * 10) / 10;
    return `${hrs} ${tr('hrs', 'hrs')} (${mins} min)`;
  };

  const copyPlanMarkdown = () => {
    if (!activePlan) return;
    const cohortLabel = tData(activePlan.deployedTeamName || activePlan.team_name);
    const totalMins = sumPlanMinutes(activePlan);
    const totalHrs = Math.round((totalMins / 60) * 10) / 10;
    const lines = [
      tr(
        `# 🚀 Ruta de Aprendizaje: ${activePlan.targetRole}`,
        `# 🚀 Learning Path: ${activePlan.targetRole}`
      ),
      tr(
        `Cohorte / Equipo: ${cohortLabel} | Duración: ${activePlan.weeksCount} semanas • ${totalHrs} hrs totales (${totalMins} min | meta ~${activePlan.hoursPerWeek}h/sem)`,
        `Cohort / Team: ${cohortLabel} | Duration: ${activePlan.weeksCount} weeks • ${totalHrs} hrs total (${totalMins} min | ~${activePlan.hoursPerWeek}h/wk target)`
      ),
      `\n${activePlan.executiveSummary}\n`,
      tr(
        `Haz clic directamente en los enlaces oficiales de Google Skills para iniciar cada módulo:\n`,
        `Click directly on the official Google Skills links below to launch each module:\n`
      ),
    ];
    for (const w of activePlan.weeks) {
      const wMins = sumWeekMinutes(w);
      lines.push(
        tr(
          `## Semana ${w.weekNumber}: ${w.theme} — ${formatHrsAndMins(wMins)}`,
          `## Week ${w.weekNumber}: ${w.theme} — ${formatHrsAndMins(wMins)}`
        )
      );
      for (const m of w.modules) {
        lines.push(
          `- [${tLabel(m.content_type)}] **${m.name}** (${m.estimatedMinutes} min) 👉 ${m.url}`
        );
        lines.push(`  *${tr('Objetivo:', 'Objective:')}* ${m.objective}`);
      }
      lines.push('');
    }
    navigator.clipboard.writeText(lines.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  const exportPlanLmsCsv = () => {
    if (!activePlan) return;
    const esc = (v: unknown) => {
      const s = v === null || v === undefined ? '' : String(v);
      return s.includes(',') || s.includes('"') || s.includes('\n')
        ? `"${s.replace(/"/g, '""')}"`
        : s;
    };
    const rows = [
      [
        tr('Ruta', 'Learning Path'),
        tr('Cohorte', 'Cohort'),
        tr('Semana', 'Week'),
        tr('Tema Semanal', 'Weekly Theme'),
        tr('Modulo', 'Module'),
        tr('Tipo', 'Type'),
        tr('Nivel', 'Level'),
        tr('Dominio', 'Domain'),
        tr('Minutos Estimados', 'Estimated Minutes'),
        tr('Objetivo', 'Objective'),
        'Content ID',
        tr('Deep Link Google Skills', 'Google Skills Deep Link'),
      ].join(','),
      ...activePlan.weeks.flatMap((w) =>
        w.modules.map((m) =>
          [
            esc(activePlan.targetRole),
            esc(tData(activePlan.deployedTeamName || activePlan.team_name)),
            w.weekNumber,
            esc(w.theme),
            esc(m.name),
            esc(tLabel(m.content_type)),
            esc(tLabel(m.level)),
            esc(tLabel(m.category)),
            m.estimatedMinutes,
            esc(m.objective),
            esc(m.content_id),
            esc(m.url),
          ].join(',')
        )
      ),
    ];
    const blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${tr('ruta', 'curriculum')}-${slugifyCohort(activePlan.targetRole)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header */}
      <div className="google-card p-6 border-l-4 border-l-[#9334E6]">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#7627BB] bg-[#F3E8FD] px-2.5 py-0.5 rounded-full">
          {tr(
            `Arquitectura Curricular Personalizada (${geminiModel}) • Empuje y Deep-Links`,
            `Custom Curriculum Architecture (${geminiModel}) • Cohort Push & Deep-Links`
          )}
        </span>
        <h2 className="text-xl font-bold text-[#202124] mt-2">
          {tr(
            'Diseñador de Rutas de Aprendizaje con IA y Despliegue a Google Skills',
            'AI Learning Path Designer & Google Skills Cohort Deployment'
          )}
        </h2>
        <p className="text-xs text-[#5F6368] mt-1">
          {tr(
            'Construye rutas semana por semana sobre el catálogo oficial, empújalas como cohorte en Google Skills con activación de licencias en bloque y mide automáticamente el avance real.',
            'Build week-by-week roadmaps from the official catalog, push them as Google Skills cohorts with bulk license activation, and automatically track real-world completion.'
          )}
        </p>
      </div>

      {/* Feedback Banner */}
      {banner && (
        <div
          className={`p-4 rounded-2xl border flex items-center justify-between gap-3 text-xs font-medium ${
            banner.type === 'success'
              ? 'bg-[#E6F4EA] border-[#A8DAB5] text-[#137333]'
              : 'bg-[#FCE8E6] border-[#F6AEA9] text-[#A50E0E]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {banner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{banner.message}</span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {banner.type === 'success' && activePlan && onOpenCompliance && (
              <button
                type="button"
                onClick={() => onOpenCompliance(activePlan.id)}
                className="font-bold underline cursor-pointer"
              >
                {tr('Ver Seguimiento en Vivo →', 'View Live Compliance →')}
              </button>
            )}
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="opacity-75 hover:opacity-100 cursor-pointer"
            >
              {tr('Cerrar', 'Dismiss')}
            </button>
          </div>
        </div>
      )}

      {/* Generator Form */}
      <form onSubmit={handleGenerate} className="google-card p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="md:col-span-2">
            <label className="block text-[11px] font-semibold text-[#3C4043] mb-1.5">
              {tr('Rol o Competencia Objetivo', 'Target Role or Competency')}
            </label>
            <input
              type="text"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder={tr(
                'Ej. Arquitecto de Datos en BigQuery...',
                'e.g., BigQuery Data Architect...'
              )}
              className="w-full bg-white border border-[#DADCE0] rounded-xl px-3.5 py-2 text-xs text-[#202124] focus:outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#E8F0FE]"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {PRESET_ROLES_BI.map((roleItem) => {
                const label = tr(roleItem.es, roleItem.en);
                const isActive = targetRole === roleItem.es || targetRole === roleItem.en;
                return (
                  <button
                    key={roleItem.es}
                    type="button"
                    onClick={() => setTargetRole(label)}
                    className={`text-[10px] px-2.5 py-1 rounded-full border transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#F3E8FD] text-[#7627BB] border-[#D7AEFB] font-semibold'
                        : 'bg-[#F8FAFD] text-[#5F6368] border-[#E8EAED] hover:text-[#202124] hover:bg-[#F1F3F4]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#3C4043] mb-1.5">
              {tr('Equipo Destinatario', 'Target Team')}
            </label>
            <select
              value={teamSlug}
              onChange={(e) => setTeamSlug(e.target.value)}
              className="w-full bg-white border border-[#DADCE0] rounded-xl px-3 py-2 text-xs text-[#202124] focus:outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#E8F0FE]"
            >
              <option value="org-all">
                {tr('Toda la Organización', 'Entire Organization')}
              </option>
              {teams.map((t) => (
                <option key={t.team_slug} value={t.team_slug}>
                  {tData(t.name)}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-semibold text-[#3C4043] mb-1.5">
                {tr('Semanas', 'Weeks')}
              </label>
              <input
                type="number"
                min={1}
                max={12}
                value={weeksCount}
                onChange={(e) =>
                  setWeeksCount(Math.min(12, Math.max(1, Math.round(Number(e.target.value)) || 1)))
                }
                className="w-full bg-white border border-[#DADCE0] rounded-xl px-3 py-2 text-xs text-[#202124] focus:outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#E8F0FE]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#3C4043] mb-1.5">
                {tr('Hrs / Sem', 'Hrs / Wk')}
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={hoursPerWeek}
                onChange={(e) =>
                  setHoursPerWeek(
                    Math.min(20, Math.max(1, Math.round(Number(e.target.value)) || 1))
                  )
                }
                className="w-full bg-white border border-[#DADCE0] rounded-xl px-3 py-2 text-xs text-[#202124] focus:outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#E8F0FE]"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E8EAED]">
          <span className="text-[11px] text-[#5F6368]">
            {tr(
              'Cruce automático contra las brechas actuales de la Matriz de Habilidades y los cursos del catálogo.',
              'Automatically cross-referenced against current Skill Matrix gaps and official catalog modules.'
            )}
          </span>
          <button
            type="submit"
            disabled={generating}
            className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#1A73E8] to-[#9334E6] hover:from-[#1557B0] hover:to-[#7627BB] text-white text-xs font-semibold shadow-sm transition-all disabled:opacity-60 cursor-pointer"
          >
            <Wand2 className={`w-4 h-4 ${generating ? 'animate-spin' : ''}`} />
            <span>
              {generating
                ? tr('Diseñando Plan Semanal con IA...', 'Designing Weekly Plan with AI...')
                : tr('Generar Ruta de Aprendizaje', 'Generate Learning Path')}
            </span>
          </button>
        </div>
      </form>

      {/* Saved Curricula Selector + Active Plan Display */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Saved Plans Sidebar */}
        <div className="google-card p-4 space-y-3 h-fit">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#5F6368] px-1">
            {tr('Rutas Guardadas', 'Saved Paths')} ({savedCurricula.length})
          </h3>
          {savedCurricula.length === 0 ? (
            <p className="text-xs text-[#5F6368] py-6 text-center">
              {tr(
                'Aún no has generado ninguna ruta curricular.',
                'You have not generated any learning paths yet.'
              )}
            </p>
          ) : (
            <div className="space-y-2 max-h-[540px] overflow-y-auto">
              {savedCurricula.map((c) => {
                const comp = complianceByPlan[c.id];
                return (
                  <div
                    key={c.id}
                    onClick={() => setActivePlan(c)}
                    className={`p-3 rounded-2xl border cursor-pointer transition-all flex items-start justify-between gap-2 ${
                      activePlan?.id === c.id
                        ? 'bg-[#E8F0FE] border-[#AECBFA] text-[#174EA6]'
                        : 'bg-[#F8FAFD] border-[#E8EAED] text-[#3C4043] hover:bg-white hover:border-[#DADCE0]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold truncate text-[#202124]">
                        {c.targetRole}
                      </div>
                      <div className="text-[10px] text-[#5F6368] truncate mt-0.5">
                        {tData(c.deployedTeamName || c.team_name)}
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-1.5">
                        <span className="text-[10px] font-mono font-semibold text-[#9334E6]">
                          {c.weeksCount} {tr('sem', 'wks')} •{' '}
                          {Math.round((sumPlanMinutes(c) / 60) * 10) / 10} {tr('hrs', 'hrs')}
                        </span>
                        {comp && (
                          <span className="text-[10px] font-mono font-bold text-[#137333]">
                            {comp.overallCompletionPct}%
                          </span>
                        )}
                      </div>
                      {c.deployedTeamSlug && (
                        <span className="inline-block mt-1 text-[9px] font-bold px-2 py-0.2 rounded-full bg-[#E6F4EA] text-[#137333]">
                          {tr('Empujada:', 'Deployed:')} {c.deployedTeamSlug}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      title={tr('Eliminar ruta', 'Delete learning path')}
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDelete(c.id);
                      }}
                      className="text-[#5F6368] hover:text-[#D93025] p-1 shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Main Active Curriculum Roadmap */}
        <div className="lg:col-span-3 space-y-5">
          {generating ? (
            <div className="google-card p-16 flex flex-col items-center justify-center space-y-3">
              <div className="w-10 h-10 border-3 border-[#F3E8FD] border-t-[#9334E6] rounded-full animate-spin" />
              <p className="text-xs text-[#3C4043] font-medium">
                {tr(
                  `Seleccionando laboratorios del catálogo de Google Skills y estructurando semanas con ${geminiModel}...`,
                  `Selecting hands-on labs from the Google Skills catalog and structuring weekly modules with ${geminiModel}...`
                )}
              </p>
            </div>
          ) : activePlan ? (
            <div className="google-card p-6 space-y-6">
              {/* Top Plan Header + Action Toolbar */}
              <div className="flex flex-col gap-4 border-b border-[#E8EAED] pb-5">
                <div className="flex flex-col xl:flex-row xl:items-start xl:justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-[#F3E8FD] text-[#7627BB] border border-[#D7AEFB]">
                        {activePlan.weeksCount} {tr('Semanas', 'Weeks')} •{' '}
                        {formatHrsAndMins(sumPlanMinutes(activePlan))} {tr('totales', 'total')}
                      </span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#F1F3F4] text-[#3C4043] border border-[#DADCE0]">
                        {tr('Meta:', 'Target:')} ~{activePlan.hoursPerWeek} {tr('hrs/sem', 'hrs/wk')} (
                        {Math.round(
                          (sumPlanMinutes(activePlan) / Math.max(1, activePlan.weeks.length) / 60) *
                            10
                        ) / 10}{' '}
                        {tr('h/sem reales', 'h/wk actual')})
                      </span>
                      <span className="text-[10px] font-mono text-[#5F6368]">
                        {tr('Cohorte:', 'Cohort:')}{' '}
                        {tData(activePlan.deployedTeamName || activePlan.team_name)}
                      </span>
                      {activePlan.deployedTeamSlug && (
                        <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#E6F4EA] text-[#137333] border border-[#CEEAD6]">
                          {tr('Sincronizada en Skills', 'Synced in Skills')} (
                          {activePlan.deployedTeamSlug})
                        </span>
                      )}
                    </div>
                    <h3 className="text-lg font-bold text-[#202124]">{activePlan.targetRole}</h3>
                    <p className="text-xs text-[#3C4043] mt-2 leading-relaxed">
                      {activePlan.executiveSummary}
                    </p>

                    {activePlan.detectedGapsAddressed.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 mt-3">
                        <span className="text-[10px] text-[#5F6368] font-medium">
                          {tr('Brechas cubiertas:', 'Skill gaps addressed:')}
                        </span>
                        {activePlan.detectedGapsAddressed.map((g) => (
                          <span
                            key={g}
                            className="text-[10px] px-2.5 py-0.5 rounded-full bg-[#E8F0FE] text-[#1967D2] border border-[#D2E3FC] font-medium"
                          >
                            {tLabel(g)}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Primary Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={openPushCohortModal}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1E8E3E] hover:bg-[#137333] text-white text-xs font-semibold shadow-2xs cursor-pointer"
                    >
                      <Rocket className="w-3.5 h-3.5" />
                      <span>
                        {tr('Empujar Cohorte a Google Skills', 'Push Cohort to Google Skills')}
                      </span>
                    </button>

                    {onOpenCompliance && (
                      <button
                        type="button"
                        onClick={() => onOpenCompliance(activePlan.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#E8F0FE] hover:bg-[#D2E3FC] text-[#174EA6] border border-[#AECBFA] text-xs font-semibold cursor-pointer"
                      >
                        <BarChart3 className="w-3.5 h-3.5" />
                        <span>{tr('Seguimiento', 'Compliance')}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={copyPlanMarkdown}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F1F3F4] hover:bg-[#E8EAED] border border-[#DADCE0] text-[#202124] text-xs font-medium cursor-pointer"
                    >
                      {copied ? (
                        <Check className="w-3.5 h-3.5 text-[#1E8E3E]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-[#5F6368]" />
                      )}
                      <span>
                        {copied
                          ? tr('Copiado', 'Copied')
                          : tr('Copiar Deep-Links', 'Copy Deep-Links')}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={exportPlanLmsCsv}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white hover:bg-[#F8FAFD] border border-[#DADCE0] text-[#3C4043] text-xs font-medium cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[#5F6368]" />
                      <span>{tr('CSV LMS', 'LMS CSV')}</span>
                    </button>
                  </div>
                </div>

                {/* Inline Automatic Compliance Bar */}
                {activeCompliance && (
                  <div className="p-3.5 rounded-2xl bg-[#F8FAFD] border border-[#E8EAED] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-xl bg-[#E6F4EA] text-[#1E8E3E]">
                        <Users className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-[#202124]">
                          {tr(
                            'Tracking Automático de Cumplimiento:',
                            'Automated Compliance Tracking:'
                          )}{' '}
                          {activeCompliance.overallCompletionPct}% {tr('promedio', 'avg')}
                        </div>
                        <div className="text-[11px] text-[#5F6368]">
                          {activeCompliance.targetLearnersCount}{' '}
                          {tr('alumnos en cohorte', 'learners in cohort')} •{' '}
                          <span className="text-[#137333] font-semibold">
                            {activeCompliance.completedLearnersCount}{' '}
                            {tr('completaron 100%', 'completed 100%')}
                          </span>{' '}
                          • {activeCompliance.inProgressLearnersCount}{' '}
                          {tr('en progreso', 'in progress')} •{' '}
                          {activeCompliance.totalHoursInvested}
                          {tr('h invertidas', 'h invested')}
                        </div>
                      </div>
                    </div>

                    <div className="w-full sm:w-44 h-2 bg-[#E8EAED] rounded-full overflow-hidden shrink-0">
                      <div
                        className="h-full bg-[#34A853] rounded-full transition-all"
                        style={{ width: `${activeCompliance.overallCompletionPct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Weeks Timeline with Deep-Link Launch & Module Completion */}
              <div className="space-y-5">
                {activePlan.weeks.map((week, wIdx) => {
                  const weekComp = activeCompliance?.weeks.find(
                    (cw) => cw.weekNumber === week.weekNumber
                  );
                  const weekMins = sumWeekMinutes(week);
                  return (
                    <div
                      key={week.weekNumber}
                      className="p-4 rounded-2xl bg-[#F8FAFD] border border-[#E8EAED] space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`w-7 h-7 rounded-xl border font-bold text-xs flex items-center justify-center ${
                              WEEK_BADGE_COLORS[wIdx % WEEK_BADGE_COLORS.length]
                            }`}
                          >
                            {tr('S', 'W')}
                            {week.weekNumber}
                          </span>
                          <div>
                            <h4 className="text-sm font-bold text-[#202124]">
                              {tr('Semana', 'Week')} {week.weekNumber}: {week.theme}
                            </h4>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 text-xs font-mono text-[#5F6368]">
                          {weekComp && (
                            <span className="text-[#137333] font-bold">
                              {weekComp.completionRatePct}% {tr('completado', 'completed')}
                            </span>
                          )}
                          <span className="flex items-center gap-1 font-semibold text-[#3C4043]">
                            <Clock className="w-3.5 h-3.5 text-[#1A73E8]" />
                            {formatHrsAndMins(weekMins)}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                        {week.modules.map((mod, mIdx) => {
                          const modComp = weekComp?.modules[mIdx];
                          const modHrsLabel =
                            mod.estimatedMinutes >= 60
                              ? `${Math.round((mod.estimatedMinutes / 60) * 10) / 10}h (${mod.estimatedMinutes} min)`
                              : `${mod.estimatedMinutes} min`;
                          return (
                            <div
                              key={mIdx}
                              className="p-3.5 rounded-xl bg-white border border-[#E8EAED] shadow-2xs flex flex-col justify-between space-y-2.5 hover:border-[#AECBFA] transition-colors"
                            >
                              <div>
                                <div className="flex items-center justify-between gap-2 mb-1">
                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#E8F0FE] text-[#1967D2]">
                                    {tLabel(mod.content_type)}
                                  </span>
                                  <span className="text-[10px] font-mono text-[#5F6368]">
                                    {tLabel(mod.level)} • {modHrsLabel}
                                  </span>
                                </div>
                                <h5 className="text-xs font-semibold text-[#202124] line-clamp-2">
                                  {mod.name}
                                </h5>
                                <p className="text-[11px] text-[#5F6368] mt-1 leading-snug">
                                  {mod.objective}
                                </p>
                              </div>

                              <div className="pt-2 border-t border-[#E8EAED] flex items-center justify-between gap-2 text-[10px]">
                                <span className="text-[#5F6368] font-medium">
                                  {modComp
                                    ? tr(
                                        `${modComp.completedLearnersCount} aprobados (${modComp.completionRatePct}%)`,
                                        `${modComp.completedLearnersCount} passed (${modComp.completionRatePct}%)`
                                      )
                                    : tLabel(mod.category)}
                                </span>
                                <a
                                  href={mod.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E8F0FE] hover:bg-[#D2E3FC] text-[#174EA6] font-semibold shrink-0"
                                >
                                  <span>
                                    {tr('Iniciar en Google Skills', 'Launch in Google Skills')}
                                  </span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="google-card p-16 text-center text-[#5F6368] text-xs flex flex-col items-center gap-3">
              <Sparkles className="w-8 h-8 text-[#9334E6]" />
              <span>
                {tr(
                  'Configura el rol objetivo arriba y presiona',
                  'Configure the target role above and click'
                )}{' '}
                <strong>
                  "{tr('Generar Ruta de Aprendizaje', 'Generate Learning Path')}"
                </strong>{' '}
                {tr(
                  'para crear tu primer plan semanal con IA.',
                  'to build your first AI-powered weekly plan.'
                )}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* ======================================================================= */}
      {/* MODAL: AUTOMATED COHORT PUSH TO GOOGLE SKILLS                           */}
      {/* ======================================================================= */}
      {isPushModalOpen && activePlan && (
        <div className="fixed inset-0 z-50 bg-[#202124]/50 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white border border-[#DADCE0] rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
            <div className="google-rainbow-bar h-1.5 w-full" />
            <div className="p-6 border-b border-[#E8EAED] flex items-center justify-between bg-[#F8FAFD]">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-[#E6F4EA] text-[#1E8E3E] border border-[#CEEAD6]">
                  <Rocket className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#202124]">
                    {tr(
                      'Empujar Ruta como Cohorte en Google Skills',
                      'Push Learning Path as Google Skills Cohort'
                    )}
                  </h3>
                  <p className="text-xs text-[#5F6368]">
                    {tr(
                      'Crea o actualiza el equipo en Google Skills con los deep-links, inscribe alumnos y activa licencias en bloque.',
                      'Create or update a Google Skills team with weekly deep-links, enroll learners, and activate licenses in bulk.'
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                title={tr('Cerrar', 'Close')}
                onClick={() => setIsPushModalOpen(false)}
                className="p-1.5 rounded-full text-[#5F6368] hover:text-[#202124] hover:bg-[#E8EAED] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleDeployCohort} className="p-6 space-y-4 overflow-y-auto">
              {/* Mode Toggle */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#F1F3F4] border border-[#DADCE0]">
                <button
                  type="button"
                  onClick={() => setPushCreateNew(true)}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    pushCreateNew
                      ? 'bg-white text-[#1A73E8] shadow-2xs'
                      : 'text-[#5F6368] hover:text-[#202124]'
                  }`}
                >
                  {tr('Crear Nueva Cohorte / Equipo', 'Create New Cohort / Team')}
                </button>
                <button
                  type="button"
                  onClick={() => setPushCreateNew(false)}
                  disabled={teams.length === 0}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer disabled:opacity-40 ${
                    !pushCreateNew
                      ? 'bg-white text-[#1A73E8] shadow-2xs'
                      : 'text-[#5F6368] hover:text-[#202124]'
                  }`}
                >
                  {tr('Vincular a Equipo Existente', 'Link to Existing Team')}
                </button>
              </div>

              {pushCreateNew ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#3C4043] mb-1">
                      {tr(
                        'Nombre de la Cohorte en Google Skills',
                        'Cohort Name in Google Skills'
                      )}
                    </label>
                    <input
                      type="text"
                      required
                      value={pushCohortName}
                      onChange={(e) => {
                        setPushCohortName(e.target.value);
                        setPushCohortSlug(slugifyCohort(e.target.value));
                      }}
                      className="w-full bg-white border border-[#DADCE0] rounded-xl px-3 py-2 text-xs text-[#202124] focus:outline-none focus:border-[#1A73E8]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#3C4043] mb-1">
                      {tr('Slug de la Cohorte', 'Cohort Slug')}
                    </label>
                    <input
                      type="text"
                      required
                      value={pushCohortSlug}
                      onChange={(e) => setPushCohortSlug(slugifyCohort(e.target.value))}
                      className="w-full bg-[#F8FAFD] border border-[#DADCE0] rounded-xl px-3 py-2 text-xs font-mono text-[#3C4043] focus:outline-none focus:border-[#1A73E8]"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] font-semibold text-[#3C4043] mb-1">
                    {tr(
                      'Selecciona el Equipo Existente en Google Skills',
                      'Select Existing Team in Google Skills'
                    )}
                  </label>
                  <select
                    value={pushExistingSlug}
                    onChange={(e) => setPushExistingSlug(e.target.value)}
                    className="w-full bg-white border border-[#DADCE0] rounded-xl px-3 py-2 text-xs text-[#202124] focus:outline-none focus:border-[#1A73E8]"
                  >
                    {teams
                      .filter((t) => t.team_slug !== 'organizacion-general')
                      .map((t) => (
                        <option key={t.team_slug} value={t.team_slug}>
                          {tData(t.name)} ({t.team_slug})
                        </option>
                      ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-[#3C4043] mb-1">
                  {tr(
                    'Descripción Sincronizada en Google Skills (incluye Resumen + Deep-Links)',
                    'Synced Description in Google Skills (includes Summary + Deep-Links)'
                  )}
                </label>
                <textarea
                  rows={4}
                  value={pushDescription}
                  onChange={(e) => setPushDescription(e.target.value)}
                  className="w-full bg-white border border-[#DADCE0] rounded-xl px-3 py-2 text-xs text-[#202124] focus:outline-none focus:border-[#1A73E8]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#3C4043] mb-1">
                  {tr(
                    'Inscribir Alumnos a la Cohorte (Opcional — pega correos separados por coma o salto de línea)',
                    'Enroll Learners in Cohort (Optional — paste emails separated by commas or line breaks)'
                  )}
                </label>
                <textarea
                  rows={3}
                  value={pushEmails}
                  onChange={(e) => setPushEmails(e.target.value)}
                  placeholder={tr(
                    'colaborador1@empresa.com, colaborador2@empresa.com',
                    'learner1@company.com, learner2@company.com'
                  )}
                  className="w-full bg-white border border-[#DADCE0] rounded-xl px-3 py-2 text-xs font-mono text-[#202124] focus:outline-none focus:border-[#1A73E8]"
                />
                <label className="inline-flex items-center gap-2 text-xs text-[#3C4043] mt-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pushAssignLicenses}
                    onChange={(e) => setPushAssignLicenses(e.target.checked)}
                    className="rounded border-[#DADCE0] text-[#1E8E3E]"
                  />
                  <span className="font-medium">
                    {tr(
                      'Activar licencia en bloque automáticamente para todos los correos inscritos',
                      'Automatically activate licenses in bulk for all enrolled email addresses'
                    )}
                  </span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E8EAED]">
                <button
                  type="button"
                  onClick={() => setIsPushModalOpen(false)}
                  className="px-4 py-2 rounded-full bg-[#F1F3F4] hover:bg-[#E8EAED] text-xs font-semibold text-[#3C4043] cursor-pointer"
                >
                  {tr('Cancelar', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={pushingCohort}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1E8E3E] hover:bg-[#137333] text-white text-xs font-semibold shadow-sm disabled:opacity-60 cursor-pointer"
                >
                  <Rocket className="w-4 h-4" />
                  <span>
                    {pushingCohort
                      ? tr('Empujando a Google Skills...', 'Pushing to Google Skills...')
                      : tr(
                          'Desplegar Cohorte y Activar Tracking',
                          'Deploy Cohort & Enable Tracking'
                        )}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
