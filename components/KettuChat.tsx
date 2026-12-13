"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Send, X } from "lucide-react";
import { GA_CONSENT_STORAGE_KEY, trackEvent } from "@/lib/analytics";

/*
  ======================================================================
  KETTU-KUPLA — SIVUN ALAKULMAN AVUSTAJA
  ======================================================================

  Jessen pyyntö 13.12.2026: "haluan sivustolle tollasen ai botin mikä
  tulee sivun alakulmaa mutta se on kettu." Esikuvana Hehkun
  "Hehkuttaja".

  MIKSI TÄMÄ VOI TUOTTAA. Sähkövertailun suurin hukka ei ole se, ettei
  kävijä löydä nappia, vaan se ettei hän uskalla painaa sitä: hän ei
  tiedä mitä marginaali tarkoittaa, kannattaako pörssi juuri hänelle,
  tai mitä sopimuksen vaihtaminen käytännössä vaatii. Nuo kysymykset
  esitetään tällä hetkellä Googlelle, eli toisella sivustolla, eikä
  kävijä palaa. Kupla pitää kysymyksen tällä sivulla.

  MIKSI SE VOI MYÖS TUHOTA TUOTON. Botti, joka keksii hinnan, on
  pahempi kuin ei bottia lainkaan. Siksi malli ei saa puhua yhdestäkään
  luvusta, jota ei ole `lib/kettu-context.ts`:n taulukossa, ja
  järjestelmäkehote on kirjoitettu sen ympärille. Tätä komponenttia
  muokatessa ei tarvitse tehdä mitään hinnoille, mutta sitä ei myöskään
  saa ohjata kysymään mallilta laskelmia: laskuri laskee, botti
  selittää.

  KOLME ASETTELUPÄÄTÖSTÄ, JOTKA NÄYTTÄVÄT PIKKUASIOILTA MUTTA EIVÄT OLE.

  1. KUPLA EI ILMESTY ENNEN EVÄSTEVALINTAA. Molemmat ovat kelluvia
  elementtejä ruudun alalaidassa, ja päällekkäin ne näyttäisivät
  rikkinäiseltä. Evästeikkuna on lisäksi lain vaatima valinta, eikä
  sen päälle saa laittaa mitään, mikä vie siitä huomion.

  2. Z-INDEKSI ON 70. Evästeikkuna on 80 ja sen on pysyttävä päällä.
  Mobiilin `StickyApply` on 30, ja sen on jäätävä alle. Älä nosta tätä
  kahdeksaankymmeneen "jotta se varmasti näkyy".

  3. MOBIILISSA NAPPI ON YLEMPÄNÄ. Sopimussivuilla `StickyApply` vie
  alalaidan noin 56 pikseliä. Ilman nostoa Kettu istuisi tarkalleen
  "Tee sopimus" -napin päällä, eli piilottaisi juuri sen elementin,
  joka tuottaa rahaa.
*/

type Viesti = { role: "user" | "assistant"; content: string };

/** Kolme kysymystä, jotka kävijä oikeasti kysyy ennen vaihtoa. */
const EHDOTUKSET = [
  "Kannattaako minun ottaa pörssi vai kiinteä?",
  "Mitä marginaali tarkoittaa?",
  "Miten sopimuksen vaihto käytännössä menee?",
];

const TERVEHDYS =
  "Moi, olen Kettu. Autan sähkösopimuksen valinnassa ja kerron mitä vertailun luvut tarkoittavat. Omat euromääräsi saat laskurista: /sahkosopimukset";

export default function KettuChat() {
  const [kiinnitetty, setKiinnitetty] = useState(false);
  const [nakyvissa, setNakyvissa] = useState(false);
  const [auki, setAuki] = useState(false);
  const [viestit, setViestit] = useState<Viesti[]>([
    { role: "assistant", content: TERVEHDYS },
  ]);
  const [syote, setSyote] = useState("");
  const [odottaa, setOdottaa] = useState(false);
  const [virhe, setVirhe] = useState<string | null>(null);

  const lokiRef = useRef<HTMLDivElement>(null);
  const syoteRef = useRef<HTMLTextAreaElement>(null);

  /* Portaali vasta asiakkaalla: `document` ei ole olemassa palvelimella. */
  useEffect(() => setKiinnitetty(true), []);

  /*
    NÄKYVYYS SEURAA EVÄSTEVALINTAA.

    Luetaan sama avain kuin `CookieConsent` kirjoittaa. Tapahtumakuuntelu
    on mukana siksi, että valinta tehdään samalla sivulatauksella: ilman
    sitä Kettu ilmestyisi vasta seuraavalla sivulla, eli useimmille ei
    koskaan.
  */
  useEffect(() => {
    const tarkista = () => {
      try {
        setNakyvissa(window.localStorage.getItem(GA_CONSENT_STORAGE_KEY) !== null);
      } catch {
        /* Yksityinen selaustila estää lukemisen. Näytetään silti. */
        setNakyvissa(true);
      }
    };
    tarkista();

    /* Kysely loppuu heti kun valinta on tehty. Ikuinen sekunnin välein
       pyörivä ajastin olisi turhaa työtä koko istunnon ajan, ja se
       pitää puhelimen prosessorin hereillä sivulla, joka ei muuten tee
       mitään. `storage` ei auta tässä: se laukeaa vain toisessa
       välilehdessä tehdystä muutoksesta, ei tässä samassa. */
    if (nakyvissa) return;
    const ajastin = window.setInterval(tarkista, 800);
    window.addEventListener("storage", tarkista);
    return () => {
      window.clearInterval(ajastin);
      window.removeEventListener("storage", tarkista);
    };
  }, [nakyvissa]);

  /* Esc sulkee. Kelluva paneeli ilman Esciä on näppäimistöllä ansa. */
  useEffect(() => {
    if (!auki) return;
    const nappain = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") setAuki(false);
    };
    window.addEventListener("keydown", nappain);
    return () => window.removeEventListener("keydown", nappain);
  }, [auki]);

  /* Uusin viesti näkyviin. Myös streamauksen aikana, jotta teksti ei
     valu näkymän alapuolelle sitä mukaa kuin se saapuu. */
  useEffect(() => {
    const el = lokiRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [viestit, odottaa]);

  useEffect(() => {
    if (auki) syoteRef.current?.focus();
  }, [auki]);

  const laheta = useCallback(
    async (teksti: string) => {
      const puhdas = teksti.trim();
      if (!puhdas || odottaa) return;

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
    [odottaa, viestit]
  );

  if (!kiinnitetty || !nakyvissa) return null;

  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[70]">
      {/*
        AVATTU PANEELI.

        Mobiilissa paneeli vie koko leveyden ja melkein koko korkeuden:
        puhelimessa 360 pikselin ikkuna kelluisi hassusti eikä
        näppäimistön kanssa mahtuisi mihinkään. Työpöydällä se on
        kiinteä 380 pikselin paneeli oikeassa alakulmassa.
      */}
      {auki && (
        <div
          role="dialog"
          aria-label="Kettu, Kettukilpailutuksen avustaja"
          className="theme-light pointer-events-auto absolute inset-x-3 bottom-3 flex max-h-[min(80svh,620px)] flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-[0_18px_60px_-16px_rgba(74,26,2,0.45)] sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[380px]"
        >
          {/* Otsikkopalkki on ainoa oranssi pinta kuplassa. Keskustelu
              itse on vaalea, koska pitkä teksti oranssilla on raskasta
              luettavaa (DESIGN.md: syvyys valoarvoilla). */}
          <div className="theme-ember ember-surface flex shrink-0 items-center gap-3 px-4 py-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-cream">
              <Image
                src="/kettu-naama.webp"
                alt=""
                width={120}
                height={132}
                className="h-9 w-9 object-contain"
              />
            </span>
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
              onClick={() => setAuki(false)}
              aria-label="Sulje keskustelu"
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
                className={v.role === "user" ? "flex justify-end" : "flex justify-start"}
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
              </div>
            ))}

            {virhe && (
              <p className="rounded-xl border border-line bg-white px-3.5 py-2.5 text-[12.5px] text-ink/70">
                {virhe}
              </p>
            )}

            {/* Ehdotukset vain ennen ensimmäistä kysymystä. Tyhjä kenttä
                on huonoin mahdollinen kehotus: kävijä ei tiedä mitä
                botti osaa, joten hän ei kysy mitään. */}
            {viestit.length === 1 && !odottaa && (
              <div className="flex flex-wrap gap-2 pt-1">
                {EHDOTUKSET.map((kysymys) => (
                  <button
                    key={kysymys}
                    type="button"
                    onClick={() => void laheta(kysymys)}
                    className="press rounded-full border border-accent/30 bg-accentSoft px-3 py-1.5 text-left text-[12px] font-semibold text-accentDark transition-colors hover:bg-peach"
                  >
                    {kysymys}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={(ev) => {
              ev.preventDefault();
              void laheta(syote);
            }}
            className="flex shrink-0 items-end gap-2 border-t border-line bg-white px-3 py-3"
          >
            <textarea
              ref={syoteRef}
              value={syote}
              onChange={(ev) => setSyote(ev.target.value)}
              onKeyDown={(ev) => {
                /* Enter lähettää, vaihto ja Enter tekee rivinvaihdon.
                   Chatissa tämä on odotettu käytös; lomakkeen oletus
                   (Enter tekee rivinvaihdon) tuntuisi rikkinäiseltä. */
                if (ev.key === "Enter" && !ev.shiftKey) {
                  ev.preventDefault();
                  void laheta(syote);
                }
              }}
              rows={1}
              maxLength={600}
              placeholder="Kysy sähkösopimuksista"
              aria-label="Kysy Ketulta"
              className="max-h-28 min-h-[42px] flex-1 resize-none rounded-xl border border-line bg-mist/50 px-3 py-2.5 text-[13.5px] text-ink outline-none transition-colors placeholder:text-ink/40 focus:border-accent/50 focus:bg-white"
            />
            <button
              type="submit"
              disabled={odottaa || !syote.trim()}
              aria-label="Lähetä kysymys"
              className="press grid h-[42px] w-[42px] shrink-0 place-items-center rounded-xl bg-accent text-onEmber transition-opacity disabled:opacity-35"
            >
              <Send size={17} aria-hidden />
            </button>
          </form>

          {/*
            VASTUUVAPAUS ON PAKOLLINEN, EI KOHTELIAISUUTTA.

            Botti on kielimalli, ja kielimalli voi erehtyä myös silloin
            kun sille on annettu oikeat luvut. Sivuston koko lupaus on,
            että luvut pitävät paikkansa, joten se lupaus ei saa ulottua
            koneen puheeseen ilman varausta. Älä poista tätä riviä.
          */}
          <p className="shrink-0 border-t border-line bg-mist/60 px-4 py-2 text-[10.5px] leading-tight text-ink/50">
            Kettu on tekoäly ja voi erehtyä. Sitovat hinnat ja ehdot näet aina sähköyhtiön omalta
            sivulta.
          </p>
        </div>
      )}

      {/*
        SULJETTU NAPPI.

        Kermanvalkoinen ympyrä, ei oranssi: Kettu itse on oranssi, ja
        oranssi kettu oranssilla napilla katoaisi. Kerma antaa myös
        sivulle kolmannen kelluvan pinnan, joka ei kilpaile
        "Tee sopimus" -napin kanssa huomiosta. Nappi ei saa koskaan olla
        kirkkaampi kuin ostonappi.
      */}
      {!auki && (
        <button
          type="button"
          onClick={() => {
            setAuki(true);
            trackEvent("kettu_open", {});
          }}
          aria-label="Avaa Ketun chat"
          className="lift press pointer-events-auto absolute bottom-[84px] right-4 grid h-[62px] w-[62px] place-items-center overflow-hidden rounded-full border border-line bg-cream shadow-[0_8px_26px_-8px_rgba(74,26,2,0.5)] sm:bottom-6 sm:right-6 sm:h-[66px] sm:w-[66px] md:bottom-6"
        >
          <Image
            src="/kettu-naama.webp"
            alt=""
            width={200}
            height={220}
            className="h-[52px] w-[52px] object-contain sm:h-[56px] sm:w-[56px]"
          />
          {/* Tilapiste on KULTAINEN, ei vihreä. Vihreä olisi chattien
              tavanomainen "paikalla"-väri, mutta se on kolmas väri, ja
              CLAUDE.md sallii vain kettuoranssin ja kullan. Yksi
              poikkeus riittää tekemään muistakin poikkeuksista
              helppoja. */}
          <span
            className="absolute bottom-1 right-1 h-2.5 w-2.5 rounded-full border-2 border-cream bg-gold"
            aria-hidden
          />
        </button>
      )}
    </div>,
    document.body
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
const POLKU = /(\/(?:sahkosopimukset|lainat|blogi|luottokortit|tietoa|kayttoehdot|tietosuoja)(?:\/[a-z0-9-]+)*)/gi;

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
