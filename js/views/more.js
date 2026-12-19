// Menu „Viac“
import { store } from '../store.js';
import { icon } from '../ui.js';

export function render(root) {
  const laundry = store.items.filter((i) => i.status === 'laundry').length;
  root.innerHTML = `<div class="page">
    <div class="page-head"><h1>Viac</h1></div>
    <nav class="card menu" aria-label="Ďalšie funkcie" style="padding:4px 16px">
      <a href="#/satnik?f=laundry">${icon('wash')}<div>V práčke${laundry ? ` (${laundry})` : ''}<small>Kúsky v práčke appka dočasne nenavrhuje</small></div></a>
      <a href="#/statistiky">${icon('chart')}<div>Štatistiky šatníka<small>Čo nosíš najviac a čo leží v skrini</small></div></a>
      <a href="#/cesta">${icon('suitcase')}<div>Balenie na cestu<small>Čo zbaliť podľa počasia v cieli</small></div></a>
      <a href="#/dokupit">${icon('bag')}<div>Čo dokúpiť<small>Kúsky, ktoré by ti otvorili najviac kombinácií</small></div></a>
      <a href="#/vyskusat">${icon('person')}<div>2D zobrazenie<small>Posledný outfit na postave spredu a zozadu</small></div></a>
      <a href="#/nastavenia">${icon('gear')}<div>Nastavenia a záloha<small>Poloha, rozpoznávanie, záloha do súboru</small></div></a>
    </nav>
    <p class="small muted" style="text-align:center;margin-top:20px">ClothesAI · všetky dáta sú len v tomto telefóne</p>
  </div>`;
}
