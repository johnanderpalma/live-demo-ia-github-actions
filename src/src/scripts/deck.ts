/**
 * Deck engine: keyboard/clicker navigation, fragments, #/slide/step hash, overview,
 * speaker view (BroadcastChannel), fullscreen, streaming-safe mode and Replicante reactions.
 */
interface Position {
  index: number;
  step: number;
}

const root = document.documentElement;
const slides = [...document.querySelectorAll<HTMLElement>('.slide')];
const stage = document.querySelector<HTMLElement>('.stage');
const dock = document.querySelector<HTMLElement>('.replicante-dock .replicante');
const channel = 'BroadcastChannel' in window ? new BroadcastChannel('webcast-deck') : null;
const isSpeaker = new URLSearchParams(location.search).has('speaker');
const jobOrder = [...document.querySelectorAll<HTMLElement>('.pipeline-bar .node')].map((n) => n.dataset.job ?? '');

let current: Position = { index: 0, step: 0 };
let reactTimer: number | undefined;
const startedAt = Date.now();

function stepsOf(slide: HTMLElement | undefined): number {
  if (!slide) return 0;
  return Math.max(0, ...[...slide.querySelectorAll<HTMLElement>('[data-step]')].map((el) => Number(el.dataset.step) || 0));
}

function fit(): void {
  const scale = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
  root.style.setProperty('--scale', String(scale));
}

function setMascot(state: string): void {
  if (dock && reactTimer === undefined) dock.dataset.state = state;
}

function updateChrome(): void {
  const slide = slides[current.index];
  const job = slide?.dataset.job ?? '';
  const jobIndex = jobOrder.indexOf(job);
  document.querySelectorAll<HTMLElement>('.pipeline-bar .node').forEach((node, i) => {
    node.dataset.state = i < jobIndex ? 'done' : i === jobIndex ? 'running' : 'queued';
    node.setAttribute('aria-current', String(i === jobIndex));
  });
  document.querySelectorAll<HTMLElement>('.pipeline-bar .edge').forEach((edge, i) => {
    edge.dataset.state = i < jobIndex ? 'done' : 'queued';
  });
  const counter = document.getElementById('status-slide');
  if (counter) counter.textContent = `${current.index + 1}/${slides.length}`;
  const jobLabel = document.getElementById('status-job');
  if (jobLabel) jobLabel.textContent = `job: ${document.querySelector<HTMLElement>(`.pipeline-bar .node[data-job="${job}"]`)?.dataset.name ?? job}`;
  setMascot(slide?.dataset.mascot ?? 'idle');
}

function render(position: Position, broadcast = true): void {
  const index = Math.max(0, Math.min(slides.length - 1, position.index));
  const step = Math.max(0, Math.min(stepsOf(slides[index]), position.step));
  const changedSlide = index !== current.index || !slides[index]?.classList.contains('active');
  // Update synchronously: view transitions run apply() later, and fast key presses must see the new position.
  current = { index, step };

  const apply = () => {
    slides.forEach((slide, i) => {
      const active = i === index;
      slide.classList.toggle('active', active);
      slide.setAttribute('aria-hidden', String(!active));
      slide.inert = !active;
    });
    const slide = slides[index];
    slide?.querySelectorAll<HTMLElement>('[data-step]').forEach((el) => {
      el.classList.toggle('shown', Number(el.dataset.step) <= step);
    });
    slide?.dispatchEvent(new CustomEvent('deck:step', { detail: { step } }));
    updateChrome();
  };

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (changedSlide && !reduce && 'startViewTransition' in document) {
    document.startViewTransition(apply);
  } else {
    apply();
  }

  const hash = `#/${index + 1}${step > 0 ? `/${step}` : ''}`;
  if (location.hash !== hash) history.replaceState(null, '', hash);
  if (broadcast) channel?.postMessage({ type: 'position', position: current });
  if (isSpeaker) renderSpeaker();
}

function next(): void {
  const slide = slides[current.index];
  if (current.step < stepsOf(slide)) render({ index: current.index, step: current.step + 1 });
  else if (current.index < slides.length - 1) render({ index: current.index + 1, step: 0 });
}

function previous(): void {
  if (current.step > 0) render({ index: current.index, step: current.step - 1 });
  else if (current.index > 0) render({ index: current.index - 1, step: stepsOf(slides[current.index - 1]) });
}

function fromHash(): Position {
  const [, slide, step] = location.hash.match(/^#\/(\d+)(?:\/(\d+))?$/) ?? [];
  return { index: slide ? Number(slide) - 1 : 0, step: step ? Number(step) : 0 };
}

function toggleOverview(force?: boolean): void {
  const open = root.classList.toggle('show-overview', force);
  document.querySelector<HTMLElement>('.overview')?.setAttribute('aria-hidden', String(!open));
  if (open) document.querySelector<HTMLElement>(`.overview [data-goto="${current.index}"]`)?.focus();
}

function buildOverview(): void {
  const grid = document.querySelector<HTMLElement>('.overview-grid');
  if (!grid) return;
  for (const node of document.querySelectorAll<HTMLElement>('.pipeline-bar .node')) {
    const section = document.createElement('section');
    section.className = 'overview-job';
    const heading = document.createElement('h3');
    heading.textContent = `${node.dataset.name} · ${node.dataset.title}`;
    const list = document.createElement('ol');
    slides.forEach((slide, i) => {
      if (slide.dataset.job !== node.dataset.job) return;
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.goto = String(i);
      button.textContent = slide.dataset.title ?? `#${i + 1}`;
      button.addEventListener('click', () => {
        toggleOverview(false);
        render({ index: i, step: 0 });
      });
      item.append(button);
      list.append(item);
    });
    section.append(heading, list);
    grid.append(section);
  }
}

function renderSpeaker(): void {
  const slide = slides[current.index];
  const set = (id: string, text: string) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };
  set('sp-title', `${current.index + 1}/${slides.length} · ${slide?.dataset.title ?? ''} (paso ${current.step}/${stepsOf(slide)})`);
  set('sp-next', slides[current.index + 1]?.dataset.title ?? '— fin —');
  const job = document.querySelector<HTMLElement>(`.pipeline-bar .node[data-job="${slide?.dataset.job}"]`);
  set('sp-block', `${job?.dataset.name ?? ''} · objetivo min ${job?.dataset.minutes ?? ''}`);
  const notes = document.getElementById('sp-notes');
  if (notes) notes.replaceChildren(...[...(slide?.querySelector('.notes')?.cloneNode(true).childNodes ?? [])]);
}

function tickClocks(): void {
  const now = new Date();
  const clock = document.getElementById('status-clock');
  if (clock) clock.textContent = now.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  const elapsed = Math.floor((Date.now() - startedAt) / 1000);
  const label = `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`;
  const sp = document.getElementById('sp-elapsed');
  if (sp) sp.textContent = label;
}

function react(state: string, ms: number): void {
  if (!dock) return;
  window.clearTimeout(reactTimer);
  dock.dataset.state = state;
  reactTimer = window.setTimeout(() => {
    reactTimer = undefined;
    setMascot(slides[current.index]?.dataset.mascot ?? 'idle');
  }, ms);
}

let toastTimer: number | undefined;

function cheatMode(): void {
  react('dance', 5000);
  const toast = document.querySelector<HTMLElement>('.konami-toast');
  if (!toast) return;
  window.clearTimeout(toastTimer);
  toast.hidden = false;
  toastTimer = window.setTimeout(() => (toast.hidden = true), 5000);
}

const konami = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
let konamiIndex = 0;

function onKey(event: KeyboardEvent): void {
  if ((event.target as HTMLElement | null)?.closest('input, textarea, select')) return;
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  // On a mismatch the key may still start a new sequence (e.g. ↑↑↑↓↓…).
  konamiIndex = key === konami[konamiIndex] ? konamiIndex + 1 : key === konami[0] ? (konamiIndex === 2 ? 2 : 1) : 0;
  if (konamiIndex === konami.length) {
    konamiIndex = 0;
    cheatMode();
  }
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const target = event.target as HTMLElement | null;
  const interactive = target?.closest('button, a, input, textarea, select');
  switch (event.key) {
    case 'ArrowRight':
    case 'PageDown':
    case 'n':
      event.preventDefault();
      next();
      break;
    case ' ':
    case 'Enter':
      if (interactive) return;
      event.preventDefault();
      next();
      break;
    case 'ArrowLeft':
    case 'PageUp':
    case 'p':
    case 'Backspace':
      event.preventDefault();
      previous();
      break;
    case 'Home':
      render({ index: 0, step: 0 });
      break;
    case 'End':
      render({ index: slides.length - 1, step: 0 });
      break;
    case 'o':
    case 'O':
      toggleOverview();
      break;
    case 'Escape':
      toggleOverview(false);
      break;
    case 'f':
    case 'F':
      if (document.fullscreenElement) void document.exitFullscreen();
      else void document.documentElement.requestFullscreen();
      break;
    case 's':
    case 'S':
      window.open(`${location.pathname}?speaker${location.hash}`, 'webcast-speaker', 'width=1280,height=800');
      break;
    case 'm':
    case 'M': {
      const on = root.classList.toggle('stream-safe');
      localStorage.setItem('stream-safe', on ? '1' : '0');
      break;
    }
    case '?':
      document.querySelector<HTMLElement>('.help')?.toggleAttribute('hidden');
      break;
  }
}

function init(): void {
  if (localStorage.getItem('stream-safe') === '1') root.classList.add('stream-safe');
  if (isSpeaker) root.classList.add('speaker-view');
  buildOverview();
  fit();
  window.addEventListener('resize', fit);
  window.addEventListener('keydown', onKey);
  window.addEventListener('hashchange', () => render(fromHash()));

  document.querySelectorAll<HTMLElement>('.pipeline-bar .node').forEach((node) => {
    node.addEventListener('click', () => {
      const index = slides.findIndex((s) => s.dataset.job === node.dataset.job);
      if (index >= 0) render({ index, step: 0 });
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-speaker-nav]').forEach((button) => {
    button.addEventListener('click', () => (button.dataset.speakerNav === 'next' ? next() : previous()));
  });

  let touchX = 0;
  stage?.addEventListener('touchstart', (e) => (touchX = e.touches[0]?.clientX ?? 0), { passive: true });
  stage?.addEventListener('touchend', (e) => {
    const dx = (e.changedTouches[0]?.clientX ?? 0) - touchX;
    if (Math.abs(dx) > 60) (dx < 0 ? next : previous)();
  });

  channel?.addEventListener('message', (event: MessageEvent<{ type: string; position: Position }>) => {
    if (event.data.type === 'position') render(event.data.position, false);
  });

  document.addEventListener('replicante:react', (event) => {
    const detail = (event as CustomEvent<{ state: string; ms: number }>).detail;
    react(detail.state, detail.ms);
  });
  document.addEventListener('livewall:count', (event) => {
    const people = (event as CustomEvent<{ people: number }>).detail.people;
    const el = document.getElementById('status-people');
    if (el) el.textContent = `👥 ${people}`;
  });

  render(fromHash(), false);
  tickClocks();
  window.setInterval(tickClocks, 1000);
}

init();





