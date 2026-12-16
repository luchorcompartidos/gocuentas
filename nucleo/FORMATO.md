# Núcleo y formato de datos de gocuentas

`gocuentas-core.js` es la lógica de gocuentas sin pantallas ni dependencias. Se puede usar desde otras apps.

## Cómo usarlo
- **Web (HTML/JS):** `<script src="https://luchorcompartidos.github.io/gocuentas/nucleo/gocuentas-core.js"></script>` → queda `window.GoCuentas`. Conviene copiar el archivo al repo de la otra app (con su número de versión) para no depender de cambios.
- **Node:** `const G = require("./gocuentas-core.js")`.
- **Apps Flutter (Multi G-DRIVE, Reproductor):** abrir `https://luchorcompartidos.github.io/gocuentas/?embed=1` en un WebView (sin encabezado propio), o leer/escribir el JSON de abajo.

## Funciones principales
| Función | Qué hace |
|---|---|
| `validarUsuario(texto)` | Reglas de usuario de Gmail (6–30 caracteres, letras, números y puntos…). No confirma si está libre. |
| `sugerirUsuarios(base, datos, ocupados, n)` | Hasta `n` (4) variantes del usuario con formato válido que no estén en el inventario ni en `ocupados`. No confirma si están libres. |
| `validarContrasena(clave, usuario)` | Fortaleza (0–4) y avisos. No devuelve ni guarda la clave. |
| `validarCuenta(cuenta, datos, {alta})` | Errores y avisos de una cuenta contra el inventario (duplicados, recuperación, ciclos, 2 pasos). |
| `auditar(datos)` | Errores y avisos de todas las cuentas. |
| `arbolRecuperacion(datos)` | Árbol: cada cuenta cuelga de la que la recupera; externas y ciclos aparte. |
| `arbolGrupos(datos)` | Grupos y subgrupos con sus cuentas. |
| `exportarJSON` / `importarJSON(texto, actuales, "combinar"\|"reemplazar")` / `exportarCSV` | Intercambio. |
| `normalizarEmail(email)` | Para comparar: minúsculas, googlemail→gmail, sin puntos ni +alias en Gmail. |
| `crearAlmacen(localStorage)` | Cargar y guardar (clave `gocuentas_datos`). |

Cada resultado de validación es `{nivel: "error"|"aviso"|"ok", campo, mensaje}`.

## Formato JSON (versión 1)
```json
{
  "formato": "gocuentas",
  "version": 1,
  "exportado": "2026-12-15T14:00:00.000Z",
  "grupos": [
    { "id": "g_…", "nombre": "Personal", "color": "#4f46e5", "padreId": "" }
  ],
  "cuentas": [
    {
      "id": "c_…",
      "email": "usuario@gmail.com",
      "nombre": "Uso de la cuenta",
      "grupoId": "g_…",
      "recuperacion": "otra@gmail.com",
      "telefono": "…4512",
      "dosPasos": true,
      "estado": "pendiente | activa | suspendida | cerrada",
      "creada": "2026-12-15",
      "ultimoAcceso": "",
      "espacioGB": null,
      "etiquetas": ["pruebas"],
      "notas": ""
    }
  ]
}
```
- Nunca lleva contraseñas: si un archivo trae `contrasena` o `password`, se descartan al importar.
- Fechas `AAAA-MM-DD` del día local.
- Si cambia el formato, se sube `version` y `normalizarDatos` convierte los archivos viejos.
