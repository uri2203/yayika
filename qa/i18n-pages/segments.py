#!/usr/bin/env python3
"""Saca de una pagina los textos a traducir y la reconstruye en otro idioma.

  segments.py extract blog/x.html            -> imprime JSON {id: html_es}
  segments.py build blog/x.html i18n/pages/x.json  -> escribe blog/x-en.html, -pt, -fr, -de

Un segmento es el contenido (con sus etiquetas en linea como <strong>) de un
elemento de bloque que no contiene otros bloques: titulos, parrafos, items de
lista, etiquetas, botones, enlaces. Ademas: <title>, meta description y og:.
El JSON de traducciones tiene la forma {"en": {id: html}, "pt": ..., ...};
un segmento sin traduccion se queda en espanol (y el build lo avisa).
"""
import html.parser, json, re, sys, os

BLOCK = {"h1","h2","h3","h4","h5","p","li","span","a","button","label","td","th","figcaption","blockquote","div","summary","small","option"}
INLINE_OK = {"strong","em","b","i","br","span","a","code","sup","sub","mark"}
VOID = {"br","img","input","meta","link","hr","source"}
KEEP = {"ika", "Blog", "Portal", "yayika.com", "Yayika", "Instagram", "TikTok", "Facebook", "YouTube", "LinkedIn", "WhatsApp", "Ciclo Productiva"}
LANGS = ["en","pt","fr","de"]
LOCALE = {"en":"en","pt":"pt-BR","fr":"fr","de":"de"}

class P(html.parser.HTMLParser):
    def __init__(self, src):
        super().__init__(convert_charrefs=False)
        self.src = src
        self.lines = [0]
        for m in re.finditer("\n", src): self.lines.append(m.end())
        self.stack = []   # [tag, start_inner, has_block_child, has_text]
        self.out = []
        self.skip = 0
    def off(self):
        l, c = self.getpos(); return self.lines[l-1] + c
    def handle_starttag(self, tag, attrs):
        if tag in ("script","style","noscript","svg"):
            self.skip += 1; return
        if self.skip or tag in VOID: return
        end = self.src.index(">", self.off()) + 1
        for fr in self.stack:
            if tag not in INLINE_OK or tag in ("a","span") and False: pass
        if tag not in INLINE_OK:
            for fr in self.stack: fr[2] = True
        self.stack.append([tag, end, False, False])
    def handle_startendtag(self, tag, attrs): pass
    def handle_endtag(self, tag):
        if tag in ("script","style","noscript","svg"):
            self.skip = max(0, self.skip-1); return
        if self.skip or tag in VOID: return
        # cerrar hasta encontrar la etiqueta
        for i in range(len(self.stack)-1, -1, -1):
            if self.stack[i][0] == tag:
                fr = self.stack[i]; del self.stack[i:]
                start = self.off()
                inner = self.src[fr[1]:start]
                text = re.sub(r"<[^>]+>", "", inner)
                if fr[0] in BLOCK and not fr[2] and text.strip() and re.search(r"[A-Za-zÁÉÍÓÚáéíóúñÑ]", text):
                    # no partir un bloque que ya fue tomado por su padre en linea
                    self.out.append((fr[1], start, inner))
                    for p in self.stack: p[2] = True
                elif fr[0] in INLINE_OK and fr[3]:
                    pass
                return

def segments(src):
    # el selector de idioma y el script de idioma no se traducen: se tapan con espacios para no mover offsets
    src = re.sub(r"<!--yk-lang-->.*?<!--/yk-lang-->", lambda m: " " * len(m.group(0)), src, flags=re.S)
    p = P(src); p.feed(src)
    segs = []
    # quitar segmentos contenidos en otros (un <a> dentro de un <p> ya tomado no deberia pasar, pero por si acaso)
    taken = []
    for s, e, inner in sorted(p.out):
        if any(s >= a and e <= b for a, b in taken): continue
        taken.append((s, e)); segs.append((s, e, inner))
    heads = []
    m = re.search(r"<title>(.*?)</title>", src, re.S)
    if m: heads.append((m.start(1), m.end(1), m.group(1)))
    for key in ('name="description"', 'property="og:title"', 'property="og:description"', 'name="twitter:title"', 'name="twitter:description"'):
        mm = re.search(r'<meta\s+' + re.escape(key) + r'\s+content="([^"]*)"', src)
        if mm: heads.append((mm.start(1), mm.end(1), mm.group(1)))
    allsegs = sorted(heads + segs)
    return allsegs

def cmd_extract(path):
    src = open(path, encoding="utf8").read()
    out = {f"s{i}": inner.strip() for i, (_, _, inner) in enumerate(segments(src))}
    print(json.dumps(out, ensure_ascii=False, indent=1))

def cmd_build(path, tr_path):
    src = open(path, encoding="utf8").read()
    tr = json.load(open(tr_path, encoding="utf8"))
    common = os.path.join(os.path.dirname(tr_path), "_common.json")
    if os.path.exists(common):
        base = json.load(open(common, encoding="utf8"))
        for l in LANGS: tr[l] = {**base.get(l, {}), **tr.get(l, {})}
    segs = segments(src)
    d, page = os.path.split(path); stem = page[:-5]
    prefix = "https://yayika.com/" + (d + "/" if d else "")
    for lang in LANGS:
        t = tr.get(lang, {})
        out = []; last = 0; missing = 0
        es_by_text = {}
        for i, (_, _, inner) in enumerate(segs):
            if f"s{i}" in t: es_by_text.setdefault(inner.strip(), t[f"s{i}"])
        for i, (s, e, inner) in enumerate(segs):
            key = f"s{i}"
            new = t.get(key)
            if new is None: new = es_by_text.get(inner.strip())
            if new is None:
                if inner.strip() not in KEEP: missing += 1
                new = inner
            else:
                lead = inner[:len(inner) - len(inner.lstrip())]; trail = inner[len(inner.rstrip()):]
                new = lead + new + trail
            out.append(src[last:s]); out.append(new); last = e
        out.append(src[last:])
        page_out = "".join(out)
        page_out = re.sub(r'<html lang="es"', f'<html lang="{LOCALE[lang]}"', page_out, count=1)
        page_out = re.sub(r'("inLanguage"\s*:\s*")es(")', rf'\g<1>{LOCALE[lang]}\2', page_out)
        page_out = re.sub(r'(<link rel="canonical" href=")[^"]*(")', rf'\g<1>{prefix}{stem}-{lang}.html\2', page_out, count=1)
        page_out = re.sub(r'(<meta property="og:url" content=")[^"]*(")', rf'\g<1>{prefix}{stem}-{lang}.html\2', page_out, count=1)
        page_out = re.sub(r'(<meta property="og:locale" content=")[^"]*(")', rf'\g<1>{LOCALE[lang].replace("-","_")}\2', page_out, count=1)
        open(os.path.join(d, f"{stem}-{lang}.html"), "w", encoding="utf8").write(page_out)
        print(f"{stem}-{lang}.html: {len(segs)-missing}/{len(segs)} segmentos" + (f", FALTAN {missing}" if missing else ""))

if __name__ == "__main__":
    if sys.argv[1] == "extract": cmd_extract(sys.argv[2])
    else: cmd_build(sys.argv[2], sys.argv[3])
