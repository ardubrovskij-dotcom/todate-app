/* Обучение после вводных экранов (макеты Frame 132–134). Внизу белая карточка с текстом, экран затемнён,
   а то, чем сейчас учимся пользоваться, подсвечено и живое:
   1) колода недели — её можно смахивать;
   2) каталог — одна плитка подсвечена, нажатие открывает карточку;
   3) страница карточки. */
import { useEffect, useLayoutEffect, useState } from 'react';
import type { AppCtx, Route } from './App';
import { IDEAS } from './data';

type Step = { key: 'deck' | 'catalog' | 'idea'; title: string; text: string };
const STEPS: Step[] = [
  { key: 'deck', title: 'Это карточки недели.\nМы обновляем их каждую неделю', text: 'Смахните карточку, чтобы увидеть следующую.\nА ниже можно увидеть полный каталог карточек' },
  { key: 'catalog', title: 'Это каталог карточек,\nмы обновляем его каждую неделю', text: 'Мы распределили карточки по категориям, чтобы вам было проще выбрать то, что сегодня по душе. Нажмите на карточку, чтобы посмотреть полное описание' },
  { key: 'idea', title: 'Это страница карточки,\nтут можно подробно прочитать про задание', text: 'Вы можете сохранить карточку в избранное или намекнуть о свидании, а если опустить шторку с описанием вниз, то можно рассмотреть карточку со всех сторон!' },
];
// Что подсвечиваем на шаге
const TARGET: Record<Step['key'], string | null> = {
  deck: null, // колоду не вырезаем окном, а поднимаем над затемнением (класс tour-deck)
  catalog: '[data-onb="catalog"] .tile',
  idea: null,
};

interface Box { x: number; y: number; w: number; h: number }
const zoomOf = () => parseFloat((document.querySelector('.phone') as HTMLElement | null)?.style.zoom || '1') || 1;

export default function Onboarding({ ctx, route, onClose }: { ctx: AppCtx; route: Route; onClose: () => void }) {
  const [i, setI] = useState(0);
  const step = STEPS[i];
  const last = i === STEPS.length - 1;
  const [box, setBox] = useState<Box | null>(null);

  // Открыли карточку (нажали плитку или карту колоды) — сразу шаг про страницу карточки
  useEffect(() => { if (route.name === 'idea' && step.key !== 'idea') setI(2); }, [route.name, step.key]);
  // Ведём на нужный экран
  useEffect(() => {
    if (step.key === 'idea') { if (route.name !== 'idea') ctx.go({ name: 'idea', id: IDEAS[0].id }); return; }
    if (route.name !== 'home' && route.name !== 'idea') ctx.go({ name: 'home' }); // на idea сейчас переключимся на шаг 3
  }, [step.key, route.name]);
  // и прокручиваем к нужному месту
  useLayoutEffect(() => {
    if (step.key === 'deck') { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    if (step.key !== 'catalog') return;
    const t = window.setTimeout(() => {
      const el = document.querySelector('[data-onb="catalog"]') as HTMLElement | null;
      if (!el) return;
      // Ставим шторку каталога сразу под шапкой (кнопки шапки не должны закрывать заголовок «Все карточки»)
      const head = document.querySelector('.app-header')?.getBoundingClientRect();
      const safe = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-top')) || 0;
      const under = head ? head.bottom + 6 * zoomOf() : (86 + safe) * zoomOf();
      window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - under, behavior: 'smooth' });
    }, 60);
    return () => window.clearTimeout(t);
  }, [step.key, route.name]);

  // Первый шаг: карты колоды над затемнением
  useEffect(() => {
    if (step.key !== 'deck') return;
    document.documentElement.classList.add('tour-deck');
    return () => document.documentElement.classList.remove('tour-deck');
  }, [step.key]);

  // Следим за подсвеченным элементом (он двигается при прокрутке и смахивании)
  useEffect(() => {
    const sel = TARGET[step.key];
    if (!sel) { setBox(null); return; }
    let raf = 0;
    const tick = () => {
      const el = document.querySelector(sel) as HTMLElement | null;
      if (el) {
        const z = zoomOf();
        let r = { left: 0, top: 0, right: 0, bottom: 0 };
        if (step.key === 'deck') {
          // Колода: охватываем сами карты (с повёрнутыми задними), а снизу обрезаем по шторке каталога,
          // чтобы шторка оставалась затемнённой и не было резкой прямоугольной полосы
          const cards = [...el.querySelectorAll('.deck-card')].map((c) => c.getBoundingClientRect());
          const all = cards.length ? cards : [el.getBoundingClientRect()];
          r = { left: Math.min(...all.map((c) => c.left)), top: Math.min(...all.map((c) => c.top)), right: Math.max(...all.map((c) => c.right)), bottom: Math.max(...all.map((c) => c.bottom)) };
          const sheet = document.querySelector('[data-onb="catalog"]')?.getBoundingClientRect();
          if (sheet) r.bottom = Math.min(r.bottom, sheet.top);
        } else {
          const q = el.getBoundingClientRect();
          r = { left: q.left, top: q.top, right: q.right, bottom: q.bottom };
        }
        const b = { x: r.left / z, y: r.top / z, w: (r.right - r.left) / z, h: (r.bottom - r.top) / z };
        setBox((o) => (o && Math.abs(o.x - b.x) < 0.5 && Math.abs(o.y - b.y) < 0.5 && Math.abs(o.w - b.w) < 0.5 && Math.abs(o.h - b.h) < 0.5 ? o : b));
      } else setBox(null);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [step.key, route.name]);

  const finish = () => { onClose(); ctx.go({ name: 'home' }); };
  const next = () => {
    if (last) return finish();
    // «Дальше» на каталоге открывает подсвеченную карточку — так же, как нажатие на неё
    if (step.key === 'catalog') {
      const tile = document.querySelector(TARGET.catalog!) as HTMLElement | null;
      if (tile) { tile.click(); return; }
    }
    setI(i + 1);
  };

  // Окно подсветки: на колоде — вся полоса колоды, на каталоге — одна плитка с небольшим полем
  const deck = step.key === 'deck';
  const pad = deck ? 14 : 6;
  // У колоды низ подсветки уходит под шторку каталога — там отступ не нужен
  const hole = box && { x: Math.max(4, box.x - pad), y: box.y - pad, w: Math.min(box.w + pad * 2, 382 - Math.max(4, box.x - pad)), h: box.h + pad * (deck ? 1 : 2) };
  // Скругление окна = скругление самой плитки (в картинке 39 px на 324 px ширины) + отступ, тогда контуры параллельны
  const radius = deck ? 36 : (box ? box.w * (39 / 324) + pad : 26);

  // Без aria-modal: иначе общий замок прокрутки зафиксирует страницу, а нам нужно самим прокрутить её к каталогу
  return (
    <div className="tour" role="dialog" aria-label="Обучение">
      {hole ? (<>
        {/* Затемнение вокруг подсветки; сама подсветка пропускает нажатия и свайпы к приложению */}
        <div className="tour-hole" style={{ left: hole.x, top: hole.y, width: hole.w, height: hole.h, borderRadius: radius }} />
        <div className="tour-block" style={{ left: 0, right: 0, top: 0, height: Math.max(0, hole.y) }} />
        <div className="tour-block" style={{ left: 0, right: 0, top: hole.y + hole.h, bottom: 0 }} />
        <div className="tour-block" style={{ left: 0, width: Math.max(0, hole.x), top: hole.y, height: hole.h }} />
        <div className="tour-block" style={{ left: hole.x + hole.w, right: 0, top: hole.y, height: hole.h }} />
        {step.key === 'catalog' && <div className="tour-pulse" style={{ left: hole.x, top: hole.y, width: hole.w, height: hole.h, borderRadius: radius }} />}
      </>) : <div className="tour-dim" />}
      <div className="tour-card">
        <div className="intro-dots" aria-hidden="true">
          {STEPS.map((s, k) => <span key={s.key} className={k === i ? 'on full' : ''}>{k === i && <i />}</span>)}
        </div>
        <div className="tour-body" key={step.key}>
          <h2 className="intro-title tour-title">{step.title}</h2>
          <p className="tour-text">{step.text}</p>
        </div>
        <div className={last ? 'tour-actions one' : 'tour-actions'}>
          <button className="btn-primary" onClick={next}>{last ? 'Завершить' : 'Дальше'}</button>
          {!last && <button className="btn-ghost" onClick={finish}>Пропустить</button>}
        </div>
      </div>
    </div>
  );
}
