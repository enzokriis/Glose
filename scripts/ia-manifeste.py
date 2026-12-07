#!/usr/bin/env python3
"""Prépare les fichiers de l'assistance locale pour leur publication : chacun est compressé (gzip) et décrit
dans manifeste.json (nom une fois installé, taille, empreinte SHA-256 du fichier décompressé).
Usage : ia-manifeste.py DOSSIER ETIQUETTE VERSION_ORT"""
import gzip, hashlib, json, os, shutil, sys

out, tag, ort = sys.argv[1], sys.argv[2], sys.argv[3]
BASE = f"https://github.com/enzokriis/Glose/releases/download/{tag}/"
COMMUN = {"model_quantized.onnx": "modele.onnx", "tokenizer.json": "tokenizer.json", "tokenizer_config.json": "tokenizer_config.json", "config.json": "config.json"}
PLATS = ("darwin-arm64", "win32-x64", "linux-x64")

def item(src, local):
    p = os.path.join(out, src)
    h = hashlib.sha256(open(p, "rb").read()).hexdigest(); size = os.path.getsize(p)
    with open(p, "rb") as f, gzip.open(p + ".gz", "wb", compresslevel=9) as g: shutil.copyfileobj(f, g)
    gz = os.path.getsize(p + ".gz"); os.remove(p)
    return {"nom": local, "url": BASE + src + ".gz", "taille": size, "taille_gz": gz, "sha256": h}

m = {"format": 1, "id": tag, "modele": "BAAI bge-m3 (int8)", "dim": 1024, "prefixe": "", "regroupement": "cls", "jetons": 384, "ort": ort,
     "commun": [item(s, l) for s, l in COMMUN.items()], "moteur": {}}
for pl in PLATS:
    m["moteur"][pl] = [item(f, f.split("--", 1)[1]) for f in sorted(os.listdir(out)) if f.startswith(pl + "--") and not f.endswith(".gz")]
json.dump(m, open(os.path.join(out, "manifeste.json"), "w"), indent=1, ensure_ascii=False)
for k, v in [("commun", m["commun"])] + list(m["moteur"].items()):
    print(k, sum(x["taille_gz"] for x in v) // 1_000_000, "Mo compressés")
