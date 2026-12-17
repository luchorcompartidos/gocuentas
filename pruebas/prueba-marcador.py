# Prueba del marcador contra una copia simulada del alta de Google (Playwright). Antes: node -e "require('./nucleo/marcador-alta.min.js');require('fs').writeFileSync('/home/claude/pr/href.txt',require('./nucleo/marcador-alta.js').generar({}))"
import urllib.parse, sys
from playwright.sync_api import sync_playwright
href = open('/home/claude/pr/href.txt').read()
def pagina(combo, terco):
    if combo:
        lista = lambda id, ops: f'<div id="{id}"><div role="combobox" tabindex=0 onmousedown="this.nextElementSibling.style.display=\'block\'">Elegir</div><ul role="listbox" style="display:none">' + ''.join(f'<li role="option" data-value="{v}" onmousedown="document.getElementById(\'{id}\').dataset.v=\'{v}\';this.parentNode.style.display=\'none\'">{t}</li>' for v,t in ops) + '</ul></div>'
    else:
        lista = lambda id, ops: f'<select id="{id}" name="{id}"><option value=""></option>' + ''.join(f'<option value="{v}">{t}</option>' for v,t in ops) + '</select>'
    meses = [(str(i+1), m) for i,m in enumerate("Enero Febrero Marzo Abril Mayo Junio Julio Agosto Septiembre Octubre Noviembre Diciembre".split())]
    gen = [("2","Mujer"),("1","Hombre"),("3","Prefiero no decirlo"),("4","Personalizado")]
    return f'''<html><head><meta charset=utf-8></head><body><div id=app></div><script>
const S={{}}; let intentos={1 if terco else 0};
const pasos=[
 `<h1>Crear una cuenta</h1><input name=firstName id=firstName><input name=lastName id=lastName><button onclick="S.n=firstName.value;ir(1)">Siguiente</button>`,
 `<h1>Información básica</h1><input name=day id=day>{lista("month",meses)}<input name=year id=year>{lista("gender",gen)}<button id=sig2 onclick="S.d=day.value;S.y=year.value;S.m=(month.value||month.dataset.v);S.g=(gender.value||gender.dataset.v);if(intentos-->0){{year.setAttribute('aria-invalid','true');return}}if(S.d&&S.y&&S.m&&S.g)ir(2)">Siguiente</button>`,
 `<h1>Cómo acceder</h1><label><input type=radio name=s value=a>pepito1234</label><label><input type=radio name=s value=b onclick="ou.style.display='block'">Crear tu propia dirección de Gmail</label><div id=ou style="display:none"><input name=Username></div><button>Siguiente</button>`];
function ir(i){{setTimeout(()=>{{app.innerHTML=pasos[i];history.pushState(null,'','/lifecycle/steps/signup/'+i+location.search)}},300)}}
ir(0);
</script></body></html>'''
casos=[(False,False,True),(True,False,True),(True,False,False),(True,True,True)]
with sync_playwright() as p:
    b=p.chromium.launch()
    for combo,terco,conUsuario in casos:
        pg=b.new_page(); dialogos=[]
        pg.route("https://accounts.google.com/**", lambda r, c=combo, t=terco: r.fulfill(body=pagina(c,t), content_type="text/html"))
        pg.on("dialog", lambda d: (dialogos.append(d.message), d.dismiss()))
        url="https://accounts.google.com/signup"+("?continue="+urllib.parse.quote("https://myaccount.google.com/?gocuentas=juan.perez99",safe="") if conUsuario else "")
        pg.goto(url); pg.wait_for_timeout(800)
        pg.evaluate('h => { location.href = h; }', href)
        if terco:
            pg.wait_for_timeout(11000); print("  cartel tras no avanzar:", pg.evaluate("[...document.body.children].pop().textContent")); pg.click("#sig2")
        pg.wait_for_timeout(5000)
        st=pg.evaluate("({S, u:(document.querySelector('input[name=Username]')||{}).value, propia:(document.querySelector('input[value=b]')||{}).checked, h:document.querySelector('h1').textContent, cartel:[...document.body.children].pop().textContent})")
        print(f"combo={combo} terco={terco} usuario={conUsuario} dialogos={dialogos}", st)
    b.close()
