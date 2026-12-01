import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityTrackingResponse,
  CurriculumCompliancePlanReport,
  CurriculumComplianceResponse,
} from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Filter,
  Search,
  Download,
  TrendingUp,
  Layers,
  Users,
  Award,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Wand2,
  RotateCcw,
  Activity,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';

interface ActivityTrackingDashboardProps {
  initialSubTab?: 'activities' | 'compliance';
  focusedPlanId?: string | null;
  onSelectMember: (email: string) => void;
  onGoToCurriculum: () => void;
}

const TOOLTIP_STYLE = {
  backgroundColor: '#FFFFFF',
  borderColor: '#DADCE0',
  borderRadius: '12px',
  fontSize: '12px',
  color: '#202124',
  boxShadow: '0 4px 14px rgba(60, 64, 67, 0.12)',
};

export const ActivityTrackingDashboard: React.FC<ActivityTrackingDashboardProps> = ({
  initialSubTab = 'activities',
  focusedPlanId = null,
  onSelectMember,
  onGoToCurriculum,
}) => {
  const { lang, locale, tr, tLabel, tData } = useLanguage();

  const translateActivityStatus = useCallback(
    (status: string) => {
      if (status === 'Aprobado') return tr('Aprobado', 'Passed');
      if (status === 'En Curso') return tr('En Curso', 'In Progress');
      if (status === 'No Aprobado') return tr('No Aprobado', 'Not Passed');
      return tData(status);
    },
    [tr, tData]
  );

  const translateLearnerStage = useCallback(
    (stage: string) => {
      if (stage === 'all') return tr('Todos', 'All');
      if (stage === 'Completada') return tr('Completada', 'Completed');
      if (stage === 'Avanzado') return tr('Avanzado', 'Advanced');
      if (stage === 'En Curso') return tr('En Curso', 'In Progress');
      if (stage === 'Sin Iniciar') return tr('Sin Iniciar', 'Not Started');
      return tData(stage);
    },
    [tr, tData]
  );

  const [subTab, setSubTab] = useState<'activities' | 'compliance'>(
    focusedPlanId ? 'compliance' : initialSubTab
  );

  // ==========================================
  // STATE: Curriculum Compliance View
  // ==========================================
  const [compliancePlans, setCompliancePlans] = useState<CurriculumCompliancePlanReport[]>([]);
  const [loadingCompliance, setLoadingCompliance] = useState<boolean>(true);
  const [selectedPlanId, setSelectedPlanId] = useState<string>(focusedPlanId || '');
  const [learnerSearch, setLearnerSearch] = useState<string>('');
  const [learnerStageFilter, setLearnerStageFilter] = useState<
    'all' | 'Completada' | 'Avanzado' | 'En Curso' | 'Sin Iniciar'
  >('all');

  // ==========================================
  // STATE: Master Activity Tracking View
  // ==========================================
  const [tracking, setTracking] = useState<ActivityTrackingResponse | null>(null);
  const [loadingTracking, setLoadingTracking] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [debouncedQuery, setDebouncedQuery] = useState<string>('');
  const [teamFilter, setTeamFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'passed' | 'in_progress' | 'failed'>(
    'all'
  );
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [page, setPage] = useState<number>(1);

  useEffect(() => {
    if (focusedPlanId) {
      setSubTab('compliance');
      setSelectedPlanId(focusedPlanId);
    }
  }, [focusedPlanId]);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQuery(searchQuery);
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const fetchCompliance = useCallback(async () => {
    setLoadingCompliance(true);
    try {
      const res = await fetch('/api/analytics/curriculum-compliance');
      const data: { ok: boolean } & CurriculumComplianceResponse = await res.json();
      if (data.ok && Array.isArray(data.plans)) {
        setCompliancePlans(data.plans);
        setSelectedPlanId((prev) => prev || focusedPlanId || data.plans[0]?.planId || '');
      }
    } catch (err) {
      console.error('Error loading curriculum compliance:', err);
    } finally {
      setLoadingCompliance(false);
    }
  }, [focusedPlanId]);

  const fetchActivityTracking = useCallback(async () => {
    setLoadingTracking(true);
    try {
      const params = new URLSearchParams({
        q: debouncedQuery,
        teamSlug: teamFilter,
        activityType: typeFilter,
        category: categoryFilter,
        status: statusFilter,
        startDate,
        endDate,
        page: String(page),
        pageSize: '40',
      });
      const res = await fetch(`/api/analytics/activity-tracking?${params.toString()}`);
      const data = await res.json();
      if (data.ok && data.tracking) {
        setTracking(data.tracking);
      }
    } catch (err) {
      console.error('Error loading activity tracking dashboard:', err);
    } finally {
      setLoadingTracking(false);
    }
  }, [debouncedQuery, teamFilter, typeFilter, categoryFilter, statusFilter, startDate, endDate, page]);

  useEffect(() => {
    void fetchCompliance();
  }, [fetchCompliance]);

  useEffect(() => {
    void fetchActivityTracking();
  }, [fetchActivityTracking]);

  const activeCompliancePlan = useMemo(() => {
    if (compliancePlans.length === 0) return null;
    return compliancePlans.find((p) => p.planId === selectedPlanId) || compliancePlans[0];
  }, [compliancePlans, selectedPlanId]);

  const filteredPlanLearners = useMemo(() => {
    if (!activeCompliancePlan) return [];
    const q = learnerSearch.trim().toLowerCase();
    return activeCompliancePlan.learners.filter((l) => {
      if (learnerStageFilter !== 'all' && l.statusLabel !== learnerStageFilter) return false;
      if (!q) return true;
      return (
        l.name.toLowerCase().includes(q) ||
        l.email.toLowerCase().includes(q) ||
        l.team_name.toLowerCase().includes(q) ||
        tData(l.team_name).toLowerCase().includes(q)
      );
    });
  }, [activeCompliancePlan, learnerSearch, learnerStageFilter, tData]);

  const resetActivityFilters = () => {
    setSearchQuery('');
    setDebouncedQuery('');
    setTeamFilter('all');
    setTypeFilter('all');
    setCategoryFilter('all');
    setStatusFilter('all');
    setStartDate('');
    setEndDate('');
    setPage(1);
  };

  const exportCurrentActivitiesCsv = async () => {
    if (!tracking || tracking.pagination.totalFiltered === 0) return;
    let exportItems = tracking.items;
    try {
      if (tracking.pagination.totalFiltered > tracking.items.length) {
        const allFetched: typeof tracking.items = [];
        const maxPages = Math.min(25, Math.ceil(tracking.pagination.totalFiltered / 200));
        for (let p = 1; p <= maxPages; p++) {
          const params = new URLSearchParams({
            q: debouncedQuery,
            teamSlug: teamFilter,
            activityType: typeFilter,
            category: categoryFilter,
            status: statusFilter,
            startDate,
            endDate,
            page: String(p),
            pageSize: '200',
          });
          const res = await fetch(`/api/analytics/activity-tracking?${params.toString()}`);
          const json = await res.json();
          if (json?.ok && Array.isArray(json.tracking?.items)) {
            allFetched.push(...json.tracking.items);
          }
        }
        if (allFetched.length > 0) exportItems = allFetched;
      }
    } catch {
      // Fallback to currently loaded items
    }

    const esc = (v: unknown) => {
      const raw = v === null || v === undefined ? '' : String(v);
      const s = /^[=+\-@]/.test(raw) && !/^-\d+(\.\d+)?$/.test(raw) ? `'${raw}` : raw;
      return s.includes(',') || s.includes('"') || s.includes('\n')
        ? `"${s.replace(/"/g, '""')}"`
        : s;
    };
    const rows = [
      [
        tr('Colaborador', 'Learner'),
        tr('Correo', 'Email'),
        tr('Equipo', 'Team'),
        tr('Actividad', 'Activity'),
        tr('Tipo', 'Type'),
        tr('Dominio', 'Domain'),
        tr('Estado', 'Status'),
        tr('Calificación %', 'Score %'),
        tr('Minutos', 'Minutes'),
        tr('Fecha Inicio', 'Start Date'),
        tr('Fecha Fin', 'Completion Date'),
        tr('Deep Link Google Skills', 'Google Skills Deep Link'),
      ].join(','),
      ...exportItems.map((it) =>
        [
          esc(it.memberName),
          esc(it.memberEmail),
          esc(tData(it.team_name)),
          esc(tData(it.activityName)),
          esc(tLabel(it.activityType)),
          esc(tLabel(it.category)),
          esc(translateActivityStatus(it.statusLabel)),
          it.scorePct ?? '',
          it.minutesSpent,
          esc(it.dateStarted),
          esc(it.dateCompleted),
          esc(it.deepLinkUrl),
        ].join(',')
      ),
    ];
    const blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download =
      lang === 'en' ? 'filtered-activity-tracking.csv' : 'seguimiento-actividades-filtrado.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header + Sub-Navigation Switcher */}
      <div className="google-card p-6 border-l-4 border-l-[#34A853] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#137333] bg-[#E6F4EA] px-2.5 py-0.5 rounded-full">
            {tr(
              'Monitoreo Operativo LXP • Deep-Links y Tracking Automático',
              'LXP Operational Monitoring • Deep-Links & Automated Tracking'
            )}
          </span>
          <h2 className="text-xl font-bold text-[#202124] mt-2">
            {tr(
              'Centro de Seguimiento de Actividades y Cumplimiento de Rutas',
              'Activity Tracking & Learning Path Compliance Hub'
            )}
          </h2>
          <p className="text-xs text-[#5F6368] mt-1">
            {tr(
              'Supervisa todas las actividades iniciadas y aprobadas en tiempo real y mide automáticamente el avance de cada cohorte en tus rutas con IA.',
              'Monitor all started and passed activities in real time and automatically track each cohort’s progress across your AI learning paths.'
            )}
          </p>
        </div>

        <div className="inline-flex rounded-full bg-[#F1F3F4] p-1 border border-[#DADCE0] self-start lg:self-auto shrink-0">
          <button
            type="button"
            onClick={() => setSubTab('activities')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
              subTab === 'activities'
                ? 'bg-white text-[#1A73E8] shadow-2xs'
                : 'text-[#5F6368] hover:text-[#202124]'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>{tr('Tablero de Actividades', 'Activity Dashboard')}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('compliance')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
              subTab === 'compliance'
                ? 'bg-white text-[#9334E6] shadow-2xs'
                : 'text-[#5F6368] hover:text-[#202124]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>
              {tr('Cumplimiento de Rutas', 'Path Compliance')} ({compliancePlans.length})
            </span>
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* VIEW 1: MASTER ACTIVITY TRACKING DASHBOARD                            */}
      {/* ===================================================================== */}
      {subTab === 'activities' && (
        <div className="space-y-6">
          {/* Multi-Filter Bar */}
          <div className="google-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#202124]">
                <Filter className="w-4 h-4 text-[#1A73E8]" />
                <span>{tr('Filtros Dinámicos de Actividades', 'Dynamic Activity Filters')}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={resetActivityFilters}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#F1F3F4] hover:bg-[#E8EAED] text-[#3C4043] text-[11px] font-medium cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{tr('Limpiar filtros', 'Clear filters')}</span>
                </button>
                <button
                  type="button"
                  onClick={exportCurrentActivitiesCsv}
                  disabled={!tracking || tracking.items.length === 0}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#1E8E3E] hover:bg-[#137333] text-white text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{tr('Exportar Vista CSV', 'Export CSV View')}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              <div className="lg:col-span-2 relative">
                <Search className="w-3.5 h-3.5 text-[#5F6368] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={tr(
                    'Buscar alumno, correo, laboratorio o curso...',
                    'Search learner, email, lab, or course...'
                  )}
                  className="w-full bg-[#F8FAFD] border border-[#DADCE0] rounded-xl pl-8 pr-3 py-2 text-xs text-[#202124] focus:outline-none focus:border-[#1A73E8] focus:bg-white"
                />
              </div>

              <select
                value={teamFilter}
                onChange={(e) => {
                  setTeamFilter(e.target.value);
                  setPage(1);
                }}
                className="bg-white border border-[#DADCE0] rounded-xl px-3 py-2 text-xs text-[#202124] focus:outline-none focus:border-[#1A73E8]"
              >
                <option value="all">{tr('Todos los Equipos', 'All Teams')}</option>
                {(tracking?.availableTeams || []).map((t) => (
                  <option key={t.slug} value={t.slug}>
                    {tData(t.name)}
                  </option>
                ))}
              </select>

              <select
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  setPage(1);
                }}
                className="bg-white border border-[#DADCE0] rounded-xl px-3 py-2 text-xs text-[#202124] focus:outline-none focus:border-[#1A73E8]"
              >
                <option value="all">{tr('Todos los Tipos', 'All Types')}</option>
                {(tracking?.availableTypes || []).map((t) => (
                  <option key={t} value={t}>
                    {tLabel(t)}
                  </option>
                ))}
              </select>

              <select
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setPage(1);
                }}
                className="bg-white border border-[#DADCE0] rounded-xl px-3 py-2 text-xs text-[#202124] focus:outline-none focus:border-[#1A73E8]"
              >
                <option value="all">{tr('Todos los Dominios', 'All Domains')}</option>
                {(tracking?.availableCategories || []).map((c) => (
                  <option key={c} value={c}>
                    {tLabel(c)}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as any);
                  setPage(1);
                }}
                className="bg-white border border-[#DADCE0] rounded-xl px-3 py-2 text-xs text-[#202124] focus:outline-none focus:border-[#1A73E8]"
              >
                <option value="all">{tr('Todos los Estados', 'All Statuses')}</option>
                <option value="passed">{tr('Aprobadas', 'Passed')}</option>
                <option value="in_progress">{tr('En Curso', 'In Progress')}</option>
                <option value="failed">{tr('No Aprobadas', 'Not Passed')}</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-[#5F6368]">
              <span className="font-medium">{tr('Ventana de fechas:', 'Date range:')}</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPage(1);
                }}
                className="bg-white border border-[#DADCE0] rounded-lg px-2.5 py-1 text-xs text-[#202124]"
              />
              <span>{tr('a', 'to')}</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPage(1);
                }}
                className="bg-white border border-[#DADCE0] rounded-lg px-2.5 py-1 text-xs text-[#202124]"
              />
            </div>
          </div>

          {loadingTracking && !tracking ? (
            <div className="google-card p-16 flex flex-col items-center justify-center space-y-3">
              <div className="w-10 h-10 border-4 border-[#E8F0FE] border-t-[#1A73E8] rounded-full animate-spin" />
              <p className="text-xs text-[#5F6368]">
                {tr(
                  'Cargando métricas y registro de actividades...',
                  'Loading metrics and activity log...'
                )}
              </p>
            </div>
          ) : tracking ? (
            <>
              {/* 5 Dynamic KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <div className="google-card p-5 relative overflow-hidden">
                  <div className="absolute top-0 left-0 right-0 h-1 bg-[#4285F4]" />
                  <div className="flex items-center justify-between text-[#5F6368] mb-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider">
                      {tr('Actividades', 'Activities')}
                    </span>
                    <TrendingUp className="w-4 h-4 text-[#1A73E8]" />
                  </div>
                  <div className="text-2xl font-bold text-[#202124]">
                    {tracking.kpis.totalActivities.toLocaleString(locale)}
                  </div>
                  <p className="text-[11px] text-[#5F6368] mt-1">
                    {tracking.kpis.uniqueLearners.toLocaleString(locale)}{' '}
                    {tr('colaboradores activos', 'active learners')}
                  </p>
                </div>

                <div className="google-card p-5 relative overflow-hidden">
                  <div className="absolute top-0 left-0 right-0 h-1 bg-[#34A853]" />
                  <div className="flex items-center justify-between text-[#5F6368] mb-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider">
                      {tr('Aprobadas', 'Passed')}
                    </span>
                    <CheckCircle2 className="w-4 h-4 text-[#1E8E3E]" />
                  </div>
                  <div className="text-2xl font-bold text-[#137333]">
                    {tracking.kpis.passedCount.toLocaleString(locale)}
                  </div>
                  <p className="text-[11px] text-[#5F6368] mt-1">
                    {tracking.kpis.passRate}% {tr('tasa de aprobación', 'pass rate')}
                  </p>
                </div>

                <div className="google-card p-5 relative overflow-hidden">
                  <div className="absolute top-0 left-0 right-0 h-1 bg-[#FBBC04]" />
                  <div className="flex items-center justify-between text-[#5F6368] mb-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider">
                      {tr('En Curso / Intento', 'In Progress / Attempted')}
                    </span>
                    <AlertCircle className="w-4 h-4 text-[#E37400]" />
                  </div>
                  <div className="text-2xl font-bold text-[#202124]">
                    {(tracking.kpis.inProgressCount + tracking.kpis.failedCount).toLocaleString(
                      locale
                    )}
                  </div>
                  <p className="text-[11px] text-[#5F6368] mt-1">
                    {tracking.kpis.inProgressCount.toLocaleString(locale)}{' '}
                    {tr('en curso', 'in progress')} •{' '}
                    {tracking.kpis.failedCount.toLocaleString(locale)}{' '}
                    {tr('no aprob.', 'not passed')}
                  </p>
                </div>

                <div className="google-card p-5 relative overflow-hidden">
                  <div className="absolute top-0 left-0 right-0 h-1 bg-[#9334E6]" />
                  <div className="flex items-center justify-between text-[#5F6368] mb-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider">
                      {tr('Horas Invertidas', 'Hours Invested')}
                    </span>
                    <Clock className="w-4 h-4 text-[#9334E6]" />
                  </div>
                  <div className="text-2xl font-bold text-[#202124]">
                    {tracking.kpis.totalHours.toLocaleString(locale)}h
                  </div>
                  <p className="text-[11px] text-[#5F6368] mt-1">
                    {tr('Tiempo efectivo en plataforma', 'Effective platform learning time')}
                  </p>
                </div>

                <div className="google-card p-5 relative overflow-hidden">
                  <div className="absolute top-0 left-0 right-0 h-1 bg-[#EA4335]" />
                  <div className="flex items-center justify-between text-[#5F6368] mb-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider">
                      {tr('Puntaje Promedio', 'Average Score')}
                    </span>
                    <Award className="w-4 h-4 text-[#D93025]" />
                  </div>
                  <div className="text-2xl font-bold text-[#202124]">
                    {tracking.kpis.avgScore}%
                  </div>
                  <p className="text-[11px] text-[#5F6368] mt-1">
                    {tr('En evaluaciones calificadas', 'Across graded assessments')}
                  </p>
                </div>
              </div>

              {/* Charts Row */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 google-card p-6">
                  <h3 className="text-sm font-bold text-[#202124] mb-1">
                    {tr(
                      'Evolución de Actividades Iniciadas vs. Aprobadas',
                      'Started vs. Passed Activity Trend'
                    )}
                  </h3>
                  <p className="text-xs text-[#5F6368] mb-4">
                    {tr(
                      'Ritmo histórico de participación y acreditación bajo los filtros seleccionados',
                      'Historical participation and completion pace under the selected filters'
                    )}
                  </p>
                  <div className="h-[250px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={tracking.timeline}>
                        <defs>
                          <linearGradient id="trkStarted" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#4285F4" stopOpacity={0.28} />
                            <stop offset="95%" stopColor="#4285F4" stopOpacity={0.02} />
                          </linearGradient>
                          <linearGradient id="trkPassed" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#34A853" stopOpacity={0.32} />
                            <stop offset="95%" stopColor="#34A853" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E8EAED" />
                        <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#5F6368' }} />
                        <YAxis tick={{ fontSize: 11, fill: '#5F6368' }} />
                        <Tooltip contentStyle={TOOLTIP_STYLE} />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                        <Area
                          type="monotone"
                          dataKey="started"
                          name={tr('Iniciadas', 'Started')}
                          stroke="#1A73E8"
                          strokeWidth={2}
                          fill="url(#trkStarted)"
                        />
                        <Area
                          type="monotone"
                          dataKey="passed"
                          name={tr('Aprobadas', 'Passed')}
                          stroke="#1E8E3E"
                          strokeWidth={2}
                          fill="url(#trkPassed)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="google-card p-6">
                  <h3 className="text-sm font-bold text-[#202124] mb-1">
                    {tr('Cumplimiento por Formato', 'Completion by Format')}
                  </h3>
                  <p className="text-xs text-[#5F6368] mb-4">
                    {tr(
                      'Laboratorios, cursos, rutas e insignias',
                      'Hands-on labs, courses, paths, and skill badges'
                    )}
                  </p>
                  <div className="h-[250px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={tracking.byType.map((t) => ({
                          ...t,
                          typeLabel: tLabel(t.type),
                        }))}
                        layout="vertical"
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E8EAED" />
                        <XAxis type="number" tick={{ fontSize: 11, fill: '#5F6368' }} />
                        <YAxis
                          type="category"
                          dataKey="typeLabel"
                          width={95}
                          tick={{ fontSize: 11, fill: '#3C4043' }}
                        />
                        <Tooltip contentStyle={TOOLTIP_STYLE} />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                        <Bar
                          dataKey="passed"
                          name={tr('Aprobadas', 'Passed')}
                          stackId="a"
                          fill="#34A853"
                          radius={[0, 4, 4, 0]}
                        />
                        <Bar
                          dataKey="inProgressOrFailed"
                          name={tr('En Curso / Intento', 'In Progress / Attempted')}
                          stackId="a"
                          fill="#FBBC04"
                          radius={[0, 4, 4, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Paginated Activity Table with Direct Deep-Links */}
              <div className="google-card p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#202124]">
                      {tr(
                        'Sábana Interactiva de Actividades con Deep-Links Directos',
                        'Interactive Activity Ledger with Direct Deep-Links'
                      )}
                    </h3>
                    <p className="text-xs text-[#5F6368]">
                      {tr('Mostrando página', 'Showing page')} {tracking.pagination.page}{' '}
                      {tr('de', 'of')} {tracking.pagination.totalPages} (
                      {tracking.pagination.totalFiltered.toLocaleString(locale)}{' '}
                      {tr('registros encontrados', 'records found')})
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={tracking.pagination.page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#F1F3F4] hover:bg-[#E8EAED] text-xs font-medium disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>{tr('Anterior', 'Previous')}</span>
                    </button>
                    <span className="text-xs font-mono text-[#5F6368]">
                      {tracking.pagination.page} / {tracking.pagination.totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={tracking.pagination.page >= tracking.pagination.totalPages}
                      onClick={() =>
                        setPage((p) => Math.min(tracking.pagination.totalPages, p + 1))
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#F1F3F4] hover:bg-[#E8EAED] text-xs font-medium disabled:opacity-40 cursor-pointer"
                    >
                      <span>{tr('Siguiente', 'Next')}</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto border border-[#E8EAED] rounded-2xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-[#F8FAFD] text-[#5F6368] border-b border-[#E8EAED]">
                      <tr>
                        <th className="py-3 px-3 font-semibold">{tr('Colaborador', 'Learner')}</th>
                        <th className="py-3 px-3 font-semibold">{tr('Equipo', 'Team')}</th>
                        <th className="py-3 px-3 font-semibold">
                          {tr('Módulo / Actividad', 'Module / Activity')}
                        </th>
                        <th className="py-3 px-3 font-semibold">{tr('Tipo', 'Type')}</th>
                        <th className="py-3 px-3 font-semibold">{tr('Estado', 'Status')}</th>
                        <th className="py-3 px-3 font-semibold text-right">
                          {tr('Puntaje', 'Score')}
                        </th>
                        <th className="py-3 px-3 font-semibold text-right">
                          {tr('Tiempo', 'Time')}
                        </th>
                        <th className="py-3 px-3 font-semibold text-right">
                          {tr('Fecha', 'Date')}
                        </th>
                        <th className="py-3 px-3 font-semibold text-right">Google Skills</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8EAED] bg-white">
                      {tracking.items.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-12 text-center text-[#5F6368]">
                            {tr(
                              'No se encontraron actividades con los criterios actuales.',
                              'No activities matched the current filter criteria.'
                            )}
                          </td>
                        </tr>
                      ) : (
                        tracking.items.map((item) => (
                          <tr key={item.id} className="hover:bg-[#F8FAFD] transition-colors">
                            <td className="py-2.5 px-3">
                              <button
                                type="button"
                                onClick={() => onSelectMember(item.memberEmail)}
                                className="text-left group cursor-pointer"
                              >
                                <div className="font-semibold text-[#202124] group-hover:text-[#1A73E8]">
                                  {item.memberName}
                                </div>
                                <div className="text-[10px] font-mono text-[#5F6368]">
                                  {item.memberEmail}
                                </div>
                              </button>
                            </td>
                            <td className="py-2.5 px-3 text-[11px] text-[#3C4043] max-w-[150px] truncate">
                              {tData(item.team_name)}
                            </td>
                            <td className="py-2.5 px-3 max-w-[280px]">
                              <div className="font-semibold text-[#202124] line-clamp-1">
                                {tData(item.activityName)}
                              </div>
                              <div className="text-[10px] text-[#5F6368] line-clamp-1">
                                {item.parentName
                                  ? `${tr('Ruta', 'Path')}: ${tData(item.parentName)}`
                                  : tLabel(item.category)}
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#E8F0FE] text-[#1967D2]">
                                {tLabel(item.activityType)}
                              </span>
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                  item.statusLabel === 'Aprobado'
                                    ? 'bg-[#E6F4EA] text-[#137333] border-[#CEEAD6]'
                                    : item.statusLabel === 'En Curso'
                                    ? 'bg-[#FEF7E0] text-[#B06000] border-[#FEEFC3]'
                                    : 'bg-[#FCE8E6] text-[#C5221F] border-[#FAD2CF]'
                                }`}
                              >
                                {translateActivityStatus(item.statusLabel)}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-[#202124]">
                              {item.scorePct !== null ? `${item.scorePct}%` : '—'}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-[#5F6368]">
                              {item.minutesSpent}m
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-[11px] text-[#5F6368] whitespace-nowrap">
                              {(item.dateCompleted || item.dateStarted || '').slice(0, 10) || '—'}
                            </td>
                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                              <a
                                href={item.deepLinkUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F8FAFD] hover:bg-[#E8F0FE] text-[#1A73E8] border border-[#D2E3FC] text-[10px] font-semibold"
                              >
                                <span>{tr('Abrir', 'Open')}</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : null}
        </div>
      )}

      {/* ===================================================================== */}
      {/* VIEW 2: AUTOMATIC CURRICULUM & COHORT COMPLIANCE                      */}
      {/* ===================================================================== */}
      {subTab === 'compliance' && (
        <div className="space-y-6">
          {loadingCompliance ? (
            <div className="google-card p-16 flex flex-col items-center justify-center space-y-3">
              <div className="w-10 h-10 border-4 border-[#F3E8FD] border-t-[#9334E6] rounded-full animate-spin" />
              <p className="text-xs text-[#5F6368]">
                {tr(
                  'Cruzando actividades oficiales contra los módulos de tus rutas curriculares...',
                  'Cross-referencing official activities against your curriculum path modules...'
                )}
              </p>
            </div>
          ) : compliancePlans.length === 0 || !activeCompliancePlan ? (
            <div className="google-card p-14 text-center space-y-4">
              <Wand2 className="w-10 h-10 text-[#9334E6] mx-auto" />
              <div>
                <h3 className="text-base font-bold text-[#202124]">
                  {tr(
                    'Aún no hay rutas curriculares activas para dar seguimiento',
                    'No active learning paths to track yet'
                  )}
                </h3>
                <p className="text-xs text-[#5F6368] mt-1 max-w-lg mx-auto">
                  {tr('Diseña una ruta en ', 'Design a learning path in ')}
                  <strong>{tr('Rutas con IA', 'AI Learning Paths')}</strong>
                  {tr(
                    ' y empújala a un equipo o cohorte para medir automáticamente el porcentaje de avance semana por semana y alumno por alumno.',
                    ' and deploy it to a team or cohort to automatically measure week-by-week and learner-by-learner completion.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={onGoToCurriculum}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#1A73E8] to-[#9334E6] text-white text-xs font-semibold cursor-pointer"
              >
                <Wand2 className="w-4 h-4" />
                <span>{tr('Ir a Diseñador de Rutas con IA', 'Go to AI Learning Path Builder')}</span>
              </button>
            </div>
          ) : (
            <>
              {/* Route Selector Bar */}
              <div className="google-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex-1">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5F6368] mb-1.5">
                    {tr(
                      'Ruta / Cohorte Bajo Seguimiento Automático',
                      'Path / Cohort Under Automated Tracking'
                    )}
                  </label>
                  <select
                    value={activeCompliancePlan.planId}
                    onChange={(e) => {
                      setSelectedPlanId(e.target.value);
                      setLearnerSearch('');
                      setLearnerStageFilter('all');
                    }}
                    className="w-full md:max-w-xl bg-white border border-[#DADCE0] rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#202124] focus:outline-none focus:border-[#9334E6]"
                  >
                    {compliancePlans.map((p) => (
                      <option key={p.planId} value={p.planId}>
                        {tData(p.targetRole)} — {tr('Cohorte', 'Cohort')}: {tData(p.team_name)} (
                        {p.overallCompletionPct}% {tr('avance', 'complete')})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {activeCompliancePlan.deployedTeamSlug && (
                    <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-[#E6F4EA] text-[#137333] border border-[#CEEAD6]">
                      {tr('Cohorte vinculada', 'Linked cohort')}:{' '}
                      {activeCompliancePlan.deployedTeamSlug}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={onGoToCurriculum}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F3E8FD] hover:bg-[#E9D2FD] text-[#7627BB] text-xs font-semibold border border-[#D7AEFB] cursor-pointer"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    <span>{tr('Gestionar o Empujar Ruta', 'Manage or Deploy Path')}</span>
                  </button>
                </div>
              </div>

              {/* 5 Compliance KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <div className="google-card p-5 relative overflow-hidden">
                  <div className="absolute top-0 left-0 right-0 h-1 bg-[#9334E6]" />
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5F6368]">
                    {tr('Cumplimiento Global', 'Overall Compliance')}
                  </span>
                  <div className="text-3xl font-bold text-[#202124] mt-1">
                    {activeCompliancePlan.overallCompletionPct}%
                  </div>
                  <div className="w-full h-1.5 bg-[#E8EAED] rounded-full mt-2 overflow-hidden">
                    <div
                      className="h-full bg-[#9334E6] rounded-full"
                      style={{ width: `${activeCompliancePlan.overallCompletionPct}%` }}
                    />
                  </div>
                </div>

                <div className="google-card p-5 relative overflow-hidden">
                  <div className="absolute top-0 left-0 right-0 h-1 bg-[#4285F4]" />
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5F6368]">
                    {tr('Alumnos en Cohorte', 'Cohort Learners')}
                  </span>
                  <div className="text-3xl font-bold text-[#202124] mt-1">
                    {activeCompliancePlan.targetLearnersCount.toLocaleString(locale)}
                  </div>
                  <p className="text-[11px] text-[#5F6368] mt-1 truncate">
                    {tData(activeCompliancePlan.team_name)}
                  </p>
                </div>

                <div className="google-card p-5 relative overflow-hidden">
                  <div className="absolute top-0 left-0 right-0 h-1 bg-[#34A853]" />
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5F6368]">
                    {tr('Ruta 100% Completada', '100% Path Completed')}
                  </span>
                  <div className="text-3xl font-bold text-[#137333] mt-1">
                    {activeCompliancePlan.completedLearnersCount.toLocaleString(locale)}
                  </div>
                  <p className="text-[11px] text-[#5F6368] mt-1">
                    {tr(
                      `Los ${activeCompliancePlan.totalModules} módulos aprobados`,
                      `All ${activeCompliancePlan.totalModules} modules passed`
                    )}
                  </p>
                </div>

                <div className="google-card p-5 relative overflow-hidden">
                  <div className="absolute top-0 left-0 right-0 h-1 bg-[#FBBC04]" />
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5F6368]">
                    {tr('En Progreso vs. 0%', 'In Progress vs. 0%')}
                  </span>
                  <div className="text-3xl font-bold text-[#202124] mt-1">
                    {activeCompliancePlan.inProgressLearnersCount.toLocaleString(locale)}
                  </div>
                  <p className="text-[11px] text-[#5F6368] mt-1">
                    {activeCompliancePlan.notStartedLearnersCount.toLocaleString(locale)}{' '}
                    {tr('alumnos sin iniciar', 'learners not started')}
                  </p>
                </div>

                <div className="google-card p-5 relative overflow-hidden">
                  <div className="absolute top-0 left-0 right-0 h-1 bg-[#12B5CB]" />
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5F6368]">
                    {tr('Horas en la Ruta', 'Hours in Path')}
                  </span>
                  <div className="text-3xl font-bold text-[#202124] mt-1">
                    {activeCompliancePlan.totalHoursInvested.toLocaleString(locale)}h
                  </div>
                  <p className="text-[11px] text-[#5F6368] mt-1">
                    {activeCompliancePlan.weeksCount} {tr('semanas', 'weeks')} •{' '}
                    {activeCompliancePlan.totalModules} {tr('módulos', 'modules')}
                  </p>
                </div>
              </div>

              {/* Weekly & Per-Module Deep-Link Execution Progress */}
              <div className="google-card p-6 space-y-5">
                <div>
                  <h3 className="text-base font-bold text-[#202124]">
                    {tr(
                      'Avance por Semana y Ejecución Directa con Deep-Links',
                      'Weekly Progress & Direct Deep-Link Execution'
                    )}
                  </h3>
                  <p className="text-xs text-[#5F6368]">
                    {tr(
                      'Haz clic en cualquier laboratorio o curso para lanzarlo directamente en Google Skills.',
                      'Click any hands-on lab or course to launch it directly in Google Skills.'
                    )}
                  </p>
                </div>

                <div className="space-y-4">
                  {activeCompliancePlan.weeks.map((week) => (
                    <div
                      key={week.weekNumber}
                      className="p-4 rounded-2xl bg-[#F8FAFD] border border-[#E8EAED] space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="w-7 h-7 rounded-xl bg-[#F3E8FD] text-[#7627BB] border border-[#D7AEFB] font-bold text-xs flex items-center justify-center">
                            {tr('S', 'W')}
                            {week.weekNumber}
                          </span>
                          <div>
                            <h4 className="text-sm font-bold text-[#202124]">
                              {tr('Semana', 'Week')} {week.weekNumber}: {tData(week.theme)}
                            </h4>
                            <span className="text-[11px] text-[#5F6368]">
                              {week.totalMinutes} {tr('min estimados', 'est. min')}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 min-w-[180px]">
                          <div className="flex-1 h-2 bg-[#E8EAED] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#34A853] rounded-full"
                              style={{ width: `${week.completionRatePct}%` }}
                            />
                          </div>
                          <span className="text-xs font-mono font-bold text-[#137333]">
                            {week.completionRatePct}%
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {week.modules.map((mod, idx) => (
                          <div
                            key={`${week.weekNumber}-${idx}`}
                            className="p-3.5 rounded-xl bg-white border border-[#E8EAED] flex flex-col justify-between space-y-3 hover:border-[#AECBFA] transition-colors"
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2 mb-1">
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#E8F0FE] text-[#1967D2]">
                                  {tLabel(mod.content_type)}
                                </span>
                                <span className="text-[10px] font-mono text-[#5F6368]">
                                  {mod.completedLearnersCount}/
                                  {activeCompliancePlan.targetLearnersCount}{' '}
                                  {tr('aprobados', 'passed')} ({mod.completionRatePct}%)
                                </span>
                              </div>
                              <h5 className="text-xs font-semibold text-[#202124] line-clamp-2">
                                {tData(mod.name)}
                              </h5>
                              <div className="w-full h-1.5 bg-[#F1F3F4] rounded-full mt-2 overflow-hidden">
                                <div
                                  className="h-full bg-[#1A73E8] rounded-full"
                                  style={{ width: `${mod.completionRatePct}%` }}
                                />
                              </div>
                            </div>

                            <div className="pt-2 border-t border-[#E8EAED] flex items-center justify-between text-[10px]">
                              <span className="text-[#5F6368]">
                                {tLabel(mod.level)} • {mod.estimatedMinutes} min
                              </span>
                              <a
                                href={mod.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E8F0FE] hover:bg-[#D2E3FC] text-[#174EA6] font-semibold"
                              >
                                <span>
                                  {tr('Iniciar en Google Skills', 'Launch in Google Skills')}
                                </span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Learner-by-Learner Compliance Table */}
              <div className="google-card p-6 space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-[#202124]">
                      {tr(
                        'Seguimiento Individual de Alumnos en la Ruta',
                        'Individual Learner Path Tracking'
                      )}{' '}
                      ({filteredPlanLearners.length})
                    </h3>
                    <p className="text-xs text-[#5F6368]">
                      {tr(
                        'Cruce automático de módulos aprobados en Google Skills por cada integrante de la cohorte.',
                        'Automated cross-check of passed Google Skills modules for every cohort member.'
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[#5F6368] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={learnerSearch}
                        onChange={(e) => setLearnerSearch(e.target.value)}
                        placeholder={tr('Filtrar alumno...', 'Filter learner...')}
                        className="bg-[#F8FAFD] border border-[#DADCE0] rounded-full pl-8 pr-3 py-1.5 text-xs text-[#202124] focus:outline-none focus:border-[#1A73E8]"
                      />
                    </div>

                    {(
                      ['all', 'Completada', 'Avanzado', 'En Curso', 'Sin Iniciar'] as const
                    ).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setLearnerStageFilter(st)}
                        className={`px-3 py-1 rounded-full text-[11px] font-medium border cursor-pointer ${
                          learnerStageFilter === st
                            ? 'bg-[#F3E8FD] text-[#7627BB] border-[#D7AEFB] font-semibold'
                            : 'bg-white text-[#5F6368] border-[#DADCE0] hover:bg-[#F1F3F4]'
                        }`}
                      >
                        {translateLearnerStage(st)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto border border-[#E8EAED] rounded-2xl max-h-[420px] overflow-y-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-[#F8FAFD] text-[#5F6368] sticky top-0 z-10 border-b border-[#E8EAED]">
                      <tr>
                        <th className="py-2.5 px-3 font-semibold">{tr('Alumno', 'Learner')}</th>
                        <th className="py-2.5 px-3 font-semibold">{tr('Licencia', 'License')}</th>
                        <th className="py-2.5 px-3 font-semibold">{tr('Etapa', 'Stage')}</th>
                        <th className="py-2.5 px-3 font-semibold">
                          {tr('Avance en Ruta', 'Path Progress')}
                        </th>
                        <th className="py-2.5 px-3 font-semibold text-right">
                          {tr('Módulos', 'Modules')}
                        </th>
                        <th className="py-2.5 px-3 font-semibold text-right">
                          {tr('Horas', 'Hours')}
                        </th>
                        <th className="py-2.5 px-3 font-semibold text-right">
                          {tr('Última Act.', 'Last Activity')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8EAED] bg-white">
                      {filteredPlanLearners.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-[#5F6368]">
                            {tr(
                              'Ningún alumno coincide con el filtro seleccionado.',
                              'No learners match the selected filter.'
                            )}
                          </td>
                        </tr>
                      ) : (
                        filteredPlanLearners.map((l) => (
                          <tr key={l.email} className="hover:bg-[#F8FAFD]">
                            <td className="py-2.5 px-3">
                              <button
                                type="button"
                                onClick={() => onSelectMember(l.email)}
                                className="text-left group cursor-pointer"
                              >
                                <div className="font-semibold text-[#202124] group-hover:text-[#1A73E8] inline-flex items-center gap-1">
                                  <span>{l.name}</span>
                                  <Users className="w-3 h-3 opacity-0 group-hover:opacity-100" />
                                </div>
                                <div className="text-[10px] font-mono text-[#5F6368]">
                                  {l.email}
                                </div>
                              </button>
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  l.licenseStatus === 'active'
                                    ? 'bg-[#E6F4EA] text-[#137333]'
                                    : l.licenseStatus === 'revoked'
                                    ? 'bg-[#FCE8E6] text-[#C5221F]'
                                    : 'bg-[#FEF7E0] text-[#B06000]'
                                }`}
                              >
                                {l.licenseStatus === 'active'
                                  ? tr('Activa', 'Active')
                                  : l.licenseStatus === 'revoked'
                                  ? tr('Revocada', 'Revoked')
                                  : tr('Pendiente', 'Pending')}
                              </span>
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                  l.statusLabel === 'Completada'
                                    ? 'bg-[#E6F4EA] text-[#137333] border-[#CEEAD6]'
                                    : l.statusLabel === 'Avanzado'
                                    ? 'bg-[#E8F0FE] text-[#174EA6] border-[#D2E3FC]'
                                    : l.statusLabel === 'En Curso'
                                    ? 'bg-[#FEF7E0] text-[#B06000] border-[#FEEFC3]'
                                    : 'bg-[#F1F3F4] text-[#5F6368] border-[#DADCE0]'
                                }`}
                              >
                                {translateLearnerStage(l.statusLabel)}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 min-w-[160px]">
                              <div className="flex items-center gap-2">
                                <div className="flex-1 h-2 bg-[#E8EAED] rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-[#9334E6] rounded-full"
                                    style={{ width: `${l.progressPct}%` }}
                                  />
                                </div>
                                <span className="font-mono font-bold text-[#202124] w-9 text-right">
                                  {l.progressPct}%
                                </span>
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-[#202124]">
                              {l.completedModules}/{l.totalModules}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-[#5F6368]">
                              {l.hoursInCurriculum}h
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-[11px] text-[#5F6368]">
                              {l.lastActivityDate || '—'}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
