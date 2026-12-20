"use client";

import { useState } from "react";
import {
  trackAffiliateClick,
  type AffiliateAnalytics,
} from "@/lib/track";
import { preloadLampFox } from "./fox/LampFox";
import SiirtymaKettu from "./SiirtymaKettu";

/**
 * Kaikki "Siirry hakemaan" -painikkeet kulkevat tämän komponentin kautta:
 * affiliate-URL vaihdetaan yhdestä paikasta (data/cards.json) ja jokainen
 * klikkaus kirjautuu analytiikkaan.
 */
export default function AffiliateButton({
  href,
  cardId,
  placement,
  variant = "primary",
  children = "Katso kortti",
  className = "",
  analytics,
}: {
  href: string;
  cardId: string;
  placement: string;
  variant?: "primary" | "small" | "inverse";
  children?: React.ReactNode;
  className?: string;
  analytics?: AffiliateAnalytics;
}) {
  /*
    SIIRTYMÄNÄKYMÄ KLIKIN JA KUMPPANIN VÄLISSÄ (Jessen pyyntö
    20.12.2026). Kettu kiertää lampun kiinni, lamppu syttyy ja sitten
    siirrytään. Perustelut, mitattavat riskit ja viiveen pituus ovat
    `components/SiirtymaKettu.tsx`:n kommentissa, eikä niitä toisteta
    tässä: viive on sivuston kallein sekunti, ja sen muuttaminen pitää
    tehdä sen tiedoston kanssa.
  */
  const [siirtyma, setSiirtyma] = useState(false);
  /*
    `inverse` on oranssin laatikon päällä oleva vaalea nappi.

    Se oli aiemmin `rounded-full`, `text-sm` ja pienemmällä
    paddingilla kuin sivun muut napit — eli korttisivun VIIMEINEN
    ostonappi oli fyysisesti pienempi kuin sivun yläreunan nappi ja
    lisäksi ainoa pyöreä nappi koko sivustolla. Molemmat ovat suoraan
    pois tuotosta: viimeinen kehote on se, jonka kohdalla päätös
    tehdään, ja eri muotoinen nappi lukee eri palvelun napiksi.

    Nyt sama muoto, sama koko ja sama typografia kuin oranssilla
    vyöllä olevissa kermanapeissa muualla sivustolla.
  */
  const base =
    variant === "inverse"
      ? "inline-flex items-center justify-center gap-2 rounded-xl bg-white px-7 py-3.5 font-display text-[15px] font-bold text-accentDark shadow-lift transition-all hover:bg-mist active:scale-[0.98]"
      : variant === "primary"
      ? "btn-ember inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 font-display text-[15px] font-bold text-onEmber transition-all active:scale-[0.98]"
      : "btn-ember inline-flex items-center gap-1 rounded-lg px-3.5 py-2 text-xs font-bold text-onEmber transition-colors";

  return (
    <>
      <a
        href={href}
        /*
          `target` ja `rel` jäävät paikalleen vaikka JavaScript hoitaa
          siirtymän. Ne ovat varareitti: jos skripti ei ole latautunut
          tai se kaatuu, linkki toimii selaimen omin voimin, ja
          `nofollow sponsored` on hakukoneelle pakollinen riippumatta
          siitä, miten siirtymä teknisesti tapahtuu.
        */
        target="_blank"
        rel="nofollow sponsored noopener"
        className={`${base} ${className}`}
        /*
          VIDEO VÄLIMUISTIIN JO ENNEN KLIKKIÄ. Tiedosto on noin 900 kt.
          Jos se haettaisiin vasta klikin jälkeen, se ei ehtisi
          perille 3,2 sekunnissa hitaalla yhteydellä, ja kävijä
          katsoisi poster-kuvaa koko odotuksen ajan. Hakeminen alkaa
          vasta kun osoitin tai sormi osuu nappiin, eli sitä ei
          ladata niille, jotka eivät ole menossa minnekään.
        */
        onPointerEnter={preloadLampFox}
        onTouchStart={preloadLampFox}
        onClick={(ev) => {
          trackAffiliateClick(cardId, placement, analytics);

          /*
            Näppäinyhdistelmät ja keskipainike jätetään rauhaan: kävijä
            on silloin nimenomaan pyytänyt uutta välilehteä, eikä
            siihen kuulu työntää väliin peittokuvaa, jota hän ei edes
            näkisi.
          */
          if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button !== 0) return;

          ev.preventDefault();
          setSiirtyma(true);
        }}
      >
        {children}
      </a>

      {siirtyma && (
        <SiirtymaKettu
          url={href}
          yhtio={analytics?.provider}
          onPeruuta={() => setSiirtyma(false)}
        />
      )}
    </>
  );
}
