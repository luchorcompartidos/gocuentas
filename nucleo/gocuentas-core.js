/*
 * gocuentas — núcleo (sin pantallas, sin dependencias).
 * Sirve igual en el navegador (window.GoCuentas) y en Node (require).
 * Formato de datos: ver nucleo/FORMATO.md.
 *
 * Nunca guarda contraseñas: el validador de contraseña trabaja en memoria y no devuelve el texto.
 */
(function (raiz, fabrica) {
  const api = fabrica();
  if (typeof module === "object" && module.exports) module.exports = api;
  else raiz.GoCuentas = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const FORMATO = "gocuentas";
  const VERSION_FORMATO = 1;
  const ESTADOS = ["pendiente", "activa", "suspendida", "cerrada"];
  const DOMINIOS_GMAIL = ["gmail.com", "googlemail.com"];

  // ---------- utilidades ----------
  const hoyLocal = () => {
    const d = new Date();
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  };
  const nuevoId = (pref) =>
    pref + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const texto = (v) => (v == null ? "" : String(v)).trim();
  const esEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(texto(s));

  /** Email normalizado para comparar: minúsculas, googlemail→gmail y, en Gmail, sin puntos ni "+alias". */
  function normalizarEmail(email) {
    let e = texto(email).toLowerCase();
    if (!e.includes("@")) e += "@gmail.com";
    let [usuario, dominio] = e.split("@");
    if (DOMINIOS_GMAIL.includes(dominio)) {
      dominio = "gmail.com";
      usuario = usuario.split("+")[0].replace(/\./g, "");
    }
    return usuario + "@" + dominio;
  }

  /** Completa "usuario" como "usuario@gmail.com". */
  function completarEmail(s) {
    const t = texto(s).toLowerCase();
    if (!t) return "";
    return t.includes("@") ? t : t + "@gmail.com";
  }

  // ---------- datos ----------
  function datosVacios() {
    return { formato: FORMATO, version: VERSION_FORMATO, grupos: [], cuentas: [] };
  }

  function nuevaCuenta(campos) {
    const c = Object.assign(
      {
        id: nuevoId("c"),
        email: "",
        nombre: "",
        grupoId: "",
        recuperacion: "",      // email de recuperación (puede ser otra cuenta del inventario)
        telefono: "",          // solo una referencia (ej. "…4512"), opcional
        dosPasos: false,
        estado: "activa",
        creada: hoyLocal(),
        ultimoAcceso: "",
        espacioGB: null,
        etiquetas: [],
        notas: "",
      },
      campos || {}
    );
    c.email = completarEmail(c.email);
    c.recuperacion = texto(c.recuperacion).toLowerCase();
    if (!ESTADOS.includes(c.estado)) c.estado = "activa";
    return c;
  }

  function nuevoGrupo(campos) {
    return Object.assign({ id: nuevoId("g"), nombre: "", color: "#4f46e5", padreId: "" }, campos || {});
  }

  /** Revisa y repara un objeto leído (de localStorage o de un archivo). Lanza Error si no es de gocuentas. */
  function normalizarDatos(obj) {
    if (!obj || typeof obj !== "object") throw new Error("El archivo no tiene datos.");
    if (obj.formato !== FORMATO) throw new Error("El archivo no es de gocuentas.");
    if ((obj.version || 0) > VERSION_FORMATO)
      throw new Error("El archivo es de una versión más nueva de gocuentas: actualizá la app.");
    const d = datosVacios();
    d.grupos = (Array.isArray(obj.grupos) ? obj.grupos : []).filter((g) => g && g.id).map((g) => nuevoGrupo(g));
    const ids = new Set(d.grupos.map((g) => g.id));
    d.grupos.forEach((g) => { if (g.padreId && (!ids.has(g.padreId) || g.padreId === g.id)) g.padreId = ""; });
    d.cuentas = (Array.isArray(obj.cuentas) ? obj.cuentas : [])
      .filter((c) => c && c.email)
      .map((c) => {
        const n = nuevaCuenta(c);
        delete n.contrasena; delete n.password; // por si un archivo externo las trae
        if (n.grupoId && !ids.has(n.grupoId)) n.grupoId = "";
        return n;
      });
    return d;
  }

  // ---------- validador de usuario (reglas públicas de Gmail) ----------
  /**
   * Valida el nombre de usuario para una cuenta de Gmail nueva.
   * Devuelve [{nivel:"error"|"aviso"|"ok", campo, mensaje}]
   * No confirma disponibilidad en Google (no hay forma oficial de consultarlo).
   */
  function validarUsuario(entrada) {
    const out = [];
    const add = (nivel, mensaje) => out.push({ nivel, campo: "email", mensaje });
    let t = texto(entrada).toLowerCase();
    if (!t) { add("error", "Falta el usuario."); return out; }
    let dominio = "gmail.com";
    if (t.includes("@")) { [t, dominio] = t.split("@"); }
    if (!DOMINIOS_GMAIL.includes(dominio)) {
      add("aviso", `El dominio ${dominio} no es de Gmail: no se validan las reglas de usuario.`);
      if (!esEmail(t + "@" + dominio)) add("error", "El email no tiene un formato válido.");
      return out;
    }
    const largo = t.replace(/\./g, "").length;
    if (largo < 6) add("error", "Tiene que tener al menos 6 caracteres (sin contar puntos).");
    if (t.length > 30) add("error", "Puede tener como máximo 30 caracteres.");
    if (/[^a-z0-9.]/.test(t)) add("error", "Solo se permiten letras (a-z), números y puntos. Sin tildes, ñ, espacios, guiones ni _.");
    if (/^\./.test(t) || /\.$/.test(t)) add("error", "No puede empezar ni terminar con punto.");
    if (/\.\./.test(t)) add("error", "No puede tener dos puntos seguidos.");
    if (/^[0-9.]+$/.test(t)) add("error", "Tiene que incluir al menos una letra.");
    if (/google|gmail/.test(t)) add("aviso", "Google suele rechazar usuarios que contienen «google» o «gmail».");
    if (t.includes(".")) add("aviso", "Gmail ignora los puntos: «" + t + "» y «" + t.replace(/\./g, "") + "» son la misma cuenta.");
    if (!out.some((x) => x.nivel === "error")) add("ok", "El formato es válido. Falta confirmar en Google que esté libre.");
    return out;
  }

  /**
   * Propone variantes del usuario con formato válido de Gmail, que no estén en el inventario
   * ni en la lista de ocupados (los que Google ya dijo que están tomados).
   * No confirma disponibilidad: solo da opciones para probar en Google.
   */
  function sugerirUsuarios(base, datos, ocupados, cantidad) {
    const n = cantidad || 4;
    let b = texto(base).toLowerCase().split("@")[0]
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ñ/g, "n")
      .replace(/[^a-z0-9.]+/g, ".").replace(/\.{2,}/g, ".").replace(/^\.+|\.+$/g, "");
    if (!b || !/[a-z]/.test(b)) return [];
    if (b.length > 24) b = b.slice(0, 24).replace(/\.+$/, "");
    const anio = new Date().getFullYear();
    const yy = String(anio).slice(2);
    const cands = [b, b + anio, b + "." + anio, b + yy, b + ".ok", b + ".app", b + "." + yy];
    // Variantes con las partes del nombre (juan.perez → perez.juan, j.perez, juan.p)
    const partes = b.split(".").filter(Boolean);
    if (partes.length >= 2) {
      const pri = partes[0], ult = partes[partes.length - 1];
      cands.push(ult + "." + pri, pri[0] + "." + ult, pri + "." + ult[0], ult + "." + pri + yy);
    }
    cands.push(b + ".ar", b + ".arg", b + ".web", b + ".mail", b + ".info");
    for (let i = 1; i <= 9; i++) cands.push(b + "0" + i);
    for (let i = 10; i <= 99; i += 11) cands.push(b + i);
    const tomados = new Set([].concat(
      ((datos && datos.cuentas) || []).map((c) => normalizarEmail(c.email)),
      (ocupados || []).map((e) => normalizarEmail(e))));
    const vistos = new Set();
    const out = [];
    for (const c of cands) {
      const norm = normalizarEmail(c);
      if (vistos.has(norm) || tomados.has(norm)) continue;
      vistos.add(norm);
      if (validarUsuario(c).some((x) => x.nivel === "error")) continue;
      out.push(c);
      if (out.length >= n) break;
    }
    return out;
  }

  // ---------- validador de contraseña (en memoria, no se guarda) ----------
  const COMUNES = ["123456", "12345678", "123456789", "password", "contraseña", "qwerty", "111111", "abc123", "iloveyou", "argentina", "boca", "river", "admin", "000000"];
  /** Devuelve {puntaje:0..4, etiqueta, items:[{nivel,campo,mensaje}]} sin guardar nada. */
  function validarContrasena(clave, usuario) {
    const items = [];
    const add = (nivel, mensaje) => items.push({ nivel, campo: "contrasena", mensaje });
    const c = String(clave || "");
    if (!c) { add("error", "Falta la contraseña."); return { puntaje: 0, etiqueta: "—", items }; }
    if (c.length < 8) add("error", "Google pide al menos 8 caracteres.");
    let tipos = 0;
    if (/[a-z]/.test(c)) tipos++;
    if (/[A-Z]/.test(c)) tipos++;
    if (/[0-9]/.test(c)) tipos++;
    if (/[^A-Za-z0-9]/.test(c)) tipos++;
    if (tipos < 3) add("aviso", "Combiná mayúsculas, minúsculas, números y símbolos.");
    const baja = c.toLowerCase();
    if (COMUNES.some((w) => baja.includes(w))) add("error", "Contiene una contraseña muy común.");
    const u = texto(usuario).toLowerCase().split("@")[0].replace(/\./g, "");
    if (u.length >= 4 && baja.replace(/\./g, "").includes(u)) add("error", "No uses el nombre de usuario dentro de la contraseña.");
    if (/(.)\1\1/.test(c)) add("aviso", "Evitá repetir el mismo carácter varias veces seguidas.");
    let puntaje = 0;
    if (c.length >= 8) puntaje++;
    if (c.length >= 12) puntaje++;
    if (tipos >= 3) puntaje++;
    if (c.length >= 16 && tipos >= 3) puntaje++;
    if (items.some((x) => x.nivel === "error")) puntaje = Math.min(puntaje, 1);
    const etiqueta = ["Muy débil", "Débil", "Aceptable", "Buena", "Muy buena"][puntaje];
    if (!items.some((x) => x.nivel === "error")) add("ok", "Guardala en tu gestor de contraseñas: gocuentas no la guarda.");
    return { puntaje, etiqueta, items };
  }

  // ---------- validación de una cuenta contra el inventario ----------
  /**
   * opciones: { alta: true } para una cuenta nueva (aplica reglas de usuario de Gmail).
   * Devuelve [{nivel, campo, mensaje}].
   */
  function validarCuenta(cuenta, datos, opciones) {
    const op = opciones || {};
    const out = [];
    const add = (nivel, campo, mensaje) => out.push({ nivel, campo, mensaje });
    const email = completarEmail(cuenta.email);
    if (!email) { add("error", "email", "Falta el email."); return out; }
    if (op.alta) validarUsuario(email).forEach((x) => x.nivel !== "ok" && out.push(x));
    else if (!esEmail(email)) add("error", "email", "El email no tiene un formato válido.");

    const norm = normalizarEmail(email);
    const otras = (datos ? datos.cuentas : []).filter((c) => c.id !== cuenta.id);
    const dup = otras.find((c) => normalizarEmail(c.email) === norm);
    if (dup) add("error", "email", `Ya está en el inventario como ${dup.email}.`);

    const rec = texto(cuenta.recuperacion).toLowerCase();
    if (!rec) add("aviso", "recuperacion", "Sin email de recuperación: si perdés el acceso, cuesta recuperarla.");
    else if (!esEmail(rec)) add("error", "recuperacion", "El email de recuperación no tiene un formato válido.");
    else if (normalizarEmail(rec) === norm) add("error", "recuperacion", "El email de recuperación no puede ser la misma cuenta.");
    else if (datos) {
      const cadena = cadenaRecuperacion(Object.assign({}, cuenta, { email }), datos);
      if (cadena.ciclo) add("aviso", "recuperacion", "Ciclo de recuperación: " + cadena.emails.join(" → ") + ". Si perdés una, las otras no ayudan a recuperarla.");
      const recCuenta = otras.find((c) => normalizarEmail(c.email) === normalizarEmail(rec));
      if (recCuenta && recCuenta.estado === "cerrada") add("aviso", "recuperacion", "La cuenta de recuperación está marcada como cerrada.");
    }
    if (!texto(cuenta.telefono)) add("aviso", "telefono", "Sin teléfono de recuperación cargado.");
    if (!cuenta.dosPasos && cuenta.estado !== "pendiente") add("aviso", "dosPasos", "Sin verificación en dos pasos.");
    if (!out.some((x) => x.nivel === "error" || x.nivel === "aviso")) add("ok", "", "Todo en orden.");
    return out;
  }

  /** Recorre la cadena cuenta → recuperación → … y detecta ciclos dentro del inventario. */
  function cadenaRecuperacion(cuenta, datos) {
    const porEmail = new Map(datos.cuentas.map((c) => [normalizarEmail(c.email), c]));
    porEmail.set(normalizarEmail(cuenta.email), cuenta);
    const vistos = [];
    let actual = cuenta;
    while (actual) {
      const n = normalizarEmail(actual.email);
      if (vistos.includes(n)) return { ciclo: true, emails: vistos.concat(n).map((e) => porEmail.get(e).email) };
      vistos.push(n);
      const r = texto(actual.recuperacion);
      actual = r ? porEmail.get(normalizarEmail(r)) : null;
    }
    return { ciclo: false, emails: vistos.map((e) => porEmail.get(e).email) };
  }

  /** Resumen de problemas de todo el inventario: { [cuentaId]: {errores, avisos} } */
  function auditar(datos) {
    const r = {};
    datos.cuentas.forEach((c) => {
      const v = validarCuenta(c, datos);
      r[c.id] = {
        errores: v.filter((x) => x.nivel === "error").length,
        avisos: v.filter((x) => x.nivel === "aviso").length,
        items: v,
      };
    });
    return r;
  }

  // ---------- árbol de recuperación ----------
  /**
   * Árbol por recuperación: cada cuenta cuelga de la cuenta que la recupera.
   * Raíces: cuentas sin recuperación o con recuperación externa (fuera del inventario).
   * Devuelve { raices:[nodo], externos:{email:[nodo]}, ciclos:[nodo] } con nodo = {cuenta, hijos:[nodo]}.
   */
  function arbolRecuperacion(datos) {
    const porEmail = new Map(datos.cuentas.map((c) => [normalizarEmail(c.email), c]));
    const hijosDe = new Map();
    const raices = [], externos = {};
    datos.cuentas.forEach((c) => {
      const r = texto(c.recuperacion);
      const padre = r ? porEmail.get(normalizarEmail(r)) : null;
      if (padre && padre.id !== c.id) {
        if (!hijosDe.has(padre.id)) hijosDe.set(padre.id, []);
        hijosDe.get(padre.id).push(c);
      } else if (r && !padre) {
        (externos[r.toLowerCase()] = externos[r.toLowerCase()] || []).push(c);
      } else raices.push(c);
    });
    const usados = new Set();
    const nodo = (c) => {
      usados.add(c.id);
      const hijos = (hijosDe.get(c.id) || []).filter((h) => !usados.has(h.id)).sort(porEmailAsc);
      return { cuenta: c, hijos: hijos.map(nodo) };
    };
    const res = { raices: raices.sort(porEmailAsc).map(nodo), externos: {}, ciclos: [] };
    Object.keys(externos).sort().forEach((e) => { res.externos[e] = externos[e].sort(porEmailAsc).map(nodo); });
    // lo que queda sin recorrer está en ciclos
    datos.cuentas.filter((c) => !usados.has(c.id)).sort(porEmailAsc).forEach((c) => { if (!usados.has(c.id)) res.ciclos.push(nodo(c)); });
    return res;
  }
  const porEmailAsc = (a, b) => a.email.localeCompare(b.email);

  // ---------- árbol de grupos ----------
  /** Devuelve [{grupo, hijos:[...], cuentas:[...]}] más un nodo "Sin grupo" al final si hace falta. */
  function arbolGrupos(datos) {
    const porPadre = new Map();
    datos.grupos.forEach((g) => {
      const p = g.padreId || "";
      if (!porPadre.has(p)) porPadre.set(p, []);
      porPadre.get(p).push(g);
    });
    const vistos = new Set();
    const nodo = (g) => {
      vistos.add(g.id);
      return {
        grupo: g,
        hijos: (porPadre.get(g.id) || []).filter((h) => !vistos.has(h.id)).sort((a, b) => a.nombre.localeCompare(b.nombre)).map(nodo),
        cuentas: datos.cuentas.filter((c) => c.grupoId === g.id).sort(porEmailAsc),
      };
    };
    const res = (porPadre.get("") || []).sort((a, b) => a.nombre.localeCompare(b.nombre)).map(nodo);
    datos.grupos.filter((g) => !vistos.has(g.id)).forEach((g) => res.push(nodo(g))); // grupos en ciclo
    const sueltas = datos.cuentas.filter((c) => !c.grupoId).sort(porEmailAsc);
    if (sueltas.length) res.push({ grupo: null, hijos: [], cuentas: sueltas });
    return res;
  }

  /** true si poner a "grupoId" dentro de "padreId" armaría un ciclo. */
  function creaCicloGrupo(datos, grupoId, padreId) {
    let p = padreId;
    const porId = new Map(datos.grupos.map((g) => [g.id, g]));
    while (p) { if (p === grupoId) return true; p = (porId.get(p) || {}).padreId; }
    return false;
  }

  // ---------- importar / exportar ----------
  function exportarJSON(datos) {
    return JSON.stringify(Object.assign({}, datos, { formato: FORMATO, version: VERSION_FORMATO, exportado: new Date().toISOString() }), null, 2);
  }

  /** modo: "reemplazar" | "combinar" (combinar: por email normalizado; lo importado pisa los campos). */
  function importarJSON(textoJSON, actuales, modo) {
    let obj;
    try { obj = JSON.parse(textoJSON); } catch (e) { throw new Error("El archivo no es un JSON válido."); }
    const nuevos = normalizarDatos(obj);
    if (modo !== "combinar" || !actuales) return { datos: nuevos, agregadas: nuevos.cuentas.length, actualizadas: 0 };
    const d = normalizarDatos(JSON.parse(JSON.stringify(actuales)));
    const gruposPorNombre = new Map(d.grupos.map((g) => [g.nombre.toLowerCase(), g]));
    const mapaG = {};
    nuevos.grupos.forEach((g) => {
      const ya = gruposPorNombre.get(g.nombre.toLowerCase());
      if (ya) mapaG[g.id] = ya.id;
      else { const n = nuevoGrupo(Object.assign({}, g)); d.grupos.push(n); gruposPorNombre.set(n.nombre.toLowerCase(), n); mapaG[g.id] = n.id; }
    });
    d.grupos.forEach((g) => { if (g.padreId && mapaG[g.padreId] && !d.grupos.some((x) => x.id === g.padreId)) g.padreId = mapaG[g.padreId]; });
    let agregadas = 0, actualizadas = 0;
    nuevos.cuentas.forEach((c) => {
      const grupoId = c.grupoId ? mapaG[c.grupoId] || "" : "";
      const ya = d.cuentas.find((x) => normalizarEmail(x.email) === normalizarEmail(c.email));
      if (ya) { Object.assign(ya, c, { id: ya.id, grupoId: grupoId || ya.grupoId }); actualizadas++; }
      else { d.cuentas.push(nuevaCuenta(Object.assign({}, c, { grupoId }))); agregadas++; }
    });
    return { datos: d, agregadas, actualizadas };
  }

  /** CSV (separador ;, con BOM para que Excel lo abra con tildes). */
  function exportarCSV(datos) {
    const nombreGrupo = (id) => (datos.grupos.find((g) => g.id === id) || {}).nombre || "";
    const col = ["email", "nombre", "grupo", "estado", "recuperacion", "telefono", "dosPasos", "creada", "ultimoAcceso", "espacioGB", "etiquetas", "notas"];
    const q = (v) => { const s = v == null ? "" : String(v); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const filas = datos.cuentas.map((c) => [c.email, c.nombre, nombreGrupo(c.grupoId), c.estado, c.recuperacion, c.telefono, c.dosPasos ? "sí" : "no", c.creada, c.ultimoAcceso, c.espacioGB == null ? "" : c.espacioGB, (c.etiquetas || []).join(", "), c.notas].map(q).join(";"));
    return "﻿" + [col.join(";")].concat(filas).join("\r\n");
  }

  // ---------- almacenamiento ----------
  /** Guarda en localStorage (o en cualquier objeto con getItem/setItem). */
  function crearAlmacen(storage, clave) {
    const k = clave || "gocuentas_datos";
    return {
      cargar() {
        try { const t = storage.getItem(k); return t ? normalizarDatos(JSON.parse(t)) : datosVacios(); }
        catch (e) { return datosVacios(); }
      },
      guardar(datos) { storage.setItem(k, JSON.stringify(datos)); },
      clave: k,
    };
  }

  return {
    FORMATO, VERSION_FORMATO, ESTADOS,
    hoyLocal, normalizarEmail, completarEmail, esEmail,
    datosVacios, nuevaCuenta, nuevoGrupo, normalizarDatos,
    validarUsuario, sugerirUsuarios, validarContrasena, validarCuenta, cadenaRecuperacion, auditar,
    arbolRecuperacion, arbolGrupos, creaCicloGrupo,
    exportarJSON, importarJSON, exportarCSV, crearAlmacen,
  };
});
