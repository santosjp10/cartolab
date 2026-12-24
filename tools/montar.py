#!/usr/bin/env python3
"""Remonta os blocos de extensão dentro de index.html a partir dos arquivos legíveis em tools/.

  tools/qgis_ponte.js      -> <script id="qgisPonte">…</script>
  tools/sr_ferramentas.js  -> <script id="srFerramentas">…</script>  (logo depois do anterior)
  tools/sr_transformacoes.js -> <script id="srTransf">…</script>   (PCA, Tasseled Cap, mistura)
  tools/jp2.js             -> <script id="jp2Leitor">…</script>  (JPEG 2000 / Sentinel-2 SAFE)

Uso: python3 tools/montar.py   (na raiz do repositório)
"""
import pathlib, re, sys

raiz = pathlib.Path(__file__).resolve().parent.parent
html = (raiz / 'index.html').read_text(encoding='utf8')

def bloco(id_, arquivo):
    js = (raiz / 'tools' / arquivo).read_text(encoding='utf8').rstrip('\n')
    if '</script' in js.lower():
        sys.exit(f'{arquivo}: o texto não pode conter "</script"')
    return f'<script id="{id_}">\n{js}\n</script>\n'

for id_, arq in [('qgisPonte', 'qgis_ponte.js'), ('srFerramentas', 'sr_ferramentas.js'), ('srTransf', 'sr_transformacoes.js'), ('jp2Leitor', 'jp2.js')]:
    novo = bloco(id_, arq)
    padrao = re.compile(r'<script id="%s">\n.*?</script>\n' % id_, re.S)
    if padrao.search(html):
        html = padrao.sub(lambda m: novo, html, count=1)
    else:
        i = html.rindex('</body>')
        html = html[:i] + novo + html[i:]

(raiz / 'index.html').write_text(html, encoding='utf8')
print('index.html remontado:', len(html.encode('utf8')), 'bytes')
