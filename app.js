'use strict';

// Original implementation from visual observations. No HorizonX runtime or assets.
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
const params = new URLSearchParams(location.search);
const forcedReduce = params.get('reduce') === '1';
let motionChoice = null;
try { motionChoice = sessionStorage.getItem('bitrix-motion'); } catch { /* Optional tab preference. */ }
if (params.get('motion') === 'full') motionChoice = 'play';
let motionPaused;
const footerMotion = $('#motion-toggle');
const heroMotion = $('#portrait-motion');
let heroControlUsed = false;

function syncMotion() {
  const systemReduced = motionQuery.matches && motionChoice !== 'play';
  motionPaused = forcedReduce || systemReduced || motionChoice === 'pause';
  document.body.classList.toggle('reduce-motion', motionPaused);
  document.body.classList.toggle('allow-motion', !motionPaused);
  document.body.classList.toggle('portrait-light-only', systemReduced && !forcedReduce && motionChoice !== 'pause');
  document.documentElement.style.scrollBehavior = motionPaused ? 'auto' : '';
  const label = motionPaused ? 'Spustit animace' : 'Pozastavit animace';
  footerMotion.setAttribute('aria-pressed', String(motionPaused));
  footerMotion.setAttribute('aria-label', label);
  footerMotion.disabled = forcedReduce;
  footerMotion.textContent = label;
  if (heroMotion) {
    heroMotion.hidden = forcedReduce || !(motionQuery.matches || motionPaused || heroControlUsed);
    heroMotion.textContent = label;
  }
  document.dispatchEvent(new Event('site-motion-change'));
}
syncMotion();
motionQuery.addEventListener('change', syncMotion);

// An optical highlight follows the mouse across individual action buttons.
// Coarse pointers and visitors who pause motion keep the static highlight.
const highlightPreference = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) and (prefers-reduced-transparency: no-preference)');
for (const action of $$('.button.glass, .hero-actions .text-link.glass')) {
  action.addEventListener('pointermove', event => {
    if (motionPaused || !highlightPreference.matches || event.pointerType !== 'mouse') return;
    const bounds = action.getBoundingClientRect();
    const progress = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
    action.style.setProperty('--glint-x', `${Math.round(10 + progress * 80)}%`);
  });
  action.addEventListener('pointerleave', () => action.style.removeProperty('--glint-x'));
}
function toggleMotion(event) {
  if (event.currentTarget === heroMotion) heroControlUsed = true;
  motionChoice = motionPaused ? 'play' : 'pause';
  try { sessionStorage.setItem('bitrix-motion', motionChoice); } catch { /* Works without storage. */ }
  syncMotion();
}
footerMotion.addEventListener('click', toggleMotion);
heroMotion?.addEventListener('click', toggleMotion);

const header = $('#site-header');
let scrollQueued = false;
function syncHeader() { header.classList.toggle('scrolled', scrollY > 32); scrollQueued = false; }
addEventListener('scroll', () => { if (!scrollQueued) { scrollQueued = true; requestAnimationFrame(syncHeader); } }, { passive: true });
syncHeader();
const menuButton = $('.menu-toggle');
const mobileMenu = $('#mobile-menu');
function closeMenu() { menuButton.setAttribute('aria-expanded', 'false'); menuButton.setAttribute('aria-label', 'Otevřít menu'); mobileMenu.hidden = true; }
menuButton.addEventListener('click', () => {
  const opening = mobileMenu.hidden;
  mobileMenu.hidden = !opening;
  menuButton.setAttribute('aria-expanded', String(opening));
  menuButton.setAttribute('aria-label', opening ? 'Zavřít menu' : 'Otevřít menu');
});
$$('a', mobileMenu).forEach(link => link.addEventListener('click', closeMenu));
document.addEventListener('keydown', event => { if (event.key === 'Escape' && !mobileMenu.hidden) { closeMenu(); menuButton.focus(); } });
document.addEventListener('click', event => { if (!mobileMenu.hidden && !header.contains(event.target)) closeMenu(); });
matchMedia('(min-width: 801px)').addEventListener('change', closeMenu);

// Progressive enhancement: content is visible without JavaScript.
document.body.classList.add('js-ready');
const reveals = $$('.reveal');
if ('IntersectionObserver' in window) {
  const revealObserver = new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.isIntersecting) { entry.target.classList.add('visible'); revealObserver.unobserve(entry.target); }
  }), { threshold: .08, rootMargin: '0px 0px -24px 0px' });
  reveals.forEach(element => revealObserver.observe(element));
} else reveals.forEach(element => element.classList.add('visible'));

let stepAnimation = null;
$$('[data-step]').forEach(button => button.addEventListener('click', () => {
  const index = Number(button.dataset.step);
  if (button.getAttribute('aria-expanded') === 'true') return;
  if (stepAnimation) stepAnimation.cancel();
  $$('.process-step').forEach((step, current) => {
    const active = current === index;
    step.classList.toggle('active', active);
    $('button', step).setAttribute('aria-expanded', String(active));
    $('.step-plus', step).textContent = active ? '−' : '+';
    $('.step-body', step).hidden = !active;
  });
  $$('.process-scene').forEach((scene, current) => { scene.hidden = current !== index; scene.classList.toggle('active', current === index); });
  const nextScene = $(`[data-scene="${index}"]`);
  stepAnimation = nextScene.animate(motionPaused ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(20px) scale(.97)' }, { opacity: 1, transform: 'translateY(0) scale(1)' }], { duration: motionPaused ? 150 : 650, easing: 'cubic-bezier(.16,1,.3,1)' });
}));

let draftText = '';
$('#contact-form').addEventListener('input', () => {
  draftText = '';
  $('#contact-result').hidden = true;
  $('#email-draft-link').href = 'mailto:info@bitrixagency.cz';
});
$('#contact-form').addEventListener('submit', event => {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  const interests = data.getAll('interest').join(', ') || 'Nový projekt';
  draftText = `Dobrý den,\n\n${String(data.get('message')).trim()}\n\nZajímá mě: ${interests}\n\n${String(data.get('name')).trim()}\n${String(data.get('email')).trim()}`;
  $('#email-draft-link').href = `mailto:info@bitrixagency.cz?subject=${encodeURIComponent(`Poptávka — ${interests}`)}&body=${encodeURIComponent(draftText)}`;
  $('#contact-result').hidden = false;
  $('#copy-status').textContent = '';
  $('#contact-result').scrollIntoView({ behavior: motionPaused ? 'instant' : 'smooth', block: 'nearest' });
});
$('#contact-form button[type="submit"]').disabled = false;
$('#copy-message').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(draftText); $('#copy-status').textContent = 'Zpráva je zkopírovaná. Vložte ji do svého e-mailu.'; }
  catch { $('#copy-status').textContent = 'Kopírování není v tomto prohlížeči dostupné. Použijte odkaz Otevřít e-mail.'; }
});
$('#year').textContent = new Intl.DateTimeFormat('cs', { year: 'numeric', timeZone: 'Europe/Prague' }).format(new Date());

(() => {
  const section = document.getElementById('nabidka');
  const dialog = document.getElementById('service-dialog');
  if (!section || !dialog) return;

  const offers = {
    web: {
      title: 'Weby a e-shopy',
      description: 'Navrhneme strukturu webu, jeho vzhled i cestu zákazníka od prvního kliknutí k nákupu.',
      items: ['Responzivní webové stránky na míru', 'E-shopy s katalogem a nákupním procesem', 'Integrace platebních bran do objednávky'],
      interest: 'Web / e-shop'
    },
    software: {
      title: 'Aplikace a IT',
      description: 'Propojíme každodenní práci týmu v jednom systému a postaráme se o infrastrukturu, na které běží.',
      items: ['Zakázkový vývoj aplikací, CRM a portálů', 'Hosting a správa serverů', 'Zabezpečení, technická podpora a údržba'],
      interest: 'Aplikace'
    },
    growth: {
      title: 'Strategie a marketing',
      description: 'Podle obchodních cílů vybereme publikum, vhodné kanály a témata, která má značka komunikovat.',
      items: ['Marketingová strategie a plán komunikace', 'Správa sociálních sítí', 'PR a vztahy s médii', 'Optimalizace pro vyhledávače a vyhledávání s AI'],
      interest: 'Marketing'
    },
    content: {
      title: 'Obsah a produkce',
      description: 'Připravíme obraz i slova pro konkrétní použití, od produktové stránky po představení značky.',
      items: ['Produktové, portrétní a reklamní fotografie', 'Videoprodukce pro kampaně, prezentace a sociální sítě', 'Copywriting pro weby, blogy, newslettery a PR články'],
      interest: 'Obsah'
    }
  };
  let selectedOffer;
  section.querySelectorAll('[data-studio-service]').forEach(button => {
    button.addEventListener('click', () => {
      selectedOffer = offers[button.dataset.studioService];
      dialog.querySelector('#dialog-title').textContent = selectedOffer.title;
      dialog.querySelector('#dialog-description').textContent = selectedOffer.description;
      dialog.querySelector('#dialog-items').replaceChildren(...selectedOffer.items.map(text => {
        const item = document.createElement('li');
        item.textContent = text;
        return item;
      }));
      dialog.showModal();
      document.body.classList.add('modal-open');
    });
  });
  dialog.querySelector('#dialog-contact').addEventListener('click', () => {
    if (selectedOffer) {
      const inputs = document.querySelectorAll('input[name="interest"]');
      const interest = Array.from(inputs).find(input => input.value === selectedOffer.interest);
      if (interest) {
        interest.checked = true;
        interest.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }
    dialog.close();
  });
  dialog.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    selectedOffer = null;
    document.body.classList.remove('modal-open');
  });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
})();

(() => {
  const catalogue = document.getElementById('prehled-projektu');
  if (!catalogue) return;

  const openCatalogueFor = hash => {
    if (!hash.startsWith('#')) return;
    const target = document.getElementById(hash.slice(1));
    if (target === catalogue || (target && catalogue.contains(target))) catalogue.open = true;
  };

  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (link) openCatalogueFor(link.hash);
  });
  window.addEventListener('hashchange', () => openCatalogueFor(location.hash));
  openCatalogueFor(location.hash);
})();

const catalogueTools = $('#catalog-tools');
const projectSearch = $('#project-query');
const projectKind = $('#project-kind');
const catalogueRows = $$('.catalog-row');
const normalizeSearch = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('cs').trim();
const searchEntries = catalogueRows.map(row => ({ row, text: normalizeSearch(row.textContent) }));
function filterCatalogue() {
  const query = normalizeSearch(projectSearch.value);
  const kind = projectKind.value;
  let matches = 0;
  for (const { row, text } of searchEntries) {
    row.hidden = !(text.includes(query) && (!kind || kind === row.dataset.kind));
    if (!row.hidden) matches++;
  }
  $('#project-count').textContent = matches ? `Zobrazeno ${matches} z ${catalogueRows.length}` : 'Žádný projekt neodpovídá výběru.';
}
function revealLinkedProject(hash) {
  const linked = catalogueRows.find(row => '#' + row.id === hash);
  if (linked && linked.hidden) {
    projectSearch.value = ''; projectKind.value = ''; filterCatalogue();
    linked.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
}
projectSearch.addEventListener('input', filterCatalogue);
projectKind.addEventListener('change', filterCatalogue);
document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#projekt-"]');
  if (link) revealLinkedProject(link.hash);
});
window.addEventListener('hashchange', () => revealLinkedProject(location.hash));
catalogueTools.hidden = false;
filterCatalogue();

for (const section of document.querySelectorAll('[data-ed-stories]')) {
  const cases = Array.from(section.querySelectorAll('[data-ed-case]'));
  const pagination = section.querySelector('[data-ed-pagination]');
  if (cases.length < 2 || !pagination) continue;
  let current = 0;
  function showCase(index) {
    current = (index + cases.length) % cases.length;
    cases.forEach((card, position) => { card.hidden = position !== current; });
  }
  showCase(0);
  pagination.hidden = false;
  for (const button of pagination.querySelectorAll('[data-ed-move]')) {
    button.addEventListener('click', () => showCase(current + Number(button.dataset.edMove)));
  }
}
