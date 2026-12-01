import React from 'react';
import { SyncStatus } from '../types';
import {
  RefreshCw,
  Sparkles,
  Database,
  AlertCircle,
  Settings,
  Cloud,
  BookOpen,
  Globe,
} from 'lucide-react';
import { GoogleSkillsLogo } from './GoogleSkillsLogo';
import { useLanguage } from '../contexts/LanguageContext';

interface HeaderProps {
  syncStatus: SyncStatus | null;
  onSync: (forceDemo?: boolean) => void;
  onOpenSettings: () => void;
  onOpenManuals: () => void;
  isSyncing: boolean;
  geminiModel: string;
  runtimeInfo?: {
    env: 'local' | 'cloud';
    storageBackend: 'local' | 'gcs' | 'bigquery';
    gcsBucket?: string | null;
    bqDataset?: string | null;
    geminiAuthMode?: 'api_key' | 'vertex_ai' | 'unconfigured';
    lockSettings?: boolean;
  };
}

export const Header: React.FC<HeaderProps> = ({
  syncStatus,
  onSync,
  onOpenSettings,
  onOpenManuals,
  isSyncing,
  geminiModel,
  runtimeInfo,
}) => {
  const { lang, setLang, tr, tData } = useLanguage();

  return (
    <header className="border-b border-[#DADCE0] bg-white/95 backdrop-blur-md sticky top-0 z-40 shadow-2xs">
      <div className="google-rainbow-bar h-1.5 w-full" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <GoogleSkillsLogo showSubtitle />

        {/* Status Indicators & Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Cloud Run / BigQuery / GCS Runtime Badge if running in Cloud */}
          {runtimeInfo?.env === 'cloud' && (
            <div
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-[#E8F0FE] border border-[#D2E3FC] text-[#174EA6] text-xs"
              title={
                runtimeInfo.bqDataset
                  ? `${tr('Data Warehouse activo', 'Active Data Warehouse')}: ${runtimeInfo.bqDataset}`
                  : runtimeInfo.gcsBucket
                  ? `${tr('Almacenamiento GCS', 'GCS Storage')}: gs://${runtimeInfo.gcsBucket}`
                  : tr('Ejecutando en Google Cloud Run', 'Running on Google Cloud Run')
              }
            >
              <Cloud className="w-3.5 h-3.5 text-[#1A73E8]" />
              <span className="font-semibold">
                {runtimeInfo.storageBackend === 'bigquery' ? 'Cloud Run • BigQuery' : 'Cloud Run'}
              </span>
            </div>
          )}

          {/* Gemini Badge */}
          <div className="flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-gradient-to-r from-[#E8F0FE] via-[#F3E8FD] to-[#FEF7E0] border border-[#D2E3FC] text-[#174EA6] text-xs shadow-2xs">
            <Sparkles className="w-3.5 h-3.5 text-[#9334E6]" />
            <span className="font-semibold text-[#202124]">
              {runtimeInfo?.geminiAuthMode === 'vertex_ai' ? 'Vertex AI Gemini' : 'Google Gemini'}
            </span>
            <span className="text-[#5F6368] font-mono text-[10px]">({geminiModel})</span>
          </div>

          {/* Sync Mode Badge */}
          <div
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-full border text-xs ${
              syncStatus?.mode === 'live'
                ? 'bg-[#E6F4EA] border-[#CEEAD6] text-[#137333]'
                : 'bg-[#FEF7E0] border-[#FEEFC3] text-[#B06000]'
            }`}
          >
            <Database
              className={`w-3.5 h-3.5 ${
                syncStatus?.mode === 'live' ? 'text-[#1E8E3E]' : 'text-[#F9AB00]'
              }`}
            />
            <span className="text-[#5F6368]">{tr('Modo:', 'Mode:')}</span>
            <span className="font-semibold capitalize">
              {syncStatus?.mode === 'live'
                ? tr('API en Vivo', 'Live API')
                : tr('Datos Demo', 'Demo Data')}
            </span>
          </div>

          {/* Language Switcher Pill (EN | ES) */}
          <div
            className="inline-flex items-center rounded-full bg-[#F1F3F4] border border-[#DADCE0] p-0.5 text-[11px] font-semibold shadow-2xs"
            role="group"
            aria-label={tr('Selector de idioma', 'Language selector')}
          >
            <Globe className="w-3.5 h-3.5 text-[#5F6368] ml-2 mr-1" />
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-2.5 py-1 rounded-full transition-all cursor-pointer ${
                lang === 'en'
                  ? 'bg-white text-[#1A73E8] shadow-xs font-bold'
                  : 'text-[#5F6368] hover:text-[#202124]'
              }`}
              title="Switch to English"
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang('es')}
              className={`px-2.5 py-1 rounded-full transition-all cursor-pointer ${
                lang === 'es'
                  ? 'bg-white text-[#1A73E8] shadow-xs font-bold'
                  : 'text-[#5F6368] hover:text-[#202124]'
              }`}
              title="Cambiar a Español"
            >
              ES
            </button>
          </div>

          {/* Interactive Manuals / Help Center Button */}
          <button
            onClick={onOpenManuals}
            className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium bg-white hover:bg-[#F8F9FA] text-[#3C4043] border border-[#DADCE0] hover:border-[#BDC1C6] transition-all shadow-2xs cursor-pointer"
            title={tr(
              'Abrir Centro de Manuales (Uso, Cloud Run, BigQuery, Terraform y Gemini Enterprise)',
              'Open Documentation & Manuals Center (User Guide, Cloud Run, BigQuery, Terraform & Gemini Enterprise)'
            )}
          >
            <BookOpen className="w-3.5 h-3.5 text-[#1A73E8]" />
            <span>{tr('Manuales', 'Manuals')}</span>
          </button>

          {/* API Settings / Contracted Licenses Button */}
          <button
            onClick={onOpenSettings}
            className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium bg-white hover:bg-[#F8F9FA] text-[#3C4043] border border-[#DADCE0] hover:border-[#BDC1C6] transition-all shadow-2xs cursor-pointer"
            title={
              runtimeInfo?.lockSettings
                ? tr(
                    'Ajustar Cupo Contractual de Licencias (Claves protegidas en Secret Manager)',
                    'Adjust Contracted License Pool (API Keys secured in Secret Manager)'
                  )
                : tr(
                    'Configurar Claves API y Cupo de Licencias',
                    'Configure API Keys & Contracted License Pool'
                  )
            }
          >
            <Settings className="w-3.5 h-3.5 text-[#5F6368]" />
            <span>
              {runtimeInfo?.lockSettings
                ? tr('Licencias', 'Licenses')
                : tr('Claves API', 'API Keys')}
            </span>
          </button>

          {/* Sync / Refresh Button */}
          <button
            onClick={() => onSync(false)}
            disabled={isSyncing || syncStatus?.status === 'syncing'}
            className={`flex items-center space-x-2 px-4 py-1.5 rounded-full text-xs font-medium text-white transition-all shadow-sm cursor-pointer ${
              isSyncing || syncStatus?.status === 'syncing'
                ? 'bg-[#8AB4F8] cursor-not-allowed'
                : 'bg-[#1A73E8] hover:bg-[#1557B0] active:scale-95 shadow-[#1A73E8]/20'
            }`}
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${
                isSyncing || syncStatus?.status === 'syncing' ? 'animate-spin' : ''
              }`}
            />
            <span>
              {isSyncing || syncStatus?.status === 'syncing'
                ? tr('Sincronizando...', 'Syncing...')
                : tr('Sincronizar', 'Sync')}
            </span>
          </button>
        </div>
      </div>

      {/* Live Sync Progress / Error Strip */}
      {(isSyncing || syncStatus?.status === 'syncing') && (
        <div className="bg-[#E8F0FE] border-t border-[#D2E3FC] px-4 py-2 text-xs text-[#174EA6]">
          <div className="max-w-7xl mx-auto flex items-center space-x-2.5">
            <RefreshCw className="w-3.5 h-3.5 text-[#1A73E8] animate-spin shrink-0" />
            <span className="font-medium">
              {syncStatus?.message
                ? tData(syncStatus.message)
                : tr(
                    'Sincronizando historial completo con Google Skills API v2...',
                    'Synchronizing full learning history with Google Skills API v2...'
                  )}
            </span>
          </div>
        </div>
      )}

      {!isSyncing && syncStatus?.status === 'error' && syncStatus.message && (
        <div className="bg-[#FCE8E6] border-t border-[#FAD2CF] px-4 py-2 text-xs text-[#C5221F]">
          <div className="max-w-7xl mx-auto flex items-center space-x-2.5">
            <AlertCircle className="w-3.5 h-3.5 text-[#EA4335] shrink-0" />
            <span className="font-medium">{tData(syncStatus.message)}</span>
          </div>
        </div>
      )}
    </header>
  );
};
