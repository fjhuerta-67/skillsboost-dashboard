import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AdminSkillsOverview, AdminTeamOverviewItem } from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import {
  ShieldCheck,
  PlusCircle,
  Users,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  Upload,
  Save,
  UserPlus,
  Sparkles,
  Search,
  Archive,
  RefreshCw,
  Clock,
  ExternalLink,
  CheckSquare,
  Square,
  Unlock,
} from 'lucide-react';

interface AdminOperationsDashboardProps {
  onDataMutated: () => void | Promise<void>;
  onSelectMember: (email: string) => void;
  onOpenSettings: () => void;
}

function slugifyInput(val: string): string {
  return (val || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

function extractValidEmails(raw: string): string[] {
  const tokens = (raw || '').split(/[\s,;'"<>()]+/);
  const valid = tokens
    .map((t) => t.trim().toLowerCase())
    .filter((t) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t));
  return Array.from(new Set(valid));
}

export const AdminOperationsDashboard: React.FC<AdminOperationsDashboardProps> = ({
  onDataMutated,
  onSelectMember,
  onOpenSettings,
}) => {
  const { lang, locale, tr, tLabel, tData } = useLanguage();
  void lang;
  void tLabel;

  const [overview, setOverview] = useState<AdminSkillsOverview | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedSlug, setSelectedSlug] = useState<string>('');
  const [teamSearch, setTeamSearch] = useState<string>('');

  // Create team form state
  const [newTeamName, setNewTeamName] = useState<string>('');
  const [newTeamSlug, setNewTeamSlug] = useState<string>('');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState<boolean>(false);
  const [newTeamDesc, setNewTeamDesc] = useState<string>('');
  const [creatingTeam, setCreatingTeam] = useState<boolean>(false);

  // Edit selected team state
  const [editName, setEditName] = useState<string>('');
  const [editDesc, setEditDesc] = useState<string>('');
  const [savingTeam, setSavingTeam] = useState<boolean>(false);

  // Bulk enrollment state
  const [rawEmailsInput, setRawEmailsInput] = useState<string>('');
  const [assignOnEnroll, setAssignOnEnroll] = useState<boolean>(true);
  const [enrolling, setEnrolling] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Member roster selection & license bulk action state
  const [memberSearch, setMemberSearch] = useState<string>('');
  const [memberStatusFilter, setMemberStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [selectedEmails, setSelectedEmails] = useState<Set<string>>(new Set());
  const [updatingLicenses, setUpdatingLicenses] = useState<boolean>(false);

  // Banner feedback
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const loadOverview = async (preferredSlug?: string) => {
    try {
      const res = await fetch('/api/admin/skills/overview');
      const data = await res.json();
      if (data.ok && data.overview) {
        const ov: AdminSkillsOverview = data.overview;
        setOverview(ov);
        const targetSlug =
          preferredSlug ||
          (ov.teams.some((t) => t.slug === selectedSlug) ? selectedSlug : ov.teams[0]?.slug || '');
        if (targetSlug) {
          setSelectedSlug(targetSlug);
        }
      }
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message:
          err?.message ||
          tr(
            'Error al cargar la consola de administración.',
            'Failed to load the administration console.'
          ),
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOverview();
  }, []);

  const activeTeam: AdminTeamOverviewItem | null = useMemo(() => {
    if (!overview) return null;
    return overview.teams.find((t) => t.slug === selectedSlug) || overview.teams[0] || null;
  }, [overview, selectedSlug]);

  useEffect(() => {
    if (activeTeam) {
      setEditName(activeTeam.name);
      setEditDesc(activeTeam.description || '');
      setSelectedEmails(new Set());
    }
  }, [activeTeam?.slug]);

  const detectedEnrollEmails = useMemo(() => extractValidEmails(rawEmailsInput), [rawEmailsInput]);

  const filteredTeams = useMemo(() => {
    if (!overview) return [];
    const q = teamSearch.trim().toLowerCase();
    if (!q) return overview.teams;
    return overview.teams.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        tData(t.name).toLowerCase().includes(q) ||
        t.slug.toLowerCase().includes(q)
    );
  }, [overview, teamSearch, tData]);

  const filteredMembers = useMemo(() => {
    if (!activeTeam) return [];
    const q = memberSearch.trim().toLowerCase();
    return activeTeam.members.filter((m) => {
      if (memberStatusFilter === 'active' && m.status !== 'active') return false;
      if (memberStatusFilter === 'inactive' && m.status === 'active') return false;
      if (!q) return true;
      return m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q);
    });
  }, [activeTeam, memberSearch, memberStatusFilter]);

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalSlug = newTeamSlug.trim() || slugifyInput(newTeamName);
    if (!newTeamName.trim() || !finalSlug) return;

    setCreatingTeam(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/skills/teams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newTeamName.trim(),
          slug: finalSlug,
          description:
            newTeamDesc.trim() ||
            tr(
              `Cohorte de entrenamiento: ${newTeamName.trim()}`,
              `Training cohort: ${newTeamName.trim()}`
            ),
        }),
      });
      const data = await res.json();
      if (!data.ok) {
        throw new Error(
          data.error || tr('No se pudo crear el equipo.', 'Unable to create team.')
        );
      }
      setOverview(data.overview);
      setSelectedSlug(data.team.slug);
      setNewTeamName('');
      setNewTeamSlug('');
      setSlugManuallyEdited(false);
      setNewTeamDesc('');
      setFeedback({
        type: 'success',
        message:
          data.mode === 'live'
            ? tr(
                `Equipo "${data.team.name}" creado directamente en Google Skills API v2.`,
                `Team "${data.team.name}" created live in Google Skills API v2.`
              )
            : tr(
                `Equipo "${data.team.name}" creado en Modo Simulación Demo.`,
                `Team "${data.team.name}" created in Demo Simulation Mode.`
              ),
      });
      await onDataMutated();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || tr('Error al crear el equipo.', 'Error creating team.'),
      });
    } finally {
      setCreatingTeam(false);
    }
  };

  const handleUpdateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTeam || !editName.trim()) return;
    setSavingTeam(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/skills/teams/${encodeURIComponent(activeTeam.slug)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editName.trim(),
          description: editDesc.trim(),
        }),
      });
      const data = await res.json();
      if (!data.ok) {
        throw new Error(
          data.error || tr('No se pudo actualizar el equipo.', 'Unable to update team.')
        );
      }
      setOverview(data.overview);
      setFeedback({
        type: 'success',
        message:
          data.mode === 'live'
            ? tr(
                `Nombre y descripción de "${data.team.name}" sincronizados en Google Skills.`,
                `Name and description for "${data.team.name}" synced to Google Skills.`
              )
            : tr(
                `Descripción de "${data.team.name}" actualizada (Modo Demo).`,
                `Description for "${data.team.name}" updated (Demo Mode).`
              ),
      });
      await onDataMutated();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || tr('Error al guardar cambios.', 'Error saving changes.'),
      });
    } finally {
      setSavingTeam(false);
    }
  };

  const handleToggleTeamActive = async () => {
    if (!activeTeam) return;
    setSavingTeam(true);
    setFeedback(null);
    try {
      const nextActive = !activeTeam.active;
      const res = await fetch(`/api/admin/skills/teams/${encodeURIComponent(activeTeam.slug)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: nextActive }),
      });
      const data = await res.json();
      if (!data.ok) {
        throw new Error(
          data.error ||
            tr(
              'No se pudo cambiar el estado del equipo.',
              'Unable to update team status.'
            )
        );
      }
      setOverview(data.overview);
      setFeedback({
        type: 'success',
        message: tr(
          `Equipo "${activeTeam.name}" marcado como ${nextActive ? 'Habilitado' : 'Archivado'}.`,
          `Team "${tData(activeTeam.name)}" marked as ${nextActive ? 'Enabled' : 'Archived'}.`
        ),
      });
      await onDataMutated();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message:
          err?.message ||
          tr('Error cambiando estado del equipo.', 'Error updating team status.'),
      });
    } finally {
      setSavingTeam(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const extracted = extractValidEmails(text);
      if (extracted.length === 0) {
        setFeedback({
          type: 'error',
          message: tr(
            'No se encontraron direcciones de correo válidas en el archivo seleccionado.',
            'No valid email addresses were found in the selected file.'
          ),
        });
      } else {
        setRawEmailsInput((prev) =>
          prev.trim() ? `${prev.trim()}\n${extracted.join('\n')}` : extracted.join('\n')
        );
        setFeedback({
          type: 'success',
          message: tr(
            `Se importaron ${extracted.length} correos válidos desde "${file.name}".`,
            `Imported ${extracted.length} valid email(s) from "${file.name}".`
          ),
        });
      }
    } catch {
      setFeedback({
        type: 'error',
        message: tr('No se pudo leer el archivo.', 'Unable to read the selected file.'),
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleEnrollMembers = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTeam || detectedEnrollEmails.length === 0) return;
    setEnrolling(true);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/admin/skills/teams/${encodeURIComponent(activeTeam.slug)}/enroll`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            emails: detectedEnrollEmails,
            assignLicenses: assignOnEnroll,
          }),
        }
      );
      const data = await res.json();
      if (!data.ok) {
        throw new Error(
          data.error ||
            tr('No se pudieron inscribir los alumnos.', 'Unable to enroll learners.')
        );
      }
      setOverview(data.overview);
      setRawEmailsInput('');
      setFeedback({
        type: 'success',
        message: tr(
          `¡Listo! ${data.enrolled} alumno(s) inscritos en "${activeTeam.name}"${
            assignOnEnroll ? ' con licencia activada en bloque.' : ' (invitación enviada).'
          }`,
          `Success! ${data.enrolled} learner(s) enrolled in "${tData(activeTeam.name)}"${
            assignOnEnroll ? ' with bulk license activation.' : ' (invitation sent).'
          }`
        ),
      });
      await onDataMutated();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || tr('Error al inscribir alumnos.', 'Error enrolling learners.'),
      });
    } finally {
      setEnrolling(false);
    }
  };

  const handleBulkLicenseAction = async (action: 'assign' | 'remove', targetEmails?: string[]) => {
    if (!activeTeam) return;
    const emails = targetEmails || Array.from(selectedEmails);
    if (emails.length === 0) return;

    setUpdatingLicenses(true);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/admin/skills/teams/${encodeURIComponent(activeTeam.slug)}/licenses`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ emails, action }),
        }
      );
      const data = await res.json();
      if (!data.ok) {
        throw new Error(
          data.error ||
            tr(
              'Error procesando licencias en bloque.',
              'Error processing bulk license action.'
            )
        );
      }
      setOverview(data.overview);
      setSelectedEmails(new Set());
      setFeedback({
        type: 'success',
        message:
          action === 'assign'
            ? tr(
                `Se activaron ${emails.length} licencia(s) en bloque para "${activeTeam.name}".`,
                `Activated ${emails.length} license(s) in bulk for "${tData(activeTeam.name)}".`
              )
            : tr(
                `Se liberaron ${emails.length} licencia(s) en bloque en "${activeTeam.name}".`,
                `Released ${emails.length} license(s) in bulk from "${tData(activeTeam.name)}".`
              ),
      });
      await onDataMutated();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message:
          err?.message || tr('Error actualizando licencias.', 'Error updating licenses.'),
      });
    } finally {
      setUpdatingLicenses(false);
    }
  };

  const toggleMemberSelection = (email: string) => {
    setSelectedEmails((prev) => {
      const next = new Set(prev);
      if (next.has(email)) next.delete(email);
      else next.add(email);
      return next;
    });
  };

  const selectAllFiltered = () => {
    if (selectedEmails.size === filteredMembers.length && filteredMembers.length > 0) {
      setSelectedEmails(new Set());
    } else {
      setSelectedEmails(new Set(filteredMembers.map((m) => m.email)));
    }
  };

  const selectAllWithoutActiveLicense = () => {
    if (!activeTeam) return;
    const unlicensed = activeTeam.members
      .filter((m) => m.status !== 'active')
      .map((m) => m.email);
    setSelectedEmails(new Set(unlicensed));
  };

  if (loading || !overview) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[450px] space-y-4">
        <div className="w-12 h-12 border-4 border-[#E8F0FE] border-t-[#1A73E8] rounded-full animate-spin" />
        <p className="text-[#5F6368] text-sm font-medium">
          {tr(
            'Cargando consola de administración de equipos y licencias...',
            'Loading team & license administration console...'
          )}
        </p>
      </div>
    );
  }

  const licenseOccupancyPct =
    overview.contractedLicenses > 0
      ? Math.min(
          100,
          Math.round((overview.totalAssignedLicenses / overview.contractedLicenses) * 100)
        )
      : 0;

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Top Banner */}
      <div className="google-card p-6 border-l-4 border-l-[#1A73E8] flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                overview.mode === 'live'
                  ? 'bg-[#E6F4EA] text-[#137333] border-[#CEEAD6]'
                  : 'bg-[#FEF7E0] text-[#B06000] border-[#FEEFC3]'
              }`}
            >
              {overview.mode === 'live'
                ? tr(
                    `Conectado en Vivo • Google Skills API v2 (${overview.organizationSlug})`,
                    `Live Connection • Google Skills API v2 (${overview.organizationSlug})`
                  )
                : tr(
                    'Modo Simulación Interactiva (Datos Demo)',
                    'Interactive Simulation Mode (Demo Data)'
                  )}
            </span>
          </div>
          <h2 className="text-xl font-bold text-[#202124] mt-2">
            {tr(
              'Panel de Administración — Equipos, Inscripciones y Licencias en Bloque',
              'Admin Operations Console — Teams, Bulk Enrollment & Seat Licensing'
            )}
          </h2>
          <p className="text-xs text-[#5F6368] mt-1">
            {tr(
              'Crea cohortes/equipos, actualiza sus descripciones con planes de estudio, inscribe colaboradores masivamente y activa o libera licencias directamente sobre Google Skills.',
              'Create cohorts and teams, sync curriculum descriptions, bulk-enroll learners, and assign or reclaim seat licenses directly on Google Skills.'
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {overview.mode === 'demo' && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#E8F0FE] hover:bg-[#D2E3FC] text-[#174EA6] text-xs font-semibold border border-[#AECBFA] cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{tr('Conectar API de Empresa', 'Connect Enterprise API')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadOverview(selectedSlug)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F1F3F4] hover:bg-[#E8EAED] text-[#202124] text-xs font-medium border border-[#DADCE0] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#5F6368]" />
            <span>{tr('Actualizar', 'Refresh')}</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-4 rounded-2xl border flex items-center justify-between gap-3 text-xs font-medium ${
            feedback.type === 'success'
              ? 'bg-[#E6F4EA] border-[#A8DAB5] text-[#137333]'
              : 'bg-[#FCE8E6] border-[#F6AEA9] text-[#A50E0E]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-[11px] underline opacity-80 hover:opacity-100 cursor-pointer"
          >
            {tr('Cerrar', 'Dismiss')}
          </button>
        </div>
      )}

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="google-card p-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-[#4285F4]" />
          <div className="flex items-center justify-between text-[#5F6368] mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">
              {tr('Equipos / Cohortes', 'Teams / Cohorts')}
            </span>
            <div className="p-2 rounded-xl bg-[#E8F0FE] text-[#1A73E8]">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-bold text-[#202124]">
            {overview.totalTeams.toLocaleString(locale)}
          </div>
          <p className="text-xs text-[#5F6368] mt-1">
            {overview.teams.filter((t) => t.active).length}{' '}
            {tr('habilitados en la organización', 'enabled across the organization')}
          </p>
        </div>

        <div className="google-card p-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-[#34A853]" />
          <div className="flex items-center justify-between text-[#5F6368] mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">
              {tr('Licencias Asignadas', 'Assigned Licenses')}
            </span>
            <div className="p-2 rounded-xl bg-[#E6F4EA] text-[#1E8E3E]">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-bold text-[#202124]">
            {overview.totalAssignedLicenses.toLocaleString(locale)}
          </div>
          <div className="mt-2">
            <div className="w-full h-1.5 bg-[#E8EAED] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#34A853] rounded-full"
                style={{ width: `${licenseOccupancyPct}%` }}
              />
            </div>
            <p className="text-[11px] text-[#5F6368] mt-1">
              {licenseOccupancyPct}% {tr('de', 'of')}{' '}
              {overview.contractedLicenses.toLocaleString(locale)}{' '}
              {tr('contratadas', 'contracted')}
            </p>
          </div>
        </div>

        <div className="google-card p-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-[#9334E6]" />
          <div className="flex items-center justify-between text-[#5F6368] mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">
              {tr('Pool Disponible', 'Available Pool')}
            </span>
            <div className="p-2 rounded-xl bg-[#F3E8FD] text-[#9334E6]">
              <Sparkles className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-bold text-[#202124]">
            {overview.availableLicenses.toLocaleString(locale)}
          </div>
          <p className="text-xs text-[#5F6368] mt-1">
            {tr('Asientos listos para activación en bloque', 'Seats ready for bulk activation')}
          </p>
        </div>

        <div className="google-card p-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-[#FBBC04]" />
          <div className="flex items-center justify-between text-[#5F6368] mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">
              {tr('Pendientes de Licencia', 'Pending License')}
            </span>
            <div className="p-2 rounded-xl bg-[#FEF7E0] text-[#E37400]">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-bold text-[#202124]">
            {overview.pendingInvitations.toLocaleString(locale)}
          </div>
          <p className="text-xs text-[#5F6368] mt-1">
            {tr(
              'Inscritos aún sin licencia activa',
              'Enrolled learners without an active seat'
            )}
          </p>
        </div>
      </div>

      {/* Main Two-Column Console */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Create Team + Team Selector */}
        <div className="space-y-6">
          {/* Create New Team Card */}
          <form onSubmit={handleCreateTeam} className="google-card p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-[#E8EAED] pb-3">
              <div className="p-2 rounded-xl bg-[#E8F0FE] text-[#1A73E8]">
                <PlusCircle className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#202124]">
                  {tr('Crear Nuevo Equipo / Cohorte', 'Create New Team / Cohort')}
                </h3>
                <p className="text-[11px] text-[#5F6368]">POST /organizations/&#123;slug&#125;/teams</p>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#3C4043] mb-1">
                {tr('Nombre del Equipo', 'Team Name')}
              </label>
              <input
                type="text"
                required
                value={newTeamName}
                onChange={(e) => {
                  const val = e.target.value;
                  setNewTeamName(val);
                  if (!slugManuallyEdited) {
                    setNewTeamSlug(slugifyInput(val));
                  }
                }}
                placeholder={tr(
                  'Ej. Cohorte Ingenieros GenAI Q4',
                  'e.g., GenAI Engineering Cohort Q4'
                )}
                className="w-full bg-white border border-[#DADCE0] rounded-xl px-3 py-2 text-xs text-[#202124] focus:outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#E8F0FE]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#3C4043] mb-1">
                {tr(
                  'Slug Identificador (URL en Google Skills)',
                  'Identifier Slug (Google Skills URL)'
                )}
              </label>
              <input
                type="text"
                required
                value={newTeamSlug}
                onChange={(e) => {
                  setSlugManuallyEdited(true);
                  setNewTeamSlug(slugifyInput(e.target.value));
                }}
                placeholder={tr('cohorte-ingenieros-genai-q4', 'genai-engineering-cohort-q4')}
                className="w-full bg-[#F8FAFD] border border-[#DADCE0] rounded-xl px-3 py-2 text-xs font-mono text-[#3C4043] focus:outline-none focus:border-[#1A73E8]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#3C4043] mb-1">
                {tr(
                  'Descripción y Objetivo de Entrenamiento',
                  'Description & Training Objective'
                )}
              </label>
              <textarea
                rows={3}
                value={newTeamDesc}
                onChange={(e) => setNewTeamDesc(e.target.value)}
                placeholder={tr(
                  'Objetivo de la cohorte, semanas de estudio o enlaces clave...',
                  'Cohort objective, weekly roadmap, or key deep-links...'
                )}
                className="w-full bg-white border border-[#DADCE0] rounded-xl px-3 py-2 text-xs text-[#202124] focus:outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#E8F0FE]"
              />
            </div>

            <button
              type="submit"
              disabled={creatingTeam || !newTeamName.trim()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-[#1A73E8] hover:bg-[#1557B0] text-white text-xs font-semibold shadow-2xs transition-all disabled:opacity-60 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>
                {creatingTeam
                  ? tr('Creando equipo...', 'Creating team...')
                  : tr('Crear Equipo en Google Skills', 'Create Team in Google Skills')}
              </span>
            </button>
          </form>

          {/* Existing Teams List */}
          <div className="google-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#5F6368]">
                {tr('Equipos Registrados', 'Registered Teams')} ({overview.teams.length})
              </h3>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#5F6368] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={teamSearch}
                onChange={(e) => setTeamSearch(e.target.value)}
                placeholder={tr('Buscar equipo o slug...', 'Search team or slug...')}
                className="w-full bg-[#F8FAFD] border border-[#DADCE0] rounded-full pl-8 pr-3 py-1.5 text-xs text-[#202124] focus:outline-none focus:border-[#1A73E8]"
              />
            </div>

            <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
              {filteredTeams.map((t) => {
                const isSelected = activeTeam?.slug === t.slug;
                return (
                  <div
                    key={t.slug}
                    onClick={() => setSelectedSlug(t.slug)}
                    className={`p-3 rounded-2xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#E8F0FE] border-[#AECBFA]'
                        : 'bg-[#F8FAFD] border-[#E8EAED] hover:bg-white hover:border-[#DADCE0]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#202124] truncate">
                          {tData(t.name)}
                        </div>
                        <div className="text-[10px] font-mono text-[#5F6368] truncate">
                          {t.slug}
                        </div>
                      </div>
                      <span
                        className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded-full shrink-0 ${
                          t.active
                            ? 'bg-[#E6F4EA] text-[#137333]'
                            : 'bg-[#F1F3F4] text-[#5F6368]'
                        }`}
                      >
                        {t.active ? tr('Activo', 'Active') : tr('Archivado', 'Archived')}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 mt-2 text-[10px] text-[#3C4043]">
                      <span className="font-semibold text-[#137333]">
                        {t.activeLicenses} {tr('lic. activas', 'active lic.')}
                      </span>
                      <span>•</span>
                      <span>
                        {t.totalMembers} {tr('miembros', 'members')}
                      </span>
                      {t.pendingMembers > 0 && (
                        <>
                          <span>•</span>
                          <span className="text-[#B06000] font-semibold">
                            {t.pendingMembers} {tr('pend.', 'pending')}
                          </span>
                        </>
                      )}
                      {t.linkedCurriculaCount > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full bg-[#F3E8FD] text-[#7627BB] font-semibold">
                          {t.linkedCurriculaCount} {tr('Ruta IA', 'AI Path')}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Selected Team Operations */}
        <div className="lg:col-span-2 space-y-6">
          {activeTeam ? (
            <>
              {/* 1. Update Team Name & Description */}
              <form onSubmit={handleUpdateTeam} className="google-card p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#E8EAED] pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-[#202124]">
                        {tData(activeTeam.name)}
                      </h3>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#F1F3F4] text-[#5F6368] border border-[#E8EAED]">
                        {activeTeam.slug}
                      </span>
                    </div>
                    <p className="text-xs text-[#5F6368] mt-0.5">
                      {tr(
                        'Actualiza el nombre, la descripción visible en Google Skills (incluyendo enlaces de rutas) o el estado del equipo.',
                        'Update the team name, the description visible in Google Skills (including learning path links), or team status.'
                      )}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={savingTeam}
                    onClick={handleToggleTeamActive}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F1F3F4] hover:bg-[#E8EAED] text-[#3C4043] text-xs font-medium border border-[#DADCE0] shrink-0 cursor-pointer"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    <span>
                      {activeTeam.active
                        ? tr('Archivar Equipo', 'Archive Team')
                        : tr('Habilitar Equipo', 'Enable Team')}
                    </span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#3C4043] mb-1">
                      {tr('Nombre del Equipo', 'Team Name')}
                    </label>
                    <input
                      type="text"
                      required
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full bg-white border border-[#DADCE0] rounded-xl px-3 py-2 text-xs text-[#202124] focus:outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#E8F0FE]"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-semibold text-[#3C4043] mb-1">
                      {tr(
                        'Descripción en Google Skills (soporta resumen curricular y URLs)',
                        'Google Skills Description (supports curriculum summary & URLs)'
                      )}
                    </label>
                    <textarea
                      rows={2}
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                      placeholder={tr(
                        'Describe el plan de estudio o pega los deep-links semanales para este equipo...',
                        'Describe the study plan or paste weekly deep-links for this team...'
                      )}
                      className="w-full bg-white border border-[#DADCE0] rounded-xl px-3 py-2 text-xs text-[#202124] focus:outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#E8F0FE]"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingTeam}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1A73E8] hover:bg-[#1557B0] text-white text-xs font-semibold shadow-2xs disabled:opacity-60 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>
                      {savingTeam
                        ? tr('Guardando...', 'Saving...')
                        : tr('Actualizar Nombre y Descripción', 'Update Name & Description')}
                    </span>
                  </button>
                </div>
              </form>

              {/* 2. Bulk Member Enrollment + Immediate License Activation */}
              <form onSubmit={handleEnrollMembers} className="google-card p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-[#E8EAED] pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-xl bg-[#E6F4EA] text-[#1E8E3E]">
                      <UserPlus className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-[#202124]">
                        {tr(
                          'Inscribir Alumnos al Equipo y Activar Licencias en Bloque',
                          'Enroll Learners in Team & Activate Licenses in Bulk'
                        )}
                      </h4>
                      <p className="text-[11px] text-[#5F6368]">
                        {tr(
                          'Pega correos separados por coma o salto de línea, o sube un archivo CSV/TXT.',
                          'Paste email addresses separated by commas or line breaks, or upload a CSV/TXT file.'
                        )}
                      </p>
                    </div>
                  </div>

                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".csv,.txt"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F8FAFD] hover:bg-[#F1F3F4] text-[#1A73E8] text-xs font-semibold border border-[#D2E3FC] cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{tr('Cargar CSV / TXT', 'Upload CSV / TXT')}</span>
                    </button>
                  </div>
                </div>

                <div>
                  <textarea
                    rows={3}
                    value={rawEmailsInput}
                    onChange={(e) => setRawEmailsInput(e.target.value)}
                    placeholder={tr(
                      'ejemplo1@empresa.com, ejemplo2@empresa.com\nejemplo3@empresa.com',
                      'learner1@company.com, learner2@company.com\nlearner3@company.com'
                    )}
                    className="w-full bg-white border border-[#DADCE0] rounded-xl px-3.5 py-2.5 text-xs font-mono text-[#202124] focus:outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#E8F0FE]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3 mt-2.5">
                    <label className="inline-flex items-center gap-2 text-xs text-[#3C4043] cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={assignOnEnroll}
                        onChange={(e) => setAssignOnEnroll(e.target.checked)}
                        className="rounded border-[#DADCE0] text-[#1A73E8] focus:ring-[#1A73E8]"
                      />
                      <span className="font-medium">
                        {tr(
                          'Activar licencia en bloque inmediatamente al inscribir',
                          'Immediately activate licenses in bulk upon enrollment'
                        )}{' '}
                        (<code className="text-[11px] bg-[#F1F3F4] px-1 rounded">assign_licenses</code>)
                      </span>
                    </label>

                    <span className="text-[11px] font-mono text-[#5F6368]">
                      {detectedEnrollEmails.length}{' '}
                      {tr('correo(s) válido(s) detectado(s)', 'valid email(s) detected')}
                    </span>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={enrolling || detectedEnrollEmails.length === 0}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1E8E3E] hover:bg-[#137333] text-white text-xs font-semibold shadow-2xs transition-all disabled:opacity-50 cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>
                      {enrolling
                        ? tr('Procesando inscripciones...', 'Processing enrollments...')
                        : assignOnEnroll
                        ? tr(
                            `Inscribir y Activar ${detectedEnrollEmails.length || ''} Licencia(s)`,
                            `Enroll & Activate ${detectedEnrollEmails.length || ''} License(s)`
                          )
                        : tr(
                            `Inscribir ${detectedEnrollEmails.length || ''} Alumno(s)`,
                            `Enroll ${detectedEnrollEmails.length || ''} Learner(s)`
                          )}
                    </span>
                  </button>
                </div>
              </form>

              {/* 3. Team Member Roster & Bulk License Controls */}
              <div className="google-card p-6 space-y-4">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-b border-[#E8EAED] pb-4">
                  <div>
                    <h4 className="text-sm font-bold text-[#202124]">
                      {tr(
                        'Padrón del Equipo y Control de Licencias',
                        'Team Roster & License Control'
                      )}{' '}
                      ({activeTeam.members.length} {tr('alumnos', 'learners')})
                    </h4>
                    <p className="text-[11px] text-[#5F6368]">
                      {tr(
                        `Selecciona alumnos para activar o liberar asientos en bloque dentro de "${activeTeam.name}".`,
                        `Select learners to activate or release seats in bulk within "${tData(
                          activeTeam.name
                        )}".`
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {activeTeam.members.some((m) => m.status !== 'active') && (
                      <button
                        type="button"
                        onClick={selectAllWithoutActiveLicense}
                        className="px-3 py-1.5 rounded-full bg-[#FEF7E0] hover:bg-[#FEEFC3] text-[#B06000] border border-[#FDD663] text-[11px] font-semibold cursor-pointer"
                      >
                        {tr('Seleccionar Sin Licencia', 'Select Unlicensed')} (
                        {activeTeam.members.filter((m) => m.status !== 'active').length})
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={updatingLicenses || selectedEmails.size === 0}
                      onClick={() => void handleBulkLicenseAction('assign')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#1A73E8] hover:bg-[#1557B0] text-white text-xs font-semibold disabled:opacity-45 cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>
                        {tr('Activar Licencias', 'Activate Licenses')} ({selectedEmails.size})
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={updatingLicenses || selectedEmails.size === 0}
                      onClick={() => void handleBulkLicenseAction('remove')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FCE8E6] hover:bg-[#FAD2CF] text-[#C5221F] border border-[#F6AEA9] text-xs font-semibold disabled:opacity-45 cursor-pointer"
                    >
                      <Unlock className="w-3.5 h-3.5" />
                      <span>
                        {tr('Liberar', 'Release')} ({selectedEmails.size})
                      </span>
                    </button>
                  </div>
                </div>

                {/* Roster Filters */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-[#5F6368] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={memberSearch}
                      onChange={(e) => setMemberSearch(e.target.value)}
                      placeholder={tr(
                        'Buscar por nombre o correo...',
                        'Search by name or email...'
                      )}
                      className="w-full bg-[#F8FAFD] border border-[#DADCE0] rounded-full pl-8 pr-3 py-1.5 text-xs text-[#202124] focus:outline-none focus:border-[#1A73E8]"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    {(
                      [
                        { id: 'all', label: tr('Todos', 'All') },
                        { id: 'active', label: tr('Con Licencia', 'Licensed') },
                        {
                          id: 'inactive',
                          label: tr('Pendientes / Liberados', 'Pending / Released'),
                        },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setMemberStatusFilter(f.id)}
                        className={`px-3 py-1 rounded-full text-[11px] font-medium border cursor-pointer ${
                          memberStatusFilter === f.id
                            ? 'bg-[#E8F0FE] text-[#174EA6] border-[#AECBFA] font-semibold'
                            : 'bg-white text-[#5F6368] border-[#DADCE0] hover:bg-[#F1F3F4]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Roster Table */}
                {filteredMembers.length === 0 ? (
                  <div className="py-10 text-center text-xs text-[#5F6368]">
                    {tr(
                      'No hay alumnos que coincidan con el filtro en este equipo.',
                      'No learners match the current filter in this team.'
                    )}
                  </div>
                ) : (
                  <div className="overflow-x-auto max-h-[380px] overflow-y-auto border border-[#E8EAED] rounded-2xl">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-[#F8FAFD] text-[#5F6368] sticky top-0 z-10 border-b border-[#E8EAED]">
                        <tr>
                          <th className="py-2.5 px-3 w-8">
                            <button
                              type="button"
                              title={tr('Seleccionar todos', 'Select all')}
                              onClick={selectAllFiltered}
                              className="text-[#5F6368] hover:text-[#1A73E8] cursor-pointer"
                            >
                              {selectedEmails.size === filteredMembers.length &&
                              filteredMembers.length > 0 ? (
                                <CheckSquare className="w-4 h-4 text-[#1A73E8]" />
                              ) : (
                                <Square className="w-4 h-4" />
                              )}
                            </button>
                          </th>
                          <th className="py-2.5 px-3 font-semibold">
                            {tr('Colaborador', 'Learner')}
                          </th>
                          <th className="py-2.5 px-3 font-semibold">
                            {tr('Estado Licencia', 'License Status')}
                          </th>
                          <th className="py-2.5 px-3 font-semibold text-right">
                            {tr('Aprobadas', 'Passed')}
                          </th>
                          <th className="py-2.5 px-3 font-semibold text-right">
                            {tr('Horas', 'Hours')}
                          </th>
                          <th className="py-2.5 px-3 font-semibold text-right">
                            {tr('Última Act.', 'Last Active')}
                          </th>
                          <th className="py-2.5 px-3 font-semibold text-right">
                            {tr('Acción Rápida', 'Quick Action')}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E8EAED] bg-white">
                        {filteredMembers.map((m) => {
                          const isChecked = selectedEmails.has(m.email);
                          return (
                            <tr
                              key={m.email}
                              className={`hover:bg-[#F8FAFD] transition-colors ${
                                isChecked ? 'bg-[#E8F0FE]/40' : ''
                              }`}
                            >
                              <td className="py-2.5 px-3">
                                <button
                                  type="button"
                                  onClick={() => toggleMemberSelection(m.email)}
                                  className="text-[#5F6368] hover:text-[#1A73E8] cursor-pointer"
                                >
                                  {isChecked ? (
                                    <CheckSquare className="w-4 h-4 text-[#1A73E8]" />
                                  ) : (
                                    <Square className="w-4 h-4" />
                                  )}
                                </button>
                              </td>
                              <td className="py-2.5 px-3">
                                <button
                                  type="button"
                                  onClick={() => onSelectMember(m.email)}
                                  className="text-left group cursor-pointer"
                                >
                                  <div className="font-semibold text-[#202124] group-hover:text-[#1A73E8] inline-flex items-center gap-1">
                                    <span>{m.name}</span>
                                    <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                                  </div>
                                  <div className="text-[11px] font-mono text-[#5F6368]">
                                    {m.email}
                                  </div>
                                </button>
                              </td>
                              <td className="py-2.5 px-3">
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                    m.status === 'active'
                                      ? 'bg-[#E6F4EA] text-[#137333] border-[#CEEAD6]'
                                      : m.status === 'pending'
                                      ? 'bg-[#FEF7E0] text-[#B06000] border-[#FEEFC3]'
                                      : 'bg-[#F1F3F4] text-[#5F6368] border-[#DADCE0]'
                                  }`}
                                >
                                  {m.status === 'active'
                                    ? tr('Licencia Activa', 'Active License')
                                    : m.status === 'pending'
                                    ? tr('Pendiente', 'Pending')
                                    : tr('Liberada', 'Released')}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono font-semibold text-[#202124]">
                                {m.completedActivities}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono text-[#5F6368]">
                                {m.hoursSpent}h
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono text-[11px] text-[#5F6368]">
                                {m.lastActivityDate || tr('Sin act.', 'No activity')}
                              </td>
                              <td className="py-2.5 px-3 text-right">
                                {m.status !== 'active' ? (
                                  <button
                                    type="button"
                                    disabled={updatingLicenses}
                                    onClick={() => void handleBulkLicenseAction('assign', [m.email])}
                                    className="text-[11px] font-semibold text-[#1A73E8] hover:underline cursor-pointer"
                                  >
                                    {tr('Activar licencia', 'Activate license')}
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={updatingLicenses}
                                    onClick={() => void handleBulkLicenseAction('remove', [m.email])}
                                    className="text-[11px] font-medium text-[#5F6368] hover:text-[#C5221F] cursor-pointer"
                                  >
                                    {tr('Liberar', 'Release')}
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="google-card p-12 text-center text-xs text-[#5F6368]">
              {tr(
                'Crea tu primer equipo a la izquierda para gestionar inscripciones y licencias.',
                'Create your first team on the left to manage enrollments and seat licenses.'
              )}
            </div>
          )}
        </div>
      </div>

      {/* Operational Audit Log */}
      <div className="google-card p-6 space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#5F6368]">
          {tr(
            'Bitácora Reciente de Operaciones Administrativas',
            'Recent Administrative Operations Log'
          )}{' '}
          ({overview.auditLogs.length})
        </h3>
        {overview.auditLogs.length === 0 ? (
          <p className="text-xs text-[#5F6368] py-4">
            {tr(
              'Aún no se han ejecutado cambios administrativos en esta sesión.',
              'No administrative operations have been recorded in this session yet.'
            )}
          </p>
        ) : (
          <div className="overflow-x-auto max-h-[240px] overflow-y-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="border-b border-[#E8EAED] text-[#5F6368]">
                <tr>
                  <th className="py-2 px-3 font-semibold">
                    {tr('Fecha / Hora', 'Date / Time')}
                  </th>
                  <th className="py-2 px-3 font-semibold">{tr('Modo', 'Mode')}</th>
                  <th className="py-2 px-3 font-semibold">{tr('Equipo', 'Team')}</th>
                  <th className="py-2 px-3 font-semibold">
                    {tr('Detalle de Operación', 'Operation Details')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EAED]">
                {overview.auditLogs.slice(0, 20).map((log) => (
                  <tr key={log.id} className="hover:bg-[#F8FAFD]">
                    <td className="py-2 px-3 font-mono text-[11px] text-[#5F6368] whitespace-nowrap">
                      {log.timestamp.slice(0, 19).replace('T', ' ')}
                    </td>
                    <td className="py-2 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          log.mode === 'live'
                            ? 'bg-[#E6F4EA] text-[#137333]'
                            : 'bg-[#FEF7E0] text-[#B06000]'
                        }`}
                      >
                        {log.mode === 'live'
                          ? tr('API en Vivo', 'Live API')
                          : tr('Simulación Demo', 'Demo Simulation')}
                      </span>
                    </td>
                    <td className="py-2 px-3 font-semibold text-[#202124]">
                      {tData(log.team_name)}
                    </td>
                    <td className="py-2 px-3 text-[#3C4043]">{tData(log.summary)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
