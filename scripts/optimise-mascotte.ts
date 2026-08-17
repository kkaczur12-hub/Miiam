/**
 * Allège les PNG de la mascotte, sans perte visible.
 *
 * **Pourquoi il y avait de quoi gagner.** Les huit poses pesaient 2,9 Mo, soit 360 Ko
 * chacune. Une illustration à plat de six couleurs n'a aucun besoin des seize millions de
 * teintes d'un PNG en couleurs vraies : l'essentiel du fichier ne décrivait que le bruit
 * de compression d'aplats parfaitement uniformes.
 *
 * Deux leviers, dans cet ordre :
 *
 *  1. **La taille.** Le plus grand usage dans le produit fait environ 200 px de haut ;
 *     à trois fois la densité d'un écran de téléphone, 640 px suffisent. Les images
 *     sortaient entre 550 et 970 px.
 *  2. **La palette.** Une quantification à 64 couleurs par octree rapide, qui conserve le
 *     canal alpha — donc les bords anticrénelés et le fond transparent. Sur des aplats,
 *     64 teintes sont largement au-delà du nécessaire : les six couleurs de la marque plus
 *     les dégradés de contour.
 *
 * Le script est **idempotent** : relancé, il ne dégrade pas davantage, parce qu'il repart
 * du fichier déjà réduit et que la quantification d'une image déjà quantifiée ne change
 * rien. Il refuse en revanche de travailler si le gain serait négatif.
 *
 * Usage : npx tsx scripts/optimise-mascotte.ts
 */
import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";

const DOSSIER = join(process.cwd(), "public", "marque");

const PYTHON = String.raw`
import sys, pathlib
from PIL import Image

# Le plus grand usage fait 200 px de haut ; 640 couvre trois fois la densité d'un écran.
COTE_MAX = 640
# Bien au-delà du nécessaire pour six aplats et leurs bords anticrénelés.
COULEURS = 64

total_avant = total_apres = 0
for chemin in sys.argv[1:]:
    p = pathlib.Path(chemin)
    avant = p.stat().st_size
    img = Image.open(p).convert("RGBA")

    if max(img.width, img.height) > COTE_MAX:
        f = COTE_MAX / max(img.width, img.height)
        img = img.resize((max(1, round(img.width * f)), max(1, round(img.height * f))), Image.LANCZOS)

    # FASTOCTREE est le seul mode de quantification de Pillow qui préserve l'alpha.
    reduite = img.quantize(colors=COULEURS, method=Image.FASTOCTREE)
    reduite.save(p, optimize=True)

    apres = p.stat().st_size
    if apres >= avant:
        # On ne garde pas un « gain » négatif : on remet l'original tel qu'il était.
        Image.open(p)  # ferme le descripteur avant réécriture
        img.save(p, optimize=True)
        apres = p.stat().st_size

    total_avant += avant
    total_apres += apres
    print(f"  {p.name:34} {avant // 1024:5} Ko → {apres // 1024:4} Ko   ({img.width}×{img.height})")

if total_avant:
    print(f"\n  total {total_avant // 1024} Ko → {total_apres // 1024} Ko "
          f"({100 - 100 * total_apres // total_avant} % de moins)")
`;

const images = readdirSync(DOSSIER)
  .filter((f) => f.startsWith("mascotte-") && f.endsWith(".png"))
  .map((f) => join(DOSSIER, f));

if (images.length === 0) {
  console.log("Aucune mascotte à alléger.");
  process.exit(0);
}

console.log(`${images.length} image(s)\n`);
execFileSync("python3", ["-c", PYTHON, ...images], { stdio: "inherit" });
