'use strict';

// Original implementation from visual observations. No HorizonX runtime or assets.
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
const params = new URLSearchParams(location.search);
const forcedReduce = params.get('reduce') === '1';
let userMotionEnabled = params.get('motion') === 'full' && !forcedReduce;
let userPaused = false;
let reduced = motionQuery.matches || forcedReduce;
let motionPaused = reduced;
let wakeTunnel = () => {};

function syncMotion() {
  reduced = forcedReduce || (motionQuery.matches && !userMotionEnabled);
  motionPaused = reduced || userPaused;
  document.body.classList.toggle('reduce-motion', motionPaused);
  document.body.classList.toggle('allow-motion', !motionPaused);
  document.documentElement.style.scrollBehavior = motionPaused ? 'auto' : '';
  const control = $('#motion-toggle');
  control.setAttribute('aria-pressed', String(motionPaused));
  control.setAttribute('aria-label', motionPaused ? 'Spustit animace' : 'Pozastavit animace');
  control.disabled = forcedReduce;
  $('.pause-symbol', control).textContent = motionPaused ? '▷' : 'Ⅱ';
  wakeTunnel();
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
$('#motion-toggle').addEventListener('click', () => {
  if (motionPaused) { userMotionEnabled = true; userPaused = false; }
  else { userMotionEnabled = false; userPaused = true; }
  syncMotion();
});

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
  $$('.service-card').forEach((card, index) => card.style.setProperty('--reveal-delay', `${(index % 3) * .055}s`));
} else reveals.forEach(element => element.classList.add('visible'));

const serviceDetails = {
  web: { title: 'Weby & e-shopy', description: 'Digitální prostor, ve kterém vaše značka vynikne. Od struktury a vizuálního návrhu po funkční web nebo obchod, který zákazníkům usnadní cestu.', items: ['Webové stránky na míru', 'E-shopy a nákupní proces', 'Integrace platebních bran', 'Responzivní design pro všechna zařízení'], interest: 'Web / e-shop' },
  software: { title: 'Aplikace & software', description: 'Nástroje, které se přizpůsobí vašemu fungování. Navrhujeme a vyvíjíme řešení pro každodenní práci, komunikaci i přehled o vašem byznysu.', items: ['CRM a interní systémy', 'Zákaznické a firemní portály', 'Aplikace na míru', 'Propojení a zjednodušení procesů'], interest: 'Aplikace' },
  strategy: { title: 'Strategie & marketing', description: 'Jasný směr pro vaši značku. Propojíme obchodní cíle s komunikací, která osloví relevantní publikum a dá jednotlivým aktivitám společný smysl.', items: ['Marketingová strategie', 'Správa a obsah sociálních sítí', 'PR a media relations', 'Plánování komunikace značky'], interest: 'Marketing' },
  production: { title: 'Foto & video', description: 'Přesvědčivý příběh začíná silným obrazem. Připravíme vizuální obsah pro prezentaci značky, produkty, web i sociální sítě.', items: ['Fotografie pro značky a produkty', 'Videoprodukce', 'Vizuální obsah pro digitální komunikaci', 'Zpracování a příprava výstupů'], interest: 'Obsah' },
  seo: { title: 'SEO & copywriting', description: 'Slova, která mají co říct. Pomáháme zákazníkům najít vaši značku a porozumět její nabídce — ve vyhledávačích, odpovědích AI i na vašem webu.', items: ['Optimalizace pro vyhledávače', 'Viditelnost ve vyhledávání s AI', 'Texty pro web a komunikaci značky', 'Obsah s jasnou strukturou a sdělením'], interest: 'Marketing' },
  hosting: { title: 'Hosting & IT', description: 'Dobré digitální řešení potřebuje spolehlivé zázemí. Pomůžeme s provozem, technickou podporou i dalším rozvojem vaší infrastruktury.', items: ['Webhosting', 'IT infrastruktura', 'Technická podpora', 'Péče o digitální řešení'], interest: 'Něco dalšího' }
};
const dialog = $('#service-dialog');
let activeService = null;
$$('.service-card').forEach(card => card.addEventListener('click', () => {
  activeService = serviceDetails[card.dataset.service];
  $('#dialog-title').textContent = activeService.title;
  $('#dialog-description').textContent = activeService.description;
  $('#dialog-items').replaceChildren(...activeService.items.map(text => { const li = document.createElement('li'); li.textContent = text; return li; }));
  dialog.showModal();
  document.body.classList.add('modal-open');
}));
$('.dialog-close').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => document.body.classList.remove('modal-open'));
dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const bounds = dialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
});
$('#dialog-contact').addEventListener('click', () => {
  if (activeService) $$('input[name="interest"]').forEach(input => { if (input.value === activeService.interest) input.checked = true; });
  dialog.close();
});
$$('.filter').forEach(button => button.addEventListener('click', () => {
  $$('.filter').forEach(filter => { const active = filter === button; filter.classList.toggle('active', active); filter.setAttribute('aria-pressed', String(active)); });
  let count = 0;
  $$('.service-card').forEach(card => {
    const visible = button.dataset.filter === 'all' || card.dataset.category.split(' ').includes(button.dataset.filter);
    card.hidden = !visible;
    if (visible) { count++; card.classList.add('visible'); if (!motionPaused) card.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 350, easing: 'cubic-bezier(.16,1,.3,1)' }); }
  });
  $('#filter-status').textContent = `Zobrazeno služeb: ${count}.`;
}));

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

// A lightweight, independently written WebGL picture tunnel.
// The projection samples a shallow bowl: the middle sits back, edges approach
// the viewer. UVs remain attached to each quad while dragging and easing.
async function createTunnel() {
  const host = $('#tunnel');
  const canvas = $('#tunnel-canvas');
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false, powerPreference: 'low-power' });
  if (!gl) { $('#motion-toggle').disabled = true; return; }
  const vertexSource = `attribute vec2 aPosition; attribute vec2 aUv; varying vec2 vUv; varying float vScreen; void main(){ vUv=aUv; vScreen=aPosition.x; gl_Position=vec4(aPosition,0.,1.); }`;
  const fragmentSource = `precision mediump float;
    uniform sampler2D uImage; uniform float uVelocity; varying vec2 vUv; varying float vScreen;
    void main(){
      vec2 uv=vUv; float edge=smoothstep(.7,1.15,abs(vScreen));
      float shift=edge*(.0025+min(abs(uVelocity)*.026,.018));
      float r=texture2D(uImage,uv+vec2(shift,0.)).r;
      float g=texture2D(uImage,uv).g;
      float b=texture2D(uImage,uv-vec2(shift,0.)).b;
      vec2 p=abs(uv-.5)-vec2(.474,.486); float d=length(max(p,0.))+min(max(p.x,p.y),0.)-.014;
      float alpha=1.-smoothstep(-.002,.002,d);
      gl_FragColor=vec4(r,g,b,alpha);
    }`;
  function shader(type, source) { const value = gl.createShader(type); gl.shaderSource(value, source); gl.compileShader(value); if (!gl.getShaderParameter(value, gl.COMPILE_STATUS)) throw new Error('Shader compilation failed'); return value; }
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, vertexSource));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fragmentSource));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('Tunnel program could not link');
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  const position = gl.getAttribLocation(program, 'aPosition');
  const uv = gl.getAttribLocation(program, 'aUv');
  gl.enableVertexAttribArray(position); gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 16, 0);
  gl.enableVertexAttribArray(uv); gl.vertexAttribPointer(uv, 2, gl.FLOAT, false, 16, 8);
  const velocityUniform = gl.getUniformLocation(program, 'uVelocity');
  gl.uniform1i(gl.getUniformLocation(program, 'uImage'), 0);
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  const art = ['beyond', 'architecture', 'signal', 'digital', 'matter', 'orbit', 'still', 'bloom', 'form', 'connect', 'motion', 'prism'];
  const textures = await Promise.all(art.map(name => new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const texture = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image); resolve(texture);
    };
    image.onerror = () => reject(new Error(`Could not load artwork: ${name}`));
    image.src = `assets/concept-${name}.svg`;
  })));
  let width = 1, height = 1, offset = .15, target = .15, last = 0, raf = 0;
  let inView = true, hovering = false, dragging = false, dragStart = 0, previousX = 0, moved = false, lastInput = 0;
  let pointerId = null;
  function resize() {
    const rect = host.getBoundingClientRect(); width = rect.width; height = rect.height;
    const ratio = Math.min(devicePixelRatio || 1, 1.75);
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height); draw(0); wake();
  }
  const mod = (n, d) => ((n % d) + d) % d;
  function draw(speed) {
    gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(velocityUniform, motionPaused ? 0 : speed);
    const whole = Math.floor(offset), fraction = offset - whole;
    const mobile = width < 600;
    const spacing = mobile ? .235 : .171;
    const baseHeight = mobile ? .23 : .40;
    const curveHeight = mobile ? .48 : .54;
    const gap = 3.3 / width;
    const project = u => u * (.86 + .14 * u * u);
    for (let i = -9; i <= 9; i++) {
      const center = (i + fraction) * spacing;
      if (Math.abs(center) > 1.6) continue;
      const ul = center - spacing * .5 + gap, ur = center + spacing * .5 - gap;
      const xl = project(ul), xr = project(ur);
      const hl = baseHeight + curveHeight * ul * ul, hr = baseHeight + curveHeight * ur * ur;
      const lift = mobile ? .07 : .015;
      const vertices = new Float32Array([xl,hl+lift,0,1, xl,-hl+lift,0,0, xr,hr+lift,1,1, xr,-hr+lift,1,0]);
      gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.DYNAMIC_DRAW);
      gl.bindTexture(gl.TEXTURE_2D, textures[mod(i-whole+textures.length*5, textures.length)]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    host.dataset.offset = offset.toFixed(3);
  }
  function frame(time) {
    raf = 0;
    const delta = Math.min(last ? (time-last)/1000 : 1/60, .05); last = time;
    if (!motionPaused && !hovering && !dragging && time-lastInput > 1500 && inView) target -= delta * .10;
    const difference = target-offset;
    offset += reduced ? difference : difference * (1 - Math.exp(-delta * (dragging ? 22 : 6.5)));
    draw(difference);
    if (inView && !document.hidden && ((!motionPaused && !hovering) || Math.abs(target-offset) > .0001 || dragging)) raf = requestAnimationFrame(frame);
  }
  function wake() { if (!raf && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } }
  wakeTunnel = () => { if (motionPaused) target = offset; wake(); };
  function advance(amount) { target += amount; lastInput = performance.now(); if (reduced) offset = target; wake(); }
  $('#tunnel-prev').addEventListener('click', () => advance(1));
  $('#tunnel-next').addEventListener('click', () => advance(-1));
  host.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); advance(event.key === 'ArrowLeft' ? 1 : -1); }
  });
  host.addEventListener('pointerenter', () => { hovering = true; });
  host.addEventListener('pointerleave', () => { hovering = false; if (!dragging) wake(); });
  host.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    dragging = true; moved = false; dragStart = previousX = event.clientX; pointerId = event.pointerId;
    target = offset; lastInput = performance.now(); host.setPointerCapture(event.pointerId); wake();
  });
  host.addEventListener('pointermove', event => {
    if (!dragging || event.pointerId !== pointerId) return;
    moved ||= Math.abs(event.clientX - dragStart) > 5;
    target += (event.clientX-previousX) / (width < 600 ? 54 : 105);
    previousX = event.clientX; lastInput = performance.now();
    if (reduced) offset = target;
    wake();
  });
  function endDrag(event) {
    if (event.pointerId !== pointerId) return;
    dragging = false; pointerId = null; lastInput = performance.now();
    if (host.hasPointerCapture(event.pointerId)) host.releasePointerCapture(event.pointerId);
    if (!moved) host.focus({ preventScroll: true });
    wake();
  }
  host.addEventListener('pointerup', endDrag); host.addEventListener('pointercancel', endDrag);
  host.addEventListener('wheel', event => {
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) { event.preventDefault(); advance(-event.deltaX/150); }
  }, { passive: false });
  canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); cancelAnimationFrame(raf); host.classList.remove('ready'); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else wake(); });
  if ('IntersectionObserver' in window) new IntersectionObserver(entries => { inView = entries[0].isIntersecting; if (inView) wake(); else { cancelAnimationFrame(raf); raf=0; } }, { rootMargin: '100px' }).observe(host);
  new ResizeObserver(resize).observe(host);
  resize(); host.classList.add('ready'); wake();
}
createTunnel().catch(error => { console.warn('Galerie používá statickou variantu.', error.message); $('#motion-toggle').disabled = true; });
