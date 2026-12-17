# CHANGELOG — gocuentas

- v0.0.8 — 2026-12-17 — La app abre con «+ Nueva cuenta» (configurable en Datos → Pantalla de inicio). Marcador: usa el usuario de gocuentas como Nombre y, cuando Google acepta la dirección y pasa a la contraseña, avisa que se revise el Nombre del 1.er paso.
- v0.0.7 — 2026-12-17 — Marcador: reconoce «Crear tu propia dirección de Gmail» cuando Google la muestra como 3.ª opción (texto vecino al radio o radios propios de Google); si no la reconoce, elige la última opción.
- v0.0.6 — 2026-12-17 — Marcador: sin el cuadro «usuario de Gmail» (el usuario llega en la dirección que abre gocuentas; si no, botón «Pegar usuario»); toques completos en mes y género; si Google no avanza, dice qué campo revisar y sigue solo al tocar Siguiente.
- v0.0.5 — 2026-12-17 — Marcador: en «Cómo acceder» marca siempre «Crear tu propia dirección de Gmail», aunque no haya usuario (deja el campo listo para escribir).
- v0.0.4 — 2026-12-17 — Marcador «gocuentas alta» achicado de ~10.700 a ~4.050 caracteres (en el celular se cortaba al pegarlo en el favorito, que admite 5.000); instrucciones: revisar que termine en «;void 0» y abrirlo desde la barra de direcciones.
- v0.0.3 — 2026-12-17 — Marcador «gocuentas alta» (Datos → Autocompletar alta de Google): completa nombre, fecha de nacimiento y género, pasa las dos primeras pantallas y precarga el usuario de Gmail en «Cómo acceder». «Abrir alta de Google» copia el usuario.
- v0.0.2 — 2026-12-15 — Alta en pasos: primero el usuario (formato, duplicados y confirmación «libre/ocupado» en Google, con sugerencias si está ocupado); recién después contraseña y datos.
- v0.0.1 — 2026-12-15 — Primera versión: validador de alta (usuario de Gmail, contraseña en memoria, recuperación, duplicados y ciclos), inventario con filtros, grupos con subgrupos, árbol por recuperación y por grupos, exportar JSON/CSV, importar JSON (combinar o reemplazar), PWA instalable, núcleo integrable.
