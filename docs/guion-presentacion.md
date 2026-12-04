# Guion y argumentario de la presentación

Guía slide a slide del webcast **IA + GitHub Actions: automatiza todo tu repositorio en vivo**: qué se ve, qué decir y qué hacer. Los textos en cita son propuestas para leer o adaptar.

La barra de jobs de arriba marca el bloque y los minutos objetivo, y se va poniendo en verde (✓) conforme avanzas. Replicante, la mascota de abajo a la derecha, cambia de pose en cada slide.

## Índice

| Job | Minutos | Slides |
| --- | --- | --- |
| `boot` | 0-2 | [1. Portada](#1-portada) · [2. Participa](#2-participa) |
| `on-event` | 2-5 | [3. Todo es un evento](#3-todo-es-un-evento) · [4. Live Wall](#4-live-wall) |
| `deploy` | 5-11 | [5. OIDC](#5-oidc-cero-secretos) · [6. Un build](#6-un-build-muchos-destinos) · [7. DEMO 1](#7-demo-1--cambiar-esta-slide) |
| `pr-control` | 11-16 | [8. Panel de control](#8-la-pr-como-panel-de-control) · [9. ChatOps](#9-chatops-seguro) · [10. DEMO 2](#10-demo-2--el-voluntario) |
| `triage` | 16-19 | [11. Triage por reglas](#11-triage-por-reglas) · [12. DEMO 3](#12-demo-3--vota) |
| `making-of` | 19-24 | [13. Making-of](#13-making-of-la-hizo-un-agente) · [14. El agente propone](#14-el-agente-propone-yo-decido) |
| `harden` | 24-28 | [15. Ataques](#15-lo-que-nos-enseñaron-los-ataques) · [16. Test de empatía](#16-test-de-empatía-para-workflows) |
| `exit` | 28-30 | [17. Resultados](#17-resultados) · [18. exit 0](#18-exit-0) |

## Job 1 · `boot` (min 0-2)

### 1. Portada

**Qué se ve:** "ACTIONS" en letras de bloques con degradado neón, el título "IA + GitHub Actions", un terminal con el entorno y el commit de este despliegue, y la caja del ponente. Replicante se enciende.

**Argumentario:**

> "Bienvenidos. Fijaos en la barra de abajo: dice en qué entorno estáis, qué commit veis y qué run de GitHub Actions publicó esta presentación. No es un PowerPoint: es una web que se despliega sola desde un repositorio. Y os adelanto el final: la ha construido un agente de IA conmigo, y os enseñaré cómo."

**Clave:** dos ideas fuerza desde el primer segundo: **la presentación es la demo** y **la hizo una IA**.

### 2. Participa

**Qué se ve:** el QR que abre una issue con el formulario del webcast y los pasos: abrir issue, `/hola`, `/label <tema>`. Requisito: solo una cuenta de GitHub.

**Argumentario:**

> "Sacad el móvil. Escanead el QR y abrid una issue con vuestra pregunta, o con lo que os gustaría automatizar. Luego comentad `/hola`. No necesitáis ningún permiso: con una cuenta de GitHub basta. Mientras sigo hablando, un workflow clasificará vuestras issues."

**Acción:** pega en el chat el enlace que está en las notas del ponente (`S`). No esperes a que todos terminen; el triage ocurre solo.

## Job 2 · `on-event` (min 2-5)

### 3. Todo es un evento

**Qué se ve:** el *event playground*, con los eventos a la izquierda y los 9 workflows del repo a la derecha. Al pulsar un evento viaja un "paquete" y se iluminan los workflows que dispara, con su bloque `on:`.

**Argumentario:**

> "La mayoría usamos Actions para compilar y desplegar: `push` y `pull_request`. Pero GitHub emite eventos para casi todo: cuando pones un label, comentas, abres una issue, a una hora concreta o cuando alguien pulsa un botón. Cada workflow de este repo escucha algo distinto."

**Acción:** pulsa `issues` e `issue_comment` ("estos son los que estáis disparando vosotros ahora mismo"). Remata con `workflow_call` (reutilizar) y `workflow_dispatch` (manual, o lanzado por otro workflow). Menciona `schedule` (cron) aunque aquí no se use.

### 4. Live Wall

**Qué se ve:** contadores de participantes, issues y comandos, el feed en directo con avatares, el gráfico de votos y los labels. Replicante saluda con cada evento.

**Argumentario:**

> "Esto sois vosotros. La web lee directamente la API pública de GitHub: las issues del webcast y sus comentarios. No hay backend, ni base de datos, ni secretos. Si GitHub lo muestra, la presentación también."

**Acción:** pide un `/hola` en voz alta para que se vea reaccionar. Si se agota la cuota anónima (60 peticiones/hora por IP), pega un token de solo lectura en el modo ponente. Sin red: `?livewall=demo`.

## Job 3 · `deploy` (min 5-11)

### 5. OIDC: cero secretos

**Qué se ve:** a la izquierda, el diagrama job → token OIDC → GitHub Pages. A la derecha, el YAML real de `cd-production.yml`, que se ilumina en 3 pasos; al final aparece "0 secretos".

**Argumentario (por pasos):**

1. "`environment: github-pages` tiene revisores obligatorios: el pipeline se para y espera a un humano."
2. "`pages: write` e `id-token: write`, y solo en este job. Es el permiso para pedir a GitHub un token que dura minutos, firmado y ligado a este repo y a este entorno."
3. "`deploy-pages` publica con ese token. Ni contraseñas ni claves que rotar. Y el mismo mecanismo sirve para Azure, AWS o GCP."

### 6. Un build, muchos destinos

**Qué se ve:** el diagrama `_build-site.yml` → ci / cd-production / pr-extra-tests, el `uses:` real de `ci.yml` y la caja "regla de oro".

**Argumentario:**

> "Un único workflow reutilizable compila la web, y lo usan tres workflows distintos. Endurecemos en un solo sitio. Y la regla de oro: el código de una PR solo se ejecuta aquí, sin OIDC ni permisos de escritura. El job que despliega no ejecuta código: recibe el artefacto ya construido."

### 7. DEMO 1 · cambiar esta slide

**Qué se ve:** un terminal con merge → build ✓ → esperando revisión → publicado. Replicante "flota", desplegando.

**Argumentario:**

> "Esta PR cambia una línea de esta presentación. El CI ya está en verde. Merge… `cd-production` espera a `github-pages`… apruebo… Recargad: ha cambiado la slide **y** el número de run de la barra de abajo."

**Acción:** PR `demo/slide`. Pages tarda alrededor de un minuto en publicar tras aprobar; rellena ese tiempo con la slide siguiente y vuelve para recargar.

## Job 4 · `pr-control` (min 11-16)

### 8. La PR como panel de control

**Qué se ve:** 3 tarjetas: label `run-e2e` → `pr-extra-tests.yml`; `/e2e` → `chatops.yml`; `/hola` · `/label` · `/vota` → `audience-commands.yml`. Debajo, el bloque `on:` real.

**Argumentario:**

> "Una PR no es solo para revisar código: es un panel de control. Un label lanza tests pesados solo cuando alguien los pide, así el CI normal sigue siendo rápido. Un comentario hace lo mismo. Y vosotros, con vuestros comentarios, estáis usando la misma idea."

**Dato curioso (está en las notas):** las acciones hechas con `GITHUB_TOKEN` no disparan workflows, salvo `workflow_dispatch`. Por eso ChatOps lanza los workflows explícitamente.

### 9. ChatOps seguro

**Qué se ve:** el código real de `chatops.yml` (comprobación de permisos y dispatch) y la checklist.

**Argumentario:**

> "Cualquiera puede escribir `/e2e`. La pregunta es: ¿quién eres y qué puedes hacer? Comprobamos el permiso real contra la API. El texto se interpreta en JavaScript, nunca se pega en un comando de shell: así evitamos la inyección de comandos. Y siempre lanzamos el workflow desde `main`, el código revisado."

### 10. DEMO 2 · el voluntario

**Qué se ve:** un terminal en el que el voluntario pone `run-e2e` → tests, comenta `/e2e` → relanzado, y lanza producción → espera al ponente.

**Argumentario:**

> "He invitado a [voluntario] como colaborador con permiso de escritura. Pone el label `run-e2e`… Playwright y Lighthouse en marcha. Comenta `/e2e`… se relanzan. ¿Y si intenta publicar en producción? Puede lanzarlo… pero se queda esperando mi aprobación. Separación de funciones, en directo."

**Acción:** antes, `./scripts/github-setup.ps1 -Volunteer <login>` (tiene que aceptar la invitación); después, `-RemoveVolunteer`.

## Job 5 · `triage` (min 16-19)

### 11. Triage por reglas

**Qué se ve:** las reglas reales de `issue-triage.yml` y tres ideas que aparecen por pasos.

**Argumentario:**

> "Vuestras issues ya tienen `triage:rules` y sus temas. Reglas de toda la vida: rápido, gratis y predecible… y ciego al contexto. ¿Y si la IA hiciera más? Os enseño algo mejor que un clasificador: cómo una IA ha construido todo esto."

**Acción:** abre una issue del público en GitHub y enseña los labels.

### 12. DEMO 3 · vota

**Qué se ve:** el Live Wall en modo encuesta.

**Argumentario:**

> "Última participación: id a la issue de la encuesta y votad `/vota a`, `b` o `c`. ¿Qué automatizaréis primero el lunes: tests bajo demanda con labels, ChatOps o IA que os ayude a escribir los workflows?"

**Acción:** pega el enlace de la issue de encuesta, que crea `webcast-reset` en modo `prepare`.

## Job 6 · `making-of` (min 19-24)

### 13. Making-of: la hizo un agente

**Qué se ve:** un terminal con la conversación resumida (planifica → modo plan → implementa → verificaciones) y una línea de tiempo: plan, código, verificar, publicar. Replicante en modo "pensando".

**Argumentario:**

> "Esta presentación empezó con un prompt: 'planifica una web para un webcast de GitHub Actions'. El agente no escribió código: hizo un plan y me preguntó. Iteramos nueve veces: empezó como una landing con Blazor en App Service y acabó siendo 'la presentación es la demo'. Cuando dije 'implementa', escribió la web, los workflows, los tests y el guion. Consultó las versiones y los SHA reales con `gh api`, compiló, ejecutó los tests y revisó sus propias capturas."

**Acción:** si hay tiempo, enseña el plan o un tramo de la conversación.

### 14. El agente propone, yo decido

**Qué se ve:** dos cajas: lo que el agente encontró y corrigió solo, y lo que decidí yo.

**Argumentario:**

> "El agente detectó cosas que yo no habría visto: la fuente no traía los caracteres de las cajas, había slides desbordadas que vio en sus capturas, un bug de navegación al probar el código Konami… y un ID de Azure en el historial de git, que resolvimos con un único commit limpio. Pero las decisiones fueron mías: mascota propia en vez de marcas ajenas, quitar Azure para que todo fuera gratis, abrir la participación a cualquiera y aprobar cada despliegue."

> "La lección: plan antes que código, tests y linters como red, y un humano en el bucle donde importa. Las mismas barreras que protegen de una PR maliciosa protegen de un agente que se equivoca."

## Job 7 · `harden` (min 24-28)

### 15. Lo que nos enseñaron los ataques

**Qué se ve:** una línea de tiempo y, debajo, una acción fijada por SHA completo. Replicante con *glitch* rojo.

**Argumentario (por fechas):**

- **Mar 2025:** "tj-actions/changed-files: los atacantes movieron los tags a código malicioso que volcó secretos de miles de repos. Quien usaba `@v45` ejecutó el ataque sin cambiar nada."
- **Ago 2025:** "GitHub responde: se puede exigir SHA y bloquear acciones por política."
- **Nov 2025:** "`pull_request_target` pasa a usar siempre la rama por defecto."
- **Feb 2026:** "Bots automatizados atacan `pull_request_target` y la inyección por nombre de rama."
- **2 dic 2026:** "`pull_request_target` queda bloqueado por defecto en los repos públicos afectados. Este repo es público y no lo usa."
- **Cierre:** "Un tag se puede mover; un SHA no. Así fijamos todas las acciones, y Dependabot las mantiene al día."

### 16. Test de empatía para workflows

**Qué se ve:** una checklist de 10 puntos que aparece por pares.

**Argumentario:**

> "Este es el test que pasa este repo, y que os llevo a casa:"

1. Permisos mínimos por job, token en solo lectura por defecto, y acciones fijadas por SHA.
2. OIDC sin secretos y entorno con aprobación.
3. Código de la PR sin credenciales, y nunca `${{ github.event.* }}` dentro de `run:`.
4. ChatOps con permiso real, y el público con lista cerrada de comandos e interruptor.
5. IA: el agente propone, el humano aprueba; y actionlint + zizmor en cada PR.

> "Todo lo que habéis hecho hoy, abrir issues y comentar en un repo público, pasaba por estas barreras."

## Job 8 · `exit` (min 28-30)

### 17. Resultados

**Qué se ve:** el Live Wall con el resultado de la votación. Replicante celebra.

**Argumentario:**

> "Y el ganador es… [lee la encuesta]. Abrimos preguntas."

### 18. exit 0

**Qué se ve:** un terminal con el resumen (✓ Pages con OIDC, ✓ CI/CD con aprobación, ✓ eventos, ✓ hecha por un agente de IA), el QR al repo y la invitación a seguir preguntando. Replicante se apaga.

**Argumentario:**

> "Hoy hemos visto un despliegue sin secretos, CI/CD con aprobación, labels, comentarios e issues como disparadores… y una presentación hecha por un agente de IA. Todo está en este repo: escanead el QR. Las preguntas pendientes, en una issue: el triage sigue funcionando. `exit 0`."

**Easter egg:** aquí es buen momento para el código Konami (↑↑↓↓←→←→ b a). Replicante "resucita" bailando.

**Después:** `webcast-reset` (modo `cleanup`) → `AUDIENCE_ENABLED=false` → retirar al voluntario.

## Consejos para presentarla

- **Modo ponente (`S`)** en tu segunda pantalla: notas, cronómetro, siguiente slide y token opcional del Live Wall. Comparte solo la ventana principal en pantalla completa (`F`).
- **Modo streaming (`M`)** si la conexión de la videollamada va justa.
- **Paso a paso:** las slides con resaltado de código avanzan por pasos; aprovecha cada pulsación para explicar una sola idea.
- **Ensaya sin red** con `?livewall=demo`.
- **Preparación previa** (PRs de demo, encuesta, interruptor y voluntario): está en el [README](../README.md#antes-de-empezar).
