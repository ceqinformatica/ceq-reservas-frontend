// Encuestas propias de Reservas: una ventana emergente que primero pregunta si se la quiere contestar
// (index.html y cancelar.html) y la vista previa del panel (admin.html).
//  - Cada toque se guarda solo; "Enviar" solo se asegura de que esté guardado y agradece.
//  - Anónima. En el navegador queda únicamente `encuesta:<id>` = 'respondida' o 'cerrada'.
//  - Todo lo que escribe el admin se muestra con textContent (nunca como HTML).
(function () {
  'use strict';

  const MAX_TEXTO = 500;
  const ESPERA_TEXTO_MS = 1000;
  const TIEMPO_MAXIMO_MS = 60000; // el servidor puede tardar en "despertarse"
  const TIPOS = ['estrellas', 'opcion', 'varias', 'texto'];
  const enMemoria = {}; // por si el navegador no deja usar localStorage
  let contador = 0;
  let ventana = null; // la ventana abierta (de a una por vez)

  function leerMarca(id) {
    try { return localStorage.getItem('encuesta:' + id) || enMemoria[id] || ''; } catch (e) { return enMemoria[id] || ''; }
  }

  function marcar(id, valor) {
    if (leerMarca(id) === 'respondida') return;
    enMemoria[id] = valor;
    try { localStorage.setItem('encuesta:' + id, valor); } catch (e) { /* queda en memoria */ }
  }

  function esValida(e) {
    return !!e && typeof e.id === 'string' && typeof e.titulo === 'string' && Array.isArray(e.lugares) &&
      Array.isArray(e.preguntas) && e.preguntas.length > 0 &&
      e.preguntas.every(p => p && typeof p.id === 'string' && TIPOS.includes(p.tipo));
  }

  // Respondida, o cerrada ("No, gracias", la X o Escape): no se vuelve a preguntar en ningún lugar.
  function puedeMostrar(encuesta, lugar) {
    if (!esValida(encuesta) || !encuesta.lugares.includes(lugar)) return false;
    return !leerMarca(encuesta.id);
  }

  function uuid() {
    if (window.crypto && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    const b = new Uint8Array(16);
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(b);
    else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  }

  function el(etiqueta, clase, texto) {
    const nodo = document.createElement(etiqueta);
    if (clase) nodo.className = clase;
    if (texto !== undefined) nodo.textContent = texto;
    return nodo;
  }

  function boton(clase, texto, accion) {
    const b = el('button', clase, texto);
    b.type = 'button';
    b.addEventListener('click', accion);
    return b;
  }

  function estrella() {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const trazo = document.createElementNS(ns, 'path');
    trazo.setAttribute('d', 'M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.2 6-5.5-3-5.5 3 1.2-6-4.5-4.2 6.1-.8z');
    svg.appendChild(trazo);
    return svg;
  }

  // Botones de una sola elección: flechas del teclado para moverse, como cualquier radiogroup
  function conFlechas(grupo, botones, elegir) {
    grupo.addEventListener('keydown', ev => {
      const paso = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key];
      const i = botones.indexOf(document.activeElement);
      if (!paso || i < 0) return;
      ev.preventDefault();
      const j = (i + paso + botones.length) % botones.length;
      botones[j].focus();
      elegir(j);
    });
  }

  function marcarRadio(botones, elegido) {
    botones.forEach((b, i) => {
      b.setAttribute('aria-checked', String(i === elegido));
      b.tabIndex = (elegido < 0 ? i === 0 : i === elegido) ? 0 : -1;
    });
  }

  // opciones: { api, lugar, vistaPrevia, nivelTitulo, alCerrar }. Con alCerrar, al agradecer hay un
  // botón "Cerrar"; con vistaPrevia además de alCerrar, se ve como de verdad pero sin enviar nada.
  function montar(contenedor, encuesta, opciones = {}) {
    const { api, lugar, vistaPrevia = false, alCerrar } = opciones;
    const n = ++contador;
    const envio = uuid();
    const valores = {};
    let version = 0, guardada = 0, temporizador = null, cadena = Promise.resolve(true);
    let terminada = false, destruida = false;

    const raiz = el('div', 'cq');
    const cabecera = el('div', 'cq-cabecera');
    const titulo = el(opciones.nivelTitulo || 'h2', 'cq-titulo', encuesta.titulo);
    titulo.id = `cq${n}-titulo`;
    cabecera.appendChild(titulo);
    if (encuesta.intro) cabecera.appendChild(el('p', 'cq-intro', encuesta.intro));

    const cuerpo = el('div', 'cq-preguntas');
    const bloques = encuesta.preguntas.map((p, i) => armarPregunta(p, i));
    cuerpo.append(...bloques);

    const estado = el('div', 'cq-estado');
    estado.setAttribute('aria-live', 'polite');
    const pie = el('div', 'cq-pie');
    const botonEnviar = boton('cq-enviar', 'Enviar', enviar);
    pie.appendChild(botonEnviar);
    const anonima = el('p', 'cq-nota', 'Es anónima: no guardamos tu nombre ni tu correo.');
    raiz.append(cabecera, cuerpo, estado, pie, anonima);
    raiz.setAttribute('role', 'group');
    raiz.setAttribute('aria-labelledby', titulo.id);
    contenedor.replaceChildren(raiz);

    // Primero una sola pregunta: que el primer paso sea un toque. Si es de texto, se ven todas
    const todas = (vistaPrevia && !alCerrar) || encuesta.preguntas[0].tipo === 'texto';
    bloques.forEach((b, i) => { b.hidden = !todas && i > 0; });
    botonEnviar.hidden = !todas;

    function revelar() {
      bloques.forEach(b => { if (b.hidden) { b.hidden = false; b.classList.add('cq-aparece'); } });
      botonEnviar.hidden = false;
    }

    function cambio(pid, valor, conEspera) {
      if (valor === undefined) delete valores[pid];
      else valores[pid] = valor;
      version++;
      if (Object.keys(valores).length) revelar();
      if (estado.textContent && !estado.querySelector('button')) estado.textContent = '';
      clearTimeout(temporizador);
      if (vistaPrevia) return;
      if (conEspera) temporizador = setTimeout(guardar, ESPERA_TEXTO_MS);
      else guardar();
    }

    function armarPregunta(p, i) {
      const bloque = el('div', 'cq-pregunta');
      const rotulo = el('p', 'cq-texto-pregunta', p.texto);
      rotulo.id = `cq${n}-p${i}`;
      bloque.appendChild(rotulo);

      if (p.tipo === 'estrellas') {
        const grupo = el('div', 'cq-estrellas');
        grupo.setAttribute('role', 'radiogroup');
        grupo.setAttribute('aria-labelledby', rotulo.id);
        const nombres = ['1 de 5, muy mala', '2 de 5', '3 de 5', '4 de 5', '5 de 5, muy buena'];
        const elegir = j => {
          marcarRadio(botones, j);
          botones.forEach((b, k) => b.classList.toggle('llena', k <= j));
          cambio(p.id, j + 1);
        };
        const botones = nombres.map((nombre, j) => {
          const b = boton('cq-estrella', undefined, () => elegir(j));
          b.setAttribute('role', 'radio');
          b.setAttribute('aria-label', nombre);
          b.appendChild(estrella());
          return b;
        });
        marcarRadio(botones, -1);
        conFlechas(grupo, botones, elegir);
        grupo.append(...botones);
        const extremos = el('div', 'cq-extremos');
        extremos.setAttribute('aria-hidden', 'true');
        extremos.append(el('span', '', 'Muy mala'), el('span', '', 'Muy buena'));
        bloque.append(grupo, extremos);
      } else if (p.tipo === 'opcion' || p.tipo === 'varias') {
        const multiple = p.tipo === 'varias';
        if (multiple) bloque.appendChild(el('p', 'cq-ayuda', 'Podés elegir más de una'));
        const grupo = el('div', 'cq-opciones');
        grupo.setAttribute('role', multiple ? 'group' : 'radiogroup');
        grupo.setAttribute('aria-labelledby', rotulo.id);
        const lista = Array.isArray(p.opciones) ? p.opciones : [];
        const elegir = j => {
          if (multiple) {
            const marcada = botones[j].getAttribute('aria-checked') !== 'true';
            botones[j].setAttribute('aria-checked', String(marcada));
            const ids = lista.filter((o, k) => botones[k].getAttribute('aria-checked') === 'true').map(o => o.id);
            cambio(p.id, ids.length ? ids : undefined);
          } else {
            marcarRadio(botones, j);
            cambio(p.id, lista[j].id);
          }
        };
        const botones = lista.map((o, j) => {
          const b = boton('cq-pastilla', o.texto, () => elegir(j));
          b.setAttribute('role', multiple ? 'checkbox' : 'radio');
          b.setAttribute('aria-checked', 'false');
          return b;
        });
        if (!multiple) {
          marcarRadio(botones, -1);
          conFlechas(grupo, botones, elegir);
        }
        grupo.append(...botones);
        bloque.appendChild(grupo);
      } else {
        const area = el('textarea', 'cq-area');
        area.maxLength = MAX_TEXTO;
        area.rows = 3;
        area.setAttribute('aria-labelledby', rotulo.id);
        const cuenta = el('span', 'cq-cuenta', `0/${MAX_TEXTO}`);
        area.addEventListener('input', () => {
          cuenta.textContent = `${area.value.length}/${MAX_TEXTO}`;
          cambio(p.id, area.value.trim() ? area.value : undefined, true);
        });
        area.addEventListener('blur', () => { if (!vistaPrevia && version !== guardada) guardar(); });
        const debajo = el('div', 'cq-debajo');
        debajo.append(el('span', '', 'No escribas datos personales'), cuenta);
        area.setAttribute('aria-describedby', `cq${n}-d${i}`);
        debajo.id = `cq${n}-d${i}`;
        bloque.append(area, debajo);
      }
      return bloque;
    }

    // --- Guardado: de a un envío por vez, para que uno viejo nunca pise a uno nuevo ---
    function guardar() {
      clearTimeout(temporizador);
      cadena = cadena.then(enviarPendiente);
      return cadena;
    }

    function pedido() {
      const control = typeof AbortController === 'function' ? new AbortController() : null;
      const limite = control && setTimeout(() => control.abort(), TIEMPO_MAXIMO_MS);
      return fetch(`${api}/encuestas/${encodeURIComponent(encuesta.id)}/respuestas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ envio, lugar, respuestas: valores }),
        keepalive: true, // si la persona cierra la página, el envío igual sale
        signal: control ? control.signal : undefined
      }).finally(() => clearTimeout(limite));
    }

    async function enviarPendiente() {
      if (terminada || version === guardada) return true;
      const actual = version;
      if (!Object.keys(valores).length) { guardada = actual; return true; }
      try {
        const res = await pedido();
        if (res.status === 404) { retirar(); return false; }
        if (!res.ok) throw new Error(String(res.status));
        guardada = Math.max(guardada, actual);
        marcar(encuesta.id, 'respondida');
        if (!destruida) { estado.className = 'cq-estado'; estado.textContent = 'Guardado'; }
        return true;
      } catch (error) {
        mostrarError();
        return false;
      }
    }

    function mostrarError() {
      if (destruida || terminada) return;
      estado.className = 'cq-estado cq-error';
      estado.replaceChildren(
        el('span', '', 'No pudimos guardar tu respuesta. Lo que marcaste sigue acá.'),
        boton('cq-reintentar', 'Reintentar', () => { estado.textContent = 'Guardando…'; guardar(); }));
    }

    async function enviar() {
      if (vistaPrevia) { agradecer(); return; }
      if (!Object.keys(valores).length) {
        estado.className = 'cq-estado';
        estado.textContent = 'Marcá o escribí algo antes de enviar.';
        return;
      }
      botonEnviar.disabled = true;
      botonEnviar.textContent = 'Enviando…';
      const bien = await guardar();
      botonEnviar.disabled = false;
      botonEnviar.textContent = 'Enviar';
      if (bien && !terminada) agradecer();
    }

    function agradecer() {
      terminada = !vistaPrevia;
      const gracias = el('p', 'cq-gracias', encuesta.gracias || '¡Gracias por tu opinión!');
      gracias.tabIndex = -1;
      estado.className = 'cq-estado';
      estado.replaceChildren(gracias);
      [cabecera, cuerpo, pie, anonima].forEach(x => { x.hidden = true; });
      if (alCerrar) {
        pie.hidden = false;
        pie.replaceChildren(boton('cq-enviar', 'Cerrar', alCerrar));
        gracias.focus({ preventScroll: true });
      } else if (vistaPrevia) {
        estado.appendChild(boton('cq-cerrar', 'Volver a la encuesta', () => {
          estado.textContent = '';
          [cabecera, cuerpo, pie, anonima].forEach(x => { x.hidden = false; });
        }));
      } else {
        gracias.focus({ preventScroll: true });
      }
    }

    // La encuesta ya no está publicada: se agradece y se quita sin molestar
    function retirar() {
      if (destruida) return;
      agradecer();
      pie.hidden = true;
      setTimeout(() => { if (alCerrar) alCerrar(); else raiz.remove(); }, 3500);
    }

    // Al ocultar o cerrar la página, sale ya lo que estaba esperando (sin hacer cola)
    function alOcultar() {
      if (document.visibilityState !== 'hidden' && arguments[0].type !== 'pagehide') return;
      if (terminada || vistaPrevia || version === guardada || !Object.keys(valores).length) return;
      clearTimeout(temporizador);
      const actual = version;
      pedido().then(res => {
        if (!res.ok) return;
        guardada = Math.max(guardada, actual);
        marcar(encuesta.id, 'respondida');
      }).catch(() => { /* queda pendiente: se vuelve a intentar si la persona vuelve */ });
    }
    if (!vistaPrevia) {
      document.addEventListener('visibilitychange', alOcultar);
      window.addEventListener('pagehide', alOcultar);
    }

    return {
      destruir() {
        if (!vistaPrevia && version !== guardada) guardar();
        destruida = true;
        document.removeEventListener('visibilitychange', alOcultar);
        window.removeEventListener('pagehide', alOcultar);
        raiz.remove();
      }
    };
  }

  // La ventana emergente. Primero pregunta si se la quiere contestar; con "Sí" se monta la encuesta
  // ahí mismo. "No, gracias", la X y Escape la marcan como cerrada; un toque en el fondo no hace nada.
  // opciones: { api, lugar, vistaPrevia, alCerrar }. Devuelve null si no corresponde mostrarla.
  function abrirVentana(encuesta, opciones = {}) {
    const { api, lugar, vistaPrevia = false, alCerrar } = opciones;
    if (ventana || document.querySelector('dialog[open]')) return null;
    if (!(vistaPrevia ? esValida(encuesta) : puedeMostrar(encuesta, lugar))) return null;
    const dialogo = el('dialog', 'cq-ventana');
    if (typeof dialogo.showModal !== 'function') return null;
    const antes = document.activeElement;
    const n = ++contador;
    let forma = null, abierta = true;

    // Cierra sin marcar nada (la encuesta se retiró, se cambió o ya se agradeció)
    function cerrar() {
      if (!abierta) return;
      abierta = false;
      ventana = null;
      if (forma) forma.destruir(); // guarda lo que haya quedado pendiente
      if (dialogo.open) dialogo.close();
      dialogo.remove();
      document.documentElement.classList.remove('cq-sin-scroll');
      if (antes && antes !== document.body && antes.isConnected) antes.focus({ preventScroll: true });
      if (alCerrar) alCerrar();
    }
    function rechazar() {
      if (!abierta) return;
      if (!vistaPrevia) marcar(encuesta.id, 'cerrada');
      cerrar();
    }

    const x = boton('cq-x', '×', rechazar);
    x.setAttribute('aria-label', 'Cerrar');
    const barra = el('div', 'cq-barra');
    barra.appendChild(x);

    const cuerpo = el('div', 'cq-ventana-cuerpo');
    const paso = el('div', 'cq-paso');
    const pregunta = el('h2', 'cq-consulta', '¿Podés completar esta encuesta?');
    pregunta.id = `cqv${n}-consulta`;
    const si = boton('cq-si', 'Sí, responder', () => {
      paso.remove();
      forma = montar(cuerpo, encuesta, { api, lugar, vistaPrevia, alCerrar: cerrar });
      const titulo = cuerpo.querySelector('.cq-titulo');
      dialogo.setAttribute('aria-labelledby', titulo.id);
      titulo.tabIndex = -1;
      cuerpo.scrollTop = 0;
      titulo.focus({ preventScroll: true });
    });
    const botones = el('div', 'cq-botones');
    botones.append(si, boton('cq-no', 'No, gracias', rechazar));
    paso.append(pregunta, el('p', 'cq-cual', encuesta.titulo), el('p', 'cq-aclara', 'Es corta y anónima.'), botones);
    cuerpo.appendChild(paso);

    dialogo.append(barra, cuerpo);
    dialogo.setAttribute('aria-labelledby', pregunta.id);
    dialogo.addEventListener('cancel', ev => { ev.preventDefault(); rechazar(); });
    dialogo.addEventListener('close', rechazar); // por si el navegador la cierra sin pasar por "cancel"
    document.body.appendChild(dialogo);
    dialogo.showModal();
    document.documentElement.classList.add('cq-sin-scroll');
    si.focus({ preventScroll: true });

    ventana = { id: encuesta.id, lugar, preguntando: () => !forma, cerrar };
    return ventana;
  }

  window.CEQEncuesta = { montar, abrirVentana, puedeMostrar, esValida };
})();
