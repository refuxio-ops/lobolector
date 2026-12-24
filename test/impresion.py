"""Gestor de impresión con una impresora simulada. Requiere `npm run build`."""
import base64, io, pathlib, subprocess, tempfile, sys
from PIL import Image
from playwright.sync_api import sync_playwright
R = pathlib.Path(__file__).resolve().parent.parent; T = pathlib.Path(tempfile.mkdtemp()); bad = []
subprocess.run(['node', R/'test/pdf-prueba.mjs', T/'a.pdf'], check=True, cwd=R)
F = 'http://schemas.microsoft.com/windows/2003/08/printing/printschemaframework'
NS = f'xmlns:psf="{F}" xmlns:psk="http://schemas.microsoft.com/windows/2003/08/printing/printschemakeywords" xmlns:ns0="http://fabricante.example/x" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema"'
dn = lambda t: f'<psf:Property name="psk:DisplayName"><psf:Value xsi:type="xsd:string">{t}</psf:Value></psf:Property>'
def media(n, t, w, h): return f'<psf:Option name="{n}">{dn(t)}<psf:ScoredProperty name="psk:MediaSizeWidth"><psf:Value xsi:type="xsd:integer">{w}</psf:Value></psf:ScoredProperty><psf:ScoredProperty name="psk:MediaSizeHeight"><psf:Value xsi:type="xsd:integer">{h}</psf:Value></psf:ScoredProperty></psf:Option>'
def feat(n, t, opts): return f'<psf:Feature name="{n}">{dn(t) if t else ""}{"".join(o if o.startswith("<") else f"""<psf:Option name="{o}">{dn(o.split(":")[1])}</psf:Option>""" for o in opts)}</psf:Feature>'
CAPS = f'<?xml version="1.0" encoding="UTF-8"?><psf:PrintCapabilities {NS} version="1">' + feat('psk:PageMediaSize', '', [media('ns0:Etiqueta', 'Etiqueta <b>', 62000, 100000).replace('<b>', '&lt;b&gt;'), media('psk:ISOA4', 'A4', 210000, 297000), media('psk:ISOA3', 'A3', 297000, 420000)]) \
 + feat('psk:PageOutputColor', '', ['psk:Color', 'psk:Monochrome']) + feat('psk:JobDuplexAllDocumentsContiguously', '', ['psk:OneSided', 'psk:TwoSidedLongEdge', 'psk:TwoSidedShortEdge']) \
 + feat('psk:JobStapleAllDocuments', '', ['psk:None', 'psk:StapleTopLeft']) + feat('ns0:AhorroToner', 'Ahorro de tóner', ['ns0:No', 'ns0:Mucho']) + feat('psk:PageOrientation', '', ['psk:Portrait', 'psk:Landscape']) \
 + '<psf:Property name="psk:PageImageableArea">' + ''.join(f'<psf:Property name="psk:{k}"><psf:Value xsi:type="xsd:integer">{v}</psf:Value></psf:Property>' for k, v in dict(ImageableSizeWidth=210000, ImageableSizeHeight=297000, OriginWidth=4230, OriginHeight=4230, ExtentWidth=201540, ExtentHeight=288540).items()) + '</psf:Property></psf:PrintCapabilities>'
TK = f'<psf:PrintTicket {NS} version="1">' + feat('psk:PageMediaSize', '', ['psk:ISOA4']) + feat('psk:PageOutputColor', '', ['psk:Color']) + feat('psk:JobDuplexAllDocumentsContiguously', '', ['psk:OneSided']) + feat('psk:JobStapleAllDocuments', '', ['psk:None']) + feat('ns0:AhorroToner', '', ['ns0:No']) + '</psf:PrintTicket>'
MOCK = r"""([CAPS,TK])=>{const j=window.__j={pages:[],drops:0};const merge=(t,d)=>{if(!d)return t;const p=x=>new DOMParser().parseFromString(x,'application/xml'),a=p(t),b=p(d);if(b.querySelector('parsererror'))throw new Error('delta mal formado');
 for(const f of b.documentElement.children){const n=f.getAttribute('name');if(n==='psk:JobStapleAllDocuments'&&/A3/.test(t))continue;const o=[...a.documentElement.children].find(x=>x.getAttribute('name')===n);o?.remove();a.documentElement.append(a.importNode(f,true))}return new XMLSerializer().serializeToString(a)};
 window.desktop={win:true,ready(){},onFiles(){},printers:async()=>({default:'Fotocopiadora',printers:['PDF','Fotocopiadora']}),printerCaps:async(p,t,d)=>({ticket:merge(t||TK,d),caps:CAPS,maxCopies:99,offline:false}),printerPrefs:async(p,t)=>({ticket:t.replace('ns0:No','ns0:Mucho')}),printPage:async b=>{let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));j.pages.push(btoa(s))},printDrop:async()=>{j.drops++;j.pages=[]},printJob:async o=>{if(j.fail)throw new Error("Error invoking remote method 'imp-print': Error: Sin papel");j.job=o}}}"""
def ok(n, g, w=True):
    print('OK ' if g == w else 'MAL', n, '' if g == w else f'{g} != {w}')
    if g != w: bad.append(n)
with sync_playwright() as pw:
    import json
    b = pw.chromium.launch(channel='chrome'); p = b.new_context(viewport={'width': 1300, 'height': 860}).new_page(); p.on('pageerror', lambda e: bad.append(str(e))); p.on('console', lambda m: m.type == 'error' and print('consola', m.text))
    p.add_init_script(f'({MOCK})({json.dumps([CAPS, TK])})')
    p.goto((R/'desktop/index.html').as_uri()); ok('sin botón de predeterminado', p.locator('#hDef').count(), 0)
    p.set_input_files('#fi', T/'a.pdf'); p.wait_for_selector('.pg canvas'); p.wait_for_timeout(500)
    def abrir(): p.keyboard.press('Control+p'); p.wait_for_selector('#dPr[open]'); p.wait_for_timeout(600)
    def pick(l, t): p.get_by_label(l, exact=True).select_option(label=t); p.wait_for_timeout(300)
    def imprimir():
        p.evaluate('__j.pages=[]'); p.click('#prGo'); p.wait_for_selector('#dPr:not([open])', state='attached', timeout=30000); p.wait_for_timeout(200)
        return p.evaluate('__j.job'), [Image.open(io.BytesIO(base64.b64decode(x))).convert('RGB') for x in p.evaluate('__j.pages')]
    abrir(); ok('impresora predeterminada', p.input_value('#prPr'), 'Fotocopiadora')
    ok('papeles', p.locator('[aria-label=Papel] option').all_inner_texts(), ['A4 (210 × 297 mm)', 'A3 (297 × 420 mm)', 'Etiqueta <b> (62 × 100 mm)'])
    p.screenshot(path=str(T/'basico.png'))
    j, im = imprimir(); ok('hojas', [i.size for i in im], [(2480, 3508), (3508, 2480), (3508, 2480)]); ok('horizontales', j['land'], [False, True, True])
    abrir(); p.click('[data-g=gray] [data-v=true]'); p.wait_for_timeout(200); pick('Caras', 'Dos caras, tipo libro'); p.fill('#poC', '3'); p.click('[data-g=range] [data-v=txt]'); p.fill('#poT', '3, 1-2'); p.wait_for_timeout(400)
    ok('recuento', p.inner_text('#prN'), 'Cara 1 de 3 · 6 hojas de papel'); p.fill('#poT', '1-9'); ok('rango erróneo bloquea', p.locator('#prGo').is_disabled()); p.fill('#poT', '3, 1-2')
    p.click('#tA'); pick('Grapado', 'Arriba a la izquierda'); pick('Ahorro de tóner', 'Mucho'); p.screenshot(path=str(T/'avanzado.png'))
    p.click('#prSave'); p.fill('#aI', 'Hojas de rol'); p.click('#aY'); p.wait_for_timeout(300); ok('guardada', p.input_value('#prCfg'), 'Hojas de rol')
    p.click('#tB'); p.click('[data-g=range] [data-v=txt]'); p.fill('#poT', '3, 1-2'); j, im = imprimir()
    ok('trabajo', (j['copies'], j['duplex'], j['land'], 'StapleTopLeft' in j['ticket'], 'Monochrome' in j['ticket'], 'ns0:Mucho' in j['ticket']), (3, True, [True, False, True], True, True, True))
    ok('gris', all(max(q) - min(q) < 3 for q in im[1].resize((60, 80)).getdata()))
    p.reload(); p.set_input_files('#fi', T/'a.pdf'); p.wait_for_selector('.pg canvas'); abrir(); ok('recuerda lo último, 1 copia', (p.input_value('[aria-label=Copias]'), p.locator('[data-g=gray] .on').inner_text()), ('1', 'Blanco y negro'))
    p.click('[data-g=gray] [data-v=false]'); p.wait_for_timeout(200); p.select_option('#prCfg', 'Hojas de rol'); p.wait_for_timeout(500)
    ok('recupera configuración', (p.input_value('#poC'), p.locator('[data-g=gray] .on').inner_text(), p.locator('[aria-label=Caras] option:checked').inner_text()), ('3', 'Blanco y negro', 'Dos caras, tipo libro'))
    pick('Papel', 'A3 (297 × 420 mm)'); p.click('#tA'); pick('Grapado', 'No'); ok('avisa si no cabe', 'no permite' in p.inner_text('#prSt')); p.click('#poV'); p.wait_for_timeout(300); ok('fabricante', p.inner_text('#prSt'), 'Opciones del fabricante aplicadas.')
    p.click('#tB'); p.click('[data-g=gray] [data-v=false]'); p.wait_for_timeout(200); pick('Papel', 'A4 (210 × 297 mm)'); pick('Páginas por cara', '4'); p.click('#tA'); p.locator('[data-c=repeat]').check(); p.locator('[data-c=border]').check(); p.wait_for_timeout(500); p.screenshot(path=str(T/'cuatro.png'))
    p.evaluate('__j.fail=1'); p.click('#prGo'); p.locator('#prSt', has_text='Sin papel').wait_for(timeout=30000); ok('error claro', p.inner_text('#prSt'), 'No se ha podido completar: Sin papel'); ok('limpia', p.evaluate('__j.drops') >= 1); p.evaluate('__j.fail=0')
    j, im = imprimir(); ok('4 por hoja', len(im), 3); a = im[0]; ok('repetida', [a.crop((x, y, x+1100, y+700)).getextrema()[0][0] < 60 for x in (80, 1300) for y in (80, 1820)], [True]*4)
    abrir(); p.select_option('#prCfg', 'Hojas de rol'); p.wait_for_timeout(400); p.click('#prDel'); p.click('#aN'); ok('cancelar no elimina', p.locator('#prCfg option').count(), 2); p.click('#prDel'); p.click('#aY'); p.wait_for_timeout(200); ok('elimina', p.locator('#prCfg option').count(), 1)
print(T, 'FALLOS', bad); sys.exit(bool(bad))
