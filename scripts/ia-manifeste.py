#!/usr/bin/env python3
"""Prépare les fichiers de l'assistance locale pour leur publication : chacun est compressé (gzip) et décrit
dans manifeste.json (nom une fois installé, taille, empreinte SHA-256 du fichier décompressé).
Usage : ia-manifeste.py DOSSIER ETIQUETTE VERSION_ORT"""
import gzip, hashlib, json, os, shutil, sys

out, tag, ort = sys.argv[1], sys.argv[2], sys.argv[3]
BASE = f"https://github.com/enzokriis/Glose/releases/download/{tag}/"
COMMUN = {"model_quantized.onnx": "modele.onnx", "tokenizer.json": "tokenizer.json", "tokenizer_config.json": "tokenizer_config.json", "config.json": "config.json"}
PLATS = ("darwin-arm64", "win32-x64", "linux-x64")

PART = 1_900_000_000   # GitHub refuse les fichiers de plus de 2 Gio : les plus gros sont publiés en morceaux

def sha(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 24), b""): h.update(b)
    return h.hexdigest()

def item(src, local):
    p = os.path.join(out, src)
    h = sha(p); size = os.path.getsize(p)
    with open(p, "rb") as f, gzip.open(p + ".gz", "wb", compresslevel=6) as g: shutil.copyfileobj(f, g, 1 << 24)
    gz = os.path.getsize(p + ".gz"); os.remove(p)
    it = {"nom": local, "taille": size, "taille_gz": gz, "sha256": h}
    if gz <= PART: it["url"] = BASE + src + ".gz"; return it
    # morceaux du fichier compressé, à recoller dans l'ordre avant de le décompresser
    parts = []
    with open(p + ".gz", "rb") as f:
        k = 0
        while True:
            b = f.read(PART)
            if not b: break
            name = f"{src}.gz.{k}"; open(os.path.join(out, name), "wb").write(b); parts.append({"url": BASE + name, "taille_gz": len(b)}); k += 1
    os.remove(p + ".gz"); it["parties"] = parts
    return it

m = {"format": 1, "id": tag, "modele": "BAAI bge-m3 (int8)", "dim": 1024, "prefixe": "", "regroupement": "cls", "jetons": 384, "ort": ort,
     "commun": [item(s, l) for s, l in COMMUN.items()], "moteur": {}}
# modèle de rédaction (noms de codes), rangé dans le sous-dossier « redaction »
red = sorted(f for f in os.listdir(out) if f.startswith("redaction--") and not f.endswith(".gz") and ".gz." not in f)
if red:
    m["commun"] += [item(f, "redaction/" + f.split("--", 1)[1]) for f in red]
    m["redaction"] = {"dossier": "redaction", "modele": "Qwen3-4B (int4, ONNX Runtime)"}
for pl in PLATS:
    m["moteur"][pl] = [item(f, f.split("--", 1)[1]) for f in sorted(os.listdir(out)) if f.startswith(pl + "--") and not f.endswith(".gz") and ".gz." not in f]
json.dump(m, open(os.path.join(out, "manifeste.json"), "w"), indent=1, ensure_ascii=False)
for k, v in [("commun", m["commun"])] + list(m["moteur"].items()):
    print(k, sum(x["taille_gz"] for x in v) // 1_000_000, "Mo compressés")
