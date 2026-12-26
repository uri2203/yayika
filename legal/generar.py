#!/usr/bin/env python3
"""Genera las páginas legales de yayika.com (v3.0) desde legal/<idioma>/*.md.

Uso:  python3 legal/generar.py           (desde la raíz del repo; requiere pandoc)

Cada documento maestro produce una página por idioma (es sin sufijo; -en, -pt,
-fr, -de) con la plantilla visual de terminos*.html. Después de generar, corre
`node qa/check-web.js`.
"""
import html
import os
import re
import subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LANGS = ["es", "en", "pt", "fr", "de"]
SUF = {"es": "", "en": "-en", "pt": "-pt", "fr": "-fr", "de": "-de"}
# documento maestro -> páginas que lo muestran (la primera es la principal)
DOCS = {
    "terminos": ["terminos"],
    "privacidad": ["aviso-privacidad", "privacidad"],
    "aviso-simplificado": ["consentimiento"],
    "salud-del-consumidor": ["salud-del-consumidor"],
    "deslinde-salud": ["deslinde-responsabilidades"],
    "ia": ["politica-ia"],
    "comunidad": ["politica-comunidad", "politica-contenido"],
    "vendedoras": ["terminos-vendedoras"],
    "pagos-y-reembolsos": ["politica-pagos"],
    "cookies": ["politica-cookies"],
    "menores": ["politica-menores"],
    "propiedad-intelectual": ["politica-propiedad-intelectual"],
    "afiliadas": ["terminos-afiliadas"],
    "aviso-legal": ["aviso-legal"],
    "anexo-regional": ["anexo-regional"],
}
LINK = re.compile(r"\]\(([a-z-]+)\.md(#[^)]*)?\)")


def leer(p):
    with open(p, encoding="utf-8") as f:
        return f.read()


def escribir(p, txt):
    with open(p, "w", encoding="utf-8", newline="") as f:
        f.write(txt)


def separar(md):
    """Devuelve (título, línea de versión, resto)."""
    lines = md.splitlines()
    titulo, version, i = "Yayika", "", 0
    while i < len(lines) and not lines[i].startswith("# "):
        i += 1
    if i < len(lines):
        titulo = lines[i][2:].strip()
        i += 1
    while i < len(lines) and not lines[i].strip():
        i += 1
    if i < len(lines) and re.match(r"^(\*\*)?(Versión|Version|Versão|Fassung)\b", lines[i].strip()):
        version = lines[i].strip().strip("*")
        i += 1
    return titulo, version, "\n".join(lines[i:])


def enlaces(md, lang):
    def sub(m):
        doc, anc = m.group(1), m.group(2) or ""
        if doc not in DOCS:
            return m.group(0)
        return f"](/{DOCS[doc][0]}{SUF[lang]}.html{anc})"
    return LINK.sub(sub, md)


def a_html(md):
    out = subprocess.run(["pandoc", "-f", "gfm", "-t", "html"], input=md.encode("utf-8"),
                         capture_output=True, check=True).stdout.decode("utf-8")
    out = re.sub(r"\[\[(.+?)\]\]", lambda m: "<mark>[[" + m.group(1) + "]]</mark>", out, flags=re.S)
    partes = re.split(r"(?=<h2[ >])", out)
    secciones = [p.strip() for p in partes if p.strip()]
    return "".join(f"<section>{s}</section>" for s in secciones)


def texto_plano(h, n=155):
    t = re.sub(r"<[^>]+>", " ", h)
    t = html.unescape(re.sub(r"\s+", " ", t)).strip()
    t = re.sub(r"\[\[.*?\]\]", "", t)
    return (t[: n - 1] + "…") if len(t) > n else t


def pagina(plantilla, lang, archivo, titulo, version, cuerpo, desc):
    t = html.escape(titulo + " — Yayika", quote=True)
    d = html.escape(desc, quote=True)
    url = f"https://yayika.com/{archivo}"
    p = re.sub(r"<title>.*?</title>", f"<title>{t}</title>", plantilla, count=1, flags=re.S)
    p = re.sub(r'(<meta name="description" content=")[^"]*', lambda m: m.group(1) + d, p, count=1)
    p = re.sub(r'(<meta property="og:title" content=")[^"]*', lambda m: m.group(1) + t, p, count=1)
    p = re.sub(r'(<meta property="og:description" content=")[^"]*', lambda m: m.group(1) + d, p, count=1)
    p = re.sub(r'(<meta property="og:url" content=")[^"]*', lambda m: m.group(1) + url, p, count=1)
    p = re.sub(r'(<link rel="canonical" href=")[^"]*', lambda m: m.group(1) + url, p, count=1)
    i, j = p.find("</nav>") + len("</nav>"), p.find("<footer")
    hero = (f'<div class="hero"><h1>{html.escape(titulo)}</h1><p>{html.escape(version)}</p></div>'
            f'<div class="container">{cuerpo}</div>')
    return p[:i] + hero + p[j:]


def main():
    for lang in LANGS:
        plantilla = leer(os.path.join(ROOT, f"terminos{SUF[lang]}.html"))
        for doc, paginas in DOCS.items():
            md = leer(os.path.join(ROOT, "legal", lang, doc + ".md"))
            titulo, version, resto = separar(md)
            cuerpo = a_html(enlaces(resto, lang))
            desc = texto_plano(cuerpo)
            for base in paginas:
                archivo = f"{base}{SUF[lang]}.html"
                escribir(os.path.join(ROOT, archivo),
                         pagina(plantilla, lang, archivo, titulo, version, cuerpo, desc))
    print("ok")


if __name__ == "__main__":
    main()
