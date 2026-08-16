import { redirect } from "next/navigation";

/**
 * L'ancien mur de paiement a été remplacé par l'écran de déverrouillage, qui
 * montre le résultat avant de demander l'e-mail et la carte. On garde la route
 * pour ne pas casser les liens déjà partagés.
 */
export default function Paywall() {
  redirect("/debloquer");
}
