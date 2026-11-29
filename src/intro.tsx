/* Вводные экраны при первом запуске (макет онбординга, 5 экранов).
   Иллюстрации собраны из картинок карточек и живых элементов и оживают при каждом показе экрана:
   карточки вылетают веером, падают в конверт, маршрут прокладывается по карте. */
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactElement, type ReactNode } from 'react';
import type { AppCtx } from './App';
import { IconBack, IconHeart } from './ui';

/** Сцена нарисована в координатах макета: ширина 390, верх шторки на 518 */
const STAGE_H = 518;
/** Сколько показываем экран, прежде чем перелистнуть сам (совпадает с dotFill в CSS) */
const AUTO_MS = 5000;
const SHEET_H = 327;

type Anim = {
  /** откуда прилетает: сдвиг, поворот, масштаб, прозрачность */
  fx?: number; fy?: number; fr?: number; fs?: number; fo?: number;
  /** задержка и длительность, с */
  d?: number; t?: number;
};

/** Идёт ли сейчас показ экрана: при каждом заходе на экран анимации проигрываются заново */
const Play = createContext(false);
const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const EASE = 'cubic-bezier(.2, .85, .25, 1.06)';
const EASE_POP = 'cubic-bezier(.3, 1.6, .5, 1)';

/** Запускает анимацию элемента через Web Animations API: конкретные значения transform/opacity
    браузер считает на видеокарте, без перерисовки страницы на каждом кадре */
function usePlay(ref: React.RefObject<Element | null>, make: (el: Element) => Animation[] | Animation | undefined) {
  const play = useContext(Play);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!play || !el || reduced() || typeof el.animate !== 'function') return;
    const list = ([] as (Animation | undefined)[]).concat(make(el)).filter(Boolean) as Animation[];
    return () => list.forEach((x) => x.cancel());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play]);
}

/** Элемент сцены: прямоугольник с центром (x, y), поворотом r и анимацией появления */
function Item({ x, y, w, h, r = 0, z, a = {}, pop = false, className = '', children, style }: {
  x: number; y: number; w: number; h?: number; r?: number; z?: number; a?: Anim; pop?: boolean; className?: string; children?: ReactNode; style?: CSSProperties;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const to = `translate(0px, 0px) rotate(${r}deg) scale(1)`;
  usePlay(ref, (el) => {
    const delay = (a.d ?? 0) * 1000; const dur = (a.t ?? 0.8) * 1000;
    const from = `translate(${a.fx ?? 0}px, ${a.fy ?? 0}px) rotate(${a.fr ?? r}deg) scale(${a.fs ?? 1})`;
    return [
      el.animate([{ transform: from }, { transform: to }], { duration: dur, delay, easing: pop ? EASE_POP : EASE, fill: 'both' }),
      el.animate([{ opacity: a.fo ?? 0 }, { opacity: 1 }], { duration: dur * 0.45, delay, easing: 'linear', fill: 'both' }),
    ];
  });
  return (
    <div ref={ref} className={`ia ${className}`} style={{ left: x - w / 2, top: h ? y - h / 2 : y, width: w, height: h, zIndex: z, transform: to, ...style }}>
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
      <img src={c.src} alt="" width={w} height={h} decoding="async" draggable={false} />
    </Item>
  );
}

/** Пустая карточка цвета категории — задний план колоды */
const Blank = ({ color, x, y, w, h, r, a }: { color: string; x: number; y: number; w: number; h: number; r: number; a: Anim }) => (
  <Item x={x} y={y} w={w} h={h} r={r} a={a} className="ia-blank" style={{ background: color }} />
);

const Heart = ({ x, y, a }: { x: number; y: number; a: Anim }) => (
  <Item x={x} y={y} w={48} h={48} z={6} a={{ fs: 0, fo: 0, t: 0.5, ...a }} pop className="ia-heart"><IconHeart filled /></Item>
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

/* 3. Намёк: конверт выезжает снизу, карточки падают в него сверху.
   Геометрия снята с макета: конверт наклонён на −4°, за карточками видна задняя стенка с открытым клапаном */
const ArtHint = () => (
  <>
    <Item x={195} y={259} w={390} h={518} a={{ fy: 140, t: 0.6 }} className="env-back">
      <svg viewBox="0 0 390 518" aria-hidden="true">
        <path d="M30 400 L186 258 Q197 248 208 256 L366 372 L372 518 L34 518 Z" fill="#E2EBF7" />
      </svg>
    </Item>
    <Card kind="pink" x={246} y={319} w={180} r={3} z={2} a={{ fy: -460, fr: -8, fo: 1, d: 0.45, t: 0.9 }} />
    <Card kind="yellow" x={158} y={310} w={205} r={-10} z={3} a={{ fy: -520, fr: 10, fo: 1, d: 0.7, t: 0.9 }} />
    <Item x={203} y={485} w={348} h={200} r={-4} z={4} a={{ fy: 140, t: 0.6 }} className="env-front">
      <svg viewBox="0 0 348 200" preserveAspectRatio="none" aria-hidden="true">
        <path d="M-12 200 L164 26 Q174 16 184 26 L360 200 Z" fill="#D3E1F8" />
      </svg>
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
/** Отрезок маршрута в маске: линия «прорисовывается» от начала к концу */
function Leg({ d, at, t }: { d: string; at: number; t: number }) {
  const ref = useRef<SVGPathElement>(null);
  usePlay(ref, (el) => el.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: t * 1000, delay: at * 1000, easing: 'linear', fill: 'both' }));
  return <path ref={ref} d={d} pathLength={1} className="route-reveal" />;
}
/** Кольцо, которое расходится от точки, когда до неё дошла линия */
function Pulse({ x, y, at }: { x: number; y: number; at: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  usePlay(ref, (el) => el.animate(
    [{ opacity: 0.9, transform: 'scale(.8)' }, { opacity: 0, transform: 'scale(2)' }],
    { duration: 900, delay: at * 1000, easing: 'ease-out', fill: 'both' },
  ));
  return <span ref={ref} className="ia-pulse" style={{ left: x, top: y }} />;
}
const ArtRoute = () => (
  <Item x={11 + 184} y={98 + 239} w={368} h={478} a={{ fy: 50, fs: 0.95, t: 0.6 }} className="ia-routemap">
    <img src="./intro/route-map.webp" alt="" width={368} height={478} decoding="async" draggable={false} />
    <svg className="ia-route" viewBox="0 0 368 478" aria-hidden="true">
      {LEGS.map((l, k) => (
        <g key={k}>
          <mask id={`intro-leg-${k}`} maskUnits="userSpaceOnUse">
            <Leg d={l.d} at={l.at} t={l.t} />
          </mask>
          <path d={l.d} mask={`url(#intro-leg-${k})`} className="route-dash" />
        </g>
      ))}
    </svg>
    {PINS.map((p) => (
      <Pulse key={p.x} x={p.x} y={p.y} at={p.at} />
    ))}
  </Item>
);

/* 5. Пара: два круга съезжаются, между ними бьётся сердце */
const ArtPair = ({ ctx }: { ctx: AppCtx }) => (
  <>
    <Item x={117} y={335} w={137} h={137} a={{ fx: -200, t: 0.8 }} className="ia-ava">
      {ctx.profile.avatar && <img src={ctx.profile.avatar} alt="" />}
    </Item>
    <Item x={273} y={252} w={137} h={137} a={{ fx: 200, t: 0.8, d: 0.1 }} className="ia-ava partner">
      <img src="./intro/partner.png" alt="" width={137} height={137} decoding="async" />
    </Item>
    <Item x={195} y={295} w={64} h={64} z={3} a={{ fs: 0, d: 0.75, t: 0.5 }} pop className="ia-pair-heart"><IconHeart filled /></Item>
  </>
);

/* 0. Приветствие: веер из трёх карточек раскрывается, впереди — фото из Telegram с сердечком */
const ArtHello = ({ ctx }: { ctx: AppCtx }) => (
  <>
    <Card kind="pink" x={112} y={300} w={170} r={-16} a={{ fx: 84, fy: 30, fr: 0, fo: 1, d: 0.25, t: 0.9 }} />
    <Card kind="blue" x={278} y={300} w={170} r={16} a={{ fx: -84, fy: 30, fr: 0, fo: 1, d: 0.25, t: 0.9 }} />
    <Card kind="yellow" x={195} y={268} w={180} r={-2} z={2} a={{ fy: 300, fr: 8, t: 0.7 }} />
    <Item x={195} y={430} w={120} h={120} z={3} a={{ fs: 0.4, d: 0.7, t: 0.6 }} pop className="ia-ava hello-ava">
      {ctx.profile.avatar ? <img src={ctx.profile.avatar} alt="" /> : <span>{(ctx.profile.name || 'Я').charAt(0).toUpperCase()}</span>}
    </Item>
    <Item x={243} y={472} w={46} h={46} z={4} a={{ fs: 0, d: 1.05, t: 0.5 }} pop className="ia-heart"><IconHeart filled /></Item>
  </>
);

const PRELOAD = [...Object.values(CARD).map((c) => c.src), './intro/route-map.webp', './intro/partner.png'];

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
  // Приветствие при первом запуске: пока оно на экране, слайды стоят и не листаются
  const [hello, setHello] = useState(true);
  const name = (ctx.profile.name || '').trim().split(/\s+/)[0];
  const track = useRef<HTMLDivElement>(null);
  // Картинки всех экранов качаем и декодируем заранее, чтобы на первом показе анимация не дёргалась
  useEffect(() => {
    for (const src of PRELOAD) { const im = new Image(); im.src = src; im.decode?.().catch(() => {}); }
  }, []);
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
  // Экран сам перелистывается через AUTO_MS, синхронно с заполнением полоски; на последнем стоим
  useEffect(() => {
    if (hello || i >= SLIDES.length - 1) return;
    const t = window.setTimeout(() => goTo(i + 1), AUTO_MS);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, hello]);
  const goTo = (n: number) => {
    const el = track.current;
    if (el) el.scrollTo({ left: el.clientWidth * n, behavior: 'smooth' });
  };
  const onScroll = () => {
    const el = track.current;
    if (!el) return;
    const n = Math.round(el.scrollLeft / el.clientWidth);
    if (n !== i) setI(n);
  };
  return (
    <div className="intro" role="dialog" aria-modal="true" aria-label="Знакомство с To Date">
      <div className="intro-track" ref={track} onScroll={onScroll} data-no-sheet-swipe>
        {SLIDES.map((s, n) => {
          const last = n === SLIDES.length - 1;
          return (
            <section key={s.key} className="intro-slide" aria-label={s.title}>
              <div className="intro-art" aria-hidden="true">
                <div className={`intro-stage${n === i && !hello ? ' on' : ''}`} style={{ transform: `scale(${scale})` }}>
                  <Play.Provider value={n === i && !hello}>{s.art(ctx)}</Play.Provider>
                </div>
              </div>
              <div className="intro-sheet">
                <div className="intro-dots" aria-hidden="true">
                  {SLIDES.map((d, k) => (
                    <span key={d.key} className={k === n ? (last ? 'on full' : 'on') : ''}>{k === n && n === i && !hello && <i />}</span>
                  ))}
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
      {hello && (
        <section className="intro-slide intro-hello" aria-label="Приветствие">
          <div className="intro-art" aria-hidden="true">
            <div className="intro-stage on" style={{ transform: `scale(${scale})` }}>
              <Play.Provider value><ArtHello ctx={ctx} /></Play.Provider>
            </div>
          </div>
          <div className="intro-sheet">
            <h2 className="intro-title" style={{ marginTop: 0 }}>{name ? `Привет, ${name}!` : 'Привет!'}</h2>
            <p className="intro-text">
              Добро пожаловать в To Date — картотеку свиданий для пар в Петербурге. Здесь идеи на каждый вечер, готовые маршруты по городу и намёки, которыми можно делиться с половинкой. Покажем за минуту, как всё устроено.
            </p>
            <button className="btn-primary intro-next" onClick={() => setHello(false)}>Начать</button>
          </div>
        </section>
      )}
      <div className="intro-top">
        {i > 0 && !hello ? <button className="intro-back" onClick={() => goTo(i - 1)} aria-label="Назад"><IconBack /></button> : <span />}
        <button className="intro-skip" onClick={onDone}>Пропустить</button>
      </div>
    </div>
  );
}
