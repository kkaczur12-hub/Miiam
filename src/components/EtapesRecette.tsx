import type { Etape } from "@/lib/types";
import { Icone } from "@/components/Icones";
import styles from "@/app/recette/[slug]/recette.module.css";

/** Rendu serveur : la fiche a déjà limité l'aperçu à sa première étape.
 * Aucun second contrôle côté navigateur ne doit masquer les étapes d'un abonné. */
export function EtapesRecette({
  etapes,
  nbEtapes,
  astuce,
}: {
  etapes: Etape[];
  nbEtapes: number;
  astuce: string | null;
}) {
  if (etapes.length === 0) return null;
  const apercu = etapes.length < nbEtapes;
  return (
    <section className={styles.preparation} aria-labelledby="titre-preparation">
      <div className={styles.entete}>
        <h2 id="titre-preparation">Préparation</h2>
        <span>{apercu ? `Aperçu · ${etapes.length} sur ${nbEtapes}` : `${nbEtapes} étape${nbEtapes > 1 ? "s" : ""}`}</span>
      </div>
      <ol>
        {etapes.map((e) => (
          <li key={e.n}>
            <span className="chiffre" aria-hidden>{String(e.n).padStart(2, "0")}</span>
            <p>{e.texte}</p>
          </li>
        ))}
      </ol>
      {astuce && (
        <aside className={styles.astuce}>
          <Icone nom="feuille" className="h-5 w-5 shrink-0" />
          <p><strong>Le petit conseil</strong>{astuce}</p>
        </aside>
      )}
    </section>
  );
}
