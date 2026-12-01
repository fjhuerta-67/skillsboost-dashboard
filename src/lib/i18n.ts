export type AppLanguage = 'es' | 'en';

const STORAGE_KEY = 'skillsboost_lang';

function detectInitialClientLanguage(): AppLanguage {
  if (typeof window === 'undefined') return 'es';
  try {
    const params = new URLSearchParams(window.location.search);
    const qLang = params.get('lang')?.toLowerCase();
    if (qLang === 'en' || qLang === 'es') {
      window.localStorage.setItem(STORAGE_KEY, qLang);
      return qLang;
    }
    const stored = window.localStorage.getItem(STORAGE_KEY)?.toLowerCase();
    if (stored === 'en' || stored === 'es') {
      return stored;
    }
  } catch {
    // ignore storage errors
  }
  return 'en';
}

let activeClientLang: AppLanguage = detectInitialClientLanguage();

export function normalizeLanguage(val?: unknown, fallback: AppLanguage = 'es'): AppLanguage {
  const s = String(val || '').trim().toLowerCase();
  if (s.startsWith('en')) return 'en';
  if (s.startsWith('es')) return 'es';
  return fallback;
}

export function getCurrentLanguage(): AppLanguage {
  return activeClientLang;
}

export function setCurrentClientLanguage(lang: AppLanguage): void {
  activeClientLang = lang;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // ignore storage errors
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }
}

export function getLocaleCode(lang?: AppLanguage): string {
  const effective = lang || activeClientLang;
  return effective === 'en' ? 'en-US' : 'es-MX';
}

const LABEL_MAP_ES: Record<string, string> = {
  // Categories
  'AI & Machine Learning': 'IA y Machine Learning',
  'Data & Analytics': 'Datos y Analítica',
  'Cloud Security & IAM': 'Seguridad en la Nube e IAM',
  'Containers & Kubernetes': 'Contenedores y Kubernetes',
  'DevOps & SRE': 'DevOps y SRE',
  'Cloud Infrastructure': 'Infraestructura en la Nube',
  'General Cloud': 'Nube General',

  // Content & Activity Types
  Course: 'Curso',
  course: 'Curso',
  CourseTemplate: 'Curso',
  Lab: 'Laboratorio',
  lab: 'Laboratorio',
  'Hands-on Lab': 'Laboratorio Práctico',
  Focus: 'Ruta de Enfoque',
  Path: 'Ruta de Aprendizaje',
  Quest: 'Misión / Ruta',
  quest: 'Misión / Ruta',
  'Learning Path': 'Ruta de Aprendizaje',
  learning_path: 'Ruta de Aprendizaje',
  'Skill Badge': 'Insignia de Habilidad',
  skill_badge: 'Insignia de Habilidad',
  Certification: 'Certificación',
  Exam: 'Examen',
  Game: 'Juego',

  // Levels
  introductory: 'Introductorio',
  Introductory: 'Introductorio',
  fundamental: 'Fundamental',
  Fundamental: 'Fundamental',
  intermediate: 'Intermedio',
  Intermediate: 'Intermedio',
  advanced: 'Avanzado',
  Advanced: 'Avanzado',
  expert: 'Experto',
  Expert: 'Experto',
  unspecified: 'General / Sin Nivel',

  // Member Invite Statuses
  active: 'Activo',
  pending: 'Invitación Pendiente',
  revoked: 'Revocado',

  // Fallback teams
  'Organization Member': 'Miembro de la Organización',
  Unassigned: 'Sin Asignar',
  unassigned: 'Sin Asignar',
};

const LABEL_MAP_EN: Record<string, string> = {
  // Categories (canonical & reverse from ES)
  'AI & Machine Learning': 'AI & Machine Learning',
  'IA y Machine Learning': 'AI & Machine Learning',
  'Data & Analytics': 'Data & Analytics',
  'Datos y Analítica': 'Data & Analytics',
  'Cloud Security & IAM': 'Cloud Security & IAM',
  'Seguridad en la Nube e IAM': 'Cloud Security & IAM',
  'Containers & Kubernetes': 'Containers & Kubernetes',
  'Contenedores y Kubernetes': 'Containers & Kubernetes',
  'DevOps & SRE': 'DevOps & SRE',
  'DevOps y SRE': 'DevOps & SRE',
  'Cloud Infrastructure': 'Cloud Infrastructure',
  'Infraestructura en la Nube': 'Cloud Infrastructure',
  'General Cloud': 'General Cloud',
  'Nube General': 'General Cloud',

  // Content & Activity Types
  Course: 'Course',
  course: 'Course',
  CourseTemplate: 'Course',
  Curso: 'Course',
  Lab: 'Hands-on Lab',
  lab: 'Hands-on Lab',
  'Hands-on Lab': 'Hands-on Lab',
  Laboratorio: 'Hands-on Lab',
  'Laboratorio Práctico': 'Hands-on Lab',
  Focus: 'Focus Path',
  'Ruta de Enfoque': 'Focus Path',
  Path: 'Learning Path',
  'Ruta de Aprendizaje': 'Learning Path',
  Quest: 'Quest / Path',
  quest: 'Quest / Path',
  'Misión / Ruta': 'Quest / Path',
  'Learning Path': 'Learning Path',
  learning_path: 'Learning Path',
  'Skill Badge': 'Skill Badge',
  skill_badge: 'Skill Badge',
  'Insignia de Habilidad': 'Skill Badge',
  Certification: 'Certification',
  Certificación: 'Certification',
  Exam: 'Exam',
  Examen: 'Exam',
  Game: 'Game',
  Juego: 'Game',

  // Levels
  introductory: 'Introductory',
  Introductory: 'Introductory',
  Introductorio: 'Introductory',
  fundamental: 'Fundamental',
  Fundamental: 'Fundamental',
  intermediate: 'Intermediate',
  Intermediate: 'Intermediate',
  Intermedio: 'Intermediate',
  advanced: 'Advanced',
  Advanced: 'Advanced',
  Avanzado: 'Advanced',
  expert: 'Expert',
  Expert: 'Expert',
  Experto: 'Expert',
  unspecified: 'General / Unspecified',
  'General / Sin Nivel': 'General / Unspecified',

  // Member Invite Statuses
  active: 'Active',
  Activo: 'Active',
  pending: 'Pending Invitation',
  'Invitación Pendiente': 'Pending Invitation',
  revoked: 'Revoked',
  Revocado: 'Revoked',

  // Fallback teams & statuses
  'Organization Member': 'Organization Member',
  'Miembro de la Organización': 'Organization Member',
  Unassigned: 'Unassigned',
  unassigned: 'Unassigned',
  'Sin Asignar': 'Unassigned',
  'En Curso': 'In Progress',
  'No Aprobado': 'Not Passed',
  Aprobado: 'Passed',
  Completada: 'Completed',
  'Sin Iniciar': 'Not Started',
  'Sin Uso': 'Unused',
  'En Riesgo': 'At Risk',
  'Cohorte Previa': 'Prior Cohort',
  'Champion Oro': 'Gold Champion',
  'Especialista Plata': 'Silver Specialist',
  'Practicante Bronce': 'Bronze Practitioner',
};

export function translateLabel(value?: string | null, lang?: AppLanguage): string {
  if (!value) return '';
  const effective = lang || activeClientLang;
  if (effective === 'en') {
    return LABEL_MAP_EN[value] || EXACT_BACKEND_EN_MAP[value] || value;
  }
  return LABEL_MAP_ES[value] || value;
}

const EXACT_BACKEND_EN_MAP: Record<string, string> = {
  'Organización General (Sin Equipo)': 'General Organization (Unassigned)',
  'Toda la Organización': 'Entire Organization',
  'Colaboradores con licencia asignada a nivel Organización General que no están agrupados dentro de un sub-equipo específico.':
    'Learners with an organization-level license not grouped into a specific sub-team.',
  'Meta Organizacional: Adopción Activa y Horas Cloud':
    'Organizational Goal: Active Adoption & Cloud Hours',
  'Conjunto de datos de demostración cargado': 'Demo dataset loaded',
  'Restablecido al conjunto de datos de demostración de Google Skills':
    'Reset to Google Skills demo dataset',
  'Con Actividad en Últimos 12 Meses': 'Active in Last 12 Months',
  'Activos en los Últimos 30 Días': 'Active in Last 30 Days',
  'Aprendices Recurrentes (≥ 3 Módulos)': 'Recurring Learners (≥ 3 Modules)',
  'Invitaciones Aceptadas Históricas (incluye rotación)':
    'All-Time Accepted Invitations (incl. seat rotation)',
  'Colaboradores Formados Históricos (≥ 1 módulo)': 'All-Time Trained Learners (≥ 1 module)',
  'Aprendices Recurrentes Históricos (≥ 3 módulos)': 'All-Time Recurring Learners (≥ 3 modules)',
  'Cupo de Licencias Contratadas (Vigentes)': 'Contracted Licenses Pool (Active)',
  'Licencias Contratadas (Pool Anual)': 'Contracted Licenses (Annual Pool)',
  'Licencias Asignadas': 'Assigned Licenses',
  'Invitaciones Aceptadas (Cuentas Activas)': 'Accepted Invitations (Active Accounts)',
  'Estudiantes con ≥ 1 Curso / Lab Iniciado': 'Learners with ≥ 1 Started Course / Lab',
  'Asientos Asignados en Padrón': 'Assigned Roster Seats',
  'Colaboradores con ≥ 1 Módulo Iniciado': 'Learners with ≥ 1 Started Module',
  'Licencias Sin Uso': 'Unused Licenses',
  'Licencias Sin Uso (0 Módulos)': 'Unused Licenses (0 Modules)',
  'Licencias Sin Actividad (0 Horas)': 'Inactive Licenses (0 Hours)',
  'Colaboradores con asiento asignado que aún no inician su primer módulo':
    'Learners with an assigned seat who have not started their first module yet',
  '0 módulos iniciados': '0 modules started',
  'Usuarios en Riesgo (+30 Días Inactivos)': 'At-Risk Learners (+30 Days Inactive)',
  'Iniciaron capacitación anteriormente pero perdieron ritmo recientemente':
    'Started training previously but lost momentum recently',
  'Candidatos a Certificación Oficial': 'Official Certification Candidates',
  'Colaboradores con alta preparación práctica listos para patrocinio de voucher':
    'Learners with strong hands-on readiness eligible for exam voucher sponsorship',
  'Talento con alto avance en ruta oficial listo para agendar examen Google Cloud':
    'High-readiness talent on official tracks ready to schedule a Google Cloud exam',
  'Guía Oficial de Preparación para Certificación Google Cloud':
    'Official Google Cloud Certification Preparation Guide',
  'Campeones Cloud & Alto Desempeño': 'Cloud Champions & High Performers',
  'Estudiantes destacados (≥ 5 módulos aprobados) ideales para reconocer o invitar como mentores':
    'Standout learners (≥ 5 passed modules) ideal for recognition or internal mentorship',
  '⚡ Maestro de Labs': '⚡ Lab Master',
  '🎯 Precisión 100%': '🎯 100% Precision',
  '🔥 Maratonista +10h': '🔥 +10h Marathoner',
  '🌐 Políglota Cloud': '🌐 Cloud Polyglot',
  '🚀 Pionero Cloud': '🚀 Cloud Pioneer',
  '🏆 Leyenda Cloud': '🏆 Cloud Legend',
  'Liga Cloud & GenAI Empresarial': 'Enterprise Cloud & GenAI League',
  'Clasificación Histórica y Temporada 2026': 'All-Time & 2026 Season Standings',
  Lunes: 'Monday',
  Martes: 'Tuesday',
  Miércoles: 'Wednesday',
  Jueves: 'Thursday',
  Viernes: 'Friday',
  Sábado: 'Saturday',
  Domingo: 'Sunday',
  Lun: 'Mon',
  Mar: 'Tue',
  Mié: 'Wed',
  Jue: 'Thu',
  Vie: 'Fri',
  Sáb: 'Sat',
  Dom: 'Sun',
  'Sin datos': 'No data yet',
  'Aún no se registran sesiones con marca de tiempo para calcular hábitos horarios.':
    'No timestamped learning sessions recorded yet to analyze study windows.',
  'La mayor parte del estudio ocurre dentro del horario laboral. Mantén bloques protegidos semanales para sostener el ritmo.':
    'Most learning takes place during business hours. Keep weekly protected learning blocks to sustain momentum.',
  'Actividad sin título': 'Untitled activity',
  'Listo para Voucher': 'Voucher Ready',
  'En Progreso Avanzado': 'Advanced Progress',
  'En Progreso': 'In Progress',
  'En Curso': 'In Progress',
  'No Aprobado': 'Not Passed',
  Aprobado: 'Passed',
  Completada: 'Completed',
  Inicial: 'Initial',
  Intermedio: 'Intermediate',
  Avanzado: 'Advanced',
  'Champion Cloud': 'Cloud Champion',
  'Champion Oro': 'Gold Champion',
  'Especialista Plata': 'Silver Specialist',
  'Practicante Bronce': 'Bronze Practitioner',
  'Apto para Certificación': 'Certification Ready',
  'En Preparación Avanzada': 'Advanced Preparation',
  'Etapa Fundacional': 'Foundational Stage',
  Completado: 'Completed',
  'Sin Iniciar': 'Not Started',
  Cumplido: 'Achieved',
  'En Camino': 'On Track',
  'En Riesgo': 'At Risk',
  Atrasado: 'Behind',
  'Cohorte Previa': 'Prior Cohort',
  'Sin Uso': 'Unused',
  Activo: 'Active',
  Alta: 'High',
  Media: 'Medium',
  Baja: 'Low',
};

const PATTERN_BACKEND_EN: Array<[RegExp, string | ((...args: string[]) => string)]> = [
  [/^Liga Cloud & GenAI.*$/i, 'Enterprise Cloud & GenAI League'],
  [/^🏆 Leyenda .*$/i, '🏆 Cloud Legend'],
  [/^Aceleración Técnica — (.+)$/, 'Technical Acceleration — $1'],
  [/^Fundamentos Cloud & GenAI — (.+)$/, 'Cloud & GenAI Foundations — $1'],
  [/^Invitaciones Emitidas Acumuladas \((.+)\)$/, 'Cumulative Invitations Sent ($1)'],
  [/^Con Uso de Licencia en (\d+) \(≥ 1 módulo\)$/, 'Active License Usage in $1 (≥ 1 module)'],
  [/^Aprendices Recurrentes en (\d+) \(≥ 3 módulos\)$/, 'Recurring Learners in $1 (≥ 3 modules)'],
  [
    /^(\d+) licencias sin uso \((\d+) identificadas en equipos \+ (\d+) en padrón general\)$/,
    '$1 unused licenses ($2 identified in teams + $3 in general roster)',
  ],
  [/^Última vez hace (\d+) días \((.+)\)$/, 'Last active $1 days ago ($2)'],
  [/^(\d+)% listo — (.+)$/, '$1% ready — $2'],
  [/^(\d+) aprobados \((.+)\)$/, '$1 passed ($2)'],
  [
    /^El (\d+)% de las sesiones ocurren fuera de horario laboral o en fin de semana\..*$/,
    '$1% of learning sessions occur after hours or on weekends. Establishing an official Friday morning "2-Hour Protected Learning Block" is recommended to prevent burnout and boost adoption.',
  ],
  [
    /^El pico actual se concentra en (\S+) \(([^)]+)\)\. Institucionalizar "Viernes de Cloud Labs" de (\d+) min.*$/,
    (_m, day, block, mins) =>
      `Current peak activity is on ${EXACT_BACKEND_EN_MAP[day] || day} (${block}). Institutionalizing a ${mins}-min "Cloud Labs Friday" block will help activate unused seats without impacting operations.`,
  ],
  [/^Paso (\d+)\/(\d+): (.+)$/i, 'Step $1/$2: $3'],
  [
    /^Sincronizando historial completo con Google Skills API v2.*$/i,
    'Synchronizing full learning history with Google Skills API v2...',
  ],
  [
    /^Sincronización completada(.*)$/i,
    'Synchronization completed$1',
  ],
  [
    /^\[API Agente\] Cohorte "(.+)" desplegada \((.+)\)\.$/,
    '[Agent API] Cohort "$1" deployed ($2).',
  ],
  [
    /^\[API Agente\] Activadas (\d+) licencia\(s\) en "(.+)"\.$/,
    '[Agent API] Activated $1 license(s) in "$2".',
  ],
  [
    /^\[API Agente\] Liberadas (\d+) licencia\(s\) en "(.+)"\.$/,
    '[Agent API] Released $1 license(s) from "$2".',
  ],
  [
    /^Equipo "(.+)" creado(.*)$/,
    'Team "$1" created$2',
  ],
  [
    /^Inscritos (\d+) miembro\(s\) en "(.+)"(.*)$/,
    'Enrolled $1 member(s) in "$2"$3',
  ],
  [
    /^Activadas (\d+) licencia\(s\) en bloque para "(.+)"\.$/,
    'Activated $1 license(s) in bulk for "$2".',
  ],
  [
    /^Liberadas (\d+) licencia\(s\) en bloque en "(.+)"\.$/,
    'Released $1 license(s) in bulk from "$2".',
  ],
];

export function translateBackendText(text?: string | null, lang?: AppLanguage): string {
  if (!text) return '';
  const effective = lang || activeClientLang;
  if (effective === 'es') return text;
  if (EXACT_BACKEND_EN_MAP[text]) return EXACT_BACKEND_EN_MAP[text];
  for (const [regex, replacement] of PATTERN_BACKEND_EN) {
    if (regex.test(text)) {
      return typeof replacement === 'function'
        ? text.replace(regex, replacement as (...args: any[]) => string)
        : text.replace(regex, replacement);
    }
  }
  return LABEL_MAP_EN[text] || text;
}
