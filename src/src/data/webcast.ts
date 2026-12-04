// Single source of truth for the event details. Fill in the TODOs before the webcast.
export const webcast = {
  title: 'IA + GitHub Actions',
  subtitle: 'Automatiza todo tu repositorio en vivo',
  // TODO: fecha y hora definitivas.
  date: 'Fecha por confirmar · 30 min',
  // TODO: enlace de registro.
  registrationUrl: '',
  speakers: [{ name: 'John Ander Palma Fraga', role: '', github: 'johnanderpalma' }],
  owner: 'johnanderpalma',
  repo: 'live-demo-ia-github-actions',
  poll: {
    question: '¿Qué automatizarás primero el lunes?',
    options: {
      a: 'Tests bajo demanda con labels',
      b: 'ChatOps en las PR',
      c: 'IA que me ayuda a escribir los workflows',
    },
  },
} as const;

export const repoSlug = `${webcast.owner}/${webcast.repo}`;
export const repoUrl = `https://github.com/${repoSlug}`;
export const issueFormUrl = `${repoUrl}/issues/new?template=webcast-question.yml`;

export const build = {
  sha: (import.meta.env.PUBLIC_GIT_SHA ?? 'local').slice(0, 7),
  ref: (import.meta.env.PUBLIC_GIT_REF ?? 'local').replace('refs/heads/', ''),
  runNumber: import.meta.env.PUBLIC_RUN_NUMBER ?? '0',
  runUrl: import.meta.env.PUBLIC_RUN_URL ?? repoUrl,
  environment: import.meta.env.PUBLIC_DEPLOY_ENV ?? 'local',
  prNumber: import.meta.env.PUBLIC_PR_NUMBER ?? '',
};
