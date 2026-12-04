// The talk is modelled as a workflow: each block is a job, each job has slides.
export interface Job {
  id: string;
  name: string;
  title: string;
  minutes: string;
  needs: string[];
}

export const jobs: Job[] = [
  { id: 'boot', name: 'boot', title: 'Arranque', minutes: '0-2', needs: [] },
  { id: 'events', name: 'on-event', title: 'Todo es un evento', minutes: '2-5', needs: ['boot'] },
  { id: 'cicd', name: 'deploy', title: 'CI/CD a GitHub Pages', minutes: '5-11', needs: ['events'] },
  { id: 'pr', name: 'pr-control', title: 'La PR como panel', minutes: '11-16', needs: ['cicd'] },
  { id: 'triage', name: 'triage', title: 'Triage por reglas', minutes: '16-19', needs: ['pr'] },
  { id: 'making-of', name: 'making-of', title: 'Hecho con IA', minutes: '19-24', needs: ['triage'] },
  { id: 'security', name: 'harden', title: 'Test de empatía', minutes: '24-28', needs: ['making-of'] },
  { id: 'exit', name: 'exit', title: 'exit 0', minutes: '28-30', needs: ['security'] },
];

