import React, { useEffect, useState } from 'react';
import { ApiConnectorsOverview } from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import {
  Key,
  Copy,
  Check,
  Plus,
  Trash2,
  Download,
  Terminal,
  BookOpen,
  Play,
  ShieldCheck,
  AlertCircle,
  Sparkles,
  Code2,
  ExternalLink,
  Layers,
} from 'lucide-react';

interface ApiConnectorsDashboardProps {
  onOpenManual: () => void;
}

const TOOL_SUMMARY_EN_FALLBACK: Record<string, string> = {
  'Obtener KPIs ejecutivos de adopción, ROI de licencias, brechas y OKRs':
    'Retrieve executive adoption KPIs, license ROI, skill gaps, and OKR progress',
  'Consultar desempeño, horas y ranking de eficiencia por equipo o cohorte':
    'Query performance, training hours, and efficiency rankings by team or cohort',
  'Buscar expertos internos (Cloud Champions) y candidatos listos para certificación':
    'Find internal SMEs (Cloud Champions) and exam-ready certification candidates',
  'Consultar expediente individual y elegibilidad de certificación de un colaborador':
    'Retrieve an individual learner profile and AI certification readiness assessment',
  'Medir cumplimiento automático de rutas curriculares y avance por cohorte':
    'Measure automated AI learning path compliance and cohort completion progress',
  'Consultar actividades recientes filtradas con deep-links directos a Google Skills':
    'Query filtered recent learning activities with direct Google Skills deep-links',
  'Hacer una pregunta estratégica abierta al Asesor de Talento Cloud con Gemini':
    'Ask an open-ended strategic question to the Gemini Cloud Talent Advisor',
  'Diseñar y guardar una nueva Ruta de Aprendizaje semanal con IA sobre el catálogo oficial':
    'Design and save a weekly AI Learning Path grounded in the official catalog',
  'Empujar una ruta o cohorte a Google Skills, inscribir correos y activar licencias en bloque':
    'Deploy a learning path or cohort to Google Skills, enroll emails, and bulk-assign licenses',
  'Activar o liberar licencias en bloque para miembros de un equipo en Google Skills':
    'Bulk-assign or release Google Skills licenses for team members',
};

export const ApiConnectorsDashboard: React.FC<ApiConnectorsDashboardProps> = ({
  onOpenManual,
}) => {
  const { lang, locale, tr, tLabel, tData } = useLanguage();
  const [overview, setOverview] = useState<ApiConnectorsOverview | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [keyName, setKeyName] = useState<string>(() =>
    tr('Agente Gemini Enterprise', 'Gemini Enterprise Agent')
  );
  const [allowWrite, setAllowWrite] = useState<boolean>(false);
  const [creating, setCreating] = useState<boolean>(false);
  const [newlyCreatedKey, setNewlyCreatedKey] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Live Playground state
  const [playgroundOutput, setPlaygroundOutput] = useState<string>('');
  const [playgroundLoading, setPlaygroundLoading] = useState<boolean>(false);
  const [activeSnippetTab, setActiveSnippetTab] = useState<'openapi' | 'mcp' | 'adk'>('openapi');

  useEffect(() => {
    setKeyName((prev) =>
      prev === 'Agente Gemini Enterprise' || prev === 'Gemini Enterprise Agent'
        ? tr('Agente Gemini Enterprise', 'Gemini Enterprise Agent')
        : prev
    );
  }, [lang, tr]);

  const fetchOverview = async () => {
    try {
      const res = await fetch(`/api/admin/api-keys?lang=${lang}`);
      const data = await res.json();
      if (data.ok && data.overview) {
        setOverview(data.overview);
      }
    } catch (err) {
      console.error('Error loading API connectors:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchOverview();
  }, [lang]);

  const copyText = (id: string, value: string) => {
    navigator.clipboard.writeText(value);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyName.trim()) return;
    setCreating(true);
    try {
      const res = await fetch(`/api/admin/api-keys?lang=${lang}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: keyName.trim(),
          allowWrite,
          lang,
        }),
      });
      const data = await res.json();
      if (data.ok && data.rawKey) {
        setNewlyCreatedKey(data.rawKey);
        setKeyName('');
        setOverview((prev) => (prev ? { ...prev, keys: data.keys } : prev));
      }
    } catch (err) {
      console.error('Error creating API Key:', err);
    } finally {
      setCreating(false);
    }
  };

  const handleRevokeKey = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/api-keys/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.ok && overview) {
        setOverview({ ...overview, keys: data.keys });
      }
    } catch (err) {
      console.error('Error revoking API Key:', err);
    }
  };

  const downloadOpenApiJson = async () => {
    try {
      const res = await fetch(`/openapi.json?lang=${lang}`);
      const spec = await res.json();
      const blob = new Blob([JSON.stringify(spec, null, 2)], {
        type: 'application/json;charset=utf-8;',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'skillsboost-gemini-enterprise-openapi.json';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Error downloading OpenAPI:', err);
    }
  };

  const runLivePlayground = async (mode: 'rest-kpis' | 'mcp-tools' | 'a2a-card') => {
    setPlaygroundLoading(true);
    try {
      if (mode === 'rest-kpis') {
        const res = await fetch(`/api/admin/playground?lang=${lang}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ toolName: 'get_organization_kpis', args: {} }),
        });
        const json = await res.json();
        setPlaygroundOutput(JSON.stringify(json, null, 2));
      } else if (mode === 'mcp-tools') {
        const overviewRes = await fetch(`/api/admin/api-keys?lang=${lang}`);
        const overviewJson = await overviewRes.json();
        setPlaygroundOutput(
          JSON.stringify(
            {
              jsonrpc: '2.0',
              id: 1,
              result: {
                protocolVersion: '2025-03-26',
                tools: overviewJson?.overview?.toolsCatalog || [],
              },
            },
            null,
            2
          )
        );
      } else {
        const res = await fetch(`/.well-known/agent.json?lang=${lang}`);
        const json = await res.json();
        setPlaygroundOutput(JSON.stringify(json, null, 2));
      }
    } catch (err: any) {
      setPlaygroundOutput(
        `${tr('Error en prueba en vivo:', 'Live test error:')} ${err?.message || String(err)}`
      );
    } finally {
      setPlaygroundLoading(false);
    }
  };

  if (loading || !overview) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[450px] space-y-4">
        <div className="w-12 h-12 border-4 border-[#E8F0FE] border-t-[#1A73E8] rounded-full animate-spin" />
        <p className="text-[#5F6368] text-sm font-medium">
          {tr(
            'Cargando consola OpenAPI 3.0, Servidor MCP y conectores de Gemini Enterprise...',
            'Loading OpenAPI 3.0 console, MCP Server, and Gemini Enterprise connectors...'
          )}
        </p>
      </div>
    );
  }

  const apiKeyPlaceholder = tr('sbk_TU_API_KEY_GENERADA', 'sbk_YOUR_GENERATED_API_KEY');

  const mcpSnippet = JSON.stringify(
    {
      mcpServers: {
        'google-skills-lxp': {
          url: overview.mcpEndpointUrl,
          headers: {
            Authorization: `Bearer ${apiKeyPlaceholder}`,
          },
        },
      },
    },
    null,
    2
  );

  const adkPythonSnippet = `from google.adk.agents import Agent
from google.adk.tools.mcp_tool.mcp_toolset import MCPToolset
try:
    from google.adk.tools.mcp_tool.mcp_session_manager import StreamableHTTPConnectionParams
except ImportError:
    from google.adk.tools.mcp_tool.mcp_toolset import StreamableHTTPServerParams as StreamableHTTPConnectionParams

skills_tools = MCPToolset(
    connection_params=StreamableHTTPConnectionParams(
        url="${overview.mcpEndpointUrl}",
        headers={"Authorization": "Bearer ${apiKeyPlaceholder}"},
    )
)

root_agent = Agent(
    model="gemini-2.5-flash",
    name="${tr('agente_talento_cloud', 'cloud_talent_agent')}",
    instruction=(
        "${tr(
          'Eres el Asesor Corporativo de Habilitación Google Cloud. ',
          'You are the Corporate Google Cloud Enablement Advisor. '
        )}"
        "${tr(
          'Usa las herramientas de Google Skills para consultar KPIs de adopción, ',
          'Use the Google Skills tools to query adoption KPIs, '
        )}"
        "${tr(
          'encontrar Cloud Champions, medir cumplimiento de cohortes y diseñar rutas.',
          'discover Cloud Champions, measure cohort compliance, and design learning paths.'
        )}"
    ),
    tools=[skills_tools],
)`;

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header Banner */}
      <div className="google-card p-6 border-l-4 border-l-[#1A73E8] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#174EA6] bg-[#E8F0FE] px-2.5 py-0.5 rounded-full">
            {tr(
              'Conectividad Multi-Agente • OpenAPI 3.0 • MCP Streamable HTTP • A2A',
              'Multi-Agent Connectivity • OpenAPI 3.0 • MCP Streamable HTTP • A2A'
            )}
          </span>
          <h2 className="text-xl font-bold text-[#202124] mt-2">
            {tr(
              'API & Conectores para Agentes de Gemini Enterprise',
              'API & Connectors for Gemini Enterprise Agents'
            )}
          </h2>
          <p className="text-xs text-[#5F6368] mt-1">
            {tr(
              'Integra la analítica en milisegundos y la operación de cohortes/licencias de Google Skills directamente dentro de tus agentes corporativos en Gemini Enterprise, Vertex AI Agent Builder y Google ADK.',
              'Integrate sub-second analytics and Google Skills cohort/license operations directly into your corporate agents in Gemini Enterprise, Vertex AI Agent Builder, and Google ADK.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={downloadOpenApiJson}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1A73E8] hover:bg-[#1557B0] text-white text-xs font-semibold shadow-2xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{tr('Descargar openapi.json', 'Download openapi.json')}</span>
          </button>

          <button
            type="button"
            onClick={onOpenManual}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F3E8FD] hover:bg-[#E9D2FD] text-[#7627BB] border border-[#D7AEFB] text-xs font-semibold cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>
              {tr('Abrir Manual Gemini Enterprise', 'Open Gemini Enterprise Guide')}
            </span>
          </button>
        </div>
      </div>

      {/* 3 Protocol Endpoint Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* OpenAPI 3.0 */}
        <div className="google-card p-5 space-y-3 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-[#4285F4]" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#174EA6] uppercase tracking-wider">
              {tr('1. OpenAPI 3.0 Tool', '1. OpenAPI 3.0 Tool')}
            </span>
            <Code2 className="w-4 h-4 text-[#1A73E8]" />
          </div>
          <p className="text-xs text-[#5F6368] leading-relaxed">
            {tr('Importa este contrato en ', 'Import this contract into ')}
            <strong>Gemini Enterprise → Tools → OpenAPI</strong>
            {tr(
              ' para habilitar las 10 herramientas REST.',
              ' to enable all 10 REST tools.'
            )}
          </p>
          <div className="flex items-center justify-between gap-2 bg-[#F8FAFD] border border-[#DADCE0] rounded-xl px-3 py-2">
            <code className="text-[11px] font-mono text-[#202124] truncate">
              {overview.openApiUrl}
            </code>
            <button
              type="button"
              onClick={() => copyText('openapi-url', overview.openApiUrl)}
              className="text-[#1A73E8] hover:text-[#1557B0] shrink-0 cursor-pointer"
              title={tr('Copiar URL OpenAPI', 'Copy OpenAPI URL')}
            >
              {copiedId === 'openapi-url' ? (
                <Check className="w-4 h-4 text-[#1E8E3E]" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* MCP Server */}
        <div className="google-card p-5 space-y-3 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-[#34A853]" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#137333] uppercase tracking-wider">
              {tr('2. Servidor MCP Remoto', '2. Remote MCP Server')}
            </span>
            <Layers className="w-4 h-4 text-[#1E8E3E]" />
          </div>
          <p className="text-xs text-[#5F6368] leading-relaxed">
            {tr('Endpoint ', '')}
            <strong>Model Context Protocol</strong> (`Streamable HTTP`){' '}
            {tr(
              'compatible con Gemini Enterprise, ADK y Gemini CLI.',
              'endpoint compatible with Gemini Enterprise, ADK, and Gemini CLI.'
            )}
          </p>
          <div className="flex items-center justify-between gap-2 bg-[#F8FAFD] border border-[#DADCE0] rounded-xl px-3 py-2">
            <code className="text-[11px] font-mono text-[#202124] truncate">
              {overview.mcpEndpointUrl}
            </code>
            <button
              type="button"
              onClick={() => copyText('mcp-url', overview.mcpEndpointUrl)}
              className="text-[#1E8E3E] hover:text-[#137333] shrink-0 cursor-pointer"
              title={tr('Copiar URL MCP', 'Copy MCP URL')}
            >
              {copiedId === 'mcp-url' ? (
                <Check className="w-4 h-4 text-[#1E8E3E]" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* A2A Agent Card */}
        <div className="google-card p-5 space-y-3 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-[#9334E6]" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#7627BB] uppercase tracking-wider">
              {tr('3. Protocolo A2A (Sub-Agente)', '3. A2A Protocol (Sub-Agent)')}
            </span>
            <Sparkles className="w-4 h-4 text-[#9334E6]" />
          </div>
          <p className="text-xs text-[#5F6368] leading-relaxed">
            {tr('Tarjeta de descubrimiento ', 'Discovery card for ')}
            <strong>Agent-to-Agent</strong>
            {tr(
              ' para delegar consultas estratégicas desde un agente orquestador.',
              ' delegation of strategic queries from an orchestrator agent.'
            )}
          </p>
          <div className="flex items-center justify-between gap-2 bg-[#F8FAFD] border border-[#DADCE0] rounded-xl px-3 py-2">
            <code className="text-[11px] font-mono text-[#202124] truncate">
              {overview.a2aAgentCardUrl}
            </code>
            <button
              type="button"
              onClick={() => copyText('a2a-url', overview.a2aAgentCardUrl)}
              className="text-[#9334E6] hover:text-[#7627BB] shrink-0 cursor-pointer"
              title={tr('Copiar URL Agent Card', 'Copy Agent Card URL')}
            >
              {copiedId === 'a2a-url' ? (
                <Check className="w-4 h-4 text-[#1E8E3E]" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* API Key Management + Integration Code Snippets */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Left: SHA-256 API Key Generator */}
        <div className="lg:col-span-2 google-card p-6 space-y-5">
          <div className="flex items-center gap-2.5 border-b border-[#E8EAED] pb-3">
            <div className="p-2 rounded-xl bg-[#E8F0FE] text-[#1A73E8]">
              <Key className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#202124]">
                {tr(
                  'Llaves API con Hash SHA-256 y Scopes',
                  'SHA-256 Hashed API Keys & Scopes'
                )}
              </h3>
              <p className="text-[11px] text-[#5F6368]">
                {tr(
                  'Las llaves nunca se almacenan en texto plano; sólo su digest SHA-256.',
                  'Keys are never stored in plaintext—only their SHA-256 digest is persisted.'
                )}
              </p>
            </div>
          </div>

          {newlyCreatedKey && (
            <div className="p-4 rounded-2xl bg-[#E6F4EA] border border-[#A8DAB5] space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#137333]">
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {tr(
                    '¡Copia tu API Key ahora! (No se volverá a mostrar)',
                    'Copy your API Key now! (It will not be shown again)'
                  )}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 bg-white border border-[#CEEAD6] rounded-xl px-3 py-2">
                <code className="text-[11px] font-mono text-[#202124] break-all">
                  {newlyCreatedKey}
                </code>
                <button
                  type="button"
                  onClick={() => copyText('new-raw-key', newlyCreatedKey)}
                  className="px-2.5 py-1 rounded-lg bg-[#1E8E3E] text-white text-[11px] font-semibold shrink-0 cursor-pointer"
                >
                  {copiedId === 'new-raw-key'
                    ? tr('¡Copiada!', 'Copied!')
                    : tr('Copiar', 'Copy')}
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleCreateKey} className="space-y-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#3C4043] mb-1">
                {tr('Nombre del Agente o Integración', 'Agent or Integration Name')}
              </label>
              <input
                type="text"
                required
                value={keyName}
                onChange={(e) => setKeyName(e.target.value)}
                placeholder={tr(
                  'Ej. Agente Talento Gemini Enterprise',
                  'e.g., Gemini Enterprise Talent Agent'
                )}
                className="w-full bg-white border border-[#DADCE0] rounded-xl px-3 py-2 text-xs text-[#202124] focus:outline-none focus:border-[#1A73E8]"
              />
            </div>

            <div className="p-3 rounded-xl bg-[#F8FAFD] border border-[#E8EAED] space-y-2">
              <div className="text-[11px] font-semibold text-[#202124]">
                {tr('Alcance de Permisos (Scopes)', 'Permission Scopes')}
              </div>
              <label className="flex items-center gap-2 text-xs text-[#3C4043]">
                <input type="checkbox" checked disabled className="rounded" />
                <span>
                  <code className="font-mono text-[11px] bg-white px-1 rounded border border-[#E8EAED]">
                    analytics:read
                  </code>{' '}
                  —{' '}
                  {tr(
                    'Lectura de KPIs, talento, actividades y avance',
                    'Read KPIs, talent, activities, and progress'
                  )}
                </span>
              </label>
              <label className="flex items-center gap-2 text-xs text-[#3C4043] cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowWrite}
                  onChange={(e) => setAllowWrite(e.target.checked)}
                  className="rounded text-[#1A73E8]"
                />
                <span>
                  <code className="font-mono text-[11px] bg-white px-1 rounded border border-[#E8EAED]">
                    skills:write
                  </code>{' '}
                  —{' '}
                  {tr(
                    'Crear rutas, empujar cohortes y gestionar licencias',
                    'Create paths, deploy cohorts, and manage licenses'
                  )}
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={creating || !keyName.trim()}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-[#1A73E8] hover:bg-[#1557B0] text-white text-xs font-semibold shadow-2xs disabled:opacity-50 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>
                {creating
                  ? tr('Generando llave...', 'Generating key...')
                  : tr('Generar Nueva API Key (sbk_...)', 'Generate New API Key (sbk_...)')}
              </span>
            </button>
          </form>

          {/* Active Keys List */}
          <div className="space-y-2 pt-2 border-t border-[#E8EAED]">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#5F6368]">
              {tr('Llaves Activas', 'Active Keys')} ({overview.keys.length})
            </div>
            {overview.keys.length === 0 ? (
              <p className="text-xs text-[#5F6368] py-3">
                {tr(
                  'Aún no hay llaves creadas. Genera una arriba para conectar tu agente.',
                  'No API keys created yet. Generate one above to connect your agent.'
                )}
              </p>
            ) : (
              <div className="space-y-2 max-h-[240px] overflow-y-auto">
                {overview.keys.map((k) => (
                  <div
                    key={k.id}
                    className="p-3 rounded-xl bg-[#F8FAFD] border border-[#E8EAED] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#202124] truncate">
                        {k.name === 'Agente Gemini Enterprise'
                          ? tr('Agente Gemini Enterprise', 'Gemini Enterprise Agent')
                          : tData(k.name)}
                      </div>
                      <div className="text-[11px] font-mono text-[#5F6368]">{k.keyPreview}</div>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {k.scopes.map((s) => (
                          <span
                            key={s}
                            className={`text-[9px] font-bold px-2 py-0.2 rounded-full ${
                              s === 'skills:write'
                                ? 'bg-[#FEF7E0] text-[#B06000]'
                                : 'bg-[#E8F0FE] text-[#174EA6]'
                            }`}
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleRevokeKey(k.id)}
                      className="p-1.5 text-[#5F6368] hover:text-[#D93025] cursor-pointer"
                      title={tr('Revocar API Key', 'Revoke API Key')}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Quick Snippets + Live Playground */}
        <div className="lg:col-span-3 space-y-6">
          <div className="google-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-[#1A73E8]" />
                <h3 className="text-sm font-bold text-[#202124]">
                  {tr(
                    'Configuración Lista para Copiar en Gemini Enterprise y ADK',
                    'Copy-Ready Configuration for Gemini Enterprise & ADK'
                  )}
                </h3>
              </div>

              <div className="inline-flex rounded-full bg-[#F1F3F4] p-1 border border-[#DADCE0]">
                {(
                  [
                    {
                      id: 'openapi',
                      label: tr('Gemini Enterprise (OpenAPI)', 'Gemini Enterprise (OpenAPI)'),
                    },
                    { id: 'mcp', label: tr('Config MCP JSON', 'MCP JSON Config') },
                    { id: 'adk', label: tr('Python Google ADK', 'Python Google ADK') },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveSnippetTab(t.id)}
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                      activeSnippetTab === t.id
                        ? 'bg-white text-[#1A73E8] shadow-2xs'
                        : 'text-[#5F6368] hover:text-[#202124]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {activeSnippetTab === 'openapi' && (
              <div className="space-y-3 text-xs text-[#3C4043]">
                <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
                  <li>
                    {tr('En la consola de ', 'In the ')}
                    <strong>Google Cloud → Gemini Enterprise → Agents</strong>
                    {tr(
                      ', crea o edita tu agente corporativo y entra a ',
                      ' console, create or edit your corporate agent and navigate to '
                    )}
                    <strong>Tools → Add Tool → OpenAPI</strong>.
                  </li>
                  <li>
                    {tr('Haz clic en ', 'Click ')}
                    <strong>
                      "{tr('Descargar openapi.json', 'Download openapi.json')}"
                    </strong>
                    {tr(' arriba (o pega la URL ', ' above (or paste the URL ')}
                    <code className="bg-[#F1F3F4] px-1.5 py-0.5 rounded font-mono text-[11px]">
                      {overview.openApiUrl}
                    </code>
                    ).
                  </li>
                  <li>
                    {tr('En ', 'Under ')}
                    <strong>Authentication</strong>
                    {tr(', selecciona ', ', select ')}
                    <strong>Bearer Token / API Key</strong>
                    {tr(' e ingresa tu llave ', ' and enter your ')}
                    <code className="bg-[#F1F3F4] px-1 rounded font-mono">sbk_...</code>
                    {tr(' (o bien ', ' key (or ')}
                    <strong>OAuth / Service Account OIDC</strong>
                    {tr(
                      ' si el servicio Cloud Run tiene IAP activo).',
                      ' if Cloud Run IAP is enabled).'
                    )}
                  </li>
                  <li>
                    {tr('Para las 3 herramientas con tag ', 'For the 3 tools tagged ')}
                    <code className="bg-[#FEF7E0] text-[#B06000] px-1 rounded font-mono">
                      SkillsAdminWrite
                    </code>
                    {tr(', activa la casilla ', ', enable ')}
                    <strong>Require user confirmation</strong> (<em>Human-in-the-Loop</em>).
                  </li>
                </ol>
              </div>
            )}

            {activeSnippetTab === 'mcp' && (
              <div className="relative">
                <pre className="bg-[#202124] text-[#E8EAED] p-4 rounded-2xl text-[11px] font-mono overflow-x-auto">
                  {mcpSnippet}
                </pre>
                <button
                  type="button"
                  onClick={() => copyText('mcp-snippet', mcpSnippet)}
                  className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[10px] font-semibold cursor-pointer"
                >
                  {copiedId === 'mcp-snippet'
                    ? tr('¡Copiado!', 'Copied!')
                    : tr('Copiar JSON', 'Copy JSON')}
                </button>
              </div>
            )}

            {activeSnippetTab === 'adk' && (
              <div className="relative">
                <pre className="bg-[#202124] text-[#E8EAED] p-4 rounded-2xl text-[11px] font-mono overflow-x-auto">
                  {adkPythonSnippet}
                </pre>
                <button
                  type="button"
                  onClick={() => copyText('adk-snippet', adkPythonSnippet)}
                  className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[10px] font-semibold cursor-pointer"
                >
                  {copiedId === 'adk-snippet'
                    ? tr('¡Copiado!', 'Copied!')
                    : tr('Copiar Python', 'Copy Python')}
                </button>
              </div>
            )}

            {overview.isCloudRun && (
              <div className="p-3 rounded-xl bg-[#FEF7E0] border border-[#FEEFC3] flex items-start gap-2 text-[11px] text-[#B06000]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  <strong>
                    {tr('Nota sobre Cloud Run con IAP:', 'Cloud Run IAP Note:')}
                  </strong>{' '}
                  {tr(
                    'Si tu instancia usa Identity-Aware Proxy, otorga el rol ',
                    'If your instance uses Identity-Aware Proxy, grant the '
                  )}
                  <code className="font-mono">roles/iap.httpsResourceAccessor</code>
                  {tr(
                    ' al Service Agent de Gemini Enterprise (o usa OAuth 2.0 en la configuración de la herramienta). Consulta la sección 4 del ',
                    ' role to the Gemini Enterprise Service Agent (or configure OAuth 2.0 on the tool). See Section 4 of '
                  )}
                  <strong>{tr('Manual 05', 'Guide 05')}</strong>
                  {tr(' para los comandos exactos.', ' for exact CLI commands.')}
                </span>
              </div>
            )}
          </div>

          {/* Live Playground */}
          <div className="google-card p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#202124]">
                  {tr(
                    'Probador en Vivo de Respuestas para Agentes',
                    'Live Agent Response Playground'
                  )}
                </h3>
                <p className="text-xs text-[#5F6368]">
                  {tr(
                    'Inspecciona el payload JSON compacto exacto que recibe Gemini Enterprise.',
                    'Inspect the exact compact JSON payload returned to Gemini Enterprise.'
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={playgroundLoading}
                  onClick={() => void runLivePlayground('rest-kpis')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#E8F0FE] hover:bg-[#D2E3FC] text-[#174EA6] text-[11px] font-semibold cursor-pointer"
                >
                  <Play className="w-3 h-3" />
                  <span>
                    {tr('Probar GET /v1/agent/kpis', 'Test GET /v1/agent/kpis')}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={playgroundLoading}
                  onClick={() => void runLivePlayground('mcp-tools')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#E6F4EA] hover:bg-[#CEEAD6] text-[#137333] text-[11px] font-semibold cursor-pointer"
                >
                  <Play className="w-3 h-3" />
                  <span>{tr('Probar MCP tools/list', 'Test MCP tools/list')}</span>
                </button>
                <button
                  type="button"
                  disabled={playgroundLoading}
                  onClick={() => void runLivePlayground('a2a-card')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#F3E8FD] hover:bg-[#E9D2FD] text-[#7627BB] text-[11px] font-semibold cursor-pointer"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>{tr('Ver A2A Agent Card', 'View A2A Agent Card')}</span>
                </button>
              </div>
            </div>

            {playgroundOutput && (
              <pre className="bg-[#202124] text-[#A8DAB5] p-4 rounded-2xl text-[11px] font-mono max-h-[260px] overflow-auto">
                {playgroundOutput}
              </pre>
            )}
          </div>
        </div>
      </div>

      {/* Catalog of All 10 Exposed Agent Tools */}
      <div className="google-card p-6 space-y-4">
        <div>
          <h3 className="text-base font-bold text-[#202124]">
            {tr(
              `Catálogo de las ${overview.toolsCatalog.length} Herramientas Expuestas (OpenAPI & MCP)`,
              `Catalog of All ${overview.toolsCatalog.length} Exposed Tools (OpenAPI & MCP)`
            )}
          </h3>
          <p className="text-xs text-[#5F6368]">
            {tr(
              'Cada herramienta está disponible simultáneamente como endpoint REST y como Tool MCP.',
              'Every tool is simultaneously available as a REST endpoint and an MCP Tool.'
            )}
          </p>
        </div>

        <div className="overflow-x-auto border border-[#E8EAED] rounded-2xl">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[#F8FAFD] text-[#5F6368] border-b border-[#E8EAED]">
              <tr>
                <th className="py-2.5 px-3 font-semibold">
                  {tr('Tool Name (MCP / operationId)', 'Tool Name (MCP / operationId)')}
                </th>
                <th className="py-2.5 px-3 font-semibold">
                  {tr('Endpoint REST', 'REST Endpoint')}
                </th>
                <th className="py-2.5 px-3 font-semibold">
                  {tr('Scope Requerido', 'Required Scope')}
                </th>
                <th className="py-2.5 px-3 font-semibold">
                  {tr('Propósito para el Agente', 'Agent Purpose')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8EAED] bg-white">
              {overview.toolsCatalog.map((t) => (
                <tr key={t.name} className="hover:bg-[#F8FAFD]">
                  <td className="py-2.5 px-3 font-mono font-semibold text-[#202124]">{t.name}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-[#1A73E8]">
                    <span className="font-bold mr-1.5">{t.method}</span>
                    {t.restPath}
                  </td>
                  <td className="py-2.5 px-3">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        t.requiredScope === 'skills:write'
                          ? 'bg-[#FEF7E0] text-[#B06000]'
                          : 'bg-[#E8F0FE] text-[#174EA6]'
                      }`}
                    >
                      {t.requiredScope}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-[#3C4043]">
                    {lang === 'en' && TOOL_SUMMARY_EN_FALLBACK[t.description]
                      ? TOOL_SUMMARY_EN_FALLBACK[t.description]
                      : tData(t.description)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
