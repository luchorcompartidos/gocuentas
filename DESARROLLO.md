# DESARROLLO — gocuentas

> Se carga solo en cada chat (lo importa `CLAUDE.md`). Corto: solo lo vigente. Historial en `CHANGELOG.md`.

## 1. Ficha rápida
| Campo | Valor |
|---|---|
| App | gocuentas |
| Repo | luchorcompartidos/gocuentas |
| URL publicada | https://luchorcompartidos.github.io/gocuentas/ |
| Tipo | Web HTML (PWA instalable) + núcleo JS integrable |
| Estado | Prototipo |
| Última versión (Release) | v0.0.9 — 2026-12-17 |
| Se conecta con | ninguno (datos en el dispositivo; JSON para pasar datos) |
| Dispositivos viejos (Android 5/6) | No aplica (sin APK) |
| Guías del repo home que aplican | ESTANDAR-VERSIONES.md; GUIA-TECNICA.md: «Entorno de Claude para probar», «Web instalable (PWA)», «Fechas "hoy" en JavaScript» |

## 2. Etapa actual
**Etapa 0.1 — Primera versión completa**
- Objetivo: validador de alta de cuentas de Google, inventario, grupos con subgrupos, árbol por recuperación y por grupos, importar/exportar.
- En curso: probarla en el celular y la PC (incluye el paso 1 de disponibilidad y el marcador «gocuentas alta»).

## 3. Pendientes (en orden: el primero es la próxima tarea)
1. Probar en el celular (Moto g84) y en la PC: botón «💡 10 sugerencias» en «+ Nueva cuenta»; «Retomar alta de Google» (abrir el alta, cargar fecha y género, que Google rechace la dirección, volver con Atrás hasta gocuentas, tocar «Retomar alta de Google» y revisar con Siguiente si Google conservó fecha y género; si no, anotar en qué pantalla se perdió); que la app abra con «+ Nueva cuenta» (y que «Pantalla de inicio» en Datos lo cambie); marcador «gocuentas alta» en el alta real de Google (reinstalarlo desde Datos; que ponga el usuario como Nombre, complete fecha y género, deje el usuario cargado en «Cómo acceder» y, al pasar a la contraseña, muestre el aviso «Revise el Nombre…»; si Google rechaza el usuario como Nombre, anotar qué dice); alta con validador (paso 1: usuario libre/ocupado y sugerencias; recién después contraseña y datos), grupos, árboles, exportar e importar JSON; instalarla como app — listo cuando: el usuario confirma que todo anda o pasa la lista de problemas.
2. Sumar gocuentas a la caja de apps (mapa-apps.md y Mi Panel del repo home).
3. Integración con Multi G-DRIVE (cuando exista): leer el JSON de gocuentas o abrir la app con `?embed=1`.
- Ideas sin decidir: sincronizar entre dispositivos (Firebase notas-pro-2026, como Listas); completar «espacio usado» desde Drive.

## 4. Decisiones vigentes
- 2026-12-15 No genera cuentas de Google automáticamente: Google lo prohíbe y pide CAPTCHA y teléfono. La app valida los datos y el alta se hace a mano en Google («Abrir alta de Google»).
- 2026-12-15 Disponibilidad del usuario: no se puede consultar a Google desde la app (sin API pública; el chequeo del alta es interno y protegido). El alta arranca con el paso 1: formato + duplicados, copiar y abrir el alta de Google, y el usuario marca «Está libre» / «Está ocupado». Recién con «libre» se habilitan contraseña, datos y Guardar; si cambia el usuario, se vuelve a pedir. Si está ocupado, se proponen variantes válidas (`sugerirUsuarios`). Los ocupados se recuerdan solo mientras la página está abierta.
- 2026-12-17 Autocompletar alta de Google con un marcador (bookmarklet), no con extensión: anda en PC y celular sin instalar nada. Completa nombre (de fábrica «username»), fecha (1/1/1990) y género («Prefiero no decirlo»), configurables en Datos; toca Siguiente y en «Cómo acceder» elige siempre «Crear tu propia dirección» y, si hay usuario, lo precarga (si no, deja el campo listo para escribir), sin tocar Siguiente. No se puede ir directo a «Cómo acceder» ni volver atrás: Google exige ese orden; el marcador pasa las dos primeras pantallas solo. El usuario viaja en la dirección: «Abrir alta de Google» abre `signup?continue=https://myaccount.google.com/?gocuentas=usuario` (Google conserva `continue` en todas las pantallas). Sin cuadros del navegador: si no llega, en «Cómo acceder» el cartel ofrece «Pegar usuario» (leer el portapapeles necesita un toque dentro de la página; en Android falla si se abre desde la barra de direcciones). Los toques simulan dedo completo (pointer/mouse down-up + click). «Crear tu propia dirección»: busca el texto subiendo desde cada radio (`input` o `role=radio`) sin pasar al contenedor del grupo, porque en Google el texto está en un elemento vecino; si no lo reconoce, elige la última opción (en esa pantalla siempre es esa). Si Google no avanza, el cartel dice qué campo marca (`aria-invalid`) y el marcador espera hasta 5 min a que el usuario toque Siguiente y sigue solo. Si Google cambia su página, el marcador se frena y se sigue a mano.
- 2026-12-17 El campo URL de favoritos de Chrome en Android corta en 5.000 caracteres: el marcador va minificado (`nucleo/marcador-alta.min.js`, generado con `pruebas/minificar-marcador.sh`: terser con funciones flecha `unsafe_arrows`, comillas simples y config como literal JS) y escapando solo lo imprescindible; desde v0.0.8 mide ~4.680 con los datos de fábrica. Mantenerlo por debajo de ~4.750 (margen para nombre y apellido largos); cada tilde suma 5 caracteres.
- 2026-12-17 (v0.0.8) Nombre en el alta = el usuario que llega de gocuentas; si no llega, el nombre fijo de Datos. Si Google lo rechaza, el marcador se frena con su aviso habitual.
- 2026-12-17 (v0.0.8) Aviso «Revise el Nombre indicado en el 1er paso…»: el marcador queda esperando (hasta 10 min) a que aparezca un campo de contraseña, o sea que Google aceptó la dirección y avanzó; ahí muestra el cartel en naranja y se cierra tocándolo. Si Google recargó la página y el marcador se apagó, tocarlo de nuevo en la pantalla de contraseña muestra el aviso.
- 2026-12-17 (v0.0.8) Pantalla de inicio configurable en Datos («+ Nueva cuenta» abierta, de fábrica, o la lista de cuentas); clave `gocuentas_inicio`. Con `?embed=1` no abre el alta sola. En Android se ejecuta solo desde la barra de direcciones, no desde la lista de Favoritos.
- 2026-12-17 (v0.0.9) Sugerencias: botón «💡 10 sugerencias» en el paso 1, habilitado con el formato válido; muestra 10 variantes de `sugerirUsuarios` (sin repetir el escrito, el inventario ni los ocupados) a partir del usuario escrito; al elegir una se marca y la lista no cambia; si se escribe otro usuario, se recalcula. Con «Está ocupado» se abren solas.
- 2026-12-17 (v0.0.9) Retomar el alta sin marcador: desde gocuentas no se pueden completar campos de Google, así que «Abrir alta de Google» se abre en la misma pestaña (antes, pestaña nueva) y, al volver con Atrás, el alta queda «adelante» en el historial. Se guarda en sessionStorage (`gocuentas_alta_google`, 3 h) el usuario y los ocupados; al volver (bfcache o recarga `back_forward`) se recuperan y el botón pasa a «Retomar alta de Google», que copia el usuario y hace `history.forward()` (Google conserva fecha y género en su sesión del alta: no probado en el alta real). Si en 1,5 s no salió de la página, avisa y vuelve a «Abrir». «Empezar un alta nueva» lo descarta. `navigation.canGoForward` no sirve: no ve entradas de otro sitio.
- 2026-12-15 App propia con núcleo separado (`nucleo/gocuentas-core.js`, sin dependencias) y formato JSON común (`nucleo/FORMATO.md`) para integrarla a otras apps.
- 2026-12-15 No guarda contraseñas: el medidor trabaja en memoria; al importar se descartan campos de contraseña.
- 2026-12-15 Datos solo en el dispositivo (localStorage), sin backend por ahora.

## 5. Datos técnicos de esta app
- Archivos principales: `index.html` (pantallas y estilos, bloque Versión), `app.js` (interfaz), `nucleo/gocuentas-core.js` (lógica), `nucleo/marcador-alta.js` (marcador del alta; sin comentarios `//` en la función `alta`; después de cambiarla, correr `pruebas/minificar-marcador.sh`), `nucleo/marcador-alta.min.js` (generado), `sw.js`, `manifest.webmanifest`, `iconos/`.
- Configuración / servicios: claves de localStorage `gocuentas_datos`, `gocuentas_marcador` (datos del marcador) y `gocuentas_inicio` (pantalla de inicio).
- Cómo se publica: push a main → GitHub Pages (rama main, raíz).
- Cómo se prueba: `node pruebas/nucleo.test.js` (núcleo); el marcador, con `pruebas/prueba-marcador.py` (Playwright contra una copia simulada del alta servida en accounts.google.com: listas comunes y desplegables, usuario en la dirección o no, fecha que no avanza, radios con el texto en un elemento vecino o con `role=radio`, aviso al pasar a la contraseña); sugerencias y retomar alta, con `pruebas/prueba-sugerencias-retomar.py`; interfaz con Playwright (ver GUIA-TECNICA «Entorno de Claude para probar»).
- Releases: según `ESTANDAR-VERSIONES.md` del repo home (`[major]` / `[minor]` / `[patch]` / `[skip release]` en el commit).
