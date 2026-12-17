# Prueba de interfaz (Playwright): 10 sugerencias y «Retomar alta de Google» con un alta simulada. Correr desde cualquier carpeta: python3 pruebas/prueba-sugerencias-retomar.py
import subprocess, time, sys
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable,"-m","http.server","8765","-d",__import__("os").path.dirname(__import__("os").path.dirname(__import__("os").path.abspath(__file__)))],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
G1='<html><body><h1>Paso nombre</h1><input id=n><a id=sig href="https://accounts.google.com/lifecycle/steps/signup/birthdaygender?TL=x">Siguiente</a></body></html>'
G2='<html><body><h1>Fecha y genero</h1><select id=g><option>Mujer</option><option>Prefiero no decirlo</option></select></body></html>'
def ruta(route):
    u=route.request.url
    if "birthdaygender" in u: route.fulfill(status=200,content_type="text/html",body=G2)

    else: route.fulfill(status=200,content_type="text/html",body=G1)
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(service_workers="block"); ctx.route("https://accounts.google.com/**",ruta)
    pg=ctx.new_page(); pg.on("pageerror",lambda e: errs.append(str(e)))
    pg.goto("http://localhost:8765/index.html"); pg.wait_for_timeout(500)
    assert pg.is_visible("#dCuenta")
    pg.fill("#cEmail","a"); pg.dispatch_event("#cEmail","input")
    print("invalido -> boton deshabilitado:", pg.is_disabled("#verSug"))
    pg.fill("#cEmail","juan.perez"); pg.dispatch_event("#cEmail","input")
    pg.click("#verSug")
    s=pg.eval_on_selector_all("#sugerencias button","bs=>bs.map(b=>b.textContent)"); print("sug:",len(s),s)
    assert len(s)==10 and "juan.perez" not in s
    pg.click("#sugerencias button >> nth=5"); print("elegida:",pg.input_value("#cEmail"), "marcada:", pg.eval_on_selector_all("#sugerencias button.on","b=>b.map(x=>x.textContent)"), "misma lista:", pg.eval_on_selector_all("#sugerencias button","bs=>bs.map(b=>b.textContent)")==s)
    pg.fill("#cEmail","maria.gomez"); pg.dispatch_event("#cEmail","input"); print("tit:",pg.text_content("#sugTit"))
    pg.click("#verSug"); print("oculto:", not pg.is_visible("#sugBloque"), pg.text_content("#verSug"))
    
    # retomar
    pg.click("#abrirGoogle"); pg.wait_for_load_state(); print("en google:",pg.url)
    pg.fill("#n","x"); pg.click("#sig"); pg.wait_for_load_state(); print("paso2:",pg.url)
    pg.go_back(); pg.go_back(); pg.wait_for_timeout(800); print("volvio:",pg.url)
    print("boton:",pg.text_content("#abrirGoogle"),"| usuario:",pg.input_value("#cEmail"),"| nota:",pg.is_visible("#retomarNota"))
    
    pg.click("#abrirGoogle"); pg.wait_for_timeout(1000); print("retomo en:",pg.url)
    pg.go_back(); pg.wait_for_timeout(800)
    pg.click("#altaCero"); print("tras empezar de cero:",pg.text_content("#abrirGoogle"))
    # sin alta adelante
    pg2=ctx.new_page(); pg2.on("pageerror",lambda e: errs.append(str(e)))
    pg2.goto("http://localhost:8765/index.html"); pg2.evaluate("sessionStorage.setItem('gocuentas_alta_google',JSON.stringify({t:Date.now(),volvio:true,email:'x'}))")
    pg2.fill("#cEmail","pepe.prueba"); pg2.dispatch_event("#cEmail","input"); print("pg2 boton:",pg2.text_content("#abrirGoogle"))
    pg2.click("#abrirGoogle"); pg2.wait_for_timeout(2000); print("pg2 sin alta adelante:",pg2.url, "|", pg2.text_content("#toast"), "|", pg2.text_content("#abrirGoogle"))
    b.close()
srv.terminate(); print("errores:",errs)
