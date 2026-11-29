/* Вводные экраны при первом запуске (макет онбординга, 5 экранов).
   Иллюстрации собраны из картинок карточек и живых элементов и оживают при каждом показе экрана:
   карточки вылетают веером, падают в конверт, маршрут прокладывается по карте. */
import { useEffect, useRef, useState, type CSSProperties, type ReactElement, type ReactNode } from 'react';
import type { AppCtx } from './App';
import { IconBack, IconHeart } from './ui';

/** Сцена нарисована в координатах макета: ширина 390, верх шторки на 518 */
const STAGE_H = 518;
const SHEET_H = 327;

type Anim = {
  /** откуда прилетает: сдвиг, поворот, масштаб, прозрачность */
  fx?: number; fy?: number; fr?: number; fs?: number; fo?: number;
  /** задержка и длительность, с */
  d?: number; t?: number;
};

/** Элемент сцены: прямоугольник с центром (x, y), поворотом r и анимацией появления */
function Item({ x, y, w, h, r = 0, z, a = {}, className = '', children, style }: {
  x: number; y: number; w: number; h?: number; r?: number; z?: number; a?: Anim; className?: string; children?: ReactNode; style?: CSSProperties;
}) {
  const vars = {
    '--r': `${r}deg`,
    '--fx': `${a.fx ?? 0}px`, '--fy': `${a.fy ?? 0}px`, '--fr': `${a.fr ?? r}deg`, '--fs': a.fs ?? 1, '--fo': a.fo ?? 0,
    '--d': `${a.d ?? 0}s`, '--t': `${a.t ?? 0.8}s`,
  } as CSSProperties;
  return (
    <div className={`ia ${className}`} style={{ left: x - w / 2, top: h ? y - h / 2 : y, width: w, height: h, zIndex: z, ...vars, ...style }}>
      {children}
    </div>
  );
}

/** Карточки из макета онбординга (PNG с прозрачными краями) */
const CARD = {
  yellow: { src: './intro/card-yellow.png', ratio: 356 / 491 },
  blue: { src: './intro/card-blue.png', ratio: 356 / 491 },
  pink: { src: './intro/card-pink.png', ratio: 356 / 491 },
  pinkBig: { src: './intro/card-pink-big.png', ratio: 518 / 790 },
};
function Card({ kind, x, y, w, r, z, a }: { kind: keyof typeof CARD; x: number; y: number; w: number; r: number; z?: number; a: Anim }) {
  const c = CARD[kind];
  const h = Math.round(w / c.ratio);
  return (
    <Item x={x} y={y} w={w} h={h} r={r} z={z} a={a} className="ia-card">
      <img src={c.src} alt="" width={w} height={h} draggable={false} />
    </Item>
  );
}

/** Пустая карточка цвета категории — задний план колоды */
const Blank = ({ color, x, y, w, h, r, a }: { color: string; x: number; y: number; w: number; h: number; r: number; a: Anim }) => (
  <Item x={x} y={y} w={w} h={h} r={r} a={a} className="ia-blank" style={{ background: color }} />
);

const Heart = ({ x, y, a }: { x: number; y: number; a: Anim }) => (
  <Item x={x} y={y} w={48} h={48} z={6} a={{ fs: 0, fo: 0, t: 0.5, ...a }} className="ia-heart ia-pop"><IconHeart filled /></Item>
);

/* 1. Колода: розовая карточка выезжает снизу, две задние раскрываются веером */
const ArtDeck = () => (
  <>
    <Blank color="#A5C0EC" x={242} y={362} w={262} h={384} r={8} a={{ fx: -54, fy: 6, fr: -3, fo: 1, d: 0.45, t: 0.9 }} />
    <Blank color="#AEB3E6" x={138} y={418} w={236} h={350} r={-9} a={{ fx: 50, fy: -40, fr: -3, fo: 1, d: 0.45, t: 0.9 }} />
    <Card kind="pinkBig" x={188} y={358} w={255} r={-3} z={2} a={{ fy: 360, fr: 6, t: 0.75 }} />
  </>
);

/* 2. Новые карточки: вылетают по одной с разных сторон, следом сердечки */
const ArtWeekly = () => (
  <>
    <Card kind="pink" x={136} y={232} w={180} r={-5} a={{ fx: -260, fy: -60, fr: -30, d: 0.05 }} />
    <Heart x={226} y={124} a={{ d: 1.0 }} />
    <Card kind="blue" x={276} y={312} w={186} r={10} z={2} a={{ fx: 260, fy: 20, fr: 35, d: 0.3 }} />
    <Card kind="yellow" x={166} y={452} w={202} r={-8} z={3} a={{ fy: 380, fr: 12, d: 0.55 }} />
    <Heart x={46} y={350} a={{ d: 1.25 }} />
  </>
);

/* 3. Намёк: конверт выезжает снизу, карточки падают в него сверху */
const ArtHint = () => (
  <>
    <Item x={201} y={468} w={348} h={200} r={-2} a={{ fy: 140, t: 0.6 }} className="env-back" />
    <Card kind="pink" x={292} y={330} w={168} r={7} z={2} a={{ fy: -460, fr: -8, fo: 1, d: 0.45, t: 0.9 }} />
    <Card kind="yellow" x={160} y={310} w={218} r={-8} z={3} a={{ fy: -520, fr: 10, fo: 1, d: 0.7, t: 0.9 }} />
    <Item x={201} y={484} w={356} h={200} r={-1.5} z={4} a={{ fy: 140, t: 0.6 }} className="env-front">
      <svg viewBox="0 0 356 200" aria-hidden="true"><path d="M30 200 L168 40 Q178 30 188 40 L326 200 Z" fill="#D2E1F9" /></svg>
    </Item>
  </>
);

/* 4. Маршрут: карта из макета (пунктир с неё стёрт), маршрут прокладывается заново от точки к точке,
   точки вспыхивают, когда линия до них доходит. Координаты — в пикселях картинки 368×478 */
/** Отрезки маршрута по порядку: путь, задержка и длительность прорисовки, с */
const LEGS: { d: string; at: number; t: number }[] = [
  { d: 'M120 188 L140 193 L155 199 L164 209 L168 219 L160 227 L146 233 L130 240', at: 0.6, t: 0.7 },
  { d: 'M138 252 L139 268 L144 284 L145 302 L150 316 L160 321 L175 314 L188 306', at: 1.4, t: 0.8 },
  { d: 'M226 116 L240 124 L256 127 L268 138 L281 151 L289 163 L281 174 L268 184 L255 194 L247 204 L252 214 L262 223 L268 238', at: 2.3, t: 1.1 },
];
/** Точки маршрута: вспыхивают, когда до них доходит линия */
const PINS: { x: number; y: number; at: number }[] = [
  { x: 125, y: 238, at: 1.3 },
  { x: 195, y: 302, at: 2.2 },
  { x: 220, y: 107, at: 2.3 },
  { x: 278, y: 245, at: 3.4 },
];
const ArtRoute = () => (
  <Item x={11 + 184} y={98 + 239} w={368} h={478} a={{ fy: 50, fs: 0.95, t: 0.6 }} className="ia-routemap">
    <img src="./intro/route-map.webp" alt="" width={368} height={478} draggable={false} />
    <svg className="ia-route" viewBox="0 0 368 478" aria-hidden="true">
      {LEGS.map((l, k) => (
        <g key={k}>
          <mask id={`intro-leg-${k}`} maskUnits="userSpaceOnUse">
            <path d={l.d} pathLength={1} className="route-reveal" style={{ animationDelay: `${l.at}s`, animationDuration: `${l.t}s` }} />
          </mask>
          <path d={l.d} mask={`url(#intro-leg-${k})`} className="route-dash" />
        </g>
      ))}
    </svg>
    {PINS.map((p) => (
      <span key={p.x} className="ia-pulse" style={{ left: p.x, top: p.y, animationDelay: `${p.at}s` }} />
    ))}
  </Item>
);

/* 5. Пара: два круга съезжаются, между ними бьётся сердце */
const ArtPair = ({ ctx }: { ctx: AppCtx }) => (
  <>
    <Item x={117} y={335} w={137} h={137} a={{ fx: -200, t: 0.8 }} className="ia-ava">
      {ctx.profile.avatar && <img src={ctx.profile.avatar} alt="" />}
    </Item>
    <Item x={273} y={252} w={137} h={137} a={{ fx: 200, t: 0.8, d: 0.1 }} className="ia-ava" />
    <Item x={195} y={295} w={64} h={64} z={3} a={{ fs: 0, d: 0.75, t: 0.5 }} className="ia-pair-heart ia-pop"><IconHeart filled /></Item>
  </>
);

interface Slide { key: string; title: string; text: string; art: (ctx: AppCtx) => ReactElement }
const SLIDES: Slide[] = [
  { key: 'deck', title: 'Хватит спорить, куда пойти на свидание, мы уже всё придумали!', text: 'To Date — колода идей для свиданий в Петербурге: ужины, прогулки, вечера дома и места, где вы ещё не были.', art: () => <ArtDeck /> },
  { key: 'weekly', title: 'Каждый понедельник — новые карточки с идеями и маршруты по городу', text: 'Листайте колоду и сохраняйте понравившиеся идеи сердечком — они останутся в избранном.', art: () => <ArtWeekly /> },
  { key: 'routes', title: 'Мы продумали маршруты, чтобы вы не думали, куда пойти', text: 'Готовые прогулки по районам: точки на карте, фото мест и всё, что стоит успеть по пути.', art: () => <ArtRoute /> },
  { key: 'hint', title: 'Выбери идею и намекни, как хочешь провести следующий вечер', text: 'Партнёру придёт намёк, а к нему можно добавить секретное задание — его увидит только он.', art: () => <ArtHint /> },
  { key: 'pair', title: 'Позовите вашу половинку, чтобы быстро делиться идеями и намекать', text: 'Пригласите партнёра в Telegram — это займёт полминуты, и ваши аккаунты свяжутся.', art: (ctx) => <ArtPair ctx={ctx} /> },
];

export default function Intro({ ctx, onDone, onInvite }: { ctx: AppCtx; onDone: () => void; onInvite: () => void }) {
  const [i, setI] = useState(0);
  // счётчик показов: при каждом заходе на экран анимация проигрывается заново
  const [run, setRun] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  // Сцена 390×518 стоит на верхнем крае шторки; если места по высоте меньше — уменьшаем её целиком
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const fit = () => {
      const el = track.current;
      if (el) setScale(Math.min(1, Math.max(0.55, (el.clientHeight - SHEET_H + 8) / STAGE_H)));
    };
    fit();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
    if (ro && track.current) ro.observe(track.current);
    return () => ro?.disconnect();
  }, []);
  const goTo = (n: number) => {
    const el = track.current;
    if (el) el.scrollTo({ left: el.clientWidth * n, behavior: 'smooth' });
  };
  const onScroll = () => {
    const el = track.current;
    if (!el) return;
    const n = Math.round(el.scrollLeft / el.clientWidth);
    if (n !== i) { setI(n); setRun((r) => r + 1); }
  };
  return (
    <div className="intro" role="dialog" aria-modal="true" aria-label="Знакомство с To Date">
      <div className="intro-track" ref={track} onScroll={onScroll} data-no-sheet-swipe>
        {SLIDES.map((s, n) => {
          const last = n === SLIDES.length - 1;
          return (
            <section key={s.key} className="intro-slide" aria-label={s.title}>
              <div className="intro-art" aria-hidden="true">
                <div key={n === i ? `on-${run}` : 'off'} className={`intro-stage${n === i ? ' on' : ''}`} style={{ transform: `scale(${scale})` }}>{s.art(ctx)}</div>
              </div>
              <div className="intro-sheet">
                <div className="intro-dots" aria-hidden="true">
                  {SLIDES.map((d, k) => <span key={d.key} className={k === n ? 'on' : ''} />)}
                </div>
                <h2 className="intro-title">{s.title}</h2>
                <p className="intro-text">{s.text}</p>
                {last ? (
                  <div className="intro-actions">
                    <button className="btn-primary" onClick={onInvite}>Пригласить</button>
                    <button className="btn-ghost" onClick={onDone}>Позже</button>
                  </div>
                ) : (
                  <button className="btn-primary intro-next" onClick={() => goTo(n + 1)}>Дальше</button>
                )}
              </div>
            </section>
          );
        })}
      </div>
      <div className="intro-top">
        {i > 0 ? <button className="intro-back" onClick={() => goTo(i - 1)} aria-label="Назад"><IconBack /></button> : <span />}
        <button className="intro-skip" onClick={onDone}>Пропустить</button>
      </div>
    </div>
  );
}
