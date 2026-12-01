import React, { useState, useEffect } from 'react';
import { AdoptionStats } from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import {
  UserCheck,
  UserX,
  AlertTriangle,
  Repeat,
  TrendingDown,
  Search,
  Download,
  ChevronRight,
  Users,
  Activity,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';

interface AdoptionDashboardProps {
  stats: AdoptionStats | null;
  isLoading: boolean;
  onSelectMember: (email: string) => void;
}

const FUNNEL_COLORS = ['#4285F4', '#12B5CB', '#34A853', '#9334E6', '#FBBC04'];

const TOOLTIP_STYLE = {
  backgroundColor: '#FFFFFF',
  borderColor: '#DADCE0',
  borderRadius: '12px',
  fontSize: '12px',
  color: '#202124',
  boxShadow: '0 4px 14px rgba(60, 64, 67, 0.12)',
};

export const AdoptionDashboard: React.FC<AdoptionDashboardProps> = ({
  stats,
  isLoading,
  onSelectMember,
}) => {
  const { lang, locale, tr, tLabel, tData } = useLanguage();
  const [riskFilter, setRiskFilter] = useState<
    'Todos' | 'Sin Uso' | 'En Riesgo' | 'Activo' | 'Cohorte Previa'
  >('Todos');
  const [funnelMode, setFunnelMode] = useState<'current' | 'historical'>('current');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (!stats) return;
    if (
      funnelMode === 'historical' &&
      (!stats.historicalSummary || stats.historicalSummary.totalInvitationsSent <= stats.totalSeats)
    ) {
      setFunnelMode('current');
    }
    if (
      riskFilter === 'Cohorte Previa' &&
      !stats.memberStatuses.some((m) => m.riskStatus === 'Cohorte Previa')
    ) {
      setRiskFilter('Todos');
    }
  }, [stats, funnelMode, riskFilter]);

  if (isLoading || !stats) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[450px] space-y-4">
        <div className="w-12 h-12 border-4 border-[#E6F4EA] border-t-[#34A853] rounded-full animate-spin" />
        <p className="text-[#5F6368] text-sm font-medium">
          {tr(
            'Analizando adopción de licencias, retención y abandono...',
            'Analyzing license adoption, retention, and drop-off...'
          )}
        </p>
      </div>
    );
  }

  const yr = stats.currentYearLabel || '2026';
  const hist = stats.historicalSummary;
  const activeFunnel = funnelMode === 'historical' && hist ? hist.funnel : stats.funnel;

  const statusCounts = {
    Todos: stats.memberStatuses.length,
    'Sin Uso': stats.memberStatuses.filter((m) => m.riskStatus === 'Sin Uso').length,
    'En Riesgo': stats.memberStatuses.filter((m) => m.riskStatus === 'En Riesgo').length,
    Activo: stats.memberStatuses.filter((m) => m.riskStatus === 'Activo').length,
    'Cohorte Previa': stats.memberStatuses.filter((m) => m.riskStatus === 'Cohorte Previa').length,
  };

  const query = searchTerm.toLowerCase();
  const filteredMembers = stats.memberStatuses.filter((m) => {
    const matchesFilter = riskFilter === 'Todos' || m.riskStatus === riskFilter;
    const matchesSearch =
      m.name.toLowerCase().includes(query) ||
      m.email.toLowerCase().includes(query) ||
      m.team_name.toLowerCase().includes(query) ||
      tData(tLabel(m.team_name)).toLowerCase().includes(query);
    return matchesFilter && matchesSearch;
  });

  const visibleMembers = filteredMembers.slice(0, 250);

  return (
    <div className="space-y-8 animate-fadeIn" data-lang={lang}>
      {/* Banner Header */}
      <div className="google-card p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-l-4 border-l-[#34A853]">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#137333] bg-[#E6F4EA] px-2.5 py-0.5 rounded-full">
            {tr(
              `Retorno de Inversión (ROI) y Aprovechamiento — Contrato Vigente ${yr}`,
              `Return on Investment (ROI) & License Utilization — Active ${yr} Contract`
            )}
          </span>
          <h2 className="text-xl font-bold text-[#202124] mt-2">
            {tr(
              'Adopción de Licencias, Retención y Conciliación Histórica',
              'License Adoption, Retention & Historical Reconciliation'
            )}
          </h2>
          <p className="text-xs text-[#5F6368] mt-1">
            {tr(
              `Control ejecutivo sobre el cupo concurrente de ${stats.totalSeats.toLocaleString(locale)} licencias vigentes en ${yr}, separado del histórico multianual de invitaciones y rotación.`,
              `Executive oversight of the ${stats.totalSeats.toLocaleString(locale)} concurrent active seats for ${yr}, separated from multi-year historical invitations and seat rotation.`
            )}
          </p>
        </div>

        <a
          href={`/api/export/csv?type=adoption&lang=${lang}`}
          className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-full bg-[#1E8E3E] hover:bg-[#137333] text-white text-xs font-semibold transition-all shadow-sm shrink-0"
        >
          <Download className="w-4 h-4" />
          <span>{tr('Exportar Sábana de Licencias (CSV)', 'Export License Roster (CSV)')}</span>
        </a>
      </div>

      {/* Top 5 KPIs — Current Contract Pool */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="google-card p-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-[#4285F4]" />
          <div className="flex items-center justify-between text-[#5F6368] mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">
              {tr('Cupo Vigente Contratado', 'Active Contracted Pool')}
            </span>
            <div className="p-2 rounded-xl bg-[#E8F0FE] text-[#1A73E8]">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-bold text-[#202124]">
            {stats.totalSeats.toLocaleString(locale)}
          </div>
          <div className="mt-2 text-xs text-[#5F6368]">
            {tr('Asientos concurrentes', 'Concurrent seats')} •{' '}
            <span className="text-[#1967D2] font-semibold">
              {stats.activeLast12Months.toLocaleString(locale)}
            </span>{' '}
            {tr('activos últ. 12m', 'active last 12m')}
          </div>
        </div>

        <div className="google-card p-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-[#34A853]" />
          <div className="flex items-center justify-between text-[#5F6368] mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">
              {tr(`Tasa de Uso (${yr})`, `Usage Rate (${yr})`)}
            </span>
            <div className="p-2 rounded-xl bg-[#E6F4EA] text-[#1E8E3E]">
              <UserCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-bold text-[#137333]">{stats.activationRate}%</div>
          <div className="mt-2 text-xs text-[#5F6368]">
            <span className="text-[#202124] font-semibold">
              {stats.learnersWithActivity.toLocaleString(locale)}
            </span>{' '}
            {tr('en', 'in')} {yr} •{' '}
            <span className="text-[#137333] font-semibold">
              {stats.activeLast30Days.toLocaleString(locale)}
            </span>{' '}
            {tr('últ. 30d', 'last 30d')}
          </div>
        </div>

        <div className="google-card p-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-[#EA4335]" />
          <div className="flex items-center justify-between text-[#5F6368] mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">
              {tr(`Licencias Sin Uso (${yr})`, `Unused Licenses (${yr})`)}
            </span>
            <div className="p-2 rounded-xl bg-[#FCE8E6] text-[#D93025]">
              <UserX className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-bold text-[#C5221F]">
            {stats.zeroActivityCount.toLocaleString(locale)}
          </div>
          <div className="mt-2 text-xs text-[#5F6368]">
            {tr(
              `De ${stats.totalSeats.toLocaleString(locale)} asientos sin actividad en ${yr}`,
              `Out of ${stats.totalSeats.toLocaleString(locale)} seats with zero activity in ${yr}`
            )}
          </div>
        </div>

        <div className="google-card p-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-[#FBBC04]" />
          <div className="flex items-center justify-between text-[#5F6368] mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">
              {tr(`En Riesgo (${yr})`, `At Risk (${yr})`)}
            </span>
            <div className="p-2 rounded-xl bg-[#FEF7E0] text-[#E37400]">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-bold text-[#E37400]">
            {stats.atRiskCount.toLocaleString(locale)}
          </div>
          <div className="mt-2 text-xs text-[#5F6368]">
            {tr(`Con uso en ${yr}, pero +30d inactivos`, `Active in ${yr}, but 30d+ inactive`)}
          </div>
        </div>

        <div className="google-card p-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-[#9334E6]" />
          <div className="flex items-center justify-between text-[#5F6368] mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">
              {tr(`Recurrentes (${yr})`, `Recurring (${yr})`)}
            </span>
            <div className="p-2 rounded-xl bg-[#F3E8FD] text-[#9334E6]">
              <Repeat className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-bold text-[#7627BB]">
            {stats.recurringLearners.toLocaleString(locale)}
          </div>
          <div className="mt-2 text-xs text-[#5F6368]">
            {tr(
              `Hábito continuo (≥ 3 módulos en ${yr})`,
              `Sustained habit (≥ 3 modules in ${yr})`
            )}
          </div>
        </div>
      </div>

      {/* Multi-Year Historical Reconciliation Banner */}
      {hist && hist.totalInvitationsSent > stats.totalSeats && (
        <div className="google-card p-5 bg-[#E8F0FE]/60 border border-[#D2E3FC] flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-xs font-bold text-[#174EA6] uppercase tracking-wider">
              {tr(
                `Conciliación Multianual (${hist.periodLabel}) — ¿Por qué hay más invitaciones históricas que licencias vigentes?`,
                `Multi-Year Reconciliation (${hist.periodLabel}) — Why do historical invitations exceed active licenses?`
              )}
            </div>
            <p className="text-xs text-[#3C4043] leading-relaxed">
              {tr('Google Skills contabiliza en', 'Google Skills tracks in')}{' '}
              <code className="text-[#1967D2] bg-white px-1.5 py-0.5 rounded border border-[#D2E3FC]">
                /organizations/stats
              </code>{' '}
              {tr(
                'el acumulado histórico desde el inicio de la organización: se han emitido',
                'the all-time cumulative total since organization inception:'
              )}{' '}
              <strong className="text-[#202124]">
                {hist.totalInvitationsSent.toLocaleString(locale)}
              </strong>{' '}
              {tr('invitaciones totales', 'total invitations issued')} (
              <strong className="text-[#137333]">
                {hist.acceptedInvitationsAllTime.toLocaleString(locale)}
              </strong>{' '}
              {tr('aceptadas históricas +', 'all-time accepted +')}{' '}
              <strong className="text-[#B06000]">
                {hist.pendingInvitations.toLocaleString(locale)}
              </strong>{' '}
              {tr('pendientes). Como las licencias son', 'pending). Since licenses operate as')}{' '}
              <em>{tr('asientos concurrentes reutilizables', 'reusable concurrent seats')}</em>
              {tr(', la diferencia de', ', the difference of')}{' '}
              <strong className="text-[#1967D2]">
                {hist.estimatedRotatedSeats.toLocaleString(locale)}+ {tr('cuentas', 'accounts')}
              </strong>{' '}
              {tr(
                'corresponde a licencias recicladas o reasignadas por rotación de personal entre',
                'reflects licenses recycled or reassigned due to workforce rotation across'
              )}{' '}
              {hist.periodLabel}.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0 text-xs">
            <div className="p-3 rounded-xl bg-white border border-[#D2E3FC] shadow-2xs">
              <span className="text-[10px] uppercase text-[#5F6368] font-semibold block">
                {tr('Inv. Emitidas', 'Invitations Sent')}
              </span>
              <span className="font-bold text-[#202124] text-sm">
                {hist.totalInvitationsSent.toLocaleString(locale)}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-white border border-[#D2E3FC] shadow-2xs">
              <span className="text-[10px] uppercase text-[#5F6368] font-semibold block">
                {tr('Aceptadas Hist.', 'Accepted All-Time')}
              </span>
              <span className="font-bold text-[#137333] text-sm">
                {hist.acceptedInvitationsAllTime.toLocaleString(locale)}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-white border border-[#D2E3FC] shadow-2xs">
              <span className="text-[10px] uppercase text-[#5F6368] font-semibold block">
                {tr('Formados Hist.', 'Trained All-Time')}
              </span>
              <span className="font-bold text-[#1A73E8] text-sm">
                {hist.historicalLearnersWithActivity.toLocaleString(locale)}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-white border border-[#D2E3FC] shadow-2xs">
              <span className="text-[10px] uppercase text-[#5F6368] font-semibold block">
                {tr('Cohortes Previas', 'Prior Cohorts')}
              </span>
              <span className="font-bold text-[#5F6368] text-sm">
                {hist.priorCohortsInactiveThisYear.toLocaleString(locale)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Funnel & Team Adoption Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Activation Funnel */}
        <div className="google-card p-6">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-6">
            <div>
              <h3 className="text-base font-bold text-[#202124] flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#1A73E8]" />
                {tr('Embudo de Activación y Retención', 'Activation & Retention Funnel')}
              </h3>
              <p className="text-xs text-[#5F6368] mt-0.5">
                {funnelMode === 'current' || !hist
                  ? tr(
                      `Conversión estricta sobre el cupo vigente de ${stats.totalSeats.toLocaleString(locale)} licencias (${yr})`,
                      `Strict conversion across the active pool of ${stats.totalSeats.toLocaleString(locale)} licenses (${yr})`
                    )
                  : tr(
                      `Conversión histórica acumulada sobre ${hist.totalInvitationsSent.toLocaleString(locale)} invitaciones (${hist.periodLabel})`,
                      `Cumulative all-time conversion across ${hist.totalInvitationsSent.toLocaleString(locale)} invitations (${hist.periodLabel})`
                    )}
              </p>
            </div>

            {hist && hist.totalInvitationsSent > stats.totalSeats && (
              <div className="flex items-center gap-1 bg-[#F1F3F4] p-1 rounded-full border border-[#DADCE0] shrink-0">
                <button
                  onClick={() => setFunnelMode('current')}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                    funnelMode === 'current'
                      ? 'bg-[#1A73E8] text-white shadow-2xs'
                      : 'text-[#5F6368] hover:text-[#202124]'
                  }`}
                >
                  {tr(`Vigencia ${yr}`, `Active ${yr}`)} ({stats.totalSeats.toLocaleString(locale)})
                </button>
                <button
                  onClick={() => setFunnelMode('historical')}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                    funnelMode === 'historical'
                      ? 'bg-[#9334E6] text-white shadow-2xs'
                      : 'text-[#5F6368] hover:text-[#202124]'
                  }`}
                >
                  {tr(`Histórico ${hist.periodLabel}`, `All-Time ${hist.periodLabel}`)}
                </button>
              </div>
            )}
          </div>

          <div className="space-y-4">
            {activeFunnel.map((step, idx) => (
              <div key={step.stage} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#3C4043]">
                    {idx + 1}. {tData(step.stage)}
                  </span>
                  <span className="font-mono text-[#5F6368]">
                    <strong className="text-[#202124]">{step.count.toLocaleString(locale)}</strong>{' '}
                    {tr('personas', 'learners')} ({step.percentage}%)
                  </span>
                </div>
                <div className="w-full bg-[#F1F3F4] rounded-full h-6 p-1 border border-[#E8EAED]">
                  <div
                    className="h-full rounded-full transition-all duration-500 flex items-center justify-end pr-2.5 text-[10px] font-bold text-white shadow-2xs"
                    style={{
                      width: `${Math.max(step.percentage, 6)}%`,
                      backgroundColor: FUNNEL_COLORS[idx % FUNNEL_COLORS.length],
                    }}
                  >
                    {step.percentage >= 12 ? `${step.percentage}%` : ''}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Drop-off summary */}
          {stats.dropOffCourses.length > 0 && (
            <div className="mt-6 pt-5 border-t border-[#E8EAED]">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#B06000] flex items-center gap-1.5 mb-3">
                <TrendingDown className="w-3.5 h-3.5 text-[#E37400]" />
                {tr(
                  'Módulos con Mayor Abandono o No Aprobación',
                  'Modules with Highest Drop-Off or Non-Completion'
                )}
              </h4>
              <div className="space-y-2">
                {stats.dropOffCourses.slice(0, 4).map((c, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between text-xs p-3 rounded-xl bg-[#F8FAFD] border border-[#E8EAED]"
                  >
                    <div className="pr-3">
                      <div className="font-semibold text-[#202124] line-clamp-1">
                        {tData(c.name)}
                      </div>
                      <span className="text-[10px] text-[#5F6368]">
                        {tLabel(c.type)} • {c.startedCount.toLocaleString(locale)}{' '}
                        {tr('iniciados', 'started')} / {c.completedCount.toLocaleString(locale)}{' '}
                        {tr('aprobados', 'passed')}
                      </span>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#FCE8E6] text-[#C5221F] border border-[#FAD2CF] font-mono font-semibold shrink-0">
                      {c.dropOffRate}% {tr('fricción', 'drop-off')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Adoption by Team Stacked Bar */}
        <div className="google-card p-6">
          <h3 className="text-base font-bold text-[#202124] flex items-center gap-2">
            <Users className="w-4 h-4 text-[#1E8E3E]" />
            {tr(
              `Licencias con Uso vs. Sin Uso por Equipo (${yr})`,
              `Active vs. Unused Licenses by Team (${yr})`
            )}
          </h3>
          <p className="text-xs text-[#5F6368] mt-0.5 mb-4">
            {tr(
              `Distribución exacta de los ${stats.totalSeats.toLocaleString(locale)} asientos vigentes (${stats.learnersWithActivity.toLocaleString(locale)} activos en ${yr} + ${stats.zeroActivityCount.toLocaleString(locale)} sin uso)`,
              `Exact breakdown of the ${stats.totalSeats.toLocaleString(locale)} active seats (${stats.learnersWithActivity.toLocaleString(locale)} active in ${yr} + ${stats.zeroActivityCount.toLocaleString(locale)} unused)`
            )}
          </p>

          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={stats.teamAdoption.slice(0, 10).map((t) => ({
                  ...t,
                  displayTeamName: tData(t.team_name),
                }))}
                layout="vertical"
                margin={{ top: 5, right: 20, left: 10, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E8EAED" />
                <XAxis type="number" stroke="#5F6368" fontSize={11} />
                <YAxis
                  dataKey="displayTeamName"
                  type="category"
                  width={150}
                  stroke="#3C4043"
                  fontSize={10}
                  tickFormatter={(v: string) => (v.length > 22 ? `${v.slice(0, 22)}…` : v)}
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend
                  formatter={(val) => (
                    <span className="text-xs text-[#3C4043] font-medium">{val}</span>
                  )}
                />
                <Bar
                  dataKey="activeLearners"
                  name={tr(`Con Uso en ${yr}`, `Active in ${yr}`)}
                  stackId="a"
                  fill="#34A853"
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  dataKey="inactiveLearners"
                  name={tr(`Sin Uso en ${yr}`, `Unused in ${yr}`)}
                  stackId="a"
                  fill="#EA4335"
                  radius={[0, 4, 4, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* License Roster & Risk Table */}
      <div className="google-card overflow-hidden">
        <div className="p-6 border-b border-[#E8EAED] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-[#202124]">
              {tr(
                'Auditoría Individual de Colaboradores Identificados',
                'Individual Audit of Identified Learners'
              )}{' '}
              ({filteredMembers.length.toLocaleString(locale)})
            </h3>
            <p className="text-xs text-[#5F6368] mt-0.5">
              {tr(
                `Filtra colaboradores activos en ${yr}, en riesgo (+30d), sin uso en sub-equipos o de cohortes históricas previas`,
                `Filter active learners in ${yr}, at-risk (+30d), unused seats in sub-teams, or prior historical cohorts`
              )}
            </p>
            {(stats.unidentifiedInactiveSeats || 0) > 0 && (
              <p className="text-[11px] text-[#B06000] mt-2 bg-[#FEF7E0] border border-[#FEEFC3] rounded-xl px-3 py-1.5 inline-block">
                {tr('Nota API v2: Se listan los', 'API v2 Note: Showing all')}{' '}
                <strong>{stats.memberStatuses.length.toLocaleString(locale)}</strong>{' '}
                {tr(
                  'correos identificables (colaboradores con actividad histórica e integrantes de sub-equipos). De los',
                  'identifiable emails (learners with historical activity and sub-team members). Out of the'
                )}{' '}
                <strong>{stats.zeroActivityCount.toLocaleString(locale)}</strong>{' '}
                {tr(
                  `asientos vigentes sin uso en ${yr}, los asientos asignados a nivel raíz sin actividad nunca aparecen con correo individual en la API v2 (solo en el agregado de`,
                  `unused active seats in ${yr}, root-level unassigned seats with zero activity do not expose individual emails in API v2 (only in the aggregate`
                )}{' '}
                <code className="font-mono font-semibold">/stats</code>
                {tr(').', ' endpoint).')}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap items-center gap-1 bg-[#F1F3F4] p-1 rounded-full border border-[#DADCE0]">
              {(statusCounts['Cohorte Previa'] > 0
                ? (['Todos', 'Sin Uso', 'En Riesgo', 'Activo', 'Cohorte Previa'] as const)
                : (['Todos', 'Sin Uso', 'En Riesgo', 'Activo'] as const)
              ).map((status) => (
                <button
                  key={status}
                  onClick={() => setRiskFilter(status)}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                    riskFilter === status
                      ? 'bg-[#1A73E8] text-white shadow-2xs'
                      : 'text-[#5F6368] hover:text-[#202124]'
                  }`}
                >
                  {status === 'Todos' ? tr('Todos', 'All') : tData(status)} (
                  {statusCounts[status].toLocaleString(locale)})
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5F6368]" />
              <input
                type="text"
                placeholder={tr(
                  'Buscar persona, correo o equipo...',
                  'Search learner, email, or team...'
                )}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-[#F8FAFD] border border-[#DADCE0] rounded-full pl-10 pr-4 py-2 text-xs text-[#202124] placeholder-[#5F6368] focus:bg-white focus:outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#E8F0FE]"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[480px] overflow-y-auto">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-[#F8FAFD]">
              <tr className="border-b border-[#E8EAED] text-[11px] font-semibold text-[#5F6368] uppercase tracking-wider">
                <th className="py-3.5 px-6">{tr('Colaborador', 'Learner')}</th>
                <th className="py-3.5 px-6">{tr('Equipo Principal', 'Primary Team')}</th>
                <th className="py-3.5 px-6 text-center">{tr('Estado Cuenta', 'Account Status')}</th>
                <th className="py-3.5 px-6 text-center">
                  {tr(`Diagnóstico ROI (${yr})`, `ROI Status (${yr})`)}
                </th>
                <th className="py-3.5 px-6 text-center">
                  {tr('Iniciados / Comp.', 'Started / Comp.')}
                </th>
                <th className="py-3.5 px-6 text-center">{tr('Horas', 'Hours')}</th>
                <th className="py-3.5 px-6 text-center">
                  {tr('Última Actividad', 'Last Activity')}
                </th>
                <th className="py-3.5 px-6 text-right">{tr('Perfil', 'Profile')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8EAED] text-xs">
              {visibleMembers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-[#5F6368]">
                    {tr(
                      'Ningún colaborador coincide con el filtro o criterio de búsqueda.',
                      'No learners match the selected filter or search query.'
                    )}
                  </td>
                </tr>
              ) : (
                visibleMembers.map((m) => (
                  <tr
                    key={m.email}
                    onClick={() => onSelectMember(m.email)}
                    className="hover:bg-[#F8FAFD] cursor-pointer transition-colors group"
                  >
                    <td className="py-3 px-6">
                      <div className="font-semibold text-[#202124] group-hover:text-[#1A73E8] transition-colors">
                        {m.name}
                      </div>
                      <div className="text-[11px] font-mono text-[#5F6368]">{m.email}</div>
                    </td>
                    <td className="py-3 px-6 text-[#3C4043]">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#F1F3F4] border border-[#DADCE0] text-[11px] font-medium">
                        {tData(tLabel(m.team_name))}
                      </span>
                    </td>
                    <td className="py-3 px-6 text-center">
                      <span className="text-[11px] text-[#3C4043] font-medium">
                        {tLabel(m.inviteStatus)}
                      </span>
                    </td>
                    <td className="py-3 px-6 text-center">
                      {m.riskStatus === 'Sin Uso' && (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FCE8E6] text-[#C5221F] border border-[#FAD2CF]">
                          {tr('Sin Uso (0 hrs)', 'Unused (0 hrs)')}
                        </span>
                      )}
                      {m.riskStatus === 'En Riesgo' && (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FEF7E0] text-[#B06000] border border-[#FEEFC3]">
                          {tr(
                            `En Riesgo (+${m.daysSinceLastActivity}d)`,
                            `At Risk (+${m.daysSinceLastActivity}d)`
                          )}
                        </span>
                      )}
                      {m.riskStatus === 'Activo' && (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#E6F4EA] text-[#137333] border border-[#CEEAD6]">
                          {tr('Activo (≤30d)', 'Active (≤30d)')}
                        </span>
                      )}
                      {m.riskStatus === 'Cohorte Previa' && (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#F1F3F4] text-[#5F6368] border border-[#DADCE0]">
                          {tr('Cohorte Previa', 'Prior Cohort')} (&lt;{yr})
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-6 text-center font-mono text-[#3C4043]">
                      {m.activitiesStarted.toLocaleString(locale)} /{' '}
                      <span className="text-[#137333] font-bold">
                        {m.activitiesCompleted.toLocaleString(locale)}
                      </span>
                    </td>
                    <td className="py-3 px-6 text-center font-bold text-[#1A73E8]">
                      {m.hoursSpent.toLocaleString(locale)} {tr('hrs', 'hrs')}
                    </td>
                    <td className="py-3 px-6 text-center text-[#5F6368] font-mono text-[11px]">
                      {m.lastActivityDate ? m.lastActivityDate : tr('Nunca', 'Never')}
                    </td>
                    <td className="py-3 px-6 text-right">
                      <button
                        title={tr('Ver perfil del colaborador', 'View learner profile')}
                        className="text-[#1A73E8] hover:text-[#174EA6] p-1.5 rounded-full hover:bg-[#E8F0FE]"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {filteredMembers.length > 250 && (
          <div className="px-6 py-3 bg-[#F8FAFD] border-t border-[#E8EAED] text-[11px] text-[#5F6368] flex flex-wrap items-center justify-between gap-2">
            <span>
              {tr('Mostrando los primeros', 'Showing the first')} <strong>250</strong>{' '}
              {tr('de', 'of')} <strong>{filteredMembers.length.toLocaleString(locale)}</strong>{' '}
              {tr(
                'registros filtrados. Usa el buscador para localizar cualquier correo al instante.',
                'filtered records. Use the search bar to locate any email instantly.'
              )}
            </span>
            <span>
              {tr(
                `El botón Exportar CSV descarga los ${stats.memberStatuses.length.toLocaleString(locale)} registros completos.`,
                `Export CSV downloads all ${stats.memberStatuses.length.toLocaleString(locale)} complete records.`
              )}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
