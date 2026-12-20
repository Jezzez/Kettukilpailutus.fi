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

  VIIVE ON KOKO VIDEON MITTA, JESSEN PÄÄTÖS 20.12.2026. Ensimmäinen
  versio katkaisi siirtymän 3 200 millisekuntiin, eli siihen hetkeen
  jossa lamppu syttyy, ja jätti ketun innostuneen reaktion pois.
  Jesse halusi koko videon näkyviin. Suositukseni oli lyhyempi, ja se
  perustelu on yhä voimassa: kahden sekunnin reaktio ei kerro kävijälle
  mitään uutta, mutta maksaa kaksi sekuntia juuri siinä kohdassa, jossa
  sekunti on kallein.

  MITTAA TÄMÄ. GA4:ssä on `affiliate_click`. Jos klikit pysyvät
  ennallaan mutta kumppanin konversiot laskevat, viive syö juuri niitä
  kävijöitä, jotka olivat jo päättäneet. Silloin tämä lyhennetään
  takaisin 3 200:aan tai poistetaan kokonaan. Suunta on alaspäin.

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

/*
  Videon kesto on 5,2 s. Kaksisataa millisekuntia päälle, jotta
  viimeinen ruutu ehtii näkyviin eikä siirtymä leikkaa sitä pois:
  juuri sen leikkaamisen takia tämä luku nostettiin.
*/
const SIIRTYMA_MS = 5400;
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
  const dialogiRef = useRef<HTMLDivElement>(null);

  useEffect(() => setKiinnitetty(true), []);

  /*
    KOHDISTUS ITSE NÄKYMÄÄN, EI OHITUSLINKKIIN.

    Peitto on `aria-modal`, eli ruudunlukijalle muu sivu katoaa. Jos
    kohdistus jää sen alle piiloon jääneeseen nappiin, näppäimistöllä
    liikkuva ei tiedä mitä ruudulla tapahtuu. Kohdistus säiliöön saa
    ruudunlukijan lukemaan `aria-label`in, eli kertomaan mitä on
    käynnissä.

    MIKSI EI OHITUSLINKKIIN: se on nyt `sr-only` ja tulee näkyviin
    vasta kohdistettuna. Jos siihen kohdistettaisiin heti, linkki
    välähtäisi ruudulle jokaiselle kävijälle, eli juuri se mitä
    Jesse pyysi poistamaan.
  */
  useEffect(() => {
    if (kiinnitetty) dialogiRef.current?.focus();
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
      ref={dialogiRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Siirrytään palveluntarjoajan sivulle"
      className="siirtyma-esiin theme-light fixed inset-0 z-[90] flex flex-col items-center justify-center bg-paper px-6 outline-none"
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

      {/*
        TÄSSÄ OLI ETENEMISPALKKI, JA JESSE POISTI SEN 20.12.2026.

        Palkki kertoi, että odotus on äärellinen ja loppuu itsestään.
        Se on poissa, eli näkymässä ei ole enää mitään, mikä kertoisi
        viiveen pituuden. Mainittu riski: 5,4 sekuntia ilman merkkiä
        etenemisestä voidaan lukea jumiutumiseksi, ja osa kävijöistä
        painaa "Siirry heti" juuri siksi, eli ei näe videota loppuun.

        Jos palautat sen joskus, animaation kesto on sidottava
        `kesto`-muuttujaan eikä kirjoitettava CSS:ään: liikeherkän
        kävijän siirtymä on eri mittainen, ja väärän mittainen palkki
        on pahempi kuin ei palkkia.
      */}

      {/*
        OHITUSLINKKI ON PIILOSSA MUTTA EI POISSA (Jessen päätös
        20.12.2026: "poista myös toi siirry heti nappi").

        Näkyvä linkki on poistettu. Sitä ei kuitenkaan saa poistaa
        kokonaan, ja syy on turvallisuus eikä estetiikka:

        Peitto on `fixed inset-0` ja vieritys on lukossa. Jos ajastin
        ei jostain syystä laukea, kävijällä ei ole ulospääsyä. Esc
        toimii työpöydällä, mutta puhelimessa ei ole Esc-näppäintä, ja
        selaimen takaisin-painike veisi pois koko sivustolta. Lisäksi
        näkymä on `aria-modal`: ilman yhtään kohdistettavaa elementtiä
        ruudunlukijalla liikkuvalla ei ole mitään mihin siirtyä.

        `sr-only` tarkoittaa, ettei linkkiä näe kukaan hiirellä tai
        sormella. `focus:not-sr-only` tuo sen esiin vasta kun siihen
        siirrytään Tab-näppäimellä. Näkymä on siis visuaalisesti
        tyhjä kuten pyydettiin, eikä kukaan silti jää loukkuun.

        ÄLÄ POISTA TÄTÄ. Jos joku haluaa sen pois, poistetaan silloin
        myös vierityksen lukko ja `aria-modal`, jotta ansaa ei jää.
      */}
      <a
        href={url}
        rel="nofollow sponsored noopener"
        onClick={() => {
          siirrytty.current = true;
        }}
        className="sr-only mt-5 font-display text-[13.5px] font-bold text-accentDark underline underline-offset-4 focus:not-sr-only focus:relative"
      >
        Siirry heti
      </a>
    </div>,
    document.body
  );
}
