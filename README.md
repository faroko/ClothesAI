# ClothesAI

Mobilná webová aplikácia (PWA), ktorá ti z nafoteného oblečenia skladá outfity podľa počasia a príležitosti.
Beží v Chrome bez inštalácie z obchodu, dá sa pridať na plochu a funguje aj offline.
**Všetky dáta (fotky, šatník, outfity) zostávajú len v tvojom telefóne.**

## Čo vie

- **Fotenie kúskov** s AI vyrezaním z pozadia (model U²-Net-p v telefóne) a ručným dočistením štetcom
- **Offline AI rozpoznanie** typu kúsku (model MobileNet v2 priamo v telefóne) a hlavných farieb
- **Šatník** s filtrami a vyhľadávaním (napr. „modrá košeľa“)
- **Doplnky:** čiapka, šál, rukavice, náhrdelník, náramok, náušnice, hodinky, mašľa, opasok, kabelka, okuliare, kravata
- **Dnešný outfit** podľa počasia (Open-Meteo) a príležitosti, aj s vysvetlením, prečo
- **Páči sa mi / Nie, toto nie:** appka sa učí tvoj vkus
- **Obľúbené a vlastné outfity**, **história nosenia**
- **Týždenný plán** podľa 7-dňovej predpovede
- **V práčke:** kúsky v práčke sa dočasne nenavrhujú
- **Štatistiky:** čo nosíš najviac, čo leží v skrini, cena za nosenie
- **Balenie na cestu** podľa počasia v cieli
- **Čo dokúpiť:** ktoré kúsky by ti otvorili najviac nových kombinácií
- **2D zobrazenie** outfitu na postave spredu a zozadu
- **Záloha do súboru** a obnovenie zo zálohy

Ako appka rozhoduje (strom rozhodnutí) je popísané v [docs/ARCHITEKTURA.md](docs/ARCHITEKTURA.md).

## Ako ju používať v mobile (Android)

1. Otvor v Chrome adresu appky (GitHub Pages).
2. V menu Chrome (⋮) ťukni na **Pridať na plochu** alebo **Inštalovať aplikáciu**.
3. Pri prvom pridaní kúsku sa stiahnu AI modely (spolu asi 30 MB). Potom už všetko funguje aj bez internetu.
   Internet je potrebný len na počasie a vyhľadanie mesta.

Tip: kúsok rozlož celý do záberu. Ak AI niečo vyreže zle, ťukni na „Dočistiť ručne“ a štetcom zmaž alebo vráť časti.

## Spustenie na počítači

Appka nepotrebuje build. Stačí ľubovoľný statický server:

```bash
python3 -m http.server 8000
# otvor http://localhost:8000
```

Testy motora na skladanie outfitov:

```bash
npm test
```

## Súkromie

- Žiadny účet, žiadny server, žiadna analytika.
- Fotky a šatník sú uložené v prehliadači v telefóne (IndexedDB).
- Do internetu ide len poloha (zemepisná šírka a dĺžka) do [Open-Meteo](https://open-meteo.com/) kvôli počasiu.

## Použité knižnice a dáta

- [U²-Net](https://github.com/xuebinqin/U-2-Net) (model u2netp) – Apache License 2.0
- [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) – MIT License
- [TensorFlow.js](https://github.com/tensorflow/tfjs) a [MobileNet](https://github.com/tensorflow/tfjs-models/tree/master/mobilenet) – Apache License 2.0
- Počasie a geokódovanie: [Open-Meteo](https://open-meteo.com/) – CC BY 4.0
