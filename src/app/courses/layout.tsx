"use client";

import type { ReactNode } from "react";
import { EcranSansMenu } from "@/components/EcranSansMenu";
import { useParcoursMenu } from "@/lib/parcours-menu";

/** Le contrôle précède le montage de la liste et de son accès payant. */
export default function LayoutCourses({ children }: { children: ReactNode }) {
  const parcours = useParcoursMenu();
  if (!parcours.pret) return <main className="min-h-dvh bg-creme" aria-busy="true" />;
  if (!parcours.existe) return <EcranSansMenu {...parcours} courses />;
  return children;
}
