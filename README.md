# SkillsBoost Analytics & LXP Suite — Google Skills for Organizations (v1.3)

Plataforma integral de código abierto para analítica ejecutiva, gestión de licencias (ROI), operación administrativa bidireccional compatible con **Google Skills for Organizations API v2** y conectores agénticos para **Google Cloud Gemini Enterprise (`OpenAPI 3.0`, `MCP` y `A2A`)**, diseñada para operar tanto en **Modo Local** como en arquitectura empresarial **Google Cloud Run + BigQuery Data Warehouse + Vertex AI (Gemini)**.

> **Aviso de Código Abierto:** Este repositorio es una plantilla independiente y de código abierto (*Open Source*, bajo licencia Apache-2.0) que consume la API pública de Google Skills for Organizations v2. No es un producto oficial soportado por Google.

---

## Arquitectura Cloud-Native en Google Cloud

La solución implementa una arquitectura híbrida de alto desempeño gobernada por **Terraform**:

1. **Google BigQuery (`skillsboost_analytics`)**: Fuente oficial de verdad (*Source of Truth*) con 8 tablas particionadas mensualmente y clusterizadas, deduplicación incremental idempotente (`MERGE`), historial de instantáneas de licencias y **4 vistas SQL listas para conectar a Looker Studio o Connected Sheets**.
2. **Google Cloud Run (Web Service + Gateway Agéntico)**: Servidor Express + SPA React 19 con **18 módulos interactivos**, contrato dinámico **OpenAPI 3.0.3 (`/openapi.json`)**, servidor **Model Context Protocol remoto (`POST /mcp`)** y **Agent2Agent (`/.well-known/agent.json`)**. Hidrata índices en memoria desde BigQuery al iniciar para entregar tiempos de respuesta sub-milisegundo.
3. **Cloud Run Job + Cloud Scheduler**: Worker desatendido que ejecuta sincronizaciones nocturnas de larga duración (hasta 60 min para organizaciones empresariales de 500+ licencias) sin afectar al portal web y notifica el refresco automático de caché.
4. **Vertex AI / Gemini + Secret Manager**: Generación de rutas curriculares semanales, diagnósticos individuales de certificación, campañas de activación (*nudges*), informes ejecutivos mensuales y chat conversacional autenticado mediante Service Account (ADC) sin exponer llaves en el navegador.

---

## Mapa de los 18 Módulos de la Plataforma

| Bloque | Módulo | Propósito Principal |
| :--- | :--- | :--- |
| **Analítica** | **1. Panel General (`#overall`)** | KPIs globales, horas de estudio, Skill Badges, top colaboradores y evolución temporal. |
| **Analítica** | **2. Seguimiento de Actividades (`#tracking`)** | Bitácora transaccional filtrable de cursos/labs, tendencias de 14 días y auditoría de cumplimiento por ruta curricular. |
| **Analítica** | **3. Adopción y Licencias (`#adoption`)** | Embudo de activación del contrato anual vs. histórico, asientos sin uso y riesgo de abandono (+30 días). |
| **Analítica** | **4. Equipos y Perfiles (`#teams`)** | Métricas por gerencia/equipo, expediente individual y evaluación de elegibilidad con IA. |
| **Analítica** | **5. Comparador Ejecutivo (`#benchmarking`)** | Ranking de eficiencia compuesta (`0-100`) entre equipos y detección de laboratorios con alta fricción. |
| **Analítica** | **6. Matriz de Habilidades (`#matrix`)** | Mapa de calor Equipo × 6 dominios Cloud y detección automática de brechas críticas. |
| **Analítica** | **7. Hábitos y Horarios (`#pulse`)** | Distribución de estudio en horario laboral vs. extra-laboral y fines de semana (*Learning Pulse*). |
| **Talento y Acción** | **8. Certificaciones (`#certifications`)** | Seguimiento de rutas oficiales y priorización de candidatos *Listos para Voucher*. |
| **Talento y Acción** | **9. Rutas con IA (`#curriculum`)** | Diseñador de planes semanales con IA, empuje automático de cohortes a Google Skills y paquetes *Deep-Link*. |
| **Talento y Acción** | **10. Admin Google Skills (`#admin`)** | Creación de equipos oficiales, edición de descripción, inscripción masiva y activación/revocación de licencias en bloque. |
| **Talento y Acción** | **11. Buscador de Talento (`#talent`)** | Directorio interno de especialistas verificados (*Champion Oro, Plata y Bronce*). |
| **Talento y Acción** | **12. Campañas de Activación (`#campaigns`)** | Segmentación inteligente y redacción con IA de mensajes para Correo o Google Chat. |
| **Talento y Acción** | **13. Liga XP y Logros (`#gamification`)** | Gamificación corporativa, Salón de la Fama, puntos XP e insignias por equipo e individuo. |
| **Talento y Acción** | **14. Catálogo (`#catalog`)** | Explorador filtrable del catálogo oficial de cursos, laboratorios, rutas y exámenes. |
| **Dirección e IA** | **15. Simulador Financiero (`#finance`)** | Modelado interactivo de retorno de inversión, reasignación de licencias y presupuesto de vouchers. |
| **Dirección e IA** | **16. OKRs y Reportes (`#goals`)** | Metas trimestrales por equipo, informe ejecutivo mensual con IA y exportación CSV para Excel. |
| **Dirección e IA** | **17. Chat de Inteligencia (`#ai`)** | Consultor conversacional conectado en vivo a todas las métricas de la organización. |
| **Dirección e IA** | **18. API & Gemini Enterprise (`#api`)** | Gestión de llaves `sbk_...` (`SHA-256`), especificación OpenAPI 3.0, servidor MCP (`/mcp`), tarjeta A2A y Playground en vivo. |

---

## Inicio Rápido

### 1. Ejecución en Modo Local (Desarrollo o Demo Instantánea)

```bash
npm install
cp .env.example .env
npm run dev
```

Abre `http://localhost:3000`. Si aún no configuras claves de Google Skills API v2, la aplicación inicia automáticamente con un conjunto rico de **Datos de Demostración**.

### 2. Despliegue Guiado en Google Cloud (Terraform Interactivo)

Para montar toda la infraestructura en GCP (**BigQuery + Cloud Run + Cloud Run Sync Job + Cloud Scheduler + Secret Manager + Artifact Registry**) mediante un asistente paso a paso en español:

```bash
npm run deploy:wizard
```

Para simular y previsualizar el archivo `terraform/terraform.tfvars` sin tocar recursos en la nube:

```bash
npm run deploy:wizard -- --dry-run
```

### 3. Comandos de Portabilidad y Migración con BigQuery

```bash
# Verificar integridad y limpieza de secretos del almacén local
npm run data:verify

# Crear/verificar Dataset, 8 tablas particionadas y 4 vistas BI en BigQuery
GCP_PROJECT_ID="tu-proyecto" npm run data:init-bq

# Migrar datos locales (.data/store.json) hacia BigQuery Data Warehouse
GCP_PROJECT_ID="tu-proyecto" npm run data:push-bq

# Descargar datos desde BigQuery hacia entorno local (.data/store.json)
GCP_PROJECT_ID="tu-proyecto" npm run data:pull-bq
```

---

## Biblioteca Oficial de Manuales

Toda la documentación operativa se encuentra en `docs/manuales/` y también está integrada dentro del botón **"Manuales"** en la barra superior de la aplicación web:

1. **01 • Manual de Usuario Ejecutivo y LXP** (`docs/manuales/01-manual-usuario-ejecutivo-y-lxp.md`): Guía funcional completa de los 18 módulos, casos de uso directivos y glosario de fórmulas.
2. **02 • Manual de Administración y Operación en Cloud Run** (`docs/manuales/02-manual-administrador-y-operacion-cloud.md`): Gestión de claves API, Secret Manager, seguridad IAM/IAP/Basic Auth, Cloud Run Jobs y resolución de problemas.
3. **03 • Diccionario de Datos BigQuery y Guía Looker Studio** (`docs/manuales/03-manual-datos-bigquery-y-looker.md`): Esquema detallado de las 8 tablas, las 4 vistas BI, consultas SQL optimizadas y conexión con Looker Studio.
4. **04 • Manual de Terraform Interactivo e IaC** (`docs/manuales/04-manual-terraform-interactivo.md`): Guía paso a paso del instalador interactivo, variables de Terraform, integración CI/CD y mantenimiento.
5. **05 • Integración con Gemini Enterprise, OpenAPI, MCP y A2A** (`docs/manuales/05-manual-gemini-enterprise-api-mcp.md`): Guía paso a paso para conectar la plataforma en agentes de Google Cloud Gemini Enterprise, Vertex AI Agent Builder, Google ADK y Gemini CLI.
