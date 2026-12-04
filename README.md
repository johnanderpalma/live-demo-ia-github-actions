# IA + GitHub Actions: automatiza todo tu repositorio en vivo

Repositorio de un webcast en el que **la presentación es la demo**: una web estática con estética retro-terminal y una mascota propia, *Replicante*. Se publica en GitHub Pages desde los workflows de este mismo repositorio. Cada push, PR, label, comentario o issue dispara un workflow que se enseña en directo.

Toda la presentación (web, workflows, tests y guion) se construyó junto a un **agente de IA**. Cómo se hizo forma parte de la charla.

**Web:** <https://johnanderpalma.github.io/live-demo-ia-github-actions/>

## Descripción del webcast

> **IA + GitHub Actions: automatiza todo tu repositorio en vivo**
>
> Cada push, cada pull request, cada label, cada comentario y cada issue es un evento… y cada evento puede lanzar un workflow. En este webcast de 30 minutos, 100 % demo en vivo, la propia presentación es la aplicación: verás cómo se despliega en **GitHub Pages** con un pipeline CI/CD sin secretos (OIDC) y con aprobación por entorno.
>
> Y no solo mirarás: **abrirás issues y escribirás comandos en directo** para ver cómo el repositorio reacciona en tiempo real.
>
> - Labels que lanzan tests adicionales en una PR.
> - Comandos escritos en los comentarios que ejecutan workflows, etiquetan o votan.
> - Issues que se clasifican solas al abrirse.
> - El *making-of*: cómo un agente de IA planificó, construyó y verificó esta presentación, y qué decidió el humano.
>
> Cerraremos con las claves para que todo esto sea seguro: permisos mínimos, acciones fijadas por SHA, OIDC, entornos protegidos y lo que nos enseñaron ataques reales a la cadena de suministro de GitHub Actions.
>
> **Dirigido a:** desarrolladores y equipos DevOps. Para participar solo necesitas una cuenta de GitHub.

## Arquitectura

```mermaid
flowchart LR
  subgraph GitHub["GitHub · johnanderpalma/live-demo-ia-github-actions"]
    E["Eventos: push · pull_request · labeled<br/>issues · issue_comment · dispatch"] --> W[".github/workflows"]
    W -- "OIDC + aprobación (github-pages)" --> P["GitHub Pages"]
    API["API pública de GitHub<br/>issues y comentarios"]
  end
  P -- "la presentación lee" --> API
```

No hay backend ni secretos. El Live Wall de la presentación lee directamente la API pública de GitHub.

## Estructura

| Ruta | Contenido |
| --- | --- |
| [`src/`](src) | Presentación (Astro + Tailwind v4 + JetBrains Mono). Las slides muestran fragmentos **reales** de los workflows. |
| [`.github/workflows/`](.github/workflows) | Workflows de la demo (ver tabla). |
| [`scripts/`](scripts) | `github-setup.ps1` (Pages, entorno, ruleset, labels y voluntario) y `rename-folder.ps1`. |
| [`iac/`](iac) | **Plantilla opcional de Azure**, sin uso en el despliegue actual. Ver [`iac/README.md`](iac/README.md). |
| [`docs/guion-presentacion.md`](docs/guion-presentacion.md) | Guion slide a slide con argumentario. |
| [`docs/contexto-sesion.md`](docs/contexto-sesion.md) | Decisiones, estado y pendientes para continuar con un agente de IA. |

## Workflows

| Workflow | Evento | Qué demuestra |
| --- | --- | --- |
| `_build-site.yml` | `workflow_call` | Build reutilizable sin credenciales; falla si el sitio contiene GUIDs. |
| `ci.yml` | `pull_request` | Build, `astro check`, actionlint + zizmor y lint de la plantilla Bicep. Checks obligatorios. |
| `cd-production.yml` | `push` a `main` (`src/**`) | Despliegue a GitHub Pages con OIDC y aprobación del entorno `github-pages`. |
| `pr-extra-tests.yml` | label `run-e2e` / `workflow_dispatch` | Playwright + Lighthouse CI bajo demanda. |
| `chatops.yml` | `issue_comment` en PR | `/e2e` (requiere permiso de escritura, comprobado con la API). |
| `audience-commands.yml` | `issue_comment` en issues | `/hola`, `/label <tema>` y `/vota a\|b\|c` para el público. |
| `issue-triage.yml` | `issues` | Clasificación por reglas. |
| `labels-sync.yml` | `push` (`.github/labels.yml`) | Labels como código. |
| `webcast-reset.yml` | `workflow_dispatch` | `prepare` (crea la encuesta) y `cleanup` (cierra las issues del público). |

## Puesta en marcha

Requisitos: GitHub CLI (`gh`), PowerShell 7 y Node.js 22+.

```powershell
./scripts/github-setup.ps1 -WhatIf   # revisa
./scripts/github-setup.ps1           # aplica
```

El script:

- Activa GitHub Pages con "GitHub Actions" como origen.
- Deja el `GITHUB_TOKEN` en solo lectura por defecto.
- Crea el entorno `github-pages` con tu aprobación y solo desde `main`.
- Protege `main` con un ruleset (PR obligatoria y checks).
- Crea la variable `AUDIENCE_ENABLED` y los labels.

Con un solo ponente apruebas tú (*prevent self-review* desactivado y 0 aprobaciones en PR). Con dos ponentes, añade `-SecondReviewer <login>`.

Después, lanza `cd-production` (o haz push a `main`) y aprueba el despliegue.

## Presentar

- **Teclas:**
  - `→`/espacio/PageDown avanza; `←`/PageUp retrocede.
  - `O`: vista general · `F`: pantalla completa · `M`: modo streaming (menos efectos) · `?`: ayuda.
  - `S`: modo ponente, con notas, cronómetro y el token opcional del Live Wall.
- **Live Wall:**
  - Lee la API pública de GitHub: 60 peticiones/hora por IP sin autenticar; las respuestas sin cambios (304) no gastan cuota.
  - Si hace falta más, pega en el modo ponente un token de GitHub **de solo lectura**. Se guarda solo en ese navegador y nunca en el repo.
- **Ensayo sin red:** `npm run dev` y abre `http://localhost:4321/live-demo-ia-github-actions/?livewall=demo`.
- **Barra inferior:** entorno, rama@commit y run que desplegó la versión que se está viendo.

El guion completo, slide a slide y con argumentario, está en [docs/guion-presentacion.md](docs/guion-presentacion.md).

### Antes de empezar

1. Rellena fecha y enlace en [`src/src/data/webcast.ts`](src/src/data/webcast.ts).
2. Prepara las PRs de demo con el CI en verde:
   - `demo/slide`: un cambio visible en una slide.
   - `demo/e2e`: la PR que usará el voluntario.
3. `gh workflow run webcast-reset.yml -f mode=prepare` crea la issue de la encuesta.
4. `gh variable set AUDIENCE_ENABLED --body true` activa la participación.
5. Voluntario: `./scripts/github-setup.ps1 -Volunteer <login>`. Tiene que aceptar la invitación.
6. Plan B: graba antes cada demo y enlaza los vídeos en las notas del ponente.

### Después del webcast

1. `gh workflow run webcast-reset.yml -f mode=cleanup` cierra las issues del público.
2. `gh variable set AUDIENCE_ENABLED --body false`.
3. `./scripts/github-setup.ps1 -RemoveVolunteer <login>`.

## Participación del público

El repositorio es público: cualquiera con cuenta de GitHub puede participar, sin permisos extra.

| Acción | Quién | Qué pasa |
| --- | --- | --- |
| Abrir issue con el formulario | Cualquiera | Triage por reglas y aparece en el Live Wall. |
| `/hola` | Cualquiera, en issues del webcast | Replicante responde. |
| `/label <tema>` | El autor de la issue | Añade `tema:<tema>` si existe. |
| `/vota a\|b\|c` | Cualquiera, en la issue de encuesta | Voto en directo. |
| `/e2e` en PR | Permiso de escritura (API) | Tests extra. |

Interruptor para apagar la participación en directo: la variable `AUDIENCE_ENABLED`.

## Privacidad y seguridad

- **Sin secretos:** el despliegue usa el OIDC de GitHub Pages.
- **Acciones fijadas por SHA** y actualizadas por Dependabot. Permisos mínimos por job y `GITHUB_TOKEN` en solo lectura por defecto.
- **CSP** y `noindex` declarados con `<meta>`, porque GitHub Pages no permite cabeceras propias. El build falla si detecta GUIDs en el sitio.
- **Live Wall:** solo muestra usuario de GitHub, acción, label o voto y hora, y lee únicamente datos públicos del repositorio.

## Desarrollo local

```powershell
cd src
npm ci
npm run dev        # http://localhost:4321/live-demo-ia-github-actions/
npm run check      # tipos
npm run build
npm run test:e2e   # Playwright
```

Para un dominio propio, compila con `BASE_PATH=/`.

## Créditos

- **Replicante** es una mascota original en pixel-art. Toma solo la estética neo-noir y cyberpunk; no usa personajes, caras, logotipos ni diálogos de ninguna película, ni el artwork o las mascotas de GitHub.
- La tipografía [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono) se distribuye con licencia SIL OFL 1.1 ([`src/public/fonts/OFL.txt`](src/public/fonts/OFL.txt)).
- Código bajo [licencia MIT](LICENSE) · © 2026 John Ander Palma Fraga.

