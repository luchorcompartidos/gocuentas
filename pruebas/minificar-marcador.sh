#!/bin/sh
# Regenera nucleo/marcador-alta.min.js a partir de la función `alta` de nucleo/marcador-alta.js.
# Correrlo después de cada cambio en `alta` (necesita terser: npm i -g terser).
set -e
cd "$(dirname "$0")/.."
node -e "require('fs').writeFileSync('/tmp/gc-alta.js','window.F='+require('./nucleo/marcador-alta.js').alta.toString())"
MIN=$(terser /tmp/gc-alta.js -c unsafe_arrows=true,unsafe=true,passes=2 -m --ecma 2020 --format quote_style=1 | sed 's/^window\.F=//; s/;$//')
node -e "
const min=process.argv[1];
require('fs').writeFileSync('nucleo/marcador-alta.min.js','/* Generado por pruebas/minificar-marcador.sh — no editar a mano. */\n(typeof globalThis!==\"undefined\"?globalThis:self).GoCuentasMarcadorMin='+JSON.stringify(min)+';\n');
" "$MIN"
node -e "require('./nucleo/marcador-alta.min.js');const h=require('./nucleo/marcador-alta.js').generar({});console.log('marcador:',h.length,'caracteres')"
