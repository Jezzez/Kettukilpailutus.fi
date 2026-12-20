# Kettukilpailutus — projektiohjeet

Tämä tiedosto latautuu automaattisesti jokaisessa sessiossa. Se on ainoa
totuuden lähde työtavoista; `DESIGN.md` on totuuden lähde ilmeestä.
Jos jesse sanoo että tee muutos joka olisi väärin, mainitse siitä että se on väärin ja perustele miksi mutta tee se jos niin käsketään sen jälkeen.
## Omistaja ja kieli

Jesse, suomalainen yrittäjä. **Vastaa aina suomeksi.** Kerro *miksi* ehdotat
jotain, älä vain mitä. Sano suoraan jos idea on huono. Yksi asia kerrallaan —
Jesse ideoi mielellään moneen suuntaan yhtä aikaa, joten ohjaa takaisin
fokukseen.

## Ratkaisujen mittari: tuotto

**Perustele jokainen muutos sillä, miten se vaikuttaa tuottoon.** Sivusto
ansaitsee affiliate-palkkiona vasta kun käyttäjä painaa "Tee sopimus" ja tekee
sopimuksen. Kaikki ilme- ja UX-valinnat arvioidaan siltä kannalta: vieko tämä
useamman kävijän tuohon nappiin asti.

Se ei tarkoita painostavaa myyntiä. Kilpailutuspalvelun tuotto syntyy siitä,
että käyttäjä *luottaa* lukuihin — epäluotettava sivu menettää klikin kokonaan
ja lisäksi paluukäynnit. Rehellisyys on tässä bisnesmalli, ei vain periaate.
Siksi keksittyjä lukuja tai väitteitä ei palauteta sivustolle koskaan.

## Mikä tämä on

Kettukilpailutus on suomalainen kilpailutusalusta, jonka tavoite on kasvaa
Suomen vahvimmaksi vertailubrändiksi. Brändin ydin on **Kettu-maskotti**:
3D-renderöity, karismaattinen, älykäs, premium — ei koskaan lapsellinen.

Slogan: **"Ketuttaako maksaa liikaa? Anna Ketun kilpailuttaa puolestasi!"**

## Julkaisuketju — lue ennen kuin kosket gitiin

Kansio `~/Downloads/korttivertailu` **on git-repo**, kytketty osoitteeseen
`github.com/Jezzez/Kettukilpailutus.fi` (haara `main`). **Vercel julkaisee
automaattisesti jokaisen pushin jälkeen** — push tarkoittaa suoraan tuotantoa.

**Älä koskaan poista kansiota tai lataa sitä uudelleen.** Se katkaisisi
git-yhteyden. Muokkaa aina suoraan tätä kansiota.

```
git add -A
git commit -m "kuvaus"
git push
```

**Ennen pushia: näytä Jesselle mitä muutit ja odota hyväksyntää.** Isommissa
muutoksissa aja `npm run dev`, jotta hän tarkistaa tuloksen osoitteessa
localhost:3000 ennen julkaisua.

Tyyppitarkistus on `./node_modules/.bin/tsc --noEmit`. ESLint-konfiguraatiota
ei ole, joten `next lint` ei kerro mitään — tsc on ainoa automaattinen
tarkistus, ja se kannattaa ajaa aina ennen pushia. **Älä aja `next build`:iä
Jessen dev-palvelimen rinnalla:** ne jakavat `.next`-hakemiston ja build
kaataa käynnissä olevan devin.

## Tekninen pino

Next.js 14 (App Router), TypeScript, Tailwind 3.4, Framer Motion,
lucide-react. Ei tietokantaa — kaikki sisältö on `data/`-kansion
JSON-tiedostoissa, joten sivut generoituvat staattisesti.

## Sivukartta

```
/                            sähkövertailu — TÄSSÄ ansaitaan
                             (app/page.tsx vie suoraan sahkosopimukset/page.tsx:ään)
/etusivu                     hub: esittelee sähkön ja lainat, ei vertailua
                             murupolkujen "Etusivu" osoittaa tänne, ei juureen
/sahkosopimukset             sama sivu kuin juuri, omalla osoitteellaan
  /sahkosopimukset/sopimus/[slug]   24 sopimussivua (yksi per näkyvä sopimus)
  /sahkosopimukset/[topic]          4 SEO-laskeutumissivua
/lainat                      ohjaus Sortterille (ei omaa vertailua)
/luottokortit                korttivertailu — PIILOSSA, ks. lib/features.ts
/kortit/[slug]               8 korttisivua — PIILOSSA
/blogi, /blogi/[slug]        14 artikkelia (kaikki sähköaiheisia)
/tietoa, /tietosuoja, /kayttoehdot
/admin                       sisällönhallinta (ks. varoitus alla)
/api/kettu                   Kettu-botin chat-rajapinta (ei sivu)
tulossa: /vakuutukset /internet
```

Vertikaalien näkyvyys on `lib/features.ts`-kytkimien takana: `cards: false`,
`loans: true`. Kytkin ohjaa navigaatiota, footeria, etusivua ja sivukarttaa
yhdestä paikasta — älä piilota osioita muualta käsin.

Sähkösivun osoite on `lib/nav.ts`-vakioissa (`ENERGY_PATH`,
`ENERGY_COMPARE`) ja "ollaanko sähkösivulla" on `isEnergyPath()`. Älä
kirjoita polkua käsin komponentteihin. Osoite on ehtinyt vaihtua kahdesti
(`/sahkosopimukset` → `/` → `/sahkosopimukset`), ja joka kerta käsin
kirjoitetuista poluista osa on jäänyt osoittamaan vanhaan paikkaan.

**Juuri ja hub ovat eri sivut, ja tämä kohta oli dokumentissa väärin
18.12.2026 asti.** Tässä luki, että juuressa on hub. Todellisuudessa
`app/page.tsx` vie suoraan sähkövertailuun, ja hub on osoitteessa
`/etusivu`. Tarkista aina `app/page.tsx` ennen kuin uskot tätä
taulukkoa.

`isEnergyPath("/")` palauttaa epätoden, vaikka juuressa on
sähkövertailu. Se on tarkoituksellista: muuten navigaation aktiivimerkki
ja footerin linkit käyttäytyisivät juuressa eri tavalla kuin
`/sahkosopimukset`-osoitteessa, vaikka sivu on sama.

**Hubille tulee vähän liikennettä.** Sinne pääsee lähinnä murupolun
"Etusivu"-linkistä ja sitemapista. Jos teet hubille töitä, tiedosta
että vaikutus kävijämääriin on pieni.

## Keskeiset tiedostot

| Tiedosto | Sisältö |
|---|---|
| `data/electricity.json` | sähkösopimukset, hinnat, affiliate-linkit |
| `data/cards.json` | luottokortit |
| `data/energy-topics.json` | SEO-laskeutumissivut |
| `data/posts.json` | blogiartikkelit |
| `lib/energy.ts` | hintalaskenta |
| `lib/data.ts` | korttien ja sisällön lukukerros, `SITE`-vakio |
| `lib/features.ts` | vertikaalien näkyvyyskytkimet |
| `lib/track.ts`, `lib/analytics.ts` | klikkiseuranta ja GA4-tunnus |
| `lib/kettu-context.ts` | Kettu-botin tietopohja, ainoa sallittu hintalähde |
| `app/api/kettu/route.ts` | Kettu-botin API-reitti ja järjestelmäkehote |
| `components/KettuChat.tsx` | alakulman chat-kupla |
| `components/energy/ElectricityExperience.tsx` | vertailun ydin |
| `components/energy/PlanCard.tsx` | sopimuskortti |
| `components/CookieConsent.tsx` | evästesuostumus + Consent Mode |
| `tailwind.config.ts` | värit ja design-tokenit |

## Design — älä riko tätä

Sivusto on **lämpimän vaalea, ja rytmin tekevät täysleveät oranssit vyöt**
(hero, loppukehotus, 404). Ainoa tumma pinta on alatunniste. Syvyys tehdään
valoarvoilla, ei väreillä. Vain kaksi väriä: **kettuoranssi `#E8691B` ja
kulta `#D9A24F`**. Kaikki muu on lämpimän hiekan sävyjä. Uusien värien
lisääminen tekee ilmeestä halvan.

**Huom 1:** Tailwindin `white` osoittaa CSS-muuttujaan, ei kiinteään
valkoiseen. `bg-white` piirtyy vaaleana, tummana tai oranssina sen mukaan,
minkä teemaluokan sisällä se on — älä "korjaa" sitä kiinteäksi.

**Huom 2 — ember-ansa:** `.theme-ember`-vyöllä `bg-white` on **oranssi** ja
`text-accentDark` on **vaalea kerma**. Kumpikin siis kääntyy päinvastoin.
Kun pudotat vaalealle suunnitellun komponentin oranssille vyölle, tarkista
aina nämä kaksi. Kermanapin teksti on kiinteä `text-[#A83E0A]`, ja vaalea
kortti oranssin päällä kääritään `theme-light`-luokkaan.

**Huom 3:** korttien hover-nosto tulee yhteisestä `.lift`-luokasta. Älä
kirjoita komponenttikohtaisia `transition-all duration-300` -sääntöjä — eri
nopeuksilla liikkuva sivu tuntuu tehdyltä eri käsillä.

Täydet tokenit, apuluokat ja perustelut: `DESIGN.md`.

## Sähkösivun CRO-logiikka — älä poista näitä

0. **"Näytä sopimukset" -nappi paljastaa listan, mutta lista on aina
   sivun HTML:ssä (Jessen päätös 21.12.2026).**

   Asumismuoto on tyhjä sivun auetessa. Laskurin alla on nappi, joka on
   harmaa kunnes asumismuoto on valittu. Painettuna se paljastaa koko
   sivun alaosan (tuloslista, läpinäkyvyysosio, FAQ) ja vierittää
   sinne. Painamisen jälkeen tekstiksi vaihtuu "Päivitä sopimukset",
   koska kulutusta ja nykyistä hintaa saa yhä säätää.

   Tilamuuttuja on `nayta`, ja osio piilotetaan `hidden`-luokalla.

   **`hidden`-LUOKKA EIKÄ EHTOLAUSE. TÄMÄ ON KOKO RATKAISUN YDIN.**
   `{nayta && ...}` poistaisi sopimukset sivun HTML:stä, ja juuri
   siitä syystä kyselyportti purettiin 13.12.2026: Googlebot ei
   nähnyt päävertikaalin sivulta yhtään sopimusta. `display: none`
   jättää sisällön palvelimen lähettämään HTML:ään, eli hakukone
   lukee sen. Jos muutat tämän ehtolauseeksi, teet saman virheen
   kolmannen kerran.

   **Miksi tämä ei ole cloakingia.** HTML on sama robotille ja
   kävijälle, ja kävijä saa listan näkyviin yhdellä painalluksella.
   Kiellettyä on näyttää robotille eri sisältöä kuin kävijälle, eikä
   tässä tehdä niin. Avattavan lohkon takana oleva sisältö on
   hakukoneelle tavallista ja sallittua.

   **Päätös on kääntynyt kolmesti**: portti 16.8.2026, portti pois
   13.12.2026, paljastusnappi 21.12.2026. Kyselyn koodi (`wizard`,
   `submitQuiz`, latausnäkymä, `gated`) on yhä paikallaan eikä sitä
   kannata poistaa.

   **Ei latausanimaatiota.** Lista on jo sivulla, joten mitään ei
   haeta mistään. Keinotekoinen odotus tässä kohdassa olisi pelkkä
   este matkalla ostonappiin.

   **Mobiilin kelluva palkki** (`EnergyStickyBar`) on ehtolauseen
   takana eikä `hidden`-luokalla. Se on puhdasta käyttöliittymää eikä
   indeksoitavaa sisältöä, eikä se saa mainostaa sopimusta jota
   kävijä ei vielä näe.

   **Aihesivut ja sopimussivut** (`withHero` epätosi) eivät saa
   nappia: niillä ei ole laskuria, ja lista on niillä aina näkyvissä.

1. **Laskuri on heron sisällä** — työkalu ennen myyntipuhetta.
   Heron mobiilinapissa luki "Aloita kysely – neljä kysymystä", mikä
   oli jäänyt vanhasta kyselystä eikä pitänyt enää paikkaansa.
   21.12.2026 se on **"Laske oma hintasi"**: se kertoo mitä
   laskurissa tapahtuu eikä lupaa sopimuslistaa, jonka laskurin alla
   oleva oma nappi vasta avaa.
2. **Asumismuoto → kWh** → jokainen hinta on henkilökohtainen euromäärä, ei c/kWh
3. **Vapaaehtoinen "nykyinen hintani"** → säästö lasketaan omaan sopimukseen,
   ei listan kalleimpaan
4. **Rehellinen "älä vaihda" -tila** — jos asiakkaan nykyinen sopimus on jo
   halvempi, se sanotaan suoraan. **Sivun tärkein luottamussignaali.**
5. **Pörssi vai kiinteä -suosittelija** — kaksi kysymystä, suositus + suodatus
6. **"Ketun valinta" -merkki** — pelkkä hinta, ei arvioita. Kaksi sääntöä:
   ehdokkaaksi pääsee vain sopimus, joka voittaa kävijän nykyisen hinnan jo
   kampanjahinnalla, ja ehdokkaista valitaan halvin listan
   järjestysperusteella (`rankCost`, lib/energy.ts). **Jessen päätös
   25.10.2026:** pörssisopimukset (ja toistaiseksi voimassa olevat)
   järjestetään tämän hetken hinnan mukaan kampanjoineen, kiinteät 24 kk:n
   kokonaishinnan mukaan. Molemmat ovat €/kk, joten sekalista toimii.
   Tiedostettu hinta: pörssin kärkeen nousee lyhyin kampanja, vaikka se
   olisi kampanjan jälkeen kallis (Aalto Luotsi, Sähkötytöt Pörssi).
   Kortin "sitten X €/kk" -rivi on siksi pakollinen.
   **Kulutusraja:** `kwhLimit` piilottaa sopimuksen, jota ei myydä kävijän
   kulutukselle (VAE:n kiinteät alle 7 000, Aalto Ankkuri ja Sähkötytöt
   Kiinteä alle 10 000 kWh). Tarkista raja hintatarkistuksen yhteydessä. Arviotähtiä ei käytetä, koska yhdelläkään
   sopimuksella ei ole riippumatonta arviolähdettä — `rating` on `null`
   kaikilla, eikä keksittyä tähtilukua julkaista.
7. **Hintapalkit korteissa** — silmä vertaa palkkeja nopeammin kuin lukuja
8. **Läpinäkyvyysosio** — laskukaava ja ansaintamalli auki
9. **Ei tarvikelistaa ennen nappia** — "ota nämä esiin" -tarkistuslista
   poistettiin askelosiosta: se muutti viiden minuutin asian kotitehtäväksi
   juuri ennen kilpailutusnappia. Sama tieto on heron "Vie noin 5 minuuttia"
   -kohdan takana, jonka lukija avaa halutessaan.

## Hub-heron sommittelu (`components/home/HomeHero.tsx`)

**Jessen pyyntö 18.12.2026:** hub-heron pitää tuntua mobiilissa samalta
kuin sähkösivun hero työpöydällä. Kolme asiaa muuttui.

**Kettu on täydellä peitolla joka koossa.** Aiemmin hahmo oli kapealla
ruudulla 30 prosentin haamu maskin takana. Maskotti on brändin ydin,
eikä se saa olla ensimmäisessä ruudussa tunnistamaton. Irtoaminen
oranssista pohjasta tehdään pudotusvarjolla, ei hehkukehällä: kehä
kokeiltiin sähkösivun herossa ja se luki taustagrafiikkana.

**Ruskea luettavuusverho on poistettu.** Se oli jäänyt mobiiliin,
vaikka työpöydältä se poistettiin jo 19.9.2026 samasta syystä. Verhoa
tarvitaan vain, kun teksti ja maskotti ovat päällekkäin, eivätkä ne
enää ole. **Älä palauta sitä.** Jos jokin elementti siirtyy Ketun
päälle, siirrä elementti.

**Sommittelu on ruudukko, ei pino.** Mobiilissa otsikko sarakkeessa 1,
Kettu sarakkeessa 2, palvelurivit omalla rivillään `col-span-2`:lla
eli täydellä leveydellä. Rivit eivät saa kaventua Ketun takia: kolmen
sarakkeen versio epäonnistui jo kerran juuri siihen. `lg`-koossa
ruudukko puretaan (`lg:block`) ja Kettu on absoluuttinen oikeassa
alakulmassa kuten ennen, eli työpöytänäkymä on ennallaan.

**Otsikon fontti: `.font-hero-tight`, ei antiikvaa.** Jesse kysyi
18.12.2026 ammattimaisempaa otsikkofonttia. Fraunces ja Lora
kokeiltiin ja hylättiin, koska antiikva oli hylätty tältä sivustolta
jo kerran samasta syystä (ks. `.font-hero`-kommentti globals.css:ssä).
Ongelma ei ollut kirjaintyyppi vaan kermasta kultaan kulkeva liukuväri
otsikon sisällä: se näyttää siltä kuin sana haalistuisi pois, ja juuri
se luetaan halvaksi. Korostus on nyt kiinteä kulta ja paino 800.

Paino on omassa luokassaan eikä `.font-hero`:ssa, koska se on 34
otsikossa 27 tiedostossa. **`font-extrabold` ei toimi `.font-hero`:n
kanssa:** nämä säännöt ovat `@tailwind utilities` -rivin jälkeen ja
voittavat samanpainoisen apuluokan.

## Blogiohjeistus — koskee jokaista `data/posts.json`-artikkelia

Jessen pysyvä ohje, joka koskee sekä olemassa olevien tekstien parantamista
että kaikkia uusia artikkeleita. Tavoite: teksti on niin hyödyllinen ja
omaperäinen, että se ansaitsisi hyvän Google-sijoituksen ilman että se
tuntuu SEO:ta varten kirjoitetulta.

**Sisältö**

- Vastaa hakuintenttiin mahdollisimman suoraan. H1/H2/H3-rakenne
  rakennetaan intentin, ei avainsanojen mukaan.
- Säilytä hyvä olemassa oleva sisältö, kirjoita vain heikot kohdat uusiksi.
  Vanhaa tekstiä ei heitetä pois vain siksi, että sitä ei itse kirjoittanut.
- Konkreettisia esimerkkejä ja **Kettukilpailutuksen omaa vertailudataa**
  (`data/electricity.json`) aina kun sitä on saatavilla. Oma laskettu
  euromäärä on se, mitä kilpailijoiden oppaissa ei ole.
- Tarkista jokainen hinta, laki, tilasto ja faktaväite ajantasaisesta
  luotettavasta lähteestä ja merkitse lähde näkyviin.
- **Älä keksi dataa tai lähteitä.** Sama sääntö kuin sopimushinnoissa:
  tämän sivuston koko ansaintamalli on se, että lukuihin luotetaan.
- Sisäiset linkit vain sinne, missä ne aidosti auttavat: vertailuun,
  laskuriin tai toiseen oppaaseen. CTA vain kohtaan, jossa lukija oikeasti
  on valmis toimimaan, ei jokaisen väliotsikon perään.

**Kieli**

- Luonnollista, asiantuntevaa suomea. Ei geneeristä AI- tai SEO-tekstiä.
- **Ei ajatusviivoja (`—`, `–`, `--`) tekstin sisällä.** Ne huutavat
  konekirjoitusta. Käytä pistettä, pilkkua tai kaksoispistettä.
  (Koodikommenteissa ja tässä tiedostossa ne ovat sallittuja, kielto koskee
  julkaistavaa artikkelitekstiä.)
- Ei toistoa, täytelauseita, kliseitä eikä perusteettomia väitteitä.
- Älä pidennä tekstiä turhaan. Pituus tulee asiasta, ei tavoitteesta.

**Muoto**

- URL-osoitteita (`slug`) ei muuteta ilman hyvää syytä: vanha osoite on jo
  Googlen indeksissä ja vaihto nollaa sen.
- `body` on taulukko kappaleita. Väliotsikko on kappale, joka alkaa `## `
  tai `### `. Linkit ovat markdown-muodossa.

## Datan tila — mikä on oikeaa ja mikä ei

**Sähködata on oikeaa.** `data/electricity.json` sisältää 49 riviä, joista
**25 on näkyvissä**. Jokaisella näkyvällä on tarkistettu hinta, `checkedAt`
ja `sourceUrl` yhtiön omalle sivulle. Loput ovat piilossa kahdesta eri
syystä, ja **syyt on pidettävä erillään**:

| Kenttä | Merkitys | Mitä siitä seuraa |
|---|---|---|
| `example: true` | hinta on yhä keksitty | 19 riviä, ei saa näyttää ennen tarkistusta |
| `hidden: true` | hinta on oikea, mutta rivi ei tuota | 5 riviä: Aalto Huoleton, Helen Pörssisähkö, Vaasan Sähkö ×2, Oomi Aktiivinen |

**Nämä luvut vanhenevat.** Tarkista ne datasta äläkä luota tähän
taulukkoon muistinvaraisesti:

```
python3 -c "import json;d=json.load(open('data/electricity.json'));v=[p for p in d['plans'] if not p.get('hidden') and not p.get('example')];print(len(d['plans']),len(v),sum(1 for p in v if not p.get('partner')),d['priceDate'])"
```

Älä käytä `example`-lippua piilottamiseen. Se tarkoittaa nimenomaan
"lukua ei ole tarkistettu", ja väärä lippu johtaa siihen, että tarkistettu
hinta tarkistetaan turhaan uudelleen — tai pahempaa, tarkistamaton
julkaistaan.

`IS_EXAMPLE_DATA` (lib/energy.ts) laukaisee sivun esimerkkidatavaroituksen.
Se katsoo puuttuvaa `checkedAt`-kenttää näkyvillä riveillä, koska se on ainoa
ehto, joka voi oikeasti laueta.

**Affiliate-linkit ovat oikeita** `data/electricity.json`-tiedostossa: 20
sopimusta menee Adtractionin kautta (`go.adtNNN.net` / `ion.fortum.com`),
Jessen affiliate-tunnus on `as=2098832052`. Kolmella näkyvällä sopimuksella
ei ole kumppanuutta (`partner: false`): Turku Energia ×2 ja Helen Perussähkö.
Niiden nappi lukee "Siirry palveluntarjoajalle" eikä "Tee sopimus", ja niistä
ei tule palkkiota. Se on tarkoituksellista: vertailu, jossa näkyy vain
maksavat yhtiöt, on mainos.

**Korttidata `data/cards.json` on yhä keksittyä ja sen linkit ovat
`example.com/aff/...` -paikkamerkkejä.** Siksi koko korttiosio on piilossa
(`FEATURES.cards = false`).

## Hintojen tarkistus — toimintaohje

Jesse pyytää tämän säännöllisesti ("tarkista sähkösopimusten hinnat ja
korjaa ne, linkkien kautta"). Tehty 27.9., 10.10., 25.10. ja 13.12.2026. Alla se,
mitä niistä opittiin, jotta samaa ei tarvitse päätellä uudelleen.

**Lähde on aina sopimuksen oma `sourceUrl`, ei mikään muu.** Ei Googlea,
ei vertailusivustoja, ei yhtiön muuta sivua ellei `sourceUrl` ohjaa sinne.
Jos luku ei löydy omasta linkistä, riviä ei päivitetä vaan asia raportoidaan.

**Suurin osa sivuista toimii `web_fetch`illä.** Nämä eivät:

| Kohde | Ongelma | Ratkaisu |
|---|---|---|
| Vattenfall (molemmat) | hintakentät tyhjiä HTML:ssä | selain, odota ~6 s |
| Nordic Green | "Product selector … enable JavaScript" | selain, odota ~8 s |
| Cheap Pörssisähkö (tilauslomake) | runko tyhjä | selain |
| Sähkötytöt Kiinteä | vain aktiivinen välilehti näkyy | selain, klikkaa **24 kk** |
| Turku Louna Lähi | oletusnäkymä on 24 kk | selain, klikkaa **6 kk** |
| Fortum (molemmat) | vain "Haetaan hintaa" | selain, odota ~8 s |

**Fortum vaihtui 13.12.2026.** Aiemmin oikeat luvut tulivat `web_fetch`in
palauttaman sivun LOPPUUN korttien järjestyksessä. Se lohko on poistunut,
eikä hintoja saa enää ilman selainta. Jos lohko joskus palaa, järjestys oli
Tarkka, Duo 24 kk, **Takuu 24 kk**, Duo 12 kk, eikä ensimmäinen luku ole
Takuun hinta.

**Aalto: listaussivu ei riitä pörssisopimukseen.** `/sahkosopimukset/maaraaikaiset/`
ja etusivu näyttävät vain aloitushinnan 0,28 c/kWh. Hintaportaat (0,68 c/kWh
30.4.2027 asti, sitten 1,99) ovat vain tuotesivulla
`/sahkosopimukset/porssisahko/`. Sama koskee Sähkötyttöjä, joka on samaa
konsernia ja jolla on identtinen hinnoittelu.

**Tuotenimet vaihtuvat.** 13.12.2026 mennessä: Vattenfall "Ilmasto Mix 24 kk"
→ "Hintavarma 24 kk", Aalto "Luotsi Pörssisähkö" → "Aalto Pörssisähkö", Hehku
"Kiinteä 12–24 kk" → "Kiinteä 12–36 kk". Tarkista `name`-kenttä samalla kun
tarkistat hinnan; väärä tuotenimi on sama uskottavuusongelma kuin väärä luku.

**Kestojen hintajärjestys ei ole luonnonlaki.** Aallolla ja Sähkötytöillä
9 kuukauden kausi on 13.12.2026 halvempi kuin 24 kuukauden. Teksteissä luki
"hinta laskee mitä pidemmälle sitoudut", mikä oli muuttunut vääräksi. Älä
kirjoita sellaista väitettä uudelleen, vaan luettele hinnat.

**Turku Energian sivulla on evästebanneri välilehtien päällä.** Se poistetaan
DOMista hyväksymättä mitään; "Salli kaikki" ei ole vaihtoehto. Synteettinen
`click()` ei vaihda välilehteä, tarvitaan oikea klikkaus koordinaatilla.

### Määräaikaiset tarjoukset — tämä meni jo kerran pieleen

Hehku merkitsi 10.10.2026 hintansa "voimassa rajoitetun ajan 6.–13.10.2026".
Luku (9,97) vietiin tuotantoon, tarjous umpeutui, eikä kukaan palannut
asiaan. 25.10. sivustolla luki 9,97 kun Hehku myi 10,59 — eli **vertailu
näytti kumppanin halvempana kuin se oli**, ja nimenomaan kumppanilinkin
takana. Se on pahin mahdollinen virhesuunta sekä kävijän luottamuksen että
kumppanuuden kannalta.

**Sääntö: jos lähde kertoo tarjoukselle päättymispäivän, sitä ei viedä
tuotantoon ilman että uusintatarkistus on sovittu samalla.** Vaihtoehdot
ovat (a) ajastettu tarkistus päättymispäivälle, (b) jätä edellinen
normaalihinta, (c) jätä rivi pois. Hiljainen (c-vaihtoehdon vastakohta)
"viedään nyt ja katsotaan sitten" ei ole vaihtoehto.

### Muutoksen jälkeen, joka kerta

1. Päivitä muuttuneiden rivien `checkedAt` ja tiedoston `priceDate`.
2. Kirjoita uusiksi ne `summary`/`features`/`pros`/`cons`/`faq`-tekstit,
   joissa vanha luku lukee sanoina. Luku on usein neljässä paikassa.
3. Aja jäännetarkistus: etsi vanhat luvut koko JSONista merkkijonona.
4. `./node_modules/.bin/tsc --noEmit` (kestää yli 2 min, käytä pitkää timeoutia).
5. Näytä Jesselle kenttädiff ja järjestysvaikutus 2 000 / 5 000 / 18 000 kWh
   kulutuksilla. Järjestyksen muutos on se, mikä oikeasti vaikuttaa klikkeihin.

### Tailwindin tarkistus — toistuva kompastus

Kun varmistat, että arbitrary-luokka syntyi `/tmp/out.css`:ään, `grep -c`
regexillä antaa helposti väärän nollan: Tailwind escapettaa `.` → `\.`,
`[` → `\[`, `,` → `\2c ` ja **`#` → `\#`**. Käytä `grep -oF ".luokka"` tai
`grep -o "ominaisuus[^;{]*" | sort -u`. Tämä on antanut väärän negatiivisen
kolmesti.

## Analytiikka ja mainonta

GA4 on asennettu (`lib/analytics.ts`, mittaustunnus `G-0ML8LRVN1M`).
Suostumus kysytään `components/CookieConsent.tsx`:ssä ja se ohjaa Google
Consent Mode -asetuksia; mainosevästeet ovat aina `denied`. Affiliate-klikki
lähettää GA4:ään tapahtuman `affiliate_click` (`card_id`, `placement`) —
ks. `lib/track.ts`.

`/api/track` vain lokittaa konsoliin. Se ei ole varsinainen mittari eikä
siihen saa nojata.

Evästeikkuna kysytään **kerran**. Vastauksen jälkeen se katoaa kokonaan eikä
sivulle jää kelluvaa nappia. Suostumuksen voi silti perua alatunnisteen
**Evästeasetukset**-linkistä, joka lähettää `COOKIE_SETTINGS_EVENT`-tapahtuman
(`lib/analytics.ts`). **Sitä linkkiä ei saa poistaa** ilman korvaavaa tapaa
avata ikkuna — peruuttamisen on oltava yhtä helppoa kuin antamisen
(GDPR 7 art. 3).

## Kettu-botti — IRROTETTU SIVUSTOLTA 21.12.2026

**Kupla ei ole enää käytössä.** Jesse pyysi poistamaan sen sivulta
mutta pitämään tiedot tallessa, joten `app/layout.tsx`:stä on
poistettu vain kytkentä. Kaikki tiedostot ovat ennallaan ja
toimintakuntoisia, ja tämä osio on se muisti: **älä poista tätä
lukua, vaikka kuplaa ei näy sivustolla.**

Palauttaminen on kaksi riviä, ja ohje on `app/layout.tsx`:n
kommentissa siinä kohdassa, jossa mountti oli. `/api/kettu` jäi
pystyyn eikä haittaa: reitti ei tee mitään ennen kuin joku kutsuu
sitä, eikä sitä nyt kutsu kukaan.

Kaikki alla oleva kuvaa sitä, miten kupla toimi ja miksi, siltä
varalta että se palautetaan.

Lisätty 13.12.2026 Jessen pyynnöstä, esikuvana Hehkun "Hehkuttaja".
Viisi tiedostoa: `lib/kettu-ohjattu.ts` (luvut ohjattuun tilaan),
`lib/kettu-puu.ts` (ohjatut vastaukset), `lib/kettu-context.ts`
(kielimallin tietopohja), `app/api/kettu/route.ts` (rajapinta ja
kehote), `components/KettuChat.tsx` (kupla). Mountattu
`app/layout.tsx`:ään, eli näkyy joka sivulla.

### Kaksi tilaa, ja avain ratkaisee kumpi

**Jessen päätös 16.12.2026: ohjattu Kettu ensin, kielimalli
myöhemmin.** Taustalla kysymys "miten saan sen toimimaan ilmaiseksi".
Vastaus laskettiin: kielimallin ilmaistasojen sitova rajoite ei ole
pyyntöjen määrä vaan tokenit, ja koska sopimustaulukko lähtee mukaan
joka viestissä (noin 4 200 syötetokenia), Groqin 200 000 tokenin
vuorokausikiintiö riittää noin **43 viestiin päivässä**. Kiintiön
loputtua botti vaikenee kesken päivän, mikä on huonompi kuin ei bottia
lainkaan: rikkinäinen työkalu vie uskottavuutta myös luvuilta.
Googlen ilmaistasolla syötteitä voidaan lisäksi käyttää
tuotekehitykseen, mikä on ETA-alueen kävijöiden kanssa oma
selvityksensä. Maksullinen on noin 6 $ / 1 000 viestiä.

| | Ohjattu (nyt) | Kielimalli |
|---|---|---|
| Kytkeytyy | ei `ANTHROPIC_API_KEY`:tä | avain asetettu |
| Vastaukset | `lib/kettu-puu.ts`, kiinteät | malli, kehote reitissä |
| Vapaa kysymys | "en osaa vielä", kirjataan | vastataan |
| Kulu | 0 | noin 6 $ / 1 000 viestiä |

**Kytkin on avain itse, eikä erillistä kytkintä saa lisätä.**
`app/layout.tsx` antaa `tekoaly={Boolean(process.env.ANTHROPIC_API_KEY)}`.
Erillinen lippu olisi toinen totuus samasta asiasta, ja kahdesta
totuudesta toinen unohtuu väärään asentoon: pahimmassa tapauksessa
kupla lupaisi vastata vapaisiin kysymyksiin eikä vastaisi. Avain
`.env.local`iin paikallisesti ja Vercelin Settings → Environment
Variables tuotantoon; muutos tulee voimaan vasta seuraavassa
julkaisussa. Malli on `claude-haiku-5-5`, vaihdettavissa yhdeltä
riviltä reitissä.

### Ohjatun tilan säännöt

**Luvut tulevat `lib/kettu-ohjattu.ts`:stä, eivät tekstistä.** Jos
lisäät vastauksen, joka mainitsee hinnan, lisää luku `KettuLuvut`iin.
Tekstiin kovakoodattu luku vanhenee seuraavassa hintatarkistuksessa,
eikä kukaan muista korjata sitä chatista. Tarkistettu 16.12.2026: yhtään
kovakoodattua lukua ei ole.

**Jokaisen luvun yhteydessä lukee "ilman alennuksia" (Jessen vaatimus
16.12.2026).** Ohjatun Ketun luvut ovat kampanjan jälkeisiä pysyviä
hintoja, mutta teksti ei sanonut sitä ääneen. Kävijä olisi verrannut
chatin lukua vertailussa näkyvään kampanjahintaan, huomannut ne
erisuuriksi ja päätellyt toisen olevan väärin. Luku oli oikea, mutta
ilman sanaparia se luettiin vääräksi, ja epäilys kohdistuu silloin
koko vertailuun. Älä vaihda muotoon "kampanjan jälkeen": se olettaa
kävijän tietävän, että kampanja on olemassa.

**Luvut lasketaan palvelimella ja annetaan propsina.** Jos `KettuChat`
toisi `data/electricity.json`:in itse, koko tiedosto päätyisi selaimen
nippuun jokaisella sivulla, myös blogissa.

**Jokaisesta solmusta on päästävä eteenpäin.** Umpikuja on ohjatun
keskustelun pahin vika. Tarkistettu 16.12.2026: kahdeksan solmua,
ei umpikujia eikä rikkinäisiä viittauksia.

**Vapaat kysymykset kirjataan `/api/track`iin, eivät GA4:ään.** Kävijän
itse kirjoittama teksti voi sisältää mitä tahansa, eikä sellaista
lähetetä Googlelle. GA4:ään menee vain tieto että kysymys esitettiin.
Tämä loki on se tieto, jolla kielimallista päätetään. **Kirjaaminen
kerrotaan kuplan alarivillä, eikä sitä riviä saa poistaa.**
TEKEMÄTTÄ: sama asia pitää mainita `/tietosuoja`-sivulla ennen kuin
kupla menee tuotantoon.

**Hintasääntö on sama kuin muualla, ja se on toteutettu kehotteessa.**
Malli saa jokaisessa pyynnössä `buildKettuContext()`-taulukon ja kielto
puhua yhdestäkään luvusta sen ulkopuolelta. Jos kehotteen kieltoja
löysää, botti alkaa vastata koulutusaineistonsa hinnoilla, jotka ovat
vanhoja ja eri yhtiöiltä. Kävijä ei näe eroa. Se on sama virhe kuin
Hehku-tapaus lokakuussa 2026, mutta automatisoituna.

**Ketju on testattu oikeasti, ja testi löysi kaatavan vian.** 13.12.2026
koko polku ajettiin paikallista valepalvelinta vastaan, joka puhuu
Anthropicin SSE-muotoa (`ANTHROPIC_BASE_URL`). Testi paljasti, että
reitti ei palauttanut yhtään merkkiä: `ReadableStream`in `pull`
kutsutaan uudelleen vain jos se on lähettänyt jotain, ja Anthropicin
virran ensimmäinen tapahtuma `message_start` ei sisällä tekstiä.
Ensimmäinen pull siis luki sen, palasi tyhjänä, eikä toista kutsua
tullut. Reitti palautti 200 ja jäi roikkumaan kunnes yhteys katkesi.

**Tämä on se vikatyyppi, jota tsc ei löydä koskaan**: tyypit olivat
oikein, mitään ei kaatunut, lokiin ei tullut virhettä. Jos muokkaat
streamausta, aja sama testi uudelleen äläkä luota siihen että koodi
näyttää oikealta. Korjaus on silmukka `pull`in sisällä, ja sen
kommentissa on koko perustelu.

Testattu ja todettu toimivaksi: streamaus (15 palaa, ensimmäinen
112 ms), rikkinäisten SSE-rivien kokoaminen, viestirajat (16 viestiä,
600 merkkiä), virhepolut (400 rikkinäisestä JSONista, 503 ilman
avainta) ja se että järjestelmäkehotteeseen menee oikeasti
sopimusdata. **Selaimessa näkyvää käyttöliittymää ei ole testattu
ajossa**, koska sandboxista ei saa selainta paikalliseen palvelimeen.

**Botti ei laske, laskuri laskee.** Kokonaishinta riippuu kulutuksesta,
jota botti ei tiedä. Kehote ohjaa laskuriin sen sijaan että arvaisi.
Älä pyydä mallia laskemaan euromääriä.

**Kustannus.** Konteksti on noin 3 100 tokenia ja säännöt noin 1 100,
eli noin 4 200 syötetokenia per viesti, ja vastaus enintään 450.
Haikulla se on suuruusluokkaa puoli senttiä viestiltä. Reitti on
julkinen, joten kulu on katettu kolmella rajalla (viestin pituus,
keskustelun pituus, vastauksen pituus). **Ne eivät ole väärinkäytön
esto vaan katto laskulle.** Jos botti otetaan tosissaan käyttöön,
seuraava askel on Vercelin palomuuri tai erillinen rate limit
IP-kohtaisesti, koska serverless-funktioiden muisti ei säily
pyyntöjen välillä eikä muistinvarainen laskuri siksi toimisi.

**Kuplalla on kolme tilaa (Jessen päätös 13.12.2026, esikuva Hehku).**
Se on kiinni sivun **oikeassa reunassa**, ei keskellä.

| Tila | Työpöytä | Mobiili | Mistä siihen pääsee |
|---|---|---|---|
| kurkistus | tervehdys, kaksi ehdotusta, hakupalkki | pelkkä pieni Kettu | oletus, 1,5 s viiveellä |
| auki | koko keskustelu | koko keskustelu | ehdotus, hakupalkki tai tervehdyksen klikkaus |
| piilossa | pieni Kettu | pieni Kettu | kurkistuksen rasti |

**Työpöydällä kupla on valmiiksi auki, eikä sitä saa muuttaa pelkäksi
napiksi.** Suljettu nappi vaatii klikin ennen kuin kävijä tietää mitä
botti osaa, eikä kukaan klikkaa selvittääkseen sen. Hakupalkki on
kuplan alla omana elementtinään samasta syystä: kirjoittaminen avaa
keskustelun, eli ensimmäistä viestiä ennen on yksi klikki vähemmän.

**Mobiilissa kurkistus on piilotettu (`sm:`-raja).** Kortti ja
hakupalkki veisivät puhelimen ruudulta noin 170 pikseliä, ja
alalaidassa on jo `StickyApply`. Kolmas kelluva elementti sen päällä
peittäisi sisältöä juuri sillä laitteella, jolla tilaa on vähiten.
Nappi avaa saman keskustelun, eli mitään ei jää saavuttamatta.

**Maskotti on pelkkä kasvokuva ilman ympyrää, laattaa tai taustaa.**
Ympyrän sisään leikattuna Kettu muuttuu profiilikuvaksi, ja ne
tunnistetaan käyttöliittymäkalusteeksi eikä brändiksi. Kuva erottuu
pudotusvarjolla. Tunnus luettiin molemmilla pohjilla: kirkkaus on
riittävä sekä vaalealla kortilla että ember-otsikkopalkissa, joten
laattaa ei tarvita kummassakaan.

Kurkistuksen teksti on tasan yksi lause, "Moi! Nimeni on Kettu. Miten
voin auttaa?". Nimeä ei toisteta erikseen lauseen edessä.

Hehkulta on otettu rakenne ja käyttäytyminen, ei väriä, typografiaa
eikä maskottia. Kopioitu ulkoasu näyttäisi siltä, että sivuston
alakulmassa on toisen yhtiön tuote, ja CLAUDE.md:n tavoite on oma
vahva vertailubrändi.

Sulkeminen muistetaan `sessionStorage`issa (`kettu-chat-suljettu`).
Ilman sitä kupla ponnahtaisi auki joka latauksella myös niille, jotka
ovat jo sanoneet ei. Esiintuloviive on `ESIIN_MS`, liuku on
`.kettu-esiin` globals.css:ssä ja se kunnioittaa
`prefers-reduced-motion`-asetusta.

**Kupla ei ilmesty ennen evästevalintaa** eikä mene `StickyApply`-napin
päälle mobiilissa. Z-indeksit: evästeikkuna 80, Kettu 70, StickyApply 30.
Älä nosta Kettua kahdeksaankymmeneen.

**Kuplan alarivi on pakollinen, ja se on eri kummassakin tilassa.**
Kielimallitilassa se varaa, että botti voi erehtyä myös oikealla
datalla. Ohjatussa tilassa Kettu ei ole tekoäly, joten niin ei saa
sanoa; siinä kerrotaan tarkistuspäivä ja se, että vapaat kysymykset
kirjataan. Älä poista kumpaakaan riviä.

## Siirtymänäkymä affiliate-klikin kohdalla

**Jessen pyyntö 20.12.2026.** Kun kävijä painaa "Tee sopimus",
avautuu koko ruudun peitto, jossa Kettu kiertää lampun kiinni, lamppu
syttyy ja kettu innostuu. Koko video katsotaan loppuun, ja siirtymä
kumppanille tapahtuu 5 400 millisekunnin kohdalla.
Tiedostot: `components/SiirtymaKettu.tsx` (peitto),
`components/AffiliateButton.tsx` (kytkentä), `components/fox/LampFox.tsx`
(video, tehty jo 26.10.2026).

**Video oli ennen tätä näkymätön.** Se renderöityi vain kyselyn
latausnäkymässä, joka vaatii `gated`-muuttujan. Portin purku
13.12.2026 teki siitä tavoittamattoman, ja sama kävi still-kuvalle
sähkösivun "Sopimukset avautuvat vastausten jälkeen" -osiossa. Jos
mietit mihin jokin ketun kuva katosi, tarkista ensin `gated` ja
`showResults`.

**TÄMÄ ON AINOA KEINOTEKOINEN VIIVE AFFILIATE-KLIKIN KOHDALLA**, eli
sivuston kalleimmassa yksittäisessä sekunnissa.

Ensimmäinen versio katkaisi siirtymän 3 200 millisekuntiin, eli siihen
hetkeen jossa lamppu syttyy. **Jesse halusi 20.12.2026 koko videon
näkyviin**, joten kesto on nyt 5 400 ms (video 5,2 s ja 200 ms, jotta
viimeinen ruutu ehtii näkyä). Suositukseni oli lyhyempi, ja perustelu
on yhä voimassa: ketun kahden sekunnin reaktio ei kerro kävijälle
mitään uutta, mutta maksaa kaksi sekuntia kalleimmassa kohdassa.

**Mittaa tämä.** GA4:ssä on `affiliate_click`. Jos klikit pysyvät
ennallaan mutta kumppanin konversiot laskevat, viive syö juuri niitä
kävijöitä, jotka olivat jo päättäneet. Silloin kesto lyhennetään
takaisin 3 200:aan tai poistetaan kokonaan. Suunta on alaspäin.
Kannattaa myös tarkistaa Adtractionin ehdoista, saako klikin ja
laskeutumissivun väliin laittaa välisivun.

**Näkymässä ei ole etenemispalkkia eikä näkyvää ohituslinkkiä**
(Jessen päätökset 20.12.2026). Ruudulla on vain Kettu, "Siirrymme
palveluntarjoajalle" ja yhtiön nimi. Jos palautat palkin, sido sen
animaation kesto `kesto`-muuttujaan: liikeherkän kävijän siirtymä on
700 ms, ja väärän mittainen palkki on pahempi kuin ei palkkia.

**Ohituslinkki on silti olemassa `sr-only`-luokalla, eikä sitä saa
poistaa.** Syy on turvallisuus eikä estetiikka. Peitto on
`fixed inset-0`, vieritys on lukossa ja näkymä on `aria-modal`. Jos
ajastin ei laukea, työpöydällä pääsee pois Escillä mutta puhelimessa
ei ole Esc-näppäintä, ja selaimen takaisin veisi pois koko
sivustolta. Ruudunlukijalla liikkuvalla ei olisi mitään mihin
siirtyä. `sr-only` tarkoittaa, ettei linkkiä näe kukaan hiirellä tai
sormella; `focus:not-sr-only` tuo sen esiin vasta Tab-näppäimellä.
Jos se joskus poistetaan, poista samalla vierityksen lukko ja
`aria-modal`, jottei ansaa jää.

**Yhtiön nimen alla ei ole selitelausetta** (Jessen päätös
20.12.2026). Siinä luki "Teet sopimuksen suoraan yhtiön kanssa.
Kettukilpailutus ei kerää eikä välitä tietojasi." Kahden virkkeen
lukemiseen ei ole aikaa videon pyöriessä, ja sama asia sanotaan
rauhassa läpinäkyvyysosiossa (CRO-kohta 8).

**Siirtymä on samassa välilehdessä, eikä se ole tyylivalinta.** Nappi
avasi ennen uuteen välilehteen. Ajastettu `window.open` estyisi
ponnahdusikkunana, koska se ei enää tapahdu käyttäjän eleen
yhteydessä, ja video jäisi muutenkin siihen välilehteen jonka kävijä
jätti. **Tiedostettu hinta:** vertailu ei enää jää auki taustalle.

**Ctrl-, cmd- ja keskipainikeklikki jätetään rauhaan**, koska kävijä on
silloin pyytänyt uutta välilehteä. `target="_blank"` ja
`rel="nofollow sponsored"` jäävät linkkiin varareitiksi ja
hakukonetta varten.

**Yhtiön nimeä ei taivuteta.** Tässä luki ensin "Siirrymme {yhtiö}n
sivulle". Suomessa se ei toimi: Fortumn, Sähkötytötn. Nimi on
perusmuodossa omalla rivillään. Älä upota sitä lauseeseen.

## Keskeneräiset asiat

**Admin-paneeli `/admin` ei tallenna Vercelissä.** Serverless-ympäristön
tiedostojärjestelmä on vain luku -tilassa, joten muokkaukset katoavat.
Toimii vain paikallisessa devissä. Sisältöä muokataan tuotannossa
editoimalla `data/`-JSONeja ja pushaamalla.

**Kuudessa Adtraction-linkissä ei ole syvälinkkiä** (`&url=`-parametria):
Fortum Tarkka, Oomi ×2, Vattenfall ×2, Nordic Green. Kävijä laskeutuu yhtiön
omalle kampanjasivulle. Oomin kaksi sopimusta käyttävät lisäksi täsmälleen
samaa osoitetta. Deep-linkin saa Adtractionin omasta työkalusta — älä keksi
osoitetta itse, koska ohjelma voi hylätä sallimattoman kohteen ja silloin
klikki menettää seurannan.

**`components/energy/EnergyTrust.tsx` on kuollutta koodia** — sitä ei tuoda
mistään. Poista, kun joku ehtii varmistaa ettei sieltä tarvita mitään.
Se on ainoa varmistettu kuollut komponentti: `GuideRail`, `ClosingBelt` ja
`SpreadBar` ovat aiemmin olleet samalla listalla, mutta ne tuodaan
`app/etusivu/page.tsx`:stä. Tarkista tuojat ennen kuin poistat mitään:

```
grep -rln KomponentinNimi --include=*.tsx --include=*.ts app components lib
```

**Helenin perusmaksualennus: ratkennut 13.12.2026.** Helen ilmoitti lokakuussa
"perusmaksut -70 %, vain 1,79 €/kk" kertomatta kestoa, ja `campaign` jouduttiin
jättämään pois. 13.12.2026 Helen kertoo keston taas ("perusmaksut 0 €
ensimmäisen 6 kk ajan"), joten `campaign` on kirjattu takaisin. Jos kesto
katoaa uudestaan, sama sääntö pätee: kestotonta alennusta ei lasketa hintaan,
vaan se kerrotaan teksteissä.

**Kaksi ympäristöväitettä ilman lähdettä: hoidettu 13.12.2026.** `aalto-luotsi`
sanoi "Fossiilivapaa sähkö" ja `sahkotytot-kiintea-24-kk` sekä
`sahkotytot-porssi` sanoivat "Hiilinegatiivisesti tuotettu sähkö". Kummankaan
yhtiön sivulla ei ole väitteelle katetta, joten rivit poistettiin samalla kun
tekstit kirjoitettiin uusiksi hintamuutoksen takia. Jos Jesse löytää lähteen,
ne voi palauttaa. Sääntö on ennallaan: ympäristöväite on KSL 2 luvun alla
samalla tavalla kuin hintaväite, eli joko lähde tai pois.

**`data/posts.json`:ssä on vanhoja sähkölukuja**, ja osa niistä on nyt
ristiriidassa korjatun vertailun kanssa. Noin 15 kohtaa. Kiireellisin:
useampi artikkeli sanoo Cheap Energyn 0,32 sentin marginaalin olevan
vertailun pienin ja pysyvän samana. 25.10.2026 alkaen Cheap on 0,39 kuusi
kuukautta ja sen jälkeen 0,78 c/kWh + 4,90 €/kk, eli väite on väärä. Sama sääntö kuin
sopimushinnoissa: luku joko tarkistetaan lähteestä tai poistetaan.

**Ajatusviivat `data/electricity.json`:ssä.** 38 sopimuksen
`summary`/`features`/`pros`/`cons`-teksteissä on `—`, vaikka blogiohje
kieltää ajatusviivat julkaistavassa tekstissä. Sama kielto koskee
sopimustekstejä, koska nekin ovat julkaistavaa tekstiä. Siivoamatta.
