import { PRICE_DATE, getPlans, type ElectricityPlan } from "@/lib/energy";

/*
  ======================================================================
  OHJATUN KETUN LUVUT JA SISÄLTÖ
  ======================================================================

  Jessen päätös 16.12.2026: Kettu toimii ensin ilman kielimallia, ja
  kielimalli kytketään päälle myöhemmin kun analytiikasta näkee, mitä
  ihmiset oikeasti kysyvät. Perustelu on `CLAUDE.md`:n Kettu-osiossa.

  MIKSI LUVUT LASKETAAN TÄSSÄ EIKÄ KOMPONENTISSA.

  Kupla on jokaisella sivulla. Jos `KettuChat` toisi `data/electricity.json`:in
  itse, koko 49 sopimuksen tiedosto päätyisi selaimen nippuun jokaisella
  sivulla, myös blogissa jossa sitä ei tarvita mihinkään. Tässä
  tiedostossa lasketaan vain ne muutama luku, jotka vastauksissa
  mainitaan, ja `app/layout.tsx` antaa ne propsina. Selaimeen menee
  kuusi numeroa, ei tuhatta riviä JSONia.

  MIKSI LUVUT EIVÄT OLE TEKSTISSÄ KOVAKOODATTUINA.

  Sama sääntö kuin kaikkialla muualla: hinta joka ei tule
  `data/electricity.json`:ista vanhenee seuraavassa hintatarkistuksessa
  eikä kukaan muista käydä korjaamassa sitä chat-vastauksesta. Jos
  lisäät uuden ohjatun vastauksen, joka mainitsee luvun, lisää luku
  tähän äläkä kirjoita sitä tekstiin.
*/

export type KettuLuvut = {
  /** Näkyvien sopimusten määrä vertailussa. */
  sopimuksia: number;
  /** Milloin hinnat on viimeksi luettu yhtiöiden omilta sivuilta. */
  tarkistettu: string;
  /** Pienin pörssimarginaali kampanjan jälkeen, c/kWh. */
  pieninMarginaali: number;
  pieninMarginaaliYhtio: string;
  /** Halvin kiinteä energiahinta kampanjan jälkeen, c/kWh. */
  halvinKiintea: number;
  halvinKiinteaYhtio: string;
  /** Pienin perusmaksu kampanjan jälkeen, €/kk. */
  pieninPerusmaksu: number;
  pieninPerusmaksuYhtio: string;
  /** Montako sopimusta on mukana ilman kumppanuutta. */
  ilmanKumppanuutta: number;
};

/** Pienin arvo ja se sopimus, jolta se löytyi. */
function pienin(
  plans: ElectricityPlan[],
  arvo: (p: ElectricityPlan) => number | null
): { luku: number; yhtio: string } {
  let paras: { luku: number; yhtio: string } | null = null;
  for (const p of plans) {
    const v = arvo(p);
    if (v === null) continue;
    if (paras === null || v < paras.luku) paras = { luku: v, yhtio: p.provider };
  }
  /* Tyhjää listaa ei voi syntyä niin kauan kuin yksikin sopimus on
     näkyvissä, mutta nolla on turvallisempi kuin kaatuminen: rikkinäinen
     chat-vastaus on pienempi vahinko kuin rikkinäinen sivu. */
  return paras ?? { luku: 0, yhtio: "" };
}

/*
  KAMPANJAN JÄLKEINEN HINTA, EI KAMPANJAHINTA.

  Kampanjahinta on lyhyt ja vaihtuu, ja sen mainitseminen ilman kestoa
  on juuri se harhaanjohtamisen muoto, jota tämä sivusto ei tee.
  Ohjatuissa vastauksissa ei ole tilaa selittää kestoa, joten niissä
  puhutaan pysyvästä hinnasta ja kävijä ohjataan vertailuun, jossa
  molemmat näkyvät.
*/
export function kettuLuvut(): KettuLuvut {
  const plans = getPlans();
  const porssi = plans.filter((p) => p.type === "spot");
  const kiinteat = plans.filter((p) => p.type === "fixed");

  const marg = pienin(porssi, (p) => p.spotMargin);
  const kiint = pienin(kiinteat, (p) => p.energyPrice);
  const perus = pienin(plans, (p) => p.basicFee);

  return {
    sopimuksia: plans.length,
    tarkistettu: PRICE_DATE,
    pieninMarginaali: marg.luku,
    pieninMarginaaliYhtio: marg.yhtio,
    halvinKiintea: kiint.luku,
    halvinKiinteaYhtio: kiint.yhtio,
    pieninPerusmaksu: perus.luku,
    pieninPerusmaksuYhtio: perus.yhtio,
    ilmanKumppanuutta: plans.filter((p) => p.partner === false).length,
  };
}
