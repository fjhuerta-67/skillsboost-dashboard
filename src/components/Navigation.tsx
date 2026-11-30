import React from 'react';
import {
  LayoutDashboard,
  Users,
  UserCheck,
  Grid3X3,
  Award,
  Trophy,
  Target,
  Wand2,
  Megaphone,
  SearchCode,
  Crown,
  Clock,
  DollarSign,
  BookOpen,
  Sparkles,
  Activity,
  ShieldCheck,
  Code2,
} from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';

export type ActiveTab =
  | 'overall'
  | 'tracking'
  | 'adoption'
  | 'teams'
  | 'benchmarking'
  | 'matrix'
  | 'certifications'
  | 'curriculum'
  | 'campaigns'
  | 'talent'
  | 'gamification'
  | 'pulse'
  | 'finance'
  | 'goals'
  | 'catalog'
  | 'admin'
  | 'api'
  | 'ai';

interface NavigationProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
}

type GroupKey = 'analytics' | 'talent' | 'executive';

interface TabItem {
  id: ActiveTab;
  label: string;
  icon: React.ElementType;
  group: GroupKey;
  accent: 'blue' | 'green' | 'yellow' | 'red' | 'purple';
  highlight?: boolean;
}

const ACCENT_STYLES: Record<
  TabItem['accent'],
  { activePill: string; activeIcon: string; idleIcon: string }
> = {
  blue: {
    activePill: 'bg-[#E8F0FE] text-[#174EA6] border-[#AECBFA]',
    activeIcon: 'text-[#1A73E8]',
    idleIcon: 'text-[#4285F4]',
  },
  green: {
    activePill: 'bg-[#E6F4EA] text-[#137333] border-[#A8DAB5]',
    activeIcon: 'text-[#1E8E3E]',
    idleIcon: 'text-[#34A853]',
  },
  yellow: {
    activePill: 'bg-[#FEF7E0] text-[#B06000] border-[#FDD663]',
    activeIcon: 'text-[#E37400]',
    idleIcon: 'text-[#F9AB00]',
  },
  red: {
    activePill: 'bg-[#FCE8E6] text-[#A50E0E] border-[#F6AEA9]',
    activeIcon: 'text-[#D93025]',
    idleIcon: 'text-[#EA4335]',
  },
  purple: {
    activePill: 'bg-[#F3E8FD] text-[#681DA8] border-[#D7AEFB]',
    activeIcon: 'text-[#9334E6]',
    idleIcon: 'text-[#A142F4]',
  },
};

const GROUP_DOT_COLOR: Record<GroupKey, string> = {
  analytics: 'bg-[#4285F4]',
  talent: 'bg-[#34A853]',
  executive: 'bg-[#EA4335]',
};

const GROUP_ACTIVE_TEXT: Record<GroupKey, string> = {
  analytics: 'text-[#1A73E8]',
  talent: 'text-[#1E8E3E]',
  executive: 'text-[#D93025]',
};

export const Navigation: React.FC<NavigationProps> = ({ activeTab, onTabChange }) => {
  const { tr } = useLanguage();

  const groupLabels: Record<GroupKey, string> = {
    analytics: tr('Analítica', 'Analytics'),
    talent: tr('Talento y Acción', 'Talent & Action'),
    executive: tr('Dirección e IA', 'Executive & AI'),
  };

  const tabs: TabItem[] = [
    // Analytics
    { id: 'overall', label: tr('Panel General', 'Executive Overview'), icon: LayoutDashboard, group: 'analytics', accent: 'blue' },
    { id: 'tracking', label: tr('Seguimiento Actividades', 'Activity Tracking'), icon: Activity, group: 'analytics', accent: 'green' },
    { id: 'adoption', label: tr('Adopción y Licencias', 'Adoption & Licenses'), icon: UserCheck, group: 'analytics', accent: 'green' },
    { id: 'teams', label: tr('Equipos y Perfiles', 'Teams & Profiles'), icon: Users, group: 'analytics', accent: 'blue' },
    { id: 'benchmarking', label: tr('Comparador', 'Benchmarking'), icon: Trophy, group: 'analytics', accent: 'yellow' },
    { id: 'matrix', label: tr('Matriz Habilidades', 'Skill Matrix'), icon: Grid3X3, group: 'analytics', accent: 'purple' },
    { id: 'pulse', label: tr('Hábitos y Horarios', 'Learning Pulse'), icon: Clock, group: 'analytics', accent: 'green' },

    // Talent & Action (LXP)
    { id: 'certifications', label: tr('Certificaciones', 'Certifications'), icon: Award, group: 'talent', accent: 'yellow' },
    { id: 'curriculum', label: tr('Rutas con IA', 'AI Learning Paths'), icon: Wand2, group: 'talent', accent: 'purple', highlight: true },
    { id: 'admin', label: tr('Admin Google Skills', 'Google Skills Admin'), icon: ShieldCheck, group: 'talent', accent: 'blue' },
    { id: 'talent', label: tr('Buscador Talento', 'Talent Finder'), icon: SearchCode, group: 'talent', accent: 'blue' },
    { id: 'campaigns', label: tr('Campañas Activación', 'Nudge Campaigns'), icon: Megaphone, group: 'talent', accent: 'red' },
    { id: 'gamification', label: tr('Liga XP y Logros', 'XP League & Badges'), icon: Crown, group: 'talent', accent: 'yellow' },
    { id: 'catalog', label: tr('Catálogo', 'Catalog'), icon: BookOpen, group: 'talent', accent: 'green' },

    // Executive & AI
    { id: 'finance', label: tr('Simulador Financiero', 'ROI Simulator'), icon: DollarSign, group: 'executive', accent: 'green' },
    { id: 'goals', label: tr('OKRs y Reportes', 'OKRs & Reports'), icon: Target, group: 'executive', accent: 'blue' },
    { id: 'api', label: tr('API & Gemini Enterprise', 'API & Gemini Enterprise'), icon: Code2, group: 'executive', accent: 'blue', highlight: true },
    { id: 'ai', label: tr('Chat Inteligencia', 'Intelligence Chat'), icon: Sparkles, group: 'executive', accent: 'purple', highlight: true },
  ];

  const activeGroup = tabs.find((t) => t.id === activeTab)?.group || 'analytics';

  return (
    <div className="border-b border-[#DADCE0] bg-white/90 sticky top-[68px] z-30 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 space-y-2">
        {/* Category Quick Jump Pills */}
        <div className="flex items-center gap-5 text-[11px] uppercase tracking-wider font-bold">
          {(['analytics', 'talent', 'executive'] as const).map((grp) => {
            const isGrp = activeGroup === grp;
            const firstTabInGroup = tabs.find((t) => t.group === grp)!;
            return (
              <button
                key={grp}
                onClick={() => onTabChange(firstTabInGroup.id)}
                className={`inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  isGrp ? GROUP_ACTIVE_TEXT[grp] : 'text-[#5F6368] hover:text-[#202124]'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${GROUP_DOT_COLOR[grp]} ${
                    isGrp ? 'opacity-100 scale-110' : 'opacity-45'
                  } transition-all`}
                />
                <span>{groupLabels[grp]}</span>
              </button>
            );
          })}
        </div>

        {/* All Module Pills */}
        <nav className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            const styles = ACCENT_STYLES[tab.accent];
            return (
              <button
                key={tab.id}
                onClick={() => onTabChange(tab.id)}
                className={`group flex items-center space-x-1.5 px-3 py-1.5 rounded-full text-xs transition-all duration-150 whitespace-nowrap shrink-0 border cursor-pointer ${
                  isActive
                    ? `${styles.activePill} font-semibold shadow-2xs`
                    : 'text-[#5F6368] hover:text-[#202124] hover:bg-[#F1F3F4] border-transparent font-medium'
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 transition-transform group-hover:scale-105 ${
                    isActive ? styles.activeIcon : styles.idleIcon
                  }`}
                />
                <span>{tab.label}</span>
                {tab.highlight && (
                  <span className="px-1.5 py-0.2 rounded-full text-[9px] font-bold bg-gradient-to-r from-[#E8F0FE] to-[#F3E8FD] text-[#7627BB] border border-[#D7AEFB]">
                    {tr('IA', 'AI')}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
