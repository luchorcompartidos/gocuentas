// Pruebas del núcleo: node pruebas/nucleo.test.js
const assert = require("assert");
const G = require("../nucleo/gocuentas-core.js");
let ok = 0;
const t = (nombre, fn) => { fn(); ok++; console.log("✓ " + nombre); };
const niveles = (arr) => arr.map((x) => x.nivel);
const hayError = (arr) => arr.some((x) => x.nivel === "error");

t("normalizar email de Gmail", () => {
  assert.strictEqual(G.normalizarEmail("Juan.Perez+x@GoogleMail.com"), "juanperez@gmail.com");
  assert.strictEqual(G.normalizarEmail("juan.perez"), "juanperez@gmail.com");
  assert.strictEqual(G.normalizarEmail("a.b@empresa.com"), "a.b@empresa.com");
});

t("usuario válido", () => {
  const r = G.validarUsuario("lucho.pruebas2026");
  assert.ok(!hayError(r), JSON.stringify(r));
  assert.ok(niveles(r).includes("ok"));
});

t("usuario inválido", () => {
  assert.ok(hayError(G.validarUsuario("abc")));
  assert.ok(hayError(G.validarUsuario("a".repeat(31))));
  assert.ok(hayError(G.validarUsuario("juan_perez")));
  assert.ok(hayError(G.validarUsuario(".juanperez")));
  assert.ok(hayError(G.validarUsuario("juan..perez")));
  assert.ok(hayError(G.validarUsuario("12345678")));
  assert.ok(hayError(G.validarUsuario("muñeca2026")));
  assert.ok(niveles(G.validarUsuario("migoogle2026")).includes("aviso"));
});

t("contraseña: no se devuelve el texto", () => {
  const r = G.validarContrasena("Hola-Mundo-2026!", "lucho");
  assert.ok(!JSON.stringify(r).includes("Hola-Mundo"));
  assert.ok(r.puntaje >= 3);
  assert.ok(G.validarContrasena("123456789", "x").puntaje <= 1);
  assert.ok(hayError(G.validarContrasena("luchoperez99!", "lucho.perez").items));
});

function base() {
  const d = G.datosVacios();
  const g1 = G.nuevoGrupo({ nombre: "Personal" });
  const g2 = G.nuevoGrupo({ nombre: "Apps", padreId: g1.id });
  d.grupos.push(g1, g2);
  d.cuentas.push(
    G.nuevaCuenta({ email: "principal@gmail.com", recuperacion: "yo@empresa.com", telefono: "…4512", dosPasos: true, grupoId: g1.id }),
    G.nuevaCuenta({ email: "apps.uno", recuperacion: "principal@gmail.com", grupoId: g2.id }),
    G.nuevaCuenta({ email: "appsdos@gmail.com", recuperacion: "apps.uno@gmail.com" }),
    G.nuevaCuenta({ email: "huerfana@gmail.com" })
  );
  return d;
}

t("duplicado con puntos", () => {
  const d = base();
  const r = G.validarCuenta(G.nuevaCuenta({ email: "a.ppsuno@gmail.com" }), d, { alta: true });
  assert.ok(r.some((x) => x.nivel === "error" && /inventario/.test(x.mensaje)));
});

t("ciclo de recuperación", () => {
  const d = base();
  d.cuentas.push(G.nuevaCuenta({ email: "c1@gmail.com", recuperacion: "c2@gmail.com" }), G.nuevaCuenta({ email: "c2@gmail.com", recuperacion: "c1@gmail.com" }));
  const c1 = d.cuentas.find((c) => c.email === "c1@gmail.com");
  assert.ok(G.validarCuenta(c1, d).some((x) => /Ciclo/.test(x.mensaje)));
  const a = G.arbolRecuperacion(d);
  assert.strictEqual(a.ciclos.length, 1);
  assert.strictEqual(a.ciclos[0].hijos.length, 1);
});

t("árbol de recuperación", () => {
  const a = G.arbolRecuperacion(base());
  assert.deepStrictEqual(a.raices.map((n) => n.cuenta.email), ["huerfana@gmail.com"]);
  const ext = a.externos["yo@empresa.com"];
  assert.strictEqual(ext[0].cuenta.email, "principal@gmail.com");
  assert.strictEqual(ext[0].hijos[0].cuenta.email, "apps.uno@gmail.com");
  assert.strictEqual(ext[0].hijos[0].hijos[0].cuenta.email, "appsdos@gmail.com");
});

t("árbol de grupos y ciclo de grupos", () => {
  const d = base();
  const a = G.arbolGrupos(d);
  assert.strictEqual(a[0].grupo.nombre, "Personal");
  assert.strictEqual(a[0].hijos[0].grupo.nombre, "Apps");
  assert.strictEqual(a[a.length - 1].grupo, null);
  assert.strictEqual(a[a.length - 1].cuentas.length, 2);
  assert.ok(G.creaCicloGrupo(d, d.grupos[0].id, d.grupos[1].id));
  assert.ok(!G.creaCicloGrupo(d, d.grupos[1].id, d.grupos[0].id));
});

t("exportar e importar (reemplazar y combinar)", () => {
  const d = base();
  const json = G.exportarJSON(d);
  const r1 = G.importarJSON(json, null, "reemplazar");
  assert.strictEqual(r1.datos.cuentas.length, 4);
  const otro = G.datosVacios();
  const gp = G.nuevoGrupo({ nombre: "personal" });
  otro.grupos.push(gp);
  otro.cuentas.push(G.nuevaCuenta({ email: "Principal@gmail.com", notas: "editada", grupoId: gp.id }), G.nuevaCuenta({ email: "nueva@gmail.com", grupoId: gp.id }));
  const r2 = G.importarJSON(G.exportarJSON(otro), d, "combinar");
  assert.strictEqual(r2.agregadas, 1);
  assert.strictEqual(r2.actualizadas, 1);
  assert.strictEqual(r2.datos.grupos.length, 2); // "personal" se une con "Personal"
  assert.strictEqual(r2.datos.cuentas.find((c) => c.email === "nueva@gmail.com").grupoId, d.grupos[0].id);
  assert.strictEqual(r2.datos.cuentas.find((c) => /principal/i.test(c.email)).notas, "editada");
  assert.throws(() => G.importarJSON('{"a":1}', d, "combinar"), /no es de gocuentas/);
  assert.throws(() => G.importarJSON("nada", d, "combinar"), /JSON/);
});

t("importar descarta contraseñas", () => {
  const j = JSON.stringify({ formato: "gocuentas", version: 1, grupos: [], cuentas: [{ id: "x", email: "a@gmail.com", contrasena: "secreta", password: "s" }] });
  const r = G.importarJSON(j, null, "reemplazar");
  assert.ok(!JSON.stringify(r.datos).includes("secreta"));
});

t("CSV", () => {
  const csv = G.exportarCSV(base());
  assert.ok(csv.startsWith("﻿email;"));
  assert.ok(csv.includes("principal@gmail.com;;Personal;activa"));
});

t("almacén", () => {
  const mem = { d: {}, getItem(k) { return this.d[k] || null; }, setItem(k, v) { this.d[k] = v; } };
  const a = G.crearAlmacen(mem);
  assert.strictEqual(a.cargar().cuentas.length, 0);
  a.guardar(base());
  assert.strictEqual(a.cargar().cuentas.length, 4);
});

t("sugerir usuarios", () => {
  const d = { cuentas: [{ email: "lucho.prueba@gmail.com" }] };
  const r = G.sugerirUsuarios("Lucho Prueba", d, ["luchoprueba" + new Date().getFullYear() + "@gmail.com"]);
  assert.ok(r.length === 4, JSON.stringify(r));
  r.forEach((u) => assert.ok(!hayError(G.validarUsuario(u)), u));
  assert.ok(!r.some((u) => G.normalizarEmail(u) === "luchoprueba@gmail.com"), "no repite el del inventario");
  assert.ok(!r.some((u) => G.normalizarEmail(u) === G.normalizarEmail("luchoprueba" + new Date().getFullYear())), "no repite ocupados");
  const diez = G.sugerirUsuarios("juan.perez", d, [], 10);
  assert.ok(diez.length === 10 && new Set(diez.map(G.normalizarEmail)).size === 10, JSON.stringify(diez));
  assert.ok(diez.includes("perez.juan"), "invierte las partes");
  assert.ok(G.sugerirUsuarios("abcdefghijklmnopqrstuvwxyz12", d, [], 10).length === 10, "usuario largo: igual da 10");
  assert.deepStrictEqual(G.sugerirUsuarios("1234", d), []);
  assert.ok(G.sugerirUsuarios("muñeca", d).every((u) => u.startsWith("muneca")));
});

console.log(`\n${ok} pruebas OK`);
