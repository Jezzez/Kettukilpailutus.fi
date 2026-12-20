import Image from "next/image";
import Reveal from "@/components/Reveal";
import ServiceRow from "@/components/home/ServiceRow";
import TailSweep from "@/components/fox/TailSweep";
import { getServices } from "@/lib/services";

/*
  HERO — SIVUSTON ENSIMMÄINEN RUUTU.

  =====================================================================
  UUSITTU KOKONAAN 19.9.2026. MIKÄ MUUTTUI JA MIKSI.
  =====================================================================

  Jessen arvio vanhasta versiosta oli "tunkkanen". Se oli oikea sana, ja
  syy oli yksi yksittäinen kerros: koko vyön peittävä ruskea ellipsi
  (`radial-gradient(… #8E3206 …)`), joka oli lisätty siksi, että keskitetty
  kermanvaalea otsikko osui kermanvaalean bleiserin päälle eikä sitä
  lukenut. Tummennus ratkaisi luettavuuden mutta maksoi koko pinnan: se
  sekoitti brändioranssin ja ruskean yhdeksi sameaksi sävyksi, ja kettu jäi
  sen alle 38 prosentin peitolla haamuksi. Ensimmäinen ruutu näytti siis
  likaiselta eikä lämpimältä, ja maskotti — koko brändin erottuva tekijä —
  oli siinä tunnistamaton.

  RATKAISU EI OLLUT TUMMENNUKSEN SÄÄTÄMINEN VAAN SEN TARPEEN POISTAMINEN.
  Kun teksti ja maskotti eivät ole päällekkäin, mitään väliin laitettavaa
  kerrosta ei tarvita. Siksi sommittelu on nyt epäsymmetrinen: teksti
  vasemmalla, kettu omassa tilassaan oikealla. Leveällä ruudulla kettu on
  TÄYDELLÄ peitolla ensimmäistä kertaa, ja vyö on puhdasta brändioranssia.

  MITÄ "ABSTRAKTI" TARKOITTAA TÄSSÄ. Ei uusia värejä eikä kuvituskuvia.
  Se on geometriaa: samankeskiset kultaiset hiusviivaympyrät maskotin
  takana. Motiivi on sisällöllinen eikä koriste — se on signaali, joka
  leviää yhdestä pisteestä, ja tämä sivusto lähettää yhden kyselyn usealle
  yhtiölle. Ohut viiva isossa koossa on myös se ele, joka erottaa
  nykyaikaisen pinnan pehmeäreunaisesta liukuvärisumusta: sumu on sitä,
  mitä jokaisella vertailusivustolla jo on.

  =====================================================================
  MIKÄ EI MUUTTUNUT, VAIKKA SOMMITTELU MUUTTUI
  =====================================================================

  KOLME RIVIÄ OVAT YHTÄ LEVEÄT KUIN ENNEN. Vanha kommentti varoitti, että
  vasempaan palstaan siirretyt palvelurivit kutistuvat kapeiksi — niin kävi
  aiemmassa kaksipalstaisessa versiossa. Siksi palstajako alkaa vasta
  `lg`-koosta (1024 px), jolloin tekstipalstaan mahtuu sama `36rem` kuin
  keskitettynä. Sitä kapeammilla ruuduilla rivit ovat koko palstan levyiset
  kuten ennenkin. Rivit ovat heron ainoa toiminto, eikä niistä tingitä.

  RIVIT RAKENNETAAN YHÄ `getServices()`-taulukosta, eli kolme palvelua
  eivät voi eriytyä painoarvoltaan. Ks. `lib/services.ts`.

  YKSI KUVAELEMENTTI, EI KAHTA. Erilliset mobiili- ja työpöytäkuvat
  tarkoittaisivat kahta `priority`-kuvaa, joista selain lataa molemmat ja
  näyttää toisen. Sama `<Image>` saa eri sijainnin, koon ja peiton
  luokilla, ja maski kytketään pois `lg`-koossa arbitrary-luokalla.
*/

export default function HomeHero() {
  const services = getServices();

  /*
    HERO ON PUHELIMESSA KOKO RUUDUN KORKUINEN.

    `min-h-[calc(100svh-var(--header-h))]` tekee ensimmäisestä ruudusta
    kansikuvan: otsikko, kettu ja kolme riviä kerralla, eikä alle jää
    puolikasta seuraavaa osiota vetämässä katsetta pois. `svh` eikä `vh`,
    koska `vh` ei laske mobiiliselaimen osoiteriviä pois.

    MIINUS HEADERIN KORKEUS. Header on `sticky`, eli se on normaalissa
    virrassa ja vyö alkaa vasta sen alta. Luku tulee `--header-h`
    -muuttujasta (app/globals.css), ei käsin kirjoitettuna.

    Vain puhelimessa. Työpöydällä koko ruudun korkuinen vyö ilman yhtään
    näkyvää sisältöä alla lukee mainokseksi.
  */
  return (
    <section className="theme-ember ember-surface relative flex min-h-[calc(100svh-var(--header-h))] flex-col justify-center overflow-hidden md:block md:min-h-0">
      {/*
        KERROS 1 — HIDAS VALO.

        Tasainen väripinta näyttää painetulta kuvalta. Yksi hyvin hidas,
        pehmeäreunainen valokehä saa pinnan elämään ilman että mikään
        vilkkuu. Animoi vain `transform`ia ja `opacity`a, eli pyörii
        kompositorissa eikä hidasta vieritystä. `pointer-events: none`,
        joten se ei voi varastaa yhtään klikkiä.

        KEHÄ SIIRTYI VASEMMALLE, koska otsikkokin siirtyi. Keskellä se
        valaisi kohtaa, jossa ei enää ole tekstiä.
      */}
      <div
        aria-hidden
        className="aurora absolute -top-[26%] left-[6%] h-[92vw] w-[92vw] max-h-[680px] max-w-[680px] lg:left-[-8%]"
      />

      {/*
        TÄSSÄ OLI ABSTRAKTI MOTIIVI: VIISI SAMANKESKISTÄ KULTAKEHÄÄ
        maskotin keskipisteestä. Jesse poisti ne 19.9.2026.

        Jos joskus palautat jonkin vastaavan, muista se sääntö jonka takia
        kehät ylipäätään olivat viivaa eivätkä pintaa: mikään vyölle
        lisätty PINTA ei saa peittää oranssia, koska juuri se teki
        edellisestä herosta sameahkon. Viiva ei peitä, liukuväri peittää.
      */}

      {/*
        KERROS 2 — MASKOTTI.

        LEVEÄLLÄ RUUDULLA TÄYSI PEITTO. Tämä on muutoksen ydin. Kun
        tekstipalsta on rajattu `36rem`:iin ja kettu asuu oikeassa
        kolmanneksessa, mikään ei ole päällekkäin, joten mitään
        tummennusta ei tarvita eikä hahmoa tarvitse haalentaa. Maskotti on
        `CLAUDE.md`:n mukaan brändin ydin, ja tähän asti se on ollut
        ensimmäisessä ruudussa 38 prosentin haamu.

        KAPEALLA RUUDULLA HAHMO ON YHÄ TAUSTAA. Siellä teksti ja kettu
        eivät mahdu vierekkäin, joten hahmo on oikeassa reunassa matalalla
        peitolla ja vasemmalle häipyvällä maskilla. Maski eikä pelkkä
        `opacity`: pelkkä peitto jättää kuvalle terävän pystyreunan siihen
        mihin kuva loppuu, ja terävä reuna keskellä oranssia lukee
        virheeksi.

        MASKI KYTKETÄÄN POIS `lg`-KOOSSA. Se tehdään arbitrary-luokalla
        eikä `style`-attribuutilla, koska inline-tyyliä ei voi sitoa
        mediakyselyyn — ja täydellä peitolla vasemmalle häipyvä reuna
        näyttäisi siltä, että kuva on latautunut puolittain.

        KUVA ON KOKOVARTALOHAHMO, JOKA SEISOO VYÖN POHJALLA.
        `kettu-hub-hero.webp` (910 × 1492) päättyy kenkiin, joten alareuna
        on hahmon oma eikä rajaus. Siksi se voidaan ankkuroida suoraan
        vyön alalaitaan ilman että mikään näyttää katkaistulta.
      */}


      {/*
        LUETTAVUUSVERHO ON POISTETTU KOKONAAN (Jessen päätös 18.12.2026).

        Tässä oli ruskea liukuväri kapean ruudun yli, jotta teksti luki
        30 prosentin peitolla olevan maskotin päällä. Se oli sama kerros,
        jonka tämän tiedoston alkukommentti nimeää "tunkkaiseksi", ja se
        oli jäänyt mobiiliin vaikka työpöydältä se poistettiin jo
        19.9.2026.

        SE EI OLLUT SÄÄDETTÄVISSÄ VAAN POISTETTAVISSA, ja täsmälleen
        samasta syystä kuin viimeksi: verhoa tarvitaan vain silloin, kun
        teksti ja maskotti ovat päällekkäin. Nyt ne eivät ole. Kettu on
        omassa sarakkeessaan ruudukossa, joten mitään väliin laitettavaa
        kerrosta ei tarvita, eikä maskottia tarvitse haalentaa haamuksi.

        ÄLÄ PALAUTA TÄTÄ. Jos jokin elementti joskus siirtyy Ketun
        päälle, siirrä elementti, älä lisää verhoa takaisin.
      */}

      {/*
        RUUDUKKO, EI PINO. KOLME SOLUA, KAKSI ERI SOMMITELMAA.

        Jessen pyyntö 18.12.2026: hub-heron pitää tuntua mobiilissa
        samalta kuin sähkösivun hero työpöydällä. Sähkösivun hero on
        teksti vasemmalla, Kettu oikealla, molemmat täysinä. Sama
        sommitelma skaalattuna puhelimeen on juuri tämä ruudukko.

        Mobiili: otsikkolohko sarakkeessa 1, Kettu sarakkeessa 2 sen
        vieressä, ja palvelurivit omalla rivillään molempien alla
        TÄYDELLÄ LEVEYDELLÄ.

        `lg`: Kettu irtoaa ruudukosta absoluuttiseksi oikeaan
        alakulmaan kuten ennenkin, eli työpöytänäkymä pysyy entisellään.

        MIKSI RUUDUKKO EIKÄ FLEX. Palvelurivit eivät saa kaventua: tämän
        tiedoston alkukommentti kertoo, että kolmen sarakkeen versio
        epäonnistui juuri siksi, ja CLAUDE.md toistaa saman. Flexissä
        rivit olisivat samassa sarakkeessa otsikon kanssa ja kutistuisivat
        Ketun verran. Ruudukossa ne saavat oman rivinsä, joka ulottuu
        molempien sarakkeiden yli.
      */}
      <div className="relative z-10 mx-auto grid w-full max-w-[1180px] grid-cols-[minmax(0,1fr)_auto] items-end gap-x-3 px-4 pb-20 pt-10 sm:gap-x-6 sm:px-6 sm:pt-14 lg:block lg:py-24">
        {/*
          TEKSTIPALSTA ON VASEMMALLA JA VASEMPAAN TASATTU.

          Keskitys oli aiemmin perusteltu sillä, että palvelurivit ovat
          heron ainoa toiminto ja ne kuuluvat sinne, mihin katse laskeutuu
          ilman etsimistä. Se pitää yhä paikkansa — mutta vasemmalle
          tasattu pino ei ole vaikeampi löytää, koska lukeminen alkaa
          joka tapauksessa vasemmasta reunasta. Keskityksen todellinen
          hinta oli se, että se pakotti tekstin maskotin päälle ja
          maskotin tummennuksen alle.

          `max-w-[36rem]` on sama luku kuin palveluriveillä ennen tätä
          muutosta, eli yksikään rivi ei kaventunut.
        */}
        <div className="col-start-1 row-start-1 min-w-0 lg:max-w-[36rem]">
          <Reveal>
            {/*
              PIKKUOTSIKKO KERTOO ENSIMMÄISELLÄ SEKUNNILLA MIKÄ SIVUSTO
              TÄMÄ ON. "Kettu on sinun puolellasi" on slogan, ei toimiala:
              sen perusteella kävijä ei tiedä tulleensa
              kilpailutuspalveluun. Hakutuloksesta saapuva näkee tämän
              ennen kuin lukee yhtään lausetta.

              PALAUTETTU 18.12.2026. Tässä oli tyhjä kohta: silmäkulma
              oli poistettu mutta sen perustelu jätetty. Sama slogan on
              sähkösivun heron silmäkulmassa, ja kun molemmissa lukee
              sama rivi samassa kohdassa, sivut luetaan saman sivuston
              kahdeksi sivuksi eikä kahdeksi sivustoksi. Juuri sitä
              Jesse pyysi.
            */}
            {/* Koko ja kirjainväli ovat mobiilissa pienemmät, koska
                sarake on Ketun vieressä noin 214 px leveä: 10,5 px:llä
                ja 0,17em:llä rivi on 220 px ja katkeaa kahdeksi.
                Kaksiriviseksi katkennut silmäkulma lukee otsikon
                ensimmäiseksi riviksi, ei silmäkulmaksi. */}
            <p className="font-display text-[9.5px] font-extrabold uppercase leading-none tracking-[0.14em] text-goldInk sm:text-[11.5px] sm:tracking-[0.18em]">
              Ketuttaako maksaa liikaa?
            </p>

            {/*
              OTSIKON LEVEYS RAJATAAN OTSIKOSSA, EI KÄÄREESSÄ. `ch`-yksikkö
              laskee vanhemman fonttikoon mukaan, joten kääreessä se
              laskettaisiin leipätekstistä ja koko palsta kutistuisi.

              KOROSTUS ON KIINTEÄ KULTA, EI LIUKUVÄRI (Jessen valinta
              18.12.2026). Tässä kulki kermasta kultaan liukuva väri
              tekstin sisällä. Se oli koko otsikon ainoa ongelma: se
              näyttää siltä kuin sana haalistuisi pois kesken lauseen,
              ja juuri se ele luetaan halvaksi. Perustelut ja hylätyt
              vaihtoehdot ovat `.font-hero-tight`-kommentissa
              globals.css:ssä.

              KOKO PIENENEE MOBIILISSA 3 rem:stä 2,3 rem:iin, koska
              otsikko jakaa rivin Ketun kanssa. `sm`-koosta ylöspäin
              kasvu jatkuu entiseen 5,2 rem:iin asti, eli työpöydällä
              mikään ei pienene.
            */}
            <h1 className="font-hero font-hero-tight mt-4 max-w-[11ch] text-[clamp(2.3rem,8.4vw,5.2rem)] leading-[0.95] text-onEmber sm:mt-6 sm:max-w-[13ch] sm:leading-[0.9]">
              Kettu on <em className="text-goldInk">sinun puolellasi.</em>
            </h1>

            {/*
              LYHYT KULTAVIIVA OTSIKON JA JOHDANTOLAUSEEN VÄLISSÄ.

              Ilman sitä otsikko ja johdantolause ovat kaksi tekstilohkoa
              peräkkäin, ja silmä lukee ne yhdeksi pitkäksi kappaleeksi,
              jonka ensimmäinen rivi sattuu olemaan iso. Viiva sanoo
              "otsikko loppui tähän" ilman yhtään sanaa.

              Se on myös sivuston oma ele eikä lainattu: sama kultainen
              hiusviiva merkitsee paneelien yläreunan kohdissa, joissa
              lukee faktaa.
            */}
            <span aria-hidden className="mt-4 block h-[3px] w-10 rounded-full bg-gold sm:mt-6 sm:w-12" />

            {/*
              ALARIVI KERTOO MITÄ TAPAHTUU, EI MITÄ OLEMME.

              Rivillä luki aiemmin: "Olemme neuvotelleet hinnat puolestasi
              etukäteen, joten saat kauttamme suuren ostoyhteenliittymän
              tuoman edun." Lause on peräisin kilpailuttaja.fi:ltä, jossa
              se on totta: sen takana on sähkönmyynnin välittäjä, joka
              neuvottelee sopimukset. Kettukilpailutus lukee yhtiöiden
              julkisia hinnastoja `data/electricity.json`:iin eikä
              neuvottele mitään, joten sama lause on täällä väärä.

              Sen hinta ei olisi maineriski vaan suora rahariski: väite
              paremmasta hinnasta "meidän kauttamme" on markkinointiväite,
              joka on KSL 2 luvun mukaan kyettävä näyttämään toteen, ja
              affiliate-ohjelma katkaisee kumppanuuden juuri tällaisesta.
            */}
            <p className="mt-4 max-w-[34ch] text-[14.5px] leading-relaxed text-onEmber/85 sm:mt-5 sm:max-w-[52ch] sm:text-[19px]">
              Sähkösopimukset, lainat ja vakuutukset yhdestä paikasta. Näet
              sähkön vuosihinnan euroina omalla kulutuksellasi, samaan hintaan
              kuin yhtiön omalta sivulta.
            </p>
          </Reveal>
        </div>

        {/*
          KERROS 2 — MASKOTTI, TÄYDELLÄ PEITOLLA JOKA KOOSSA.

          Tämä on muutoksen ydin. Aiemmin Kettu oli kapealla ruudulla
          30 prosentin haamu maskin takana ja ruskean verhon alla, eli
          brändin ydin oli ensimmäisessä ruudussa tunnistamaton. Nyt
          hahmo on sarakkeessa 2 otsikon vieressä, täydellä peitolla ja
          pudotusvarjolla, eikä mikään ole sen päällä.

          PUDOTUSVARJO EI OLE KORISTE. Oranssi hahmo oranssilla vyöllä
          tarvitsee irtoamiseen jotain, ja vaihtoehtoja oli kaksi:
          vaalea hehkukehä hahmon takana tai varjo. Hehku kokeiltiin
          sähkösivun herossa ja hylättiin, koska se luki
          taustagrafiikkana eikä valona. Varjo on tummanruskea, ei
          musta: musta varjo oranssilla lukisi likana.

          `lg`-KOOSSA HAHMO IRTOAA RUUDUKOSTA. Siellä sommittelu on
          ennallaan: absoluuttinen oikea alakulma, jolloin hahmo seisoo
          vyön pohjalla koko tekstipinon korkuisena. Työpöytänäkymää ei
          pyydetty muuttamaan.

          YKSI KUVAELEMENTTI, EI KAHTA. Erilliset mobiili- ja
          työpöytäkuvat tarkoittaisivat kahta `priority`-kuvaa, joista
          selain lataa molemmat ja näyttää toisen.
        */}
        <div
          aria-hidden
          className="pointer-events-none col-start-2 row-start-1 w-[132px] self-end sm:w-[190px] lg:absolute lg:bottom-0 lg:right-0 lg:w-[31%] lg:max-w-[400px]"
        >
          <Image
            src="/kettu-hub-hero.webp"
            alt=""
            width={910}
            height={1492}
            priority
            className="block h-auto w-full object-contain drop-shadow-[0_20px_32px_rgba(80,28,2,0.55)] lg:drop-shadow-[0_26px_44px_rgba(80,28,2,0.5)]"
          />
        </div>

        {/*
          PALVELURIVIT OMALLA RIVILLÄÄN, MOLEMPIEN SARAKKEIDEN YLI.

          `col-span-2` on tässä se kohta, joka pitää lupauksen: rivit
          ovat heron ainoa toiminto, eivätkä ne kavennu Ketun takia
          yhtään. `lg`-koossa Kettu on absoluuttinen eikä vie saraketta,
          joten rivit palaavat yhteen sarakkeeseen ja `max-w-[36rem]`
          pitää ne entisen levyisinä.
        */}
        <div className="col-span-2 col-start-1 row-start-2 max-w-[36rem] lg:col-span-1">
          {/*
            KOLME RIVIÄ ALLEKKAIN, EI KOLMEA LAATTAA RINNAKKAIN.

            MIKSI ALLEKKAIN. Sähköä, lainaa ja vakuutusta hakeva kävijä
            tietää tullessaan kumman hän haluaa, eikä hän valitse niiden
            väliltä vaan etsii omansa. Etsimiseen lista on oikea muoto, ja
            täysleveällä rivillä on tila sanoa mitä klikistä seuraa.
            Rinnakkaisuuden hinta näkyi ruudulla: 390 pikselillä kolme
            saraketta on noin 112 px kukin, joten laattaan mahtui kuvake ja
            yksi substantiivi.

            VAALEA POHJA, EI ORANSSIA. Oranssilla vyöllä oranssi rivi on
            sama väri kuin pohja. Vaaleat rivit ovat ruudun ainoat vaaleat
            pisteet, ja juuri se on koko vyön tarkoitus. Sävyjen
            kääntyminen hoidetaan `theme-light`-kääreellä `ServiceRow`:n
            sisällä.
          */}
          <Reveal delay={0.06}>
            <nav aria-label="Kilpailutettavat palvelut" className="mt-8 sm:mt-9">
              <ul className="flex flex-col gap-3">
                {services.map((service) => {
                  const { Icon } = service;
                  return (
                    <li key={service.key}>
                      <ServiceRow
                        name={service.name}
                        href={service.href}
                        label={service.cta}
                        note={service.note}
                        external={service.external}
                        partner={service.partner}
                        placement={`etusivu_hero_${service.key}`}
                        icon={<Icon size={20} strokeWidth={2.2} aria-hidden />}
                      />
                    </li>
                  );
                })}
              </ul>
            </nav>

            {/*
              LUOTTAMUSRIVI HETI RIVIEN ALLA, EI OSIONA ALEMPANA. Kaksi
              yleisintä syytä olla klikkaamatta ovat "joudunko maksamaan"
              ja "joudunko antamaan tietoni". Molemmat kuuluvat samaan
              ruutuun painikkeiden kanssa, koska alempana ne eivät ehdi
              vaikuttaa päätökseen.

              "Ei rekisteröitymistä" koskee kaikkia kolmea; "ei
              yhteystietoja" ei koskisi, koska laina- ja vakuutushakemus
              luonnollisesti kysyy ne. Siksi se lause on sähkön omassa
              osiossa eikä täällä.
            */}
            <p className="mt-5 font-display text-[13px] font-medium text-onEmber/65">
              Ilmainen · Ei rekisteröitymistä · Päätöksen teet itse
            </p>
          </Reveal>
        </div>
      </div>

      {/*
        VYÖ PÄÄTTYY HÄNNÄNVETOON, EI SUORAAN REUNAAN.

        Etusivun hero oli sivuston ainoa oranssi vyö, joka loppui terävään
        vaakaviivaan: sähkösivun hero, askelosio ja 404 kaikki kaartuvat
        seuraavaan vyöhykkeeseen. Suora raja luki liitokseksi kahden eri
        sivun välillä juuri siinä kohdassa, jossa kävijä päättää jatkaako
        hän vierittämistä.

        `fill` on SEURAAVAN vyöhykkeen väri: alla on `StatStrip`, joka on
        `bg-paper`. Jos vaihdat osioiden järjestystä, vaihda tämä väri.
      */}
      <TailSweep fill="rgb(var(--c-paper))" height={56} />
    </section>
  );
}
