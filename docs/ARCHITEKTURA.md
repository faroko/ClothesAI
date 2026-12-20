# Ako ClothesAI funguje

## Strom rozhodnutí pri výbere outfitu

Takto postupuje `js/engine.js`, keď ti skladá outfit na dnes (aj pre týždenný plán a balenie na cestu).

```mermaid
flowchart TD
    S([Otvoríš appku]) --> K[1. Kontext: počasie z Open-Meteo<br/>alebo ručne zadaná teplota, príležitosť]
    K --> T{2. Aká je teplota?}
    T -- "pod 5 °C" --> T1[Sveter/mikina + bunda povinné<br/>+ čiapka, šál, rukavice]
    T -- "5 – 12 °C" --> T2[Sveter/mikina + bunda povinné]
    T -- "12 – 18 °C alebo dážď" --> T3[Sveter/mikina a bunda voliteľné]
    T -- "nad 18 °C" --> T4[Len tričko, bez vrstiev]
    T1 & T2 & T3 & T4 --> P{3. Aká je príležitosť?}
    P -- Voľno --> P1[formálnosť 1–3, casual/street]
    P -- "Práca / stretnutie" --> P2[formálnosť 3–5, pracovný/elegantný]
    P -- "Šport / výlet" --> P3[formálnosť 1–2, športový]
    P -- "Večer von" --> P4[formálnosť 3–5, elegantný]
    P1 & P2 & P3 & P4 --> F[4. Filter šatníka:<br/>sedí teplota ±3 °C, formálnosť,<br/>nie je v práčke, nebol nosený včera]
    F --> C[5. Kombinácie po častiach: tričko + nohavice alebo šaty,<br/>sveter/mikina, bunda, topánky, doplnky]
    C --> B[6. Bodovanie: farby ladia, štýl sedí,<br/>teplo/zima, dážď, tvoje lajky,<br/>ako dlho kúsok ležal v skrini]
    B --> N[7. Najlepší návrh + dôvody]
    N --> Q{8. Páči sa ti?}
    Q -- "Obliecť dnes" --> W[Zápis do histórie,<br/>preferencie +1]
    Q -- "Nie, toto nie" --> D[Preferencie −1,<br/>ďalší návrh]
    Q -- "Iný návrh" --> N
    D --> N
```

### Časti outfitu

Outfit sa vždy skladá a zobrazuje v tomto poradí: **tričko → nohavice → sveter alebo mikina → bunda → topánky → doplnky** (doplnkov môže byť viac). Namiesto trička a nohavíc môžu byť šaty.

## Ako sa hodnotia farby (`js/colors.js`)

- Neutrálne farby (čierna, biela, sivá, béžová, tmavomodrá, džínsová, hnedá, khaki…) ladia so všetkým.
- **1 výrazná farba** na neutrálnom základe = najlepšie skóre.
- **2 výrazné farby** sú plus, ak sú príbuzné (blízko na farebnom kruhu) alebo doplnkové (oproti sebe). Inak mínus.
- **3 a viac výrazných farieb** = mínus, pôsobí to chaoticky.

### Ako sa appka učí (páči / nepáči)

Každá dvojica kúskov v outfite má svoje skóre (napr. „modré tričko + čierne nohavice“).
„Páči sa mi“ a „Obliecť dnes“ pripočítajú +1, „Nie, toto nie“ odpočíta −1.
Pri ďalších návrhoch sa tieto skóre pripočítajú k hodnoteniu kombinácie.

### Doplnky

- Pod 5 °C pridá čiapku, šál a rukavice (ak ich máš).
- Šperky (náhrdelník, náramok, náušnice, hodinky): najviac 2, každý na inom mieste, nie na šport.
- Mašľa / spona a ostatné doplnky (opasok, kabelka, okuliare…) len ak farebne ladia.

## Pridanie kúsku

```mermaid
flowchart LR
    A[Fotka] --> B[Zmenšenie na max 1000 px]
    B --> C{Odstrániť pozadie?}
    C -- áno --> D[AI model U²-Net-p:<br/>maska hlavného objektu,<br/>najväčší objekt, orezanie<br/>záloha: metóda podľa farby okrajov]
    D --> R{Treba dočistiť?}
    R -- áno --> M[Štetec: Zmazať / Vrátiť]
    M --> E
    R -- nie --> E
    C -- nie --> E
    E[Offline AI: MobileNet v2<br/>odhad typu]
    E --> F[Hlavné farby: k-means]
    F --> G[Predvyplnený formulár]
    G --> H[Kontrola a uloženie do IndexedDB]
```

Vyrezanie kúsku robí `js/segment.js` (model U²-Net-p cez ONNX Runtime Web, 320×320). Keď model nie je dostupný, použije sa záložná metóda podľa farby okrajov z `js/imaging.js`. Ručné dočistenie je v `js/maskeditor.js`.

## Štruktúra kódu

| Súbor | Čo robí |
|---|---|
| `index.html`, `css/app.css` | kostra a vzhľad appky |
| `js/app.js` | prepínanie obrazoviek (`#/dnes`, `#/satnik`…) |
| `js/store.js`, `js/db.js` | dáta v telefóne (IndexedDB), záloha do súboru |
| `js/taxonomy.js` | typy oblečenia a doplnkov, štýly, sezóny, príležitosti |
| `js/engine.js` | skladanie outfitov podľa stromu rozhodnutí, týždenný plán |
| `js/colors.js` | pomenovanie farieb a farebná harmónia |
| `js/gaps.js` | „Čo dokúpiť“ |
| `js/imaging.js` | spracovanie fotiek, odstránenie pozadia, farby |
| `js/recognition/` | rozpoznávanie: `offline.js` (teraz), `cloud.js` (pripravené na neskôr) |
| `js/weather.js` | počasie a vyhľadanie miest (Open-Meteo) |
| `js/views/` | jednotlivé obrazovky |
| `sw.js`, `manifest.webmanifest` | inštalácia na plochu a fungovanie offline |
| `models/`, `vendor/` | AI model MobileNet v2 a knižnica TensorFlow.js |
| `tests/` | testy motora (`npm test`) |

## Ako doplniť cloudovú AI neskôr

1. V `js/recognition/cloud.js` doplniť volanie API (fotka → JSON s typom, farbami, štýlom, sezónou, formálnosťou).
2. `available()` vráti `true`, keď je v Nastaveniach uložený API kľúč.
3. Nič iné sa meniť nemusí: všetky spôsoby rozpoznávania majú rovnaké rozhranie (`recognize(canvas)`).

## Proporcie v 2D zobrazení (`js/fit.js`)

2D zobrazenie ukazuje len samotné kúsky, bez figuríny. Každý typ má pevnú mieru v % plochy 340×620:

| Skupina | Pravidlo |
|---|---|
| Tričká, tielko, polo | rovnaká dĺžka (30 %), začínajú pri pleciach |
| Svetre, mikiny | o kúsok dlhšie a širšie ako tričko (34–35 %) |
| Bundy, kabáty | najširšie (62–84 % šírky) |
| Nohavice | všetky rovnako dlhé (47 %), od pásu po členky |
| Topánky | rovnaká dĺžka (36 % šírky), stoja na zemi |
| Doplnky | pevná veľkosť a miesto (čiapka hore, rukavice pri ruke…) |

Pri vyrezaní sa uloží pomer strán fotky (`item.fit.aspect`). Druhý rozmer sa z neho dopočíta a obmedzí na povolený rozsah.
Po vyrezaní sa dá veľkosť doladiť posuvníkmi **Dĺžka** a **Šírka** (70–140 %, uložené v `item.fit.length` a `item.fit.width`). Náhľad ukazuje prerušovaným obrysom bežnú mieru.

## Outfity ku kúsku (`outfitsAround` v `js/engine.js`, obrazovka `#/ku-kusku/:id`)

1. Vybraný kúsok sa „pripne“: v jeho kategórii sa použije len on (pri šatách sa vynechajú tričká a nohavice).
2. Outfity sa vyskladajú bežným stromom rozhodnutí pre 6 situácií: na každý deň, do práce, večer von, chladnejší deň (−7 °C), teplejší deň (+6 °C), športovo. Teplota je stred rozsahu kúsku; pri svetri a bunde najviac 8–9 °C, aby sa vrstva naozaj použila.
3. Výber: najprv najlepší look z každej situácie, potom ďalšie. Kúsky, ktoré sa už objavili, dostanú trest, takže looky sú čo najrozdielnejšie.

## Pravidlá vrstvy tričko + sveter/mikina (`layerProblems` v `js/engine.js`)

- **Dĺžka strihu** (kratší / bežný / dlhší, pole `item.cut` pri tričkách, svetroch, mikinách a bundách): tričko nesmie byť dlhšie ako mikina.
- **Farby:** tričko a mikina spolu najviac 2 rôzne farby (podľa názvu farby z palety). Ak má jeden kúsok sám viac farieb, druhý nesmie pridať novú.
- Kombinácia, ktorá pravidlo poruší, sa použije len vtedy, keď nič iné nevyjde. Pri vlastnom outfite sa ukáže upozornenie ⚠.
- Dĺžka strihu sa prejaví aj v 2D zobrazení (kratší 85 %, dlhší 115 %), ak si dĺžku neposúval ručne.

## Farby celého outfitu (`colorProblems` v `js/colors.js`)

Kontrolujú sa všetky farby kúskov (aj vedľajšie, napr. potlač), okrem šperkov:
- najviac 2 výrazné farby; ak sú 2, musia byť príbuzné alebo doplnkové (nie „biť sa“),
- spolu najviac 4 rôzne farby vrátane neutrálnych.
Outfit, ktorý pravidlo poruší, sa ponúkne len vtedy, keď nič iné nevyjde (s upozornením ⚠). Doplnok, ktorý by pridal nesediacu farbu, sa vynechá. Váha farebnej harmónie v bodovaní je vyššia (×3).
