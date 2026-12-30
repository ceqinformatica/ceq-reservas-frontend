# Sistema de Reservas del CEQ: páginas

Páginas del sistema de reservas del Centro de Estudiantes de Química (CEQ-UNA), publicadas en **Vercel** y visibles en https://ceq-una.com/reservas/.

La web del CEQ (repo [`ceq-web`](https://github.com/ceqinformatica/ceq-web), un Worker de Cloudflare) pide las páginas a `ceq-reservas-frontend-pink.vercel.app` y las muestra en `/reservas/`: si se cambia ese dominio de Vercel, hay que cambiarlo también allá. Por eso los archivos propios (logo, íconos) se enlazan con rutas relativas, sin `/` adelante.

La dirección vieja, `reservas.ceq-una.com`, redirige a la nueva conservando lo que va después del `?` (ver `vercel.json`). La redirección es **temporal** (`"permanent": false`) para poder volver atrás; cuando esté todo probado se puede pasar a `true`. Solo vale para ese nombre: el de `vercel.app` no tiene que redirigir nunca, porque se armaría un bucle.

| Archivo | Qué es |
|---|---|
| `index.html` | Página pública: calendario, formulario de reserva, lista de espera de los días llenos, cuenta regresiva de las aperturas programadas y "Reportar un problema". |
| `cancelar.html` | Cancelar una reserva con el código o con el enlace "Cancelar mi reserva" de los correos. |
| `admin.html` | Panel de administración, con el enlace "Administración" al pie de las páginas (reservas, bloqueos, meses, prioridad, exportar a Excel y reportes). Con la contraseña del admin supremo aparece además la pestaña **Avanzado** (espacios, eliminar registros, actividad y seguridad). |
| `terminos.html`, `privacidad.html` | Términos y condiciones y Política de privacidad (enlazadas al pie de la página y debajo del botón de reservar). Si cambian las reglas (turnos, límites, plazos), actualizar también estos textos. |
| `estilos.css` | Diseño compartido de las páginas públicas (igual al de la web del CEQ): tipografía, colores, barra, botones, campos y pie. |
| `encuesta.js`, `encuesta.css` | La encuesta anónima (se crea en el panel: Avanzado → Encuestas). Sale en una ventana emergente que primero pregunta si se la quiere completar: en `index.html` a los pocos segundos de entrar (si no se empezó a reservar) y al cerrar la confirmación de una reserva, y en `cancelar.html` después de cancelar. Quien la responde o la cierra no la vuelve a ver en ese navegador. `admin.html` la usa en la vista previa y en "Probar la ventana". Al editarlos, subir el número de `?v=` en las tres. |
| `menu.js` | La barra de arriba (copia de la de la web): menú del celular y submenú "Documentos". Si cambia la barra de la web, hay que copiar el cambio en las páginas, `estilos.css` y `menu.js`. |
| `fuentes/` | La tipografía Inter (con su licencia), servida desde acá. |
| `vercel.json` | Cabeceras de seguridad que agrega Vercel (entre otras, impide que el panel de administración se pueda mostrar dentro de otra página) y la redirección de la dirección vieja. |
| `pruebas/revisar-paginas.js` | Revisión automática que GitHub corre sola con cada cambio (archivo `.github/workflows/revisar.yml`): que el JavaScript de las páginas no tenga errores, que no haya enlaces rotos entre páginas y que `vercel.json` sea válido. ✅ = todo bien; ❌ = mirar la pestaña **Actions**. |
| `logo-barra.png` | El mismo archivo de logo que usa la barra de la web. |
| `logo-ceq.png`, `favicon.ico`, `favicon-192.png`, `apple-touch-icon.png` | Logo e íconos del sitio. |

Los colores se cambian en `:root`, al principio de `estilos.css` (`pantalla.html` y `admin.html` tienen su propia copia de esas variables). Al editar `estilos.css` o `menu.js` hay que subir el número de `?v=` con que los enlazan las páginas.

Las páginas no guardan datos: todo lo piden al servidor en `https://api.ceq-una.com/api` (repo [`ceq-reservas`](https://github.com/ceqinformatica/ceq-reservas)).

**El manual de mantenimiento completo está en el repo del servidor:** https://github.com/ceqinformatica/ceq-reservas#readme

Al subir un cambio acá (GitHub → editar o **Add file → Upload files** → **Commit**), Vercel lo publica solo en uno o dos minutos.

> Este repositorio es público y todo lo que se sube también queda publicado en la web: nunca pongas acá contraseñas ni claves.
