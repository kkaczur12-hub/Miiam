import type { Metadata, Viewport } from "next";
import { Caveat, Inter, Manrope } from "next/font/google";
import { MesureVisite } from "@/components/MesureVisite";
import { ServiceWorker } from "@/components/ServiceWorker";
import "./globals.css";

// Manrope porte les titres et les chiffres : géométrique, terminaisons légèrement
// adoucies, très lisible en gros sur du crème. Sans empattement, comme demandé.
const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

// Une manuscrite, pour une seule phrase par écran : celle qui parle à la personne
// plutôt que du produit. Utilisée ailleurs, elle deviendrait illisible et bavarde.
const caveat = Caveat({
  variable: "--font-caveat",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Miiam — ton menu de la semaine en 30 secondes",
  description:
    "Ton menu de la semaine, le coût affiché en gros, les macros exactes et la liste de courses triée par rayon. Adapté à ton magasin.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icons/icon-192.png", type: "image/png", sizes: "192x192" },
      { url: "/icons/icon-512.png", type: "image/png", sizes: "512x512" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    title: "Miiam",
    statusBarStyle: "default",
  },
  openGraph: {
    title: "Miiam — je mange bien toute la semaine pour 12 €",
    description: "Ton menu de la semaine en 30 secondes, avec le prix et la liste de courses.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#faf5ec",
  // Le produit est une suite d'écrans tactiles : le zoom pincé n'apporte rien
  // et casse les boutons pleine largeur. On garde `maximumScale: 5` malgré tout
  // pour ne pas bloquer l'accessibilité.
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${manrope.variable} ${inter.variable} ${caveat.variable} h-full`}>
      <body className="min-h-full flex flex-col">
        {children}
        <MesureVisite />
        <ServiceWorker />
      </body>
    </html>
  );
}
