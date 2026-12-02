/* Типограф для всего приложения: неразрывные пробелы, чтобы предлоги, союзы, частицы, числа
   и тире не отрывались от соседних слов и не висели в конце строки.
   Работает на уровне DOM: обрабатывает все текстовые узлы внутри корня и следит за изменениями,
   поэтому покрывает и вёрстку, и данные из админки. Поля ввода не трогает. */

const NB = ' ';
const D = '[\\s\\u00A0(«„"\'—–-]'; // что может стоять перед коротким словом
// Короткие служебные слова, после которых ставим неразрывный пробел
const SHORT = '[A-Za-zА-Яа-яЁё]{1,2}|для|без|над|под|при|про|или|изо|обо|ото';
const PARTICLES = new Set(['ли', 'ль', 'же', 'бы']); // они цепляются к предыдущему слову, а не к следующему
const RE_AFTER = new RegExp(`(^|${D})(${SHORT}) (?=\\S)`, 'gi');
// Частицы, которые не должны начинать строку: «ли», «же», «бы», «ль», «ж», «б»
const RE_BEFORE = /([^\s ]) (ли|ль|же|ж|бы|б)(?=$|[\s .,!?:;…»)])/gi;
const RE_DASH = /([^\s ]) ([—–])/g; // тире не начинает строку
const RE_NUM = /(\d) (?=[^\s \d])/g; // «30 мин», «600 ₽», «7 декабря»
const RE_NUM_BEFORE = /(№|§|от|до|с|по|к) (?=\d)/gi; // «от 600», «№ 5» — частично уже в RE_AFTER

export function typo(s: string): string {
  if (!s || s.length < 3 || !/[ ]/.test(s)) return s;
  let out = s, prev = '';
  // Повторяем, пока меняется: соседние короткие слова («и в доме») делят между собой пробелы
  for (let k = 0; k < 4 && out !== prev; k++) {
    prev = out;
    out = out
      .replace(RE_AFTER, (m, a: string, w: string) => (PARTICLES.has(w.toLowerCase()) ? m : `${a}${w}${NB}`))
      .replace(RE_BEFORE, `$1${NB}$2`)
      .replace(RE_DASH, `$1${NB}$2`)
      .replace(RE_NUM, `$1${NB}`)
      .replace(RE_NUM_BEFORE, `$1${NB}`);
  }
  return out;
}

const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'CODE', 'PRE', 'NOSCRIPT']);

function fixNode(n: Node) {
  const p = n.parentElement;
  if (!p || SKIP.has(p.tagName) || p.isContentEditable || p.closest('[data-no-typo]')) return;
  const v = n.nodeValue ?? '';
  const t = typo(v);
  if (t !== v) n.nodeValue = t;
}

function walk(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) { fixNode(root); return; }
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) fixNode(n);
}

export function installTypograph(root: HTMLElement | null) {
  if (!root) return;
  walk(root);
  const mo = new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') fixNode(m.target);
      else m.addedNodes.forEach(walk);
    }
  });
  mo.observe(root, { subtree: true, childList: true, characterData: true });
}
