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
    var W = window, D = document, TS = " y tocá Siguiente.";
    if (W.__gca) { return; }
    W.__gca = 1;
    var GEN = { nodecir: /no decir|rather not|prefer not/i, mujer: /^(mujer|female)$/i, hombre: /^(hombre|male)$/i };
    var caja = D.createElement("div"), txt = D.createElement("span");
    caja.style.cssText = "position:fixed;left:8px;right:8px;bottom:16px;z-index:9999999;background:#1e1b4b;color:#fff;font:14px sans-serif;padding:10px";
    caja.appendChild(txt);
    D.body.appendChild(caja);
    function msj(t, fin) { txt.textContent = "gocuentas: " + t; if (fin) { setTimeout(function () { caja.remove(); W.__gca = 0; }, 9000); } }
    function q(s) { var l = D.querySelectorAll(s), i; for (i = 0; i < l.length; i++) { if (l[i].getClientRects().length) { return l[i]; } } return null; }
    function tocar(e) { ["pointerdown", "mousedown", "pointerup", "mouseup", "click"].forEach(function (t) { e.dispatchEvent(new (t[0] === "p" ? PointerEvent : MouseEvent)(t, { bubbles: true, cancelable: true, view: W })); }); }
    function poner(e, v) {
      e.focus();
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), "value").set.call(e, String(v));
      ["input", "change"].forEach(function (t) { e.dispatchEvent(new Event(t, { bubbles: true })); });
      e.blur();
    }
    function sig() { var l = D.querySelectorAll("button"), i; for (i = 0; i < l.length; i++) { if (l[i].getClientRects().length && /^\s*(siguiente|next)\s*$/i.test(l[i].textContent)) { tocar(l[i]); return; } } }
    function esperar(f, ms) { return new Promise(function (ok) { var t = Date.now(); (function m() { var r = f(); if (r || Date.now() - t > ms) { ok(r); } else { setTimeout(m, 250); } })(); }); }
    function cumple(o, v, re) { return o.value === String(v) || o.getAttribute("data-value") === String(v) || (re && re.test(o.textContent.trim())); }
    function lista(id, v, re) {
      var e = D.getElementById(id), i;
      if (e && e.tagName === "SELECT") { for (i = 0; i < e.options.length; i++) { if (cumple(e.options[i], v, re)) { poner(e, e.options[i].value); return Promise.resolve(1); } } return Promise.resolve(0); }
      var c = e && (e.getAttribute("role") === "combobox" ? e : e.querySelector("[role=combobox]"));
      if (!c) { return Promise.resolve(0); }
      tocar(c);
      return esperar(function () { var l = D.querySelectorAll("[role=option]"), j; for (j = 0; j < l.length; j++) { if (l[j].getClientRects().length && cumple(l[j], v, re)) { return l[j]; } } }, 3000).then(function (o) { if (o) { tocar(o); } return o; });
    }
    function sale(s) {
      return esperar(function () { return !q(s); }, 8000).then(function (x) {
        if (x) { return x; }
        var mal = [].map.call(D.querySelectorAll("[aria-invalid=true]"), function (e) { return e.name || e.id || e.getAttribute("aria-label"); }).filter(String);
        msj("Google no avanzó" + (mal.length ? " (revisá: " + mal.join() + ")" : "") + ". Corregí" + TS);
        return esperar(function () { return !q(s); }, 300000);
      });
    }
    function usar(u, v) { poner(u, v); msj(v + " cargado: revisalo" + TS, 1); }
    function paso() {
      if (q("[name=firstName]")) { poner(q("[name=firstName]"), cfg.nombre); if (cfg.apellido && q("[name=lastName]")) { poner(q("[name=lastName]"), cfg.apellido); } msj("nombre..."); sig(); return sale("[name=firstName]"); }
      if (q("[name=day]")) {
        msj("fecha y género...");
        poner(q("[name=day]"), cfg.dia); poner(q("[name=year]"), cfg.anio);
        return lista("month", cfg.mes).then(function (a) { return lista("gender", "-", GEN[cfg.genero]).then(function (b) { if (!(a && b)) { msj("elegí " + (a ? "género" : "mes") + TS); return esperar(function () { return !q("[name=day]"); }, 300000); } setTimeout(sig, 300); return sale("[name=day]"); }); });
      }
      var R = D.querySelectorAll("[type=radio],[role=radio]");
      if (q("[name=Username]") || R.length) {
        if (!q("[name=Username]")) {
          var elegido = R[R.length - 1];
          [].forEach.call(R, function (x) { for (var e = x, k = 0; e && k < 6 && e.querySelectorAll("[type=radio],[role=radio]").length < 2; e = e.parentElement, k++) { if (/propia|your own/i.test((e.getAttribute("aria-label") || "") + e.textContent)) { elegido = x; return; } } });
          tocar(elegido);
        }
        return esperar(function () { return q("[name=Username]"); }, 5000).then(function (u) {
          if (!u) { msj("marcá la opción a mano.", 1); }
          else if (cfg.usuario) { usar(u, cfg.usuario); }
          else {
            u.focus(); msj("escribilo o ");
            var b = D.createElement("button");
            b.textContent = "Pegar usuario";
            b.onclick = function () { navigator.clipboard.readText().then(function (t) { t = ok(t); if (t) { usar(u, t); b.remove(); } else { msj("no es un usuario.", 1); } }, function () { msj("no pude pegar.", 1); }); };
            caja.appendChild(b);
          }
        });
      }
      msj("seguí a mano.", 1);
    }
    function ok(t) { t = (t || "").trim().replace(/@gmail\.com$/i, ""); return /^[a-z0-9.]{6,30}$/i.test(t) ? t : ""; }
    if (!/accounts\.google\./.test(location.host)) { msj("usalo en el alta de Google.", 1); return; }
    if (cfg.usuario === undefined) { try { cfg.usuario = ok((/gocuentas(=|%3D)([a-z0-9.]+)/i.exec(decodeURIComponent(location.href)) || [])[2]); } catch (e) { cfg.usuario = ""; } }
    var n = 0;
    (function seguir() { var r = paso(); if (r && n++ < 4) { r.then(function (x) { if (x) { setTimeout(seguir, 600); } }); } })();
  }

  function compactar(fuente) {
    return fuente.replace(/\n\s*/g, " ").replace(/\s{2,}/g, " ");
  }
  /* Escapa solo lo imprescindible para una URL javascript: (así el marcador entra en el campo URL del celular). */
  function escapar(t) { return t.replace(/[^\x21-\x7e]|[%#"<>\\`]/g, function (c) { return encodeURIComponent(c); }); }
  function generar(cfg) {
    var c = {}, k;
    for (k in DEFECTO) { c[k] = DEFECTO[k]; }
    for (k in (cfg || {})) { if (cfg[k] !== undefined && cfg[k] !== "") { c[k] = cfg[k]; } }
    c.dia = +c.dia; c.mes = +c.mes; c.anio = +c.anio;
    var codigo = (typeof globalThis !== "undefined" && globalThis.GoCuentasMarcadorMin) || compactar(alta.toString());
    var lit = Object.keys(c).map(function (k) { var v = c[k]; return k + ":" + (typeof v === "number" ? v : "'" + String(v).replace(/[\\']/g, "\\$&") + "'"); }).join(",");
    return "javascript:(" + escapar(codigo) + ")(" + escapar("{" + lit + "}") + ");void 0";
  }

  var api = { DEFECTO: DEFECTO, generar: generar, alta: alta };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; } else { raiz.GoCuentasMarcador = api; }
})(typeof self !== "undefined" ? self : this);
