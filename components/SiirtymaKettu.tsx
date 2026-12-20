"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useReducedMotion } from "framer-motion";
import LampFox from "./fox/LampFox";

/*
  ======================================================================
  SIIRTYMÄNÄKYMÄ — KETTU SYTYTTÄÄ LAMPUN, SITTEN SIIRRYTÄÄN KUMPPANILLE
  ======================================================================

  Jessen pyyntö 20.12.2026: "kun painat nappia niin avautuu toi odotus
  video ja joku teksti että siirryt sivustolle, sit se siirtyy."

  MIKSI VIDEO TARVITSI UUDEN PAIKAN. `components/fox/LampFox.tsx` oli
  tehty kyselyn latausnäkymään 26.10.2026. Kun kyselyportti purettiin
  13.12.2026 (`gated = false`), latausnäkymä jäi tavoittamattomiin ja
  video oli näkymätön. Sama kävi sen still-kuvalle sähkösivun
  "Sopimukset avautuvat vastausten jälkeen" -osiossa.

  ======================================================================
  LUE TÄMÄ ENNEN KUIN MUUTAT VIIVETTÄ
  ======================================================================

  TÄMÄ ON AINOA KEINOTEKOINEN VIIVE AFFILIATE-KLIKIN KOHDALLA, eli
  sivuston kalleimmassa yksittäisessä sekunnissa. `CLAUDE.md` sanoo
  kyselyn latausviiveestä, että jokainen sekunti maksaa poistumia, ja
  se oli konversiopolulla ENNEN klikkiä. Tämä on klikin kohdalla.
  Viive on tietoinen valinta, ei vahinko, ja sen suunta on alaspäin.

  3 200 ms EI OLE SATTUMANVARAINEN. Rajatussa videossa lamppu syttyy
  noin 3,16 s kohdalla. Sitä lyhyemmällä ajalla kävijä näkee ketun
  kurkottavan lamppua kohti eikä koskaan tulosta, eli ele jää kesken
  ja viive on maksettu turhaan. Videon loput 2 sekuntia ovat ketun
  innostunut reaktio, ja ne on jätetty pois: ne eivät kerro mitään
  uutta, mutta maksaisivat 2 sekuntia lisää.

  MITTAA ENNEN KUIN PIDENNÄT. GA4:ssä on `affiliate_click`. Jos klikit
  pysyvät ennallaan mutta kumppanin konversiot laskevat, viive syö
  juuri niitä kävijöitä, jotka olivat jo päättäneet. Silloin tämä
  poistetaan, ei säädetä.

  ======================================================================
  KOLME TEKNISTÄ ASIAA, JOTKA TÄMÄ RATKAISEE
  ======================================================================

  1. SIIRTYMÄ ON SAMASSA VÄLILEHDESSÄ, EIKÄ SE OLE TYYLIVALINTA.
  `AffiliateButton` avasi kumppanin uuteen välilehteen. Jos uusi
  välilehti avataan vasta ajastimen jälkeen, selain estää sen
  ponnahdusikkunana, koska avaus ei enää tapahdu käyttäjän eleen
  yhteydessä: nappi ei tekisi mitään. Ja vaikka se toimisi, video
  jäisi pyörimään siihen välilehteen, jonka kävijä juuri jätti.

  TIEDOSTETTU HINTA: vertailu ei enää jää auki taustalle, eli kahta
  yhtiötä vertaileva kävijä joutuu painamaan takaisin.

  2. NÄPPÄINYHDISTELMÄT JÄTETÄÄN RAUHAAN. Ctrl-, cmd- ja
  keskipainikeklikki avaavat linkin uuteen välilehteen kuten mikä
  tahansa linkki. Niitä ei kaapata, koska kävijä on silloin
  nimenomaan pyytänyt uutta välilehteä.

  3. KUKAAN EI JÄÄ JUMIIN. Siirtymä on ajastimessa eikä videon
  `ended`-tapahtumassa: jos video ei lataudu tai selain estää
  toiston, ajastin laukeaa silti. Lisäksi näkyvissä on "Siirry heti"
  -linkki, joka on oikea `<a href>` eikä painike, joten se toimii
  myös jos JavaScript on hajonnut kesken kaiken.

  VÄHEMMÄN LIIKETTÄ PYYTÄNEELLE siirtymä on 700 ms ja `LampFox`
  näyttää videon sijaan loppuruudun, jossa lamppu jo palaa. Hänelle
  animaatio ei ole palkinto vaan haitta, eikä häntä pidetä odottamassa
  sellaista, jota ei näytetä.
*/

/** Milloin lamppu syttyy rajatussa videossa. Ks. perustelu yllä. */
const SIIRTYMA_MS = 3200;
const SIIRTYMA_MS_REDUCED = 700;

export default function SiirtymaKettu({
  url,
  yhtio,
  onPeruuta,
}: {
  /** Affiliate-osoite, johon siirrytään. */
  url: string;
  /** Yhtiön nimi otsikkoon. Puuttuessa käytetään yleisilmausta. */
  yhtio?: string;
  /** Kutsutaan, jos kävijä perääntyy Esc-näppäimellä. */
  onPeruuta: () => void;
}) {
  const reduce = useReducedMotion();
  const [kiinnitetty, setKiinnitetty] = useState(false);
  const kesto = reduce ? SIIRTYMA_MS_REDUCED : SIIRTYMA_MS;
  const siirrytty = useRef(false);
  const ohitaRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => setKiinnitetty(true), []);

  /*
    KOHDISTUS "SIIRRY HETI" -LINKKIIN.

    Peitto on `aria-modal`, eli ruudunlukijalle muu sivu katoaa. Jos
    kohdistus jää sen alle piiloon jääneeseen nappiin, näppäimistöllä
    tai ruudunlukijalla liikkuva ei tiedä mitä ruudulla tapahtuu eikä
    löydä ulospääsyä. Linkkiin kohdistaminen kertoo molemmat kerralla.
  */
  useEffect(() => {
    if (kiinnitetty) ohitaRef.current?.focus();
  }, [kiinnitetty]);

  /* Vieritys lukkoon: taustalla oleva sivu ei saa liikkua peiton alla. */
  useEffect(() => {
    const edellinen = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = edellinen;
    };
  }, []);

  /*
    SIIRTYMÄ. `replace` eikä `assign`: kävijän ei kuulu päätyä tähän
    välinäkymään takaisin-painikkeella. Jos hän palaa kumppanin sivulta,
    hänen pitää päätyä vertailuun, ei pyörivään ketunvideoon, josta
    hänet heitettäisiin heti takaisin kumppanille. Se olisi ansa.
  */
  useEffect(() => {
    const t = window.setTimeout(() => {
      if (siirrytty.current) return;
      siirrytty.current = true;
      window.location.replace(url);
    }, kesto);
    return () => window.clearTimeout(t);
  }, [kesto, url]);

  /* Esc peruu. Kävijä on juuri painanut nappia, mutta mielen saa
     muuttaa: lukittu näkymä ilman ulospääsyä on ansa. */
  useEffect(() => {
    const nappain = (ev: KeyboardEvent) => {
      if (ev.key === "Escape" && !siirrytty.current) onPeruuta();
    };
    window.addEventListener("keydown", nappain);
    return () => window.removeEventListener("keydown", nappain);
  }, [onPeruuta]);

  if (!kiinnitetty) return null;

  return createPortal(
    /*
      Z-INDEKSI 90 ON KORKEIN SIVUSTOLLA. Evästeikkuna on 80, Kettu-kupla
      70 ja StickyApply 30. Tämä on ainoa näkymä, joka saa olla niiden
      kaikkien päällä: kävijä on matkalla ulos sivustolta, eikä mikään
      saa jäädä sen päälle keräämään vahinkoklikkejä.
    */
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Siirrytään palveluntarjoajan sivulle"
      className="siirtyma-esiin theme-light fixed inset-0 z-[90] flex flex-col items-center justify-center bg-paper px-6"
    >
      {/* Videon tausta on käytännössä sivuston `mist`, joten peiton
          pohja on `paper`: kahden vaalean sävyn ero on pienempi kuin
          minkään muun parin, eikä videon reuna erotu suorakulmiona.
          `LampFox` häivyttää reunat vielä erikseen. */}
      <LampFox className="w-[min(58vw,230px)] sm:w-[min(34vh,280px)]" />

      {/*
        YHTIÖN NIMI ON OMALLA RIVILLÄÄN, EIKÄ SE OLE SOMMITTELUVALINTA.

        Tässä luki ensin "Siirrymme {yhtio}n sivulle", eli genetiivi
        tehtiin lisäämällä n. Suomessa se ei toimi: Hehku Energian on
        oikein mutta Fortumn ei, oikea muoto on Fortumin, ja
        Sähkötytöistä tulisi Sähkötytötn. Taivutussääntöä ei voi
        kirjoittaa koodiin ilman sanalistaa, eikä sanalista pysyisi
        ajan tasalla, kun `data/electricity.json`:iin tulee yhtiöitä.

        Ratkaisu on olla taivuttamatta. Nimi on perusmuodossa omalla
        rivillään, ja lause sen yläpuolella. Jos muokkaat tätä, älä
        upota nimeä lauseeseen.
      */}
      <p
        className="mt-2 text-center font-display text-[11px] font-extrabold uppercase tracking-[0.18em] text-accentDark"
      >
        {yhtio ? "Siirrymme palveluntarjoajalle" : "Siirrymme eteenpäin"}
      </p>

      <h2 className="mt-2 max-w-[22ch] text-center font-hero text-[1.6rem] leading-[1.12] text-ink sm:text-[2rem]">
        {yhtio ?? "Siirrymme palveluntarjoajalle"}
      </h2>

      {/*
        TÄSSÄ OLI SELITELAUSE, JA JESSE POISTI SEN 20.12.2026.

        Teksti oli "Teet sopimuksen suoraan yhtiön kanssa.
        Kettukilpailutus ei kerää eikä välitä tietojasi." Se oli
        tarkoitettu luottamuslauseeksi juuri siihen hetkeen, jossa
        kävijä siirtyy pois sivustolta.

        Poisto on perusteltu: näkymä kestää 3,2 sekuntia ja samaan
        aikaan pyörii video. Kahden virkkeen lukemiseen ei ole aikaa,
        joten lause ei ehtinyt tehdä tehtäväänsä vaan vei tilaa ja
        huomiota siltä, mikä näkymässä on olennaista. Sama asia
        sanotaan rauhassa sähkösivun läpinäkyvyysosiossa (CRO-kohta 8),
        jossa lukijalla on aikaa.

        Jos joskus lisäät tähän tekstiä, pidä se yhdessä rivissä.
      */}

      {/* Palkki kertoo, että odotus on lyhyt ja loppuu itsestään.
          Tuntematon odotus luetaan jumiutumiseksi. */}
      <div
        className="mt-7 h-[3px] w-[min(240px,70vw)] overflow-hidden rounded-full bg-line"
        role="progressbar"
        aria-label="Siirtyminen käynnissä"
      >
        <span
          className="siirtyma-palkki block h-full rounded-full bg-accent"
          style={{ animationDuration: `${kesto}ms` }}
        />
      </div>

      {/*
        OIKEA LINKKI EIKÄ PAINIKE. Jos JavaScript on hajonnut kesken,
        painike ei tee mitään ja kävijä on umpikujassa. Linkki vie
        perille selaimen omin voimin.
      */}
      <a
        ref={ohitaRef}
        href={url}
        rel="nofollow sponsored noopener"
        onClick={() => {
          siirrytty.current = true;
        }}
        className="press mt-5 font-display text-[13.5px] font-bold text-accentDark underline underline-offset-4"
      >
        Siirry heti
      </a>
    </div>,
    document.body
  );
}
