// ---------- Lo que tú cambias ----------
// Deja '' en lo que no tengas y ese botón no aparece.
const ENLACES = {
  github: 'https://github.com/terrster',
  linkedin: '',
  correo: 'villegasonu@gmail.com',
  demo: 'que-tanto-salta/',
  codigo: 'https://github.com/terrster/terrster.github.io/tree/main/codigo/que-tanto-salta',
};
const BUSCO_CHAMBA = false; // true muestra que buscas vacante. Tu trabajo actual también lo puede leer

{
  const $ = (id) => document.getElementById(id);
  const raiz = document.documentElement;
  const azar = (a, b) => a + Math.random() * (b - a);

  // ---------- Enlaces ----------
  const boton = (texto, url) => {
    const a = document.createElement('a');
    a.className = 'boton'; a.textContent = texto; a.href = url;
    if (url.startsWith('http')) { a.target = '_blank'; a.rel = 'noopener'; }
    return a;
  };
  const poner = (id, lista) => lista.filter(([, url]) => url).forEach(([t, url]) => $(id).append(boton(t, url)));
  poner('enlaces-proyecto', [['Abrirlo', ENLACES.demo], ['Ver código', ENLACES.codigo]]);
  if (ENLACES.correo) {
    const a = document.createElement('a'), b = document.createElement('button');
    a.className = 'correo'; a.textContent = ENLACES.correo; a.href = `mailto:${ENLACES.correo}`;
    b.type = 'button'; b.className = 'boton'; b.textContent = 'Copiar correo';
    b.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(ENLACES.correo); b.textContent = 'Copiado'; } catch { b.textContent = 'Cópialo de arriba'; }
      setTimeout(() => { b.textContent = 'Copiar correo'; }, 2200);
    });
    $('directo').append(a, b);
  }
  poner('directo', [['LinkedIn', ENLACES.linkedin], ['GitHub', ENLACES.github]]);
  if (BUSCO_CHAMBA) { $('busco').textContent = 'Busco puesto Full Stack. También tomo freelance, si cabe.'; $('busco').hidden = false; }

  // ---------- Pausar efectos ----------
  const prefiere = matchMedia('(prefers-reduced-motion: reduce)');
  let quieto = prefiere.matches;
  function aplicarQuieto(v) {
    quieto = v;
    raiz.classList.toggle('quieto', v);
    $('pausa').textContent = v ? 'Activar efectos' : 'Pausar efectos';
    if (v) { ondas.length = 0; aCasa(); }
    despertar();
  }

  // ---------- Trama de cómic: puntos que crecen con el cursor y con cada rebote ----------
  const portada = document.querySelector('.portada');
  const lienzo = $('trama'), pincel = lienzo.getContext('2d');
  const ondas = [], PASO = 24;
  let ancho = 0, alto = 0, cursor = { x: -999, y: -999, f: 0, meta: 0 };

  function pintarTrama(ahora) {
    pincel.clearRect(0, 0, ancho, alto);
    pincel.fillStyle = '#16339f';
    pincel.beginPath();
    for (let j = 0, y = PASO / 2; y < alto + PASO; j++, y += PASO * .86) {
      const base = Math.max(0, (y / alto - .42) / .58) ** 1.4 * 11;
      for (let x = j % 2 ? 0 : PASO / 2; x < ancho + PASO; x += PASO) {
        let r = base;
        const d = Math.hypot(x - cursor.x, y - cursor.y);
        if (d < 190) r += (1 - d / 190) ** 2 * 11 * cursor.f;
        for (const o of ondas) {
          const t = (ahora - o.t) / 900, e = Math.abs(Math.hypot(x - o.x, y - o.y) - t * 520);
          if (e < 60) r += (1 - e / 60) * (1 - t) * o.f * 11;
        }
        if (r > .5) { r = Math.min(r, PASO * .56); pincel.moveTo(x + r, y); pincel.arc(x, y, r, 0, 7); }
      }
    }
    pincel.fill();
  }

  // ---------- El punto: gravedad, rebotes y regreso a casa ----------
  const forma = document.querySelector('.logo .punto');
  const caja = forma.getBBox();
  const punto = document.createElement('button');
  punto.id = 'punto'; punto.type = 'button'; punto.setAttribute('aria-label', 'Hacer saltar el punto');
  punto.innerHTML = `<svg viewBox="${caja.x} ${caja.y} ${caja.width} ${caja.height}" aria-hidden="true"><path d="${forma.getAttribute('d')}"/></svg>`;
  portada.append(punto);
  portada.classList.add('con-punto');

  let corriendo = false, sucia = true, antes = 0, visible = true;
  const G = 2600;
  const casa = { x: 0, y: 0, w: 1, h: 1 };
  const p = { x: 0, y: 0, vx: 0, vy: 0, a: 0, va: 0, est: 0, modo: 'casa', reposo: 0 };

  function medir() {
    const f = forma.getBoundingClientRect(), c = portada.getBoundingClientRect();
    Object.assign(casa, { x: f.left - c.left, y: f.top - c.top, w: f.width, h: f.height });
    punto.style.width = `${f.width}px`; punto.style.height = `${f.height}px`;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    ancho = portada.clientWidth; alto = portada.clientHeight;
    lienzo.width = ancho * dpr; lienzo.height = alto * dpr;
    pincel.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (p.modo === 'casa') aCasa();
    sucia = true; despertar();
  }
  function colocar() {
    const s = quieto ? 0 : p.est;
    punto.style.transform = `translate(${p.x}px, ${p.y}px) translateY(${s * casa.h / 2}px) scale(${1 + s * .6}, ${1 - s}) rotate(${p.a}rad)`;
  }
  function aCasa() { Object.assign(p, { x: casa.x, y: casa.y, vx: 0, vy: 0, a: 0, va: 0, est: 0, modo: 'casa' }); colocar(); }
  // Cada golpe le cambia el tono, siempre dentro de la paleta de la marca
  const TONOS = ['var(--verde)', 'var(--rosa)', 'var(--blanco)'];
  let tono = 0;
  function cambiarTono() {
    tono = (tono + 1) % TONOS.length;
    punto.querySelector('path').style.fill = TONOS[tono];
  }
  function golpe(fuerza) {
    p.est = Math.min(.45, fuerza / 2600);
    if (fuerza > 260) { cambiarTono(); ondas.push({ x: p.x + casa.w / 2, y: p.y + casa.h / 2, t: performance.now(), f: Math.min(1, fuerza / 1300) }); if (ondas.length > 4) ondas.shift(); }
  }
  function regresar() {
    const T = .85, dx = casa.x - p.x, dy = casa.y - p.y;
    Object.assign(p, { vx: dx / T, vy: (dy - .5 * G * T * T) / T, va: (Math.round(p.a / 6.283) * 6.283 - p.a) / T, modo: 'regreso', reposo: T });
  }
  function brincar() { if (quieto) return; Object.assign(p, { modo: 'cae', vy: -1150, vx: 0, va: 0, a: 0 }); despertar(); }

  function mover(dt) {
    p.est *= Math.exp(-dt * 11);
    if (p.modo === 'casa' || p.modo === 'mano') return;
    p.vy += G * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
    if (p.modo === 'regreso') {
      p.reposo -= dt;
      if (p.reposo <= 0) { const v = Math.abs(p.vy); p.x = casa.x; p.y = casa.y; p.a = 0; p.va = 0; p.vx = 0; golpe(v); p.vy = -v * .32; p.modo = 'cae'; }
      return;
    }
    if (p.modo === 'cae') { // rebota sobre su lugar en el logo
      if (p.y >= casa.y && p.vy > 0) { p.y = casa.y; golpe(p.vy); if (p.vy < 150) aCasa(); else p.vy *= -.5; }
      return;
    }
    const maxX = ancho - casa.w, piso = alto - casa.h;
    if (p.x < 0 || p.x > maxX) { golpe(Math.abs(p.vx)); p.x = Math.max(0, Math.min(maxX, p.x)); p.vx *= -.72; }
    if (p.y < 0 && p.vy < 0) { golpe(-p.vy); p.y = 0; p.vy *= -.6; }
    if (p.y > piso) { golpe(p.vy); p.y = piso; p.vy *= p.vy < 160 ? 0 : -.68; p.vx *= .86; p.va = p.vx / (casa.w / 2); }
    p.reposo = Math.abs(p.vx) + Math.abs(p.vy) < 60 && p.y >= piso - 1 ? p.reposo + dt : 0;
    if (p.reposo > .9 || (p.vida += dt) > 7) regresar();
  }

  // Arrastrar y aventar
  let mano = null;
  punto.addEventListener('pointerdown', (e) => {
    if (quieto || e.button) return;
    punto.setPointerCapture(e.pointerId);
    mano = { dx: e.clientX - p.x, dy: e.clientY - p.y, ini: [e.clientX, e.clientY], huella: [[e.clientX, e.clientY, e.timeStamp]] };
    p.modo = 'mano'; p.a = 0; despertar();
  });
  punto.addEventListener('pointermove', (e) => {
    if (!mano) return;
    p.x = e.clientX - mano.dx; p.y = e.clientY - mano.dy;
    mano.huella.push([e.clientX, e.clientY, e.timeStamp]);
    mano.huella = mano.huella.filter((h) => e.timeStamp - h[2] < 90);
  });
  const soltar = (e) => {
    if (!mano) return;
    const m = mano; mano = null;
    if (Math.hypot(e.clientX - m.ini[0], e.clientY - m.ini[1]) < 6) { aCasa(); brincar(); return; }
    const [x, y, t] = m.huella[0], dt = Math.max(16, e.timeStamp - t) / 1000, tope = (v) => Math.max(-2600, Math.min(2600, v));
    Object.assign(p, { vx: tope((e.clientX - x) / dt), vy: tope((e.clientY - y) / dt), va: azar(-6, 6), modo: 'libre', reposo: 0, vida: 0 });
    $('pista-texto').textContent = 'Siempre regresa.';
  };
  punto.addEventListener('pointerup', soltar);
  punto.addEventListener('pointercancel', () => { if (mano) { mano = null; regresar(); } });
  punto.addEventListener('click', (e) => { if (e.detail === 0) brincar(); }); // teclado
  portada.addEventListener('pointermove', (e) => { const c = portada.getBoundingClientRect(); cursor.x = e.clientX - c.left; cursor.y = e.clientY - c.top; cursor.meta = quieto ? 0 : 1; despertar(); });
  portada.addEventListener('pointerleave', () => { cursor.meta = 0; despertar(); });

  // Un solo ciclo, que se duerme cuando no hay nada que mover
    function ciclo(ahora) {
    const dt = Math.min(.032, (ahora - antes) / 1000 || 0); antes = ahora;
    while (ondas.length && ahora - ondas[0].t > 900) ondas.shift();
    cursor.f += (cursor.meta - cursor.f) * Math.min(1, dt * 9);
    mover(dt); colocar();
    const viva = ondas.length > 0 || cursor.f > .01 || cursor.meta > 0;
    if (viva || sucia) pintarTrama(ahora);
    sucia = viva; // un cuadro más para dejarla limpia
    const activo = p.modo !== 'casa' || p.est > .002 || ondas.length || Math.abs(cursor.meta - cursor.f) > .01;
    if (activo && visible) requestAnimationFrame(ciclo); else corriendo = false;
  }
  function despertar() { if (!corriendo && visible) { corriendo = true; antes = performance.now(); requestAnimationFrame(ciclo); } }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) despertar(); }).observe(portada);

  new ResizeObserver(medir).observe(portada);
  medir();
  document.fonts.ready.then(() => {
    medir();
    if (!quieto && scrollY < 80) { p.y = -casa.h - 40; p.vy = 0; p.modo = 'cae'; despertar(); }
  });

  // ---------- La banda se inclina con la velocidad del scroll ----------
  const banda = document.querySelector('.banda');
  let ultimoY = scrollY, sesgo = 0, enBanda = false;
  function inclinar() {
    sesgo += (Math.max(-14, Math.min(14, (scrollY - ultimoY) * .35)) - sesgo) * .18; ultimoY = scrollY;
    banda.style.setProperty('transform', Math.abs(sesgo) > .05 ? `skewX(${-sesgo}deg)` : 'none');
    if (Math.abs(sesgo) > .05) requestAnimationFrame(inclinar); else enBanda = false;
  }
  addEventListener('scroll', () => { if (!quieto && !enBanda) { enBanda = true; sesgo += .1; requestAnimationFrame(inclinar); } }, { passive: true });

  // ---------- Menú: marca la sección que se está viendo ----------
  const opciones = [...document.querySelectorAll('.menu a[href^="#"]:not(.inicio)')];
  const vigia = new IntersectionObserver((vistas) => {
    for (const v of vistas) {
      const a = opciones.find((o) => o.hash === `#${v.target.id}`);
      if (v.isIntersecting) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    }
  }, { rootMargin: '-45% 0px -50%' });
  opciones.forEach((o) => vigia.observe(document.querySelector(o.hash)));

  // ---------- Medidor de salto ----------
  const NIVELES = [
    'Una persona, un flujo. Sale sin drama.',
    'Un equipo lo va a usar. Un flujo completo primero.',
    'Ya hay datos o sistemas de por medio. Se parte en entregas.',
    'Hay dinero o varios sistemas. Primero un parche seguro.',
    'Clientes, dinero y todo conectado. Se puede, pero no para hoy.',
  ];
  const rayas = [...document.querySelectorAll('#medidor g')], canguro = $('canguro');
  let altura = 0;
  function saltar(n) {
    rayas.forEach((g, i) => g.classList.toggle('activa', i === n - 1));
    $('salto-texto').textContent = NIVELES[n - 1];
    const meta = -(n * 48 + 16);
    canguro.style.transform = `translateY(${meta}px)`;
    if (!quieto) canguro.animate([{ transform: `translateY(${altura}px)` }, { transform: 'translateY(0px)', offset: .3, easing: 'ease-out' }, { transform: `translateY(${meta - 16}px)`, offset: .8, easing: 'ease-in' }, { transform: `translateY(${meta}px)` }], { duration: 620 });
    altura = meta;
  }
  $('salto').addEventListener('input', (e) => saltar(+e.target.value));
  saltar(+$('salto').value);

  // ---------- Stickers ----------
  let capa = 1;
  for (const s of document.querySelectorAll('.mesa > button')) {
    const mesa = s.parentElement;
    let t = null;
    const pos = { x: 0, y: 0 };
    const poner = () => { s.style.translate = `${pos.x}px ${pos.y}px`; };
    const limitar = () => {
      pos.x = Math.max(-s.offsetLeft - 20, Math.min(mesa.clientWidth - s.offsetLeft - s.offsetWidth + 20, pos.x));
      pos.y = Math.max(-s.offsetTop - 20, Math.min(mesa.clientHeight - s.offsetTop - s.offsetHeight + 20, pos.y));
    };
    s.addEventListener('pointerdown', (e) => { if (e.button) return; s.setPointerCapture(e.pointerId); t = { x: e.clientX - pos.x, y: e.clientY - pos.y }; s.style.zIndex = ++capa; s.classList.add('agarrado'); });
    s.addEventListener('pointermove', (e) => { if (!t) return; pos.x = e.clientX - t.x; pos.y = e.clientY - t.y; limitar(); poner(); });
    const fin = () => { if (!t) return; t = null; s.classList.remove('agarrado'); s.style.setProperty('--r', `${azar(-9, 9).toFixed(1)}deg`); };
    s.addEventListener('pointerup', fin); s.addEventListener('pointercancel', fin);
    s.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[e.key];
      if (!d) return;
      e.preventDefault(); pos.x += d[0]; pos.y += d[1]; s.style.zIndex = ++capa; limitar(); poner();
    });
  }

  $('jaladera').addEventListener('click', () => {
    const abierto = $('cajon').classList.toggle('abierto');
    $('jaladera').setAttribute('aria-expanded', abierto);
    $('jaladera').lastChild.textContent = abierto ? 'Cerrar el cajón' : 'Abrir el cajón';
  });

  // ---------- Entradas: el recibo se imprime ----------
  const entradas = new IntersectionObserver((vistas) => {
    for (const v of vistas) if (v.isIntersecting) {
      entradas.unobserve(v.target);
      v.target.classList.add('visto');
    }
  }, { threshold: .3 });
  document.querySelectorAll('.exp').forEach((e) => entradas.observe(e));

  // ---------- Terminal ----------
  const salida = $('salida');
  const COMANDOS = {
    ayuda: () => `Comandos: ${Object.keys(COMANDOS).join(', ')}`,
    'quien-soy': () => 'Jhon, desarrollador Full Stack en crédito desde 2023.',
    experiencia: () => 'Full Stack en financieras mexicanas desde 2023.\nContratos que se hacían a mano y ahora salen solos.\nNo lo puedo enseñar, pero sí platicar.',
    stack: () => 'En producción: React, Node.js, Mongo, SQL, Git, Docker, AWS.\nPracticado: Vue, Python.',
    proyectos: () => 'El último tamal: concurrencia.\nEl Excel de Lupita: migración que se deshace.\nRepechaje: CRM con reglas y contratos.\n¿Qué tanto salta?: alcances claros.',
    contacto: () => [ENLACES.correo, ENLACES.linkedin, ENLACES.github].filter(Boolean).join('\n'),
    canguro: () => { portada.scrollIntoView({ behavior: quieto ? 'auto' : 'smooth' }); setTimeout(() => { aCasa(); brincar(); }, 700); return '¿Qué tanto quieres que salte?'; },
    limpiar: () => { salida.replaceChildren(); return ''; },
  };
  function ejecutar(texto) {
    const c = texto.trim().toLowerCase();
    if (!c) return;
    const linea = document.createElement('div'), marca = document.createElement('b');
    marca.textContent = '~/jhon $ '; linea.append(marca, texto.trim()); salida.append(linea);
    const r = Object.hasOwn(COMANDOS, c) ? COMANDOS[c]() : `No conozco "${c}". Escribe ayuda.`;
    if (r) { const d = document.createElement('div'); d.textContent = r; salida.append(d); }
    salida.scrollTop = salida.scrollHeight;
  }
  $('terminal').addEventListener('submit', (e) => { e.preventDefault(); ejecutar($('comando').value); $('comando').value = ''; });
  for (const c of ['experiencia', 'proyectos', 'stack', 'contacto', 'canguro']) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = c; b.addEventListener('click', () => ejecutar(c)); $('atajos').append(b);
  }
  ejecutar('quien-soy');

  $('pausa').addEventListener('click', () => aplicarQuieto(!quieto));
  prefiere.addEventListener('change', (e) => aplicarQuieto(e.matches));
  if (quieto) aplicarQuieto(true);

  console.log('%cJHON.', 'font: 700 40px sans-serif; color: #33b33a', '\nSi estás leyendo esto, nos vamos a llevar bien.');
}
