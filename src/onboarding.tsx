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
  { key: 'deck', title: 'Это карточки недели.\nМы обновляем их каждую неделю', text: 'Смахните карточку, чтобы увидеть следующую. А ниже можно увидеть полный каталог карточек' },
  { key: 'catalog', title: 'Это каталог карточек,\nмы обновляем его каждую неделю', text: 'Мы распределили карточки по категориям, чтобы вам было проще выбрать то, что сегодня по душе. Нажмите на карточку, чтобы посмотреть полное описание' },
  { key: 'idea', title: 'Это страница карточки,\nтут можно подробно прочитать про задание', text: 'Вы можете сохранить карточку в избранное или намекнуть о свидании, а если опустить шторку с описанием вниз, то можно рассмотреть карточку со всех сторон!' },
];
// Что подсвечиваем на шаге
const TARGET: Record<Step['key'], string | null> = {
  deck: '[data-onb="deck-area"]',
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
      const safe = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-top')) || 0;
      window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - (86 + safe) * zoomOf(), behavior: 'smooth' });
    }, 60);
    return () => window.clearTimeout(t);
  }, [step.key, route.name]);

  // Следим за подсвеченным элементом (он двигается при прокрутке и смахивании)
  useEffect(() => {
    const sel = TARGET[step.key];
    if (!sel) { setBox(null); return; }
    let raf = 0;
    const tick = () => {
      const el = document.querySelector(sel) as HTMLElement | null;
      if (el) {
        const z = zoomOf(), r = el.getBoundingClientRect();
        const b = { x: r.left / z, y: r.top / z, w: r.width / z, h: r.height / z };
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
  const pad = step.key === 'catalog' ? 6 : 0;
  const hole = box && { x: box.x - pad, y: box.y - pad, w: box.w + pad * 2, h: box.h + pad * 2 };
  const radius = step.key === 'catalog' ? 34 : 0;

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
