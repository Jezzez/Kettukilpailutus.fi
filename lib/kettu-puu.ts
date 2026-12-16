import type { KettuLuvut } from "@/lib/kettu-ohjattu";

/*
  ======================================================================
  OHJATUN KETUN KESKUSTELUPUU
  ======================================================================

  Tämä tiedosto on pelkkää sisältöä, ei logiikkaa, ja se on erillään
  komponentista jotta vastauksia voi muokata koskematta kuplan
  toimintaan. Se ei tuo `data/electricity.json`:ia vaan saa valmiit
  luvut `KettuLuvut`-oliossa (ks. perustelu lib/kettu-ohjattu.ts).

  KOLME SÄÄNTÖÄ, JOITA UUSIEN VASTAUSTEN ON NOUDATETTAVA.

  1. ÄLÄ KIRJOITA LUKUA TEKSTIIN. Jokainen hinta tulee `l`-oliosta.
     Tekstiin kovakoodattu luku vanhenee seuraavassa
     hintatarkistuksessa, eikä kukaan muista korjata sitä chatista.

  2. YKSI VASTAUS, ENINTÄÄN KOLME KAPPALETTA. Kupla on 380 pikseliä
     leveä. Pidempi vastaus muuttuu vieritettäväksi tekstimassaksi, ja
     tekstimassa chatissa luetaan ohjeeksi eikä vastaukseksi.

  3. JOKAISESTA SOLMUSTA ON PÄÄSTÄVÄ ETEENPÄIN. Umpikuja on
     ohjatun keskustelun pahin vika: kävijä saa vastauksen eikä tiedä
     mitä tehdä seuraavaksi, joten hän sulkee kuplan. Siksi jokaisella
     solmulla on joko linkki, jatkokysymyksiä tai molemmat.

  MIKSI NÄMÄ VASTAUKSET EIVÄT YRITÄ KORVATA LASKURIA. Kokonaishinta
  riippuu kulutuksesta, jota kupla ei tiedä. Kupla selittää käsitteet
  ja ohjaa laskuriin, joka laskee. Sama työnjako on kirjoitettu myös
  kielimallin kehotteeseen, jotta botti käyttäytyy samoin kummassakin
  tilassa.
*/

export type Jatko = { teksti: string; id: string };

export type Solmu = {
  /** Vastaus kappaleina. Tyhjä rivi kappaleiden väliin tulee itsestään. */
  vastaus: string[];
  /** Painike, joka vie sivustolle. Tässä ansaitaan, joten se on tärkein. */
  linkki?: { teksti: string; href: string };
  /** Seuraavat kysymykset, jotka kävijä voi painaa. */
  jatkot?: Jatko[];
};

/** Kysymysten tekstit yhdessä paikassa, jotta sama sanamuoto näkyy
 *  kävijän viestinä ja painikkeessa. */
export const KYSYMYS: Record<string, string> = {
  loyda: "Löydä minulle sopiva sähkösopimus",
  valinta: "Pörssi vai kiinteä: kumpi minulle?",
  marginaali: "Mitä marginaali tarkoittaa?",
  vaihto: "Miten sopimuksen vaihto käytännössä menee?",
  hinnat: "Mistä nämä hinnat ovat?",
  kiinteaSopii: "Haluan tietää hinnan etukäteen",
  porssiSopii: "Kestän heilunnan, haluan halvimman",
  epavarma: "En osaa sanoa",
};

/** Mitä kysymyksiä tarjotaan aluksi. Kurkistuksessa näkyy kaksi
 *  ensimmäistä, avatussa keskustelussa kaikki kolme. */
export const ALOITUS: string[] = ["loyda", "valinta", "marginaali"];

function sentti(n: number): string {
  return n.toLocaleString("fi-FI", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function paiva(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("fi-FI");
}

const VERTAILU = { teksti: "Avaa vertailu", href: "/sahkosopimukset" };

/*
  "ILMAN ALENNUKSIA" ON PAKOLLINEN SANAPARI JOKAISESSA LUVUSSA.

  Jessen vaatimus 16.12.2026. Luvut ovat ja ovat aina olleet kampanjan
  jälkeisiä pysyviä hintoja, mutta teksti ei sanonut sitä ääneen.
  Kävijä olisi verrannut ohjatun vastauksen lukua vertailussa näkyvään
  kampanjahintaan, huomannut ne erisuuriksi ja päätellyt toisen olevan
  väärin. Luku oli oikea, mutta ilman tätä sanaparia se luettiin
  vääräksi, ja epäilys kohdistuu silloin koko vertailuun.

  Jos lisäät vastauksen, joka mainitsee hinnan, kirjoita siihen sama
  sanapari. Älä vaihda sitä muotoon "kampanjan jälkeen": se olettaa
  kävijän tietävän, että kampanja on olemassa.
*/
export function rakennaPuu(l: KettuLuvut): Record<string, Solmu> {
  return {
    loyda: {
      vastaus: [
        `Nopein tapa on laskuri. Valitset asumismuodon, ja jokaisen sopimuksen hinta näkyy sinun kulutuksellasi euroina kuukaudessa, ei sentteinä kilowattitunnilta.`,
        `Vertailussa on ${l.sopimuksia} sopimusta, ja hinnat on luettu yhtiöiden omilta sivuilta ${paiva(l.tarkistettu)}.`,
      ],
      linkki: VERTAILU,
      jatkot: [
        { teksti: KYSYMYS.valinta, id: "valinta" },
        { teksti: KYSYMYS.vaihto, id: "vaihto" },
      ],
    },

    valinta: {
      vastaus: [
        "Yksi kysymys ratkaisee sen suurimmaksi osaksi: haluatko tietää hinnan etukäteen, vai kestätkö laskun heiluvan kuukaudesta toiseen?",
      ],
      jatkot: [
        { teksti: KYSYMYS.kiinteaSopii, id: "kiinteaSopii" },
        { teksti: KYSYMYS.porssiSopii, id: "porssiSopii" },
        { teksti: KYSYMYS.epavarma, id: "epavarma" },
      ],
    },

    kiinteaSopii: {
      vastaus: [
        "Silloin kiinteä. Hinta lukitaan koko sopimuskaudeksi, eli lasku pysyy samana vaikka pörssihinta pomppaisi.",
        `Vertailun halvin kiinteä energiahinta ilman alennuksia on ${sentti(l.halvinKiintea)} c/kWh (${l.halvinKiinteaYhtio}). Osalla sopimuksista on lisäksi kampanja, joka laskee hintaa määräajan. Oman euromääräsi näet laskurista.`,
      ],
      linkki: VERTAILU,
      jatkot: [{ teksti: KYSYMYS.vaihto, id: "vaihto" }],
    },

    porssiSopii: {
      vastaus: [
        "Silloin pörssi. Maksat tuntikohtaisen pörssihinnan ja sen päälle yhtiön marginaalin. Pitkällä aikavälillä se on yleensä kiinteää halvempi, mutta yksittäinen kuukausi voi olla kallis.",
        `Vertailun pienin marginaali ilman alennuksia on ${sentti(l.pieninMarginaali)} c/kWh (${l.pieninMarginaaliYhtio}). Kampanjahinnat ovat osalla matalampia, mutta ne kestävät vain määräajan.`,
      ],
      linkki: VERTAILU,
      jatkot: [{ teksti: KYSYMYS.marginaali, id: "marginaali" }],
    },

    epavarma: {
      vastaus: [
        "Nyrkkisääntö: jos laskun heilahtelu stressaisi, ota kiinteä. Se maksaa pitkällä aikavälillä yleensä vähän enemmän, mutta ostat sillä ennustettavuuden.",
        "Vertailussa on myös kahden kysymyksen suosittelija, joka tekee saman valinnan puolestasi ja suodattaa listan sen mukaan.",
      ],
      linkki: VERTAILU,
      jatkot: [{ teksti: KYSYMYS.marginaali, id: "marginaali" }],
    },

    marginaali: {
      vastaus: [
        "Marginaali on se sentti per kilowattitunti, jonka sähköyhtiö ottaa pörssihinnan päälle. Pörssihinta vaihtelee tunneittain, marginaali ei.",
        "Marginaali ja perusmaksu ovat se osa laskusta, johon kilpailuttaminen oikeasti vaikuttaa. Itse sähkön hintaan et voi vaikuttaa sopimusta vaihtamalla.",
        `Vertailun pienin marginaali ilman alennuksia on ${sentti(l.pieninMarginaali)} c/kWh (${l.pieninMarginaaliYhtio}) ja pienin perusmaksu ${sentti(l.pieninPerusmaksu)} €/kk (${l.pieninPerusmaksuYhtio}). Kampanjat laskevat molempia määräajaksi.`,
      ],
      linkki: VERTAILU,
      jatkot: [
        { teksti: KYSYMYS.valinta, id: "valinta" },
        { teksti: KYSYMYS.hinnat, id: "hinnat" },
      ],
    },

    vaihto: {
      vastaus: [
        "Vaihto vie noin viisi minuuttia. Valitset sopimuksen, täytät lomakkeen uuden yhtiön sivulla, ja uusi yhtiö irtisanoo vanhan sopimuksen puolestasi. Sähköt eivät katkea missään vaiheessa.",
        "Tarvitset käyttöpaikkatunnuksen, joka lukee sähkölaskussasi. Siirtosopimus verkkoyhtiön kanssa ei muutu, sitä ei voi kilpailuttaa.",
        "Jos nykyinen sopimuksesi on määräaikainen, tarkista ensin päättymispäivä. Ennenaikaisesta irtisanomisesta voi tulla maksu.",
      ],
      linkki: VERTAILU,
      jatkot: [{ teksti: KYSYMYS.hinnat, id: "hinnat" }],
    },

    hinnat: {
      vastaus: [
        `Jokainen hinta on luettu sähköyhtiön omalta sivulta, ei toiselta vertailusivustolta. Viimeksi ${paiva(l.tarkistettu)}.`,
        `Sivusto saa komission osasta sopimuksia, kun teet sopimuksen linkin kautta. Vertailussa on mukana myös ${l.ilmanKumppanuutta} sopimusta, joista ei makseta komissiota, eikä komissio vaikuta järjestykseen. Järjestys on hinta.`,
      ],
      linkki: { teksti: "Lue miten vertailu tehdään", href: "/tietoa" },
      jatkot: [{ teksti: KYSYMYS.loyda, id: "loyda" }],
    },
  };
}

/*
  VASTAUS VAPAASEEN KYSYMYKSEEN, KUN KIELIMALLIA EI OLE.

  Kenttä on silti näkyvissä, ja se on tarkoituksellista. Jessen päätös
  16.12.2026 oli rakentaa ohjattu Kettu ensin ja päättää kielimallista
  sen jälkeen, kun näkee mitä ihmiset kysyvät. Sitä ei näe, jos
  kysymistä ei ole missään mahdollista.

  Kettu ei kuitenkaan teeskentele osaavansa. Se sanoo suoraan ettei
  osaa vielä, ja tarjoaa heti sen mitä osaa. Teeskentelevä botti on
  luottamuskysymys täsmälleen samalla tavalla kuin väärä hinta.
*/
export const VAPAA_VASTAUS: Solmu = {
  vastaus: [
    "En osaa vielä vastata vapaisiin kysymyksiin, mutta kirjasin tämän ylös. Näistä osaan kertoa:",
  ],
  jatkot: ALOITUS.map((id) => ({ teksti: KYSYMYS[id], id })).concat([
    { teksti: KYSYMYS.vaihto, id: "vaihto" },
    { teksti: KYSYMYS.hinnat, id: "hinnat" },
  ]),
};
