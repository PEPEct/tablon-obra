#!/usr/bin/env python3
"""Ejecutar antes de publicar: pone la misma versión en las páginas y en su código,
para que el navegador no mezcle archivos nuevos con otros que tuviera guardados."""
import hashlib, re
F = ['index.html', 'app.js', 'acceso.js', 'tele.html', 'tele.js']
src = {}
for f in F:
    s = open(f, encoding='utf8').read()
    s = re.sub(r'^/\*v\*/.*\n', '', s, flags=re.M)
    s = re.sub(r' data-ver="\w*"', '', s)
    src[f] = re.sub(r'(\.js)\?v=\w+', r'\1', s)
v = hashlib.sha256(''.join(src[f] for f in F).encode()).hexdigest()[:10]
CHECK = ("/*v*/(function(){var v='%s',d=document.documentElement;if(d.getAttribute('data-ver')===v)return;"
  "try{if(Date.now()-(+sessionStorage.getItem('recarga')||0)<60000)return;sessionStorage.setItem('recarga',Date.now())}catch(e){return}"
  "fetch(location.pathname,{cache:'reload'}).catch(function(){}).then(function(){location.reload()})})();\n")
for f in F:
    s = src[f]
    if f.endswith('.html'):
        s = s.replace('<html lang="es"', '<html lang="es" data-ver="%s"' % v, 1)
        s = re.sub(r'(src="[\w/-]+\.js)"', r'\1?v=%s"' % v, s)
    else:
        s = CHECK % v + s
    open(f, 'w', encoding='utf8').write(s)
print(v)
