"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowUp, ExternalLink, Search, X } from "lucide-react";
import { GA_CONSENT_STORAGE_KEY, trackEvent } from "@/lib/analytics";
import type { KettuLuvut } from "@/lib/kettu-ohjattu";
import { ALOITUS, KYSYMYS, VAPAA_VASTAUS, rakennaPuu, type Jatko, type Solmu } from "@/lib/kettu-puu";

/*
  ======================================================================
  KETTU-KUPLA — SIVUN ALALAIDAN AVUSTAJA
  ======================================================================

  Jessen pyyntö 13.12.2026, kaksi vaihetta. Ensin "haluan sivustolle
  tollasen ai botin mikä tulee sivun alakulmaa mutta se on kettu", sitten
  Hehkun kuvan kanssa "haluan että se tulee esille tollee samal taval
  niiku hehkulla".

  MITÄ HEHKULTA ON OTETTU JA MIKSI JUURI SE.

  Hehkun kupla on valmiiksi auki: maskotti, yksi rivi tervehdystä, kaksi
  valmista kysymystä ja oma hakupalkki. Siinä on se osa, joka oikeasti
  ratkaisee käytön. Suljettu pallo vaatii klikin ennen kuin kävijä
  tietää mitä botti osaa, eikä kukaan klikkaa selvittääkseen sen. Avoin
  tervehdys kertoo sen ilman klikkiä, ja kaksi valmista kysymystä
  poistavat tyhjän kentän ongelman.

  Väriä, typografiaa ja maskottia EI ole otettu. Ne ovat Hehkun brändi,
  ja CLAUDE.md:n tavoite on oma vahva vertailubrändi. Kopioitu
  käyttöliittymä näyttäisi siltä, että sivuston alakulmassa on toisen
  yhtiön tuote.

  KOLME TILAA.

  1. KURKISTUS (oletus). Tervehdys, kaksi ehdotusta ja hakupalkki.
     Ilmestyy pienellä viiveellä, ks. ESIIN_MS.
  2. AUKI. Koko keskustelu. Avautuu ehdotuksesta, hakupalkista tai
     kurkistuksen klikkauksesta.
  3. PIILOSSA. Kurkistuksen rastista jää pyöreä Kettu-nappi, ei tyhjää.
     Botin on pysyttävä tavoitettavissa senkin jälkeen kun se on kerran
     sivuutettu.

  Tila 3 muistetaan `sessionStorage`issa. Tämä on tietoinen poikkeama
  Hehkusta: ilman muistamista kupla ponnahtaisi auki joka kerta kun
  kävijä lataa sivun uudelleen, eli se muuttuisi ärsykkeeksi juuri
  niille kävijöille, jotka ovat jo sanoneet ei. Istunnon mittainen
  muisti on lyhin mahdollinen, joka korjaa sen.

  MIKSI TÄMÄ VOI TUOTTAA. Sähkövertailun suurin hukka ei ole se, ettei
  kävijä löydä nappia, vaan se ettei hän uskalla painaa sitä: hän ei
  tiedä mitä marginaali tarkoittaa tai kannattaako pörssi juuri
  hänelle. Nuo kysymykset esitetään nyt Googlelle, eli toisella
  sivustolla, eikä kävijä palaa. Kupla pitää kysymyksen tällä sivulla.

  MIKSI SE VOI MYÖS TUHOTA TUOTON. Botti, joka keksii hinnan, on
  pahempi kuin ei bottia lainkaan. Malli ei saa puhua yhdestäkään
  luvusta, jota ei ole `lib/kettu-context.ts`:n taulukossa. Tätä
  komponenttia muokatessa ei tarvitse tehdä mitään hinnoille, mutta
  sitä ei myöskään saa ohjata pyytämään mallilta laskelmia: laskuri
  laskee, botti selittää.

  KOLME ASETTELUPÄÄTÖSTÄ, JOTKA NÄYTTÄVÄT PIKKUASIOILTA MUTTA EIVÄT OLE.

  1. KUPLA EI ILMESTY ENNEN EVÄSTEVALINTAA. Molemmat ovat kelluvia
  elementtejä ruudun alalaidassa, ja päällekkäin ne näyttäisivät
  rikkinäiseltä. Evästeikkuna on lisäksi lain vaatima valinta, eikä
  sen päälle saa laittaa mitään, mikä vie siitä huomion.

  2. Z-INDEKSI ON 70. Evästeikkuna on 80 ja sen on pysyttävä päällä.
  Mobiilin `StickyApply` on 30, ja sen on jäätävä alle. Älä nosta tätä
  kahdeksaankymmeneen "jotta se varmasti näkyy".

  3. MOBIILISSA KUPLA ON YLEMPÄNÄ. Sopimussivuilla `StickyApply` vie
  alalaidan noin 56 pikseliä. Ilman nostoa Kettu istuisi tarkalleen
  "Tee sopimus" -napin päällä, eli piilottaisi juuri sen elementin,
  joka tuottaa rahaa.
*/

type Viesti = {
  role: "user" | "assistant";
  content: string;
  /** Vain ohjatussa tilassa: linkki sivustolle ja jatkokysymykset. */
  linkki?: { teksti: string; href: string };
  jatkot?: Jatko[];
};
type Tila = "kurkistus" | "auki" | "piilossa";

/*
  EHDOTUKSET TULEVAT KESKUSTELUPUUSTA, EIVÄT TÄSTÄ TIEDOSTOSTA.

  Sama sanamuoto näkyy kolmessa paikassa: kurkistuksen painikkeessa,
  keskustelun painikkeessa ja kävijän omana viestinä sen jälkeen kun
  hän on painanut. Kun teksti on yhdessä paikassa, ne eivät voi
  erkaantua.
*/
const EHDOTUKSET: Jatko[] = ALOITUS.map((id) => ({ teksti: KYSYMYS[id], id }));

/** Kurkistuksessa näkyy kaksi ensimmäistä, keskustelussa kaikki. */
const KURKISTUS_EHDOTUKSET = EHDOTUKSET.slice(0, 2);

/*
  YKSI TERVEHDYS, EI KAHTA.

  Tässä oli aiemmin erikseen lyhyt kurkistusteksti ja pidempi
  avausviesti, joka päättyi kehotukseen "Omat euromääräsi saat
  laskurista: /sahkosopimukset". Jesse poisti sen 13.12.2026, ja poisto
  on perusteltu: kupla on avustaja, ei toinen bannerimainos. Kävijä on
  jo vertailusivulla tai pääsee sinne navigaatiosta, ja laskuriin
  ohjaaminen ennen kuin hän on kysynyt mitään on vastaus ilman
  kysymystä. Malli ohjaa laskuriin silloin kun se on oikea vastaus;
  se on kirjoitettu järjestelmäkehotteeseen.

  Kaksi eri tervehdystä oli myös pieni epäjohdonmukaisuus: kupla sanoi
  yhtä ja keskustelu toista, vaikka kyse on samasta hetkestä.
*/
const TERVEHDYS = "Moi! Nimeni on Kettu. Miten voin auttaa?";

/*
  VIIVE ENNEN ESIINTULOA.

  Kupla, joka on ruudulla ensimmäisessä maalauksessa, on osa sivua ja
  katse ohittaa sen. Kupla, joka liukuu esiin hetken kuluttua, on
  tapahtuma ja katse löytää sen. Puolitoista sekuntia on myös sen
  verran, että kävijä ehtii nähdä mille sivulle hän tuli, eikä
  ensivaikutelma ole ponnahdusikkuna.

  ÄLÄ NOSTA TÄTÄ. Mitä myöhemmin kupla tulee, sitä useampi on jo
  vierittänyt ohi.
*/
const ESIIN_MS = 1500;

/** Istunnon mittainen muisti sille, että kävijä sulki kuplan. */
const SULJETTU_AVAIN = "kettu-chat-suljettu";

export default function KettuChat({
  luvut,
  tekoaly,
}: {
  /** Vertailun omat luvut ohjattuja vastauksia varten. Lasketaan
   *  palvelimella `app/layout.tsx`:ssä, ks. lib/kettu-ohjattu.ts. */
  luvut: KettuLuvut;
  /*
    KUMPI KETTU: OHJATTU VAI KIELIMALLI.

    Tämä ei ole erillinen kytkin, jonka voi unohtaa väärään asentoon.
    `app/layout.tsx` antaa tähän sen, onko `ANTHROPIC_API_KEY`
    asetettu. Avaimen lisääminen Verceliin kytkee kielimallin päälle,
    poistaminen palauttaa ohjatun Ketun. Erillinen kytkin olisi toinen
    totuus samasta asiasta, ja kaksi totuutta erkanee aina.
  */
  tekoaly: boolean;
}) {
  const [kiinnitetty, setKiinnitetty] = useState(false);
  const [sallittu, setSallittu] = useState(false);
  const [esilla, setEsilla] = useState(false);
  const [tila, setTila] = useState<Tila>("kurkistus");

  const [viestit, setViestit] = useState<Viesti[]>([
    { role: "assistant", content: TERVEHDYS },
  ]);
  const [syote, setSyote] = useState("");
  const [odottaa, setOdottaa] = useState(false);
  const [virhe, setVirhe] = useState<string | null>(null);

  const puu = useMemo(() => rakennaPuu(luvut), [luvut]);

  const lokiRef = useRef<HTMLDivElement>(null);
  const kenttaRef = useRef<HTMLTextAreaElement>(null);

  /* Portaali vasta asiakkaalla: `document` ei ole olemassa palvelimella. */
  useEffect(() => {
    setKiinnitetty(true);
    try {
      if (window.sessionStorage.getItem(SULJETTU_AVAIN) === "1") setTila("piilossa");
    } catch {
      /* Yksityinen selaustila. Näytetään kurkistus. */
    }
  }, []);

  /*
    NÄKYVYYS SEURAA EVÄSTEVALINTAA.

    Luetaan sama avain kuin `CookieConsent` kirjoittaa. Kysely loppuu
    heti kun valinta on tehty: ikuinen ajastin olisi turhaa työtä koko
    istunnon ajan. `storage` ei yksin riitä, koska se laukeaa vain
    toisessa välilehdessä tehdystä muutoksesta, ei tässä samassa.
  */
  useEffect(() => {
    const tarkista = () => {
      try {
        setSallittu(window.localStorage.getItem(GA_CONSENT_STORAGE_KEY) !== null);
      } catch {
        setSallittu(true);
      }
    };
    tarkista();
    if (sallittu) return;
    const ajastin = window.setInterval(tarkista, 800);
    window.addEventListener("storage", tarkista);
    return () => {
      window.clearInterval(ajastin);
      window.removeEventListener("storage", tarkista);
    };
  }, [sallittu]);

  /* Esiintuloviive alkaa vasta evästevalinnan jälkeen, jottei kupla
     liu'u esiin bannerin takana ja ole valmiiksi "nähty". */
  useEffect(() => {
    if (!sallittu || esilla) return;
    const t = window.setTimeout(() => setEsilla(true), ESIIN_MS);
    return () => window.clearTimeout(t);
  }, [sallittu, esilla]);

  /* Esc sulkee keskustelun kurkistukseksi. Kelluva paneeli ilman
     Esciä on näppäimistöllä ansa. */
  useEffect(() => {
    if (tila !== "auki") return;
    const nappain = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") setTila("kurkistus");
    };
    window.addEventListener("keydown", nappain);
    return () => window.removeEventListener("keydown", nappain);
  }, [tila]);

  /* Uusin viesti näkyviin, myös streamauksen aikana. */
  useEffect(() => {
    const el = lokiRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [viestit, odottaa, tila]);

  useEffect(() => {
    if (tila === "auki") kenttaRef.current?.focus();
  }, [tila]);

  const sulje = useCallback(() => {
    setTila("piilossa");
    try {
      window.sessionStorage.setItem(SULJETTU_AVAIN, "1");
    } catch {
      /* Ei muistia. Kupla palaa seuraavalla latauksella. */
    }
  }, []);

  const avaa = useCallback(() => {
    setTila((edellinen) => {
      if (edellinen !== "auki") trackEvent("kettu_open", {});
      return "auki";
    });
    try {
      window.sessionStorage.removeItem(SULJETTU_AVAIN);
    } catch {
      /* Ei muistia, ei haittaa. */
    }
  }, []);

  /*
    OHJATTU VASTAUS. EI VERKKOA, EI KULUJA, EI ODOTUSTA.

    Solmu haetaan puusta ja työnnetään suoraan keskusteluun. Vastaus
    ilmestyy kerralla, mikä on tässä oikein: kirjain kerrallaan
    piirtyvä teksti jäljittelisi ajattelua, jota ei tapahdu, ja se on
    pieni valhe siitä mitä kupla on.
  */
  const vastaaOhjattu = useCallback(
    (id: string) => {
      const solmu: Solmu | undefined = puu[id];
      if (!solmu) return;

      avaa();
      setVirhe(null);
      setSyote("");
      setViestit((edelliset) => [
        ...edelliset,
        { role: "user", content: KYSYMYS[id] ?? id },
        {
          role: "assistant",
          content: solmu.vastaus.join("\n\n"),
          linkki: solmu.linkki,
          jatkot: solmu.jatkot,
        },
      ]);

      trackEvent("kettu_ohjattu", { aihe: id });
    },
    [avaa, puu]
  );

  /*
    VAPAA KYSYMYS ILMAN KIELIMALLIA.

    Kettu sanoo suoraan ettei osaa, ja kysymys kirjataan omaan
    lokiin. Juuri tämä loki on se tieto, jonka perusteella
    kielimallista päätetään: ilman sitä päätös olisi arvaus siitä,
    mitä kävijät haluaisivat kysyä.

    Kysymys menee sivuston OMAAN päätepisteeseen eikä Googlelle.
    Kävijän itse kirjoittama teksti voi sisältää mitä tahansa, eikä
    sellaista lähetetä kolmannelle osapuolelle analytiikkana. GA4:ään
    menee vain tieto siitä, että vapaa kysymys esitettiin.
  */
  const vastaaVapaaseen = useCallback(
    (puhdas: string) => {
      avaa();
      setVirhe(null);
      setSyote("");
      setViestit((edelliset) => [
        ...edelliset,
        { role: "user", content: puhdas },
        {
          role: "assistant",
          content: VAPAA_VASTAUS.vastaus.join("\n\n"),
          jatkot: VAPAA_VASTAUS.jatkot,
        },
      ]);

      trackEvent("kettu_vapaa_kysymys", { pituus: puhdas.length });

      try {
        const runko = JSON.stringify({ kettuKysymys: puhdas.slice(0, 300), ts: Date.now() });
        if (navigator.sendBeacon) navigator.sendBeacon("/api/track", runko);
        else void fetch("/api/track", { method: "POST", body: runko, keepalive: true });
      } catch {
        /* Kirjauksen epäonnistuminen ei saa näkyä kävijälle. */
      }
    },
    [avaa]
  );

  const laheta = useCallback(
    async (teksti: string) => {
      const puhdas = teksti.trim();
      if (!puhdas || odottaa) return;

      avaa();
      setVirhe(null);
      setSyote("");

      const historia: Viesti[] = [...viestit, { role: "user", content: puhdas }];
      setViestit([...historia, { role: "assistant", content: "" }]);
      setOdottaa(true);

      trackEvent("kettu_message", { pituus: puhdas.length });

      try {
        const vastaus = await fetch("/api/kettu", {
          method: "POST",
          headers: { "content-type": "application/json" },
          /* Tervehdys jätetään pois: se on kuplan oma teksti, ei mallin
             tuottama, eikä sitä kannata maksaa syötetokeneina joka
             viestillä. */
          body: JSON.stringify({ messages: historia.slice(1) }),
        });

        if (!vastaus.ok || !vastaus.body) {
          const data = await vastaus.json().catch(() => null);
          throw new Error(data?.error ?? "Kettu ei nyt vastaa.");
        }

        const lukija = vastaus.body.getReader();
        const purkaja = new TextDecoder();
        let kertynyt = "";

        for (;;) {
          const { done, value } = await lukija.read();
          if (done) break;
          kertynyt += purkaja.decode(value, { stream: true });
          setViestit([...historia, { role: "assistant", content: kertynyt }]);
        }

        if (!kertynyt.trim()) throw new Error("Kettu ei nyt vastaa.");
      } catch (err) {
        /* Tyhjä vastauskupla pois, jottei näytä siltä että Kettu
           vaikenee. Virhe kerrotaan omana rivinään. */
        setViestit(historia);
        setVirhe(err instanceof Error ? err.message : "Jokin meni pieleen.");
      } finally {
        setOdottaa(false);
      }
    },
    [avaa, odottaa, viestit]
  );

  /*
    YKSI SISÄÄNKÄYNTI MOLEMPIIN TILOIHIN.

    Painikkeet eivät tiedä kumpi Kettu on käytössä. Jos tietäisivät,
    kielimallin kytkeminen päälle vaatisi muutoksen jokaiseen
    painikkeeseen, ja yksi niistä jäisi muuttamatta.
  */
  const kysy = useCallback(
    (j: Jatko) => {
      if (tekoaly) void laheta(j.teksti);
      else vastaaOhjattu(j.id);
    },
    [laheta, tekoaly, vastaaOhjattu]
  );

  const lahetaKentta = useCallback(() => {
    const puhdas = syote.trim();
    if (!puhdas || odottaa) return;
    if (tekoaly) void laheta(puhdas);
    else vastaaVapaaseen(puhdas);
  }, [laheta, odottaa, syote, tekoaly, vastaaVapaaseen]);

  if (!kiinnitetty || !sallittu || !esilla) return null;

  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[70]">
      {/*
        KESKITETTY ALALAITA, SAMA PAIKKA KAIKISSA TILOISSA.

        Kurkistus, keskustelu ja pyöreä nappi ovat kaikki saman
        kääreen sisällä, joten tilan vaihtuessa mikään ei hyppää toiseen
        kohtaan ruutua. Hyppäävä paneeli pakottaa katseen etsimään
        uudelleen, ja etsiminen on juuri se hetki, jolloin kävijä
        huomaa olevansa tekemässä jotain muuta kuin mitä tuli tekemään.
      */}
      <div className="absolute bottom-[84px] right-4 flex flex-col items-end gap-2.5 md:bottom-6 md:right-6">
        {tila === "auki" && (
          <Keskustelu
            viestit={viestit}
            virhe={virhe}
            odottaa={odottaa}
            syote={syote}
            setSyote={setSyote}
            kysy={kysy}
            lahetaKentta={lahetaKentta}
            tekoaly={tekoaly}
            tarkistettu={luvut.tarkistettu}
            kenttaRef={kenttaRef}
            lokiRef={lokiRef}
            onSulje={() => setTila("kurkistus")}
          />
        )}

        {/*
          MOBIILISSA VAIN PIENI NAPPI (Jessen päätös 13.12.2026).

          Kurkistuskortti ja hakupalkki vievät puhelimen ruudulta noin
          170 pikseliä korkeutta, eli ison osan siitä mitä kävijä
          kerrallaan näkee. Alalaidassa on jo `StickyApply`, ja kolmas
          kelluva elementti sen päällä peittäisi sisältöä juuri sillä
          laitteella, jolla tilaa on vähiten. Työpöydällä tilaa on,
          joten siellä kurkistus näkyy kokonaan.

          Nappi avaa saman keskustelun, eli mitään ei jää mobiilissa
          saavuttamatta. Vain houkutin on pienempi.
        */}
        {tila === "kurkistus" && (
          <>
            <div className="hidden w-[380px] flex-col gap-2.5 sm:flex">
              <Kurkistus onAvaa={avaa} onSulje={sulje} onEhdotus={kysy} />
              <Hakupalkki
                syote={syote}
                setSyote={setSyote}
                odottaa={odottaa}
                onLahetys={lahetaKentta}
                onTarkennus={avaa}
              />
            </div>
            <div className="sm:hidden">
              <KettuNappi onClick={avaa} />
            </div>
          </>
        )}

        {tila === "piilossa" && <KettuNappi onClick={avaa} />}
      </div>
    </div>,
    document.body
  );
}

/* --------------------------------------------------------------- */

/** Tila 1: tervehdys ja kaksi valmista kysymystä. */
function Kurkistus({
  onAvaa,
  onSulje,
  onEhdotus,
}: {
  onAvaa: () => void;
  onSulje: () => void;
  onEhdotus: (j: Jatko) => void;
}) {
  return (
    <div className="theme-light pointer-events-auto relative kettu-esiin rounded-2xl border border-line bg-white px-4 py-3.5 shadow-[0_14px_44px_-14px_rgba(74,26,2,0.42)]">
      <button
        type="button"
        onClick={onSulje}
        aria-label="Piilota Kettu"
        className="press absolute right-2.5 top-2.5 grid h-7 w-7 place-items-center rounded-lg text-ink/40 transition-colors hover:bg-mist hover:text-ink/70"
      >
        <X size={15} aria-hidden />
      </button>

      <div className="flex items-start gap-3">
        <KettuKasvot koko={46} />
        <div className="min-w-0 flex-1 pr-5">
          {/* Pelkkä tervehdys, ei erillistä nimeä sen edessä: nimi on
              lauseessa jo kertaalleen, ja kahdesti sanottuna se lukisi
              kuin lomakkeen kenttä. Koko kortti on klikattava, joten
              nimen ei tarvitse olla erikseen painike. */}
          <button
            type="button"
            onClick={onAvaa}
            className="block w-full text-left text-[13.5px] leading-relaxed text-ink/80"
          >
            {TERVEHDYS}
          </button>

          <div className="mt-2.5 flex flex-col items-start gap-1.5">
            {KURKISTUS_EHDOTUKSET.map((j) => (
              <button
                key={j.id}
                type="button"
                onClick={() => onEhdotus(j)}
                className="press max-w-full rounded-lg bg-accentSoft px-2.5 py-1.5 text-left text-[12.5px] font-semibold text-accentDark transition-colors hover:bg-peach"
              >
                {j.teksti}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- */

/** Aina näkyvä kenttä. Kirjoittaminen avaa keskustelun. */
function Hakupalkki({
  syote,
  setSyote,
  odottaa,
  onLahetys,
  onTarkennus,
}: {
  syote: string;
  setSyote: (v: string) => void;
  odottaa: boolean;
  onLahetys: () => void;
  onTarkennus: () => void;
}) {
  return (
    <form
      onSubmit={(ev) => {
        ev.preventDefault();
        onLahetys();
      }}
      className="theme-light pointer-events-auto flex items-center gap-2.5 rounded-full border-2 border-accent/70 bg-white px-4 py-2.5 shadow-[0_10px_30px_-12px_rgba(74,26,2,0.38)]"
    >
      <Search size={17} className="shrink-0 text-ink/40" aria-hidden />
      <input
        type="text"
        value={syote}
        onChange={(ev) => setSyote(ev.target.value)}
        onFocus={onTarkennus}
        maxLength={600}
        placeholder="Kysy vapaasti"
        aria-label="Kysy Ketulta"
        className="min-w-0 flex-1 bg-transparent text-[14px] text-ink outline-none placeholder:text-ink/45"
      />
      <button
        type="submit"
        disabled={odottaa || !syote.trim()}
        aria-label="Lähetä kysymys"
        className="press grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent text-onEmber transition-opacity disabled:bg-mist disabled:text-ink/35"
      >
        <ArrowUp size={16} aria-hidden />
      </button>
    </form>
  );
}

/* --------------------------------------------------------------- */

/** Tila 2: koko keskustelu. */
function Keskustelu({
  viestit,
  virhe,
  odottaa,
  syote,
  setSyote,
  kysy,
  lahetaKentta,
  tekoaly,
  tarkistettu,
  kenttaRef,
  lokiRef,
  onSulje,
}: {
  viestit: Viesti[];
  virhe: string | null;
  odottaa: boolean;
  syote: string;
  setSyote: (v: string) => void;
  kysy: (j: Jatko) => void;
  lahetaKentta: () => void;
  tekoaly: boolean;
  tarkistettu: string;
  kenttaRef: React.RefObject<HTMLTextAreaElement>;
  lokiRef: React.RefObject<HTMLDivElement>;
  onSulje: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-label="Kettu, Kettukilpailutuksen avustaja"
      /* Leveys on paneelilla itsellään eikä kääreellä, koska kääre
         kutistuu napin levyiseksi kurkistus- ja piilotilassa. Mobiilissa
         paneeli vie ruudun leveyden marginaaleja lukuun ottamatta. */
      className="theme-light pointer-events-auto flex max-h-[min(70svh,560px)] w-[calc(100vw-2rem)] max-w-[380px] flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-[0_18px_60px_-16px_rgba(74,26,2,0.45)]"
    >
      {/* Otsikkopalkki on ainoa oranssi pinta kuplassa. Keskustelu itse
          on vaalea, koska pitkä teksti oranssilla on raskasta luettavaa
          (DESIGN.md: syvyys valoarvoilla). */}
      <div className="theme-ember ember-surface flex shrink-0 items-center gap-3 px-4 py-3">
        <KettuKasvot koko={38} />
        <span className="min-w-0 flex-1">
          <span className="block font-display text-[14.5px] font-bold leading-tight text-ink">
            Kettu
          </span>
          <span className="block truncate text-[11.5px] leading-tight text-ink/70">
            Vastaa vertailun omista luvuista
          </span>
        </span>
        <button
          type="button"
          onClick={onSulje}
          aria-label="Pienennä keskustelu"
          className="press grid h-8 w-8 shrink-0 place-items-center rounded-lg text-ink/80 transition-colors hover:bg-black/20 hover:text-ink"
        >
          <X size={17} aria-hidden />
        </button>
      </div>

      <div
        ref={lokiRef}
        className="flex-1 space-y-3 overflow-y-auto bg-mist/40 px-4 py-4"
        aria-live="polite"
      >
        {viestit.map((v, i) => (
          <div
            key={i}
            className={
              v.role === "user"
                ? "flex justify-end"
                : "flex flex-col items-start gap-2"
            }
          >
            <div
              className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed ${
                v.role === "user"
                  ? "rounded-br-md bg-accent text-onEmber"
                  : "rounded-bl-md border border-line bg-white text-ink/85"
              }`}
            >
              {v.content ? <Teksti teksti={v.content} /> : <Kirjoittaa />}
            </div>

            {/*
              LINKKI ON OMA NAPPINSA, EI LINKKI TEKSTIN SEASSA.

              Tässä kupla ansaitsee: ohjaus vertailuun on sen ainoa
              tuotollinen tehtävä. Tekstin sisään upotettu osoite
              hukkuu lauseeseen, oranssi nappi ei.
            */}
            {v.linkki && (
              <Link
                href={v.linkki.href}
                className="press lift inline-flex items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2 text-[13px] font-bold text-onEmber"
              >
                {v.linkki.teksti}
                <ExternalLink size={13} aria-hidden />
              </Link>
            )}

            {v.jatkot && v.jatkot.length > 0 && (
              <div className="flex flex-col items-start gap-1.5">
                {v.jatkot.map((j) => (
                  <button
                    key={j.id}
                    type="button"
                    onClick={() => kysy(j)}
                    className="press rounded-lg border border-accent/25 bg-accentSoft px-3 py-1.5 text-left text-[12.5px] font-semibold text-accentDark transition-colors hover:bg-peach"
                  >
                    {j.teksti}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}

        {virhe && (
          <p className="rounded-xl border border-line bg-white px-3.5 py-2.5 text-[12.5px] text-ink/70">
            {virhe}
          </p>
        )}

        {/* Ehdotukset vain ennen ensimmäistä kysymystä. Tyhjä kenttä on
            huonoin mahdollinen kehotus: kävijä ei tiedä mitä botti
            osaa, joten hän ei kysy mitään. */}
        {viestit.length === 1 && !odottaa && (
          <div className="flex flex-col items-start gap-2 pt-1">
            {EHDOTUKSET.map((j) => (
              <button
                key={j.id}
                type="button"
                onClick={() => kysy(j)}
                className="press rounded-lg border border-accent/25 bg-accentSoft px-3 py-1.5 text-left text-[12.5px] font-semibold text-accentDark transition-colors hover:bg-peach"
              >
                {j.teksti}
              </button>
            ))}
          </div>
        )}
      </div>

      <form
        onSubmit={(ev) => {
          ev.preventDefault();
          lahetaKentta();
        }}
        className="flex shrink-0 items-end gap-2 border-t border-line bg-white px-3 py-3"
      >
        <textarea
          ref={kenttaRef}
          value={syote}
          onChange={(ev) => setSyote(ev.target.value)}
          onKeyDown={(ev) => {
            /* Enter lähettää, vaihto ja Enter tekee rivinvaihdon.
               Chatissa tämä on odotettu käytös; lomakkeen oletus
               tuntuisi rikkinäiseltä. */
            if (ev.key === "Enter" && !ev.shiftKey) {
              ev.preventDefault();
              lahetaKentta();
            }
          }}
          rows={1}
          maxLength={600}
          placeholder="Kysy vapaasti"
          aria-label="Kysy Ketulta"
          className="max-h-28 min-h-[42px] flex-1 resize-none rounded-xl border border-line bg-mist/50 px-3 py-2.5 text-[13.5px] text-ink outline-none transition-colors placeholder:text-ink/40 focus:border-accent/50 focus:bg-white"
        />
        <button
          type="submit"
          disabled={odottaa || !syote.trim()}
          aria-label="Lähetä kysymys"
          className="press grid h-[42px] w-[42px] shrink-0 place-items-center rounded-xl bg-accent text-onEmber transition-opacity disabled:opacity-35"
        >
          <ArrowUp size={17} aria-hidden />
        </button>
      </form>

      {/*
        ALARIVI KERTOO TOTUUDEN SIITÄ, MIKÄ KETTU ON JUURI NYT.

        Kielimallitilassa varaus on pakollinen: malli voi erehtyä myös
        silloin kun sille on annettu oikeat luvut, eikä sivuston lupaus
        lukujen paikkansapitävyydestä saa ulottua koneen puheeseen
        ilman varausta.

        Ohjatussa tilassa Kettu EI ole tekoäly, joten niin ei saa
        sanoa. Vastaukset ovat kiinteitä ja luvut tulevat
        `data/electricity.json`:ista. Sen sijaan siinä kerrotaan, että
        vapaat kysymykset kirjataan, koska niin oikeasti tehdään.
        Kirjaamisesta vaikeneminen olisi täsmälleen se temppu, jota
        tämä sivusto ei tee.

        ÄLÄ POISTA KUMPAAKAAN RIVIÄ.
      */}
      <p className="shrink-0 border-t border-line bg-mist/60 px-4 py-2 text-[10.5px] leading-tight text-ink/50">
        {tekoaly
          ? "Kettu on tekoäly ja voi erehtyä. Sitovat hinnat ja ehdot näet aina sähköyhtiön omalta sivulta."
          : `Luvut ovat vertailun omia, tarkistettu ${new Date(tarkistettu).toLocaleDateString("fi-FI")}. Sitovat hinnat ja ehdot näet aina sähköyhtiön omalta sivulta. Vapaat kysymykset kirjataan nimettöminä palvelun kehittämiseksi.`}
      </p>
    </div>
  );
}

/* --------------------------------------------------------------- */

/**
 * Maskotin kasvot kermalaatalla.
 *
 * Kerma eikä oranssi: Kettu itse on oranssi, ja oranssi kettu
 * oranssilla pohjalla katoaa. Sama laatta toimii sekä vaalealla
 * kortilla että ember-otsikkopalkissa, joten tunnus on joka tilassa
 * samannäköinen.
 */
function KettuKasvot({ koko }: { koko: number }) {
  return (
    <Image
      src="/kettu-naama.webp"
      alt=""
      width={200}
      height={220}
      className="shrink-0 object-contain"
      style={{ height: koko, width: koko }}
    />
  );
}

/** Tila 3: pyöreä nappi, kun kävijä on sulkenut kuplan. */
function KettuNappi({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Avaa Ketun chat"
      className="lift press pointer-events-auto relative grid h-[56px] w-[56px] place-items-center sm:h-[64px] sm:w-[64px]"
    >
      {/* Pelkkä kasvokuva, ei ympyrää eikä taustaa (Jessen päätös
          13.12.2026). Maskotti on 3D-renderöity ja sen oma ääriviiva
          on tunnistettava; ympyrän sisään leikattuna se muuttuu
          profiilikuvaksi, joita ruudulla on jo valmiiksi liikaa.
          Pudotusvarjo erottaa sen taustasta ilman laattaa. */}
      <Image
        src="/kettu-naama.webp"
        alt=""
        width={220}
        height={242}
        className="h-full w-full object-contain drop-shadow-[0_6px_14px_rgba(74,26,2,0.38)]"
      />
    </button>
  );
}

/** Kolme pistettä, jotka kertovat että vastaus on tulossa. */
function Kirjoittaa() {
  return (
    <span className="flex items-center gap-1 py-1" aria-label="Kettu kirjoittaa">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="h-1.5 w-1.5 animate-pulse rounded-full bg-ink/35"
          style={{ animationDelay: `${i * 0.18}s` }}
        />
      ))}
    </span>
  );
}

/*
  POLUT LINKEIKSI.

  Malli ohjeistetaan kirjoittamaan sivuston osoitteet paljaina
  (/sahkosopimukset). Paljas polku tekstissä on umpikuja: kävijä
  joutuisi kirjoittamaan sen osoiteriville. Koska ohjaus vertailuun on
  tämän kuplan koko tuotollinen tarkoitus, polku on muutettava
  painettavaksi.

  MIKSI VAIN OMAT POLUT. Malli ei saa tuottaa ulkoisia linkkejä, eikä
  tämä tee niistä klikattavia edes jos se yrittää. Ulkoinen linkki
  kielimallin tuottamana on sekä turvariski että ohi affiliate-ketjun.
*/
const POLKU =
  /(\/(?:sahkosopimukset|lainat|blogi|luottokortit|tietoa|kayttoehdot|tietosuoja)(?:\/[a-z0-9-]+)*)/gi;

function Teksti({ teksti }: { teksti: string }) {
  const osat = teksti.split(POLKU);

  return (
    <>
      {osat.map((osa, i) =>
        i % 2 === 1 ? (
          <Link
            key={i}
            href={osa}
            className="font-semibold text-accentDark underline underline-offset-2"
          >
            {osa}
          </Link>
        ) : (
          <span key={i} className="whitespace-pre-wrap">
            {osa}
          </span>
        )
      )}
    </>
  );
}
