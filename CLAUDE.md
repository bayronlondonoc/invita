# Invita

Invitaciones web interactivas para citas: un sobre que se abre, una pregunta con un botón **No** que huye y nunca se puede presionar, el plan con selección de hora y una confirmación que avisa por WhatsApp y agrega la cita al calendario.

Publicado en GitHub Pages: `https://bayronlondonoc.github.io/invita/` (repo `bayronlondonoc/invita`, rama `main`, carpeta raíz).

## Reglas del proyecto

- HTML + CSS + JavaScript puro. Sin frameworks, sin npm, sin build. Cero servicios pagos.
- Fuentes: Cormorant Garamond (títulos, itálica) y Jost (textos), desde Google Fonts.
- `assets/app.js` y `assets/styles.css` son compartidos por todas las invitaciones. Un cambio ahí afecta a todas: después de tocarlos, corre `node scripts/probar.mjs`.
- Cada invitación vive en `c/<slug>/` (`index.html` mínimo + `cita.json`). Nunca se editan a mano: se crean con `scripts/nueva-cita.mjs`.
- La raíz (`/`) y `404.html` muestran una tarjeta neutra ("Aquí no hay nada… todavía"). Nunca un listado de invitaciones.
- Todas las páginas llevan `<meta name="robots" content="noindex, nofollow">`.
- Vista previa de WhatsApp genérica e igual para todas: "Tienes una carta 💌" / "Ábrela con calma" + `og.png` (fuente en `scripts/og.html`).
- Colores solo con variables CSS; temas por clase en `<body>`: `tema-personal` (por defecto), `tema-raices`, `tema-curazaos` (valores provisionales con TODO), `tema-rayo`.
- Los textos y efectos de cada tema viven en `ESTILOS` de `assets/app.js`. `rayo` (Gran Premio, estilo Rayo McQueen): sobre rojo con sello 95, semáforo de largada con "¡Ka-chow!", en vez de botones, el No es el carro visto desde arriba (placa "No" en el techo) que baja por una carretera de curvas sin fin y esquiva cada intento con derrape, chirrido y huellas; al rendirse suelta la placa y llega a la línea de meta, donde aparece el Sí. Velocímetro de 200 a 20 km/h en el plan y sonidos sintetizados (suenan aunque el iPhone esté en silencio). Todo dibujado en el código: nunca imágenes ni logos oficiales de Disney/Pixar (el repo es público).
- Mobile-first: casi todas se abren desde WhatsApp. Probar a 360 px.
- Textos en español de Colombia, con tuteo. Nada de "apetece" ni "coge".
- **Nunca inventes datos de una cita** (nombres, fechas, horas, lugares, números). Si falta algo obligatorio, pregúntalo.

## Datos de una cita (`cita.json`)

| Campo | Obligatorio | Notas |
|---|---|---|
| `para` | sí | Nombre como se muestra: "Para ti, {para}". El slug usa el primer nombre. |
| `pregunta` | sí | Con signos de apertura: "¿…?" |
| `plan_titulo` | sí | |
| `plan_descripcion` | sí | |
| `fecha` | sí | ISO `AAAA-MM-DD` |
| `horarios` | sí | 24 h, ej. `["18:00","19:00"]`. Se muestran en 12 h ("6:00 p. m."). |
| `de` | (default) | Sale de `config/defaults.json` si no viene. |
| `whatsapp_destino` | (default) | Celular con 57. Sale de `config/defaults.json` si no viene. |
| `duracion_horas` | no | Por defecto 3. |
| `pista`, `lugar`, `cierre` | no | Texto libre. |
| `momento` | no | Va junto a la hora en el resumen final, el WhatsApp y el calendario (ej. "Después de la iglesia"). |
| `recorrido` | no | Lista de pasos del plan. "Etiqueta: texto" se muestra con la etiqueta arriba (ej. `["Pits: cafés de montaña", "Último tramo: lodo"]`). |
| `mensaje_placeholder` | no | Pregunta que se le hace en el campo de mensaje (ej. "¿Cuál es tu lugar favorito para cenar?"). |
| `tema` | no | `personal` (defecto), `raices`, `curazaos`, `rayo`. |
| `frases_no` | no | Frases al esquivar el No, en orden. |
| `frase_final` | no | Frase cuando el No se rinde y desaparece (por defecto, la del tema). |
| `no_obligatorio` | no | `true`: el Sí no funciona hasta que el No se rinda (tiene que intentarlo `intentos_para_desaparecer` veces). |
| `intentos_para_desaparecer` | no | Por defecto 7. |

## Procedimiento para una cita nueva (`/cita`)

1. **Completar datos.** Extrae los campos del mensaje. Pregunta en un solo mensaje **solo** los obligatorios que falten (`para`, `pregunta`, `plan_titulo`, `plan_descripcion`, `fecha`, `horarios`). Nunca los inventes. Si la fecha no trae año, usa el próximo año en que esa fecha aún no haya pasado y dilo. Puedes proponer redacción (signos, ortografía, tuteo) pero sin cambiar el sentido.
2. **Crear.** Escribe el JSON en el scratchpad y corre:
   `node scripts/nueva-cita.mjs <archivo.json>`
   Si el script reporta errores, corrígelos (o pregunta) y vuelve a correrlo.
3. **Probar.** `node scripts/probar.mjs <slug>` debe terminar en "✓ Todo bien".
4. **Publicar.** `git add c/<slug> && git commit -m "Nueva cita: <slug>" && git push`.
5. **Verificar el deploy.** Espera a que termine (`gh run list --repo bayronlondonoc/invita --limit 1` / `gh run watch`) y confirma con `curl -s -o /dev/null -w "%{http_code}" <link>` que responde 200 (y que `<link>cita.json` también).
6. **Entregar** el link final y un mensaje corto y misterioso para mandarlo por WhatsApp, sin revelar el plan. Ej.: "Te dejé algo. Ábrelo cuando tengas un minuto 💌".

## Comandos útiles

- Servidor local: `python3 -m http.server 8765` y abrir `http://127.0.0.1:8765/c/<slug>/`
- Pruebas headless (Chrome por CDP, sin dependencias): `node scripts/probar.mjs [slug]`. Usa el Chrome del Mac o Chromium en Linux (en la nube, `/opt/pw-browsers/chromium`); otra ruta con `CHROME=...`.
- En la nube no hay `gh` ni acceso a `*.github.io`: el deploy se verifica con las GitHub Actions del repo ("pages build and deployment") y, si el entorno permite el dominio, con `curl`.
- Regenerar `og.png`: ver el comentario al inicio de `scripts/og.html`.
- Para volver a ver una invitación ya respondida en el mismo dispositivo: borrar `localStorage` (clave `invita:<slug>`).

## Florece (regalos con QR impreso)

Experiencia aparte de las invitaciones: bosque que despierta con la voz, orquídea que florece al soplar, pétalos con fotos, pintura, menú de antojos, carta y canción. Vive en `f/<nombre>/` y usa `assets/florece.js` + `assets/florece.css`.

- **Privacidad:** el repo es público. Las fotos y textos personales viven en `privado/<nombre>/` (en `.gitignore`, nunca se suben). A GitHub solo va `f/<nombre>/datos.enc`, cifrado con AES-256-GCM. La clave (`privado/<nombre>/clave.txt`) solo viaja en el `#fragmento` del QR impreso, que no llega al servidor. Nunca publiques ni pegues en un commit el link con la clave.
- **Crear o actualizar:** editar `privado/<nombre>/contenido.json` (+ fotos en `privado/<nombre>/fotos/`, reducidas con `sips -Z 1200`) → `node scripts/cifrar.mjs <nombre>`. La clave se reutiliza, así que un QR ya impreso sigue sirviendo.
- **Imprimible:** `node scripts/imprimir.mjs <nombre>` → `privado/<nombre>/imprimible.pdf` (carta: tarjeta con QR + 5 vales). A color, en opalina de 240 g.
- **Probar:** `node scripts/probar-florece.mjs <nombre> [carpeta-capturas] [ancho alto]` recorre todo con micrófono simulado. Para probar a mano sin esperas, agrega `?rapido` antes del `#`.
- Las canciones se enlazan a YouTube con crédito al artista; nunca se incrusta el audio.

## 19 velas (invitación sorpresa por días)

Sobre de terciopelo con cinta que se jala, una velita por día hasta la fecha (cada una con una nota), recordatorio diario en Google Calendar / calendario del iPhone, el plan del día y "¿Aceptas?". Vive en `v/<nombre>/` con `assets/velas.js` + `assets/velas.css`.

- Contenido privado en `privado/velas-<nombre>/contenido.json` (`para`, `de`, `whatsapp`, `fecha`, `llegada`, `notas` = una por día del 1 a la fecha, `plan`, `vestuario`, `carta`). Cifrar con `node scripts/cifrar-velas.mjs <nombre>`; la clave se reutiliza y va solo en el `#` del link (`privado/velas-<nombre>/link.txt`).
- Las notas nunca revelan el destino; se despista con lo navideño (velitas de diciembre).
- Para probar otro día: `?hoy=AAAA-MM-DD` antes del `#`.
- **Cartas del día:** Bayron deja la foto de su carta escrita a mano en `Cartas/Dia N.jpeg` (carpeta en `.gitignore`, nunca se sube). Procedimiento: `sips -s format jpeg -s formatOptions 72 -Z 1200 "Cartas/Dia N.jpeg" --out privado/velas-<nombre>/cartas/dia-NN.jpg`, poner en `contenido.json` → `cartas[N-1] = {"imagen": "cartas/dia-NN.jpg", "texto": "<transcripción>"}`, cifrar, commit y push. `cartas[N-1]` también puede ser texto plano. Cada velita abre a las 7:00 p. m. de su día (`apertura`), así que la carta debe estar publicada antes. Si Bayron pide abrir una antes, agregar su número a `habilitadas` en `contenido.json` y cifrar.
