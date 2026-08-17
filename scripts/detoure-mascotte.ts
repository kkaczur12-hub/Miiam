/**
 * Retire le fond magenta des images de mascotte et écrit des PNG à fond transparent.
 *
 * **Pourquoi un script plutôt qu'un outil externe.** Le modèle ne sait pas produire de
 * canal alpha : on génère donc sur un aplat magenta, une couleur absente de la palette du
 * produit, et on la retire ici. Un simple « remplace le magenta par du transparent »
 * laisserait deux défauts visibles :
 *
 *  - **des bords en escalier**, parce que les pixels anticrénelés du contour sont un
 *    mélange de vert et de magenta, ni l'un ni l'autre ;
 *  - **un liseré rose**, parce que ces mêmes pixels gardent la teinte du fond une fois
 *    posés sur le crème du produit.
 *
 * L'alpha est donc calculé depuis la distance à la couleur de fond — ce qui donne un
 * dégradé propre sur le contour — puis la teinte du fond est soustraite des pixels
 * semi-transparents.
 *
 * Le recadrage final est volontaire : une mascotte dont le fichier contient trente pour
 * cent de vide asymétrique se positionne mal, et la marge se règle alors en CSS à la main
 * pour chaque écran.
 *
 * Usage : npx tsx scripts/detoure-mascotte.ts
 */
import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";

const DOSSIER = join(process.cwd(), "public", "marque");

/**
 * Le travail se fait en Python, avec Pillow et numpy.
 *
 * Ce n'est pas un caprice : faire du traitement d'image par pixel en Node demanderait une
 * dépendance native (sharp, jimp) pour un script lancé trois fois par an. Python est déjà
 * là, et le code tient en trente lignes lisibles.
 */
const PYTHON = String.raw`
import sys, pathlib
from PIL import Image
import numpy as np

# Au-delà de cette distance à la couleur de fond, le pixel est entièrement opaque ;
# en dessous du seuil bas, entièrement transparent. Entre les deux, on interpole :
# c'est ce qui rend les contours anticrénelés propres.
SEUIL_DEDANS, SEUIL_DEHORS = 130.0, 40.0

for chemin in sys.argv[1:]:
    p = pathlib.Path(chemin)
    src = Image.open(p).convert("RGBA")
    a = np.asarray(src).astype(np.int16)

    # La couleur de fond est MESURÉE dans les quatre coins, jamais supposée : le modèle
    # ne rend pas exactement le magenta demandé, et un écart de quelques unités suffirait
    # à laisser un halo.
    coins = np.concatenate([a[:20, :20].reshape(-1, 4), a[:20, -20:].reshape(-1, 4),
                            a[-20:, :20].reshape(-1, 4), a[-20:, -20:].reshape(-1, 4)])
    fond = np.median(coins[:, :3], axis=0)

    dist = np.sqrt(((a[:, :, :3] - fond) ** 2).sum(axis=2))
    alpha = np.clip((dist - SEUIL_DEHORS) / (SEUIL_DEDANS - SEUIL_DEHORS), 0, 1)

    # On soustrait la teinte du fond des pixels semi-transparents, sinon le contour garde
    # un liseré rose une fois posé sur le crème du produit.
    rgb = a[:, :, :3].astype(np.float32)
    partiels = (alpha > 0.02) & (alpha < 0.98)
    for c in range(3):
        canal = rgb[:, :, c]
        canal[partiels] = np.clip(
            (canal[partiels] - fond[c] * (1 - alpha[partiels])) / np.maximum(alpha[partiels], 0.05), 0, 255)
        rgb[:, :, c] = canal

    img = Image.fromarray(np.dstack([rgb.astype(np.uint8), (alpha * 255).astype(np.uint8)]), "RGBA")

    boite = img.getbbox()
    if boite is None:
        print(f"  ✗ {p.name} : image entièrement vide, rien à détourer")
        continue
    img = img.crop(boite)

    # La pose « cache » touche volontairement le bord du bas : on ne lui ajoute pas de
    # marge de ce côté, sinon elle ne peut plus se coller au bord d'une carte.
    colle_en_bas = "cache" in p.name
    marge = max(img.width, img.height) // 12
    haut = Image.new("RGBA", (img.width + 2 * marge, img.height + marge + (0 if colle_en_bas else marge)), (0, 0, 0, 0))
    haut.paste(img, (marge, marge))

    sortie = p.with_name(p.name.replace(".brut.png", ".png"))
    haut.save(sortie)
    opaques = (np.asarray(haut)[:, :, 3] > 200).sum()
    print(f"  ✓ {sortie.name}  {haut.width}×{haut.height}  {100 * opaques / (haut.width * haut.height):.0f} % opaque"
          + ("  (collée en bas)" if colle_en_bas else ""))
`;

const bruts = readdirSync(DOSSIER)
  .filter((f) => f.endsWith(".brut.png"))
  .map((f) => join(DOSSIER, f));

if (bruts.length === 0) {
  console.log("Aucune image brute à détourer. Lance d'abord scripts/gen-mascotte.ts.");
  process.exit(0);
}

console.log(`${bruts.length} image(s) à détourer\n`);
execFileSync("python3", ["-c", PYTHON, ...bruts], { stdio: "inherit" });
