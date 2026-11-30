import React, { useEffect, useMemo, useState } from 'react';
import {
  CurriculumCompliancePlanReport,
  CurriculumPlan,
  TeamStats,
} from '../types';
import { translateLabel } from '../lib/i18n';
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

const PRESET_ROLES = [
  'Ingeniero de IA Generativa y Vertex AI',
  'Arquitecto de Datos en BigQuery y Looker',
  'Arquitecto Cloud Empresarial (PCA)',
  'Especialista en Seguridad Cloud e IAM',
  'Ingeniero DevOps / SRE en Kubernetes (GKE)',
  'Líder Digital en la Nube (Cloud Digital Leader)',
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
  const [teamSlug, setTeamSlug] = useState<string>('org-all');
  const [targetRole, setTargetRole] = useState<string>(PRESET_ROLES[0]);
  const [weeksCount, setWeeksCount] = useState<number>(4);
  const [hoursPerWeek, setHoursPerWeek] = useState<number>(3);
  const [generating, setGenerating] = useState<boolean>(false);
  const [activePlan, setActivePlan] = useState<CurriculumPlan | null>(savedCurricula[0] || null);
  const [copied, setCopied] = useState<boolean>(false);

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
          Cargando diseñador de rutas curriculares...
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
          message: data.error || 'No se pudo generar la ruta curricular.',
        });
      }
    } catch (err: any) {
      console.error('Error generando ruta curricular:', err);
      setBanner({
        type: 'error',
        message: err?.message || 'Error de conexión al generar la ruta.',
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
      console.error('Error eliminando ruta:', err);
    }
  };

  const openPushCohortModal = () => {
    if (!activePlan) return;
    const suggestedName = `Ruta IA: ${activePlan.targetRole}`.slice(0, 75);
    const suggestedSlug = activePlan.deployedTeamSlug || slugifyCohort(suggestedName);
    const defaultExisting =
      activePlan.team_slug !== 'org-all'
        ? activePlan.team_slug
        : teams[0]?.team_slug || '';
    const descLines = [
      `${activePlan.targetRole} (${activePlan.weeksCount} semanas • ${activePlan.hoursPerWeek} hrs/sem).`,
      activePlan.executiveSummary,
      ...activePlan.weeks.map(
        (w) =>
          `Semana ${w.weekNumber} (${w.theme}): ` +
          w.modules.map((m) => `${m.name} -> ${m.url}`).join(' | ')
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
        throw new Error(data.error || 'Error al empujar la ruta a Google Skills.');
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
            ? `Ruta empujada en vivo a Google Skills en la cohorte "${data.plan.deployedTeamName}" (${data.plan.deployedTeamSlug}).`
            : `Cohorte "${data.plan.deployedTeamName}" creada/actualizada en Modo Simulación Demo con tracking automático activo.`,
      });
      await onRefreshCurricula();
      if (onDataMutated) await onDataMutated();
      await loadComplianceSummary();
    } catch (err: any) {
      setBanner({
        type: 'error',
        message: err?.message || 'Error al empujar cohorte a Google Skills.',
      });
    } finally {
      setPushingCohort(false);
    }
  };

  const copyPlanMarkdown = () => {
    if (!activePlan) return;
    const lines = [
      `# 🚀 Ruta de Aprendizaje: ${activePlan.targetRole}`,
      `Cohorte / Equipo: ${activePlan.deployedTeamName || activePlan.team_name} | Duración: ${activePlan.weeksCount} semanas (${activePlan.hoursPerWeek} hrs/semana)`,
      `\n${activePlan.executiveSummary}\n`,
      `Haz clic directamente en los enlaces oficiales de Google Skills para iniciar cada módulo:\n`,
    ];
    for (const w of activePlan.weeks) {
      lines.push(`## Semana ${w.weekNumber}: ${w.theme} (${w.totalMinutes} min)`);
      for (const m of w.modules) {
        lines.push(
          `- [${translateLabel(m.content_type)}] **${m.name}** (${m.estimatedMinutes} min) 👉 ${m.url}`
        );
        lines.push(`  *Objetivo:* ${m.objective}`);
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
        'Ruta',
        'Cohorte',
        'Semana',
        'Tema Semanal',
        'Modulo',
        'Tipo',
        'Nivel',
        'Dominio',
        'Minutos Estimados',
        'Objetivo',
        'Content ID',
        'Deep Link Google Skills',
      ].join(','),
      ...activePlan.weeks.flatMap((w) =>
        w.modules.map((m) =>
          [
            esc(activePlan.targetRole),
            esc(activePlan.deployedTeamName || activePlan.team_name),
            w.weekNumber,
            esc(w.theme),
            esc(m.name),
            esc(translateLabel(m.content_type)),
            esc(translateLabel(m.level)),
            esc(translateLabel(m.category)),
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
    a.download = `ruta-${slugifyCohort(activePlan.targetRole)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header */}
      <div className="google-card p-6 border-l-4 border-l-[#9334E6]">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#7627BB] bg-[#F3E8FD] px-2.5 py-0.5 rounded-full">
          Arquitectura Curricular Personalizada ({geminiModel}) • Empuje y Deep-Links
        </span>
        <h2 className="text-xl font-bold text-[#202124] mt-2">
          Diseñador de Rutas de Aprendizaje con IA y Despliegue a Google Skills
        </h2>
        <p className="text-xs text-[#5F6368] mt-1">
          Construye rutas semana por semana sobre el catálogo oficial, empújalas como cohorte en Google Skills con activación de licencias en bloque y mide automáticamente el avance real.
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
                Ver Seguimiento en Vivo →
              </button>
            )}
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="opacity-75 hover:opacity-100 cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}

      {/* Generator Form */}
      <form onSubmit={handleGenerate} className="google-card p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="md:col-span-2">
            <label className="block text-[11px] font-semibold text-[#3C4043] mb-1.5">
              Rol o Competencia Objetivo
            </label>
            <input
              type="text"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="Ej. Arquitecto de Datos en BigQuery..."
              className="w-full bg-white border border-[#DADCE0] rounded-xl px-3.5 py-2 text-xs text-[#202124] focus:outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#E8F0FE]"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {PRESET_ROLES.map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setTargetRole(role)}
                  className={`text-[10px] px-2.5 py-1 rounded-full border transition-colors cursor-pointer ${
                    targetRole === role
                      ? 'bg-[#F3E8FD] text-[#7627BB] border-[#D7AEFB] font-semibold'
                      : 'bg-[#F8FAFD] text-[#5F6368] border-[#E8EAED] hover:text-[#202124] hover:bg-[#F1F3F4]'
                  }`}
                >
                  {role}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#3C4043] mb-1.5">
              Equipo Destinatario
            </label>
            <select
              value={teamSlug}
              onChange={(e) => setTeamSlug(e.target.value)}
              className="w-full bg-white border border-[#DADCE0] rounded-xl px-3 py-2 text-xs text-[#202124] focus:outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#E8F0FE]"
            >
              <option value="org-all">Toda la Organización</option>
              {teams.map((t) => (
                <option key={t.team_slug} value={t.team_slug}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-semibold text-[#3C4043] mb-1.5">
                Semanas
              </label>
              <input
                type="number"
                min={1}
                max={12}
                value={weeksCount}
                onChange={(e) => setWeeksCount(Number(e.target.value))}
                className="w-full bg-white border border-[#DADCE0] rounded-xl px-3 py-2 text-xs text-[#202124] focus:outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#E8F0FE]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#3C4043] mb-1.5">
                Hrs / Sem
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={hoursPerWeek}
                onChange={(e) => setHoursPerWeek(Number(e.target.value))}
                className="w-full bg-white border border-[#DADCE0] rounded-xl px-3 py-2 text-xs text-[#202124] focus:outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#E8F0FE]"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E8EAED]">
          <span className="text-[11px] text-[#5F6368]">
            Cruce automático contra las brechas actuales de la Matriz de Habilidades y los cursos del catálogo.
          </span>
          <button
            type="submit"
            disabled={generating}
            className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#1A73E8] to-[#9334E6] hover:from-[#1557B0] hover:to-[#7627BB] text-white text-xs font-semibold shadow-sm transition-all disabled:opacity-60 cursor-pointer"
          >
            <Wand2 className={`w-4 h-4 ${generating ? 'animate-spin' : ''}`} />
            <span>
              {generating ? 'Diseñando Plan Semanal con IA...' : 'Generar Ruta de Aprendizaje'}
            </span>
          </button>
        </div>
      </form>

      {/* Saved Curricula Selector + Active Plan Display */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Saved Plans Sidebar */}
        <div className="google-card p-4 space-y-3 h-fit">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#5F6368] px-1">
            Rutas Guardadas ({savedCurricula.length})
          </h3>
          {savedCurricula.length === 0 ? (
            <p className="text-xs text-[#5F6368] py-6 text-center">
              Aún no has generado ninguna ruta curricular.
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
                        {c.deployedTeamName || c.team_name}
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-1.5">
                        <span className="text-[10px] font-mono font-semibold text-[#9334E6]">
                          {c.weeksCount} sem • {c.hoursPerWeek}h/sem
                        </span>
                        {comp && (
                          <span className="text-[10px] font-mono font-bold text-[#137333]">
                            {comp.overallCompletionPct}%
                          </span>
                        )}
                      </div>
                      {c.deployedTeamSlug && (
                        <span className="inline-block mt-1 text-[9px] font-bold px-2 py-0.2 rounded-full bg-[#E6F4EA] text-[#137333]">
                          Empujada: {c.deployedTeamSlug}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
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
                Seleccionando laboratorios del catálogo de Google Skills y estructurando semanas con{' '}
                {geminiModel}...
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
                        {activePlan.weeksCount} Semanas • {activePlan.hoursPerWeek} hrs/semana
                      </span>
                      <span className="text-[10px] font-mono text-[#5F6368]">
                        Cohorte: {activePlan.deployedTeamName || activePlan.team_name}
                      </span>
                      {activePlan.deployedTeamSlug && (
                        <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#E6F4EA] text-[#137333] border border-[#CEEAD6]">
                          Sincronizada en Skills ({activePlan.deployedTeamSlug})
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
                          Brechas cubiertas:
                        </span>
                        {activePlan.detectedGapsAddressed.map((g) => (
                          <span
                            key={g}
                            className="text-[10px] px-2.5 py-0.5 rounded-full bg-[#E8F0FE] text-[#1967D2] border border-[#D2E3FC] font-medium"
                          >
                            {translateLabel(g)}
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
                      <span>Empujar Cohorte a Google Skills</span>
                    </button>

                    {onOpenCompliance && (
                      <button
                        type="button"
                        onClick={() => onOpenCompliance(activePlan.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#E8F0FE] hover:bg-[#D2E3FC] text-[#174EA6] border border-[#AECBFA] text-xs font-semibold cursor-pointer"
                      >
                        <BarChart3 className="w-3.5 h-3.5" />
                        <span>Seguimiento</span>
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
                      <span>{copied ? 'Copiado' : 'Copiar Deep-Links'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={exportPlanLmsCsv}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white hover:bg-[#F8FAFD] border border-[#DADCE0] text-[#3C4043] text-xs font-medium cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[#5F6368]" />
                      <span>CSV LMS</span>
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
                          Tracking Automático de Cumplimiento: {activeCompliance.overallCompletionPct}% promedio
                        </div>
                        <div className="text-[11px] text-[#5F6368]">
                          {activeCompliance.targetLearnersCount} alumnos en cohorte •{' '}
                          <span className="text-[#137333] font-semibold">
                            {activeCompliance.completedLearnersCount} completaron 100%
                          </span>{' '}
                          • {activeCompliance.inProgressLearnersCount} en progreso •{' '}
                          {activeCompliance.totalHoursInvested}h invertidas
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
                            S{week.weekNumber}
                          </span>
                          <div>
                            <h4 className="text-sm font-bold text-[#202124]">
                              Semana {week.weekNumber}: {week.theme}
                            </h4>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 text-xs font-mono text-[#5F6368]">
                          {weekComp && (
                            <span className="text-[#137333] font-bold">
                              {weekComp.completionRatePct}% completado
                            </span>
                          )}
                          <span className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {week.totalMinutes} min est.
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                        {week.modules.map((mod, mIdx) => {
                          const modComp = weekComp?.modules[mIdx];
                          return (
                            <div
                              key={mIdx}
                              className="p-3.5 rounded-xl bg-white border border-[#E8EAED] shadow-2xs flex flex-col justify-between space-y-2.5 hover:border-[#AECBFA] transition-colors"
                            >
                              <div>
                                <div className="flex items-center justify-between gap-2 mb-1">
                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#E8F0FE] text-[#1967D2]">
                                    {translateLabel(mod.content_type)}
                                  </span>
                                  <span className="text-[10px] font-mono text-[#5F6368]">
                                    {translateLabel(mod.level)} • {mod.estimatedMinutes} min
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
                                    ? `${modComp.completedLearnersCount} aprobados (${modComp.completionRatePct}%)`
                                    : translateLabel(mod.category)}
                                </span>
                                <a
                                  href={mod.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E8F0FE] hover:bg-[#D2E3FC] text-[#174EA6] font-semibold shrink-0"
                                >
                                  <span>Iniciar en Google Skills</span>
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
                Configura el rol objetivo arriba y presiona{' '}
                <strong>"Generar Ruta de Aprendizaje"</strong> para crear tu primer plan semanal con IA.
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
                    Empujar Ruta como Cohorte en Google Skills
                  </h3>
                  <p className="text-xs text-[#5F6368]">
                    Crea o actualiza el equipo en Google Skills con los deep-links, inscribe alumnos y activa licencias en bloque.
                  </p>
                </div>
              </div>
              <button
                type="button"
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
                  Crear Nueva Cohorte / Equipo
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
                  Vincular a Equipo Existente
                </button>
              </div>

              {pushCreateNew ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#3C4043] mb-1">
                      Nombre de la Cohorte en Google Skills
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
                      Slug de la Cohorte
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
                    Selecciona el Equipo Existente en Google Skills
                  </label>
                  <select
                    value={pushExistingSlug}
                    onChange={(e) => setPushExistingSlug(e.target.value)}
                    className="w-full bg-white border border-[#DADCE0] rounded-xl px-3 py-2 text-xs text-[#202124] focus:outline-none focus:border-[#1A73E8]"
                  >
                    {teams.map((t) => (
                      <option key={t.team_slug} value={t.team_slug}>
                        {t.name} ({t.team_slug})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-[#3C4043] mb-1">
                  Descripción Sincronizada en Google Skills (incluye Resumen + Deep-Links)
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
                  Inscribir Alumnos a la Cohorte (Opcional — pega correos separados por coma o salto de línea)
                </label>
                <textarea
                  rows={3}
                  value={pushEmails}
                  onChange={(e) => setPushEmails(e.target.value)}
                  placeholder="colaborador1@empresa.com, colaborador2@empresa.com"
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
                    Activar licencia en bloque automáticamente para todos los correos inscritos
                  </span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E8EAED]">
                <button
                  type="button"
                  onClick={() => setIsPushModalOpen(false)}
                  className="px-4 py-2 rounded-full bg-[#F1F3F4] hover:bg-[#E8EAED] text-xs font-semibold text-[#3C4043] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={pushingCohort}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1E8E3E] hover:bg-[#137333] text-white text-xs font-semibold shadow-sm disabled:opacity-60 cursor-pointer"
                >
                  <Rocket className="w-4 h-4" />
                  <span>
                    {pushingCohort ? 'Empujando a Google Skills...' : 'Desplegar Cohorte y Activar Tracking'}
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
