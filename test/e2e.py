"""Prueba de extremo a extremo. Requiere: pip install playwright pymupdf, Google Chrome y haber ejecutado `npm run build`."""
import pathlib, subprocess, tempfile, pymupdf
from playwright.sync_api import sync_playwright
R = pathlib.Path(__file__).resolve().parent.parent
T = pathlib.Path(tempfile.mkdtemp())
subprocess.run(['node', R/'test/pdf-prueba.mjs', T/'a.pdf'], check=True, cwd=R)
errs = []
with sync_playwright() as pw:
    p = pw.chromium.launch(channel='chrome').new_page(viewport={'width': 1400, 'height': 860})
    p.on('pageerror', lambda e: errs.append(str(e)))
    p.add_init_script('window.__noPicker=1')
    p.goto((R/'desktop/index.html').as_uri()); p.wait_for_timeout(800)
    p.set_input_files('#fi', T/'a.pdf'); p.wait_for_selector('.annotationLayer input'); p.wait_for_timeout(800)
    pg = p.locator('.pg').first
    def at(x, y):
        r = pg.bounding_box(); k = r['width']/595; return r['x']+x*k, r['y']+y*k
    def drag(a, b):
        p.mouse.move(*at(*a)); p.mouse.down(); p.mouse.move(*at(*b), steps=5); p.mouse.up()
    def save(btn='#bSave'):
        with p.expect_download() as d: p.click(btn)
        f = T/'o.pdf'; d.value.save_as(f); p.wait_for_timeout(300); return pymupdf.open(f)
    p.locator('.annotationLayer input').fill('CAMPOSECRETO')
    p.click('[data-t=edit]'); pg.locator('.ln').nth(2).click(); p.keyboard.press('Control+A'); p.keyboard.type('Importe total: 99,00 €'); p.keyboard.press('Escape')
    p.click('[data-t=text]'); p.mouse.click(*at(60, 220)); p.keyboard.type('CLAVE'); p.keyboard.press('Escape')
    p.click('[data-t=box]'); drag((55, 145), (260, 160)); drag((55, 205), (200, 235)); drag((55, 295), (310, 325))
    p.click('[data-t=text]'); p.mouse.click(*at(60, 260)); p.keyboard.type('Añadido'); p.keyboard.press('Escape')
    p.click('[data-t=note]'); drag((55, 105), (270, 124)); p.fill('#aI', 'Pon el CIF'); p.click('#aY')
    d = save(); t = d[0].get_text()
    assert 'Importe total: 99,00 €' in t and '125,50' not in t and 'Añadido' in t, t
    raw = b''.join((d.xref_stream(x) or b'' if d.xref_is_stream(x) else b'')+d.xref_object(x).encode('latin1', 'ignore') for x in range(1, d.xref_length()))
    for s in ('DATO SECRETO', 'CLAVE', 'CAMPOSECRETO'): assert s not in t and s.encode() not in raw and s.encode().hex().encode() not in raw.lower(), 'fuga: '+s
    assert not list(d[0].annots())
    p.click('#bClaude'); p.wait_for_selector('#dCl[open]'); assert 'Pon el CIF' in p.input_value('#clT')
    d = save('#clS'); assert [a.info['title'] for a in d[0].annots()] == ['Nota para Claude 1']
    p.locator('.th figure').nth(1).click(); p.click('[data-o=del]'); p.wait_for_timeout(300); p.click('[data-o=up]'); p.wait_for_timeout(300)
    d = save(); assert len(d) == 2 and 'girada' in d[0].get_text(), [q.get_text() for q in d]
assert not errs, errs
print('OK')
