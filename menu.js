// La barra de arriba, igual que en la web del CEQ (ceq-web, diseno/sitio.js): menú del celular,
// submenú Documentos, respuesta al toque y descarga adelantada de las páginas de la web.
// Sin JavaScript el menú queda a la vista (ver el <noscript> de cada página).
(() => {
  const barra = document.querySelector('.barra'), menu = document.getElementById('menu'), boton = document.querySelector('.menu-boton');
  if (!barra || !menu || !boton) return;

  const ancho = matchMedia('(min-width:900px)');
  const mostrarMenu = si => { menu.classList.toggle('abierto', si); boton.setAttribute('aria-expanded', String(si)); };
  boton.addEventListener('click', () => mostrarMenu(!menu.classList.contains('abierto')));

  // Submenú Documentos: se abre con el botón (toque o teclado) y, en computadora, al pasar el mouse
  const li = barra.querySelector('.con-submenu'), sub = barra.querySelector('.submenu-boton');
  const poner = si => sub.setAttribute('aria-expanded', String(si)), abierto = () => sub.getAttribute('aria-expanded') === 'true';
  sub.addEventListener('click', () => poner(!abierto()));
  li.addEventListener('pointerenter', e => { if (ancho.matches && e.pointerType === 'mouse') poner(true); });
  li.addEventListener('pointerleave', e => { if (ancho.matches && e.pointerType === 'mouse') poner(false); });
  li.addEventListener('focusout', e => { if (ancho.matches && e.relatedTarget && !li.contains(e.relatedTarget)) poner(false); });

  document.addEventListener('click', e => { if (!e.target.closest('.barra')) { poner(false); mostrarMenu(false); } else if (ancho.matches && !li.contains(e.target)) poner(false); });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (abierto()) { const dentro = li.contains(document.activeElement); poner(false); if (dentro) sub.focus(); }
    else if (menu.classList.contains('abierto')) { mostrarMenu(false); boton.focus(); }
  });
  ancho.addEventListener('change', () => { poner(false); mostrarMenu(false); });

  // Con el dedo, lo que se toca en la barra responde enseguida (clase "tocado", ver estilos.css)
  let soltar = null;
  barra.addEventListener('pointerdown', e => {
    const t = e.pointerType !== 'mouse' && e.isPrimary && e.target.closest('a[href], button'); if (!t) return; soltar?.(true);
    const sacar = () => t.classList.remove('tocado'), espera = setTimeout(() => t.classList.add('tocado'), 60);
    soltar = ya => { clearTimeout(espera); soltar = null; if (ya) return sacar(); t.classList.add('tocado'); setTimeout(sacar, 170); };
  }, { passive: true });
  addEventListener('pointerup', () => soltar?.(), { passive: true }); addEventListener('pointercancel', () => soltar?.(true), { passive: true });

  // Al apoyar el dedo o el mouse en un enlace de la barra hacia la web, se adelanta la descarga de
  // esa página. Solo en ceq-una.com (mismo origen).
  const pedidas = new Set([location.pathname]);
  const adelantar = e => {
    const a = e.target.closest?.('a[href]');
    if (!a || location.origin !== 'https://ceq-una.com' || a.origin !== location.origin || a.target || /\.\w+$/.test(a.pathname) || pedidas.has(a.pathname) || navigator.connection?.saveData) return;
    pedidas.add(a.pathname); const l = document.createElement('link'); l.rel = 'prefetch'; l.href = a.pathname; document.head.append(l);
  };
  barra.addEventListener('pointerover', adelantar, { passive: true }); barra.addEventListener('touchstart', adelantar, { passive: true });
})();
