# Apunta la huella de cada archivo de la web. Hay que ejecutarlo tras cualquier cambio en docs/dejar-de-fumar:
# la app de Android solo se actualiza cuando cambia version.json.
import hashlib, json, pathlib
d = pathlib.Path(__file__).resolve().parent.parent / 'docs/dejar-de-fumar'
fuera = {'version.json', 'sw.js', 'figtree-licencia.txt'}
a = {f.name: hashlib.sha256(f.read_bytes()).hexdigest() for f in sorted(d.iterdir()) if f.is_file() and f.name not in fuera}
(d / 'version.json').write_text(json.dumps({'apk': 1, 'archivos': a}, indent=1) + '\n')
