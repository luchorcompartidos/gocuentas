/* gocuentas — marcador «Autocompletar alta de Google».
   Genera un marcador (bookmarklet) que, tocado en la página de alta de Google:
   1) completa Nombre y toca Siguiente;
   2) completa fecha de nacimiento y género y toca Siguiente;
   3) en «Cómo acceder» elige «Crear tu propia dirección» y precarga el usuario de Gmail (sin tocar Siguiente).
   Se puede tocar de nuevo en cualquier pantalla: sigue desde donde esté.
   Regla para la función `alta`: sin comentarios de línea (//) y con punto y coma,
   porque el marcador se guarda en una sola línea. */
(function (raiz) {
  var DEFECTO = { nombre: "username", dia: 1, mes: 1, anio: 1990, genero: "nodecir" };

  function alta(cfg) {
    var W = window, D = document;
    if (W.__gocuentasAlta) { return; }
    W.__gocuentasAlta = 1;
    var GEN = { nodecir: /prefiero no decir|rather not say|prefer not to say|no quiero decir/i, mujer: /^(mujer|female|woman)$/i, hombre: /^(hombre|male|man)$/i };
    var MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
    var MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
    var caja = D.createElement("div");
    caja.style.cssText = "position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147483647;background:#1e1b4b;color:#fff;font:14px/1.35 system-ui,sans-serif;padding:10px 14px;border-radius:10px;box-shadow:0 4px 18px rgba(0,0,0,.35);max-width:92vw";
    D.body.appendChild(caja);
    function msj(t, fin) { caja.textContent = "gocuentas: " + t; if (fin) { setTimeout(function () { caja.remove(); W.__gocuentasAlta = 0; }, 7000); } }
    function visible(e) { return !!(e && (e.offsetWidth || e.offsetHeight || e.getClientRects().length)); }
    function q(s) { var l = D.querySelectorAll(s); for (var i = 0; i < l.length; i++) { if (visible(l[i])) { return l[i]; } } return null; }
    function poner(e, v) {
      var p = e.tagName === "SELECT" ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
      e.focus();
      Object.getOwnPropertyDescriptor(p, "value").set.call(e, String(v));
      e.dispatchEvent(new Event("input", { bubbles: true }));
      e.dispatchEvent(new Event("change", { bubbles: true }));
      e.blur();
    }
    function siguiente() {
      var l = D.querySelectorAll("button,[role=button]");
      for (var i = 0; i < l.length; i++) { if (visible(l[i]) && /^\s*(siguiente|next)\s*$/i.test(l[i].textContent)) { l[i].click(); return true; } }
      return false;
    }
    function esperar(cond, ms) {
      return new Promise(function (ok) { var t0 = Date.now(); (function mirar() { var r = cond(); if (r) { ok(r); } else if (Date.now() - t0 > ms) { ok(null); } else { setTimeout(mirar, 250); } })(); });
    }
    function pausa(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
    function elegirLista(id, valor, prueba) {
      var e = D.getElementById(id) || q("select[name=" + id + "]");
      if (e && e.tagName === "SELECT") {
        for (var i = 0; i < e.options.length; i++) { var o = e.options[i]; if (o.value === String(valor) || (prueba && prueba.test(o.textContent.trim()))) { poner(e, o.value); return Promise.resolve(true); } }
        return Promise.resolve(false);
      }
      var c = e && (e.getAttribute("role") === "combobox" ? e : e.querySelector("[role=combobox]"));
      if (!c) { return Promise.resolve(false); }
      c.click();
      return esperar(function () {
        var ops = D.querySelectorAll("[role=option]");
        for (var j = 0; j < ops.length; j++) { var o = ops[j]; var dv = o.getAttribute("data-value"); if (visible(o) && (dv === String(valor) || (prueba && prueba.test(o.textContent.trim())))) { return o; } }
        return null;
      }, 3000).then(function (o) { if (o) { o.click(); return true; } D.body.click(); return false; });
    }
    function paso() {
      if (q("input[name=firstName]")) { return "nombre"; }
      if (q("input[name=day]") || q("#day")) { return "fecha"; }
      if (q("input[name=Username]") || q("input[type=radio]")) { return "usuario"; }
      return "";
    }
    function nombre() {
      poner(q("input[name=firstName]"), cfg.nombre);
      var ap = q("input[name=lastName]"); if (ap && cfg.apellido) { poner(ap, cfg.apellido); }
      msj("nombre completo, sigo…");
      return pausa(400).then(function () { siguiente(); return esperar(function () { return !q("input[name=firstName]"); }, 15000); });
    }
    function fecha() {
      msj("completando fecha de nacimiento y género…");
      poner(q("input[name=day]") || q("#day"), cfg.dia);
      poner(q("input[name=year]") || q("#year"), cfg.anio);
      var m = cfg.mes - 1;
      return elegirLista("month", cfg.mes, new RegExp("^(" + MESES[m] + "|" + MONTHS[m] + ")$", "i"))
        .then(function (okMes) { return elegirLista("gender", "", GEN[cfg.genero] || GEN.nodecir).then(function (okGen) { return okMes && okGen; }); })
        .then(function (ok) {
          if (!ok) { return "manual"; }
          return pausa(400).then(function () { siguiente(); return esperar(function () { return !(q("input[name=day]") || q("#day")); }, 15000); });
        });
    }
    function usuario() {
      if (!cfg.usuario) { msj("listo. Elegí tu dirección de Gmail y tocá Siguiente.", 1); return; }
      var r = D.querySelectorAll("input[type=radio]"), propio = null;
      for (var i = 0; i < r.length; i++) {
        var et = (r[i].closest("label,[role=radio],div") || r[i]).textContent + " " + (r[i].getAttribute("aria-label") || "");
        if (/propia|create your own|crear una direcci|own gmail/i.test(et)) { propio = r[i]; }
      }
      if (propio && !propio.checked) { propio.click(); }
      return esperar(function () { return q("input[name=Username]"); }, 5000).then(function (u) {
        if (!u) { msj("no encontré dónde escribir el usuario: pegalo a mano (" + cfg.usuario + ").", 1); return; }
        poner(u, cfg.usuario);
        msj("usuario «" + cfg.usuario + "» cargado. Revisalo y tocá Siguiente: Google te dice si está libre.", 1);
      });
    }
    function leerUsuario() {
      var m = /gocuentas=([a-z0-9.]{6,30})/i.exec(location.hash + " " + location.search);
      if (m) { return Promise.resolve(m[1]); }
      var valido = function (t) { t = (t || "").trim().replace(/@gmail\.com$/i, ""); return /^[a-z0-9.]{6,30}$/i.test(t) ? t : ""; };
      var pedir = function (sug) { var t = W.prompt("gocuentas: usuario de Gmail para precargar (vacío = no precargar)", sug || ""); return valido(t); };
      if (navigator.clipboard && navigator.clipboard.readText) {
        return navigator.clipboard.readText().then(function (t) { return valido(t) || pedir(""); }, function () { return pedir(""); });
      }
      return Promise.resolve(pedir(""));
    }
    if (!/accounts\.google\.com$/.test(location.hostname) && !cfg.prueba) { msj("abrí primero el alta de Google y tocá el marcador ahí.", 1); return; }
    (cfg.usuario === undefined ? leerUsuario() : Promise.resolve(cfg.usuario)).then(function (u) {
      cfg.usuario = u;
      var vueltas = 0;
      (function seguir() {
        var p = paso(); vueltas++;
        if (vueltas > 6) { msj("me frené: seguí a mano desde acá.", 1); return; }
        if (p === "nombre") { nombre().then(function (r) { if (r) { seguir(); } else { msj("Google no pasó de pantalla: revisá y tocá Siguiente.", 1); } }); }
        else if (p === "fecha") { fecha().then(function (r) { if (r === "manual") { msj("completé lo que pude: elegí mes o género a mano y tocá Siguiente.", 1); } else if (r) { seguir(); } else { msj("Google no pasó de pantalla: revisá y tocá Siguiente.", 1); } }); }
        else if (p === "usuario") { usuario(); }
        else if (vueltas < 3) { msj("esperando la pantalla de Google…"); setTimeout(seguir, 1500); }
        else { msj("no reconozco esta pantalla: seguí a mano.", 1); }
      })();
    });
  }

  function compactar(fuente) {
    return fuente.replace(/\n\s*/g, " ").replace(/\s{2,}/g, " ");
  }
  function generar(cfg) {
    var c = {}, k;
    for (k in DEFECTO) { c[k] = DEFECTO[k]; }
    for (k in (cfg || {})) { if (cfg[k] !== undefined && cfg[k] !== "") { c[k] = cfg[k]; } }
    c.dia = +c.dia; c.mes = +c.mes; c.anio = +c.anio;
    return "javascript:(" + encodeURIComponent(compactar(alta.toString())) + ")(" + encodeURIComponent(JSON.stringify(c)) + ");void 0";
  }

  var api = { DEFECTO: DEFECTO, generar: generar, alta: alta };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; } else { raiz.GoCuentasMarcador = api; }
})(typeof self !== "undefined" ? self : this);
