"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft, ArrowRight, Building2, Check, ChevronDown, Flame, Home, House, Info, Leaf,
  Lock, Pencil, Plug, RefreshCw, ShieldCheck, Timer, TrendingDown, Wallet, X,
} from "lucide-react";
import type { ElectricityPlan } from "@/lib/energy";
import { trackEvent } from "@/lib/analytics";
import {
  annualCost,
  availableAt,
  rankCost,
  ASSUMED_SPOT_AVG,
  campaignMonthlyCost,
  campaignSaving,
  DWELLINGS,
  IS_EXAMPLE_DATA,
  normalAnnualCost,
  PRICE_DATE,
  SPOT_AVG_BASIS,
  SPOT_AVG_SOURCE,
  SPOT_AVG_VAT,
} from "@/lib/energy";
import PlanCard, { type PlanBadge } from "./PlanCard";
import AffiliateButton from "../AffiliateButton";
import SpotCurve from "./SpotCurve";
import SpotPriceLive from "./SpotPriceLive";
import EnergyStickyBar from "./EnergyStickyBar";
import FoxPaw from "../FoxPaw";
import TailSweep from "../fox/TailSweep";
import FoxSlot from "../fox/FoxSlot";
import FoxComputing, { useFoxComputing } from "../fox/FoxComputing";
import LoadingFacts, { IOS_EASE, IOS_FONT } from "./LoadingFacts";
import LampFox, { preloadLampFox } from "../fox/LampFox";

/**
 * Heron kolme lupausta ja niiden perustelut.
 *
 * Jokainen `why` on tarkistettavissa oleva tosiasia, ei markkinointilause.
 * Toinen kohta kertoo tarkoituksella myös poikkeuksen: määräaikaisen
 * sopimuksen purkaminen voi maksaa. Jos lukija törmää siihen vasta
 * sähköyhtiön sivulla, hän palaa takaisin tuntien tulleensa vedätetyksi —
 * ja se on menetetty palkkio sekä menetetty paluukävijä. Sanottuna se on
 * sivun uskottavin lause.
 *
 * ÄLÄ lisää tähän lupausta, jota et voi perustella yhdellä lauseella.
 */
const HERO_CLAIMS = [
  {
    icon: Plug,
    text: "Sähkö ei katkea",
    why: "Sähkö tulee kotiisi samaa verkkoa pitkin kuin ennenkin. Siirtoyhtiösi pysyy samana, ja vaihtuu vain se yhtiö, joka laskuttaa sinua myydystä sähköstä.",
  },
  {
    icon: RefreshCw,
    text: "Vanha sopimus irtisanotaan puolestasi",
    why: "Uusi yhtiö hoitaa irtisanomisen, joten vanhalle ei tarvitse soittaa.",
  },
  {
    icon: Timer,
    text: "Vie noin 5 minuuttia",
    why: "Sopimus syntyy sähköisesti, ja etämyynnissä sinulla on aina 14 vuorokauden peruutusoikeus.",
  },
] as const;

/* Latauksen kesto. Tämä on keinotekoinen viive konversiopolun
   kriittisimmässä kohdassa, joten jokainen sekunti maksaa poistumia.
   Laskettu 7 000:sta 5 000:een elokuussa 2026 ja 5 000:sta 3 000:een
   10.10.2026. Jos tätä joskus koskee, suunta on alaspäin, ei ylöspäin.

   NOSTETTU 3 000 → 4 000 → 5 500 ms 26.10.2026 Jessen pyynnöstä, jotta
   ketun video (LampFox.tsx) ehtii loppuun: lamppu syttyy noin 3,2 s
   kohdalla ja viimeinen 1,5 s on ketun innostunut reaktio. Video on
   5,2 s pitkä, joten tätä ei kannata laskea sen alle rajaamatta videota.
   Tiedostettu hinta: tämä on ainoa kohta, jossa viivettä on nostettu,
   ja jokainen lisäsekunti tässä kohdassa maksaa poistumia. Jos
   poistumat kyselyn ja tulosten välillä kasvavat (GA4: kyselyn
   valmistuminen vs. `offers_viewed`), palauta 3 000 ja rajaa video
   lyhyemmäksi. */
const RESULT_LOADING_MS = 5500;

/**
 * Sähkön koko kokemus.
 *
 * Kolme asiakaslähtöistä ratkaisua ohjaavat rakennetta:
 * 1. Laskuri on heron sisällä — työkalu ennen myyntipuhetta.
 * 2. Säästö lasketaan ensisijaisesti käyttäjän OMAAN nykyiseen sopimukseen.
 *    Vertailu listan kalleimpaan on vertailusivujen vanha temppu, jonka
 *    asiakas aistii; oma hinta tekee luvusta tarkistettavan ja rehellisen.
 * 3. "Pörssi vai kiinteä" on asiakkaan vaikein päätös, joten siihen
 *    vastataan työkalussa eikä oppaassa jossain muualla.
 */

const TYPE_TABS = [
  { key: null, label: "Kaikki" },
  { key: "spot", label: "Pörssisähkö" },
  { key: "fixed", label: "Kiinteä hinta" },
  { key: "open", label: "Toistaiseksi" },
] as const;

const DWELLING_ICONS = { kerrostalo: Building2, rivitalo: Home, omakotitalo: House, sahkolammitys: Flame } as const;

function useCountUp(target: number, duration = 700) {
  const [value, setValue] = useState(target);
  const from = useRef(target);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (reduce) { setValue(target); return; }
    /*
      PIILOTETUSSA VÄLILEHDESSÄ EI ANIMOIDA VAAN ASETETAAN LUKU SUORAAN.

      Selain pysäyttää `requestAnimationFrame`-silmukan kokonaan, kun
      välilehti ei ole näkyvissä. Ilman tätä ehtoa laskuri jää siihen
      lukuun, jossa se oli välilehden vaihtuessa: käyttäjä palaa
      välilehteen ja näkee otsikossa hinnan, jota ei ole yhdessäkään
      kortissa. Juuri se on sivun pahin virhe — koko lupaus on
      "näytämme laskutoimituksen", ja otsikkoluku, joka ei täsmää
      listaan, saa lukijan olettamaan loputkin luvut sepitetyiksi.

      Animaatio on kuitenkin sitä varten, että luvun muuttuminen
      huomataan. Piilotetussa välilehdessä sitä ei ole kukaan
      katsomassa, joten animaatiosta ei menetetä mitään.
    */
    if (typeof document !== "undefined" && document.hidden) {
      from.current = target;
      setValue(target);
      return;
    }
    const start = performance.now();
    const origin = from.current;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(origin + (target - origin) * eased);
      if (t < 1) raf = requestAnimationFrame(tick);
      else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, reduce]);

  return value;
}

export default function ElectricityExperience({
  plans,
  initialType = null,
  initialKwh = 5000,
  withHero = true,
  heading,
  intro,
}: {
  plans: ElectricityPlan[];
  initialType?: "spot" | "fixed" | "open" | null;
  initialKwh?: number;
  withHero?: boolean;
  heading?: string;
  intro?: string;
}) {
  /*
    KYSELY EDELTÄÄ TULOKSIA — MUTTA VAIN PÄÄVERTAILUSSA.

    MIKSI PORTTI: sopimuslista ilman käyttäjän lukuja on hintataulukko,
    ja hintataulukkoa selataan. Kun samat kortit näytetään vasta sen
    jälkeen kun käyttäjä on itse kertonut asuntonsa ja kulutuksensa,
    jokainen euromäärä ruudulla on HÄNEN lukunsa. Se on sama ele kuin
    suomalaisilla kilpailijoilla, ja se toimii kahdesta syystä:
    hinnat ovat henkilökohtaisia (ei enää c/kWh-abstraktio), ja
    vastaamiseen käytetty puoli minuuttia sitoo käyttäjän tulokseen —
    listaa ei enää selata vaan luetaan.

    MIKSI VAIN `withHero`: aihesivut (`/sahkosopimukset/[topic]`) ovat
    hakukoneen laskeutumissivuja, joille tullaan tarkalla kysymyksellä
    ("pörssisähkö kerrostaloon"). Ne saavat kulutuksen ja sopimustyypin
    valmiiksi propseina, eli perustiedot ovat jo tiedossa — portti
    kysyisi uudelleen jotain, minkä käyttäjä juuri kertoi hakusanallaan,
    ja veisi vastauksen pois heti latautuvalta sivulta. Siellä lista
    näkyy suoraan.

    ==================================================================
    PORTTI ON PURETTU 13.12.2026 JESSEN PÄÄTÖKSELLÄ.
    ==================================================================

    Tässä luki vuoden 2026 elokuusta asti "PORTTI ON JESSEN NIMENOMAINEN
    PÄÄTÖS, ÄLÄ PURA SITÄ". Jesse purki sen itse 13.12.2026, ja koska
    sama päätös on nyt tehty kahteen kertaan eri suuntiin, molemmat
    perustelut jäävät tähän. Jos tätä käännetään kolmannen kerran,
    argumentit ovat valmiina eikä niitä tarvitse keksiä uudelleen.

    MIKSI PORTTI OLI (16.8.2026 - 13.12.2026): kysely tuottaa
    henkilökohtaisen euroluvun, ja kuusi kysymykseen vastannutta kävijää
    klikkaa todennäköisemmin kuin kuusi listaa selannutta. Portti oli
    myös sitoutumisele: lomakkeen täyttänyt on jo investoinut.

    MIKSI PORTTI PURETTIIN: portti piti koko sopimuslistan poissa
    palvelimen palauttamasta HTML:stä, eli Googlebot ei nähnyt
    `/sahkosopimukset`-sivulta yhtään sopimusta. Se oli tiedostettu
    hinta, jota maksettiin neljä kuukautta. Lisäksi kävijä, jonka on
    täytettävä lomake ennen kuin näkee mitään, on kävijä joka voi
    poistua näkemättä yhtään hintaa.

    TIEDOSTETTU HINTA NYT: oletuskulutus on `initialKwh` eli 5 000 kWh,
    joka ei ole useimman kävijän kulutus. Ensivaikutelman euroluku on
    siis useimmille väärä siihen asti, kunnes hän koskee laskuriin.
    Tämä on hyväksytty, ja sitä lievennetään kahdella asialla:
      1. Laskuri (`fullForm`) on tuloslistan yläpuolella, ja luvut
         päivittyvät heti kun asumismuoto valitaan. Teksti "Säädä
         lukuja, tulokset päivittyvät" on siellä juuri tätä varten.
      2. Jokaisessa kortissa lukee "laskettu kulutuksellasi", joten
         luku ei esiinny absoluuttisena totuutena.

    MITEN PALAUTAT PORTIN: vaihda alla `false` takaisin arvoon
    `withHero`. Koko kyselyn koodi (`wizard`, `submitQuiz`,
    `loadingPanel`, portin takainen osio) on tallella eikä sitä ole
    poistettu juuri siksi, että tämä päätös on ehtinyt kääntyä kerran.

    Cloaking ei ole vaihtoehto kummassakaan suunnassa: sisältöä ei
    renderöidä robotille ja piiloteta kävijältä.
  */
  /* `boolean`-tyyppi tarkoituksella, ei literaali `false`: ilman sitä
     TypeScript kaventaisi kaikki `gated`-haarat kuolleiksi ja portin
     palauttaminen näyttäisi isommalta muutokselta kuin se on. */
  const gated: boolean = false;
  const [step, setStep] = useState(1);
  /*
    ASUMISMUODON VALINTA VIE SUORAAN KYSYMYKSEEN 2.

    Vain ensimmäinen kysymys toimii näin. Muissa vaiheissa edetään
    "Jatka"-napilla kuten ennenkin.

    MIKSI JUURI TÄMÄ KYSYMYS: se on ainoa, jossa vaihtoehdot ovat
    toisensa poissulkevia ja valinta on lopullinen heti — kerrostalo tai
    omakotitalo, ei mitään harkittavaa jälkikäteen. Kysymyksissä 3 ja 4
    käyttäjä voi hyvinkin epäröidä vastaustaan, ja silloin ruudun
    vaihtuminen alta veisi häneltä mahdollisuuden muuttaa mieltään ennen
    etenemistä. Kysymys 2 on tekstikenttä, jossa automaattinen siirtymä
    ei ole edes mahdollinen.

    MIKSI TUOTON KANNALTA: ensimmäinen napinpainallus on koko kyselyn
    kriittisin. Siinä kohtaa käyttäjä ei ole vielä sitoutunut mihinkään,
    ja jokainen ylimääräinen ele ennen ensimmäistä edistymisen tunnetta
    on tilaisuus poistua. Kun ruutu vaihtuu heti, hän on jo matkalla.

    VIIVE ON TARKOITUKSELLINEN, EI VIRHE. Tässä oli aiemmin kommentti,
    joka perusteli miksi automaattista siirtymää EI tehdä: iäkkäälle
    käyttäjälle itsestään vaihtuva ruutu on hetki, jolloin hän ei tiedä
    mitä äsken tapahtui. Perustelu ei ollut väärä, ja siksi valinta ehtii
    näkyä rastina ennen siirtymää. 260 ms riittää siihen, että silmä
    rekisteröi rastin, mutta on liian lyhyt tuntuakseen odottamiselta.
  */
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resultTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
    if (resultTimer.current) clearTimeout(resultTimer.current);
  }, []);

  /*
    JOKAINEN VAIHE ALKAA KYSELYN YLAREUNASTA.

    Ilman tata puhelin jai siihen kohtaan sivua, jossa "Jatka"-nappi oli:
    uusi kysymys vaihtui ruudun ylapuolelle ja kayttaja katsoi keskelta
    alkavaa vaihtoehtolistaa tietamatta mihin oli vastaamassa. Kysymys on
    ruudun tarkein teksti, joten sen on oltava nakyvissa silla sekunnilla
    kun se vaihtuu.

    Vieritys ajetaan jokaisella vaiheen muutoksella, myos taaksepain, jotta
    liike on aina sama eika kayttajan tarvitse arvata milloin sivu hyppaa.
    Ensimmaisella renderoinnilla sita EI ajeta: silloin se repisi kavijan
    pois herosta heti sivun auettua.

    `reduce` kunnioittaa jarjestelman "vahenna liiketta" -asetusta.
  */
  const quizTopRef = useRef<HTMLDivElement>(null);
  /** Työpöydän latauspaneeli. Vieritetään kokonaan näkyviin latauksen
   *  alkaessa: lampun syttyminen on paneelin yläosassa, ja kiinteä
   *  yläpalkki peitti sen juuri sillä hetkellä, kun se on koko
   *  latauksen huipennus. */
  const loadingPanelRef = useRef<HTMLDivElement>(null);
  /*
    VIERITYS SIDOTAAN VAIHEEN MUUTOKSEEN, EI "ONKO KOMPONENTTI JO NOUSSUT".

    Tässä oli `quizMounted`-lippu, joka ohitti ensimmäisen ajon. Se on
    oikea ajatus mutta rikki `reactStrictMode`in alla (next.config.mjs):
    kehityksessä React ajaa jokaisen efektin kahdesti heti noustessa.
    Ensimmäinen ajo asetti lipun ja palasi, TOINEN ajo näki lipun jo
    päällä ja vieritti kyselyyn — eli sivu hyppäsi heron ohi joka kerta
    kun `/sahkosopimukset` avattiin. Oire näkyi vain devissä, ja siksi
    se selitettiin väärin linkin ankkuriksi.

    Edellinen vaihe muistetaan nyt arvona. StrictModen molemmilla ajoilla
    `step` on sama kuin `prevStep`, joten kumpikaan ei vieritä. Vasta
    aito vaiheen vaihto tuottaa eron, ja vain silloin liikutaan.
  */
  const prevStep = useRef(step);
  const [submitted, setSubmitted] = useState(false);
  const [loadingResults, setLoadingResults] = useState(false);
  /** Hetki heti latauksen jälkeen, jolloin kortit tulevat porrastetusti.
   *  Vain silloin: suodattimen vaihdossa porrastus hidastaisi listaa. */
  const [revealing, setRevealing] = useState(false);
  const showResults = !gated || submitted;

  /*
    MOBIILIN LATAUSNÄKYMÄ PIIRRETÄÄN `document.body`:yn, ja siksi se
    tarvitsee tiedon siitä, ollaanko jo selaimessa. Portaali on tässä
    pakko, ei tyylivalinta: näkymä on `position: fixed`, ja laskuri
    istuu `Reveal`-kääreen sisällä, joka animoi `transform`ia. Mikä
    tahansa `transform` esivanhemmassa tekee siitä sisältävän lohkon myös
    kiinteästi asemoiduille lapsille, jolloin "koko ruutu" tarkoittaisikin
    laskurikortin kokoa.
  */
  const [portalReady, setPortalReady] = useState(false);
  useEffect(() => setPortalReady(true), []);
  const quizStartedRef = useRef(false);
  const quizCompletedRef = useRef(false);
  const offersViewedRef = useRef(false);

  const markQuizStarted = useCallback(() => {
    if (!gated || quizStartedRef.current) return;
    quizStartedRef.current = true;
    trackEvent("quiz_start", { category: "electricity" });
  }, [gated]);

  const markQuizCompleted = useCallback(() => {
    if (!gated || quizCompletedRef.current) return;
    quizCompletedRef.current = true;
    trackEvent("quiz_complete", { category: "electricity" });
  }, [gated]);

  /** Tosi vasta kun tämän vaiheen "Jatka"-nappia on painettu vastaamatta.
   *  Nollataan vaiheen vaihtuessa, ks. `stepBlocker`. */
  const [triedNext, setTriedNext] = useState(false);
  const [kwh, setKwh] = useState(initialKwh);
  /** Tosi heti kun kulutus on kirjoitettu käsin — ks. `kwhBlockEl`. */
  const [kwhTouched, setKwhTouched] = useState(false);
  /*
    ASUMISMUOTO ON AINA TYHJÄ ALUSSA (Jessen päätös 21.12.2026).

    Tässä oli aiemmin valmiiksi valittuna se asumismuoto, jonka
    kulutus vastasi `initialKwh`-oletusta. Valmiiksi täytetty
    ensimmäinen kenttä tekee laskurista muodollisuuden: kävijä näkee
    euroluvun, joka ei ole hänen omansa, eikä hänellä ole syytä
    koskea mihinkään.

    Nyt valinta on pakko tehdä, ja vasta se avaa sopimuslistan
    (ks. `nayta`). Tuloslistan luku on siis aina kävijän omalla
    kulutuksella laskettu.
  */
  const [dwelling, setDwelling] = useState<string | null>(null);

  /*
    ONKO SOPIMUSLISTA PALJASTETTU.

    Jessen pyyntö 21.12.2026: laskurin alle oranssi nappi "Näytä
    sopimukset", ja sitä ennen listaa ei näytetä. Nappi on harmaa
    kunnes asumismuoto on valittu.

    LISTA ON SILTI AINA SIVUN HTML:SSÄ. Tämä on koko ratkaisun ydin
    ja syy siihen, miksi tässä on `hidden`-luokka eikä ehtolause.
    13.12.2026 purettiin kyselyportti nimenomaan siksi, että portin
    takana oleva sisältö ei ollut HTML:ssä eikä Googlebot nähnyt
    `/sahkosopimukset`-sivulta yhtään sopimusta. Jos muutat tämän
    muotoon `{nayta && ...}`, teet saman virheen uudelleen.

    Avattavan lohkon takana oleva sisältö on hakukoneelle sallittua
    ja tavallista; kielletty tapa olisi näyttää robotille eri
    sisältöä kuin kävijälle. Tässä HTML on sama molemmille, ja
    kävijä saa listan näkyviin yhdellä painalluksella.
  */
  const [nayta, setNayta] = useState(false);
  /** Pyyntö vierittää tuloksiin. Nollataan heti vierityksen jälkeen,
   *  jotta kulutuksen säätäminen ei vieritä sivua uudelleen. */
  const [vierita, setVierita] = useState(false);
  const [type, setType] = useState<"spot" | "fixed" | "open" | null>(initialType);
  const [greenOnly, setGreenOnly] = useState(false);

  /*
    KUUSI KORTTIA HETI, LOPUT NAPIN TAKAA.

    Kaikki 21 korttia kerralla teki mobiilisivusta noin 30 ruudullista.
    Kukaan ei vertaile kahtakymmentä sähkösopimusta — käytännössä valinta
    tehdään kärjestä, ja loppupää on siellä vain todistamassa, ettei listaa
    ole karsittu. Kuusi korttia riittää siihen, että valinta tuntuu
    valinnalta eikä yhden vaihtoehdon esittelyltä.

    Loput EI piiloteta pysyvästi vaan yhden napin taakse, ja napissa lukee
    montako on jäljellä. Se on koko ero: kävijä näkee että lista jatkuu ja
    voi tarkistaa sen itse. Piilotettu loppupää ilman lukumäärää lukisi
    karsituksi listaksi, ja karsitulta vertailulta ei kysytä neuvoa.

    Tila ei palaudu suodatinta vaihdettaessa. Kerran auki avattu lista,
    joka sulkeutuu itsestään käyttäjän toisen valinnan takia, luetaan
    virheeksi.
  */
  const NAYTA_ALUKSI = 6;
  const [naytaKaikki, setNaytaKaikki] = useState(false);

  // Nykyinen sopimus (vapaaehtoinen) — tekee säästöluvusta todellisen
  const [showCurrent, setShowCurrent] = useState(false);
  const [curPrice, setCurPrice] = useState<string>("");
  const [curBasic, setCurBasic] = useState<string>("");

  /**
   * Suosittelija on oletuksena kiinni. Se ratkaisee asiakkaan vaikeimman
   * päätöksen, mutta suljettuna se ei ole enää kolmas päätös hintojen ja
   * käyttäjän välissä. Auki yhdellä klikillä sille, joka epäröi.
   */
  /** Mikä heron lupauksista on auki. Ks. perustelu HERO_CLAIMS-listan yllä. */
  const [openClaim, setOpenClaim] = useState<number | null>(null);
  const [showAdvisor, setShowAdvisor] = useState(false);

  /*
    YKSI KYSYMYS KAHDEN SIJASTA.

    Aiemmin sopimustyyppi pääteltiin kahdesta kysymyksestä: "voitko
    ajoittaa kulutusta halvoille tunneille" ja "kumpi on tärkeämpää".
    Molemmat olettavat, että vastaaja tietää mitä pörssisähkö on ja
    miksi tunnin ajoituksella olisi väliä. Kohderyhmän vanhin pää ei
    tiedä, ja tuntematon kysymys ei jää väliin vaan pysäyttää koko
    kyselyn — vastaamatta jättäminen tuntuu virheeltä.

    Nyt kysytään yksi asia, jonka jokainen osaa vastata omasta
    elämästään: haluatko tietää laskun etukäteen vai haluatko halvimman.
    Sähkötermi ei esiinny kysymyksessä lainkaan, vaan vasta vastauksen
    perusteluna. "En osaa sanoa" on tarkoituksella oikea vastaus, koska
    arvattu vastaus rajaisi listan väärin.
  */
  const [pricePref, setPricePref] = useState<"steady" | "cheapest" | "unsure" | null>(null);

  const reduce = useReducedMotion();

  useEffect(() => {
    if (prevStep.current === step) return;
    prevStep.current = step;
    if (!gated || submitted) return;
    quizTopRef.current?.scrollIntoView({
      behavior: reduce ? "auto" : "smooth",
      block: "start",
    });
  }, [step, gated, submitted, reduce]);

  /* Ketun video välimuistiin heti kun kysely on aloitettu, ks.
     `preloadLampFox`. Myös mobiilissa: video on siellä latausruudun
     keskipiste, ja ilman esilatausta se ei ehtisi 5,5 sekunnissa. */
  useEffect(() => {
    if (!gated || step < 2) return;
    preloadLampFox();
  }, [gated, step]);

  useEffect(() => {
    if (!loadingResults) return;
    /* Vain työpöydällä: mobiilissa lataus on koko ruudun näkymä. */
    if (typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches) {
      loadingPanelRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    }
  }, [loadingResults, reduce]);

  /* Uusi vaihe alkaa aina puhtaalta pöydältä: edellisen vaiheen
     estoteksti ei saa seurata mukana seuraavaan kysymykseen. */
  useEffect(() => setTriedNext(false), [step]);

  /*
    YKSI KENTTÄ, KAKSI ERI LUKUA — JA SIKSI TULKINTA NÄYTETÄÄN AUKI.

    Laskussa lukeva hinta on eri asia riippuen sopimuksesta:
    kiinteässä se on koko energian hinta (esim. 8,90 c/kWh), pörssissä
    vain marginaali (esim. 0,49 c/kWh), jonka päälle tulee pörssin
    hinta. Sama luku samassa kentässä siis tarkoittaa kahta eri asiaa.

    Emme kysy kumpi se on, koska se olisi kyselyyn kuudes kysymys —
    ja juuri tässä kohdassa kysely on jo pisimmillään. Sen sijaan luku
    tulkitaan suuruudesta: Suomessa pörssimarginaalit ovat 0,2–1,5
    c/kWh ja kiinteät energiahinnat 4–15 c/kWh. Väliin jää tyhjä
    kaista, joten 3 c/kWh erottaa ne luotettavasti.

    TULKINTA EI SAA JÄÄDÄ PIILOON. Jos arvaisimme väärin, säästöluku
    olisi väärin — ja säästöluku on koko sivun ainoa ostoperuste.
    Siksi kenttien alla luetaan ääneen mitä oletimme ja mihin lukuun
    se johtaa, jolloin käyttäjä näkee virheen itse sekunnissa.
  */
  const MARGIN_MAX = 3;

  const curEnergy = useMemo(() => {
    const raw = parseFloat(curPrice.replace(",", "."));
    if (!raw || raw <= 0) return null;
    const isMargin = raw < MARGIN_MAX;
    return { raw, isMargin, price: isMargin ? raw + ASSUMED_SPOT_AVG : raw };
  }, [curPrice]);

  const currentAnnual = useMemo(() => {
    if (!curEnergy) return null;
    const b = parseFloat(curBasic.replace(",", ".")) || 0;
    return b * 12 + (curEnergy.price * kwh) / 100;
  }, [curEnergy, curBasic, kwh]);

  /*
    VERTAILUPERUSTE ON ENSI KUUN HINTA. JÄRJESTYS ON ENSIMMÄINEN VUOSI.

    MIKSI JUURI NÄIN PÄIN, KAHDELLA ERI SYYLLÄ.

    Kävijä kirjoittaa laskustaan kaksi lukua: perusmaksun ja marginaalin,
    jotka ovat voimassa NYT. Se on hänen ainoa vertailukohtansa. Jos
    vastaamme siihen lukuun ensimmäisen vuoden keskiarvolla, vertaamme
    kahta eri aikaikkunaa keskenään, ja vastaus on väärä molempiin
    suuntiin. Konkreettinen tapaus: kävijä maksaa 0 €/kk ja 0,89 c/kWh,
    Cheap Energy antaa juuri nyt 0,39 c/kWh ilman perusmaksua, eli me
    olemme selvästi halvempia — ja sivu silti ilmoitti, ettei mitään
    halvempaa löydy, koska Cheapin vuosikeskiarvo sisälsi kampanjan
    jälkeisen hinnan. Se on pahin mahdollinen virhe: se hylkää oikean
    suosituksen ja menettää klikin, joka oli jo ansaittu.

    Sivu vastaa siis kysymykseen, jonka kävijä oikeasti esitti: mitä
    laskussani lukee ensi kuussa, ja onko teillä sitä halvempaa. Näkyvät
    kuukausihinnat, "Ketun valinta", säästöluku, hintapalkit ja "älä
    vaihda" -verdikti lasketaan kaikki tästä yhdestä luvusta, jolloin
    kummallakin puolella vertailua on sama aikaikkuna.

    JÄRJESTYS RIIPPUU SOPIMUSTYYPISTÄ, ks. `jarjestysHinta` ja `rankCost`
    (lib/energy.ts): pörssisopimukset tämän hetken hinnalla eli juuri
    tällä luvulla, kiinteät 24 kuukauden keskihinnalla.

    TIETOINEN SEURAUS: pörssin kärkeen nousee lyhyin kampanja, vaikka se
    olisi kampanjan jälkeen kallis. Kortin "sitten X €/kk" on ainoa rivi,
    joka kertoo sen kävijälle, eikä sitä saa poistaa. Kiinteillä kortti
    näyttää "Y € / 2 vuotta", joka on niiden järjestysperuste.
  */
  const vertailuhinta = useCallback(
    (p: ElectricityPlan) => campaignMonthlyCost(p, kwh) * 12,
    [kwh]
  );

  /** Listan järjestysperuste €/kk: pörssi nykyhinnalla, kiinteä
   *  24 kuukauden keskihinnalla. Ks. `rankCost`. */
  const jarjestysHinta = useCallback(
    (p: ElectricityPlan) => rankCost(p, kwh),
    [kwh]
  );

  /*
    VAIN SOPIMUKSET, JOTKA KÄVIJÄ VOI OIKEASTI TEHDÄ.

    Osa kiinteistä sopimuksista myydään vain alle 7 000 tai 10 000 kWh
    kohteisiin. Ennen raja luki vain kortin miinuksissa, ja
    sähkölämmitteisen talon kävijälle tarjottiin sopimusta, jonka yhtiö
    hylkää. Siitä ei tule palkkiota, ja kävijä oppii, ettei listan
    kärkeen voi luottaa. Suodatus tehdään ennen kaikkea muuta, jotta myös
    "älä vaihda" -päätös ja halvin-vertailu katsovat vain saatavilla
    olevia sopimuksia.
  */
  const saatavilla = useMemo(
    () => plans.filter((p) => availableAt(p, kwh)),
    [plans, kwh]
  );

  /*
    KETUN VALINTA — KAKSI SÄÄNTÖÄ, TÄSSÄ JÄRJESTYKSESSÄ.

    1. EHDOKKAAKSI PÄÄSEE VAIN SOPIMUS, JOKA VOITTAA ASIAKKAAN HINNAN
       JUURI NYT. Jos kävijä maksaa 0 € perusmaksua ja 0,89 c/kWh
       marginaalia, Kettu ei saa ehdottaa mitään, mikä on tänään
       kalliimpaa. Kävijä vertaa suositusta siihen lukuun, jonka hän
       juuri itse kirjoitti, ja jos suositus häviää sille, koko sivu
       menettää uskottavuutensa yhdessä sekunnissa.

    2. EHDOKKAISTA VALITAAN HALVIN LISTAN JÄRJESTYSPERUSTEELLA
       (`rankCost`): pörssi nykyhinnalla, kiinteä 24 kk:n hinnalla.
       Valinta on siis aina ensimmäinen niistä korteista, jotka voittavat
       kävijän hinnan.

    Painokertoimia ei ole. Molemmat säännöt voi tarkistaa korttien omista
    luvuista, ja se on tämän sivun ainoa kilpailuetu.

    Jos kävijä ei ole kertonut omaa hintaansa, sääntö 1 ei voi rajata
    mitään, ja tassu menee halvimpaan ensi kuun hintaan.

    HUOM: kun kävijä on antanut oman hintansa, tassu on ensimmäinen
    sääntö 1:n läpäisevä kortti eikä välttämättä listan halvin. Siksi
    valinta nostetaan listan kärkeen, ks. `naytettavat`.
  */

  const filtered = useMemo(
    () =>
      saatavilla
        .filter((p) => (type ? p.type === type : true))
        .filter((p) => (greenOnly ? p.green : true))
        .sort((a, b) => jarjestysHinta(a) - jarjestysHinta(b)),
    [saatavilla, type, greenOnly, jarjestysHinta]
  );

  const cheapestCost = useMemo(
    () => Math.min(...saatavilla.map((p) => vertailuhinta(p))),
    [saatavilla, vertailuhinta]
  );

  /** Koko aineiston halvin ensi kuun hinnalla, suodattimista riippumatta.
   *  Nimetty luku "älä vaihda" -laatikkoon: nimetön vertailuluku on
   *  tarkistamaton väite, nimetty on listasta tarkistettavissa sekunnissa. */
  const cheapestNowPlan = useMemo(() => {
    if (saatavilla.length === 0) return null;
    return [...saatavilla].sort((a, b) => vertailuhinta(a) - vertailuhinta(b))[0];
  }, [saatavilla, vertailuhinta]);

  const maxShown = Math.max(...filtered.map((p) => vertailuhinta(p)), 1);

  /** Halvin ensi kuun hinta NÄKYVISSÄ OLEVISTA korteista. Korttien
   *  hintapalkki ja "+X € / kk vertailun edullisimpaan" lasketaan tästä.
   *
   *  Ei `cheapestCost`, joka katsoo koko aineistoa suodattimista
   *  välittämättä. Suodattimen päällä vertailukohta olisi silloin
   *  sopimus, jota ruudulla ei näy: kahdessa vierekkäisessä 56 €/kk
   *  kortissa luki "+24,85 € / kk vertailun edullisimpaan", vaikka ero
   *  saman listan ylimpään korttiin on 20 senttiä. Lukija ei voi
   *  tarkistaa lukua listasta, ja tarkistuskelvoton luku vertailusivulla
   *  maksaa enemmän kuin luvun puuttuminen.
   *
   *  `cheapestCost` jää "älä vaihda" -päätökseen, jossa koko aineisto on
   *  oikea peruste: sitä ei saa sanoa vain siksi, että kävijä on
   *  suodattanut halvimmat pois. */
  const halvinNakyva =
    filtered.length > 0 ? Math.min(...filtered.map((p) => vertailuhinta(p))) : cheapestCost;

  /** Halvin näkyvissä oleva sopimus — sekä Ketun suositus, korttien
   *  "Edullisin"-merkki että mobiilin tulospalkki osoittavat tähän.
   *
   *  `cheapestCost` (koko aineiston halvin) jää erikseen: "älä vaihda"
   *  saa sanoa vain, jos asiakkaan sopimus voittaa KAIKKI sopimukset,
   *  ei vain sattumalta valittua tyyppiä.
   *
   *  Tästä poistettiin `bestVisibleCost` ja `headlinePlan`. Molemmat
   *  palvelivat vain tulososan otsikkolaatikkoa ("Ketun löytö sinun
   *  luvuillasi"), joka on poistettu — ks. perustelu suosituspaneelin
   *  yläpuolelta. */
  const cheapestPlan = useMemo(() => {
    if (filtered.length === 0) return null;

    /* Sääntö 1 — ehdokkaaksi pääsee vain sopimus, joka on asiakkaan
       nykyistä halvempi ENSI KUUSSA. Molemmat luvut ovat siis samasta
       aikaikkunasta: hänen laskunsa nyt ja sopimuksen hinta nyt. */
    const ehdokkaat =
      currentAnnual === null
        ? filtered
        : filtered.filter((p) => vertailuhinta(p) < currentAnnual);

    /* Sääntö 2 — ehdokkaista halvin listan järjestysperusteella
       (`rankCost`). Pörssisopimuksilla se on ensi kuun hinta, kiinteillä
       24 kuukauden keskihinta.

       Alla oleva perustelu on ajalta, jolloin pörssisopimuksetkin
       arvioitiin vuoden tai kahden hinnalla. Jesse päätti 25.10.2026, että
       pörssi arvioidaan nykyhinnalla. Perustelu jää tähän, jotta päätöksen
       hinta on näkyvissä seuraavalle lukijalle.
       Syy: sääntö 1 takaa jo, ettei ehdokas ole nykyistä kalliimpi ensi
       kuussa, joten ensi kuun hinnalla valitseminen ei enää suojaa
       mitään — se vain nostaisi esiin lyhimmän kampanjan. Käytännössä
       se valitsisi Aalto Luotsin (31,62 €/kk nyt, 47,19 €/kk viidennestä
       kuukaudesta), vaikka listan ykkönen Nordic Green Ilmasto maksaa
       ensimmäisenä vuonna 89 € vähemmän. Syöttihinnan suosittelu on
       tälle sivustolle kalliimpi virhe kuin muutaman euron ero
       otsikkoluvussa: palkkio maksetaan sopimuksesta, ja peruttu
       sopimus vie palkkion mukanaan. Samasta syystä jakso on kaksi
       vuotta eikä yksi: vuoden mittainen ilmainen perusmaksu oli
       muuten sama syötti pidemmällä siimalla.

       Järjestys tehdään uudelleen näkyviin, jotta sääntö ei ole
       riippuvainen siitä mitä ylempänä sattuu tapahtumaan. */
    if (ehdokkaat.length > 0) {
      return [...ehdokkaat].sort((a, b) => jarjestysHinta(a) - jarjestysHinta(b))[0];
    }

    /* Yksikään tämän tyypin sopimus ei voita asiakkaan hintaa. `alreadyGood`
       katsoo koko aineistoa ja tämä lista on tyypillä rajattu, joten tähän
       päädytään myös silloin kun jokin toisen tyypin sopimus olisi
       halvempi. Fallbackina listan ensimmäinen, samalla säännöllä kuin
       yllä. */
    return [...filtered].sort((a, b) => jarjestysHinta(a) - jarjestysHinta(b))[0];
  }, [filtered, currentAnnual, vertailuhinta, jarjestysHinta]);

  const cheapestId = filtered.length > 1 ? cheapestPlan!.id : null;

  /* Ketun valinta näytetään aina ensimmäisenä. */
  const naytettavat = useMemo(() => {
    if (!cheapestPlan) return filtered;
    return [cheapestPlan, ...filtered.filter((p) => p.id !== cheapestPlan.id)];
  }, [filtered, cheapestPlan]);

  /** Ankkuri, jonka ohittaminen näyttää mobiilin tulospalkin. */
  const resultsRef = useRef<HTMLDivElement>(null);
  /** Tulososion yläreuna — tänne vieritetään heti kun kysely on täytetty. */
  const resultsTopRef = useRef<HTMLElement>(null);

  /*
    VIERITYS TULOKSIIN TEHDÄÄN EFEKTISSÄ, EI KLIKKIKÄSITTELIJÄSSÄ.

    Klikin hetkellä tulososiota ei ole vielä DOM:issa, joten
    `scrollIntoView` osuisi tyhjään. Efekti ajetaan vasta kun React on
    kirjoittanut osion sivulle.

    EI `requestAnimationFrame`-kääreitä. Selain pysäyttää rAF:n
    kokonaan, kun välilehti ei ole näkyvissä, ja jäädyttää sen myös
    taustalle jääneissä välilehdissä. Silloin kääreen sisällä oleva
    vieritys ei tapahtuisi koskaan, ja käyttäjä palaisi välilehdelle
    tilanteeseen, jossa hän on juuri painanut "Näytä sopimukset" mutta
    ruudulla on yhä lomake — eli näyttää siltä, ettei nappi toiminut.
    Efekti ajetaan DOM-muutosten jälkeen, joten kohde on jo mitattavissa
    ilman ylimääräistä ruutupäivitystä.
  */
  useEffect(() => {
    if (!submitted) return;
    resultsTopRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }, [submitted, reduce]);

  useEffect(() => {
    if (!showResults || offersViewedRef.current) return;

    const resultsElement = resultsTopRef.current;
    if (!resultsElement) return;

    const recordOffersViewed = () => {
      if (offersViewedRef.current) return;
      offersViewedRef.current = true;
      trackEvent("offers_viewed", {
        category: "electricity",
        offer_count: filtered.length,
      });
    };

    if (typeof IntersectionObserver === "undefined") {
      recordOffersViewed();
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          recordOffersViewed();
          observer.disconnect();
        }
      },
      { threshold: 0.05 }
    );

    observer.observe(resultsElement);
    return () => observer.disconnect();
  }, [showResults, filtered.length]);

  /*
    "Kettu laskee" -tila. Laukeaa aina kun jokin laskennan lähtöarvo
    muuttuu: kulutus, sopimustyyppi tai vihreä suodatin.
    Ilman tätä hinnat vain vaihtuvat, eikä käyttäjä näe että työtä
    tehtiin — ja koko sloganin lupaus ("Kettu kilpailuttaa puolestasi")
    jää käyttöliittymässä lunastamatta. Ks. FoxComputing.tsx.
  */
  const computing = useFoxComputing(`${kwh}|${type}|${greenOnly}`);

  /*
    KETUN SUOSITUS = YKSI NIMETTY SOPIMUS.

    Kyselyn jälkeen ruudulla on kuusi korttia, ja kuusi vaihtoehtoa on
    juuri se määrä, jossa päätös lykkääntyy. Vertailusivun tuotto syntyy
    vasta klikistä, joten listan yläpuolella pitää olla yksi vastaus
    kysymykseen "no mikä minun pitäisi ottaa".

    SUOSITUS ON AINA HALVIN ENSI KUUSSA — EI PAINOTETTU VALINTA.

    Tässä suositeltiin aiemmin Ketun valintaa (ensimmäinen vuosi 50 % ·
    kampanjan jälkeinen hinta 50 %). Se tarkoitti, että sivun ylälaidassa
    oli kaksi laatikkoa peräkkäin: toinen nimesi halvimman, toinen
    suositteli usein jotakin muuta. Kävijä joutui lukemaan perustelun
    ymmärtääkseen, miksi hänelle suositellaan kalliimpaa — ja jokainen
    tällainen sekunti on pois "Tee sopimus" -napista. Pahempaa: se on
    juuri se kuvio, jonka epäluuloinen lukija tulkitsee palkkion
    ohjaamaksi, ja epäilty vertailu menettää klikin lisäksi paluukäynnin.

    Nyt vastaus on yksi ja tarkistettavissa sekunnissa: Kettu suosittelee
    sitä sopimusta, joka on hänen kulutuksellaan halvin. Väite, jonka voi
    tarkistaa listan ensimmäisestä kortista, ei vaadi luottamusta
    lainkaan — ja se on tällä sivustolla arvokkaampaa kuin hienompi kaava.

    Sama sopimus saa korteissa kultaisen "Ketun valinta" -merkin, ja
    mobiilin tulospalkki vie samaan. Koko sivu antaa siis yhden vastauksen.
  */
  const recommendedPlan = cheapestPlan;

  /*
    LISTA ON PUHTAASSA HINTAJÄRJESTYKSESSÄ — EI NOSTOJA.

    Ketun valinta nostettiin ennen aina toiseksi kortiksi, koska se
    laskettiin eri kaavalla kuin järjestys ja saattoi muuten pudota
    kohtaan, jota mobiilikävijä ei näe koskaan. Nyt merkki on halvimmalla
    eli listan ensimmäisellä kortilla, joten nostettavaa ei ole.

    Se on myös parempi näin: siirretty kortti on aina selittämätön hyppy
    järjestyksessä, ja järjestys on ainoa asia, jonka kävijä voi tarkistaa
    korttien omista luvuista. Kun mikään ei ole siirretty, sen voi tarkistaa
    ilman selitystä.
  */
  /*
    VAHVUUSLAUSE MERKITTÖMILLE KORTEILLE.

    Kaksi korttia kuudesta saa merkin (Edullisin, Ketun valinta). Lopuilla
    merkkipalkin vasen puoli jäi tyhjäksi, ja tyhjä palkki luki keskeneräiseltä
    — sitä pahemmin, mitä alemmas listassa mentiin. Sivun alkuperäinen vika
    oli juuri se, että kortit näyttivät tuhannelta samalta kortilta; merkitön
    kortti on niistä kaikkein anonyymein.

    Lause LASKETAAN, ei kirjoiteta käsin. Jokainen kortti saa sen tiedon,
    jossa se on koko suodatetun listan ainoa kärki:

      · pienin perusmaksu    · pienin marginaali (vain pörssisopimukset)
      · pisin hintatakuu

    "Ainoa kärki" tarkoittaa tässä aidosti ainoaa: jos kaksi sopimusta on
    tasan samassa luvussa, kumpikaan ei saa lausetta. Tasapelissä annettu
    "pienin perusmaksu" olisi kirjaimellisesti valhe, ja tällä sivustolla
    yksi kiinni jäänyt väite maksaa kaikkien muidenkin lukujen uskottavuuden.

    Kärki lasketaan koko suodatetusta listasta eikä näkyvistä kuudesta.
    Muuten lause vaihtuisi sillä sekunnilla, kun käyttäjä painaa "Näytä
    loput" — ja liikkuva väite näyttää siltä, että sitä sovitellaan.

    Loput saavat varalauseen (ero halvimpaan, ks. kutsukohta). Se on
    tarkoituksella pieni luku eikä varoitus: 45 euron kuukausilaskussa
    +0,70 € ei ole syy hylätä yhtiötä, jonka kävijä muuten haluaisi. Ilman
    lukua hän joutuisi arvaamaan eron ja arvaus on aina liioitteleva.
  */
  const vahvuudet = useMemo(() => {
    const nimet = new Map<string, string>();

    /** Ainoan kärjen id, tai null jos kärkeä ei ole tai siitä on tasapeli. */
    const ainoaKarki = (
      joukko: ElectricityPlan[],
      arvo: (p: ElectricityPlan) => number | null,
      suunta: "min" | "max"
    ): string | null => {
      const kelpaavat = joukko.filter((p) => arvo(p) !== null);
      if (kelpaavat.length < 2) return null;
      const luvut = kelpaavat.map((p) => arvo(p) as number);
      const karki = suunta === "min" ? Math.min(...luvut) : Math.max(...luvut);
      const voittajat = kelpaavat.filter((p) => arvo(p) === karki);
      return voittajat.length === 1 ? voittajat[0].id : null;
    };

    const aseta = (id: string | null, teksti: string) => {
      if (id && !nimet.has(id)) nimet.set(id, teksti);
    };

    aseta(
      ainoaKarki(filtered, (p) => p.basicFee, "min"),
      "Pienin perusmaksu"
    );
    aseta(
      ainoaKarki(
        filtered.filter((p) => p.type === "spot"),
        (p) => p.spotMargin,
        "min"
      ),
      "Pienin marginaali"
    );
    aseta(
      ainoaKarki(filtered, (p) => p.fixedTermMonths, "max"),
      "Pisin hintatakuu"
    );

    return nimet;
  }, [filtered]);

  /*
    "MIKSI JUURI TÄMÄ?" — NELJÄ PERUSTELUA, KAIKKI LASKETTUJA.

    Suositus vastasi tähän asti kysymykseen "mikä", muttei kysymykseen
    "miksi". Juuri se kysymys on viimeinen este ennen "Tee sopimus"
    -nappia: kävijä ei epäröi hintaa vaan sitä, onko valinta tehty
    hänen puolestaan oikein perustein. Neljä rastia vastaa siihen
    nopeammin kuin kappale tekstiä, koska luettelon voi silmäillä.

    JOKAINEN RIVI LUETAAN DATASTA, EI KIRJOITETA KÄSIN. Kiinteä lista
    ("halvin", "ei määräaikaisuutta", "hyvät arviot") olisi väärässä
    joka kerta kun suositus on jokin muu kuin halvin tai kun sopimus
    on määräaikainen — ja väärä perustelu maksaa enemmän kuin puuttuva.
    Siksi määräaikainen sopimus kertoo määräajan pituuden eikä piilota
    sitä, ja arvio näytetään lukuna eikä sanana "hyvät".
  */
  const recommendedReasons = recommendedPlan
    ? [
        /* Perustelun on kuvattava TÄSMÄLLEEN se laskutoimitus, joka
           valinnan teki. Jos asiakas on antanut oman hintansa, valinta
           tehtiin rajatusta joukosta (vain hänet jo nyt voittavat), eikä
           tämä siis välttämättä ole koko listan halvin.
           Sen sanominen ääneen on halvempaa kuin se, että lukija laskee
           korteista perässä ja huomaa väitteen ontuvan. */
        (recommendedPlan.type === "fixed"
          ? "Halvin kahden vuoden aikana"
          : "Halvin hinta juuri nyt") +
          (currentAnnual === null ? "" : " niistä, jotka voittavat hintasi jo ensi kuussa"),
        recommendedPlan.fixedTermMonths
          ? `Hinta lukossa ${recommendedPlan.fixedTermMonths} kk`
          : "Ei määräaikaisuutta",
        /* Neljäs rivi oli asiakasarvio. Arvioita ei ole enää olemassa,
           joten tilalla on tieto, joka on: joko kampanjaetu euroina tai
           — jos kampanjaa ei ole — se että hinta ei nouse vuoden
           jälkeen. Kampanjahinnan takaa paljastuva korkeampi normaali-
           hinta on tämän alan yleisin pettymys, joten se kerrotaan tässä
           eikä vasta laskussa. */
        recommendedPlan.campaign
          ? `Kampanjaetu ${Math.round(
              campaignSaving(recommendedPlan, kwh)
            ).toLocaleString("fi-FI")} € ensimmäisenä vuonna`
          : `Sama hinta myös ensimmäisen vuoden jälkeen`,
        `Laskettu kulutuksellasi ${kwh.toLocaleString("fi-FI")} kWh`,
      ]
    : [];

  /** Rehellisyys ennen konversiota: jos asiakkaan oma sopimus voittaa, se
   *  sanotaan. Molemmat luvut ovat ensi kuun hintoja, joten vertailu on
   *  aidosti vertailukelpoinen. Tässä oli aiemmin turvaraja
   *  kampanjasyötteitä varten; sitä ei enää tarvita, koska epäsymmetria
   *  jonka takia se rakennettiin poistui aikaikkunan vaihdon myötä. */
  const alreadyGood = currentAnnual !== null && currentAnnual <= cheapestCost;

  /**
   * Säästö lasketaan VAIN asiakkaan omaan sopimukseen. Vertailu listan
   * kalleimpaan on vertailusivujen vanha temppu: se tuottaa ison oranssin
   * luvun jokaiseen korttiin riippumatta siitä, maksaako asiakas oikeasti
   * liikaa. Ennen kuin oma hinta on annettu, säästölukua ei näytetä
   * lainkaan — tyhjä kohta on rehellisempi kuin keksitty vertailukohta.
   */
  const recommendedAnnual = recommendedPlan ? vertailuhinta(recommendedPlan) : 0;
  const savingVsCurrent =
    currentAnnual === null ? 0 : Math.max(0, currentAnnual - recommendedAnnual);
  /*
    LUKU JUOKSEE PAIKALLEEN, EI ILMESTY VALMIINA.

    Säästöluku syntyy vasta kun kävijä on itse syöttänyt nykyisen
    hintansa. Jos se vain pomppaa ruudulle valmiina, se näyttää samalta
    kuin mikä tahansa sivulla valmiiksi ollut mainosluku. Nouseva luku
    näyttää siltä, että se laskettiin juuri hänen antamastaan tiedosta —
    ja se on myös totta. Sama `useCountUp` kuin muuallakin, eli
    liikeherkkyysasetus ja piilotettu välilehti hoituvat automaattisesti.
  */
  const savingCounted = useCountUp(savingVsCurrent);

  /**
   * Suositus sopimustyypistä. `unsure` ei tuota suositusta eikä rajaa
   * listaa: se on rehellinen vastaus, ja rehelliseen "en tiedä" -vastaukseen
   * keksitty suositus olisi arvaus käyttäjän puolesta.
   */
  const advice =
    pricePref === null || pricePref === "unsure"
      ? null
      : pricePref === "steady"
        ? {
            type: "fixed" as const,
            title: "Kettu suosittelee kiinteää hintaa",
            why: "Halusit tietää laskun etukäteen. Kiinteässä sopimuksessa hinta lukitaan koko kaudeksi, joten tammikuu ei yllätä. Varmuudesta maksetaan yleensä pieni lisä, ja se on rehellistä sanoa ääneen.",
          }
        : {
            type: "spot" as const,
            title: "Kettu suosittelee pörssisähköä",
            why: "Halusit halvimman etkä säikähdä vaihtelua. Pörssisähkön hinta seuraa pörssiä tunneittain ja on pitkällä aikavälillä ollut keskimäärin halvempi, koska et maksa hintasuojasta. Yksittäinen pakkaskuukausi voi silti olla kallis.",
          };

  /* ── Kyselyn palaset ────────────────────────────────────────────────
     Samat kentät esiintyvät kahdessa tilassa: portin takana yksi vaihe
     kerrallaan, ja tulosten näkyessä kaikki kerralla auki, jotta lukuja
     voi säätää ilman kyselyn uusimista. Siksi ne on nostettu omiksi
     paloikseen eikä kirjoitettu kahteen kertaan. */

  const dwellingBlock = (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-2.5">
        {DWELLINGS.map((d) => {
          const Icon = DWELLING_ICONS[d.key as keyof typeof DWELLING_ICONS];
          const on = dwelling === d.key;
          return (
            <button
              key={d.key}
              onClick={() => { setDwelling(d.key); setKwh(d.kwh); }}
              aria-pressed={on}
              className={`group rounded-xl border px-3.5 py-3.5 text-left transition-all active:scale-[0.98] ${
                on
                  ? "border-accent bg-accentSoft"
                  : "border-line bg-mist hover:border-lineDark hover:bg-night"
              }`}
            >
              <Icon size={18} className={on ? "text-accentDark" : "text-ink/40"} aria-hidden />
              <p className={`mt-2 font-display text-[13.5px] font-bold leading-tight ${on ? "text-accentDark" : "text-ink"}`}>
                {d.label}
              </p>
              <p className="mt-0.5 text-[11px] leading-tight text-ink/55">{d.hint}</p>
            </button>
          );
        })}
    </div>
  );

  /*
    HUOM. syöttökenttien 16 px: iOS Safari zoomaa sivun automaattisesti
    sisään, jos kosketettu kenttä on alle 16 px. Käyttäjä ei tiedä
    aiheuttaneensa sitä, joten hän nipistää ulospäin — ja päätyy pois
    sivun kohdalta. Juuri nämä kentät ovat sivun tärkein toiminto
    (niistä syntyy euromäärä), joten virhe osui pahimpaan mahdolliseen
    paikkaan. 15 → 16 px poistaa ilmiön kokonaan eikä näy silmällä.
  */
  /*
    `withHint` on epätosi kyselyssä. Vaiheen 2 oma alaotsikko sanoo jo
    "Luku löytyy sähkölaskusi erittelystä", ja tämä rivi toisti saman
    asian sadan pikselin päässä. Kaksi kertaa peräkkäin sanottu ohje
    lukee epävarmuutena — kuin palvelu pelkäisi, ettei käyttäjä
    ymmärtänyt ensimmäisellä kerralla. Tuloslistan puolella
    (`fullForm`) yläotsikkoa ei ole, joten siellä rivi jää.
  */
  const kwhBlockEl = (withHint: boolean) => (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <label htmlFor="kwh" className="font-display text-[13px] font-bold text-ink/80">
          Tarkka vuosikulutus
        </label>
        <div className="flex items-center gap-2">
          <input
            id="kwh"
            type="number"
            inputMode="numeric"
            min={500}
            max={40000}
            step={100}
            value={kwh}
            onChange={(e) => {
              setKwh(Math.max(0, Number(e.target.value)));
              setDwelling(null);
              /*
                KÄSIN SYÖTETTY LUKU ON PÄTEVÄ VASTAUS VAIHEESEEN 1.

                Kentän muokkaus nollaa asumismuodon, koska tarkka luku
                kumoaa arvion. Kyselyssä se johti ansaan: käyttäjä
                kirjoitti oman kulutuksensa, painoi "Takaisin"
                tarkistaakseen valintansa — ja vaihe 1 vaati taas
                valinnan, joka ylikirjoitti juuri syötetyn luvun
                oletusarvolla. Käyttäjän oma, tarkin mahdollinen tieto
                katosi napin painalluksesta. Tämä lippu pitää vaiheen 1
                hyväksyttynä, kun kulutus on annettu käsin.
              */
              setKwhTouched(true);
            }}
            className="w-28 rounded-xl border border-lineDark bg-mist px-3 py-2.5 text-right font-data text-[16px] font-bold text-ink transition-colors focus:border-accent focus:outline-none"
          />
          <span className="text-[13px] font-medium text-ink/60">kWh / v</span>
        </div>
        {withHint && (
          <span className="text-[12px] text-ink/55">Luku löytyy sähkölaskustasi.</span>
        )}
      </div>
  );

  /** Sentit suomalaisittain: 6,69 eikä 6.69. */
  const cnt = (n: number) => n.toLocaleString("fi-FI", { maximumFractionDigits: 2 });

  /*
    TULKINTARIVI. Näyttää, luettiinko syötetty luku marginaaliksi vai
    kiinteäksi hinnaksi, ja mihin c/kWh-lukuun se johtaa. Rivi on
    tarkoituksella kultainen eikä harmaa: se ei ole pikkuteksti vaan
    kohta, jossa käyttäjä tarkistaa oman säästölukunsa lähtöarvon.
  */
  const curReadout = curEnergy ? (
    <p className="mt-3 flex items-start gap-2 rounded-xl border border-gold/30 bg-gold/[0.07] px-3 py-2.5 text-[13px] leading-relaxed text-ink/80">
      <Info size={14} className="mt-[3px] shrink-0 text-goldInk" aria-hidden />
      {curEnergy.isMargin ? (
        <span>
          Luku luettiin <strong className="font-semibold">pörssisopimuksen marginaaliksi</strong>:{" "}
          {cnt(curEnergy.raw)} + pörssin keskihinta {cnt(ASSUMED_SPOT_AVG)} ={" "}
          <strong className="font-semibold">{cnt(curEnergy.price)} c/kWh</strong>. Jos sinulla on
          kiinteä hinta, kirjoita tähän koko energian hinta.
        </span>
      ) : (
        <span>
          Luku luettiin <strong className="font-semibold">kiinteäksi energian hinnaksi</strong>{" "}
          ({cnt(curEnergy.price)} c/kWh). Jos kyseessä on pörssisopimuksen marginaali, kirjoita
          tähän pelkkä marginaali.
        </span>
      )}
    </p>
  ) : null;

  /*
    Nykyinen sopimus: tekee säästöluvusta oman, ei markkinointiluvun.

    `alwaysOpen` on käytössä kyselyssä. Napin takana kentät täytti vain
    murto-osa, ja juuri nämä kaksi lukua ratkaisevat sivun tärkeimmän
    yksittäisen luvun: ilman niitä säästöä ei näytetä lainkaan (emme
    keksi sitä), eli suurin ostoperuste jää kokonaan piiloon. Kyselyssä
    kenttä on luonteva — käyttäjä on jo vastaamassa kysymyksiin — joten
    se on auki, mutta merkitty vapaaehtoiseksi ja ohitettavissa.
    Tuloslistan yhteydessä kenttä pysyy napin takana, koska siellä
    ruudulla on jo hinnat eikä kysymyksiä.
  */
  const currentBlockEl = (alwaysOpen: boolean) => (
      <div>
        {!showCurrent && !alwaysOpen ? (
          <button
            onClick={() => setShowCurrent(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-4 py-2.5 font-display text-[13px] font-semibold text-ink/85 transition-all hover:border-accent/50 hover:text-ink active:scale-[0.98]"
          >
            <Wallet size={15} className="text-ink/40" aria-hidden />
            Tiedän nykyisen hintani, laske todellinen säästö
          </button>
        ) : (
          <div>
            <div className="flex items-center justify-between gap-3">
              <p className="flex items-center gap-2 font-display text-[13px] font-bold text-ink/85">
                <Wallet size={15} className="text-ink/40" aria-hidden />
                Nykyinen sopimuksesi
                {alwaysOpen && (
                  /* Sama merkki kuin kyselyn vaiheessa 4, joten sama väri.
                     Kaksi eri näköistä "vapaaehtoinen"-merkkiä samalla
                     sivulla luetaan kahdeksi eri asiaksi. */
                  <span className="rounded-full border border-accent/25 bg-accentSoft px-2 py-0.5 text-[11px] font-semibold text-accentDark">
                    vapaaehtoinen
                  </span>
                )}
              </p>
              {!alwaysOpen && (
                <button
                  onClick={() => { setShowCurrent(false); setCurPrice(""); setCurBasic(""); }}
                  className="inline-flex items-center gap-1 text-[12px] text-ink/60 hover:text-ink"
                >
                  <X size={13} aria-hidden /> Piilota
                </button>
              )}
            </div>
            {/* Sama kenttäpari kuin kyselyn vaiheessa 4, samassa
                järjestyksessä: perusmaksu ensin, marginaali tai hinta
                toisena. Eri järjestys samoille kentöille luetaan eri
                kysymykseksi, vaikka kysymys on sama. */}
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-3">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="4,50"
                  value={curBasic}
                  onChange={(e) => setCurBasic(e.target.value)}
                  aria-label="Nykyinen perusmaksu euroa kuukaudessa"
                  className="w-24 rounded-xl border border-lineDark bg-mist px-3 py-2.5 text-right font-data text-[16px] font-bold text-ink placeholder:font-normal placeholder:text-ink/35 focus:border-accent focus:outline-none"
                />
                <span className="text-[13px] text-ink/60">€/kk perusmaksu</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="0,49"
                  value={curPrice}
                  onChange={(e) => setCurPrice(e.target.value)}
                  aria-label="Nykyinen marginaali tai energian hinta senttiä kilowattitunnilta"
                  className="w-24 rounded-xl border border-lineDark bg-mist px-3 py-2.5 text-right font-data text-[16px] font-bold text-ink placeholder:font-normal placeholder:text-ink/35 focus:border-accent focus:outline-none"
                />
                <span className="text-[13px] text-ink/60">c/kWh marginaali tai hinta</span>
              </div>
            </div>
            {curReadout}
            <p className="mt-2 text-[12px] text-ink/55">
              Molemmat luvut näkyvät sähkölaskusi erittelyssä kohdassa &quot;sähköenergia&quot;.
              {alwaysOpen && " Voit myös jättää kentät tyhjiksi. Silloin säästölukua ei näytetä lainkaan."}
            </p>
          </div>
        )}
      </div>
  );

  /*
    HINTATOIVE — KYSELYN AINOA "VAIKEA" KYSYMYS, KIRJOITETTUNA AUKI.

    Pörssi vai kiinteä on asiakkaan vaikein päätös, ja vastaamattomana se
    jää roikkumaan koko listan yli — silloin ei paineta mitään. Siksi
    siihen vastataan työkalussa eikä oppaassa jossain muualla.

    Kysymys ei kysy sopimustyyppiä vaan elämäntapaa: haluatko tietää
    laskun etukäteen vai haluatko halvimman. Sähkötermi mainitaan vasta
    vaihtoehdon perustelurivillä, eli vastaaja ei joudu tietämään
    termiä vastatakseen. Kolmas vaihtoehto ("En osaa sanoa") ei ole
    kohteliaisuus vaan välttämättömyys: pakotettu vastaus arvataan, ja
    arvattu vastaus rajaisi listan väärin.
  */
  const PREFS = [
    {
      key: "steady" as const,
      icon: Lock,
      title: "Haluan tietää etukäteen, paljonko lasku on",
      hint: "Sama hinta joka tunti koko kauden. Tammikuu ei yllätä.",
    },
    {
      key: "cheapest" as const,
      icon: TrendingDown,
      title: "Haluan mahdollisimman halvan",
      hint: "Hinta elää pörssin mukaan. Keskimäärin halvempi, mutta yksittäinen kuukausi voi olla kallis.",
    },
    {
      key: "unsure" as const,
      icon: Info,
      title: "En osaa sanoa",
      hint: "Ei haittaa. Silloin Kettu näyttää kaikki sopimukset.",
    },
  ];

  const prefBlock = (
    <div className="grid gap-2.5">
      {PREFS.map((o) => (
        <BigOption
          key={o.key}
          icon={o.icon}
          title={o.title}
          hint={o.hint}
          selected={pricePref === o.key}
          onClick={() => {
            setPricePref(o.key);
            if (gated && !submitted && step === 3) {
              if (advanceTimer.current) clearTimeout(advanceTimer.current);
              advanceTimer.current = setTimeout(() => setStep((cur) => (cur === 3 ? 4 : cur)), 260);
            }
          }}
        />
      ))}
    </div>
  );

  /* ── Kyselyn isot vaihenäkymät ─────────────────────────────────────────
     Nämä ovat kyselyä varten kirjoitetut versiot samoista kysymyksistä,
     jotka `fullForm` näyttää tuloslistan yhteydessä tiiviinä. Ero on
     tarkoituksellinen: kyselyssä ruudulla on YKSI kysymys, joten
     kosketuskohteet ovat vähintään 64 px korkeita ja teksti 17 px, kun
     taas tuloslistan vieressä samat kentät ovat säätimiä ja saavat olla
     pieniä. Kaksi eri kokoa samasta kysymyksestä on halvempaa kuin yksi
     kompromissikoko, joka on kummassakin paikassa väärä. */

  const dwellingBig = (
    <div className="grid gap-2.5 sm:grid-cols-2">
      {DWELLINGS.map((d) => (
        <BigOption
          key={d.key}
          icon={DWELLING_ICONS[d.key as keyof typeof DWELLING_ICONS]}
          title={d.label}
          /*
            EI kWh-LUKUA ENSIMMÄISESSÄ KYSYMYKSESSÄ — TÄMÄ ON TIETOINEN.

            Napeissa luki aiemmin "Yleensä noin 2 000 kWh vuodessa". Se oli
            kaksi ongelmaa yhdessä rivissä. Ensinnäkin se oli keskiarvoväite,
            ja DWELLINGS-luvut ovat tarkoituksella haarukoiden alalaidassa —
            väite oli siis väärä. Toiseksi, ja tärkeämpänä: se antoi
            lukijalle luvun, josta olla eri mieltä juuri siinä kohdassa,
            jossa häntä pyydetään tekemään ensimmäinen valinta. "Meidän
            kaksio ei kuluta 2 000:ta" on täysin oikea reaktio, ja se
            pysäyttää kyselyn ennen kuin se on alkanut.

            Kysymys 1 kysyy nyt vain sitä mitä se kysyy: minkälaisessa
            kodissa asut. Sen tietää jokainen epäröimättä. Luku ilmestyy
            kysymyksessä 2, jossa se on kentässä, jonka voi kirjoittaa yli,
            ja jossa sen vieressä lukee suoraan että kyseessä on arvio.
            Sama tieto, oikeassa paikassa — ja siellä eri mieltä oleminen
            johtaa korjaukseen eikä poistumiseen.

            Sivutuotteena neljä riviä lyhenivät, eli koko valinta mahtuu
            puhelimen ruudulle kerralla. Ks. BigOptionin korkeuskommentti.
          */
          selected={dwelling === d.key}
          onClick={() => {
            markQuizStarted();
            setDwelling(d.key);
            setKwh(d.kwh);
            setKwhTouched(false);
            if (advanceTimer.current) clearTimeout(advanceTimer.current);
            advanceTimer.current = setTimeout(() => setStep((cur) => (cur === 1 ? 2 : cur)), 260);
          }}
        />
      ))}
    </div>
  );

  /** Vaiheessa 1 valitun asumismuodon arvio — käytetään vaiheen 2 ohjeessa. */
  const dwellingGuess = DWELLINGS.find((d) => d.key === dwelling) ?? null;

  const kwhBig = (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <input
          id="kwh-quiz"
          type="number"
          inputMode="numeric"
          min={500}
          max={40000}
          step={100}
          value={kwh}
          onChange={(e) => { setKwh(Math.max(0, Number(e.target.value))); setKwhTouched(true); }}
          aria-label="Vuosikulutus kilowattitunteina"
          className="w-44 rounded-2xl border-2 border-lineDark bg-mist px-4 py-3.5 text-right font-data text-[26px] font-bold text-ink transition-colors focus:border-accent focus:outline-none"
        />
        <span className="font-display text-[16px] font-semibold text-ink/70">kWh vuodessa</span>
      </div>

      {/*
        ARVIO ON JO KENTÄSSÄ, JA SE SANOTAAN ÄÄNEEN.

        Kenttä on esitäytetty vaiheen 1 vastauksen perusteella. Ilman tätä
        riviä esitäyttö näyttää siltä, että palvelu tietää käyttäjän
        kulutuksen jostain — mikä on juuri se vaikutelma, joka saa
        varovaisen kävijän poistumaan. Kun arvio kerrotaan arvioksi,
        sama luku muuttuu epäilyttävästä avuliaaksi.
      */}
      {dwellingGuess && !kwhTouched && (
        <p className="mt-3 flex items-start gap-2 rounded-xl border border-gold/30 bg-gold/[0.07] px-3.5 py-2.5 text-[14px] leading-relaxed text-ink/80">
          <Check size={15} className="mt-0.5 shrink-0 text-goldInk" aria-hidden />
          <span>
            Tähän on laitettu valmiiksi arvio ({dwellingGuess.label.toLowerCase()}).
            <strong className="font-semibold"> Voit jatkaa suoraan.</strong> Jos lasku on
            käsillä, tarkka luku tarkentaa tuloksen.
          </span>
        </p>
      )}

      <p className="mt-3 text-[14px] leading-relaxed text-ink/65">
        Tarkka luku on sähkölaskusi erittelyssä kohdassa &quot;kulutus&quot; tai
        &quot;sähköenergia&quot;, muodossa esimerkiksi 5 200 kWh.
      </p>
    </div>
  );

  /*
    VAIHE 4 ON KAKSI KENTTÄÄ, EI KYSYMYS KENTISTÄ.

    Tässä oli aiemmin kyllä/en-portti, jonka takaa kentät avautuivat.
    Portti oli lisätty siksi, että kaksi tyhjää kenttää näytti
    pakolliselta ja pysäytti kyselyn. Se ongelma ratkaistaan nyt
    halvemmalla: kentät ovat auki, mutta "vapaaehtoinen" lukee
    otsikossa ja jatkonappi toimii tyhjillä kentillä. Portti maksoi
    yhden klikin jokaiselta vastaajalta ja piilotti kentät juuri siltä
    ryhmältä, joka olisi ne täyttänyt — luku laskusta on nopeampi
    antaa kuin kysymykseen "tiedätkö lukusi" on vastata.

    Kentät ovat silti tämän kyselyn tärkein kohta: ne ovat ainoa lähde
    sivun rehellisimmälle hetkelle ("älä vaihda, sinulla on jo
    halvempi") ja ainoa tapa näyttää säästö euroina keksimättä sitä.
  */
  const currentChoiceBlock = (
    <div>
      <div className="rounded-2xl border border-line bg-mist p-4 sm:p-5">
        <p className="flex flex-wrap items-center gap-2 font-display text-[14px] font-bold text-ink">
          <Wallet size={16} className="text-ink/40" aria-hidden />
          Nykyinen sopimuksesi
          {/* Merkki oli harmaa (bg-white + text-ink/55) ja hukkui otsikkoon
              juuri siinä kohdassa, jossa sen pitäisi vaikuttaa: kaksi tyhjää
              kenttää viimeisenä askeleena näyttää pakolliselta ja pysäyttää
              kyselyn. Jos "vapaaehtoinen" ei erotu, se ei tee työtään.
              Väri on sivun oma aksentti — accentSoft/accentDark on sama
              yhdistelmä kuin headerin valikkonapissa, ei uusi sävy. */}
          <span className="rounded-full border border-accent/25 bg-accentSoft px-2 py-0.5 text-[11px] font-semibold text-accentDark">
            vapaaehtoinen
          </span>
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="block font-display text-[14.5px] font-bold text-ink">
              1. Perusmaksu
            </span>
            <span className="mt-0.5 block text-[13px] text-ink/60">
              Kiinteä kuukausimaksu laskussa
            </span>
            <span className="mt-2 flex items-center gap-2">
              <input
                type="text"
                inputMode="decimal"
                placeholder="4,50"
                value={curBasic}
                onChange={(e) => setCurBasic(e.target.value)}
                className="w-32 rounded-xl border-2 border-lineDark bg-white px-3 py-3 text-right font-data text-[20px] font-bold text-ink placeholder:font-normal placeholder:text-ink/30 focus:border-accent focus:outline-none"
              />
              <span className="font-display text-[14px] font-semibold text-ink/65">€/kk</span>
            </span>
          </label>
          <label className="block">
            <span className="block font-display text-[14.5px] font-bold text-ink">
              2. Marginaali tai hinta
            </span>
            <span className="mt-0.5 block text-[13px] text-ink/60">
              Pörssissä marginaali, kiinteässä energian hinta
            </span>
            <span className="mt-2 flex items-center gap-2">
              <input
                type="text"
                inputMode="decimal"
                placeholder="0,49"
                value={curPrice}
                onChange={(e) => setCurPrice(e.target.value)}
                className="w-32 rounded-xl border-2 border-lineDark bg-white px-3 py-3 text-right font-data text-[20px] font-bold text-ink placeholder:font-normal placeholder:text-ink/30 focus:border-accent focus:outline-none"
              />
              <span className="font-display text-[14px] font-semibold text-ink/65">c/kWh</span>
            </span>
          </label>
        </div>

        {curReadout}

        <p className="mt-3 text-[13.5px] leading-relaxed text-ink/65">
          Molemmat luvut ovat sähkölaskusi erittelyssä otsikon
          &quot;sähköenergia&quot; alla. Voit myös jättää kentät tyhjiksi ja jatkaa —
          silloin Kettu näyttää hinnat, mutta ei säästöä.
        </p>
      </div>
    </div>
  );

  const trustStrip = (
      /*
        LUOTTAMUSSINETTI — laskurin sisällä, ei sivun lopussa.

        MIKSI TÄSSÄ: epäröinti syntyy juuri siinä hetkessä, kun käyttäjä on
        naputtelemassa kulutustaan kenttään ja miettii "mitä tästä seuraa,
        kuka tähän tietoon pääsee käsiksi". Sivun alalaidan luottamusosio
        vastaa siihen kymmenen ruudullista myöhemmin, eli liian myöhään.
        Kilpailijoilla (esim. Verivox) sertifikaattisinetti on samasta
        syystä nimenomaan laskuripaneelin sisällä.

        MIKSI NÄMÄ KOLME VÄITETTÄ: jokainen on tarkistettavissa tältä
        sivulta käsin, eikä yksikään vaadi kolmannen osapuolen sertifikaattia,
        asiakasmääriä tai tähtiarvioita — niitä ei ole, eikä niitä keksitä.
        Keskimmäinen on samalla suurin ero lomakepohjaisiin
        kilpailutuspalveluihin: täällä ei jätetä yhteystietoja, joten
        vertailusta ei seuraa myyntipuheluita. Se on kohderyhmän (40–60 v.)
        yleisin syy jättää kilpailuttamatta.

        MIKSI TÄMÄ ON KYSELYN AIKANA ENTISTÄKIN TÄRKEÄMPI: portti pyytää
        nyt vastauksia ENNEN kuin mitään on näytetty. Se herättää juuri
        sen epäilyn, jonka kaikki lomakepohjaiset kilpailutuspalvelut
        ovat kohderyhmälle opettaneet: "tästä seuraa puhelinsoittoja".
        Keskimmäinen rivi vastaa siihen samassa ruudussa kuin kysymykset.
      */
      <div className="-mx-5 -mb-5 mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line bg-mist px-5 py-3 sm:-mx-7 sm:-mb-7 sm:px-7">
        <span className="flex items-center gap-1.5 font-display text-[11px] font-bold uppercase tracking-[0.14em] text-goldInk">
          <FoxPaw /> Ketun lupaus
        </span>
        <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          {[
            "Sinulle ilmainen",
            "Ei tunnuksia, ei yhteystietoja",
            "Laskukaava on näkyvissä",
          ].map((t) => (
            <li key={t} className="flex items-center gap-1.5 text-[12px] font-medium text-ink/70">
              <ShieldCheck size={13} className="shrink-0 text-accentDark" aria-hidden />
              {t}
            </li>
          ))}
        </ul>
      </div>
  );

  /* ── Kyselyn ohjaus ───────────────────────────────────────────────────

     NELJÄ VAIHETTA, YKSI KYSYMYS RUUDULLA.

     Kysely oli kolmivaiheinen, mutta vaiheet 2 ja 3 sisälsivät kaksi
     kysymystä kumpikin — eli ruudulla oli kaksi päätöstä yhtä aikaa,
     eri kokoisina ja eri muotoisina (numerokenttä + nappipari). Se on
     täsmälleen se tilanne, jossa iäkkäämpi käyttäjä ei tiedä mihin
     vastata ensin eikä siihen, onko tyhjä kenttä virhe.

     Jokainen vaihe kertoo lyhyesti MIKSI kysytään — perusteltu kysymys
     ei tunnu tietojen keräämiseltä, ja yksi selvä kysymys ruudulla
     täytetään loppuun useammin kuin kaksi päällekkäistä.

     VIIDES VAIHE, YHTEENVETO, ON POISTETTU. Se ei kysynyt mitään, vaan
     näytti vastaukset ja antoi korjata niitä. Perustelu oli hyvä —
     pelko väärin vastaamisesta — mutta se ratkaistiin väärässä
     paikassa: ruutu, joka ei kysy mitään, on kyselyn viimeinen este
     juuri siinä kohdassa, jossa käyttäjä on jo luvattu palkita
     hinnoilla. Sama korjattavuus on olemassa ilman sitä, koska
     tuloslistan vieressä ovat auki samat kentät (`fullForm`): kulutus,
     perusmaksu ja marginaali, ja niiden muuttaminen päivittää listan
     heti. Vastauksia siis pääsee korjaamaan yhtä hyvin, mutta hinnat
     ovat jo ruudulla sitä tehtäessä. */

  const STEPS_Q = [
    {
      n: 1,
      title: "Valitse asuntosi tyyppi",
      hint: "Seuraavassa vaiheessa voit tarkentaa tietoja, jotta saat mahdollisimman tarkan arvion sähkönkulutuksestasi ja kustannuksistasi.",
    },
    {
      n: 2,
      title: "Paljonko käytät sähköä vuodessa?",
      hint: "Valmis arvio on jo kentässä. Jatka suoraan tai korjaa luku tarkaksi.",
    },
    {
      n: 3,
      title: "Mikä näistä on sinulle tärkeintä?",
      hint: "Tämä ratkaisee, millaisia sopimuksia Kettu ehdottaa.",
    },
    {
      n: 4,
      title: "Mitä maksat sähköstä nyt?",
      hint: "Ilman näitä Kettu näyttää hinnat mutta ei säästöäsi.",
    },
  ] as const;

  const LAST_STEP = STEPS_Q.length;

  const stepValid =
    step === 1 ? dwelling !== null || kwhTouched
    : step === 2 ? kwh >= 500
    : step === 3 ? pricePref !== null
    : true;

  /** Miksi "Jatka" ei vielä toimi. Sanotaan ääneen — harmaa nappi ilman
   *  selitystä on iäkkäälle käyttäjälle rikkinäinen nappi.
   *
   *  Vaiheet 1 ja 3 saavat saman lauseen tarkoituksella: molemmissa
   *  tehtävä on täsmälleen sama, ja sama tehtävä eri sanoilla luetaan
   *  uudestaan. Vaihe 2 pysyy omassaan, koska siinä kirjoitetaan luku.
   *
   *  Vaiheella 4 ei ole estotekstiä, koska sillä ei ole estoa: kentät
   *  ovat vapaaehtoiset ja tyhjilläkin pääsee eteenpäin. Se on
   *  tarkoituksellista — pakotettuna osa keksisi luvun, ja keksitty
   *  lähtöhinta tuottaa keksityn säästön. Se on tämän sivun pahin
   *  virhe, pahempi kuin täyttämättä jäänyt kenttä. */
  /*  ESTOTEKSTI VASTA SEN JÄLKEEN, KUN JATKAA ON YRITETTY.
      Aiemmin se oli ruudulla heti vaiheen auettua, eli sivu moitti
      käyttäjää ennen kuin tämä oli ehtinyt tehdä mitään. Se on
      kilpailutuksen ensimmäinen ruutu ja siksi kallein paikka tuntua
      nalkuttavalta. Lause on silti pakko olla olemassa: harmaa nappi
      ilman selitystä luetaan rikkinäiseksi napiksi. */
  const stepBlocker =
    stepValid || !triedNext ? null
    : step === 2 ? "Kirjoita kulutus, vähintään 500 kWh. Tai palaa taaksepäin valitsemaan koti."
    : "Valitse yksi vaihtoehto jatkaaksesi.";

  const activeStep = STEPS_Q[step - 1];

  /*
    NAPIN PAINALLUS: PALJASTA LISTA JA VIERITÄ SINNE.

    Ei ajastinta eikä latausnäkymää. Lista on jo sivulla, joten
    ainoa tehtävä on tehdä siitä näkyvä ja viedä katse sinne.

    VIERITYS ON OMASSA EFEKTISSÄÄN, EI TÄSSÄ. Kohde on `display:
    none` siihen asti kun `nayta` muuttuu todeksi, ja piilotetun
    elementin sijainti sivulla on nolla. Jos vieritys tehtäisiin
    tässä tai `requestAnimationFrame`issa, se voisi ajoittua ennen
    kuin React on ehtinyt päivittää DOMin, ja sivu hyppäisi
    yläreunaan. Efekti ajetaan vasta kun muutos on DOMissa.
  */
  const naytaSopimukset = () => {
    if (!dwelling) return;
    if (!nayta) markQuizCompleted();
    setNayta(true);
    setVierita(true);
  };

  useEffect(() => {
    if (!vierita || !nayta) return;
    setVierita(false);
    resultsTopRef.current?.scrollIntoView({
      behavior: reduce ? "auto" : "smooth",
      block: "start",
    });
  }, [vierita, nayta, reduce]);

  const submitQuiz = () => {
    if (loadingResults) return;
    markQuizStarted();
    /* Jos kyselyssä syötettiin nykyinen hinta, kenttä jää auki myös
       tuloksissa. Muuten säästöluku näkyisi ruudulla ilman että sen
       lähtöarvo olisi missään näkyvissä — eli tarkistamattomana. */
    if (curPrice.trim() !== "") setShowCurrent(true);
    /*
      Suositus VAIKUTTAA heti (lista rajautuu vastauksen mukaan), mutta
      paneeli pysyy kiinni. Auki avautuva paneeli työnsi sopimuskortit
      ruudun alareunan taakse juuri sillä sekunnilla, kun kysely vihdoin
      lupasi näyttää ne — ja odotettu palkinto jäi vierityksen päähän.
      Suositus on silti näkyvissä omassa oranssissa laatikossaan tulosten
      yläpuolella, joten vastaus ei katoa mihinkään.
      "En osaa sanoa" ei rajaa listaa.
    */
    if (advice) setType(advice.type);

    setLoadingResults(true);

    resultTimer.current = setTimeout(() => {
      setLoadingResults(false);
      setSubmitted(true);
      setRevealing(true);
      resultTimer.current = setTimeout(() => setRevealing(false), 1200);
      markQuizCompleted();
    }, RESULT_LOADING_MS);
  };

  /** Yhteenvetorivi vaiheessa 6. */
  const summaryRow = (n: number, label: string, value: string) => (
    <div
      key={label}
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-line py-3 last:border-b-0"
    >
      <div className="min-w-0">
        <p className="text-[13px] font-medium text-ink/55">{label}</p>
        <p className="mt-0.5 font-display text-[16px] font-bold text-ink">{value}</p>
      </div>
      <button
        onClick={() => setStep(n)}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 font-display text-[13.5px] font-semibold text-ink/75 transition-colors hover:border-accent/50 hover:text-ink"
      >
        <Pencil size={13} aria-hidden /> Muuta
      </button>
    </div>
  );

  const summaryBlock = (
    <div>
      <div className="rounded-2xl border border-line bg-mist px-4 py-1 sm:px-5">
        {summaryRow(1, "Kotisi", dwellingGuess ? dwellingGuess.label : "Kerroit kulutuksen suoraan")}
        {summaryRow(2, "Sähkön kulutus", `${kwh.toLocaleString("fi-FI")} kWh vuodessa`)}
        {summaryRow(
          3,
          "Tärkeintä sinulle",
          pricePref === "steady" ? "Ennustettava lasku"
            : pricePref === "cheapest" ? "Halvin mahdollinen"
            : "Et osannut sanoa, joten Kettu näyttää kaikki"
        )}
        {summaryRow(
          4,
          "Nykyinen hintasi",
          currentAnnual !== null
            ? `${currentAnnual.toLocaleString("fi-FI", { maximumFractionDigits: 0 })} € vuodessa`
            : "Et kertonut, joten säästöä ei lasketa"
        )}
      </div>

      {advice && (
        <p className="mt-4 flex items-start gap-2.5 rounded-2xl border border-gold/30 bg-gold/[0.07] px-4 py-3.5 text-[14.5px] leading-relaxed text-ink/85">
          <FoxPaw className="mt-0.5 shrink-0 text-goldInk" />
          <span>
            Vastaustesi perusteella Kettu näyttää ensin{" "}
            <strong className="font-semibold text-goldInk">
              {advice.type === "fixed" ? "kiinteähintaiset sopimukset" : "pörssisopimukset"}
            </strong>
            . Muut näet yhdellä napilla.
          </span>
        </p>
      )}
    </div>
  );

  /** Kysely: yksi vaihe kerrallaan, portin takana. */
  const wizard = (
    <>
      {/* `scroll-mt-24` pitaa kysymyksen tarttuvan headerin alapuolella,
          kun vaiheen vaihto vierittaa tanne. Ks. efekti ylempana. */}
      <div ref={quizTopRef} className="scroll-mt-24">
        <div className="relative">
          <p className="flex items-center gap-2.5 font-display text-[12px] font-bold uppercase tracking-[0.18em] text-accentDark">
            Kysymys {step} / {LAST_STEP}
          </p>

          {/*
            KYSYMYS ON RUUDUN SUURIN TEKSTI.

            Se oli 19 px lihavoitua leipätekstiä, eli samaa kokoluokkaa
            kuin sen alla olevat vastausvaihtoehdot. Kun kysymys ja
            vastaus näyttävät samalta, ruudulta ei näe mikä on kysymys —
            ja juuri se on se hetki, jossa iäkkäämpi käyttäjä lopettaa.
            25/30 px erottaa kysymyksen yksiselitteisesti kaikesta
            muusta ruudulla.
          */}
          <h3 className="mt-2 font-display text-[24px] font-bold leading-[1.15] text-ink sm:mt-2.5 sm:text-[30px]">
            {activeStep.title}
          </h3>
          {/* Alaotsikko on puhelimessa 14,5 px ja tiukemmalla rivivalilla.
              Kysymyksen ja vastausten valissa oli kolme erillista
              tekstiriviä ennen ensimmaista vaihtoehtoa. */}
          <p className="mt-1.5 max-w-[46ch] text-[14.5px] leading-snug text-ink/70 sm:mt-2 sm:text-[15px] sm:leading-relaxed">
            {activeStep.hint}
          </p>

          {/* Edistymispalkki. Paloista näkee yhdellä silmäyksellä montako
              on jäljellä; liukuva viiva ei kerro sitä. */}
          <div className="mt-3.5 flex gap-1.5 sm:mt-4" aria-hidden>
            {STEPS_Q.map((sq) => (
              <span
                key={sq.n}
                className={`h-2 flex-1 rounded-full transition-colors ${
                  sq.n < step ? "bg-accent" : sq.n === step ? "bg-accent" : "bg-line"
                }`}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="mt-5 sm:mt-6">
        {step === 1 && dwellingBig}
        {step === 2 && kwhBig}
        {step === 3 && prefBlock}
        {step === 4 && currentChoiceBlock}
        {step === 5 && summaryBlock}
      </div>

      {/*
        NAVIGOINTI ON AINA SAMASSA PAIKASSA JA SAMAN NÄKÖINEN.

        Iso oranssi nappi oikealla vie eteenpäin, harmaampi vasemmalla
        taakse — joka ainoalla ruudulla, myös ensimmäisellä. Vaiheessa 1
        "Takaisin" oli aiemmin kokonaan piilossa, jolloin napit siirtyivät
        paikaltaan heti ensimmäisen klikin jälkeen. Liikkuva nappi on
        pahin mahdollinen asia käyttäjälle, joka etsii sitä katseella.
        Nyt se on ensimmäisellä ruudulla näkyvissä mutta pois käytöstä.
      */}
      <div className="mt-6 border-t border-line pt-4 sm:mt-7 sm:pt-5">
        {/*
          ESTOTEKSTI ON NAPIN YLÄPUOLELLA, EI ALLA.

          Alla se luettiin vasta sen jälkeen, kun käyttäjä oli jo
          ehtinyt painaa reagoimatonta nappia — eli vasta kun ruutu
          oli jo tuntunut rikkinäiseltä. Yläpuolella lause osuu
          silmään matkalla vaihtoehdoista nappiin, eli juuri siinä
          järjestyksessä kuin ruutua luetaan.
        */}
        <div className="mb-3 flex min-h-[22px] items-center sm:mb-3.5" role="status" aria-live="polite">
          {stepBlocker && (
            <p className="flex items-center gap-2 text-[14.5px] font-medium text-ink/70">
              <Info size={15} className="shrink-0 text-accentDark" aria-hidden />
              {stepBlocker}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => setStep(Math.max(1, step - 1))}
            disabled={step === 1}
            className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-5 py-3.5 font-display text-[15px] font-semibold text-ink/75 transition-colors hover:border-lineDark hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ArrowLeft size={16} aria-hidden /> Takaisin
          </button>

          {step < LAST_STEP ? (
            <button
              /* Nappi ei ole `disabled`, vaikka näyttää siltä. Syy on
                 estoteksti: `disabled`-nappi ei lähetä klikkiä lainkaan,
                 joten sivu ei voisi kertoa mitä puuttuu juuri sillä
                 hetkellä kun käyttäjä sitä kysyy. Ruutulukija myös
                 ohittaa disabled-napit kokonaan. Nyt painallus vastaa
                 aina jotain. */
              onClick={() => {
                if (!stepValid) {
                  setTriedNext(true);
                  return;
                }
                setStep(step + 1);
              }}
              aria-disabled={!stepValid}
              className={`btn-ember inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-7 py-4 font-display text-[16.5px] font-bold text-onEmber transition-all active:scale-[0.98] sm:flex-none ${
                stepValid ? "btn-ready" : "cursor-not-allowed opacity-45"
              }`}
            >
              Jatka <ArrowRight size={17} aria-hidden />
            </button>
          ) : (
            <button
              onClick={submitQuiz}
              /* Yhteenvedon nappi on aina käytettävissä, joten se on aina
                 valmiissa tilassa. Ilman tätä kyselyn viimeinen ja tärkein
                 nappi näyttäisi vaisummalta kuin sitä edeltäneet neljä. */
              className="btn-ember btn-ready inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-7 py-4 font-display text-[16.5px] font-bold text-onEmber transition-all active:scale-[0.98] sm:flex-none"
            >
              {/* Nappi lupaa täsmälleen sen, mitä painallus tekee: portti
                  aukeaa ja sopimukset tulevat ruudulle. Älä vaihda tätä
                  epämääräisempään ("Jatka", "Valmis") — konkreettinen lupaus
                  on se, mikä saa viimeisen vaiheen loppuun asti. */}
              Näytä sopimukset{" "}
              <ArrowRight size={17} aria-hidden />
            </button>
          )}
        </div>

        {/*
          OHITUS TULEE NÄKYVIIN VASTA VAIHEESTA 3.

          Vaiheet 1–2 tuottavat ne kaksi lukua, joilla koko tuloslista
          lasketaan; ilman niitä ohitus veisi käyttäjän hintataulukkoon,
          jota vain selataan. Vaiheesta 3 eteenpäin loput kysymykset ovat
          tarkennuksia, ja silloin ulospääsy on tuoton kannalta parempi
          kuin umpikuja: ohittanut kävijä näkee silti omilla luvuillaan
          lasketun listan ja voi painaa "Tee sopimus". Loukkuun jäänyt
          poistuu sivustolta.
        */}
        {step >= 3 && (
          <button
            onClick={submitQuiz}
            className="mt-3 text-[13.5px] font-medium text-ink/55 underline underline-offset-4 hover:text-ink"
          >
            Ohita loput kysymykset ja näytä sopimukset
          </button>
        )}
      </div>
    </>
  );

  /** Kaikki kentät auki — käytössä tulosten näkyessä ja aihesivuilla. */
  const fullForm = (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-display text-[15.5px] font-bold text-ink">Millaisessa asunnossa asut?</p>
        <span className="hidden font-display text-[11px] font-bold uppercase tracking-[0.14em] text-ink/45 sm:block">
          Säädä lukuja, tulokset päivittyvät
        </span>
      </div>
      <div className="mt-4">{dwellingBlock}</div>
      <div className="mt-4 border-t border-line pt-4">{kwhBlockEl(true)}</div>
      <div className="mt-4 border-t border-line pt-4">{currentBlockEl(false)}</div>

      {/*
        "NÄYTÄ SOPIMUKSET" (Jessen pyyntö 21.12.2026).

        Nappi on harmaa kunnes asumismuoto on valittu. Harmaa eikä
        piilotettu: piilossa oleva nappi ei kerro mitä seuraavaksi
        pitäisi tehdä, harmaa kertoo sekä sen että syyn.

        SE EI KATOA PAINETTUNA. Painamisen jälkeen tekstiksi vaihtuu
        "Päivitä sopimukset", koska kävijä saa yhä säätää kulutusta ja
        nykyistä hintaansa. Katoava nappi jättäisi laskurin tilaan,
        jossa säätäminen ei näytä tekevän mitään.

        ÄLÄ LISÄÄ TÄHÄN LATAUSANIMAATIOTA. Lista on jo sivulla, eli
        mitään ei haeta mistään, ja keinotekoinen odotus tässä
        kohdassa olisi pelkkä este matkalla ostonappiin.
      */}
      <button
        type="button"
        onClick={naytaSopimukset}
        disabled={!dwelling}
        aria-disabled={!dwelling}
        className={`mt-5 flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3.5 font-display text-[15.5px] font-bold transition-colors ${
          dwelling
            ? "btn-ember press text-onEmber"
            : "cursor-not-allowed border border-line bg-mist text-ink/40"
        }`}
      >
        {nayta ? "Päivitä sopimukset" : "Näytä sopimukset"}
        {dwelling && <TrendingDown size={16} aria-hidden />}
      </button>

      {/* Syy harmaalle napille sanotaan ääneen. Harmaa nappi ilman
          selitystä luetaan rikkinäiseksi. */}
      {!dwelling && (
        <p className="mt-2 text-center text-[12.5px] text-ink/55">
          Valitse ensin asumismuoto, niin lasken hinnat sinun kulutuksellasi.
        </p>
      )}
    </>
  );

  const loadingPanel = (
    <div ref={loadingPanelRef} className="scroll-mt-24 overflow-hidden rounded-2xl border border-gold/30 bg-mist sm:rounded-[20px]">
      <div className="grid items-stretch md:grid-cols-[0.72fr_1.28fr]">
        {/* Paneeli korotettu 320 → 460 px (Jessen pyyntö 26.10.2026), jotta
            lampun syttyminen näkyy isona. Kettu kiertää lamppua videolla,
            lamppu syttyy ja kettu innostuu, ks. LampFox.tsx.
            `bg-mist` eikä `pelt-surface`: videon tausta on mist-sävyä, ja
            kuvioitu pinta erottaisi videon suorakulmion reunat. */}
        <div className="relative flex h-44 items-center justify-center overflow-hidden border-b border-gold/25 bg-mist md:h-auto md:min-h-[460px] md:border-b-0 md:border-r">
          <LampFox
            className="-mb-20 -mt-8 h-[330px] md:absolute md:inset-y-0 md:left-1/2 md:mb-0 md:mt-0 md:!h-full md:-translate-x-1/2"
          />
        </div>

        {/* iOS-henkinen oikea palsta (Jessen toive 26.10.2026), ks.
            LoadingFacts.tsx: järjestelmäfontti, toissijainen tunniste
            harmaana eikä versaalina, iso lihavoitu otsikko, lasikortti ja
            kapselin muotoinen edistymispalkki. */}
        <div className={`relative flex flex-col justify-center p-5 text-center sm:p-7 md:min-h-[460px] md:p-10 md:text-left ${IOS_FONT}`} role="status" aria-live="polite">
          <p className="flex items-center justify-center gap-1.5 text-[13px] font-semibold tracking-[-0.005em] text-ink/45 md:justify-start">
            <FoxPaw size={12} /> Kettu kilpailuttaa
          </p>
          <h3 className="mt-1 hidden text-[30px] font-bold leading-[1.12] tracking-[-0.025em] text-ink md:block">
            Hetki, lasken sinulle parhaat vaihtoehdot.
          </h3>

          {/* Vaihtuvat faktat, ei laskelmia sopimuksista (Jessen pyyntö
              26.10.2026). Mobiilissa sama on koko ruudun näkymässä. */}
          <LoadingFacts className="mt-6 hidden max-w-[28rem] md:block" />

          <div className="mt-7 hidden h-1 w-40 overflow-hidden rounded-full bg-ink/[0.08] md:block" aria-hidden>
            <motion.div
              className="h-full rounded-full bg-accent"
              initial={{ width: "0%" }}
              animate={{ width: "100%" }}
              transition={{ duration: reduce ? 0 : RESULT_LOADING_MS / 1000, ease: "linear" }}
            />
          </div>
        </div>
      </div>
    </div>
  );

  const estimator = (dark: boolean) => (
    <div
      className={
        dark
          ? "rounded-2xl border border-line bg-white p-4 shadow-lift sm:rounded-[20px] sm:p-7"
          : "rounded-2xl border border-line bg-white p-4 shadow-card sm:rounded-[20px] sm:p-7"
      }
    >
      {loadingResults ? loadingPanel : gated && !submitted ? wizard : fullForm}
      {!loadingResults && trustStrip}
    </div>
  );

  return (
    <>
      {/*
        ==================================================================
        MOBIILIN LATAUSNÄKYMÄ. VAIN ALLE `md`-KOON.
        ==================================================================

        MIKÄ TÄMÄ ON. Kun kysely on lähetetty, puhelimessa koko ruutu
        vaihtuu latausnäkymäksi: ketun video, otsikko ja vaihtuvat Ketun
        vinkit (`LoadingFacts`, Jessen valinta 26.10.2026). Välissä
        kokeiltiin hintakisaa, sopimuslaskuria ja revontulia; ne
        poistettiin, ja Jesse halusi pois kaikki laskelmat sopimuksista.

        MOBIILI ENSIN. Video, otsikko, yksi vinkkikortti ja aikapalkki.
        Videon korkeus on rajattu `min(40vh, 340px)`, jotta kaikki mahtuu
        myös 640 px korkeaan ruutuun ilman vieritystä.
        Koko näkymä mahtuu 640 px korkeaan ruutuun ilman vieritystä:
        vieritettävä latausruutu ei ole latausruutu.

        MIKSI KOKO RUUTU EIKÄ KELLUVA LAATIKKO. Sisällön päällä leijuva
        laatikko on sama muoto kuin mainosinterstitiaali, ja juuri sen
        muodon mobiilikäyttäjä on oppinut sulkemaan katsomatta. Koko
        ruudun oma tila ei leiju minkään päällä: se on sivun tila, ei
        sivulle heitetty esine.

        TYÖPÖYDÄLLÄ samat vinkit ovat laskurikortin sisällä (`loadingPanel`),
        koska siellä kortti on jo valmiiksi kokonaan näkyvissä.

        NÄKYMÄ EI OLE DIALOGI EIKÄ SITÄ VOI SULKEA. Se katoaa itsestään
        `RESULT_LOADING_MS`:n kuluttua. Siksi ei `role="dialog"`,
        ei sulkunappia eikä fokusansaa, vaan `role="status"`, jonka
        ruudunlukija lukee ja ohittaa.
      */}
      {portalReady &&
        createPortal(
          <AnimatePresence>
            {loadingResults && (
              <motion.div
                className={`theme-light fixed inset-0 z-[70] flex flex-col items-center justify-center bg-mist px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))] md:hidden ${IOS_FONT}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, scale: reduce ? 1 : 0.98 }}
                transition={{ duration: reduce ? 0 : 0.45, ease: IOS_EASE }}
                role="status"
                aria-live="polite"
                aria-busy="true"
              >
                {/* iOS-henkinen latausruutu (Jessen toive 26.10.2026):
                    ketun video ylhäällä, sen alla iso otsikko, lasikortti
                    vaihtuvine vinkkeineen ja kapselipalkki. Tausta on
                    `bg-mist`, koska videon tausta on samaa sävyä: muuten
                    videon suorakulmio erottuisi ruudulta. Osat nousevat
                    esiin porrastetusti, kuten iOS:n näkymät. */}
                <div className="w-full max-w-[24rem]">
                  <motion.div
                    initial={reduce ? false : { opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.6, ease: IOS_EASE }}
                  >
                    <LampFox className="mx-auto h-[min(40vh,340px)]" />
                  </motion.div>

                  <motion.div
                    initial={reduce ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, delay: 0.08, ease: IOS_EASE }}
                  >
                    <p className="mt-3 flex items-center justify-center gap-1.5 text-[13px] font-semibold tracking-[-0.005em] text-ink/45">
                      <FoxPaw size={12} /> Kettu kilpailuttaa
                    </p>
                    <h3 className="mx-auto mt-1 max-w-[15ch] text-center text-[28px] font-bold leading-[1.12] tracking-[-0.025em] text-ink">
                      Hetki, lasken sinulle parhaat vaihtoehdot.
                    </h3>
                  </motion.div>

                  <motion.div
                    initial={reduce ? false : { opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, delay: 0.16, ease: IOS_EASE }}
                  >
                    <LoadingFacts className="mt-5" />
                  </motion.div>

                  {/* Aikapalkki: ainoa asia, joka kertoo odotuksen pituuden.
                      Kesto on sidottu samaan vakioon kuin viive, joten se
                      täyttyy täsmälleen silloin kun tulokset tulevat. */}
                  <div className="mx-auto mt-6 h-1 w-28 overflow-hidden rounded-full bg-ink/[0.08]" aria-hidden>
                    <motion.div
                      className="h-full rounded-full bg-accent"
                      initial={{ width: "0%" }}
                      animate={{ width: "100%" }}
                      transition={{ duration: reduce ? 0 : RESULT_LOADING_MS / 1000, ease: "linear" }}
                    />
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}

      {withHero && (
        <>
        {/*
          Hero on tarkoituksella matala: laskurin pitää näkyä ilman
          vieritystä myös 900 px korkealla näytöllä (CRO-sääntö 1 —
          työkalu ennen myyntipuhetta). Älä kasvata pystypaddingeja
          tai otsikon kokoa tarkistamatta taitetta uudelleen.
        */}
        {/*
          HERO ON ORANSSI VYÖ.

          Tumma hero kokeiltiin ja hylättiin: se hehkui kokonaisuudessaan,
          jolloin oranssi nappi lakkasi olemasta ruudun kuumin piste eikä
          katse pysähtynyt mihinkään. Vaalea hero taas katosi vaaleaan
          sivuun. Täyteen brändiväriin maalattu vyö ratkaisee molemmat:
          se on suurin mahdollinen väripinta-ala, se lukkoaa katseen
          välittömästi, ja se erottuu jyrkästi sen alla alkavasta
          luonnonvalkoisesta sisältöalueesta.

          Pohja on maskottia tummempi (ks. `.theme-ember` globals.css:ssä),
          jotta kettu on vyön vaalein kohta eikä sulaudu siihen.
        */}
        <section className="theme-ember ember-surface relative overflow-hidden pb-28 pt-9 md:pb-28 md:pt-12">
          <div
  aria-hidden
  className="pointer-events-none absolute inset-y-0 right-0 z-0 w-[74%] overflow-hidden md:hidden"
>
  <Image
    src="/kettu-seisoo.webp"
    alt=""
    width={432}
    height={1325}
    priority
    className="absolute bottom-0 right-[0%] h-[92%] w-auto max-w-none object-contain opacity-40"
    style={{
      WebkitMaskImage: "linear-gradient(to left, #000 84%, transparent 100%)",
      maskImage: "linear-gradient(to left, #000 84%, transparent 100%)",
    }}
  />
</div>
          <div className="relative z-[1] mx-auto max-w-[1180px] px-5 sm:px-6">
            <div className="grid items-center gap-6 md:grid-cols-[1.04fr_0.96fr] md:gap-8 lg:grid-cols-2">
              <div>
                <div className="flex items-center gap-3">
                  <span className="font-display text-[11.5px] font-bold uppercase tracking-[0.18em] text-accentDark">
                    Ketuttaako maksaa liikaa? 
                  </span>
                </div>

                {/*
                  Otsikko on antiikvaa ja normaalipainoista tarkoituksella.
                  Kun otsikko ei ole lihava, sivun painavin elementti on
                  oranssi nappi — ja katse menee sinne, mistä palkkio tulee.
                  Kursivoitu kultainen sana on sivun ainoa koristeellinen ele.

                  OTSIKOSSA ON PAKKO LUKEA "SÄHKÖSOPIMUS".

                  Tässä luki aiemmin pelkkä slogan "Anna ketun Kilpailuttaa
                  puolestasi." Se on hyvä slogan mutta huono H1: sivun
                  tärkeimmässä otsikossa ei ollut sitä sanaa, jolla tätä
                  sivua haetaan, eikä hakukone voi arvata sitä brändin
                  nimestä, jota kukaan ei vielä hae. Slogan ei kadonnut,
                  se on otsikon yläpuolisessa silmäkulmassa.

                  Samalla korjaantui iso alkukirjain keskellä lausetta:
                  "Kilpailuttaa" näytti kirjoitusvirheeltä, vaikka se oli
                  korostus. Korostus tehdään nyt värillä, ja ainoa iso
                  kirjain keskellä lausetta on Kettu, joka on erisnimi.
                */}
                <h1 className="mt-4 max-w-[22ch] font-hero text-[2.7rem] leading-[1.05] text-cream sm:text-[3.1rem] sm:leading-[1.03] md:text-[3.5rem]">
                  <span className="whitespace-nowrap">Anna ketun</span>{" "}
                  <br className="lg:hidden" />
                  {/* Korostus on lämmintä kultaa, ei toista oranssia:
                      oranssilla pohjalla oranssi korostus ei erotu. */}
                  <span className="whitespace-nowrap lg:whitespace-normal">
                    <em className="text-goldInk">Kilpailuttaa</em>
                    <br className="lg:hidden" /> puolestasi. 
                  </span>
                </h1>

                <p className="mt-5 max-w-[48ch] text-[15.5px] leading-relaxed text-ink/85 sm:text-[16.5px]">
                  Kettu kilpailuttaa jokaisen sähkösopimuksen todellisen vuosihinnan
                  juuri sinun kulutuksellasi ja näyttää, kuinka paljon voit säästää
                  vaihtamalla.
                </p>

                {/*
                  Mobiilissa Kettu ja luottamusrivi vierekkäin, jotta CTA mahtuu
                  alle. `items-start`, koska Kettu on lähes kaksi kertaa listan
                  korkuinen: `items-end` pudotti listan alas ja jätti ingressin
                  alle ison tyhjän aukon, jolloin teksti näytti katkeavan.
                  Negatiivinen alamarginaali antaa Ketun roikkua CTA-rivin
                  suuntaan, ettei kuva kasvata osiota turhaan.
                */}
                <div className="mt-6 flex items-start gap-3">
                  {/*
                    LUPAUKSET, JOTKA VOI AVATA.

                    Aiemmin nämä kolme olivat pelkkää tekstiä. Kolme perustelematonta
                    lupausta näyttää samalta kuin minkä tahansa myyntisivun luvut,
                    ja epäluuloinen lukija ohittaa ne — pahimmillaan ne heikentävät
                    luottamusta sen sijaan että kasvattaisivat sitä.

                    Kun jokaisen perässä on ⓘ, joka avaa perustelun, väitteestä
                    tulee tarkistettava. Se on koko sivun idea pienoiskoossa: kettu
                    näyttää laskutoimituksensa. Erityisen tärkeä on keskimmäisen
                    perustelu, joka kertoo poikkeuksen (määräaikaisen purku voi
                    maksaa) — myönnetty poikkeus ostaa uskottavuutta kaikelle
                    muulle sivulla sanotulle. Kohderyhmä on 40–60-vuotiaat, jotka
                    ovat nähneet tarpeeksi liian hyviä lupauksia.

                    Toteutus on painallus eikä hover, koska puolet kävijöistä on
                    mobiilissa eikä hoveria ole olemassa.
                  */}
                  <ul className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:gap-x-5 sm:gap-y-2">
                    {HERO_CLAIMS.map((t, i) => {
                      const open = openClaim === i;
                      return (
                        <li key={t.text}>
                          <button
                            onClick={() => setOpenClaim(open ? null : i)}
                            aria-expanded={open}
                            /*
                              Lupaukset ovat nyt reunustettuja pillereitä.
                              Pelkkänä tekstirivinä ne lukivat luettelona,
                              jonka silmä ohittaa; reunus tekee niistä
                              kosketeltavia, ja juuri se saa lukijan
                              avaamaan perustelun. Avattu perustelu on
                              sivun uskottavin hetki, joten sen avaamisen
                              todennäköisyys on suoraan tuottoa.
                            */
                            className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-left text-[13.5px] font-semibold transition-colors ${
                              open
                                ? "border-goldInk/70 bg-cream/15 text-cream"
                                : "border-line/60 text-ink/85 hover:border-line hover:bg-cream/10 hover:text-cream"
                            }`}
                          >
                            <t.icon size={15} className={`shrink-0 ${open ? "text-goldInk" : "text-ink/65"}`} aria-hidden />
                            {t.text}
                            <Info size={12} className={`shrink-0 ${open ? "text-goldInk" : "text-ink/55"}`} aria-hidden />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
             
                </div>

                <AnimatePresence initial={false}>
                  {openClaim !== null && (
                    <motion.div
                      key={openClaim}
                      initial={reduce ? false : { height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={reduce ? undefined : { height: 0, opacity: 0 }}
                      transition={{ duration: 0.22, ease: "easeOut" }}
                      className="overflow-hidden"
                    >
                      <p className="mt-3 max-w-[52ch] rounded-r-lg border-l-[3px] border-goldInk bg-cream/12 py-2.5 pl-3.5 pr-3 text-[13px] leading-relaxed text-ink/90">
                        {HERO_CLAIMS[openClaim].why}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/*
                  Mobiilissa herossa ei ollut lainkaan näkyvää toimintakehotusta.
                  Nappi on koko leveydeltä, koska peukalo osuu siihen varmasti.
                */}
                <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
                  <a
                    href="#vertailu"
                    onClick={markQuizStarted}
                    className="btn-ember inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 font-display text-[15.5px] font-bold text-onEmber md:hidden"
                  >
                    Laske oma hintasi
                    <TrendingDown size={16} aria-hidden />
                  </a>
                  {/*
                    ALARIVI ON KOLME ESTETTÄ POIS ALTA, EI KOLME KEHUA.

                    Rivi seisoo heti kilpailutusnapin vieressä, eli juuri
                    siinä kohdassa jossa epäröinti syntyy. Jokainen kolmesta
                    vastaa yhteen kysymykseen, joka pysäyttää suomalaisen
                    kävijän vertailusivulla: maksaako tämä, joudunko
                    luovuttamaan tietoni, ja onko järjestys ostettu.

                    Erotin on kultaa, jotta kolme väitettä lukee kolmena
                    eikä yhtenä harmaana rivinä. Teksti pysyy pienenä ja
                    vaimeana tarkoituksella — sen tehtävä on poistaa este,
                    ei kilpailla napin kanssa katseesta.
                  */}
                  <p className="text-[13px] font-medium text-ink/80">
                    Ilmainen
                    <span className="mx-2 text-goldInk/70" aria-hidden>·</span>
                    Ei tunnistautumista
                    <span className="mx-2 text-goldInk/70" aria-hidden>·</span>
                    Puolueeton vertailu
                  </p>
                </div>
              </div>

              {/*
                Oikea palsta: Kettu ja reaaliaikainen pörssihinta vierekkäin.
                Elävä luku maskotin vieressä sitoo brändin ja tosiasian yhteen
                — hupaisa kettu, ammattimainen data. Mobiilissa Kettu on jo
                ingressin vieressä, joten tässä on vain hintalaatikko.

                Uusi kuva on tehty nojaavaa asentoa varten. Kettu on vasemmalla,
                hintalaatikko oikealla ja niiden reunat limittyvät vain käden
                kohdalta. Taulukon alareuna kulkee Ketun kanssa samassa linjassa,
                jolloin kyynärpää lepää luontevasti kortin vasemman yläreunan
                päällä eikä peitä hintaa.
              */}
              <div className="mx-auto flex w-full max-w-[420px] flex-col md:max-w-none md:flex-row md:items-end md:justify-end md:gap-0">
                <SpotPriceLive className="order-2 z-10 mt-6 hidden md:-ml-3 md:mb-1 md:mt-0 md:block md:w-[14rem] md:shrink-0 lg:-ml-7 lg:mb-0 lg:min-h-[20rem] lg:w-[18rem]" />

                <motion.div
                  initial={reduce ? false : { opacity: 0, y: 24, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ type: "spring", stiffness: 120, damping: 18 }}
                  className="order-1 z-20 hidden shrink-0 md:flex lg:relative lg:left-12"
                >
                  {/*
                    Poosi on sähköön sidottu: hehkulamppu kertoo vertikaalin
                    ja oikea käsi nojaa suoraan vieressä olevaan spot-hintaan.

                    EI HEHKUA TYÖPÖYTÄNÄKYMÄSSÄ. Tässä oli `halo-glow`,
                    kermanvaalea kehä maskotin takana. Perustelu oli, että
                    hahmo irtoaa oranssista vyöstä valoarvolla. Leveällä
                    ruudulla se ei toiminut: vyö on siinä niin korkea, että
                    kehä mahtui kokonaan näkyviin pyöreänä vaaleana läiskänä
                    hahmon takana, eikä lukenut valona vaan taustagrafiikkana.
                    Kettu irtoaa vyöstä jo pelkällä varjolla.

                    MOBIILISSA HEHKU JÄÄ (ks. `md:hidden`-versio ylempänä).
                    Kapealla ruudulla kehä leikkautuu reunoista, jolloin se
                    lukee valona eikä muotona — ja siellä hahmo on isompi
                    suhteessa vyöhön, joten irtoaminen tarvitsee apua.

                    Varjo on tummanruskea, ei musta: musta varjo oranssilla
                    lukisi likana.
                  */}
                  <Image
                    src="/sahkohero.png"
                    alt="Kettu pitelemässä hehkulamppua ja nojaamassa pörssisähkön hintataulukkoon"
                    width={1024}
                    height={1536}
                    priority
                    className="relative h-[360px] w-auto drop-shadow-[0_26px_44px_rgba(80,28,2,0.5)] lg:h-[480px]"
                  />
                </motion.div>
              </div>
            </div>
          </div>

          <SpotCurve className="pointer-events-none absolute inset-x-0 bottom-0 opacity-40" />

          {/* Oranssi vyö kaartuu vaaleaan vertailuun ketunhännän muotoisena.
              `theme-light` kääreessä, jotta `--c-paper` ratkeaa alapuolisen
              vyöhykkeen vaaleaksi eikä tämän osion oranssiksi. */}
          <div className="theme-light">
            <TailSweep fill="rgb(var(--c-paper))" height={64} />
          </div>
        </section>

        {/*
          Laskuri on puhtaan valkoinen kortti TUMMAN heron päällä, ja se
          istuu tarkoituksella vyöhykkeiden rajan päällä.

          MIKSI NÄIN: tämä on koko sivun vahvin ankkuri. Kirkas kortti
          tummaa vasten on suurin valoarvoero, mitä sivulla on, joten katse
          osuu työkaluun ennen kuin se ehtii lukea otsikkoa — ja työkalun
          käyttö on ainoa polku palkkioklikkiin. Sama laite on käytössä
          sahkon-kilpailutus.fi:llä (valkoinen logokortti tumman heron
          rajalla), ja se on heidän sivunsa toimivin yksittäinen elementti:
          rajan päälle asetettu kortti sitoo kaksi vyöhykettä yhteen sen
          sijaan että ne näyttäisivät kahdelta eri sivulta.

          `theme-light` tekee kortista vaalean saarekkeen tummalla sivulla.
          Ulompi `bg-paper`-kääre kantaa vaalean taustan siitä eteenpäin;
          `pt-px` estää negatiivista marginaalia romahtamasta kääreen läpi,
          jolloin kortti nousee heron päälle mutta tausta pysyy paikallaan.
        */}
        <div className="theme-light bg-paper pt-px">
          <div
            id="vertailu"
            className="relative z-20 mx-auto -mt-20 max-w-[1180px] scroll-mt-24 px-4 sm:px-6 md:-mt-24"
          >
            {estimator(true)}
          </div>
        </div>
        </>
      )}

      {!withHero && (
        <div id="vertailu" className="mx-auto max-w-[1180px] scroll-mt-24 px-4 sm:px-6">
          {heading && <h2 className="font-display text-2xl font-bold text-ink sm:text-3xl">{heading}</h2>}
          {intro && <p className="mt-2 max-w-2xl text-ink/70">{intro}</p>}
          <div className={heading ? "mt-5" : ""}>{estimator(false)}</div>
        </div>
      )}

      {/*
        PORTIN TAKANA: MITÄ RUUDULLA ON, KUN SOPIMUKSIA EI VIELÄ NÄYTETÄ.

        Tyhjä väli kyselyn alla olisi pahin mahdollinen ratkaisu: käyttäjä
        näkisi lomakkeen ja sen alla ei-mitään, eikä hänellä olisi yhtään
        syytä täyttää sitä. Tähän tulee siis vastaus kysymykseen "miksi
        vastaan näihin".

        Tässä oli aiemmin kolme sinettimerkkiä. Ne poistettiin, koska
        niiden kolme väitettä lukevat jo sanoina samassa ruudussa: kaksi
        vieressä olevassa kappaleessa ja kaikki kolme laskurin
        lupausrivillä. Sama lupaus kolmesti yhdellä ruudulla ei vahvista
        sitä vaan alkaa kuulostaa vakuuttelulta. Tilalla on Kettu, joka
        on ainoa merkki, jonka takana tällä sivustolla oikeasti ollaan.
      */}
      {/*
        TÄMÄ ON PORTIN TAKANA -TILA, ELI SE MITÄ ETUSIVUN KÄVIJÄ NÄKEE
        ENNEN KUIN KYSELY ON TÄYTETTY. Aihesivuilla `gated` on epätosi,
        joten siellä tätä ei näy koskaan. Tämä on siis etusivun ainoa
        tuloslistan paikalla oleva sisältö ennen vastauksia — jos tähän
        koskee, koske harkiten: se on viimeinen ruutu ennen kuin kävijä
        joko täyttää kyselyn tai poistuu.
      */}
      {!showResults && !loadingResults && (
        <section className="theme-light bg-paper pt-14">
          {/*
            KETTU SYTYTTÄÄ LAMPUN PANEELIN SISÄLLÄ, REUNASTA REUNAAN.

            Tässä oli aiemmin vaakakuva, jossa Kettu kurkisti paneelin
            reunan yli. Kuva oli siksi paneelin ULKOPUOLELLA sisaruksena
            ja asemoitu sen päälle — `.pelt-surface` asettaa CSS:ssä
            `overflow: hidden`, joten mikään sisältä ei voi ylittää reunaa.

            Uusi kuva on pystykuva, jossa hahmo kurkottaa YLÖS. Sitä ei voi
            pudottaa vanhaan paikkaan: 240 pikselin korkuisena kohotettu
            käsi ja kipinät kutistuisivat tunnistamattomiksi, eikä seisova
            hahmo nojaa mihinkään. Kuva on siksi nyt paneelin SISÄLLÄ
            normaalina taittoelementtinä.

            KAKSI LEIKKAUSKOHTAA OSUU TARKALLEEN PANEELIN REUNOIHIN.
            Kuvan ylin kymmenys on pelkkää riippujohtoa ja alareuna on
            leikattu reidestä. `-mt-10` kumoaa paneelin `pt-10`:n, jolloin
            johto lähtee ylhäältä paneelin reunasta — lamppu näyttää
            roikkuvan katosta paneelin yläpuolelta. Paneelista poistettiin
            alapehmuste kokonaan (`pb` on nyt tekstisarakkeella), jolloin
            hahmon alaleikkaus osuu alareunaan ja hän nousee paneelin
            takaa. Vapaasti leijuessaan kumpikin pää näyttäisi katkaistulta.

            MIKSI NÄIN YLIPÄÄTÄÄN: tämä paneeli on portti. Se kertoo, ettei
            hintoja näytetä ennen vastauksia, ja se on hetki jolloin osa
            kävijöistä poistuu näkemättä yhtään hintaa. Sytytetty lamppu ja
            työkaluvyö kertovat sekunnissa, että kyse on sähköstä ja että
            joku hoitaa homman puolestasi — kurkistava kettu ei kertonut
            kumpaakaan.

            Mobiilissa hahmo on tekstin YLÄPUOLELLA ja matalampi (340 px).
            Perustelut ovat FoxSlotin kohdalla alempana — lyhyesti: vain
            ylhäällä kuvan yläleikkaus osuu paneelin reunaan, ja vain
            silloin lamppu roikkuu jostakin.
          */}
          <div className="relative mx-auto max-w-[1180px] px-4 sm:px-6">
            <div className="pelt-surface overflow-hidden rounded-3xl border border-gold/30 px-6 pt-10 sm:px-10">
              <div className="relative z-[1] flex flex-col items-center gap-4 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
                <div className="max-w-md pb-10 text-center lg:self-center lg:text-left">
                  <p className="flex items-center justify-center gap-2.5 font-display text-[11.5px] font-bold uppercase tracking-[0.18em] text-accentDark lg:justify-start">
                    <Lock size={13} aria-hidden /> Sopimukset avautuvat vastausten jälkeen
                  </p>
                  <p className="mt-3 font-hero text-[1.7rem] leading-[1.12] text-ink sm:text-[2rem]">
                    Kettu etsii sinulle halvimman sähkösopimuksen.
                  </p>
                  <p className="mt-3 text-[14.5px] leading-relaxed text-ink/75">
                    Käymme läpi Suomen suurimpien yhtiöitten sähkösopimukset ja
                    laskemme hinnan juuri sinun kulutuksellasi. Näet heti, mikä
                    sopimus on tämän hetken halvin. Yhteystietoja ei kysytä
                    missään vaiheessa.
                  </p>
                  <p className="mt-4 font-data text-[13px] font-semibold text-goldInk">
                    {plans.length} sopimusta odottaa vertailua
                  </p>
                </div>

                {/*
                  `!h-` on tarkoituksellinen: FoxSlot asettaa korkeuden
                  tyylimääreenä, ja vain !important-luokka voi kääntää sen
                  näyttökoon mukaan. Korkeus 470 on valittu niin, että
                  hahmo täyttää paneelin ylhäältä alas kun `-mt-10` on
                  kumonnut yläpehmusteen.

                  MOBIILISSA KUVA ON TEKSTIN YLÄPUOLELLA (`order-first`).

                  Kuva on rajattu niin, että sen ylin kaistale on pelkkää
                  riippujohtoa: se on TARKOITUS leikata paneelin yläreunaan,
                  jolloin lamppu näyttää roikkuvan katosta paneelin
                  yläpuolelta. Kun kuva oli mobiilissa tekstin ALLA, tuo
                  leikkaus osui keskelle paneelia — johto alkoi tyhjästä
                  ilmasta ja koko ele hajosi: hahmo kurkotti kohti lamppua,
                  joka ei roikkunut mistään. Ylhäällä sama 40 pikselin
                  ylitys (`-mt-10` kumoaa paneelin `pt-10`:n) osuu taas
                  reunaan, ja kuva lukee samoin kuin työpöydällä.

                  ALAREUNA HÄIVYTETÄÄN maskilla, koska kuva on leikattu
                  reidestä. Työpöydällä tuo leikkaus piiloutuu paneelin
                  alareunaan, mutta mobiilissa kuvan alle tulee teksti,
                  jolloin suora vaakaviiva reiden kohdalla näyttäisi
                  rajatulta valokuvalta. Pehmeä häivytys lukee valon
                  jatkumona eikä virheenä. `-webkit-mask-image` on pakko
                  toistaa: Safari ei tunne pelkkää `mask-image`-muotoa, ja
                  Safari on tällä sivustolla se selain, jolla mobiilikävijä
                  todennäköisimmin saapuu.

                  Työpöydällä (`lg:`) molemmat kumotaan: siellä alkuperäinen
                  asettelu toimii jo, eikä ehjää kuvaa kannata häivyttää.
                */}
                <FoxSlot
                  id="laskuri"
                  height={470}
                  className="pointer-events-none order-first -mt-10 shrink-0 !h-[340px] drop-shadow-[0_10px_24px_rgba(90,45,10,0.14)] [-webkit-mask-image:linear-gradient(to_bottom,#000_78%,transparent_100%)] [mask-image:linear-gradient(to_bottom,#000_78%,transparent_100%)] lg:order-none lg:!h-[470px] lg:[-webkit-mask-image:none] lg:[mask-image:none]"
                />
              </div>
            </div>
          </div>
        </section>
      )}

      {/*
        TULOSLISTA ON AINA SIVUN HTML:SSÄ, MUTTA PIILOSSA KUNNES
        "NÄYTÄ SOPIMUKSET" ON PAINETTU (Jessen päätös 21.12.2026).

        `hidden`-luokka EIKÄ ehtolause. Tämä on tärkein yksittäinen
        rivi koko muutoksessa: ehtolause poistaisi sopimukset sivun
        HTML:stä, ja juuri siitä syystä kyselyportti purettiin
        13.12.2026. Googlebot ei silloin nähnyt päävertikaalin
        sivulta yhtään sopimusta.

        `hidden` on `display: none`, eli sisältö on palvelimen
        lähettämässä HTML:ssä ja hakukone lukee sen. Avattavan lohkon
        takana oleva sisältö on sallittua. Kiellettyä olisi lähettää
        robotille eri sisältöä kuin kävijälle, eikä tässä tehdä niin:
        HTML on sama, ja kävijä saa listan näkyviin yhdellä
        painalluksella.

        Aihesivuilla ja sopimussivuilla (`withHero` epätosi) ei ole
        laskuria eikä nappia, joten siellä lista on aina näkyvissä.
      */}
      {showResults && (
      <section
        ref={resultsTopRef}
        className={`theme-light scroll-mt-20 bg-paper ${withHero ? "pt-14" : "pt-10"} ${
          withHero && !nayta ? "hidden" : ""
        }`}
      >
        <div className="mx-auto max-w-[1180px] px-4 sm:px-6">
          {/*
            "ÄLÄ VAIHDA" — SIVUN AINOA JÄLJELLE JÄÄVÄ YLÄLAATIKKO.

            Tämän yläpuolella oli aiemmin "Ketun löytö sinun luvuillasi"
            -laatikko, joka nimesi halvimman sopimuksen omalla napillaan.
            Se poistettiin, koska Ketun suositus on nyt sama sopimus: kaksi
            laatikkoa peräkkäin sanoi saman asian kahteen kertaan, työnsi
            suosituksen alemmas ruudulla ja pakotti kävijän valitsemaan
            kahdesta napista, jotka veivät samaan paikkaan. Kaksi
            samannäköistä kehotusta ei tuota kahta klikkiä vaan yhden
            epäröinnin.

            TÄMÄ TILA EI KUITENKAAN SAA KADOTA MUKANA. Kun asiakkaan oma
            sopimus on jo halvempi, palvelu sanoo sen suoraan ja luopuu
            omasta palkkiostaan — se on sivun tärkein luottamussignaali ja
            ainoa hetki, jossa kävijä oikeasti uskoo kaiken muunkin.
            Suosituspaneeli on tässä tilassa piilotettu, joten ilman tätä
            palikkaa ruudulla ei lukisi yhtään mitään.

            Kettu tulee mukaan kämmen ylöspäin: kuva tekee kieltäytymisestä
            luonteenpiirteen eikä pelkän ilmoituksen, ja juuri sen takia
            kävijä palaa ensi vuonna takaisin.

            UMPIKUJA KORJATTIIN, VERDIKTIÄ EI MUUTETTU. Laatikossa luki
            aiemmin pelkkä "Älä vaihda nyt", eikä sen jälkeen ollut mitään
            tehtävää: kävijä oli antanut kulutuksensa ja hintansa ja sai
            vastauksena kiellon. Rehellinen kielto on yhä oikea vastaus,
            mutta se ei saa olla koko vastaus. Nyt laatikko näyttää myös
            luvut joihin verdikti perustuu (oma hinta ja nimetty halvin
            vertailussa), ja antaa sen ainoan tehtävän joka tässä tilassa
            on aidosti hyödyllinen: tarkista oman sopimuksesi päättymispäivä.

            Miksi juuri se: tähän tilaan päädytään lähes aina hyvän
            määräaikaisen tai kampanjahinnan takia, ja molemmat päättyvät.
            Kävijä, joka poistuu tietäen milloin hänen kannattaa palata,
            on tuoton kannalta arvokkaampi kuin kävijä joka painostettiin
            vaihtamaan huonompaan — jälkimmäinen on peruutus ja menetetty
            luottamus, edellinen paluukäynti.

            Ostokehotusta tähän EI lisätä. Suosituspaneeli pysyy piilossa
            tässä tilassa: "älä vaihda" ja oranssi "Tee sopimus" vierekkäin
            mitätöisivät toisensa, ja koko laatikon arvo on siinä, että se
            luopuu palkkiosta näkyvästi. Vertailulista on silti alla
            kokonaisuudessaan, joten kävijä pääsee itse katsomaan luvut.
          */}
          {alreadyGood && currentAnnual !== null && (
            <div className="flex w-full max-w-2xl items-center gap-5 rounded-2xl border border-gold/35 bg-white px-6 py-5 shadow-card sm:rounded-[20px]">
              <FoxSlot id="alaVaihda" height={150} className="hidden shrink-0 sm:block" />
              <div>
                <p className="flex items-center gap-2 text-[11.5px] font-semibold uppercase tracking-[0.14em] text-goldInk">
                  <ShieldCheck size={14} aria-hidden /> Ketun rehellinen vastaus
                </p>
                {/* Väite on tarkka: laatikko näkyy vain kun asiakkaan oma
                    ensi kuun hinta voittaa jokaisen vertailun sopimuksen
                    ensi kuun hinnan. Sama mittari kuin korteissa. */}
                <p className="mt-2 font-display text-[16px] font-bold leading-snug text-ink">
                  Maksat jo vähemmän kuin yksikään vertailun sopimus.
                </p>

                {/* Verdikti ilman lukuja on pyyntö uskoa. Nimetty luku on
                    listasta tarkistettavissa sekunnissa, ja juuri se
                    tarkistettavuus on syy uskoa myös se kohta, jossa
                    palvelu luopuu palkkiosta. */}
                {cheapestNowPlan && (
                  <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-0.5 rounded-xl bg-mist px-3 py-2">
                    <span className="font-data text-[15.5px] font-bold text-ink">
                      sinä{" "}
                      {(currentAnnual / 12).toLocaleString("fi-FI", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}{" "}
                      € / kk
                    </span>
                    <span className="text-ink/30" aria-hidden>·</span>
                    <span className="font-data text-[15.5px] font-bold text-ink/70">
                      halvin{" "}
                      {(vertailuhinta(cheapestNowPlan) / 12).toLocaleString("fi-FI", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}{" "}
                      €
                    </span>
                    <span className="font-display text-[12px] font-semibold text-ink/50">
                      {cheapestNowPlan.provider} {cheapestNowPlan.name}
                    </span>
                  </div>
                )}

                <p className="mt-3 text-[13px] leading-relaxed text-ink/70">
                  Vaihtaminen ei kannata nyt. Tarkista sopimuksestasi, milloin
                  hintasi nousee, ja palaa silloin.
                </p>
              </div>
            </div>
          )}

          {/*
            KETUN SUOSITUS — kyselyn palkinto.

            MIKSI TÄMÄ ON OLEMASSA: kysely kysyy nyt neljä kertaa jotain.
            Jos vastauksena on pelkkä lajiteltu lista, käyttäjä on tehnyt
            työtä eikä saanut mitään takaisin — ja seuraavalla käynnillä
            hän ohittaa kyselyn. Yksi nimetty sopimus perusteluineen on se
            vastaus, jota neljä kysymystä lupasi.

            MIKSI SE ON TUOTON KANNALTA SIVUN TÄRKEIN LAATIKKO: kuusi
            korttia on juuri se määrä vaihtoehtoja, jossa päätös
            lykkääntyy "mietin illalla" -tilaan. Tämä paneeli tekee
            päätöksen valmiiksi ja tarjoaa napin samaan ruutuun.

            MIKSI SE ON REHELLINEN: valintaperuste on yksi lause —
            halvin vuosihinta kävijän omalla kulutuksella — ja sen voi
            tarkistaa listan ensimmäisestä kortista sekunnissa. Sama
            sopimus kantaa korteissa "Ketun valinta" -merkin, joten
            paneeli, merkki ja järjestys eivät voi riidellä keskenään.
            Jos asiakkaan oma sopimus on jo halvempi, tätä paneelia ei
            näytetä lainkaan — silloin ruudulla on "älä vaihda", eikä sen
            viereen kuulu ostokehotus.

            ANIMAATIO: pelkkä sisääntulo, ei odotusta eikä laskennan
            teatteria. Tekaistu "Kettu miettii…" -viive on käytetty
            temppu, mutta se on valehtelua sekunneista ja iäkkäälle
            käyttäjälle se näyttää jumittuneelta sivulta.
          */}
          {recommendedPlan && !alreadyGood && (
            <motion.div
              initial={reduce ? false : { opacity: 0, y: 22 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="theme-ember ember-surface relative overflow-hidden rounded-3xl border border-line shadow-lift"
            >
              <div className="relative z-[1] flex flex-col gap-6 p-5 sm:p-7 md:flex-row md:items-center">
                {/* Kettu tulee mukaan omalla ajoituksellaan: sama suunta,
                    hitusen myöhemmin, jotta katse osuu ensin tekstiin ja
                    vasta sitten hahmoon. */}
                <motion.div
                  initial={reduce ? false : { opacity: 0, scale: 0.9, rotate: -6 }}
                  animate={{ opacity: 1, scale: 1, rotate: 0 }}
                  transition={{ duration: 0.5, delay: reduce ? 0 : 0.12, ease: [0.22, 1, 0.36, 1] }}
                  className="shrink-0"
                >
                  {/* `width`/`height` ovat kuvan todelliset mitat (432×1325).
                      Aiemmin tässä luki 520×640, mikä ei vastannut mitään
                      tiedostoa — Next laski varausalueen väärässä
                      kuvasuhteessa, ja kortti nytkähti kun kuva latautui. */}
                  <Image
                    src="/kettu-seisoo.webp"
                    alt=""
                    width={432}
                    height={1325}
                    className="mx-auto h-32 w-auto object-contain md:h-40"
                  />
                </motion.div>

                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2.5 font-display text-[12px] font-bold uppercase tracking-[0.18em] text-goldInk">
                    <FoxPaw /> Ketun suositus sinulle
                  </p>

                  <h3 className="mt-3 font-hero text-[1.7rem] leading-[1.12] text-cream sm:text-[2.1rem]">
                    {recommendedPlan.provider} — {recommendedPlan.name}
                  </h3>

                  {/*
                    Perustelut KORVAAVAT aiemman kappaleen, eivät tule
                    sen lisäksi. Kappale sanoi saman asian proosana, ja
                    kaksi versiota samasta perustelusta olisi kasvattanut
                    paneelin korkeutta ilman että kävijä saa mitään uutta.
                    Kaksi saraketta pitää neljä riviä kahden rivin tilassa.
                  */}
                  <p className="mt-3 font-display text-[12px] font-bold uppercase tracking-[0.18em] text-goldInk">
                    Miksi Kettu suosittelee tätä?
                  </p>
                  <ul className="mt-2.5 grid max-w-[54ch] gap-x-6 gap-y-1.5 sm:grid-cols-2">
                    {recommendedReasons.map((r) => (
                      <li key={r} className="flex items-start gap-2 text-[14.5px] leading-snug text-ink/85">
                        <Check size={15} className="mt-[3px] shrink-0 text-goldInk" aria-hidden />
                        {r}
                      </li>
                    ))}
                  </ul>

                  {/* Luvut nostetaan omaksi rivikseen: suosituksen pitää
                      kestää tarkistus samassa ruudussa, jossa se annetaan. */}
                  <div className="mt-5 flex flex-wrap items-center gap-x-7 gap-y-3">
                    <div>
                      {/* ISO LUKU ON SAMA, JOLLA VALINTA TEHTIIN, ELI ENSI
                          KUUN HINTA. Jos paneelin näkyvin luku olisi eri
                          kuin se, jolla suositus laskettiin, lukija ei
                          voisi tarkistaa kumpaakaan. */}
                      <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-goldInk">
                        {recommendedPlan.campaign
                          ? `Ensimmäiset ${recommendedPlan.campaign.months} kk`
                          : "Arvio sinulle"}
                      </p>
                      <p className="mt-0.5 font-display font-data font-price text-[2rem] font-extrabold leading-none tracking-tight text-cream">
                        {(vertailuhinta(recommendedPlan) / 12).toLocaleString("fi-FI", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}{" "}
                        €
                        <span className="ml-1 text-[15px] font-semibold text-ink/75">/ kk</span>
                      </p>
                    </div>
                    <div>
                      {/* Iso luku on kampanjahinta, eli se loppuu. Tämä
                          rivi kertoo mihin se nousee: ilman sitä paneeli
                          lupaisi hinnan, joka nousee ilman varoitusta, ja
                          se nousu on tämän alan yleisin pettymys. */}
                      <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-goldInk">
                        {recommendedPlan.campaign ? "Sitten" : "Vuodessa"}
                      </p>
                      <p className="mt-0.5 font-display font-data text-[1.35rem] font-bold leading-none text-cream">
                        {recommendedPlan.campaign
                          ? `${(normalAnnualCost(recommendedPlan, kwh) / 12).toLocaleString("fi-FI", {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })} € / kk`
                          : `${annualCost(recommendedPlan, kwh).toLocaleString("fi-FI", {
                              maximumFractionDigits: 0,
                            })} €`}
                      </p>
                    </div>
                    {/*
                      SÄÄSTÖLUKU NÄKYY VAIN KUN SE ON TOSI.

                      Kolmas paikka jää tyhjäksi, jos kävijä ei ole kertonut
                      nykyistä hintaansa. Tässä oli hetken kehotuslaatikko
                      ("Säästösi euroina" + nappi), mutta se ei jää: paneelin
                      tehtävä on esittää yksi vastaus ja yksi nappi. Toinen,
                      kilpaileva nappi aivan "Tee sopimus" -napin vieressä
                      jakaa katseen juuri siinä kohdassa, jossa tuotto
                      syntyy — ja se toinen nappi vie pois päätöksestä
                      takaisin lomakkeeseen.

                      SYÖTTÖ EI KATOA MINNEKÄÄN: nykyisen hinnan kenttä on
                      laskurissa ("Nykyinen sopimuksesi"), eli se kävijä joka
                      haluaa oman säästölukunsa löytää sen yhä. Kun hinta on
                      annettu, luku liukuu tähän paikkaan.

                      VAIHTO ON PEHMEÄ, EI HYPPY. `AnimatePresence` +
                      `popLayout`: luku liukuu paikalleen sen sijaan että
                      paneeli nytkähtäisi uuteen korkeuteen. Nytkähdys juuri
                      ostonapin vieressä lukee virheeksi, eikä virheeltä
                      näyttävää nappia paineta.
                    */}
                    <AnimatePresence mode="popLayout" initial={false}>
                      {currentAnnual !== null && currentAnnual > recommendedAnnual ? (
                        <motion.div
                          key="saasto"
                          initial={reduce ? false : { opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={reduce ? undefined : { opacity: 0, y: -10 }}
                          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                        >
                          {/* Säästö on ero KUUKAUDESSA, koska molemmat luvut
                              joista se lasketaan ovat ensi kuun hintoja.
                              Vuosiluku olisi tässä ekstrapolaatio: se
                              olettaisi kampanjan jatkuvan koko vuoden, eikä
                              se jatku. Kampanjan jälkeinen hinta lukee
                              vieressä, joten lukija näkee itse mihin asti
                              tämä säästö on voimassa. */}
                          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-goldInk">
                            Säästö nykyiseesi
                          </p>
                          <p className="mt-0.5 font-display font-data text-[1.35rem] font-bold leading-none text-cream">
                            {(savingCounted / 12).toLocaleString("fi-FI", {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}{" "}
                            € / kk
                          </p>
                        </motion.div>
                      ) : null}
                    </AnimatePresence>
                  </div>

                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    {/* `theme-light` kääre: kermanapin sisällä `bg-white`
                        pitää piirtyä vaaleana eikä oranssina. Ks. CLAUDE.md
                        huomautus ember-ansasta. */}
                    <div className="theme-light">
                      <AffiliateButton
                        href={recommendedPlan.affiliateUrl}
                        cardId={recommendedPlan.id}
                        placement="energy-suositus"
                        analytics={{
                          category: "electricity",
                          provider: recommendedPlan.provider,
                          plan: recommendedPlan.name,
                        }}
                        variant="inverse"
                      >
                        Tee sopimus
                      </AffiliateButton>
                    </div>
                    <a
                      href={`/sahkosopimukset/sopimus/${recommendedPlan.slug}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-cream/40 px-5 py-3.5 font-display text-[14.5px] font-bold text-cream transition-colors hover:bg-cream/10"
                    >
                      Tutustu sopimukseen <ArrowRight size={15} aria-hidden />
                    </a>
                  </div>

                  {/*
                    Mihin nappi vie. Epäselvyys siitä, mitä klikin
                    takana tapahtuu, on tässä kohdassa yleisin syy jättää
                    painamatta: osa pelkää tekevänsä sitovan sopimuksen
                    vertailusivulla. Yksi lause poistaa sen — ja se on
                    myös totta, sopimus syntyy vasta yhtiön omilla
                    sivuilla.
                  */}
                  <p className="mt-3 text-[13px] text-ink/70">
                    Sopimus tehdään sähköyhtiön omilla sivuilla.
                  </p>
                </div>
              </div>
            </motion.div>
          )}

          {/*
            SUOSITTELIJA NÄKYY VAIN SILLE, JOKA EI OLE VIELÄ VASTANNUT.

            Tässä oli aiemmin myös "Vaihda hintatoivettasi" -versio samasta
            palkista niille, jotka olivat jo vastanneet kyselyn neljänteen
            kysymykseen. Se poistettiin: vastanneelle palkki ei tarjonnut
            mitään uutta, koska saman rajauksen voi vaihtaa yhdellä klikillä
            heti alapuolen suodatinriviltä (Kaikki / Pörssisähkö / Kiinteä
            hinta). Kaksi tapaa tehdä sama asia peräkkäin ei lisää
            hallinnan tunnetta vaan siirtää tuloslistaa alemmas — ja jokainen
            ruudullinen tuloslistan ja "Tee sopimus" -napin välissä maksaa
            klikkejä.

            Palkkia EI saa poistaa kokonaan: vastaamattomalle se on ainoa
            sisäänkäynti pörssi/kiinteä-suositukseen (CLAUDE.md, CRO-kohta 5).
          */}
          {!showAdvisor && !advice ? (
            <button
              onClick={() => setShowAdvisor(true)}
              className="mt-4 flex w-full items-center gap-4 rounded-3xl border border-line bg-white p-4 text-left transition-all hover:border-accent/40 hover:shadow-cardHover active:scale-[0.995] sm:p-5"
            >
              <Image
                src="/kettu-naama.webp"
                alt=""
                width={852}
                height={935}
                className="h-12 w-12 shrink-0 object-contain"
              />
              <span className="flex-1">
                <span className="block font-display text-[15px] font-bold text-ink">
                  Epäröitkö, kumpi sopii: pörssisähkö vai kiinteä?
                </span>
                <span className="mt-0.5 block text-[13px] text-ink/70">
                  Vastaa yhteen kysymykseen, niin Kettu suosittelee ja rajaa listan.
                </span>
              </span>
              <span className="shrink-0 font-display text-[13.5px] font-bold text-accentDark">Avaa</span>
            </button>
          ) : showAdvisor ? (
          <div className="mt-4 rounded-3xl border border-line bg-white p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <p className="font-display text-[15px] font-bold text-ink">
                Epäröitkö, kumpi sopii: pörssisähkö vai kiinteä hinta?
              </p>
              <button
                onClick={() => setShowAdvisor(false)}
                className="inline-flex shrink-0 items-center gap-1 text-[12px] text-ink/60 hover:text-ink"
              >
                <X size={13} aria-hidden /> Sulje
              </button>
            </div>
            {/* SAMA PALIKKA KUIN KYSELYN VAIHEESSA 4. Kaksi eri versiota
                samasta kysymyksestä tuottaisi kaksi totuuden lähdettä:
                kyselyssä annettu vastaus ei näkyisi täällä valittuna, ja
                käyttäjä vastaisi samaan asiaan kahdesti eri sanoilla. */}
            <div className="mt-4">{prefBlock}</div>

            <AnimatePresence>
              {advice && (
                <motion.div
                  initial={reduce ? false : { opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={reduce ? undefined : { opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-gold/25 bg-gold/[0.08] p-4">
                    <div>
                      <p className="font-display text-[14.5px] font-bold text-goldInk">{advice.title}</p>
                      <p className="mt-1 max-w-lg text-[13px] leading-relaxed text-ink/80">{advice.why}</p>
                    </div>
                    {/*
                      Kysely asettaa suosituksen suodattimeksi jo
                      lähetyshetkellä, joten tässä napissa luki
                      lähes aina "näytä nämä" silloin kun ne olivat
                      jo näkyvissä — nappi, joka ei tee mitään, syö
                      luottamusta koko osiosta. Nyt se vaihtaa
                      suuntaa sen mukaan, onko rajaus päällä, eli
                      käyttäjä pääsee myös purkamaan sen.
                    */}
                    <button
                      onClick={() => setType(type === advice.type ? null : advice.type)}
                      className="btn-ember shrink-0 rounded-xl px-5 py-2.5 font-display text-[13.5px] font-bold text-onEmber transition-all active:scale-[0.98]"
                    >
                      {type === advice.type ? "Näytä myös muut sopimukset" : "Näytä nämä sopimukset"}
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          ) : null}

          {/*
            SUODATTIMET — YKSI VIERITETTÄVÄ RIVI, EI RIVIÄ + ERILLISTÄ NAPPIA.

            Aiemmin sopimustyypit olivat vieritettävässä listassa ja
            "Vain uusiutuva" oli sen ulkopuolella omana nappinaan oikeassa
            reunassa. Kapealla ruudulla `flex-wrap` pudotti sen omalle
            rivilleen, jolloin se näytti kuuluvan johonkin muuhun kuin
            suodattimiin — ja koska se oli listan ulkopuolella, se myös vei
            leveyttä pois vieritettävältä riviltä juuri siellä missä tilaa
            on vähiten. Nyt kaikki viisi suodatinta ovat samassa
            vieritettävässä rivissä.

            Ohut pystyviiva ennen uusiutuva-nappia säilyttää sen tiedon,
            jonka erillinen sijainti aiemmin kertoi: neljä ensimmäistä ovat
            toisensa poissulkevia sopimustyyppejä, viides on niiden päälle
            kytkettävä lisärajaus. Ilman viivaa käyttäjä olettaisi, että
            "Vain uusiutuva" korvaa valitun tyypin — ja ihmettelisi, miksi
            lista tyhjenee.
          */}
          <div className="mt-6">
            <div className="scrollbar-none -mx-1 flex items-center gap-1.5 overflow-x-auto px-1">
              {TYPE_TABS.map((t) => {
                const on = type === t.key;
                return (
                  <button
                    key={t.label}
                    onClick={() => setType(t.key as typeof type)}
                    aria-pressed={on}
                    className={`shrink-0 rounded-xl px-4 py-2.5 font-display text-[13.5px] font-semibold transition-all active:scale-[0.97] ${
                      /*
                        Aktiivinen suodatin on TUMMA, ei oranssi. Oranssi
                        laatta suodatinrivissä kilpaili "Tee sopimus"
                        -napin kanssa samasta katseesta aivan sen
                        yläpuolella, vaikka suodatin ei tuota palkkiota.
                        Tumma erottuu yhtä selvästi ja jättää oranssin
                        yksin sinne, mistä raha tulee.
                      */
                      on ? "bg-ink text-paper shadow-card" : "border border-line bg-white text-ink/70 hover:border-lineDark hover:text-ink"
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}

              <span aria-hidden className="mx-0.5 h-6 w-px shrink-0 self-center bg-line" />

              <button
                onClick={() => setGreenOnly(!greenOnly)}
                aria-pressed={greenOnly}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-4 py-2.5 font-display text-[13.5px] font-semibold transition-all active:scale-[0.97] ${
                  greenOnly ? "border-accent bg-accentSoft text-accentDark" : "border-line bg-white text-ink/70 hover:border-lineDark"
                }`}
              >
                {/*
                  SIVUSTON AINOA VIHREÄ — ja se on tässä tarkoituksella
                  rajattu yhteen 14 pikselin ikoniin.

                  Väripaletti on kaksi väriä (oranssi + kulta), ja sitä ei
                  ole syytä laajentaa. Uusiutuva sähkö on kuitenkin ainoa
                  kohta sivustolla, jossa väri on itse tieto eikä koriste:
                  vihreä lehti luetaan "uusiutuvaksi" ennen kuin tekstiä on
                  edes luettu, ja tämä nappi on rivin viimeinen — juuri se,
                  joka jää mobiilissa vierityksen taakse. Vihreä on ainoa
                  keino saada se löydetyksi ilman että se kilpailee "Tee
                  sopimus" -napin oranssin kanssa.

                  Sävy on tarkoituksella murrettu ja lämpimään taittava
                  (#3E7D52), ei kirkas ekovihreä: kirkas vihreä hiekan
                  päällä näyttää siltä kuin se olisi tullut toisesta
                  ohjelmasta. Arvo on kirjoitettu tähän suoraan eikä
                  tailwind.configiin nimenä — nimetty token leviäisi
                  seuraavassa komponentissa, yksittäinen luokka ei leviä
                  minnekään.
                */}
                <Leaf size={14} aria-hidden className="text-[#3E7D52]" /> Vain uusiutuva
              </button>
            </div>
          </div>

          {/*
            Tuloslistan ankkuri. Aiemmin tässä luki vain "6 sopimusta"
            harmaalla — lista alkoi ilman mitään, mihin silmä olisi
            tarttunut, ja suodattimien jälkeen oli epäselvää, mistä tulokset
            alkavat. Sama kolmiosainen ele kuin muissa osioissa (oranssi
            yläotsikko + ketunhäntä) merkitsee rajan, ja lukumäärä nousee
            omaksi väitteekseen: se kertoo, että vertailu oikeasti laskettiin
            juuri annetuilla luvuilla.
          */}
          <div
            ref={resultsRef}
            className="mt-6 flex flex-wrap items-end justify-between gap-3 border-t border-line pt-5"
          >
            <div>
              <p className="flex items-center gap-2.5 font-display text-[11.5px] font-bold uppercase tracking-[0.18em] text-accentDark">
                Tulokset kulutuksellasi
              </p>
              <p className="mt-1.5 font-display text-[17px] font-bold text-ink" aria-live="polite">
                {filtered.length} sopimusta ·{" "}
                {type === "fixed"
                  ? "halvin kahden vuoden hinta ensin"
                  : type === null
                    ? "pörssi nykyhinnalla, kiinteät kahden vuoden hinnalla"
                    : "halvin hinta nyt ensin"}
              </p>
            </div>
          </div>

          <LayoutGroup>
            {/*
              `grid-cols-1` ON PAKOLLINEN, EI TURHA TOISTO.

              Ilman sitä ruudukolla ei ole mobiilissa yhtään määriteltyä
              saraketta, jolloin selain tekee implisiittisen sarakkeen
              leveydellä `auto`. `auto` venyy leveimmän kortin
              min-content-mittaan — ja kortin ylärivissä on `truncate`-
              tekstejä, jotka ovat `white-space: nowrap`. Katkeamaton
              teksti kertoo min-contentiksi koko lauseen pituuden, joten
              sarake kasvoi 415 pikseliin 354 pikselin tilassa ja koko
              sivu valui 44 pikseliä yli ruudun: otsikot leikkautuivat
              reunasta ja sivua sai vierittää sivusuunnassa.

              `grid-cols-1` on Tailwindissa `repeat(1, minmax(0, 1fr))`.
              Se antaa nollan minimileveyden, jolloin sarake ei koskaan
              kasva säiliötään suuremmaksi ja `truncate` pääsee tekemään
              työnsä niin kuin oli tarkoitus.

              Vika näkyi vain puhelimessa — eli juuri siellä, missä
              suurin osa kävijöistä on.

              YKSI SARAKE KAIKILLA LEVEYKSILLÄ.

              Tässä oli `sm:grid-cols-2 lg:grid-cols-3`. Kolmen sarakkeen
              ruudukko näyttää vertailulta mutta ei toimi sellaisena:
              vierekkäisten korttien hinnat eivät osu samalle vaakalinjalle
              heti kun yhdessä on kampanjarivi ja toisessa ei, joten
              jokainen kortti on luettava erikseen. Puhelimessa sarakkeita
              oli joka tapauksessa vain yksi, ja pystykortti vei koko
              ruudun: yksi sopimus per pyyhkäisy, 24 pyyhkäisyä listan
              läpi. Sitä ei tehdä loppuun, eikä keskeytetty selaus päädy
              "Tee sopimus" -nappiin.

              Yksi sarake + vaakariviksi muutettu kortti (ks. PlanCard.tsx)
              laittaa hinnan, palkin ja napin samaan pystylinjaan joka
              rivillä. Vertailu on silloin katseen pudottaminen alaspäin.
            */}
            <motion.div layout={!reduce} className="mt-4 grid grid-cols-1 gap-3 pt-2">
              <AnimatePresence mode="popLayout">
                {(naytaKaikki ? naytettavat : naytettavat.slice(0, NAYTA_ALUKSI)).map((plan, i) => {
                  const cost = vertailuhinta(plan);
                  const isCheapest = plan.id === cheapestId;
                  const numero = i + 1;
                  /*
                    YKSI MERKKI, YKSI KORTTI: HALVIN SAA KETUN VALINNAN.

                    Merkkejä oli kaksi: kerma "Edullisin tällä hetkellä" ja
                    kulta "Ketun valinta", ja ne osuivat usein eri kortteihin.
                    Kun suositus on nyt aina halvin, kaksi merkkiä olisi
                    antanut samalle kysymykselle kaksi vastausta samalla
                    ruudulla — ja kultainen sinetti eri kortissa kuin
                    suosituspaneelin nimi luetaan ostetuksi nostoksi. Se on
                    tämän sivuston kallein yksittäinen epäilys.

                    Kulta jäi, kerma lähti, koska sinetti on se elementti,
                    joka erottaa Ketun taulukosta. Väite pysyy silti
                    tarkistettavana: merkin alarivi sanoo, että kyse on
                    halvimmasta kävijän omalla kulutuksella, eli sen voi
                    todeta kortin omista luvuista sekunnissa.
                  */
                  const badge: PlanBadge = isCheapest ? { kind: "fox" } : null;
                  /* Vahvuuslause vain merkittömille korteille: merkin rinnalla
                     se veisi tilaa siltä tiedolta, jonka takia kortti klikataan.
                     Jos kortilla ei ole omaa kärkeä, kerrotaan ero halvimpaan
                     — laskettu luku eikä mainoslause. Ks. vahvuudet-kommentti. */
                  const eroKk = (cost - halvinNakyva) / 12;
                  const vahvuus = badge
                    ? undefined
                    : (vahvuudet.get(plan.id) ??
                      (eroKk >= 0.05
                          ? /* LYHYT MUOTO, KOSKA PITKÄ EI MAHTUNUT.
                               "+24,85 € / kk vertailun edullisim…" katkesi
                               juuri siihen sanaan, joka kertoo mihin
                               verrataan, koska rivi on kortin ylälaidassa
                               kampanjamerkin vieressä. Vertailukohta on
                               silti pakko sanoa: pelkkä "+1,40 € / kk" ei
                               kerro mihin verrataan, ja luku jota ei voi
                               tarkistaa on vertailusivulla pahempi kuin ei
                               lukua. "Halvimpaan" on lyhin muoto, joka
                               säilyttää tarkistettavuuden — vertailukohta
                               on saman listan ylin hinta. */
                            `+${eroKk.toLocaleString("fi-FI", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })} € / kk halvimpaan`
                        : /* Alle viisi senttiä kuussa on pyöristysvirheen kokoinen
                             ero — alle 60 senttiä vuodessa. "+0,02 € / kk" olisi
                             tosi mutta typerä: se saisi kortin näyttämään
                             kalliimmalta ilman että se on sitä.

                             "Sama hinta" on pyöristys, mutta oikeaan suuntaan:
                             viiden sentin ero kuukaudessa ei ole kummankaan
                             kortin valinnan syy, ja sen nostaminen otsikoksi
                             tekisi listasta tarkemman näköisen kuin mihin
                             pörssihinnan arvio oikeasti riittää. */
                          "Sama hinta kuin halvin"));
                  return (
                    <motion.div
                      key={plan.id}
                      layout={!reduce}
                      initial={reduce ? false : revealing ? { opacity: 0, y: 18 } : { opacity: 0, scale: 0.97 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={reduce ? undefined : { opacity: 0, scale: 0.97 }}
                      /* Latauksen jälkeen kortit nousevat yksi kerrallaan
                         kisan järjestyksessä: sama järjestys, joka juuri
                         nähtiin maalissa, jatkuu listana. */
                      transition={{
                        type: "spring",
                        stiffness: 320,
                        damping: 32,
                        delay: revealing && !reduce ? Math.min(i, 6) * 0.07 : 0,
                      }}
                    >
                      <PlanCard
                        plan={plan}
                        kwh={kwh}
                        badge={badge}
                        /* Ero lasketaan SAMALLA perusteella kuin kortin iso
                           luku, eli ensi kuun hinnasta. Jos nämä kaksi
                           eroaisivat, samassa kortissa lukisi kaksi lukua,
                           jotka eivät voi molemmat olla totta, ja ristiriita
                           kortin sisällä on nopein tapa menettää lukijan
                           luottamus. Siksi tämä rivi ja `vertailuhinta` on
                           muutettava aina yhdessä. */
                        compareDiff={
                          currentAnnual === null ? null : currentAnnual - vertailuhinta(plan)
                        }
                        minCost={halvinNakyva}
                        maxCost={maxShown}
                        rank={numero}
                        strength={vahvuus}
                      />
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </motion.div>
          </LayoutGroup>

          {/*
            NAPPI KERTOO LUKUMÄÄRÄN, EI PELKKÄÄ "NÄYTÄ LISÄÄ".

            "Näytä lisää" ei kerro, onko takana kolme vai kolmekymmentä
            sopimusta, joten kävijä ei tiedä kannattaako painaa. Luku
            vastaa siihen ja samalla todistaa, ettei listaa ole karsittu.

            Nappi on vaimea reunanappi eikä oranssi täyttönappi: sen
            vieressä on kuusi "Tee sopimus" -nappia, ja kirkas laajennusnappi
            veisi klikkejä juuri siltä napilta, joka tuottaa.
          */}
          {!naytaKaikki && filtered.length > NAYTA_ALUKSI && (
            <div className="mt-6 flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => setNaytaKaikki(true)}
                className="lift flex items-center gap-2 rounded-xl border border-lineDark bg-white px-6 py-3 font-display text-[14.5px] font-bold text-ink"
              >
                Näytä loput {filtered.length - NAYTA_ALUKSI} sopimusta
                <ChevronDown size={16} aria-hidden />
              </button>
              <p className="text-[12.5px] text-ink/55">
                Mikään sopimus ei ole piilossa — lista jatkuu samassa järjestyksessä.
              </p>
            </div>
          )}

          {filtered.length === 0 && (
            /*
              TYHJÄ TULOS ON POISTUMISKOHTA. Käyttäjä on juuri rajannut
              listan tyhjäksi, eikä ruudulla ole mitään mihin klikata —
              se on sivun todennäköisin poistumishetki heti ennen "Tee
              sopimus" -nappia. Siksi tähän tulee Kettu etsimässä: kuva
              kertoo että haku oli tosissaan tehty eikä sivu ole rikki,
              ja katse ohjautuu vieressä olevaan nollausnappiin.
            */
            <div className="mt-4 flex flex-col items-center gap-8 rounded-3xl border border-dashed border-line bg-white p-12 text-center sm:flex-row sm:justify-center sm:text-left">
              <FoxSlot id="tyhja" height={168} className="shrink-0" />
              <div>
                <p className="font-display text-lg font-bold text-ink">
                  Näillä rajauksilla ei ole yhtään sopimusta
                </p>
                <p className="mt-1.5 max-w-sm text-[14.5px] text-ink/70">
                  Kettu etsi, mutta valitsemasi rajaukset sulkevat kaikki kuusi pois.
                  Poista uusiutuva-rajaus tai valitse toinen sopimustyyppi.
                </p>
                <button
                  onClick={() => { setType(null); setGreenOnly(false); }}
                  className="btn-ember mt-5 rounded-xl px-6 py-3 font-display text-[14px] font-bold text-onEmber transition-all active:scale-[0.98]"
                >
                  Näytä kaikki sopimukset
                </button>
              </div>
            </div>
          )}

          <p className="mt-6 flex items-start gap-2 text-[12px] leading-relaxed text-ink/60">
            <Info size={13} className="mt-0.5 shrink-0" aria-hidden />
            <span>
              {/*
                KESKIHINNAN PERUSTE ON PAKKO NÄKYÄ TÄSSÄ, EI VAIN KOODISSA.
                Pörssin keskihinta on laskurin painavin yksittäinen oletus:
                se on noin kaksi kolmasosaa pörssisopimuksen arviosta. Pelkkä
                "5,08 c/kWh" on lukijalle merkityksetön luku, jota hän ei voi
                tarkistaa — ja juuri tarkistettavuus on se, mikä erottaa
                luotettavan vertailun mainoksesta. Peruste + alv-tila + linkki
                lähteeseen maksavat yhden rivin ja ostavat sen luottamuksen,
                jota "Tee sopimus" -nappi tarvitsee.
              */}
              Pörssisopimusten arviot laskettu {ASSUMED_SPOT_AVG.toLocaleString("fi-FI")} c/kWh
              keskihinnalla{" "}
              <a
                href={SPOT_AVG_SOURCE}
                target="_blank"
                rel="noopener nofollow"
                className="underline decoration-ink/30 underline-offset-2 hover:decoration-ink/70"
              >
                ({SPOT_AVG_BASIS}, {SPOT_AVG_VAT})
              </a>
              ; toteutunut hinta vaihtelee tunneittain. Hinnat tarkistettu{" "}
              {new Date(PRICE_DATE).toLocaleDateString("fi-FI")}. Arviot eivät sisällä
              siirtomaksua, joka on sama sopimuksesta riippumatta.
              {/*
                Tämä varoitus siirtyi tähän, kun läpinäkyvyysosio poistettiin.
                Se on pakko olla siinä ruudussa, jossa euromäärät näkyvät:
                luvut ovat toistaiseksi keksittyjä, ja keksityllä luvulla
                markkinointi on kuluttajansuoja-asia, ei tyylikysymys.
                Rivi katoaa itsestään, kun `isExampleData` käännetään
                epätodeksi oikean datan myötä.
              */}
              {IS_EXAMPLE_DATA && (
                <>
                  {" "}
                  <strong className="font-bold text-ink/75">
                    Hinnat ovat toistaiseksi esimerkkilukuja; tarkista lopullinen hinta
                    sähköyhtiön omilta sivuilta.
                  </strong>
                </>
              )}
            </span>
          </p>
        </div>
      </section>
      )}

      {/*
        PALKISSA ON KETUN VALINTA, EI HALVIN.

        Palkki naytti aiemmin `cheapestPlan`in. Se oli ristiriita sivun
        oman logiikan kanssa: listan ylapuolella Kettu nimeaa YHDEN
        sopimuksen ja perustelee sen nelja kertaa, ja korteissa on sama
        merkki. Jos ruudun alareunassa roikkuva nappi vei eri sopimukseen,
        sivu antoi kaksi eri vastausta samaan kysymykseen — ja kavijalle,
        joka on jo lukenut suosituksen, se nakyy siina etta halvin ja
        suositeltu ovat eri hintaisia ilman selitysta.

        Tuoton kannalta tama on se nappi, jota puhelimessa oikeasti
        painetaan: se on ainoa, joka on peukalon ulottuvilla koko
        vertailun ajan. Sen on vietava siihen sopimukseen, jonka sivu on
        perustellut.
      */}
      {/* Mobiilin kelluva palkki seuraa listaa: se ei saa näkyä ennen
          kuin lista on paljastettu, koska se mainostaisi sopimusta,
          jota kävijä ei vielä näe. Toisin kuin lista itse, tämä saa
          olla ehtolauseen takana: palkki on puhdasta käyttöliittymää
          eikä hakukoneelle indeksoitavaa sisältöä. */}
      {showResults && (!withHero || nayta) && (
        <EnergyStickyBar plan={recommendedPlan} kwh={kwh} anchor={resultsRef} />
      )}
    </>
  );
}

/**
 * ISO VALINTAPAINIKE — kyselyn koko käytettävyys lepää tämän varassa.
 *
 * MIKSI NÄIN ISO: kohderyhmän vanhin pää käyttää sivua puhelimella
 * ilman lukulaseja. Vanha vaihtoehtonappi oli 13 px tekstiä 2,5 rivin
 * korkuisessa laatikossa — luettavissa, mutta juuri ja juuri, ja
 * kosketuskohde jäi alle suositellun 44 px:n. Tässä rivin korkeus on yli
 * 68 px, otsikko 17 px ja perustelu 14 px.
 *
 * MIKSI RASTI OIKEASSA REUNASSA: pelkkä värinvaihto ei riitä kertomaan
 * valintaa. Osa käyttäjistä ei erota persikkaa hiekasta, ja moni epäilee
 * ylipäätään menikö klikki perille. Erillinen rastiympyrä sanoo saman
 * asian muodolla eikä värillä — se on sekä esteettömyyssääntö että syy
 * sille, ettei käyttäjä klikkaa samaa nappia kolmesti.
 *
 * SIIRTYMÄSTÄ EI PÄÄTETÄ TÄÄLLÄ. Tämä nappi vain ilmoittaa valinnasta;
 * mahdollisen automaattisen siirtymän käynnistää kutsuva kohta omassa
 * `onClick`-käsittelijässään. Näin sama nappi kelpaa sekä kysymykseen 1,
 * jossa valinta vie suoraan eteenpäin, että kysymyksiin 3 ja 4, joissa
 * edetään "Jatka"-napilla.
 *
 * Kummassakin tapauksessa rasti ehtii näkyä ennen kuin mitään muuta
 * tapahtuu — se on tämän napin tehtävä. Ruutu, joka vaihtuu ennen kuin
 * käyttäjä on nähnyt valintansa rekisteröityneen, jättää hänet
 * epätietoiseksi siitä mitä äsken tapahtui, ja se koskee erityisesti
 * kohderyhmän vanhinta päätä.
 */
function BigOption({
  icon: Icon, title, hint, selected, onClick,
}: {
  icon?: React.ComponentType<{ size?: number | string; className?: string }>;
  title: string;
  hint?: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={selected}
      /* Puhelimessa tiiviimpi: gap-3, py-3.5 ja 40 px ikoni. Nelja
         vaihtoehtoa allekkain oli 88 px kappale, eli listan loppu jai
         ruudun alareunan taakse eika kayttaja nahnyt etta valinta on
         tehty. Kosketuskohde on tiivistettynakin yli 60 px korkea. */
      className={`flex w-full items-center gap-3 rounded-2xl border-2 px-4 py-3.5 text-left transition-all active:scale-[0.99] sm:gap-4 sm:px-5 sm:py-4 ${
        selected
          ? "border-accent bg-accentSoft shadow-card"
          : "border-line bg-mist hover:border-lineDark hover:bg-night"
      }`}
    >
      {Icon && (
        <span
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl transition-colors sm:h-12 sm:w-12 ${
            selected ? "bg-accent text-onEmber shadow-ember" : "border border-line bg-white text-ink/45"
          }`}
        >
          <Icon size={22} />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span
          className={`block font-display text-[16px] font-bold leading-tight sm:text-[17px] ${
            selected ? "text-accentDark" : "text-ink"
          }`}
        >
          {title}
        </span>
        {hint && (
          <span className="mt-0.5 block text-[13.5px] leading-snug text-ink/60 sm:mt-1 sm:text-[14px]">{hint}</span>
        )}
      </span>
      <span
        className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 transition-colors sm:h-7 sm:w-7 ${
          selected ? "border-accent bg-accent text-onEmber" : "border-lineDark bg-white"
        }`}
        aria-hidden
      >
        {selected && <Check size={15} strokeWidth={3} />}
      </span>
    </button>
  );
}
