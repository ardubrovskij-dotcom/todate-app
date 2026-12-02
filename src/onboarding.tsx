/* Обучение после вводных экранов (макеты Frame 132–134): три шага, внизу белая карточка с текстом,
   экран под ней затемнён. Сами переводим на нужное место: колода, каталог, страница карточки. */
import { useEffect, useLayoutEffect, useState } from 'react';
import type { AppCtx, Route } from './App';
import { IDEAS } from './data';

type Step = { key: 'deck' | 'catalog' | 'idea'; title: string; text: string };
const STEPS: Step[] = [
  { key: 'deck', title: 'Это карточки недели.\nМы обновляем их каждую неделю', text: 'Смахните карточку, чтобы увидеть следующую. А ниже можно увидеть полный каталог карточек' },
  { key: 'catalog', title: 'Это каталог карточек,\nмы обновляем его каждую неделю', text: 'Мы распределили карточки по категориям, чтобы вам было проще выбрать то, что сегодня по душе. Нажмите на карточку, чтобы посмотреть полное описание' },
  { key: 'idea', title: 'Это страница карточки,\nтут можно подробно прочитать про задание', text: 'Вы можете сохранить карточку в избранное или намекнуть о свидании, а если опустить шторку с описанием вниз, то можно рассмотреть карточку со всех сторон!' },
];

export default function Onboarding({ ctx, route, onClose }: { ctx: AppCtx; route: Route; onClose: () => void }) {
  const [i, setI] = useState(0);
  const step = STEPS[i];
  const last = i === STEPS.length - 1;

  // Ведём на нужный экран и прокручиваем к нужному месту
  useEffect(() => {
    if (step.key === 'idea') { if (route.name !== 'idea') ctx.go({ name: 'idea', id: IDEAS[0].id }); return; }
    if (route.name !== 'home') ctx.go({ name: 'home' });
  }, [step.key, route.name]);
  useLayoutEffect(() => {
    if (step.key === 'deck') { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    if (step.key !== 'catalog') return;
    const t = window.setTimeout(() => {
      const el = document.querySelector('[data-onb="catalog"]') as HTMLElement | null;
      if (!el) return;
      const phone = document.querySelector('.phone') as HTMLElement | null;
      const z = parseFloat(phone?.style.zoom || '1') || 1;
      const safe = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-top')) || 0;
      window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - (86 + safe) * z, behavior: 'smooth' });
    }, 60);
    return () => window.clearTimeout(t);
  }, [step.key, route.name]);

  const finish = () => { onClose(); ctx.go({ name: 'home' }); };
  const next = () => (last ? finish() : setI(i + 1));

  // Без aria-modal: иначе общий замок прокрутки зафиксирует страницу, а нам нужно самим прокрутить её к каталогу
  return (
    <div className="tour" role="dialog" aria-label="Обучение">
      <div className="tour-dim" />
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
