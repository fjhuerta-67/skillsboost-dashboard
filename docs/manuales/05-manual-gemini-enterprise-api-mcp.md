# Manual 05: Integración con Gemini Enterprise, OpenAPI 3.0, MCP y Protocolo A2A

Bienvenido al **Manual Oficial de Integración Agéntica** de **SkillsBoost Executive & LXP Suite**. Esta guía detalla paso a paso cómo conectar la plataforma como herramienta (*Tool*), servidor **Model Context Protocol (MCP)** o agente remoto **Agent2Agent (A2A)** dentro de **Google Cloud Gemini Enterprise** (anteriormente *Google Agentspace*), **Vertex AI Agent Builder**, **Google Agent Development Kit (ADK)** y **Gemini CLI**.

---

## 1. Arquitectura y Por Qué Conectar Este Servidor (vs. Google Skills API Cruda)

Conectar un agente conversacional directamente contra `https://www.skills.google/api/v2` resulta inviable en tiempo real porque esa API devuelve sábanas transaccionales paginadas de miles de filas que tardan varios minutos en descargarse y desbordan la ventana de contexto del modelo.

Al exponer **SkillsBoost Executive & LXP Suite** como capa intermedia agéntica obtienes cuatro ventajas inmediatas:

1. **Respuestas Sub-Milisegundo Compactadas para LLMs**: El servidor mantiene índices analíticos pre-calculados en memoria respaldados por **BigQuery (`skillsboost_analytics`)**, entregando JSON ejecutivo limpio y resumido (`< 4 KB` por llamada).
2. ** Tres Estándares Oficiales Simultáneos**:
   - **OpenAPI 3.0.3 Tooling (`GET /openapi.json` + `/api/v1/agent/*`)**: Estándar nativo para Actions / Extensions en **Gemini Enterprise** y **Vertex AI Agent Builder**.
   - **Servidor MCP Remoto (`POST /mcp` — Streamable HTTP JSON-RPC 2.0)**: Descubrimiento automático de las 10 herramientas sin escribir código pegamento en **Gemini Enterprise**, **Google ADK (`MCPToolset`)** o **Gemini CLI**.
   - **Protocolo Google A2A (`GET /.well-known/agent.json` + `POST /api/v1/a2a`)**: Permite que un orquestador corporativo delegue preguntas en lenguaje natural al especialista de talento Cloud de la plataforma.
3. **Seguridad Granular por Scopes (`analytics:read` vs. `skills:write`)**: Puedes otorgar llaves de **solo lectura** a agentes ejecutivos generales y reservar el permiso `skills:write` únicamente para agentes administrativos con confirmación humana (*Human-in-the-Loop*).
4. **Cero Exposición de Credenciales Maestras**: El agente de Gemini Enterprise jamás conoce el `SKILLS_SECRET_KEY` del contrato corporativo; opera mediante tokens propios `sbk_...` revocables al instante y auditados con hash `SHA-256`.

---

## 2. Emisión y Gobierno de Llaves de Agente (`sbk_...`)

### Opción A: Creación desde la Consola Web (`#api`)
1. Ingresa al portal web y abre el bloque **Dirección e IA → Pestaña `API & Gemini Enterprise` (`#api`)**.
2. En la tarjeta **Gestión de API Keys para Agentes**:
   - Escribe un nombre descriptivo (ej. `Agente RRHH Gemini Enterprise`).
   - El permiso **`analytics:read`** viene activo por defecto (permite consultar KPIs, equipos, talento, licencias y cumplimiento).
   - Marca la casilla **`skills:write`** **únicamente** si deseas que ese agente pueda crear cohortes en Google Skills, invitar alumnos/activar licencias o generar rutas curriculares con IA.
3. Haz clic en **Generar API Key (`sbk_...`)** y copia el token inmediatamente.
   - **Importante**: Por seguridad criptográfica, la plataforma solo almacena el resumen irreversible `SHA-256` en disco/BigQuery y nunca vuelve a mostrar el secreto completo. Si una llave se compromete, pulsa el ícono de papelera (**Revocar**) para invalidarla en tiempo real sin reiniciar Cloud Run.

### Opción B: Llave Estática Corporativa vía Secret Manager (`AGENT_API_KEY`)
En despliegues gobernados por infraestructura como código (Terraform o Cloud Run), puedes definir la variable de entorno `AGENT_API_KEY` inyectada desde **Google Secret Manager**:
- Si `AGENT_API_KEY` está definida en Cloud Run, el servidor la acepta automáticamente con permisos completos (`analytics:read` y `skills:write`) además de cualquier llave `sbk_...` creada desde la interfaz.

### Formas de Enviar la Llave en Peticiones HTTP
Todos los endpoints agénticos (`/api/v1/agent/*`, `/mcp` y `/api/v1/a2a`) aceptan cualquiera de estos dos encabezados:
```http
Authorization: Bearer sbk_tu_llave_generada_aqui
```
o bien:
```http
X-API-Key: sbk_tu_llave_generada_aqui
```

---

## 3. Paso a Paso: Conectar en Google Cloud Gemini Enterprise vía OpenAPI 3.0

Esta es la ruta recomendada para crear una **Acción / Herramienta Empresarial** gobernada dentro de **Gemini Enterprise** (*Google Cloud Console → Gemini Enterprise / Agentspace*):

### Paso 1: Obtener la Especificación OpenAPI Dinámica
1. En la pestaña **`API & Gemini Enterprise` (`#api`)**, haz clic en **Descargar `openapi.json`** o copia la URL pública de tu instancia:
   ```text
   https://skillsboost-dashboard-xxxx.us-central1.run.app/openapi.json
   ```
   *(El servidor genera automáticamente el campo `servers[0].url` con el dominio exacto de tu servicio Cloud Run).*

### Paso 2: Registrar el Conector / Herramienta OpenAPI en Gemini Enterprise
1. Abre **Google Cloud Console** y navega a **Gemini Enterprise → Agents → Create Agent** (o abre tu agente corporativo existente y entra a **Tools / Actions → Add Tool → OpenAPI**).
2. Asigna el nombre: `SkillsBoost Talent & LXP Connector`.
3. Sube o pega el contenido de `openapi.json` descargado en el Paso 1.
4. En la sección **Authentication** de la herramienta:
   - Selecciona **API Key / Bearer Token** (recomendado guardar el valor en **Secret Manager** cuando el asistente lo solicite).
   - Tipo de ubicación: **Header** → `Authorization` con esquema `Bearer`, pegando tu llave `sbk_...` (o encabezado personalizado `X-API-Key`).
5. **Activar Confirmación Humana (*Human-in-the-Loop*) para Escritura**:
   - Dentro de la lista de operaciones detectadas del esquema OpenAPI, localiza las 3 operaciones mutadoras (`POST`) con permiso `skills:write`:
     - `generate_ai_learning_path` (`POST /api/v1/agent/curricula/generate`)
     - `deploy_cohort_to_google_skills` (`POST /api/v1/agent/cohorts/deploy`)
     - `manage_team_licenses_bulk` (`POST /api/v1/agent/licenses/bulk`)
   - Marca la casilla **"Require user confirmation before execution"** en esas tres acciones. De este modo, Gemini Enterprise mostrará una tarjeta de confirmación al usuario antes de crear una cohorte o modificar licencias reales en Google Skills.

---

## 4. Paso a Paso: Conectar vía Servidor MCP Remoto (`/mcp`)

La plataforma incorpora un servidor **Model Context Protocol (MCP)** nativo sobre **Streamable HTTP (`JSON-RPC 2.0`, especificación `2024-11-05`)** en la ruta `/mcp`. No requiere procesos locales `stdio` ni contenedores auxiliares.

### 4.1 Conexión Directa en Gemini Enterprise (MCP Server Tool)
1. En el constructor de agentes de **Gemini Enterprise**, selecciona **Add Tool → Model Context Protocol (MCP) Server**.
2. Configura:
   - **Transport**: `Streamable HTTP`
   - **Server URL**: `https://skillsboost-dashboard-xxxx.us-central1.run.app/mcp`
   - **Headers**: `Authorization: Bearer sbk_tu_llave_aqui`
3. Al guardar, Gemini Enterprise ejecutará `initialize` y `tools/list`, descubriendo automáticamente las **10 herramientas** con sus descripciones en español y esquemas JSON tipados.

### 4.2 Conexión desde Google Agent Development Kit (Python ADK)
Si desarrollas agentes personalizados con **Google ADK (`google-adk`)** para desplegarlos en **Vertex AI Agent Engine** y publicarlos en Gemini Enterprise:

```python
from google.adk.agents import LlmAgent
from google.adk.tools.mcp_tool.mcp_toolset import MCPToolset, StreamableHTTPConnectionParams

SKILLS_MCP_URL = "https://skillsboost-dashboard-xxxx.us-central1.run.app/mcp"
SKILLS_API_KEY = "sbk_reemplaza_con_tu_llave"

skills_tools = MCPToolset(
    connection_params=StreamableHTTPConnectionParams(
        url=SKILLS_MCP_URL,
        headers={"Authorization": f"Bearer {SKILLS_API_KEY}"},
    )
)

root_agent = LlmAgent(
    model="gemini-2.5-flash",
    name="asesor_talento_cloud",
    instruction=(
        "Eres el Copiloto Ejecutivo de Talento y Certificaciones Google Cloud. "
        "Consulta métricas verificadas con las herramientas MCP de SkillsBoost antes de responder. "
        "Solicita confirmación explícita antes de desplegar cohortes o asignar licencias."
    ),
    tools=[skills_tools],
)
```

### 4.3 Conexión en Gemini CLI (`~/.gemini/settings.json`)
Para usar tus métricas e inscripciones directamente desde la terminal con **Gemini CLI**:

```json
{
  "mcpServers": {
    "skillsboost-lxp": {
      "httpUrl": "https://skillsboost-dashboard-xxxx.us-central1.run.app/mcp",
      "headers": {
        "Authorization": "Bearer sbk_reemplaza_con_tu_llave"
      }
    }
  }
}
```

---

## 5. Integración Multi-Agente vía Protocolo Google A2A

Cuando ya cuentas con un **Agente Orquestador Central** en Gemini Enterprise y prefieres delegar razonamiento completo en lugar de invocar herramientas individuales:

1. **Tarjeta Pública de Descubrimiento (*Agent Card*)**:
   - `GET /.well-known/agent.json` publica las capacidades, habilidades (`skills`), versión y esquemas de autenticación del agente especialista integrado.
2. **Invocación Conversacional (`POST /api/v1/a2a`)**:
   - Cuerpo de entrada aceptado (formato JSON-RPC `message/send` o REST directo):
     ```json
     {
       "message": "¿Qué tres equipos tienen menor adopción este trimestre y quiénes están listos para voucher de certificación?"
     }
     ```
   - El endpoint inyecta el contexto ejecutivo actualizado de BigQuery/memoria, consulta a **Vertex AI Gemini** y devuelve la respuesta analítica estructurada lista para presentarse al usuario final.

---

## 6. Consideraciones cuando Cloud Run Tiene Identity-Aware Proxy (`--iap`) Activo

Si tu servicio `skillsboost-dashboard` en Cloud Run está protegido a nivel perímetro con **Identity-Aware Proxy (`--iap`)**:

1. Las peticiones externas pasan primero por el proxy de identidad de Google Cloud antes de llegar al contenedor Express.
2. **En Gemini Enterprise / Vertex AI Agent Engine**:
   - Autoriza a la **Service Account del Agente** (por ejemplo, el agente de servicio de Discovery Engine / Reasoning Engine de tu proyecto GCP) otorgándole el rol IAM **`IAP-secured Web App User` (`roles/iap.httpsResourceAccessor`)** sobre el servicio Cloud Run `skillsboost-dashboard`:
     ```bash
     gcloud run services add-iam-policy-binding skillsboost-dashboard \
       --project="tu-proyecto-gcp" \
       --region="us-central1" \
       --member="serviceAccount:agente-enterprise@tu-proyecto-gcp.iam.gserviceaccount.com" \
       --role="roles/iap.httpsResourceAccessor"
     ```
   - Configura la herramienta en Gemini Enterprise con autenticación **Service Account / OIDC Token** para atravesar IAP y añade el encabezado `X-API-Key: sbk_...` para el control granular de scopes (`analytics:read` / `skills:write`) dentro de la aplicación.
3. **Nota sobre `APP_AUTH_USER` / Basic Auth**: El servidor exime automáticamente las rutas `/api/v1/*`, `/mcp`, `/openapi.json` y `/.well-known/agent.json` del reto HTTP Basic Auth del navegador, exigiendo en su lugar validación obligatoria de `Agent API Key` (`SHA-256`).

---

## 7. Catálogo de las 10 Herramientas Disponibles y Prompts Recomendados

### Tabla de Referencia de Herramientas (`OpenAPI` + `MCP`)

| Herramienta (`MCP` / `operationId`) | Ruta REST | Scope Requerido | Propósito |
| :--- | :--- | :--- | :--- |
| `get_organization_kpis` | `GET /api/v1/agent/kpis` | `analytics:read` | Diagnóstico ejecutivo consolidado: horas, aprobación, licencias sin uso, brechas y OKRs. |
| `list_teams_and_benchmarks` | `GET /api/v1/agent/teams` | `analytics:read` | Desempeño comparativo, horas promedio e índice de eficiencia (`0-100`) por equipo. |
| `search_cloud_talent_and_vouchers` | `GET /api/v1/agent/talent` | `analytics:read` | Localiza especialistas internos (*Cloud Champions*) por tecnología y candidatos a voucher. |
| `get_member_learning_profile` | `GET /api/v1/agent/members/{email}` | `analytics:read` | Expediente individual completo y elegibilidad de certificación por correo. |
| `get_curriculum_cohort_compliance` | `GET /api/v1/agent/compliance` | `analytics:read` | Cumplimiento porcentual automático de rutas curriculares y avance por cohorte. |
| `query_learning_activities` | `GET /api/v1/agent/activities` | `analytics:read` | Bitácora filtrada de actividades recientes con *deep-links* directos a Google Skills. |
| `ask_skills_intelligence_advisor` | `POST /api/v1/agent/ask` | `analytics:read` | Consulta abierta en lenguaje natural al Asesor de Talento Cloud con contexto en vivo. |
| `generate_ai_learning_path` | `POST /api/v1/agent/curricula/generate` | `skills:write` | Diseña y guarda un plan curricular semanal con IA sobre el catálogo oficial. |
| `deploy_cohort_to_google_skills` | `POST /api/v1/agent/cohorts/deploy` | `skills:write` | Crea/actualiza cohorte en Google Skills con *deep-links*, inscribe correos y activa licencias. |
| `manage_team_licenses_bulk` | `POST /api/v1/agent/licenses/bulk` | `skills:write` | Activa (`assign`) o libera (`remove`) licencias en bloque para correos de un equipo. |

### Plantilla Recomendada de System Instructions para tu Agente en Gemini Enterprise

```text
Eres el Asesor Corporativo de Aprendizaje Cloud y Gestión de Talento conectado a SkillsBoost Executive & LXP Suite.
Reglas operativas:
1. Siempre fundamenta tus cifras ejecutivas invocando primero `get_organization_kpis`, `list_teams_and_benchmarks` o `get_curriculum_cohort_compliance`. Nunca inventes métricas ni nombres de cursos.
2. Cuando te pidan expertos internos para un proyecto o candidatos listos para examen de certificación, utiliza `search_cloud_talent_and_vouchers`.
3. Cuando te pidan auditar laboratorios recientes o enlaces de estudio, consulta `query_learning_activities`.
4. Antes de ejecutar acciones de escritura (`deploy_cohort_to_google_skills`, `manage_team_licenses_bulk` o `generate_ai_learning_path`), resume exactamente el nombre de la cohorte, la lista de correos y la cantidad de licencias involucradas y solicita confirmación explícita del usuario.
```

### Ejemplos de Prompts Ejecutivos Listos para Probar en Gemini Enterprise
- **Diagnóstico Directivo**: *"Dame un resumen ejecutivo del ROI actual de nuestras licencias de Google Skills, qué tres equipos van liderando y cuántas licencias podemos recuperar hoy mismo."*
- **Búsqueda de Especialistas**: *"Necesitamos armar una célula urgente con expertos internos en Kubernetes y Cloud Security. ¿Quiénes tienen laboratorios verificados aprobados y cuántas horas acumulan?"*
- **Auditoría de Cumplimiento**: *"Revisa el avance de nuestras rutas curriculares asignadas e indícame qué módulos tienen menor completitud para reforzar esta semana."*
- **Aprovisionamiento Automatizado (*con `skills:write`*)**: *"Despliega la cohorte `Cohorte Ingeniería de Datos Q3` en Google Skills inscribiendo a `ana.garcia@tu-organizacion.com` y `carlos.ruiz@tu-organizacion.com` con licencia activa."*
