"use client";

import Image from "next/image";
import Link from "next/link";
import { Leaf, Star, Tag, TrendingDown, TrendingUp } from "lucide-react";
import type { ElectricityPlan } from "@/lib/energy";
import {
  campaignMonthlyCost,
  normalAnnualCost,
  ownChargesAnnual,
  periodCost,
  RANK_MONTHS,
  TYPE_LABEL,
} from "@/lib/energy";
import AffiliateButton from "../AffiliateButton";
import FoxPaw from "../FoxPaw";

/*
  ======================================================================
  SOPIMUSKORTTI — UUSI MUOTO 13.12.2026
  ======================================================================

  Jessen pyyntö: "tee niistä simppelin tyylikkäät ja sellaset et haluat
  painaa niistä." Kortti kirjoitettiin kokonaan uusiksi. Alla se, mikä
  muuttui ja miksi, jottei mitään näistä päätetä vahingossa takaisin.

  1. TAVALLINEN KORTTI ON VAALEA. KETUN VALINTA ON ORANSSI.

  Aiemmin jokainen kortti oli `theme-ember`, eli koko tuloslista oli
  kahdenkymmenenviiden oranssin laatikon pino. `DESIGN.md`:n mukaan
  oranssit vyöt ovat sivun RYTMI, ja rytmi edellyttää taukoja: 25
  peräkkäistä oranssia pintaa ei ole vyö vaan seinä.

  Nyt oranssia on tuloslistassa täsmälleen yksi kortti, se jota kortin
  on tarkoitus myydä. Yksi kylläinen pinta kahdenkymmenenneljän vaalean
  joukossa löytyy ruudulta ennen kuin yhtään lukua on luettu, eikä
  erottumiseen tarvittu yhtään uutta väriä. Tämä on Jessen päätös
  13.12.2026 ("A mut ketun valinta kortti on oranssi").

  ÄLÄ TEE TÄSTÄ KAHTA KOMPONENTTIA. Sama kortti, kaksi teemaa: kaikki
  ember-poikkeukset on koottu alla olevaan `e()`-apuriin, eli jokainen
  ehto on yhdessä kohdassa. Kahdessa tiedostossa ne erkanisivat
  ensimmäisessä hintamuutoksessa.

  2. NAPPI ON KORTIN KIRKKAIN PISTE, MOLEMMILLA POHJILLA.

  Vaalealla kortilla `btn-ember` (oranssi) on ainoa kylläinen väri koko
  rivissä. Oranssilla kortilla oranssi nappi katoaisi pohjaansa, joten
  siellä nappi on kermanvalkoinen (`variant="inverse"`). Kirkkain piste
  siirtyy, väri vaihtuu, logiikka on sama.

  3. ERITTELY ON AINA NÄKYVISSÄ.

  Marginaali, perusmaksu, ero nykyiseen ja yhtiön oma osuus ovat omassa
  lohkossaan kortin alalaidassa. Ne eivät ole piilossa eivätkä poissa.

  ÄLÄ LAITA NIITÄ ALASVETOVALIKKOON. Niin tehtiin 13.12.2026 ja Jesse
  perui sen samana päivänä. Kävijä, joka tarkistaa marginaalin, on
  lähimpänä ostonappia, eikä häntä pidä pyytää painamaan ensin jotain
  muuta. Avattava lohko tekee korteista myös eri korkuisia sen mukaan
  mikä sattuu olemaan auki, jolloin hintoja ei voi silmäillä
  pystysuoraan.

  4. SIJALUKUA EI OLE.

  Logon vieressä oli numero 1, 2, 3 … Se poistettiin 13.12.2026 Jessen
  pyynnöstä, ja poisto on perusteltu: lista on jo järjestyksessä, eli
  numero kertoi sen mikä näkyi ilman sitä. Vastineeksi se vei logon
  vierestä 40 pikseliä, siis juuri sen tilan, jolla logo saatiin
  isommaksi. Hintapalkki ja Ketun valinta -merkki tekevät
  järjestyksen näkyväksi.

  5. MITÄ PINNALLE JÄI, JA MIKSI JUURI NE.

  Logo ja nimi (mikä sopimus), iso €/kk (paljonko), "sitten X €/kk"
  (milloin se muuttuu), kampanjamerkki (miksi juuri nyt), Ketun valinta
  (mikä on paras) ja nappi. Kuusi asiaa, joista jokainen vastaa yhteen
  kysymykseen. Hintapalkki jäi myös, mutta kolmen pikselin viivana ilman
  otsikkoa: se on `CLAUDE.md`:n CRO-kohta 7 ja halvin mahdollinen tapa
  tehdä listasta silmäiltävä.

  6. MITÄ EI SAA TEHDÄ.

  Älä piilota "sitten X €/kk" -riviä erittelyyn tilan säästämiseksi. Se
  on ainoa asia, joka estää korttia lupaamasta kampanjahintaa pysyvänä,
  ja se on `CLAUDE.md`:n CRO-kohdassa 6 merkitty pakolliseksi. Sama
  koskee kiinteiden "X € / 2 vuotta" -lukua, joka on listan
  järjestysperuste ja siten ainoa selitys sille, miksi rivi voi olla eri
  kohdassa kuin sen iso luku antaisi olettaa.
*/

/**
 * KORTIN MERKKI — VAIN YKSI LAJI.
 *
 * Tässä oli aiemmin kaksi merkkiä: kermanvalkoinen "Edullisin tällä
 * hetkellä" ja kultainen "Ketun valinta", ja ne saattoivat osua eri
 * kortteihin. Kun molemmat merkit tarkoittavat samaa korttia, kaksi
 * merkkiä on yksi liikaa, ja kahdesta merkistä syntyy kysymys "mitä
 * eroa näillä on?" juuri ennen ostonappia.
 */
export type PlanBadge = { kind: "fox" } | null;

/**
 * Hintarivien luvut aina kahdella desimaalilla.
 *
 * `toLocaleString` pudottaa turhat nollat, joten sama kortti saattoi näyttää
 * "0,40 c/kWh" yhdessä kohdassa ja "0,4 c/kWh" toisessa. Epätasainen
 * desimaali luetaan huolimattomuutena, ja huolimaton hintataulukko on juuri
 * se, joka saa kävijän tarkistamaan luvut muualta.
 */
function money(n: number): string {
  return n.toLocaleString("fi-FI", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function PlanCard({
  plan,
  kwh,
  badge = null,
  compareDiff = null,
  minCost,
  maxCost,
  rank,
  strength,
}: {
  plan: ElectricityPlan;
  kwh: number;
  badge?: PlanBadge;
  /**
   * Ero käyttäjän nykyiseen sopimukseen euroina vuodessa.
   * Positiivinen = tämä on halvempi. `null` = käyttäjä ei ole kertonut
   * nykyistä hintaansa, jolloin vertailua ei ole olemassa eikä sitä
   * keksitä listan kalleimmasta.
   */
  compareDiff?: number | null;
  /** Listan halvin vuosihinta. Hintapalkin nollakohta. */
  minCost: number;
  /** Säilytetty rajapinnassa: kutsupaikka laskee sen joka tapauksessa,
   *  ja palkin kääntäminen takaisin kalleimman suhteeksi ei vaadi
   *  propin lisäämistä uudelleen. */
  maxCost?: number;
  /** Sijaluku valitussa järjestyksessä. EI NÄY KORTILLA (ks. kohta 4
   *  tiedoston alussa). Säilytetty rajapinnassa, koska kutsupaikka
   *  laskee sen joka tapauksessa listan indeksistä ja numeron
   *  palauttaminen on silloin yhden elementin muutos. */
  rank?: number;
  /**
   * Yhden lauseen vahvuus merkittömälle kortille, esim. "Pienin perusmaksu".
   * Laskettu vertailtavasta joukosta `ElectricityExperience`-komponentissa.
   * Näytetään vain, kun kortilla ei ole Ketun merkkiä.
   */
  strength?: string;
}) {
  void maxCost;
  void rank;

  /** Kiinteän sopimuksen järjestysperuste: kahden vuoden kokonaishinta. */
  const locked = plan.type === "fixed";
  const twoYears = periodCost(plan, kwh, RANK_MONTHS);

  /*
    ISO LUKU ON ENSI KUUN HINTA, EI KESKIARVO.

    Kukaan ei maksa keskiarvoa yhtenäkään kuukautena, eikä keskiarvoa voi
    verrata omaan laskuun. Oma lasku on ainoa vertailukohta, joka
    lukijalla on, joten nimeämätön keskiarvo isolla fontilla olisi sekä
    väärä luku että väärin luettu.
  */
  const monthly = campaignMonthlyCost(plan, kwh);

  /*
    HINTAPALKKI: PITKÄ PALKKI = HALPA.

    Palkki on halvimman hinnan suhde tämän kortin hintaan, eli halvin saa
    täyden palkin ja kaksi kertaa kalliimpi puolikkaan. Päinvastoin
    piirretty palkki johtaisi harhaan sekunnin ajan, ja väärinpäin luettu
    kaavio on huonompi kuin ei kaaviota lainkaan.

    Katto on 100: `minCost` on halvin VUOSIhinta ja jakaja tämän kortin
    ensi kuun hinta kertaa 12, joten kampanjakuukausi voi olla halvempi
    kuin listan halvin vuosi ja palkki valuisi laatikon yli.
  */
  const barWidth = Math.min(
    100,
    Math.max(8, Math.round((minCost / (monthly * 12)) * 100))
  );

  const diffMonthly = compareDiff === null ? null : compareDiff / 12;
  const foxPick = badge?.kind === "fox";
  const campaign = plan.campaign ?? null;

  /*
    KAIKKI ORANSSIN KORTIN POIKKEUKSET YHDESSÄ APURISSA.

    `e(emberLuokat, vaaleaLuokat)` palauttaa jommankumman. Syy olla
    kirjoittamatta näitä `theme-ember`in varaan on DESIGN.md:n
    ember-ansa: `bg-white` on ember-vyöllä ORANSSI ja `text-accentDark`
    on VAALEA KERMA, eli juuri ne kaksi luokkaa, joilla vaalea kortti on
    rakennettu, kääntyvät päinvastoin. Automaattinen kääntyminen riittää
    siellä, missä se osuu oikein (`text-ink`, `border-line`), mutta
    pinnat ja korostusvärit on pakko valita käsin.
  */
  const e = (ember: string, light: string) => (foxPick ? ember : light);

  /* Kampanjan jälkeinen pysyvä kuukausihinta. Iso euroluku on
     kampanjahinta, joka loppuu, joten tämä on sen pariluku. */
  const normalMonthly = campaign ? normalAnnualCost(plan, kwh) / 12 : null;

  /*
    YHTIÖN OMA OSUUS — HINTA ILMAN PÖRSSIN SPOT-HINTAA.

    Iso euroluku sisältää itse sähkön, joka lasketaan oletuskeskihinnalla.
    Se on oikea tapa esittää kokonaishinta, mutta tekee luvusta osittain
    ennusteen. Tämä erottaa siitä sen osan, joka EI ole ennuste:
    perusmaksu ja marginaali ovat sopimusehtoja. Se on myös ainoa osa,
    johon kilpailuttaminen vaikuttaa.
  */
  const omaOsuusVuosi = ownChargesAnnual(plan, kwh);

  const energiaOtsikko = plan.type === "spot" ? "Marginaali" : "Energia";

  const energiaNytLuku = money(
    plan.type === "spot"
      ? campaign?.spotMargin ?? plan.spotMargin ?? 0
      : campaign?.energyPrice ?? plan.energyPrice ?? 0
  );

  const energiaSittenLuku =
    plan.type === "spot"
      ? campaign?.spotMargin != null
        ? money(plan.spotMargin ?? 0)
        : null
      : campaign?.energyPrice != null
        ? money(plan.energyPrice ?? 0)
        : null;

  const perusmaksuNytLuku = money(campaign?.basicFee ?? plan.basicFee);

  const perusmaksuSittenLuku =
    campaign?.basicFee != null && campaign.basicFee !== plan.basicFee
      ? money(plan.basicFee)
      : null;

  return (
    /*
      KAKSI POHJAA, SAMA RAKENNE.

      Vaalea kortti: `theme-light` on PAKOLLINEN, koska lista voi olla
      ember-vyön sisällä. Ilman sitä `bg-white` piirtyisi oranssina.

      Ketun valinta: `theme-ember ember-surface` eli sama pinta kuin
      sivun oransseilla vyöillä, kultainen reuna ja kultainen hohde.
      Reuna ja hohde eivät ole koriste: oranssi kortti oranssin vyön
      sisällä tarvitsee rajan, joka ei ole pelkkä sävyero.
    */
    <article
      className={
        foxPick
          ? "theme-ember ember-surface group relative overflow-hidden rounded-2xl border border-gold/70 shadow-[0_3px_22px_-6px_rgba(168,62,10,0.5)] transition-shadow duration-200 hover:shadow-[0_8px_32px_-8px_rgba(168,62,10,0.62)]"
          : "theme-light group relative overflow-hidden rounded-2xl border border-line bg-white shadow-card transition-shadow duration-200 hover:shadow-cardHover"
      }
    >
      {/*
        YLÄNAUHA — VAIN AIKAAN SIDOTTU TIETO.

        Nauhassa on kaksi asiaa ja molemmilla on takaraja: Ketun valinta
        (voi vaihtua kun hinnat muuttuvat) ja kampanja. Sopimustyyppi ja
        uusiutuvuus eivät ole aikaan sidottuja, joten ne ovat nimen alla.

        Nauhaa ei piirretä tyhjänä. Yhden sarakkeen listassa ei ole mitään
        mihin kohdistaa, joten tyhjä nauha olisi pelkkää korkeutta.
      */}
      {(foxPick || campaign) && (
        <div
          className={`flex flex-wrap items-center gap-x-2.5 gap-y-1.5 border-b px-4 py-2 sm:px-5 ${e(
            "border-cream/20 bg-black/20",
            "border-line bg-peach/70"
          )}`}
        >
          {foxPick && (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-gold px-2 py-[3px] font-display text-[10px] font-extrabold uppercase leading-none tracking-[0.13em] text-[#4A2E06]">
              <FoxPaw size={11} /> Ketun valinta
            </span>
          )}
          {foxPick && (
            <span className="shrink-0 font-data text-[10.5px] font-bold leading-none text-goldInk">
              {locked ? "Halvin 2 vuodessa" : "Halvin nyt"}
            </span>
          )}
          {campaign && (
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <span
                className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-[3px] font-display text-[9.5px] font-extrabold uppercase leading-none tracking-[0.1em] text-[#A83E0A] ${e(
                  "border-cream bg-cream",
                  "border-accent/25 bg-white"
                )}`}
              >
                <Tag size={10} aria-hidden /> Tarjous
              </span>
              <span
                className={`truncate text-[11.5px] font-bold leading-none ${e(
                  "text-cream",
                  "text-accentDark"
                )}`}
              >
                {campaign.label}
                {campaign.limit ? ` · ${campaign.limit}` : ""}
              </span>
            </span>
          )}
        </div>
      )}

      {/*
        PÄÄRIVI — KOLME LOHKOA.

        Alle 1024 px: tunniste omalla rivillään, sen alla hinta ja nappi
        vierekkäin. Nappi ei saa mennä omalle rivilleen, koska rivi
        kasvaisi noin 60 pikseliä ja puhelimen ruudulle mahtuisi enää
        yksi sopimus.

        1024 px ja yli: tunniste, hinta ja nappi omina sarakkeinaan, eli
        jokaisen rivin nappi on samassa pystylinjassa. Silloin listaa voi
        selata nappi kerrallaan eikä kohdetta tarvitse etsiä joka
        rivistä uudelleen.
      */}
      <div className="grid grid-cols-1 gap-x-6 gap-y-4 p-4 sm:p-5 lg:grid-cols-[minmax(260px,1.4fr)_minmax(150px,1fr)_180px] lg:items-center">
        <div className="flex min-w-0 items-center gap-3">
          <ProviderLogo provider={plan.provider} logo={plan.logo} ember={foxPick} />
          <div className="min-w-0">
            <h3 className="truncate font-display text-[15.5px] font-bold leading-tight text-ink sm:text-[16.5px]">
              <Link
                href={`/sahkosopimukset/sopimus/${plan.slug}`}
                className="underline-offset-4 hover:underline"
              >
                {plan.provider}
              </Link>
            </h3>
            <p className="truncate text-[12.5px] leading-tight text-ink/60">{plan.name}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <TypeBadges plan={plan} ember={foxPick} />
            </div>
            {/* Vahvuuslause merkittömälle kortille. Pieni kirjain, ei
                ikonia: jos tämä näyttäisi merkiltä, jokaisella kortilla
                olisi merkki eli yhdelläkään ei olisi. */}
            {!foxPick && strength && (
              <p className="mt-1.5 flex min-w-0 items-center gap-2 text-[11.5px] font-semibold leading-none text-ink/55">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-gold" aria-hidden />
                <span className="truncate">{strength}</span>
              </p>
            )}
          </div>
        </div>

        {/* Hinta ja nappi samalla rivillä pienellä ruudulla, omina
            sarakkeinaan isolla. `lg:contents` purkaa kääreen, jolloin
            kumpikin palaa omaksi ruudukkosarakkeekseen eikä
            asettelupuita tarvitse ylläpitää kahta. */}
        <div className="flex items-end gap-4 lg:contents">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-1.5">
              <span className="font-display font-data font-price text-[30px] font-extrabold leading-none tracking-[-0.03em] text-ink sm:text-[34px]">
                {money(monthly)} €
              </span>
              <span className="font-display text-[13px] font-semibold text-ink/60">/ kk</span>
            </div>

            {/* Hintapalkki: pitkä palkki = halpa. Kolme pikseliä, ei
                otsikkoa. Ks. `barWidth`-perustelu ja CLAUDE.md CRO 7. */}
            <div
              className={`mt-2.5 h-[3px] w-full overflow-hidden rounded-full ${e(
                "bg-black/25",
                "bg-line"
              )}`}
              role="img"
              aria-label={`Ensi kuun hinta suhteessa vertailun edullisimpaan: mitä pidempi palkki, sitä edullisempi sopimus. Tämä ${barWidth} prosenttia täydestä.`}
              title="Mitä pidempi palkki, sitä edullisempi sopimus ensi kuussa"
            >
              <div
                className={`h-full rounded-full transition-all duration-500 ${e(
                  "bg-gold",
                  "bg-accent/55"
                )}`}
                style={{ width: `${barWidth}%` }}
              />
            </div>

            {/*
              KAKSI PAKOLLISTA LUKUA. ÄLÄ SIIRRÄ NÄITÄ ERITTELYYN.

              "Sitten Y €/kk" kertoo mihin kampanjahinta nousee, ja
              "X € / 2 vuotta" (vain kiinteät) on listan järjestysperuste.
              Ilman niitä kortti näyttäisi halvimman ensimmäisen vuoden ja
              piilottaisi pysyvän hinnan, mikä on täsmälleen se temppu,
              jota tämä vertailu ei tee.
            */}
            <p className="mt-2 text-[11.5px] leading-snug text-ink/60">
              {campaign ? (
                <span className="whitespace-nowrap">
                  {campaign.months} kk, sitten{" "}
                  <span className="font-data font-bold text-ink/85">
                    {normalMonthly !== null ? money(normalMonthly) : "–"} €
                  </span>{" "}
                  / kk
                </span>
              ) : (
                "Laskettu kulutuksellasi"
              )}
              {locked && (
                <>
                  <span className={`mx-1.5 ${e("text-cream/40", "text-line")}`} aria-hidden>
                    ·
                  </span>
                  <span className="whitespace-nowrap">
                    <span className="font-data font-semibold text-ink/75">
                      {twoYears.toLocaleString("fi-FI", { maximumFractionDigits: 0 })} €
                    </span>{" "}
                    / 2 vuotta
                  </span>
                </>
              )}
            </p>
          </div>

          {/* Nappi on kortin ainoa kylläinen väri, eli sen kirkkain
              piste. Vaalealla kortilla `primary` (btn-ember) toimii;
              oranssilla kortilla oranssi nappi katoaisi pohjaansa, joten
              siellä käytetään kermanvalkoista `inverse`-varianttia. */}
          <div className="flex w-[140px] shrink-0 flex-col items-stretch sm:w-[180px]">
            <AffiliateButton
              href={plan.affiliateUrl}
              cardId={plan.id}
              placement="energy-grid"
              analytics={{
                category: "electricity",
                provider: plan.provider,
                plan: plan.name,
              }}
              variant={foxPick ? "inverse" : "primary"}
              className="lift press w-full !px-3 !py-3 !text-[14px] leading-tight sm:!px-5 sm:!py-3.5 sm:!text-[15px]"
            >
              {plan.partner ? "Tee sopimus" : "Siirry palveluntarjoajalle"}
            </AffiliateButton>
          </div>
        </div>
      </div>

      {/*
        ERITTELY — AINA NÄKYVISSÄ.

        Tässä oli 13.12.2026 hetken aikaa `<details>`-alasvetovalikko.
        Jesse poisti sen samana päivänä: erittely on osa korttia, ei
        lisätieto sen takana.

        MIKSI SE ON OIKEIN. Klikki maksaa aina jotain, ja tässä se maksoi
        väärässä kohdassa. Kävijä, joka haluaa tarkistaa marginaalin ja
        perusmaksun, on juuri se kävijä joka on lähimpänä ostonappia:
        hän ei selaa vaan vertaa. Piilotettu erittely pyysi häntä
        painamaan ensin jotain muuta kuin "Tee sopimus", ja jokainen
        väliklikki on tilaisuus poistua.

        Lisäksi piilotettu erittely teki korteista eri korkuisia sen
        mukaan, mikä sattui olemaan auki, jolloin hintoja ei voinut enää
        silmäillä pystysuoraan. Yhden sarakkeen listan koko idea on, että
        sama luku on joka rivillä samassa kohdassa.
      */}
      <div
        className={`border-t px-4 py-4 sm:px-5 ${e(
          "border-cream/20 bg-black/18",
          "border-line bg-mist/55"
        )}`}
      >
        <div className="grid grid-cols-2 gap-3">
          <HintaLaatta
            ember={foxPick}
            otsikko={energiaOtsikko}
            luku={energiaNytLuku}
            yksikko="c/kWh"
            selite={plan.type === "spot" ? "pörssihinnan päälle" : "sisältää sähkön"}
            sitten={
              energiaSittenLuku && campaign
                ? `${campaign.months} kk, sitten ${energiaSittenLuku}`
                : null
            }
          />
          <HintaLaatta
            ember={foxPick}
            otsikko="Perusmaksu"
            luku={perusmaksuNytLuku}
            yksikko="€/kk"
            selite="joka kuukausi"
            sitten={
              perusmaksuSittenLuku && campaign
                ? `${campaign.months} kk, sitten ${perusmaksuSittenLuku}`
                : null
            }
          />
        </div>

        {/*
          ERO NYKYISEEN NÄKYY MYÖS SILLOIN KUN SE ON HUONO.

          Kun kalliimpikin sopimus kertoo eron samassa kohdassa,
          listasta tulee työkalu eikä myyntiesite. Kävijä uskoo luvut,
          koska ne eivät kaikki osoita samaan suuntaan.
        */}
        {diffMonthly !== null && Math.abs(diffMonthly) > 0.5 && (
          <p
            className={`mt-3 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[12px] ${
              diffMonthly > 0.5
                ? e(
                    "border-cream/45 bg-cream/15 text-cream",
                    "border-accent/30 bg-accentSoft text-accentDark"
                  )
                : e("border-cream/20 bg-black/15 text-cream/80", "border-line bg-white text-ink/60")
            }`}
          >
            {diffMonthly > 0.5 ? (
              <>
                <TrendingDown size={13} className="shrink-0" aria-hidden />
                <span>
                  Säästät <strong className="font-data font-bold">{money(diffMonthly)} €</strong>{" "}
                  / kk nykyiseen verrattuna
                </span>
              </>
            ) : (
              <>
                <TrendingUp size={13} className="shrink-0" aria-hidden />
                <span>
                  <strong className="font-data font-bold">
                    {money(Math.abs(diffMonthly))} €
                  </strong>{" "}
                  / kk kalliimpi kuin nykyinen
                </span>
              </>
            )}
          </p>
        )}

        <div
          className={`mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-[11.5px] ${e(
            "text-cream/70",
            "text-ink/55"
          )}`}
        >
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {omaOsuusVuosi !== null && (
              <span>
                Yhtiön oma osuus{" "}
                <span className={`font-data font-bold ${e("text-cream", "text-ink/75")}`}>
                  {money(omaOsuusVuosi / 12)} €/kk
                </span>{" "}
                <span className={e("text-cream/55", "text-ink/45")}>ilman pörssin hintaa</span>
              </span>
            )}
            {plan.rating !== null ? (
              <span>
                <Star size={13} className="mr-1 inline fill-star text-star" aria-hidden />
                <span className={`font-data font-bold ${e("text-cream", "text-ink/75")}`}>
                  {plan.rating.toFixed(1)}
                </span>
                {plan.reviews !== null ? ` (${plan.reviews})` : ""}
              </span>
            ) : plan.checkedAt ? (
              <span>Hinta tarkistettu {new Date(plan.checkedAt).toLocaleDateString("fi-FI")}</span>
            ) : null}
          </span>
          <Link
            href={`/sahkosopimukset/sopimus/${plan.slug}`}
            className={`font-semibold underline-offset-4 hover:underline ${e(
              "text-goldInk",
              "text-accentDark"
            )}`}
          >
            Kaikki tiedot sopimuksesta
          </Link>
        </div>
      </div>
    </article>
  );
}

/**
 * Yksi hinnan osa isona lukuna.
 *
 * Laatta on tarkoituksella tyhmä: se ei tiedä mitään sopimustyypeistä
 * eikä kampanjoista, vaan saa valmiit merkkijonot. Marginaali ja
 * perusmaksu käyttäytyvät eri tavalla (marginaali on pörssin päälle,
 * perusmaksu ei), ja jos laatta päättelisi eron itse, sama ehto olisi
 * kahdessa paikassa.
 *
 * `selite` on aina paikalla myös ilman kampanjaa. Ilman sitä kaksi
 * laattaa olisivat eri korkuisia sen mukaan onko sopimuksella kampanja.
 */
function HintaLaatta({
  otsikko,
  luku,
  yksikko,
  selite,
  sitten,
  ember = false,
}: {
  otsikko: string;
  luku: string;
  yksikko: string;
  selite: string;
  sitten: string | null;
  ember?: boolean;
}) {
  return (
    <div
      className={`min-w-0 rounded-xl border px-3 py-2.5 ${
        ember ? "border-cream/20 bg-black/20" : "border-line bg-white"
      }`}
    >
      <p
        className={`truncate font-display text-[9.5px] font-extrabold uppercase leading-none tracking-[0.13em] ${
          ember ? "text-goldInk/85" : "text-ink/45"
        }`}
      >
        {otsikko}
      </p>
      <p
        className={`mt-1.5 whitespace-nowrap font-data text-[21px] font-extrabold leading-none tracking-[-0.025em] ${
          ember ? "text-cream" : "text-ink"
        }`}
      >
        {luku}
        <span
          className={`ml-1 font-display text-[10.5px] font-bold tracking-normal ${
            ember ? "text-cream/70" : "text-ink/55"
          }`}
        >
          {yksikko}
        </span>
      </p>
      <p
        className={`mt-1.5 truncate text-[10.5px] leading-tight ${
          ember ? "text-cream/60" : "text-ink/50"
        }`}
      >
        {selite}
      </p>
      {sitten ? (
        <p
          className={`mt-0.5 truncate text-[10.5px] font-semibold leading-tight ${
            ember ? "text-cream/85" : "text-ink/70"
          }`}
        >
          {sitten}
        </p>
      ) : (
        /* Näkymätön paikanpitäjä: pitää kampanjattoman ja kampanjallisen
           laatan samankorkuisina. */
        <p className="mt-0.5 text-[10.5px] leading-tight text-ink/0" aria-hidden>
          &nbsp;
        </p>
      )}
    </div>
  );
}

/**
 * Sopimustyyppi ja uusiutuvuus.
 *
 * Omana komponenttinaan siksi, että merkkilista on ollut kahdessa
 * paikassa ennenkin ja kopioitu lista erkanee ensimmäisessä muutoksessa.
 *
 * Oranssilla kortilla `bg-accentSoft` ja `text-accentDark` kääntyvät
 * (DESIGN.md, ember-ansa), joten uusiutuvuusmerkki saa siellä oman
 * kermareunuksensa. Ilman tätä merkki olisi vaalea vaalealla.
 */
function TypeBadges({ plan, ember = false }: { plan: ElectricityPlan; ember?: boolean }) {
  return (
    <>
      <span
        className={`whitespace-nowrap rounded-md border px-2 py-0.5 text-[10.5px] font-semibold ${
          ember ? "border-cream/25 bg-black/18 text-cream/90" : "border-line bg-mist text-ink/65"
        }`}
      >
        {TYPE_LABEL[plan.type]}
        {plan.fixedTermMonths ? ` · ${plan.fixedTermMonths} kk` : ""}
      </span>
      {plan.green && (
        <span
          className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-[10.5px] font-semibold ${
            ember
              ? "border-cream/35 bg-black/18 text-cream"
              : "border-accent/25 bg-accentSoft text-accentDark"
          }`}
        >
          <Leaf size={11} aria-hidden /> Uusiutuva
        </span>
      )}
    </>
  );
}

/**
 * Yhtiön logo — tai sen paikka, kun logoa ei ole.
 *
 * LAATIKKO ON KIINTEÄ, EI LOGO. Rivilistassa logon jälkeen tulee yhtiön
 * nimi, ja eri levyiset logot aloittaisivat nimet eri kohdasta: lista
 * lukisi siltä kuin rivit olisi ladottu käsin. Kiinteä laatikko +
 * `object-contain` tarkoittaa myös, ettei tunnuksen tarvitse olla neliö.
 * Tunnusta ei muokata, koska logon muuttaminen on tavaramerkin
 * vääristämistä.
 *
 * KOKO KASVOI 13.12.2026 (Jessen pyyntö "isompi logo"). Sijaluvun poisto
 * vapautti logon vierestä noin 40 pikseliä, joten laatikko kasvoi
 * 76×36:sta 112×44:ään ilman että yhtiön nimelle jäi vähemmän tilaa.
 *
 * ORANSSILLA KORTILLA LOGO ON KERMALAATALLA, EIKÄ SE OLE KORISTE.
 * Logojen kirkkaus mitattiin tiedostoista: Sähkötytöt 0, Helen 12, Oomi
 * 35 (asteikko 0–255). Ember-pinnan oma kirkkaus on noin 81, eli nämä
 * kolme tunnusta olisivat suoraan oranssilla lähes näkymättömiä. Koska
 * Ketun valinta on juuri se kortti, jonka halutaan tunnistettavan, logon
 * piilottaminen siinä yhdessä kortissa olisi pahin mahdollinen paikka.
 * Laattaa ei siis saa poistaa "siistimmän" näköiseksi ennen kuin kaikki
 * tunnukset ovat vaaleita, eikä niitä saa itse vaalentaa.
 */
function ProviderLogo({
  provider,
  logo,
  ember = false,
}: {
  provider: string;
  logo?: string;
  ember?: boolean;
}) {
  if (logo) {
    const kuva = (
      <Image
        src={logo}
        alt={`${provider} logo`}
        width={224}
        height={224}
        className="h-10 w-[96px] shrink-0 object-contain sm:h-11 sm:w-[112px]"
      />
    );

    return ember ? (
      <span className="grid shrink-0 place-items-center rounded-xl bg-cream px-2 py-1.5 shadow-[0_1px_3px_rgba(74,26,2,0.3)]">
        {kuva}
      </span>
    ) : (
      kuva
    );
  }

  const initials = provider
    .replace(/\b(Oy|Ab|Oyj)\b/gi, "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  return (
    <span
      className={`grid h-10 w-[96px] shrink-0 place-items-center rounded-xl border font-display text-[16px] font-bold tracking-tight sm:h-11 sm:w-[112px] sm:text-[17px] ${
        ember ? "border-cream/25 bg-black/18 text-cream/65" : "border-line bg-mist text-ink/45"
      }`}
      title={provider}
      aria-hidden
    >
      {initials}
    </span>
  );
}
