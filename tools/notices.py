"""Collect license texts from installed dependencies without reusing game reference assets."""
from pathlib import Path
import json
import subprocess
from collections import defaultdict

root = Path(__file__).resolve().parents[1]
licenses = defaultdict(list)
sources = []
def collect(path,name,ident):
    sources.append(f"{name}  [{ident}]")
    for f in sorted(path.iterdir()):
        if f.is_file() and f.name.lower().startswith(('license','licence','copying','notice')):
            licenses[f.read_text(encoding="utf8",errors="replace").strip()].append(name)

meta = json.loads(subprocess.check_output(["cargo","metadata","--locked","--format-version","1"],cwd=root/"engine"))
for pkg in meta["packages"]:
    if pkg["source"]:
        collect(Path(pkg["manifest_path"]).parent,pkg["name"]+" "+pkg["version"],pkg["license"])
for mod in ["react","react-dom","scheduler","lucide-react","three","@fontsource/barlow-condensed"]:
    folder=root/"frontend/node_modules"/mod
    package=json.loads((folder/"package.json").read_text(encoding="utf8"))
    collect(folder,mod+" "+package["version"],package["license"])
text="Third-party notices\n\nFrontend runtime and Cargo lockfile inventory including development and target-specific packages.\n\n"+"\n".join(sorted(sources))
for license_text,packages in licenses.items():
    text+="\n\n"+"="*65+"\n"+", ".join(packages)+"\n\n"+license_text
(root/"THIRD_PARTY_NOTICES.txt").write_text(text+"\n",encoding="utf8")
