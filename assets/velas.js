/* 19 velas — invitación sorpresa: sobre de terciopelo con cinta que se jala, una velita por día
   con una nota, recordatorio en el calendario, el plan del día y "¿Aceptas?".
   El contenido llega cifrado (datos.enc); la clave viaja en el #fragmento del link. */
(() => {
  'use strict';

  const app = document.getElementById('app');
  const params = new URLSearchParams(location.search);
  const ZONA = 'America/Bogota';
  const CARGA_MS = 1100;   // tiempo con el dedo en la mecha para prenderla
  const reducido = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esperar = (ms) => new Promise((r) => setTimeout(r, reducido() ? Math.min(ms, 200) : ms));

  function h(tag, props = {}, ...hijos) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k === 'html') n.innerHTML = v;            // solo SVG generado aquí
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    }
    for (const c of hijos.flat()) if (c != null && c !== false && c !== '') n.append(c);
    return n;
  }

  const slug = (location.pathname.match(/\/v\/([^/]+)/) || [])[1] || 'velas';
  const CLAVE = `velas:${slug}`;
  const memoria = {
    leer() { try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch { return {}; } },
    escribir(v) { try { localStorage.setItem(CLAVE, JSON.stringify(v)); } catch { /* privado */ } },
  };
  let estado = { abierto: false, encendidas: [], acepto: false, ...memoria.leer() };
  const guardar = () => memoria.escribir(estado);
  let datos = null;

  /* ---------- Fechas (hora de Bogotá) ---------- */

  const pad = (n) => String(n).padStart(2, '0');
  function hoyISO() {
    const forzado = params.get('hoy');                       // solo para probar
    if (/^\d{4}-\d{2}-\d{2}$/.test(forzado || '')) return forzado;
    const b = new Date(Date.now() - 5 * 3600e3);
    return `${b.getUTCFullYear()}-${pad(b.getUTCMonth() + 1)}-${pad(b.getUTCDate())}`;
  }
  const mesBase = () => datos.fecha.slice(0, 8);             // "2026-12-"
  const fechaVela = (n) => `${mesBase()}${pad(n)}`;
  const totalVelas = () => Number(datos.fecha.slice(8, 10));
  // Cada velita abre a la hora de apertura (por defecto 7:00 p. m.), para que la carta del día ya esté escrita.
  const apertura = () => datos.apertura || '19:00';
  function ahoraHHMM() {
    if (/^\d{4}-\d{2}-\d{2}$/.test(params.get('hoy') || '')) return '23:59';   // en pruebas, el día ya abrió
    const b = new Date(Date.now() - 5 * 3600e3);
    return `${pad(b.getUTCHours())}:${pad(b.getUTCMinutes())}`;
  }
  // "habilitadas": velitas que Bayron abrió antes de tiempo (sin esperar la hora ni el día).
  const disponible = (n) => (datos.habilitadas || []).includes(n)
    || fechaVela(n) < hoyISO() || (fechaVela(n) === hoyISO() && ahoraHHMM() >= apertura());
  function hora12(hhmm) {
    const [hh, mm] = hhmm.split(':').map(Number);
    return `${hh % 12 || 12}:${pad(mm)} ${hh < 12 ? 'a. m.' : 'p. m.'}`;
  }
  function fechaLarga(iso, conDia = false) {
    const [y, m, d] = iso.split('-').map(Number);
    const opciones = conDia ? { weekday: 'long', day: 'numeric', month: 'long' } : { day: 'numeric', month: 'long' };
    const p = Object.fromEntries(new Intl.DateTimeFormat('es-CO', { ...opciones, timeZone: 'UTC' })
      .formatToParts(new Date(Date.UTC(y, m - 1, d, 12))).map((x) => [x.type, x.value]));
    return conDia ? `${p.weekday} ${p.day} de ${p.month}` : `${p.day} de ${p.month}`;
  }
  const capitalizar = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  function momentoLlegada() {
    const [y, m, d] = datos.fecha.split('-').map(Number);
    const [hh, mm] = (datos.llegada || '17:00').split(':').map(Number);
    return Date.UTC(y, m - 1, d, hh + 5, mm);                // Bogotá = UTC-5, sin horario de verano
  }

  /* ---------- Ambiente: brasas flotando ---------- */

  function ambiente() {
    const capa = document.querySelector('.ambiente');
    if (!capa || reducido()) return;
    for (let i = 0; i < 26; i++) {
      const b = h('span', { class: 'brasa' });
      b.style.left = `${Math.random() * 100}%`;
      b.style.setProperty('--tam', `${2 + Math.random() * 4}px`);
      b.style.setProperty('--dur', `${9 + Math.random() * 12}s`);
      b.style.setProperty('--retraso', `${-Math.random() * 20}s`);
      b.style.setProperty('--deriva', `${(Math.random() - 0.5) * 80}px`);
      capa.append(b);
    }
  }

  /* ---------- 1. Sobre con cinta ---------- */

  const LAZO = `
    <svg viewBox="0 0 160 120" aria-hidden="true">
      <defs>
        <linearGradient id="oro" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#F3DFA2"/><stop offset=".45" stop-color="#C9A45C"/><stop offset="1" stop-color="#8C6A2E"/>
        </linearGradient>
      </defs>
      <path d="M80 58 C58 30 18 26 14 46 C10 66 50 72 80 62 Z" fill="url(#oro)"/>
      <path d="M80 58 C102 30 142 26 146 46 C150 66 110 72 80 62 Z" fill="url(#oro)"/>
      <path d="M76 62 C66 82 54 102 44 116 L58 112 L64 120 C72 100 78 82 82 64 Z" fill="url(#oro)"/>
      <path d="M84 62 C94 82 106 102 116 116 L102 112 L96 120 C88 100 82 82 78 64 Z" fill="url(#oro)"/>
      <ellipse cx="80" cy="60" rx="11" ry="9" fill="url(#oro)" stroke="rgba(90,60,20,.35)"/>
      <path d="M30 46 C44 42 60 48 74 56 M130 46 C116 42 100 48 86 56" fill="none" stroke="rgba(90,60,20,.3)" stroke-width="1.5"/>
    </svg>`;

  function sobre() {
    const lazo = h('div', { class: 'lazo', html: LAZO });
    const caja = h('div', { class: 'sobre', role: 'button', tabindex: '0', 'aria-label': 'Jala la cinta para abrir la carta' },
      h('div', { class: 'sobre__fondo' }),
      h('div', { class: 'sobre__carta' }, h('span', { text: '19 · XII' })),
      h('div', { class: 'sobre__frente' }),
      h('div', { class: 'sobre__solapa' }),
      h('div', { class: 'cinta cinta--v' }), h('div', { class: 'cinta cinta--h' }),
      lazo);
    const pista = h('p', { class: 'sobre-pista', text: 'Jala la cinta 🎀' });
    const escena = h('section', { class: 'sobre-escena' },
      h('p', { class: 'sobre-para', text: `Para ${datos.para}` }), caja, pista);
    app.append(escena);

    let inicio = null;
    let toques = 0;
    let abierto = false;
    const desatar = async (dx = 0, dy = 120) => {
      if (abierto) return;
      abierto = true;
      const ang = Math.atan2(dy, dx);
      lazo.style.setProperty('--sx', `${Math.cos(ang) * 260}px`);
      lazo.style.setProperty('--sy', `${Math.sin(ang) * 260}px`);
      caja.classList.add('desatado');
      pista.classList.add('oculta');
      await esperar(700);
      caja.classList.add('abierto');
      await esperar(1700);
      escena.classList.add('saliendo');
      await esperar(600);
      escena.remove();
      estado.abierto = true;
      guardar();
      cartaInicial();
    };
    caja.addEventListener('pointerdown', (e) => {
      if (abierto) return;
      inicio = { x: e.clientX, y: e.clientY };
      caja.setPointerCapture(e.pointerId);
      lazo.classList.add('jalando');
    });
    caja.addEventListener('pointermove', (e) => {
      if (!inicio || abierto) return;
      const dx = e.clientX - inicio.x;
      const dy = e.clientY - inicio.y;
      const d = Math.hypot(dx, dy);
      const k = Math.min(1, d / 260);
      lazo.style.transform = `translate(calc(-50% + ${dx * 0.55}px), calc(-50% + ${dy * 0.55}px)) rotate(${dx * 0.08}deg) scale(${1 + k * 0.1})`;
      if (d > 80) { inicio = null; lazo.style.transform = ''; desatar(dx, dy); }
    });
    const soltar = () => {
      if (!inicio || abierto) return;
      inicio = null;
      lazo.classList.remove('jalando');
      lazo.style.transform = '';
      toques += 1;
      pista.textContent = toques >= 2 ? 'Así, desliza el dedo sobre el moño 👆' : 'Jala la cinta 🎀';
      pista.classList.remove('sacude'); void pista.offsetWidth; pista.classList.add('sacude');
      if (toques >= 3) desatar();
    };
    caja.addEventListener('pointerup', soltar);
    caja.addEventListener('pointercancel', soltar);
    caja.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); desatar(); } });
  }

  /* ---------- 2. La página ---------- */

  function revelarAlBajar(raiz) {
    const nodos = raiz.querySelectorAll('.revelar');
    if (!('IntersectionObserver' in window) || reducido()) { nodos.forEach((n) => n.classList.add('visto')); return; }
    const io = new IntersectionObserver((entradas) => {
      for (const en of entradas) if (en.isIntersecting) { en.target.classList.add('visto'); io.unobserve(en.target); }
    }, { threshold: 0.15 });
    nodos.forEach((n) => io.observe(n));
  }

  function pagina(recienAbierta = false) {
    const total = totalVelas();
    const hoy = hoyISO();
    const pagina = h('div', { class: `pagina${recienAbierta ? ' entra' : ''}` },
      h('header', { class: 'hero' },
        h('p', { class: 'eyebrow', text: `Para ${datos.para}` }),
        h('h1', { class: 'hero__fecha', text: capitalizar(fechaLarga(datos.fecha, true)) }),
        h('p', { class: 'hero__sub', text: datos.subtitulo }),
        h('div', { class: 'hero__llamita', 'aria-hidden': 'true' }, h('span', { class: 'llama llama--grande' }), h('span', { class: 'hero__mecha' }), h('span', { class: 'hero__vela' })),
        h('p', { class: 'hero__bajar', text: 'Desliza hacia abajo' })),
      datos.carta && h('section', { class: 'bloque revelar' }, h('p', { class: 'carta', text: datos.carta }), h('p', { class: 'firma', text: `— ${datos.de}` })),
      cuentaRegresiva(),
      seccionVelas(total, hoy),
      recordatorio(total, hoy),
      seccionPlan(),
      datos.vestuario && h('section', { class: 'bloque revelar' }, h('p', { class: 'eyebrow', text: 'El atuendo' }), h('p', { class: 'vestuario', text: datos.vestuario })),
      aceptas(),
      h('footer', { class: 'pie' }, h('p', { class: 'firma', text: `Con todo mi amor, ${datos.de}` })));
    app.append(pagina);
    revelarAlBajar(pagina);
    if (recienAbierta) window.scrollTo(0, 0);
  }

  function cuentaRegresiva() {
    const partes = ['días', 'horas', 'min', 'seg'].map((n) => h('div', { class: 'cuenta__parte' }, h('b', { text: '00' }), h('small', { text: n })));
    const meta = momentoLlegada();
    const nota = h('p', { class: 'cuenta__nota' });
    const tic = () => {
      const s = Math.max(0, Math.floor((meta - Date.now()) / 1000));
      [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60]
        .forEach((v, i) => { partes[i].firstChild.textContent = pad(v); });
      nota.textContent = s > 0 ? 'para que empiece' : 'Llegó el día. 🕯️';
    };
    tic();
    setInterval(tic, 1000);
    return h('section', { class: 'bloque bloque--cuenta revelar' },
      h('p', { class: 'eyebrow', text: 'Faltan' }), h('div', { class: 'cuenta' }, partes), nota);
  }

  /* ---------- Las velitas ---------- */

  function seccionVelas(total, hoy) {
    const estadoTxt = h('p', { class: 'velas__estado', 'aria-live': 'polite' });
    const grid = h('div', { class: 'velas' });
    const velas = [];
    const actualizar = () => {
      const pendientes = velas.filter((v) => v.classList.contains('disponible')).length;
      const prendidas = estado.encendidas.length;
      if (hoy < fechaVela(1)) estadoTxt.textContent = `La primera se prende el ${fechaLarga(fechaVela(1))} a las ${hora12(apertura())}`;
      else if (pendientes > 0) estadoTxt.textContent = pendientes === 1 ? 'Tienes una velita esperando. Tócala.' : `Tienes ${pendientes} velitas esperando. Tócalas.`;
      else if (prendidas >= total) estadoTxt.textContent = 'Las 19 están prendidas. Hoy es el día. 🕯️';
      else if (hoy <= datos.fecha && !disponible(Number(hoy.slice(8, 10)))) estadoTxt.textContent = `Llevas ${prendidas}. La de hoy se prende a las ${hora12(apertura())}`;
      else estadoTxt.textContent = `Llevas ${prendidas}. Mañana te espera otra.`;
    };

    for (let n = 1; n <= total; n++) {
      const v = h('button', { class: 'vela', type: 'button', 'data-dia': n, 'aria-label': `Velita ${n}, ${fechaLarga(fechaVela(n))}` },
        h('span', { class: 'vela__llama', 'aria-hidden': 'true' }, h('span', { class: 'llama' })),
        h('span', { class: 'vela__mecha', 'aria-hidden': 'true' }),
        h('span', { class: 'vela__cuerpo', 'aria-hidden': 'true' }, h('span', { class: 'vela__num', text: n })),
        h('span', { class: 'vela__fecha', text: `${n} dic` }));
      const pintar = () => {
        const prendida = estado.encendidas.includes(n);
        v.classList.toggle('encendida', prendida);
        v.classList.toggle('disponible', !prendida && disponible(n));
        v.classList.toggle('bloqueada', !disponible(n));
        v.classList.toggle('hoy', fechaVela(n) === hoy);
      };
      pintar();
      let timer = null;
      const cancelar = () => { clearTimeout(timer); timer = null; v.classList.remove('prendiendo'); };
      const encender = () => {
        cancelar();
        if (!estado.encendidas.includes(n)) { estado.encendidas.push(n); guardar(); }
        pintar();
        actualizar();
        if (navigator.vibrate && navigator.userActivation?.hasBeenActive) try { navigator.vibrate(30); } catch { /* nada */ }
        setTimeout(() => nota(n), reducido() ? 0 : 650);
      };
      v.addEventListener('pointerdown', (e) => {
        if (!v.classList.contains('disponible')) return;
        e.preventDefault();
        v.classList.add('prendiendo');
        if (!timer) timer = setTimeout(encender, CARGA_MS);   // basta un toque: la llama crece sola
      });
      v.addEventListener('contextmenu', (e) => e.preventDefault());
      v.addEventListener('click', () => {
        if (v.classList.contains('encendida')) nota(n);
        else if (v.classList.contains('bloqueada')) aviso(fechaVela(n) === hoy ? `Esta se prende hoy a las ${hora12(apertura())} 🔒` : `Esta se prende el ${fechaLarga(fechaVela(n))}. 🔒`);
      });
      v.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && v.classList.contains('disponible')) { e.preventDefault(); encender(); } });
      velas.push(v);
      grid.append(v);
    }
    actualizar();
    return h('section', { class: 'bloque bloque--velas revelar' },
      h('p', { class: 'eyebrow', text: 'Diciembre' }),
      h('h2', { class: 'titulo', text: datos.titulo }),
      h('p', { class: 'texto', text: 'Cada día se prende una y trae una carta. Toca la velita de hoy.' }),
      grid, estadoTxt);
  }

  // Carta del día (si ya la escribió) con la pista como posdata; si no, solo la pista.
  // La carta llega a oscuras: ella la ilumina pasando "su velita" (el dedo) por encima.
  function revelable(nodo, n) {
    if ((estado.leidas || []).includes(n) || reducido()) return [nodo];
    const lienzo = h('canvas', { class: 'revelable__sombra', 'aria-hidden': 'true' });
    const luz = h('span', { class: 'revelable__luz', 'aria-hidden': 'true' }, h('span', { class: 'llama' }));
    const caja = h('div', { class: 'revelable' }, nodo, lienzo, luz);
    const pista = h('p', { class: 'revelable__pista', text: 'Pasa tu velita por encima para leerla 🕯️' });
    const todo = h('button', { class: 'revelable__todo', type: 'button', text: 'Encenderla toda' });
    const ctx = lienzo.getContext('2d');
    const N = 14;
    const celdas = new Set();
    let w = 0;
    let alto = 0;
    let listo = false;
    let ultimo = null;

    const preparar = () => {
      w = caja.clientWidth;
      alto = caja.clientHeight;
      if (!w || !alto) return false;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      lienzo.width = Math.round(w * dpr);
      lienzo.height = Math.round(alto * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const g = ctx.createRadialGradient(w / 2, alto / 2, 10, w / 2, alto / 2, Math.max(w, alto));
      g.addColorStop(0, 'rgba(46, 12, 20, .94)');
      g.addColorStop(1, 'rgba(20, 8, 11, .985)');
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, alto);
      return true;
    };
    const terminar = () => {
      if (listo) return;
      listo = true;
      caja.classList.add('iluminada');
      pista.textContent = 'Ya la puedes leer toda. 💛';
      todo.hidden = true;
      estado.leidas = [...new Set([...(estado.leidas || []), n])];
      guardar();
      setTimeout(() => { lienzo.remove(); luz.remove(); }, 1200);
    };
    const iluminar = (x, y) => {
      const r = Math.max(46, w * 0.15);
      ctx.globalCompositeOperation = 'destination-out';
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.55, 'rgba(0,0,0,.85)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < N; i++) {
        for (let j = 0; j < N; j++) {
          if (Math.hypot((i + 0.5) * (w / N) - x, (j + 0.5) * (alto / N) - y) < r * 0.75) celdas.add(i * N + j);
        }
      }
      if (celdas.size / (N * N) > 0.55) terminar();
    };
    const punto = (e) => { const b = caja.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
    const mover = (p) => {
      luz.style.left = `${p.x}px`;
      luz.style.top = `${p.y}px`;
      if (ultimo) {
        const d = Math.hypot(p.x - ultimo.x, p.y - ultimo.y);
        for (let t = 12; t < d; t += 12) iluminar(ultimo.x + ((p.x - ultimo.x) * t) / d, ultimo.y + ((p.y - ultimo.y) * t) / d);
      }
      iluminar(p.x, p.y);
      ultimo = p;
    };
    lienzo.addEventListener('pointerdown', (e) => {
      if (listo) return;
      e.preventDefault();
      lienzo.setPointerCapture(e.pointerId);
      caja.classList.add('alumbrando');
      ultimo = null;
      mover(punto(e));
    });
    lienzo.addEventListener('pointermove', (e) => {
      if (listo) return;
      if (e.pointerType === 'mouse' || caja.classList.contains('alumbrando')) {
        if (e.pointerType === 'mouse') caja.classList.add('alumbrando');
        mover(punto(e));
      }
    });
    const soltar = () => { caja.classList.remove('alumbrando'); ultimo = null; };
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => lienzo.addEventListener(ev, soltar));
    todo.addEventListener('click', terminar);
    const ro = new ResizeObserver(() => { if (preparar()) ro.disconnect(); });
    ro.observe(caja);
    return [caja, pista, todo];
  }

  // Carta del día (texto o foto de la carta a mano) con la pista como posdata; si no hay carta, solo la pista.
  function cuerpoCarta(carta, pista, n) {
    if (!carta) return [h('p', { class: 'nota__texto', text: pista })];
    const contenido = typeof carta === 'object' && carta.imagen
      ? h('img', { class: 'nota__manuscrito', src: carta.imagen, alt: carta.texto || 'Carta escrita a mano' })
      : h('div', { class: 'nota__carta' }, carta.split(/\n\s*\n/).map((p) => h('p', { text: p.trim() })));
    return [
      ...revelable(contenido, n),
      h('p', { class: 'nota__firma', text: `— ${datos.de}` }),
      pista && h('p', { class: 'nota__pista' }, h('span', { text: 'Pista del día' }), pista),
    ];
  }

  function cartaInicial() {
    const seguir = h('button', { class: 'btn', type: 'button', text: 'Ver mis 19 velitas 🕯️' });
    const escena = h('section', { class: 'carta-escena' },
      h('article', { class: 'nota nota--grande' },
        h('p', { class: 'eyebrow', text: `Para ${datos.para}` }),
        h('div', { class: 'nota__carta' }, (datos.carta || '').split(/\n\s*\n/).map((p) => h('p', { text: p.trim() }))),
        h('p', { class: 'nota__firma', text: `— ${datos.de}` }),
        seguir));
    app.append(escena);
    requestAnimationFrame(() => requestAnimationFrame(() => escena.classList.add('visible')));
    seguir.addEventListener('click', async () => {
      escena.classList.remove('visible');
      await esperar(500);
      escena.remove();
      pagina(true);
    });
  }

  function nota(n) {
    const cerrar = () => { capa.classList.remove('visible'); setTimeout(() => capa.remove(), 350); };
    const capa = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', onclick: (e) => { if (e.target === capa) cerrar(); } },
      h('article', { class: 'nota' },
        h('span', { class: 'llama llama--nota', 'aria-hidden': 'true' }),
        h('p', { class: 'eyebrow', text: `Velita ${n} · ${fechaLarga(fechaVela(n))}` }),
        ...cuerpoCarta(datos.cartas?.[n - 1], datos.notas[n - 1], n),
        h('button', { class: 'btn btn-claro', type: 'button', text: 'Cerrar', onclick: cerrar })));
    document.body.append(capa);
    requestAnimationFrame(() => requestAnimationFrame(() => capa.classList.add('visible')));
    capa.querySelector('button').focus({ preventScroll: true });
  }

  function aviso(texto) {
    document.querySelector('.aviso')?.remove();
    const a = h('div', { class: 'aviso', role: 'status', text: texto });
    document.body.append(a);
    requestAnimationFrame(() => a.classList.add('visible'));
    setTimeout(() => { a.classList.remove('visible'); setTimeout(() => a.remove(), 400); }, 2400);
  }

  /* ---------- Recordatorio diario ---------- */

  function linkLimpio() { return `${location.origin}${location.pathname}${location.hash}`; }

  function recordatorio(total, hoy) {
    const manana = (iso) => { const [y, m, d] = iso.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1, d + 1)); return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`; };
    const primero = hoy < fechaVela(1) ? fechaVela(1) : (ahoraHHMM() < apertura() ? hoy : manana(hoy));
    const restantes = total - Number(primero.slice(8, 10)) + 1;
    if (restantes <= 0 || hoy > datos.fecha) return null;
    const hora = h('input', { type: 'time', value: apertura(), class: 'hora', 'aria-label': 'Hora del recordatorio' });
    const marca = (hhmm, sumarMin = 0) => {
      const [y, m, d] = primero.split('-').map(Number);
      const [hh, mm] = hhmm.split(':').map(Number);
      return new Date(Date.UTC(y, m - 1, d, hh, mm + sumarMin)).toISOString().slice(0, 19).replace(/[-:]/g, '');
    };
    const titulo = '🕯️ Hoy toca prender tu velita';
    const detalle = `Prende la velita de hoy aquí: ${linkLimpio()}`;
    const google = h('a', { class: 'btn', target: '_blank', rel: 'noopener', text: 'Google Calendar' });
    const actualizarGoogle = () => {
      const p = new URLSearchParams({
        action: 'TEMPLATE', text: titulo, details: detalle, ctz: ZONA,
        dates: `${marca(hora.value || apertura())}/${marca(hora.value || apertura(), 10)}`,
        recur: `RRULE:FREQ=DAILY;COUNT=${restantes}`,
      });
      google.href = `https://calendar.google.com/calendar/render?${p}`;
    };
    actualizarGoogle();
    hora.addEventListener('input', actualizarGoogle);
    const apple = h('button', { class: 'btn btn-claro', type: 'button', text: 'Calendario del iPhone o iPad' });
    apple.addEventListener('click', () => {
      const ics = [
        'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Invita//Velas//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
        'BEGIN:VTIMEZONE', `TZID:${ZONA}`, 'BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:-0500', 'TZOFFSETTO:-0500', 'TZNAME:-05', 'END:STANDARD', 'END:VTIMEZONE',
        'BEGIN:VEVENT', `UID:${slug}-velitas@invita`,
        `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')}`,
        `DTSTART;TZID=${ZONA}:${marca(hora.value || apertura())}`, `DTEND;TZID=${ZONA}:${marca(hora.value || apertura(), 10)}`,
        `RRULE:FREQ=DAILY;COUNT=${restantes}`, `SUMMARY:${titulo}`,
        `DESCRIPTION:${detalle.replace(/([,;])/g, '\\$1')}`, `URL:${linkLimpio()}`,
        'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${titulo}`, 'TRIGGER:PT0M', 'END:VALARM',
        'END:VEVENT', 'END:VCALENDAR',
      ].join('\r\n') + '\r\n';
      const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
      if (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) location.href = url;
      else { const a = h('a', { href: url, download: 'velitas.ics' }); document.body.append(a); a.click(); a.remove(); }
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    });
    return h('section', { class: 'bloque revelar' },
      h('p', { class: 'eyebrow', text: 'Para que no se te olvide' }),
      h('h2', { class: 'titulo titulo--chico', text: '¿Te aviso cada día?' }),
      h('p', { class: 'texto', text: `Cada velita se prende a las ${hora12(apertura())} Agrégalo a tu calendario y te llega un aviso diario hasta el 19.` }),
      h('label', { class: 'hora-etiqueta' }, 'Avísame a las ', hora),
      h('div', { class: 'acciones' }, google, apple));
  }

  /* ---------- El día ---------- */

  function seccionPlan() {
    if (!datos.plan?.length) return null;
    return h('section', { class: 'bloque revelar' },
      h('p', { class: 'eyebrow', text: capitalizar(fechaLarga(datos.fecha, true)) }),
      h('h2', { class: 'titulo', text: 'El día' }),
      h('ol', { class: 'plan' }, datos.plan.map((p) => h('li', { class: 'plan__paso' },
        h('span', { class: 'plan__icono', 'aria-hidden': 'true', text: p.icono || '✦' }),
        h('div', {}, h('p', { class: 'plan__hora', text: p.hora }), h('p', { class: 'plan__texto', text: p.texto }))))));
  }

  /* ---------- ¿Aceptas? ---------- */

  function aceptas() {
    const seccion = h('section', { class: 'bloque bloque--aceptas revelar' });
    const confirmar = () => {
      seccion.replaceChildren(
        h('p', { class: 'eyebrow', text: 'Aceptado' }),
        h('h2', { class: 'titulo', text: 'Sabía que dirías que sí 🕯️' }),
        datos.whatsapp && h('a', {
          class: 'btn', target: '_blank', rel: 'noopener',
          href: `https://api.whatsapp.com/send?phone=${datos.whatsapp}&text=${encodeURIComponent('¡Acepto! 🕯️ Ya empecé a prender mis velitas. Nos vemos el 19.')}`,
          text: `Contarle a ${datos.de}`,
        }));
    };
    if (estado.acepto) { confirmar(); return seccion; }
    const si = h('button', { class: 'btn', type: 'button', text: 'Sí' });
    const no = h('button', { class: 'btn btn-claro btn-huye', type: 'button', text: 'No' });
    const arena = h('div', { class: 'arena' }, si, no);
    const frase = h('p', { class: 'texto reaccion', 'aria-live': 'polite' });
    const frases = ['Uy, casi 😏', 'Ese botón no quiere, jaja', 'El No se fue a prender una velita 🕯️'];
    let intentos = 0;
    let ultima = 0;
    const huir = (e) => {
      if (e) e.preventDefault();
      const t = performance.now();
      if (t - ultima < 450 || !no.isConnected) return;
      ultima = t;
      intentos += 1;
      frase.textContent = frases[Math.min(intentos, frases.length) - 1];
      if (intentos >= frases.length) { no.classList.add('se-va'); setTimeout(() => no.remove(), 400); return; }
      // Siempre se mueve: escoge, entre varios puntos libres, el más lejos del dedo y de donde estaba.
      const ra = arena.getBoundingClientRect();
      const toque = e?.changedTouches?.[0] || e;
      const w = no.offsetWidth;
      const alto = no.offsetHeight;
      const desde = toque && 'clientX' in toque
        ? { x: toque.clientX - ra.left, y: toque.clientY - ra.top }
        : { x: no.offsetLeft + w / 2, y: no.offsetTop + alto / 2 };
      const W = Math.max(0, arena.clientWidth - w);
      const H = Math.max(0, arena.clientHeight - alto);
      const r = { l: si.offsetLeft - 16, r: si.offsetLeft + si.offsetWidth + 16, t: si.offsetTop - 16, b: si.offsetTop + si.offsetHeight + 16 };
      const candidatos = [[0, 0], [W, 0], [0, H], [W, H], [W / 2, 0], [W / 2, H]];
      for (let k = 0; k < 40; k++) candidatos.push([Math.random() * W, Math.random() * H]);
      let mejor = null;
      let puntaje = -Infinity;
      for (const [x, y] of candidatos) {
        if (x < r.r && x + w > r.l && y < r.b && y + alto > r.t) continue;
        const dToque = Math.hypot(x + w / 2 - desde.x, y + alto / 2 - desde.y);
        const dAntes = Math.hypot(x - no.offsetLeft, y - no.offsetTop);
        if (dAntes < 60) continue;
        const p = Math.min(dToque, 220) + dAntes * 0.3;
        if (p > puntaje) { puntaje = p; mejor = [x, y]; }
      }
      if (mejor) { no.style.left = `${mejor[0]}px`; no.style.top = `${mejor[1]}px`; }
    };
    no.addEventListener('touchstart', huir, { passive: false });
    no.addEventListener('pointerdown', huir);
    no.addEventListener('click', (e) => { e.preventDefault(); huir(); });
    no.addEventListener('focus', () => { huir(); si.focus({ preventScroll: true }); });
    arena.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || !no.isConnected) return;
      const b = no.getBoundingClientRect();
      if (Math.hypot(e.clientX - (b.left + b.width / 2), e.clientY - (b.top + b.height / 2)) < 80) huir();
    });
    si.addEventListener('click', () => { estado.acepto = true; guardar(); confirmar(); });
    seccion.append(h('p', { class: 'eyebrow', text: 'Una sola pregunta' }), h('h2', { class: 'titulo', text: '¿Aceptas?' }), arena, frase);
    const ubicar = () => {
      if (!arena.clientWidth) return;
      si.style.left = `${arena.clientWidth * 0.2}px`;
      si.style.top = `${(arena.clientHeight - si.offsetHeight) / 2}px`;
      no.style.left = `${arena.clientWidth * 0.8 - no.offsetWidth}px`;
      no.style.top = `${(arena.clientHeight - no.offsetHeight) / 2}px`;
      arena.classList.add('lista');
    };
    new ResizeObserver(() => { if (!arena.classList.contains('lista')) ubicar(); }).observe(arena);
    return seccion;
  }

  /* ---------- Arranque ---------- */

  function cerrada(titulo, texto) {
    app.append(h('section', { class: 'cerrada' }, h('span', { class: 'llama llama--grande', 'aria-hidden': 'true' }),
      h('h1', { class: 'titulo', text: titulo }), h('p', { class: 'texto', text: texto })));
  }

  async function descifrar(claveB64) {
    const b64 = claveB64.replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4)), (c) => c.charCodeAt(0));
    const clave = await crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['decrypt']);
    const u = new URL('datos.enc', `${location.origin}${location.pathname.replace(/[^/]*$/, '')}`);
    const r = await fetch(u, { cache: 'no-cache' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const buf = await r.arrayBuffer();
    const plano = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, clave, buf.slice(12));
    return JSON.parse(new TextDecoder().decode(plano));
  }

  async function iniciar() {
    ambiente();
    const k = location.hash.slice(1);
    if (!/^[\w-]{16,}$/.test(k)) return cerrada('Esta carta está sellada', 'Solo se abre con su link. 🕯️');
    try { datos = await descifrar(k); } catch { return cerrada('No pude abrir la carta', 'Revisa la conexión y vuelve a abrir el link.'); }
    estado.encendidas = (estado.encendidas || []).filter((n) => n >= 1 && n <= totalVelas());
    window.__velas = { hoy: hoyISO, estado: () => estado, total: totalVelas };
    if (estado.abierto) pagina(); else sobre();
  }

  if (app) iniciar();
})();
