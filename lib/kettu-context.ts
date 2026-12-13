import {
  ASSUMED_SPOT_AVG,
  SPOT_AVG_BASIS,
  SPOT_AVG_SOURCE,
  SPOT_AVG_VAT,
  PRICE_DATE,
  TYPE_LABEL,
  getPlans,
  type ElectricityPlan,
} from "@/lib/energy";
import { getPosts } from "@/lib/data";

/*
  ======================================================================
  KETUN TIETOPOHJA — MITÄ KIELIMALLI SAA TIETÄÄ
  ======================================================================

  MIKSI TÄMÄ TIEDOSTO ON OLEMASSA.

  Kielimalli osaa puhua sähkösopimuksista ilman mitään dataa. Se on
  nimenomaan ongelma, ei hyöty: se puhuisi silloin koulutusaineistonsa
  hinnoilla, jotka ovat sekä vanhoja että eri yhtiöiltä kuin tämän
  vertailun 25 riviä. Kävijälle ero ei näy mitenkään, ja väärä luku
  botin suusta on sivuston kannalta sama asia kuin väärä luku
  kortissa: `CLAUDE.md`:n mukaan koko ansaintamalli on se, että
  lukuihin luotetaan.

  Siksi malli saa jokaisessa pyynnössä mukaansa tämän tiedoston
  tuottaman taulukon, ja järjestelmäkehote (`app/api/kettu/route.ts`)
  kieltää sitä kertomasta yhtäkään hintaa, joka ei ole taulukossa.
  Taulukko on ainoa hintalähde, ei lisätieto muun päälle.

  MIKSI TEKSTITAULUKKO EIKÄ RAAKA JSON. Sama tieto vie taulukkona noin
  kolmanneksen siitä, mitä `data/electricity.json` veisi sellaisenaan,
  koska kuvailevat tekstit (`summary`, `pros`, `cons`, `faq`) jätetään
  pois. Jokainen pyyntö maksaa syötetokeneista, ja botti lähettää koko
  kontekstin uudelleen joka viestillä. Kolmannes on siis suoraan
  kolmannes laskusta.

  MITÄ TÄSTÄ EI SAA POISTAA. `checkedAt` ja `PRICE_DATE` ovat mukana,
  jotta botti voi sanoa milloin luku on tarkistettu. Ilman päivämäärää
  vastaus esittää hinnan ajattomana totuutena, ja juuri siitä syntyi
  Hehku-virhe lokakuussa 2026 (ks. CLAUDE.md).
*/

/** Yksi sopimusrivi mallille, yhtenä tiiviinä rivinä. */
function planRow(p: ElectricityPlan): string {
  const osat: string[] = [
    p.provider + " " + p.name,
    TYPE_LABEL[p.type] + (p.fixedTermMonths ? " " + p.fixedTermMonths + " kk" : ""),
  ];

  if (p.type === "spot") {
    osat.push("marginaali " + fmt(p.spotMargin ?? 0) + " c/kWh");
  } else {
    osat.push("energia " + fmt(p.energyPrice ?? 0) + " c/kWh");
  }

  osat.push("perusmaksu " + fmt(p.basicFee) + " €/kk");

  const c = p.campaign;
  if (c) {
    const kampanja: string[] = [];
    if (c.spotMargin != null) kampanja.push("marginaali " + fmt(c.spotMargin) + " c/kWh");
    if (c.energyPrice != null) kampanja.push("energia " + fmt(c.energyPrice) + " c/kWh");
    if (c.basicFee != null) kampanja.push("perusmaksu " + fmt(c.basicFee) + " €/kk");
    osat.push(
      "KAMPANJA " + c.months + " kk: " + (kampanja.join(", ") || c.label) +
        (c.limit ? " (" + c.limit + ")" : "")
    );
  }

  if (p.green) osat.push("uusiutuva");
  if (p.kwhLimit) osat.push("vain alle " + p.kwhLimit + " kWh/v kulutukselle");
  if (p.region) osat.push("alue: " + p.region);
  osat.push(p.partner === false ? "ei kumppanuutta" : "kumppani");
  osat.push("sivu /sahkosopimukset/sopimus/" + p.slug);
  if (p.checkedAt) osat.push("tarkistettu " + p.checkedAt);

  return "- " + osat.join(" | ");
}

function fmt(n: number): string {
  return n.toLocaleString("fi-FI", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/**
 * Koko tietopohja yhtenä merkkijonona.
 *
 * Rakennetaan pyyntökohtaisesti eikä moduulitasolla vakioksi, koska
 * `data/electricity.json` muuttuu julkaisun yhteydessä ja välimuistiin
 * jäänyt vanha taulukko olisi juuri se virhe, jota vastaan koko
 * tiedosto on olemassa. Rakentaminen on muutaman millisekunnin työ,
 * eikä siitä kannata tehdä optimointikohdetta.
 */
export function buildKettuContext(): string {
  const plans = getPlans();

  const spot = plans.filter((p) => p.type === "spot");
  const fixed = plans.filter((p) => p.type === "fixed");
  const open = plans.filter((p) => p.type === "open");

  const artikkelit = getPosts()
    .map((post) => "- " + post.title + " → /blogi/" + post.slug)
    .join("\n");

  return [
    "## Sopimusdata, tarkistettu " + PRICE_DATE,
    "",
    "Hinnat ovat c/kWh ja €/kk, arvonlisävero mukana. Kampanjan jälkeen",
    "voimaan jää se hinta, joka on rivillä ennen sanaa KAMPANJA.",
    "",
    "### Pörssisähkö (" + spot.length + " kpl)",
    spot.map(planRow).join("\n"),
    "",
    "### Kiinteä hinta (" + fixed.length + " kpl)",
    fixed.map(planRow).join("\n"),
    "",
    "### Toistaiseksi voimassa olevat (" + open.length + " kpl)",
    open.length ? open.map(planRow).join("\n") : "- ei yhtään juuri nyt",
    "",
    "### Pörssihinnan oletuskeskiarvo",
    "Vertailu laskee pörssisopimuksen kokonaishinnan keskiarvolla " +
      fmt(ASSUMED_SPOT_AVG) + " c/kWh (" + SPOT_AVG_BASIS + ", " + SPOT_AVG_VAT + ").",
    "Lähde: " + SPOT_AVG_SOURCE + ".",
    "Tämä on oletus, ei ennuste. Sano se, jos kerrot pörssisopimuksen euromäärän.",
    "",
    "## Sivuston rakenne",
    "- /sahkosopimukset = vertailu ja laskuri. Tänne ohjataan melkein aina.",
    "- /sahkosopimukset/sopimus/[slug] = yhden sopimuksen oma sivu.",
    "- /lainat = lainojen kilpailutus, ohjaa kumppanille.",
    "- /blogi = oppaat.",
    "- /tietoa = kuka pitää sivustoa yllä ja miten se ansaitsee.",
    "",
    "## Oppaat",
    artikkelit,
  ].join("\n");
}
