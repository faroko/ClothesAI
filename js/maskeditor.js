// Ručné dočistenie výrezu štetcom.
// Ukáže fotku: kúsok normálne, odstránené pozadie zašednuté a mierne prečiarknuté farbou.
// Režim „Zmazať“ maže zvyšky pozadia, „Vrátiť“ vracia omylom zmazané časti kúsku.
import { sheet, icon } from './ui.js';

export function editMask(canvas, mask) {
  return new Promise((resolve) => {
    const W = canvas.width, H = canvas.height;
    const work = new Float32Array(mask || new Float32Array(W * H).fill(1));
    const history = [];
    const src = canvas.getContext('2d').getImageData(0, 0, W, H).data;
    let mode = 'erase', size = 28, drawing = false, last = null, raf = 0;

    const s = sheet(`
      <p class="small muted" style="margin-top:0">Prejdi prstom po miestach, ktoré chceš zmazať alebo vrátiť. Zašednuté miesta budú odstránené.</p>
      <div class="pill-row" role="group" aria-label="Režim štetca">
        <button class="pill" data-m="erase" aria-pressed="true">Zmazať</button>
        <button class="pill" data-m="restore" aria-pressed="false">Vrátiť</button>
        <button class="pill" id="undo">${icon('back', 16)} Späť</button>
        <button class="pill" id="all">Vrátiť všetko</button>
      </div>
      <label class="row gap small" style="margin:10px 0">Veľkosť štetca <input type="range" id="sz" min="6" max="80" value="${size}" class="grow"></label>
      <div style="touch-action:none;display:flex;justify-content:center"><canvas id="mc" style="max-width:100%;max-height:58vh;border-radius:14px;touch-action:none"></canvas></div>
      <div class="row gap" style="margin-top:12px"><button class="btn ghost grow" id="cancel">Zrušiť</button><button class="btn primary grow" id="ok">Hotovo</button></div>`,
      { title: 'Dočistiť výrez' });
    const el = s.el;
    const cv = el.querySelector('#mc');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    const view = ctx.createImageData(W, H);

    function render() {
      raf = 0;
      const d = view.data;
      for (let i = 0, p = 0; p < W * H; p++, i += 4) {
        const a = work[p];
        const x = p % W, y = (p / W) | 0;
        const checker = ((x >> 4) + (y >> 4)) & 1 ? 235 : 250;
        // odstránené: svetlo + ružový nádych, ponechané: pôvodná fotka
        const r = src[i] * 0.3 + checker * 0.55 + 40, g = src[i + 1] * 0.3 + checker * 0.55, b = src[i + 2] * 0.3 + checker * 0.55;
        d[i] = src[i] * a + r * (1 - a);
        d[i + 1] = src[i + 1] * a + g * (1 - a);
        d[i + 2] = src[i + 2] * a + b * (1 - a);
        d[i + 3] = 255;
      }
      ctx.putImageData(view, 0, 0);
    }
    const schedule = () => { if (!raf) raf = requestAnimationFrame(render); };

    function dab(cx, cy) {
      const r = size * (W / cv.clientWidth); // veľkosť štetca je v pixeloch obrazovky
      const r2 = r * r, val = mode === 'erase' ? 0 : 1;
      const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(W - 1, Math.ceil(cx + r));
      const y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(H - 1, Math.ceil(cy + r));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const d2 = (x - cx) ** 2 + (y - cy) ** 2;
        if (d2 > r2) continue;
        const soft = Math.min(1, (1 - Math.sqrt(d2) / r) * 3); // mäkký okraj štetca
        const p = y * W + x;
        work[p] = work[p] + (val - work[p]) * soft;
      }
    }
    function pos(e) {
      const rc = cv.getBoundingClientRect();
      return [(e.clientX - rc.left) * (W / rc.width), (e.clientY - rc.top) * (H / rc.height)];
    }
    cv.addEventListener('pointerdown', (e) => {
      e.preventDefault(); cv.setPointerCapture(e.pointerId);
      history.push(new Float32Array(work)); if (history.length > 15) history.shift();
      drawing = true; last = pos(e); dab(...last); schedule();
    });
    cv.addEventListener('pointermove', (e) => {
      if (!drawing) return;
      const p = pos(e);
      // dopočítať body medzi pohybmi, aby čiara nebola prerušovaná
      const dist = Math.hypot(p[0] - last[0], p[1] - last[1]);
      const step = Math.max(1, size * (W / cv.clientWidth) / 3);
      for (let t = step; t < dist; t += step) dab(last[0] + (p[0] - last[0]) * t / dist, last[1] + (p[1] - last[1]) * t / dist);
      dab(...p); last = p; schedule();
    });
    const stop = () => { drawing = false; };
    cv.addEventListener('pointerup', stop); cv.addEventListener('pointercancel', stop);

    el.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => {
      mode = b.dataset.m; el.querySelectorAll('[data-m]').forEach((x) => x.setAttribute('aria-pressed', x === b));
    }));
    el.querySelector('#sz').addEventListener('input', (e) => { size = +e.target.value; });
    el.querySelector('#undo').addEventListener('click', () => { const h = history.pop(); if (h) { work.set(h); schedule(); } });
    el.querySelector('#all').addEventListener('click', () => { history.push(new Float32Array(work)); work.fill(1); schedule(); });
    el.querySelector('#cancel').addEventListener('click', () => { s.close(); resolve(null); });
    el.querySelector('#ok').addEventListener('click', () => { s.close(); resolve(work); });
    render();
  });
}
