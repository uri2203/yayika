#!/usr/bin/env python3
"""Enlaza una pagina en espanol con sus versiones -en/-pt/-fr/-de.

  link_pages.py blog/x.html [blog/y.html ...]

Para cada pagina: hreflang apuntando a los archivos hermanos, selector de idioma
visible (ES EN PT FR DE), y en las traducciones los enlaces internos llevan el
idioma (?lang=xx, o la version -xx del articulo si existe). En la pagina en
espanol, ?lang=xx o el idioma guardado de la visitante la llevan a su version.
Se puede correr las veces que sea: reemplaza lo que puso antes.
"""
import os, re, sys
LANGS = ["en", "pt", "fr", "de"]
BAR_LABEL = {"es": "Idioma", "en": "Language", "pt": "Idioma", "fr": "Langue", "de": "Sprache"}

def rw(path, fn):
    raw = open(path, "rb").read()
    bom = raw.startswith(b"\xef\xbb\xbf")
    txt = raw.decode("utf-8-sig")
    crlf = "\r\n" in txt
    t = txt.replace("\r\n", "\n")
    new = fn(t)
    if crlf: new = new.replace("\n", "\r\n")
    out = (b"\xef\xbb\xbf" if bom else b"") + new.encode("utf8")
    if out != raw: open(path, "wb").write(out)

def link(es_path):
    d, page = os.path.split(es_path); stem = page[:-5]
    web = "/" + (d + "/" if d else "")
    sib = {l: f"{stem}-{l}.html" for l in LANGS if os.path.exists(os.path.join(d, f"{stem}-{l}.html"))}
    if not sib: return
    url = lambda l: f"https://yayika.com{web}{page if l == 'es' else sib[l]}"
    alts = "".join(f'<link rel="alternate" hreflang="{l}" href="{url(l)}">\n' for l in ["es"] + list(sib)) + \
           f'<link rel="alternate" hreflang="x-default" href="{url("es")}">\n'
    articles = {f[:-5] for f in os.listdir(d or ".") if f.endswith(".html") and not re.search(r"-(en|pt|fr|de)\.html$", f)}

    def fix(lang):
        def f(t):
            t = re.sub(r'[ \t]*<link rel="alternate" hreflang="[^"]*" href="[^"]*">\n', "", t)
            t = re.sub(r'(<link rel="canonical"[^>]*>\n)', lambda m: m.group(1) + alts, t, count=1)
            t = re.sub(r"<!--yk-lang-->.*?<!--/yk-lang-->\n?", "", t, flags=re.S)
            if lang == "es":
                js = ("<script>(function(){try{var q=(new URLSearchParams(location.search).get('lang')||'').slice(0,2).toLowerCase();"
                      "if(q)localStorage.setItem('yayika_lang',q);var l=q||localStorage.getItem('yayika_lang')||'';"
                      f"var ok={list(sib)!r};if(ok.indexOf(l)>=0)location.replace('{web}{stem}-'+l+'.html'+location.hash);}}catch(e){{}}}})();</script>")
            else:
                js = f"<script>try{{localStorage.setItem('yayika_lang','{lang}')}}catch(e){{}}</script>"
            t = t.replace("</head>", f"<!--yk-lang-->{js}<!--/yk-lang-->\n</head>", 1)
            links = " · ".join(
                (f'<strong>{l.upper()}</strong>' if l == lang else
                 f'<a href="{web}{page}?lang=es" hreflang="es" lang="es" style="color:inherit">ES</a>' if l == "es" else
                 f'<a href="{web}{sib[l]}" hreflang="{l}" lang="{l}" style="color:inherit">{l.upper()}</a>')
                for l in ["es"] + list(sib))
            bar = (f'<!--yk-lang--><div class="yk-langbar" translate="no" aria-label="{BAR_LABEL[lang]}" '
                   f'style="max-width:760px;margin:12px auto 0;padding:0 20px;font-size:13px;opacity:.75;text-align:right">'
                   f'{links}</div><!--/yk-lang-->\n')
            if "</nav>" in t:
                t = re.sub(r"(</nav>\n?)", lambda m: m.group(1) + bar, t, count=1)
            else:
                t = re.sub(r"(<body[^>]*>\n?)", lambda m: m.group(1) + bar, t, count=1)
            if lang != "es":
                def href(m):
                    h = m.group(2)
                    if h.startswith("/#") or h.startswith("#"): return m.group(0)
                    path, _, frag = h.partition("#")
                    if "?" in path: return m.group(0)
                    mm = re.match(rf"^{re.escape(web)}([^/]+)\.html$", path)
                    if mm and mm.group(1) in articles and os.path.exists(os.path.join(d, f"{mm.group(1)}-{lang}.html")):
                        new = f"{web}{mm.group(1)}-{lang}.html"
                    elif path == "/" or path.endswith("/") or path.endswith(".html"):
                        new = f"{path}?lang={lang}"
                    else:
                        return m.group(0)
                    return f'{m.group(1)}{new}{"#" + frag if frag else ""}"'
                head, sep, body = t.partition("<body")
                body = re.sub(r'(<a\b[^>]*?href=")(/[^"]*)"', href, body)
                t = head + sep + body
            return t
        return f
    rw(es_path, fix("es"))
    for l, f in sib.items(): rw(os.path.join(d, f), fix(l))
    print(f"{page}: enlazada con {', '.join(sib)}")

if __name__ == "__main__":
    for p in sys.argv[1:]: link(p)
