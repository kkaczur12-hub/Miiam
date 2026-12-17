import Link from "next/link";
import { Icone } from "./Icones";
import { Logo } from "./Logo";

export function EcranSansMenu({
  reprendre,
  commence,
  abonne = false,
  courses = false,
}: {
  reprendre: string;
  commence: boolean;
  abonne?: boolean;
  courses?: boolean;
}) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[30rem] flex-col px-5 pb-10 pt-5 text-sapin">
      <Link href="/" aria-label="Retour à l’accueil" className="inline-flex min-h-11 w-fit items-center">
        <Logo />
      </Link>
      <section className="my-auto py-10" aria-labelledby="titre-sans-menu">
        <div className="relative mb-7 grid size-20 place-items-center rounded-[1.25rem] bg-sapin text-[#d5fa79]" aria-hidden="true">
          <Icone nom={courses ? "panier" : "liste"} className="size-8" />
          <span className="absolute -bottom-2 -right-2 grid size-8 place-items-center rounded-full border-[3px] border-creme bg-[#d5fa79] text-xl leading-none font-semibold text-sapin">+</span>
        </div>
        <p className="text-xs font-bold tracking-[0.14em] uppercase">{courses ? "Liste de courses" : "Ton menu"}</p>
        <h1 id="titre-sans-menu" className="mt-2 text-[clamp(2rem,8vw,3rem)] leading-[1.06] tracking-[-0.06em]">
          {commence ? "On reprend ton menu ?" : "Crée d’abord ton menu."}
        </h1>
        <p className="mt-4 max-w-[35ch] text-base text-texte-doux">
          {commence
            ? "Tes choix sont conservés sur cet appareil. Termine les dernières questions pour obtenir ton menu."
            : "Choisis ton magasin, puis indique ton budget et tes préférences. Ton menu est calculé à partir de tes réponses."}
        </p>
        {abonne && <p className="mt-3 text-sm font-medium">Ton accès reste actif. Aucun nouveau paiement n’est nécessaire.</p>}
        <Link href={reprendre} className="mt-6 flex w-full max-w-sm min-h-14 items-center justify-between gap-3 rounded-xl bg-sapin px-5 text-base font-semibold text-creme">
          {commence ? "Reprendre le questionnaire" : "Créer mon menu"}
          <span aria-hidden="true" className="text-xl text-[#d5fa79]">→</span>
        </Link>
        <p className="mt-3 text-sm text-texte-doux">{abonne ? "Tes préférences de menu sont propres à cet appareil." : "Deux jours de menus à découvrir, sans carte."}</p>
      </section>
      <Link href={abonne ? "/compte" : "/"} className="inline-flex min-h-11 w-fit items-center font-semibold underline underline-offset-4">
        {abonne ? "Ouvrir mon compte" : "Voir l’accueil"}
      </Link>
    </main>
  );
}
