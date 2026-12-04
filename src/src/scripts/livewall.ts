/**
 * Live Wall client. Reads the PUBLIC GitHub API of this repository (no backend, no secrets):
 *   - open issues labelled `webcast` (participants, triage labels, poll issue)
 *   - recent issue comments (/hola, /label <tema>, /vota a|b|c)
 * Conditional requests (ETag) avoid spending the anonymous quota (60 req/h per IP) when nothing changed.
 * The presenter can store an optional read-only token in the speaker view (localStorage only) to raise it.
 * Add ?livewall=demo to the URL to rehearse offline.
 */
export interface LiveEvent {
  t: string;
  type: 'issue' | 'hello' | 'label' | 'vote' | 'triage';
  user: string;
  value?: string;
  n?: number;
}

interface GhLabel {
  name: string;
}
interface GhIssue {
  number: number;
  created_at: string;
  updated_at: string;
  user: { login: string; type: string } | null;
  labels: (GhLabel | string)[];
  pull_request?: unknown;
}
interface GhComment {
  created_at: string;
  issue_url: string;
  body?: string;
  user: { login: string; type: string } | null;
}

export const TOKEN_KEY = 'livewall-github-token';
const LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const WINDOW_HOURS = 6;

const describe: Record<LiveEvent['type'], (e: LiveEvent) => string> = {
  issue: (e) => `abrió la issue #${e.n ?? '?'}`,
  hello: () => 'saludó con /hola',
  label: (e) => `etiquetó con ${e.value ?? ''}`,
  vote: (e) => `votó ${e.value ?? ''}`,
  triage: (e) => `#${e.n ?? '?'} clasificada → ${e.value ?? ''}`,
};

const labelNames = (issue: GhIssue) => issue.labels.map((l) => (typeof l === 'string' ? l : l.name));

/** Turns GitHub issues + comments into Live Wall events (pure function, unit-testable). */
export function toEvents(issues: GhIssue[], comments: GhComment[]): LiveEvent[] {
  const events: LiveEvent[] = [];
  const open = new Map<number, GhIssue>();
  const polls = new Set<number>();

  for (const issue of issues) {
    if (issue.pull_request || !issue.user || issue.user.type === 'Bot' || !LOGIN.test(issue.user.login)) continue;
    const labels = labelNames(issue);
    open.set(issue.number, issue);
    if (labels.includes('poll')) {
      polls.add(issue.number);
      continue;
    }
    events.push({ t: issue.created_at, type: 'issue', user: issue.user.login, n: issue.number });
    if (labels.includes('triage:rules')) {
      const topics = labels.filter((l) => l.startsWith('tema:') || l === 'needs-triage');
      events.push({ t: issue.updated_at, type: 'triage', user: issue.user.login, n: issue.number, value: topics.join(',') });
    }
  }

  for (const comment of comments) {
    const login = comment.user?.login ?? '';
    if (comment.user?.type === 'Bot' || !LOGIN.test(login)) continue;
    const number = Number(comment.issue_url.split('/').pop());
    if (!open.has(number)) continue;
    const [cmd, arg = ''] = (comment.body ?? '').trim().split('\n')[0]!.trim().toLowerCase().split(/\s+/);
    if (cmd === '/hola') {
      events.push({ t: comment.created_at, type: 'hello', user: login, n: number });
    } else if (cmd === '/label' && /^[a-z0-9-]{1,30}$/.test(arg)) {
      events.push({ t: comment.created_at, type: 'label', user: login, n: number, value: `tema:${arg}` });
    } else if (cmd === '/vota' && polls.has(number) && ['a', 'b', 'c'].includes(arg)) {
      events.push({ t: comment.created_at, type: 'vote', user: login, n: number, value: arg });
    }
  }

  return events.sort((a, b) => a.t.localeCompare(b.t));
}

function demoEvents(): () => LiveEvent[] {
  const users = ['octo-dev', 'nexus-6', 'deckard-ops', 'pris-qa', 'roy-sre', 'leon-devops', 'rachael-pm'];
  const events: LiveEvent[] = [];
  let n = 40;
  return () => {
    const user = users[Math.floor(Math.random() * users.length)] ?? 'octo-dev';
    const t = new Date().toISOString();
    const pick = Math.random();
    events.push(
      pick < 0.3
        ? { t, type: 'issue', user, n: ++n }
        : pick < 0.5
          ? { t, type: 'hello', user }
          : pick < 0.7
            ? { t, type: 'label', user, value: 'tema:oidc' }
            : { t, type: 'vote', user, value: ['a', 'b', 'c'][Math.floor(Math.random() * 3)] ?? 'a' },
    );
    return [...events];
  };
}

/** Renders one Live Wall instance. */
function renderInto(root: HTMLElement, events: LiveEvent[]): void {
  const $ = (name: string) => root.querySelector<HTMLElement>(`[data-lw="${name}"]`);
  const feed = $('feed');
  const people = new Set(events.map((e) => e.user));
  const votes = new Map<string, string>();
  const labels = new Map<string, number>();
  for (const e of events) {
    if (e.type === 'vote' && e.value) votes.set(e.user, e.value);
    if ((e.type === 'label' || e.type === 'triage') && e.value) {
      for (const label of e.value.split(',').filter(Boolean)) labels.set(label, (labels.get(label) ?? 0) + 1);
    }
  }
  $('people')!.textContent = String(people.size);
  $('issues')!.textContent = String(events.filter((e) => e.type === 'issue').length);
  $('commands')!.textContent = String(events.filter((e) => ['hello', 'label', 'vote'].includes(e.type)).length);

  const totals: Record<string, number> = { a: 0, b: 0, c: 0 };
  votes.forEach((option) => (totals[option] = (totals[option] ?? 0) + 1));
  const max = Math.max(1, ...Object.values(totals));
  root.querySelectorAll<HTMLElement>('[data-option]').forEach((bar) => {
    const count = totals[bar.dataset.option ?? ''] ?? 0;
    bar.querySelector<HTMLElement>('.fill')!.style.width = `${(count / max) * 100}%`;
    bar.querySelector<HTMLElement>('.count')!.textContent = String(count);
  });

  $('labels')?.replaceChildren(
    ...[...labels.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([label, count]) => {
        const span = document.createElement('span');
        span.textContent = `${label} ×${count}`;
        return span;
      }),
  );

  feed?.replaceChildren(
    ...events
      .slice(-8)
      .reverse()
      .map((e) => {
        const li = document.createElement('li');
        const img = document.createElement('img');
        img.alt = '';
        img.loading = 'lazy';
        img.src = `https://github.com/${e.user}.png?size=64`;
        const who = document.createElement('span');
        who.className = 'who';
        who.textContent = `@${e.user}`;
        const what = document.createElement('span');
        what.className = 'what';
        what.textContent = describe[e.type](e);
        li.append(img, who, what);
        return li;
      }),
  );
}

/** Starts ONE poller shared by every Live Wall instance of the page (keeps the API quota low). */
export function startLiveWall(roots: HTMLElement[]): void {
  const params = new URLSearchParams(location.search);
  if (roots.length === 0 || params.has('speaker')) return;
  const demo = params.get('livewall') === 'demo';
  const repo = roots[0]?.dataset.repo ?? '';
  const setStatus = (text: string) =>
    roots.forEach((root) => {
      const el = root.querySelector<HTMLElement>('[data-lw="status"]');
      if (el) el.textContent = text;
    });
  let seen = 0;

  const render = (events: LiveEvent[]) => {
    roots.forEach((root) => renderInto(root, events));
    document.dispatchEvent(new CustomEvent('livewall:count', { detail: { people: new Set(events.map((e) => e.user)).size } }));
    if (events.length > seen) {
      const latest = events[events.length - 1];
      document.dispatchEvent(
        new CustomEvent('replicante:react', { detail: { state: latest?.type === 'triage' ? 'thinking' : 'wave', ms: 1800 } }),
      );
    }
    seen = events.length;
  };

  if (demo) {
    const next = demoEvents();
    setStatus('● demo (simulado)');
    setInterval(() => render(next()), 1500);
    return;
  }
  if (!repo) return;

  const cache = new Map<string, { etag: string; data: unknown }>();
  const get = async <T>(url: string): Promise<{ data: T; remaining: number; reset: number }> => {
    const token = localStorage.getItem(TOKEN_KEY);
    const cached = cache.get(url);
    const response = await fetch(url, {
      cache: 'no-store',
      headers: {
        Accept: 'application/vnd.github+json',
        ...(cached ? { 'If-None-Match': cached.etag } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
    const remaining = Number(response.headers.get('x-ratelimit-remaining') ?? '60');
    const reset = Number(response.headers.get('x-ratelimit-reset') ?? '0') * 1000;
    if (response.status === 304 && cached) return { data: cached.data as T, remaining, reset };
    if (!response.ok) throw Object.assign(new Error(`HTTP ${response.status}`), { remaining, reset });
    const data = (await response.json()) as T;
    cache.set(url, { etag: response.headers.get('etag') ?? '', data });
    return { data, remaining, reset };
  };

  const poll = async () => {
    let delay = localStorage.getItem(TOKEN_KEY) ? 5000 : 15000;
    try {
      const since = new Date(Date.now() - WINDOW_HOURS * 3600_000).toISOString();
      const api = `https://api.github.com/repos/${repo}`;
      const issues = await get<GhIssue[]>(`${api}/issues?labels=webcast&state=open&per_page=100`);
      const comments = await get<GhComment[]>(`${api}/issues/comments?since=${encodeURIComponent(since)}&per_page=100&sort=created&direction=desc`);
      render(toEvents(issues.data, comments.data));
      const remaining = Math.min(issues.remaining, comments.remaining);
      if (remaining < 6) delay = Math.max(delay, comments.reset - Date.now() + 1000);
      setStatus(`● en directo · API GitHub · ${remaining} req · ${new Date().toLocaleTimeString('es-ES')}`);

    } catch (error) {
      const reset = (error as { reset?: number }).reset ?? 0;
      if (reset > Date.now()) delay = reset - Date.now() + 1000;
      setStatus(`○ en pausa (${(error as Error).message}) · reintento en ${Math.round(delay / 1000)} s`);
    } finally {
      setTimeout(poll, delay);
    }
  };
  void poll();
}


