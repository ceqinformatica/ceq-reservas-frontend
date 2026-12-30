// Menú del celular (menos de 900 px), como el de la web del CEQ. Sin JavaScript el menú queda
// a la vista (ver el <noscript> de cada página).
(() => {
  const menu = document.getElementById('menu'), boton = document.querySelector('.menu-boton');
  if (!menu || !boton) return;
  const abierto = () => menu.classList.contains('abierto');
  const mostrar = si => { menu.classList.toggle('abierto', si); boton.setAttribute('aria-expanded', String(si)); };
  boton.addEventListener('click', () => mostrar(!abierto()));
  document.addEventListener('click', e => { if (!e.target.closest('.topbar')) mostrar(false); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && abierto()) { mostrar(false); boton.focus(); }
  });
  matchMedia('(min-width: 900px)').addEventListener('change', () => mostrar(false));
})();
