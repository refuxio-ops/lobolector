"""Selección de páginas: clic, Ctrl, Mayús, desplazamiento, varios PDF unidos. Requiere `npm run build`."""
import pathlib, subprocess, tempfile, pymupdf
from playwright.sync_api import sync_playwright
R = pathlib.Path(__file__).resolve().parent.parent
T = pathlib.Path(tempfile.mkdtemp())
def mk(n, k, size=(595, 842)):
    d = pymupdf.open()
    for i in range(k): d.new_page(width=size[0], height=size[1]).insert_text((60, 80), f'{n}{i+1}', fontsize=30)
    d.save(T/f'{n}.pdf')
mk('A', 4); mk('B', 3, (842, 595)); mk('C', 2, (300, 200))
bad = []
def ok(name, got, want):
    print('OK ' if got == want else 'MAL', name, got if got == want else f'{got} != {want}')
    if got != want: bad.append(name)
with sync_playwright() as pw:
    br = pw.chromium.launch(channel='chrome')
    def nuevo(files):
        p = br.new_page(viewport={'width': 1400, 'height': 860}); p.add_init_script('window.__noPicker=1')
        p.on('pageerror', lambda e: bad.append(str(e)))
        p.goto((R/'desktop/index.html').as_uri()); p.wait_for_timeout(500)
        p.set_input_files('#fi', [T/f for f in files]); p.wait_for_selector('.pg canvas'); p.wait_for_timeout(900); return p
    sel = lambda p: p.evaluate("[...document.querySelectorAll('.th figure')].flatMap((f,i)=>f.classList.contains('sel')?[i+1]:[])")
    def clic(p, n, mod=None):
        p.locator('.th figure').nth(n-1).click(modifiers=[mod] if mod else []); p.wait_for_timeout(350)
    def texto(p, btn):
        with p.expect_download() as d: p.click(btn)
        f = T/'o.pdf'; d.value.save_as(f); p.wait_for_timeout(300); return [q.get_text().strip() for q in pymupdf.open(f)]
    p = nuevo(['A.pdf', 'B.pdf', 'C.pdf'])
    for n in range(1, 10): clic(p, n); ok(f'clic {n}', sel(p), [n])
    for n in (1, 9, 1, 8, 2, 7, 9, 3, 6, 1, 9, 4): clic(p, n); ok(f'salto a {n}', (sel(p), p.inner_text('#selN')), ([n], f'Página {n} de 9'))
    clic(p, 2); clic(p, 5, 'Control'); clic(p, 9, 'Control'); ok('Ctrl', sel(p), [2, 5, 9])
    ok('extraer', texto(p, '[data-o=ext]'), ['A2', 'B1', 'C2'])
    clic(p, 5, 'Control'); ok('Ctrl quita', sel(p), [2, 9])
    clic(p, 3); clic(p, 6, 'Shift'); ok('Mayús', sel(p), [3, 4, 5, 6])
    clic(p, 4, 'Shift'); ok('Mayús reduce', sel(p), [3, 4])
    clic(p, 1, 'Shift'); ok('Mayús atrás', sel(p), [1, 2, 3])
    clic(p, 8); clic(p, 9, 'Shift'); ok('Mayús final', sel(p), [8, 9])
    clic(p, 9); p.click('[data-o=del]'); p.wait_for_timeout(500); clic(p, 7); p.click('[data-o=del]'); p.wait_for_timeout(500)
    ok('borra la elegida', texto(p, '#bSave'), ['A1', 'A2', 'A3', 'A4', 'B1', 'B2', 'C1'])
    clic(p, 7); p.click('[data-o=up]'); p.wait_for_timeout(400); p.click('[data-o=up]'); p.wait_for_timeout(400); ok('sube sin perder selección', sel(p), [5])
    clic(p, 1); clic(p, 3, 'Control'); p.mouse.move(800, 500); p.mouse.wheel(0, 2500); p.wait_for_timeout(500); ok('desplazar conserva varias', sel(p), [1, 3])
    p.click('[data-o=rot]'); p.wait_for_timeout(700); ok('girar conserva varias', sel(p), [1, 3])
    clic(p, 1); p.mouse.move(800, 500); p.mouse.wheel(0, 2500); p.wait_for_timeout(500); s = sel(p); ok('desplazar mueve una', len(s) == 1 and s != [1], True)
    q = nuevo(['A.pdf']); q.set_viewport_size({'width': 1400, 'height': 1000}); q.wait_for_timeout(400)
    for _ in range(9): q.click('#zo')
    q.wait_for_timeout(500)
    for n in (4, 2, 3, 1): clic(q, n); ok(f'todo a la vista, clic {n}', (sel(q), q.inner_text('#selN')), ([n], f'Página {n} de 4'))
    clic(q, 3); q.click('[data-o=del]'); q.wait_for_timeout(400); ok('todo a la vista, borra la 3', texto(q, '#bSave'), ['A1', 'A2', 'A4'])
    clic(p, 2); clic(p, 2, 'Control'); ok('nunca queda vacía', len(sel(p)), 1)
    c = nuevo(['A.pdf', 'B.pdf']); clic(c, 1)
    for n in (3, 7): c.locator('.th figure').nth(n-1).hover(); c.locator('.th .ck').nth(n-1).click()
    ok('casillas', sel(c), [1, 3, 7]); c.locator('.th .ck').nth(0).click(); ok('casilla quita', sel(c), [3, 7]); c.screenshot(path=str(T/'sel.png')); print(T/'sel.png')
    c.locator('.th figure').nth(2).drag_to(c.locator('.th figure').nth(0)); c.wait_for_timeout(500); ok('arrastra varias', texto(c, '#bSave'), ['A3', 'B3', 'A1', 'A2', 'A4', 'B1', 'B2']); ok('siguen elegidas', sel(c), [1, 2])
    clic(c, 5); c.keyboard.press('PageDown'); c.wait_for_timeout(300); ok('AvPág', sel(c), [6])
    c.fill('#q', 'A1'); c.wait_for_timeout(700); ok('buscar lleva la selección', sel(c), [3])
print('FALLOS', bad); raise SystemExit(bool(bad))
