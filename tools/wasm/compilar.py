#!/usr/bin/env python3
"""Compila tools/wasm/nucleos.c para WebAssembly (clang com alvo wasm32, SIMD) e grava o módulo em base64
dentro do index.html, entre as marcas /*WASM-INICIO*/ e /*WASM-FIM*/. Uso: python3 tools/wasm/compilar.py"""
import base64, pathlib, re, subprocess, sys, tempfile
raiz = pathlib.Path(__file__).resolve().parent.parent.parent
src = raiz / 'tools' / 'wasm' / 'nucleos.c'
out = pathlib.Path(tempfile.gettempdir()) / 'cartolab_nucleos.wasm'
subprocess.run(['clang', '--target=wasm32', '-O3', '-msimd128', '-nostdlib', '-Wl,--no-entry', '-Wl,--export-memory', '-Wl,--initial-memory=1048576', '-Wl,--max-memory=4294967296', '-o', str(out), str(src)], check=True)
b64 = base64.b64encode(out.read_bytes()).decode()
idx = raiz / 'index.html'
h = idx.read_text(encoding='utf8')
novo = f"/*WASM-INICIO*/const CLS_WASM_B64='{b64}';/*WASM-FIM*/"
if '/*WASM-INICIO*/' in h:
    h = re.sub(r"/\*WASM-INICIO\*/.*?/\*WASM-FIM\*/", lambda m: novo, h, count=1, flags=re.S)
else:
    sys.exit('marca /*WASM-INICIO*/ não encontrada no index.html')
idx.write_text(h, encoding='utf8')
print(f'nucleos.wasm: {out.stat().st_size} bytes, gravado no index.html')
