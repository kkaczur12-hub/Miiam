import { ImageResponse } from "next/og";
import { CONCOURS, libelleTirageCourt } from "@/lib/concours";

/**
 * L'aperçu du lien `/concours`, quand on le colle dans une story, un DM ou WhatsApp.
 * Sans lui, le lien s'affiche nu, et un lien nu ne se clique pas.
 */
export const alt = `Concours Miiam : gagne ${CONCOURS.lot ?? "le lot"}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  const t = CONCOURS.tickets;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "linear-gradient(135deg, #1d5440 0%, #133a2b 55%, #0b241a 100%)",
          color: "#faf5ec",
          padding: "64px 72px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ fontSize: 44, fontWeight: 800, letterSpacing: -1 }}>miiam</div>
          <div style={{ width: 14, height: 14, borderRadius: 7, background: "#d9552f", marginTop: 18 }} />
          <div
            style={{
              marginLeft: 24,
              background: "#d9552f",
              color: "white",
              fontSize: 24,
              fontWeight: 700,
              padding: "8px 20px",
              borderRadius: 999,
              letterSpacing: 2,
            }}
          >
            CONCOURS
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 92, fontWeight: 800, lineHeight: 1, letterSpacing: -3 }}>
            {`Gagne ${CONCOURS.lot ?? "le lot"}`}
          </div>
          <div style={{ fontSize: 36, marginTop: 20, color: "#fbeed6" }}>
            {`${CONCOURS.valeurLot ? `Valeur ${CONCOURS.valeurLot} € · ` : ""}participation gratuite · tirage le ${libelleTirageCourt()}`}
          </div>
        </div>

        <div style={{ display: "flex", gap: 20 }}>
          {[
            { n: `${CONCOURS.ticketGratuit}`, l: "ticket offert" },
            { n: `+${t.annuel}`, l: "à l'année" },
            { n: `+${t.vie}`, l: "à vie" },
          ].map((x) => (
            <div
              key={x.l}
              style={{
                display: "flex",
                alignItems: "baseline",
                gap: 12,
                background: "rgba(250,245,236,0.12)",
                borderRadius: 24,
                padding: "16px 28px",
              }}
            >
              <span style={{ fontSize: 48, fontWeight: 800 }}>{x.n}</span>
              <span style={{ fontSize: 26, opacity: 0.85 }}>{x.l}</span>
            </div>
          ))}
        </div>
      </div>
    ),
    size
  );
}
