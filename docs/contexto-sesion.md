# Contexto del proyecto para un agente nuevo

Resumen de la sesión con el agente de IA (GitHub Copilot en VS Code) que construyó este repositorio. Sirve para continuar el trabajo en una sesión nueva sin perder las decisiones tomadas. Pásale este fichero al agente al empezar: *"Lee docs/contexto-sesion.md antes de nada"*.

## Qué es

- **Webcast:** "IA + GitHub Actions: automatiza todo tu repositorio en vivo" (30 min, 100 % demo).
- **Idea central:** la presentación **es la demo**. Es una web que se despliega sola desde este repo, y cada evento (push, PR, label, comentario, issue) dispara un workflow que se enseña en directo.
- **Making-of:** la web, los workflows, los tests y el guion los construyó un agente de IA. Cómo se hizo forma parte de la charla (bloque `making-of`).
- **Repo:** <https://github.com/johnanderpalma/live-demo-ia-github-actions> (público, personal).
- **Web:** <https://johnanderpalma.github.io/live-demo-ia-github-actions/> (GitHub Pages, ya desplegada y funcionando).
- **Autor de los commits:** `John Ander Palma Fraga <johander11@gmail.com>`, configurado en `git config --local`.

## Decisiones tomadas (no reabrir sin motivo)

| Tema | Decisión |
| --- | --- |
| Stack | Astro + Tailwind v4 + TypeScript estricto, salida estática en `src/`. TypeScript 5.9: `@astrojs/check` no admite la 7, así que Dependabot ignora las mayores de TypeScript. |
| Estilo | Oscuro retro-terminal inspirado en OpenCode, estética neo-noir. Fuente JetBrains Mono de la release oficial (OFL) en `src/src/assets/fonts/`; la de `@fontsource` no traía los caracteres de caja ┌─│█. |
| Mascota | **Replicante**, original en pixel-art, generada como SVG en `Replicante.astro`, con estados `boot`, `idle`, `run`, `waiting`, `deploy`, `success`, `failure`, `thinking`, `wave`, `shutdown` y `dance`. Nada de Mona/Octocat (lo prohíbe el brand toolkit de GitHub) ni de personajes, caras, logos o citas de Blade Runner. |
| Despliegue | GitHub Pages con OIDC propio (`pages: write` + `id-token: write` solo en el job de deploy) y entorno `github-pages` con aprobación del ponente. Sin Azure. |
| Previews por PR | Eliminadas. El label `run-e2e` o el comentario `/e2e` lanzan los tests extra (Playwright + Lighthouse). |
| `iac/` | **Plantilla opcional de Azure**, sin uso: Bicep con AVM (Static Web App + Storage), bootstrap OIDC y workflows de referencia en `iac/workflows/`, desactivados. Todo parametrizado, sin IDs. |
| Live Wall | Lee la **API pública de GitHub** (issues con label `webcast` y comentarios) con ETag, una sola consulta compartida y freno automático. Token opcional de solo lectura en el modo ponente, guardado solo en `localStorage`. `?livewall=demo` simula al público. |
| Público | Repo público: participa cualquiera con cuenta de GitHub. Comandos de lista cerrada: `/hola`, `/label <tema>` (solo el autor), `/vota a\|b\|c` (solo en la issue `poll`). Interruptor: variable `AUDIENCE_ENABLED`. |
| Agentic Workflows | Quitados (no hay Copilot en la cuenta personal para el agente). Solo se cuentan en el making-of. |
| Ponentes | Uno solo, que aprueba: *prevent self-review* desactivado y 0 aprobaciones en las PR. Para dos ponentes: `scripts/github-setup.ps1 -SecondReviewer <login>`. |
| Voluntario | Colaborador temporal con Write: `github-setup.ps1 -Volunteer <login>` y `-RemoveVolunteer <login>`. |
| Historial | El repo se publicó con **un único commit limpio** para no exponer datos de la versión inicial. No reintroducir historial antiguo. |
| Textos | Contenido en español; código, nombres y comentarios en inglés. "Webcast" a secas; dirigido a desarrolladores y equipos DevOps. |

## Estructura

| Ruta | Contenido |
| --- | --- |
| `src/src/jobs/01..08-*.astro` | Slides agrupadas por "job" (boot, on-event, deploy, pr-control, triage, making-of, harden, exit). 18 slides. |
| `src/src/scripts/deck.ts` | Motor de la presentación: teclado, hash `#/n/paso`, vista general (`O`), modo ponente (`S`), pantalla completa (`F`), modo streaming (`M`) y código Konami. |
| `src/src/scripts/livewall.ts` | Cliente del Live Wall; `toEvents()` es puro y tiene test. |
| `src/src/lib/snippet.ts` | Extrae fragmentos **reales** de los workflows para las slides; si un marcador desaparece, el build falla. |
| `src/src/data/webcast.ts` | Datos del evento (fecha y registro siguen con TODO). |
| `src/tests/e2e/` | Playwright (navegación, Konami, playground, Live Wall) y test unitario de `toEvents`. |
| `.github/workflows/` | `_build-site`, `ci`, `cd-production`, `pr-extra-tests`, `chatops`, `audience-commands`, `issue-triage`, `labels-sync`, `webcast-reset`. |
| `scripts/github-setup.ps1` | Configuración idempotente de GitHub (Pages, entorno, ruleset, token en solo lectura, labels, voluntario). |
| `docs/guion-presentacion.md` | Guion slide a slide con argumentario. |

## Configuración de GitHub (ya aplicada)

- Pages con "GitHub Actions" como origen; `GITHUB_TOKEN` en solo lectura por defecto.
- Entorno `github-pages`: revisor `johnanderpalma`, solo desde `main`.
- Ruleset `main-protection`: PR obligatoria y checks obligatorios `site / Build deck`, `workflows` e `iac`. **No se puede hacer push directo a `main`: todo va por PR.**
- Variable `AUDIENCE_ENABLED=false` (ponerla a `true` antes del webcast).

## Cómo trabajar

```powershell
cd src
npm ci
npm run dev        # http://localhost:4321/live-demo-ia-github-actions/
npm run check
npm run build
npx playwright test
```

Las rutas usan `base: '/live-demo-ia-github-actions/'`. Para rutas de ficheros públicos usa `withBase()` de `src/src/lib/paths.ts`.

Antes de abrir una PR, valida en local:

- `astro check`, build y Playwright.
- actionlint y zizmor (`zizmor --offline --min-severity medium .github/`).
- `az bicep lint` si tocas `iac/`.
- Revisa las slides en capturas a 1920×1080: el lienzo es fijo y se escala.

Reglas de los workflows:

- Acciones fijadas por SHA completo con comentario `# vX.Y.Z`, `permissions` mínimos por job y `persist-credentials: false`.
- Datos del evento siempre vía `env:`, nunca `${{ github.event.* }}` dentro de `run:`.
- El código de las PR solo se ejecuta en el build reutilizable, sin credenciales.

## Pendiente

- [ ] Rellenar fecha y enlace de registro en `src/src/data/webcast.ts`.
- [ ] Preparar las PRs de demo `demo/slide` (cambio visible en una slide) y `demo/e2e` (para el voluntario), con el CI en verde.
- [ ] Grabar vídeos de respaldo de cada demo y enlazarlos en las notas del ponente.
- [ ] Ensayo completo con varias cuentas (abrir issue, `/hola`, `/label`, `/vota`) para ver el Live Wall con la API real.
- [ ] Borrar la carpeta local antigua del proyecto cuando ya no se use la sesión original.
