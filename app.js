// gocuentas — interfaz. Toda la lógica de datos está en nucleo/gocuentas-core.js (window.GoCuentas).
(function () {
  "use strict";
  const G = window.GoCuentas;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const almacen = G.crearAlmacen(window.localStorage);
  let datos = almacen.cargar();
  let audit = G.auditar(datos);

  // ?embed=1: sin encabezado propio, para abrirla dentro de otra app (WebView / iframe)
  if (new URLSearchParams(location.search).get("embed") === "1") document.body.classList.add("embed");

  function guardar() {
    try { almacen.guardar(datos); } catch (e) { aviso("No se pudo guardar en este dispositivo."); }
    audit = G.auditar(datos);
    render();
  }
  let tToast;
  function aviso(t) { const el = $("toast"); el.textContent = t; el.classList.add("on"); clearTimeout(tToast); tToast = setTimeout(() => el.classList.remove("on"), 2600); }

  // ---------- pestañas ----------
  let vista = "cuentas";
  $("tabs").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-v]"); if (!b) return;
    vista = b.dataset.v;
    document.querySelectorAll("#tabs button").forEach((x) => x.classList.toggle("on", x === b));
    document.querySelectorAll(".vista").forEach((s) => s.classList.toggle("on", s.id === "v-" + vista));
    $("fab").style.display = vista === "datos" ? "none" : "";
    $("fab").textContent = vista === "grupos" ? "+ Nuevo grupo" : "+ Nueva cuenta";
    render();
  });
  $("fab").addEventListener("click", () => (vista === "grupos" ? abrirGrupo() : abrirCuenta()));

  // ---------- ayudas ----------
  const grupoPorId = (id) => datos.grupos.find((g) => g.id === id);
  function rutaGrupo(id) {
    const partes = []; let g = grupoPorId(id), n = 0;
    while (g && n++ < 20) { partes.unshift(g.nombre); g = grupoPorId(g.padreId); }
    return partes.join(" › ");
  }
  function opcionesGrupo(sel, valor, primera, excluir) {
    const filas = [];
    const recorrer = (nodos, nivel) => nodos.forEach((n) => {
      if (!n.grupo || n.grupo.id === excluir) return;
      filas.push(`<option value="${n.grupo.id}">${"  ".repeat(nivel)}${esc(n.grupo.nombre)}</option>`);
      recorrer(n.hijos, nivel + 1);
    });
    recorrer(G.arbolGrupos({ grupos: datos.grupos, cuentas: [] }), 0);
    sel.innerHTML = `<option value="">${primera}</option>` + filas.join("");
    sel.value = valor || "";
  }
  function marcas(c) {
    const a = audit[c.id] || { errores: 0, avisos: 0 };
    if (a.errores) return `<span class="marca err" title="Errores">${a.errores} ✕</span>`;
    if (a.avisos) return `<span class="marca avi" title="Avisos">${a.avisos} !</span>`;
    return `<span class="marca ok" title="Todo en orden">✓</span>`;
  }
  const nombreEstado = { pendiente: "Pendiente", activa: "Activa", suspendida: "Suspendida", cerrada: "Cerrada" };

  // ---------- vista cuentas ----------
  function renderCuentas() {
    const total = datos.cuentas.length;
    const conProb = datos.cuentas.filter((c) => (audit[c.id] || {}).errores || (audit[c.id] || {}).avisos).length;
    const pend = datos.cuentas.filter((c) => c.estado === "pendiente").length;
    const sin2 = datos.cuentas.filter((c) => !c.dosPasos && c.estado !== "cerrada").length;
    $("resumen").innerHTML = `<div><b>${total}</b><span>cuentas</span></div><div><b>${conProb}</b><span>con avisos</span></div><div><b>${pend}</b><span>pendientes</span></div><div><b>${sin2}</b><span>sin 2 pasos</span></div>`;
    const gSel = $("fGrupo").value;
    opcionesGrupo($("fGrupo"), gSel, "Todos los grupos");
    if (datos.grupos.length) $("fGrupo").insertAdjacentHTML("beforeend", '<option value="__sin">Sin grupo</option>');
    $("fGrupo").value = gSel;
    const q = $("buscar").value.trim().toLowerCase();
    const fe = $("fEstado").value;
    // incluir subgrupos al filtrar por grupo
    const gruposOk = new Set();
    if (gSel && gSel !== "__sin") {
      const agregar = (id) => { gruposOk.add(id); datos.grupos.filter((g) => g.padreId === id && !gruposOk.has(g.id)).forEach((g) => agregar(g.id)); };
      agregar(gSel);
    }
    const lista = datos.cuentas.filter((c) => {
      if (gSel === "__sin" && c.grupoId) return false;
      if (gSel && gSel !== "__sin" && !gruposOk.has(c.grupoId)) return false;
      if (fe === "problemas" && !((audit[c.id] || {}).errores || (audit[c.id] || {}).avisos)) return false;
      if (fe && fe !== "problemas" && c.estado !== fe) return false;
      if (q && ![c.email, c.nombre, c.recuperacion, (c.etiquetas || []).join(" "), rutaGrupo(c.grupoId)].join(" ").toLowerCase().includes(q)) return false;
      return true;
    }).sort((a, b) => a.email.localeCompare(b.email));
    if (!total) {
      $("lista").innerHTML = `<div class="vacio">Todavía no hay cuentas.<br><br>Tocá <b>+ Nueva cuenta</b> para validar una cuenta antes de crearla en Google, o para cargar una que ya tenés.</div>`;
      return;
    }
    if (!lista.length) { $("lista").innerHTML = `<div class="vacio">Ninguna cuenta coincide con el filtro.</div>`; return; }
    $("lista").innerHTML = lista.map((c) => {
      const g = grupoPorId(c.grupoId);
      return `<div class="tarjeta" data-id="${c.id}">
        <div class="l1"><span class="mail">${esc(c.email)}</span>${marcas(c)}</div>
        <div class="l2">${c.nombre ? `<span>${esc(c.nombre)}</span>` : ""}
          ${g ? `<span class="chip"><i class="punto" style="background:${esc(g.color)}"></i>${esc(rutaGrupo(g.id))}</span>` : ""}
          ${c.estado !== "activa" ? `<span class="chip est-${c.estado}">${nombreEstado[c.estado]}</span>` : ""}
          ${c.dosPasos ? `<span class="chip" title="Verificación en dos pasos">2 pasos</span>` : ""}
          ${c.recuperacion ? `<span title="Recuperación">↩ ${esc(c.recuperacion)}</span>` : ""}
          ${c.espacioGB != null && c.espacioGB !== "" ? `<span>${esc(c.espacioGB)} GB</span>` : ""}
        </div></div>`;
    }).join("");
  }
  $("lista").addEventListener("click", (e) => { const t = e.target.closest(".tarjeta"); if (t) abrirCuenta(t.dataset.id); });
  ["buscar", "fGrupo", "fEstado"].forEach((id) => $(id).addEventListener("input", renderCuentas));

  // ---------- vista árbol ----------
  let modoArbol = "rec";
  $("modoArbol").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-m]"); if (!b) return;
    modoArbol = b.dataset.m;
    document.querySelectorAll("#modoArbol button").forEach((x) => x.classList.toggle("on", x === b));
    renderArbol();
  });
  function nodoCuenta(c) {
    const g = grupoPorId(c.grupoId);
    return `<span class="nodo" data-id="${c.id}">${g ? `<i class="punto" style="background:${esc(g.color)}"></i>` : ""}${esc(c.email)} ${marcas(c)}</span>`;
  }
  function ulRec(nodos) {
    if (!nodos.length) return "";
    return "<ul>" + nodos.map((n) => `<li>${nodoCuenta(n.cuenta)}${ulRec(n.hijos)}</li>`).join("") + "</ul>";
  }
  function ulGrp(nodos) {
    if (!nodos.length) return "";
    return "<ul>" + nodos.map((n) => {
      const cab = n.grupo ? `<span class="nodo grupo"><i class="punto" style="background:${esc(n.grupo.color)}"></i>${esc(n.grupo.nombre)}</span>` : `<span class="nodo grupo">Sin grupo</span>`;
      const ctas = n.cuentas.map((c) => `<li>${nodoCuenta(c)}</li>`).join("");
      const sub = ulGrp(n.hijos);
      return `<li>${cab}${ctas || sub ? "<ul>" + ctas + (sub ? sub.slice(4, -5) : "") + "</ul>" : ""}</li>`;
    }).join("") + "</ul>";
  }
  function renderArbol() {
    if (!datos.cuentas.length) { $("notaArbol").textContent = ""; $("arbol").innerHTML = `<div class="vacio">Sin cuentas todavía.</div>`; return; }
    if (modoArbol === "rec") {
      $("notaArbol").textContent = "Cada cuenta cuelga de la que la recupera. Arriba de todo, las recuperaciones que no están en el inventario.";
      const a = G.arbolRecuperacion(datos);
      let h = "";
      Object.keys(a.externos).forEach((e) => { h += `<ul><li><span class="nodo ext" title="Fuera del inventario">${esc(e)} (externa)</span>${ulRec(a.externos[e])}</li></ul>`; });
      if (a.raices.length) h += `<div class="titulo">Sin email de recuperación</div>` + ulRec(a.raices);
      if (a.ciclos.length) h += `<div class="titulo" style="color:var(--avi)">En ciclo (se recuperan entre sí)</div>` + ulRec(a.ciclos);
      $("arbol").innerHTML = h;
    } else {
      $("notaArbol").textContent = "Grupos y subgrupos con sus cuentas.";
      $("arbol").innerHTML = ulGrp(G.arbolGrupos(datos));
    }
  }
  $("arbol").addEventListener("click", (e) => { const n = e.target.closest(".nodo[data-id]"); if (n) abrirCuenta(n.dataset.id); });

  // ---------- vista grupos ----------
  function renderGrupos() {
    if (!datos.grupos.length) { $("grupos").innerHTML = `<div class="vacio">Sin grupos. Creá grupos (y subgrupos) para ordenar las cuentas por uso: personal, apps, pruebas…</div>`; return; }
    const filas = [];
    const recorrer = (nodos, nivel) => nodos.forEach((n) => {
      if (!n.grupo) return;
      const cant = datos.cuentas.filter((c) => c.grupoId === n.grupo.id).length;
      filas.push(`<div class="grupo-fila" data-id="${n.grupo.id}" style="margin-left:${nivel * 18}px;cursor:pointer">
        <i class="punto" style="background:${esc(n.grupo.color)}"></i><span class="n">${esc(n.grupo.nombre)}</span><span class="c">${cant} cuenta${cant === 1 ? "" : "s"}</span></div>`);
      recorrer(n.hijos, nivel + 1);
    });
    recorrer(G.arbolGrupos({ grupos: datos.grupos, cuentas: [] }), 0);
    $("grupos").innerHTML = filas.join("");
  }
  $("grupos").addEventListener("click", (e) => { const f = e.target.closest(".grupo-fila"); if (f) abrirGrupo(f.dataset.id); });
  $("nuevoGrupo").addEventListener("click", () => abrirGrupo());

  // ---------- diálogo cuenta ----------
  let editando = null, tipo = "alta";
  // Disponibilidad en Google: la confirma el usuario (Google no ofrece forma de consultarla).
  let usuarioLibre = "";            // email normalizado que el usuario marcó como libre
  const ocupados = new Set();       // emails normalizados que Google dijo que están tomados (en esta sesión)
  let sugBase = "";                 // usuario a partir del cual se muestran las sugerencias ("" = cerradas)
  const esAltaNueva = () => tipo === "alta" && !editando;
  const lv = (ul, items) => { ul.innerHTML = items.map((x) => `<li class="${x.nivel}">${esc(x.mensaje)}</li>`).join(""); };
  function setTipo(t) {
    tipo = t;
    document.querySelectorAll("#tipoAlta button").forEach((b) => b.classList.toggle("on", b.dataset.t === t));
    $("bloqueAlta").style.display = t === "alta" ? "" : "none";
    $("pasoUsuario").style.display = t === "alta" && !editando ? "" : "none";
    if (!editando) $("cEstado").value = t === "alta" ? "pendiente" : "activa";
    validarForm();
  }
  $("tipoAlta").addEventListener("click", (e) => { const b = e.target.closest("button[data-t]"); if (b) setTipo(b.dataset.t); });

  function leerForm() {
    const esp = $("cEspacio").value;
    return {
      id: editando ? editando.id : "__nueva",
      email: G.completarEmail($("cEmail").value),
      nombre: $("cNombre").value.trim(),
      grupoId: $("cGrupo").value,
      recuperacion: $("cRec").value.trim().toLowerCase(),
      telefono: $("cTel").value.trim(),
      dosPasos: $("cDos").checked,
      estado: $("cEstado").value,
      creada: $("cCreada").value,
      ultimoAcceso: $("cAcceso").value,
      espacioGB: esp === "" ? null : Number(esp),
      etiquetas: $("cEtiq").value.split(",").map((s) => s.trim()).filter(Boolean),
      notas: $("cNotas").value.trim(),
    };
  }
  function validarForm() {
    const c = leerForm();
    const v = G.validarCuenta(c, datos, { alta: esAltaNueva() });
    const norm = c.email ? G.normalizarEmail(c.email) : "";
    if (esAltaNueva() && norm) {
      if (ocupados.has(norm)) v.push({ nivel: "error", campo: "email", mensaje: "Google te dijo que este usuario está ocupado. Probá otro." });
      else if (usuarioLibre !== norm) v.push({ nivel: "error", campo: "disponibilidad", mensaje: "Falta confirmar en Google que el usuario está libre (paso 1)." });
    }
    const deEmail = v.filter((x) => x.campo === "email");
    if (tipo === "alta" && !editando && $("cEmail").value.trim()) {
      const okU = G.validarUsuario(c.email).find((x) => x.nivel === "ok");
      if (okU && !deEmail.some((x) => x.nivel === "error")) deEmail.push(okU);
    }
    lv($("valEmail"), $("cEmail").value.trim() ? deEmail : []);
    actualizarPaso1(c, deEmail);
    lv($("valRec"), v.filter((x) => x.campo === "recuperacion"));
    lv($("valOtros"), v.filter((x) => x.campo === "telefono" || x.campo === "dosPasos"));
    if (tipo === "alta" && !editando) {
      const r = G.validarContrasena($("cClave").value, c.email);
      const colores = ["#dc2626", "#dc2626", "#d97706", "#16a34a", "#16a34a"];
      $("medidor").style.width = ($("cClave").value ? (r.puntaje + 1) * 20 : 0) + "%";
      $("medidor").style.background = colores[r.puntaje];
      lv($("valClave"), $("cClave").value ? [{ nivel: r.puntaje >= 3 ? "ok" : r.puntaje === 2 ? "aviso" : "error", mensaje: "Fortaleza: " + r.etiqueta }].concat(r.items) : []);
    }
    return v;
  }
  function actualizarPaso1(c, deEmail) {
    if (!esAltaNueva()) { $("restoCuenta").style.display = ""; $("cGuardar").style.display = ""; return; }
    const norm = c.email ? G.normalizarEmail(c.email) : "";
    const formatoOk = !!norm && !deEmail.some((x) => x.nivel === "error");
    const libre = !!norm && usuarioLibre === norm;
    $("dispLibre").disabled = !formatoOk || libre;
    $("dispOcupado").disabled = !norm || ocupados.has(norm);
    $("copiarUsuario").disabled = !formatoOk;
    $("restoCuenta").style.display = libre ? "" : "none";
    $("cGuardar").style.display = libre ? "" : "none";
    const est = $("dispEstado");
    if (libre) { est.className = "disp ok"; est.textContent = "✓ Libre en Google: completá el resto de los datos."; }
    else if (norm && ocupados.has(norm)) { est.className = "disp err"; est.textContent = "✕ Ocupado en Google. Escribí otro usuario o elegí una opción."; }
    else if (!norm) { est.className = "disp"; est.textContent = "Escribí el usuario para empezar."; }
    else if (!formatoOk) { est.className = "disp err"; est.textContent = "Corregí el usuario antes de probarlo en Google."; }
    else { est.className = "disp"; est.textContent = "Pendiente: probalo en Google y marcá qué te dijo."; }
    if (!sugBase && norm && ocupados.has(norm)) sugBase = usuarioActual();
    const mostrarSug = !!sugBase;
    $("verSug").disabled = !mostrarSug && !formatoOk;
    $("verSug").textContent = mostrarSug ? "Ocultar sugerencias" : "💡 10 sugerencias";
    $("sugBloque").style.display = mostrarSug ? "" : "none";
    if (mostrarSug) {
      const nBase = G.normalizarEmail(sugBase);
      const sug = G.sugerirUsuarios(sugBase, datos, [...ocupados], 11).filter((u) => G.normalizarEmail(u) !== nBase).slice(0, 10);
      $("sugTit").textContent = `Sugerencias a partir de «${sugBase}» (formato válido; probalas en Google):`;
      $("sugerencias").innerHTML = sug.length ? sug.map((u) => `<button type="button" data-u="${esc(u)}"${G.normalizarEmail(u) === norm ? ' class="on"' : ""}>${esc(u)}</button>`).join("") : `<span class="nota">No encontré variantes; probá con otro nombre.</span>`;
    }
    pintarRetomar();
  }
  $("dispLibre").addEventListener("click", () => {
    const c = leerForm(); if (!c.email) return;
    const norm = G.normalizarEmail(c.email);
    ocupados.delete(norm); usuarioLibre = norm;
    validarForm();
    setTimeout(() => $("cClave").focus(), 50);
  });
  $("dispOcupado").addEventListener("click", () => {
    const c = leerForm(); if (!c.email) return;
    const norm = G.normalizarEmail(c.email);
    ocupados.add(norm); if (usuarioLibre === norm) usuarioLibre = "";
    sugBase = usuarioActual();
    validarForm();
  });
  $("sugerencias").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-u]"); if (!b) return;
    $("cEmail").value = b.dataset.u;
    validarForm();
    $("cEmail").focus();
  });

  // Sugerencias: se abren con el botón; si después escribís otro usuario, se recalculan con ese.
  $("verSug").addEventListener("click", () => { sugBase = sugBase ? "" : usuarioActual(); validarForm(); });
  $("cEmail").addEventListener("input", () => { if (sugBase) sugBase = usuarioActual(); });
  ["cEmail", "cRec", "cTel", "cDos", "cEstado", "cClave"].forEach((id) => $(id).addEventListener("input", validarForm));

  function abrirCuenta(id) {
    editando = id ? datos.cuentas.find((c) => c.id === id) : null;
    const c = editando || G.nuevaCuenta({ estado: "pendiente" });
    $("dCuentaTit").textContent = editando ? "Editar cuenta" : "Nueva cuenta";
    $("tipoAlta").style.display = editando ? "none" : "";
    $("cBorrar").style.display = editando ? "" : "none";
    $("cEmail").value = editando ? c.email : "";
    $("cNombre").value = c.nombre;
    opcionesGrupo($("cGrupo"), c.grupoId, "Sin grupo");
    $("cRec").value = c.recuperacion;
    $("listaEmails").innerHTML = datos.cuentas.filter((x) => !editando || x.id !== editando.id).map((x) => `<option value="${esc(x.email)}">`).join("");
    $("cTel").value = c.telefono;
    $("cDos").checked = !!c.dosPasos;
    $("cEstado").value = c.estado;
    $("cCreada").value = c.creada || "";
    $("cAcceso").value = c.ultimoAcceso || "";
    $("cEspacio").value = c.espacioGB == null ? "" : c.espacioGB;
    $("cEtiq").value = (c.etiquetas || []).join(", ");
    $("cNotas").value = c.notas;
    $("cClave").value = "";
    usuarioLibre = ""; sugBase = "";
    setTipo(editando ? "existe" : "alta");
    $("dCuenta").showModal();
    if (!editando) setTimeout(() => $("cEmail").focus(), 50);
  }
  function cerrarCuenta() { $("cClave").value = ""; $("dCuenta").close(); }
  $("cCancelar").addEventListener("click", cerrarCuenta);
  $("dCuenta").addEventListener("close", () => { $("cClave").value = ""; });
  $("cGuardar").addEventListener("click", () => {
    const v = validarForm();
    const errores = v.filter((x) => x.nivel === "error");
    if (errores.length) { aviso("Corregí los errores marcados con ✕."); return; }
    const c = leerForm();
    if (editando) Object.assign(editando, c, { id: editando.id });
    else { delete c.id; datos.cuentas.push(G.nuevaCuenta(c)); }
    cerrarCuenta();
    guardar();
    aviso(editando ? "Cuenta actualizada." : "Cuenta agregada.");
  });
  $("cBorrar").addEventListener("click", () => {
    if (!editando || !confirm(`¿Borrar ${editando.email} del inventario? (No se borra en Google.)`)) return;
    datos.cuentas = datos.cuentas.filter((c) => c.id !== editando.id);
    cerrarCuenta(); guardar(); aviso("Cuenta borrada del inventario.");
  });
  // ---------- marcador «Autocompletar alta de Google» ----------
  const CLAVE_MARCADOR = "gocuentas_marcador";
  function cfgMarcador() {
    let c = {};
    try { c = JSON.parse(localStorage.getItem(CLAVE_MARCADOR) || "{}") || {}; } catch (e) { c = {}; }
    const d = GoCuentasMarcador.DEFECTO;
    return { nombre: c.nombre || d.nombre, apellido: c.apellido || "", fecha: c.fecha || `${d.anio}-01-01`, genero: c.genero || d.genero };
  }
  function pintarMarcador() {
    const c = cfgMarcador();
    $("mNombre").value = c.nombre; $("mApellido").value = c.apellido; $("mFecha").value = c.fecha; $("mGenero").value = c.genero;
    const [anio, mes, dia] = c.fecha.split("-").map(Number);
    $("mEnlace").href = GoCuentasMarcador.generar({ nombre: c.nombre, apellido: c.apellido, dia, mes, anio, genero: c.genero });
  }
  function guardarMarcador() {
    const fecha = /^\d{4}-\d{2}-\d{2}$/.test($("mFecha").value) ? $("mFecha").value : "";
    try { localStorage.setItem(CLAVE_MARCADOR, JSON.stringify({ nombre: $("mNombre").value.trim(), apellido: $("mApellido").value.trim(), fecha, genero: $("mGenero").value })); } catch (e) { /* sin almacenamiento: queda solo en pantalla */ }
    pintarMarcador();
  }
  ["mNombre", "mApellido", "mFecha", "mGenero"].forEach((id) => $(id).addEventListener("change", guardarMarcador));
  $("mEnlace").addEventListener("click", (e) => { e.preventDefault(); aviso("Arrastralo a la barra de favoritos (PC) o usá «Copiar marcador» (celular)."); });
  $("mCopiar").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText($("mEnlace").href); aviso("Marcador copiado: pegalo como URL de un favorito llamado «gocuentas alta»."); }
    catch (e) { aviso("No se pudo copiar el marcador."); }
  });
  pintarMarcador();
  function usuarioActual() { return G.completarEmail($("cEmail").value).split("@")[0]; }
  // «Abrir alta de Google»: copia el usuario (el marcador lo lee) y lo pasa también en la dirección
  // Retomar el alta: «Abrir alta de Google» se abre en esta misma pestaña. Si volvés con «Atrás»
  // hasta gocuentas, el alta de Google queda «adelante» en el historial: avanzar ahí retoma esa
  // misma alta (Google guarda fecha y género), en vez de empezar una nueva vacía.
  const CLAVE_ALTA = "gocuentas_alta_google";
  function altaPendiente() {
    let a = null;
    try { a = JSON.parse(sessionStorage.getItem(CLAVE_ALTA) || "null"); } catch (e) { a = null; }
    if (!a || Date.now() - a.t > 3 * 3600e3) return null;
    return a;
  }
  function olvidarAlta() { try { sessionStorage.removeItem(CLAVE_ALTA); } catch (e) { /* nada */ } }
  function pintarRetomar() {
    const a = altaPendiente();
    const r = esAltaNueva() && !!a && !!a.volvio;
    $("abrirGoogle").textContent = r ? "Retomar alta de Google ↗" : "Abrir alta de Google ↗";
    $("retomarNota").style.display = r ? "" : "none";
  }
  $("altaCero").addEventListener("click", () => { olvidarAlta(); pintarRetomar(); aviso("Listo: «Abrir alta de Google» empieza un alta nueva."); });
  function guardarAlta(volvio) {
    try { sessionStorage.setItem(CLAVE_ALTA, JSON.stringify({ t: Date.now(), volvio, email: $("cEmail").value, ocupados: [...ocupados] })); } catch (err) { /* sin sessionStorage: igual abre */ }
  }
  /** Al volver con «Atrás» desde Google: marca el alta como retomable. Devuelve el alta o null. */
  function marcarVuelta() {
    const a = altaPendiente(); if (!a) return null;
    a.volvio = true; a.t = Date.now();
    try { sessionStorage.setItem(CLAVE_ALTA, JSON.stringify(a)); } catch (e) { /* nada */ }
    return a;
  }
  let salidas = 0;
  window.addEventListener("pagehide", () => { salidas++; });
  window.addEventListener("pageshow", (e) => { if (e.persisted && marcarVuelta() && $("dCuenta").open) pintarRetomar(); });
  $("abrirGoogle").addEventListener("click", (e) => {
    const u = $("copiarUsuario").disabled ? "" : usuarioActual();
    const pend = altaPendiente();
    if (esAltaNueva() && pend && pend.volvio) {
      e.preventDefault();
      guardarAlta(true);
      if (u && navigator.clipboard) navigator.clipboard.writeText(u).catch(() => {});
      const antes = salidas;
      history.forward();
      // Si no había a dónde avanzar (el navegador ya no tiene esa alta), se avisa y el botón vuelve a «Abrir».
      setTimeout(() => { if (salidas === antes) { olvidarAlta(); pintarRetomar(); aviso("No encontré el alta anterior: tocá «Abrir alta de Google» para empezar una nueva."); } }, 1500);
      return;
    }
    guardarAlta(false);
    // El usuario viaja en «continue» (Google lo conserva en todas las pantallas del alta); el marcador lo lee de ahí.
    $("abrirGoogle").href = "https://accounts.google.com/signup" + (u ? "?continue=" + encodeURIComponent("https://myaccount.google.com/?gocuentas=" + u) : "");
    if (u && navigator.clipboard) navigator.clipboard.writeText(u).catch(() => {});
  });

  $("copiarUsuario").addEventListener("click", async () => {
    const u = G.completarEmail($("cEmail").value).split("@")[0];
    if (!u) return aviso("Escribí primero el usuario.");
    try { await navigator.clipboard.writeText(u); aviso("Usuario copiado: " + u); } catch (e) { aviso("No se pudo copiar: " + u); }
  });

  // ---------- diálogo grupo ----------
  let grupoEd = null;
  function abrirGrupo(id) {
    grupoEd = id ? grupoPorId(id) : null;
    $("dGrupoTit").textContent = grupoEd ? "Editar grupo" : "Nuevo grupo";
    $("gBorrar").style.display = grupoEd ? "" : "none";
    $("gNombre").value = grupoEd ? grupoEd.nombre : "";
    $("gColor").value = grupoEd ? grupoEd.color : ["#4f46e5", "#0891b2", "#16a34a", "#d97706", "#db2777", "#7c3aed"][datos.grupos.length % 6];
    opcionesGrupo($("gPadre"), grupoEd ? grupoEd.padreId : "", "— (grupo principal)", grupoEd ? grupoEd.id : null);
    $("valGrupo").innerHTML = "";
    $("dGrupo").showModal();
    setTimeout(() => $("gNombre").focus(), 50);
  }
  $("gCancelar").addEventListener("click", () => $("dGrupo").close());
  $("gGuardar").addEventListener("click", () => {
    const nombre = $("gNombre").value.trim(), padreId = $("gPadre").value;
    const errs = [];
    if (!nombre) errs.push("Falta el nombre.");
    if (datos.grupos.some((g) => g.nombre.toLowerCase() === nombre.toLowerCase() && (!grupoEd || g.id !== grupoEd.id))) errs.push("Ya hay un grupo con ese nombre.");
    if (grupoEd && padreId && G.creaCicloGrupo(datos, grupoEd.id, padreId)) errs.push("No se puede poner un grupo dentro de uno de sus subgrupos.");
    if (errs.length) { lv($("valGrupo"), errs.map((m) => ({ nivel: "error", mensaje: m }))); return; }
    if (grupoEd) Object.assign(grupoEd, { nombre, padreId, color: $("gColor").value });
    else datos.grupos.push(G.nuevoGrupo({ nombre, padreId, color: $("gColor").value }));
    $("dGrupo").close(); guardar(); aviso("Grupo guardado.");
  });
  $("gBorrar").addEventListener("click", () => {
    if (!grupoEd) return;
    const cant = datos.cuentas.filter((c) => c.grupoId === grupoEd.id).length;
    if (!confirm(`¿Borrar el grupo «${grupoEd.nombre}»? ${cant ? `Sus ${cant} cuenta(s) y subgrupos pasan al grupo de arriba.` : "Sus subgrupos pasan al grupo de arriba."}`)) return;
    const arriba = grupoEd.padreId || "";
    datos.cuentas.forEach((c) => { if (c.grupoId === grupoEd.id) c.grupoId = arriba; });
    datos.grupos.forEach((g) => { if (g.padreId === grupoEd.id) g.padreId = arriba; });
    datos.grupos = datos.grupos.filter((g) => g.id !== grupoEd.id);
    $("dGrupo").close(); guardar(); aviso("Grupo borrado.");
  });

  // cerrar diálogos tocando afuera
  ["dCuenta", "dGrupo"].forEach((id) => $(id).addEventListener("click", (e) => { if (e.target.id === id) $(id).close(); }));

  // ---------- datos ----------
  function descargar(nombre, contenido, tipoMime) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([contenido], { type: tipoMime }));
    a.download = nombre;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  $("expJSON").addEventListener("click", () => descargar(`gocuentas-${G.hoyLocal()}.json`, G.exportarJSON(datos), "application/json"));
  $("expCSV").addEventListener("click", () => descargar(`gocuentas-${G.hoyLocal()}.csv`, G.exportarCSV(datos), "text/csv;charset=utf-8"));
  $("impBtn").addEventListener("click", () => $("impArchivo").click());
  $("impArchivo").addEventListener("change", async () => {
    const f = $("impArchivo").files[0]; $("impArchivo").value = "";
    if (!f) return;
    const modo = $("modoImp").value;
    if (modo === "reemplazar" && datos.cuentas.length && !confirm("Se reemplazan todas las cuentas y grupos de este dispositivo. ¿Seguir?")) return;
    try {
      const r = G.importarJSON(await f.text(), datos, modo);
      datos = r.datos; guardar();
      aviso(modo === "combinar" ? `${r.agregadas} agregada(s), ${r.actualizadas} actualizada(s).` : `${r.datos.cuentas.length} cuenta(s) importada(s).`);
    } catch (e) { aviso(e.message); }
  });
  $("borrarTodo").addEventListener("click", () => {
    if (!confirm("¿Borrar todas las cuentas y grupos de este dispositivo? Conviene descargar una copia antes.")) return;
    datos = G.datosVacios(); guardar(); aviso("Datos borrados.");
  });

  // otra pestaña del mismo navegador cambió los datos
  window.addEventListener("storage", (e) => { if (e.key === almacen.clave) { datos = almacen.cargar(); audit = G.auditar(datos); render(); } });

  function render() {
    if (vista === "cuentas") renderCuentas();
    else if (vista === "arbol") renderArbol();
    else if (vista === "grupos") renderGrupos();
  }
  render();

  // ---------- pantalla de inicio (configurable en Datos) ----------
  const CLAVE_INICIO = "gocuentas_inicio";
  let inicio = "nueva";
  try { inicio = localStorage.getItem(CLAVE_INICIO) || "nueva"; } catch (e) { /* sin almacenamiento: queda el de fábrica */ }
  $("inicio").value = inicio;
  $("inicio").addEventListener("change", () => {
    try { localStorage.setItem(CLAVE_INICIO, $("inicio").value); aviso("Listo: se usa la próxima vez que abras la app."); } catch (e) { aviso("No se pudo guardar en este dispositivo."); }
  });
  // Volviste con «Atrás» desde el alta de Google y el navegador recargó la página: se recupera lo que tenías.
  const nav = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
  const vuelta = nav && nav.type === "back_forward" ? marcarVuelta() : null;
  if (vuelta && !document.body.classList.contains("embed")) {
    abrirCuenta();
    $("cEmail").value = vuelta.email || "";
    (vuelta.ocupados || []).forEach((x) => ocupados.add(x));
    validarForm();
  } else if (inicio === "nueva" && !document.body.classList.contains("embed")) abrirCuenta();
})();
