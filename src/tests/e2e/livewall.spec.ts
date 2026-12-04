import { expect, test } from '@playwright/test';
import { toEvents } from '../../src/scripts/livewall';

const user = (login: string, type = 'User') => ({ login, type });
const api = 'https://api.github.com/repos/johnanderpalma/live-demo-ia-github-actions/issues';

test('toEvents derives Live Wall events from the public GitHub API', () => {
  const issues = [
    { number: 1, created_at: '2026-01-01T10:00:00Z', updated_at: '2026-01-01T10:00:05Z', user: user('alice'), labels: [{ name: 'webcast' }, { name: 'triage:rules' }, { name: 'tema:oidc' }] },
    { number: 2, created_at: '2026-01-01T09:00:00Z', updated_at: '2026-01-01T09:00:00Z', user: user('host'), labels: [{ name: 'webcast' }, { name: 'poll' }] },
    { number: 3, created_at: '2026-01-01T10:01:00Z', updated_at: '2026-01-01T10:01:00Z', user: user('dependabot', 'Bot'), labels: [{ name: 'webcast' }] },
  ];
  const comments = [
    { created_at: '2026-01-01T10:02:00Z', issue_url: `${api}/1`, body: '/hola', user: user('alice') },
    { created_at: '2026-01-01T10:03:00Z', issue_url: `${api}/2`, body: '/vota B', user: user('bob') },
    { created_at: '2026-01-01T10:04:00Z', issue_url: `${api}/1`, body: '/vota a', user: user('carol') },
    { created_at: '2026-01-01T10:05:00Z', issue_url: `${api}/99`, body: '/hola', user: user('dave') },
    { created_at: '2026-01-01T10:06:00Z', issue_url: `${api}/1`, body: '/hola', user: user('github-actions[bot]', 'Bot') },
  ];

  const events = toEvents(issues, comments);

  expect(events.map((e) => `${e.type}:${e.user}:${e.value ?? ''}`)).toEqual([
    'issue:alice:',
    'triage:alice:tema:oidc',
    'hello:alice:',
    'vote:bob:b',
  ]);
});
