export type Category = 'дома' | 'еда' | 'отдых' | 'релакс';

export interface Idea {
  id: string;
  title: string;
  category: Category;
  duration: string;
  price: string;
  metro?: string;
  description?: string;
  secret?: string; // секретный бонус — узнаёт только получатель письма
  place?: string; // название места (демо, правится в админке)
  address?: string; // адрес места (демо, правится в админке)
  shape: 'sun' | 'bottle' | 'pear' | 'leaves';
  /** Имя файла в public/cards без расширения. Если задано — карточка целиком картинка (WebP, углы уже скруглены) */
  image?: string;
  /** Миниатюра для плитки в картотеке (public/cards/<имя>.webp, 162×200). Без неё плитка рисуется из цвета категории */
  thumb?: string;
}

/** Путь к картинке карточки. Относительный, чтобы работало и на корне домена, и в подпапке */
/* Картинки, загруженные в админке, лежат прямо в данных как data:image. Другие data: (например SVG) не принимаем. */
const SAFE_DATA = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
export const isDataImg = (name: string) => name.startsWith('data:');
const safe = (name: string, make: () => string) => (isDataImg(name) ? (SAFE_DATA.test(name) ? name : '') : make());
export const cardSrc = (name: string) => safe(name, () => `./cards/${name}.webp`);
export const placeSrc = (name: string) => safe(name, () => `./places/${name}.webp`);
export const placeThumb = (name: string) => safe(name, () => `./places/${name}-s.webp`);
export const eventSrc = (name: string) => safe(name, () => `./events/${name}.webp`);

/** Строка приглашения: заголовок карточки уже написан как предложение, поэтому выводим его как есть */
export const inviteLine = (i: Idea) => i.title;

/** Заголовок карточки: не длиннее трёх строк в шторке идеи. Админка не даст сохранить длиннее */
export const TITLE_MAX = 60;
/** Описание обязательно: короче этого админка не сохранит */
export const DESC_MIN = 80;

/* Названия категорий — как в макете. Ключи внутренние, в интерфейсе везде показываем label */
export const CATEGORIES: { key: Category; label: string }[] = [
  { key: 'дома', label: 'Остаёмся дома' },
  { key: 'еда', label: 'Еда' },
  { key: 'отдых', label: 'Активный отдых' },
  { key: 'релакс', label: 'Релакс' },
];
export const categoryLabel = (c: Category) => CATEGORIES.find((x) => x.key === c)?.label ?? c;

/* Обратная сторона карточки («рубашка») по категории */
export const COVERS: Record<Category, string> = {
  'дома': 'cover-home', 'еда': 'cover-food', 'отдых': 'cover-active', 'релакс': 'cover-relax',
};

/* Сколько закрытых плиток показываем после открытых карточек («пока не открыто») */
export const LOCKED_SLOTS = 2;

export const IDEAS: Idea[] = [
  {
    id: 'plump-coffee',
    title: 'Интерьер как из Пинтерест и фильтр-шарлотка в Plump Coffee',
    category: 'еда',
    duration: 'от 1 часа',
    price: 'от 600 ₽',
    place: 'Plump Coffee',
    description:
      'Уютная кофейня, где хочется фотографировать каждый угол. Возьмите фильтр-кофе и шарлотку на двоих, сядьте у окна и сделайте друг другу по одному портрету в духе Пинтерест. Лучший кадр — на обои телефона до следующего свидания.',
    shape: 'pear',
    image: 'plump-coffee',
    thumb: 'plump-coffee-s',
  },
  {
    id: 'geocaching',
    title: 'Попробуйте геокэшинг',
    category: 'отдых',
    duration: 'от 1 часа',
    price: 'бесплатно',
    description:
      'Геокэшинг — поиск тайников по координатам, которые спрятали другие игроки. Выберите тайник недалеко от дома, возьмите телефон и маленький сувенир на обмен. Найдите тайник, оставьте запись в блокноте внутри и спрячьте всё обратно так, чтобы не заметили прохожие.',
    shape: 'sun',
    image: 'geocaching',
    thumb: 'geocaching-s',
  },
  {
    id: 'naedine',
    title: 'Фотосессия без фотографа в студии «Наедине»',
    category: 'релакс',
    duration: 'от 1 часа',
    price: 'от 3000 ₽',
    place: 'Фотостудия «Наедине»',
    description:
      'В студии вы снимаете себя сами, без посторонних в кадре и за кадром. Возьмите вещи, в которых вам уютно, и заранее придумайте три кадра: как вы познакомились, ваше первое свидание и как вы видите себя через десять лет. Четвёртый кадр придумайте по ходу.',
    shape: 'leaves',
    image: 'naedine',
    thumb: 'naedine-s',
  },
  {
    id: 'artist-evening',
    title: 'Устройте вечер одного художника',
    category: 'дома',
    duration: 'от 2 часов',
    price: 'от 600 ₽',
    description:
      'Возьмите холсты и краски, выберите художника, который нравится вам обоим, и одну его картину. Каждый пишет свою версию: меняйте предметы, контекст и сюжет, будьте смелыми. В конце устройте вернисаж из двух работ и придумайте им названия.',
    shape: 'leaves',
    image: 'artist-evening',
    thumb: 'artist-evening-s',
  },
  {
    id: 'kaiju',
    title: 'Эстетика корейского киберпанка в старинном особняке — Kaiju',
    category: 'еда',
    duration: 'от 1,5 часа',
    price: 'от 1500 ₽',
    place: 'Kaiju',
    description:
      'Что общего между неоновым корейским киберпанком и старинным особняком? Узнайте в Kaiju. Закажите сеты на двоих и попробуйте всё вслепую: один выбирает, другой угадывает, что в тарелке. Кто угадал больше, выбирает десерт.',
    shape: 'pear',
    image: 'kaiju',
    thumb: 'kaiju-s',
  },
  {
    id: 'molot-vedm',
    title: 'Вызовите духов леса в баре «Молот ведьм»',
    category: 'еда',
    duration: 'от 1,5 часа',
    price: 'от 1500 ₽',
    place: 'Бар «Молот ведьм»',
    description:
      'Мистический бар, где коктейли выбирают по колоде, как карты таро. Вытяните по карте друг для друга и не подглядывайте в меню. Пока ждёте напитки, придумайте, какое предсказание на ваш вечер прячется в каждой карте.',
    shape: 'bottle',
    image: 'molot-vedm',
    thumb: 'molot-vedm-s',
  },
  {
    id: 'out-cinema',
    title: 'Ощутите эстетику плёнки в Out Cinema',
    category: 'релакс',
    duration: 'от 2 часов',
    price: 'от 500 ₽',
    place: 'Out Cinema',
    description:
      'В Out Cinema почти каждый день показывают авторское кино. Загляните туда в удобное время и выберите фильм, о котором ни один из вас ничего не знает. После сеанса прогуляйтесь и расскажите друг другу, какой кадр запомнился больше всего и почему.',
    shape: 'leaves',
    image: 'out-cinema',
    thumb: 'out-cinema-s',
  },
  {
    id: 'igrik-yoga',
    title: 'Сходите на винную йогу от бара IGRIK',
    category: 'релакс',
    duration: 'от 1,5 часа',
    price: 'от 1500 ₽',
    place: 'Бар IGRIK',
    description:
      'Йога, после которой не нужно спешить домой: сначала мягкая практика, потом бокал вина. Встаньте на коврики рядом, попробуйте парные асаны и не бойтесь смеяться, если что-то не получится. После занятия обсудите, какую позу повторите дома.',
    shape: 'bottle',
    image: 'igrik-yoga',
    thumb: 'igrik-yoga-s',
  },
  {
    id: 'bor-812',
    title: 'Отдохните в загородном отеле с банями «Бор 812»',
    category: 'отдых',
    duration: 'от 1 дня',
    price: 'от 10000 ₽',
    place: 'Загородный отель «Бор 812»',
    description:
      'Выберитесь за город на выходные: сосны, бани и никакой суеты. Забронируйте баню на вечер, возьмите любимый чай и выключите уведомления. Утром прогуляйтесь по лесу и составьте список того, что хотите успеть вместе до следующего лета.',
    shape: 'leaves',
    image: 'bor-812',
    thumb: 'bor-812-s',
  },
  {
    id: 'dvor-kultury',
    title: 'Рейв в «Дворе культуры»: в пятницу и субботу',
    category: 'отдых',
    duration: 'от 3 часов',
    price: 'от 1000 ₽',
    place: '«Двор культуры»',
    description:
      'В душе вы гангстеры? Залетайте в пятницу или субботу на рейв в «Двор культуры». Возьмите любимые цепи с кепкой и договоритесь заранее о секретном жесте, которым позовёте друг друга танцевать или домой.',
    shape: 'sun',
    image: 'dvor-kultury',
    thumb: 'dvor-kultury-s',
  },
  {
    id: 'podcast',
    title: 'Запишите спонтанный подкаст-интервью',
    category: 'дома',
    duration: 'от 1 часа',
    price: 'бесплатно',
    description:
      'Включите диктофон на телефоне и по очереди берите друг у друга интервью. Каждый заранее пишет пять вопросов, которые никогда не задавал. Придумайте подкасту название и заставку, а запись сохраните — через год будет интересно переслушать.',
    shape: 'bottle',
    image: 'podcast',
    thumb: 'podcast-s',
  },
  {
    id: 'time-capsule',
    title: 'Тайник капсулы времени',
    category: 'дома',
    duration: 'от 1 часа',
    price: 'от 300 ₽',
    description:
      'Соберите коробку с мелочами, которые важны вам сейчас: билеты, фото, записки, любимую песню на флешке. Напишите друг другу письма, которые откроете только через год. Спрячьте капсулу дома и поставьте в календарь дату, когда её достанете.',
    shape: 'leaves',
    image: 'time-capsule',
    thumb: 'time-capsule-s',
  },
];

export interface RoutePoint {
  title: string;
  text: string;
  /** Координаты точки (ставит админка). Если есть у всех точек маршрута, на карте строится линия */
  lat?: number;
  lng?: number;
  /** Фото места: имя файла в public/places без расширения. Пока фото нет — показывается заглушка */
  photo?: string;
  /** Несколько фото места: имена файлов в public/places без расширения (рядом лежит миниатюра `<имя>-s.webp` для карты) */
  photos?: string[];
}

export interface CityRoute {
  id: string;
  title: string;
  short?: string; // короткое название для карточек, если полное не помещается
  district: string;
  duration: string;
  price: string;
  tags: string[];
  description: string;
  points: RoutePoint[];
  favorite?: boolean;
  hue: number; // оттенок для «фото»
  cover?: string; // обложка маршрута: файл в public/places
}

export const BASE_DISTRICTS = ['Петроградка', 'Васильевский', 'Центральный', 'Коломна'];

export const DISTRICTS: string[] = [...BASE_DISTRICTS];

export const ROUTES: CityRoute[] = [
  {
    id: 'bohemian',
    cover: 'interior',
    title: 'На мне французский для парфюм. Богемный вечер в Питере',
    short: 'Богемный вечер в Питере',
    district: 'Центральный',
    duration: '3 часа',
    price: 'от 600 ₽',
    tags: ['Пешком', 'Плохая погода'],
    description:
      'Маршрут для вечера, когда хочется Парижа, но билетов нет. Три точки вокруг Невского: кофе, духи и джаз.',
    points: [
      { photos: ['schastye-1', 'schastye-2'], title: 'Начинаем наш маршрут взяв кофе в «Счастье»', text: 'Кофейня с видом на Исаакий: берите фильтр и место у окна на втором этаже.' },
      { photos: ['street', 'table'], title: 'Парфюмерный уголок на Большой Конюшенной', text: 'Затестируйте друг на друге три аромата и выберите «запах этого вечера».' },
      { photos: ['interior'], title: 'Финал — джаз в подвале на Мойке', text: 'Камерный бар с живой музыкой по выходным, столики лучше бронировать до 18:00.' },
    ],
    favorite: true,
    hue: 20,
  },
  {
    id: 'american-vibe',
    cover: 'underpass',
    title: 'American vibe в Петербурге',
    district: 'Петроградка',
    duration: '2,5 часа',
    price: 'от 600 ₽',
    tags: ['Пешком'],
    description:
      'Нью-Йорк на минималках: кирпичные лофты, смузи-боулы и кино на крыше. Маршрут для тех, кто скучает по большому городу.',
    points: [
      { photos: ['underpass'], title: 'Лофт-квартал у Кронверкского', text: 'Кирпичные фасады и огненные лестницы — лучший фон для совместных фото.' },
      { photos: ['interior', 'table'], title: 'Дайнер с молочными коктейлями', text: 'Чизбургеры, клетчатые скатерти и джукбокс в углу.' },
      { photos: ['teapot'], title: 'Кинопоказ под открытым небом', text: 'Летние показы на крыше: пледы выдают у входа, берите два.' },
    ],
    favorite: true,
    hue: 350,
  },
  {
    id: 'kolomna',
    cover: 'bridge',
    title: 'Коломна: театр, вода и семь мостиков',
    district: 'Коломна',
    duration: '2 часа',
    price: 'от 0 ₽',
    tags: ['Пешком', 'Бесплатно'],
    description:
      'Самый «питерский» район: тихие набережные, дворы-колодцы и мостики через Крюков канал. Бюджет — по желанию.',
    points: [
      { photos: ['bridge'], title: 'Мост Поцелуев', text: 'Классика: поцелуй на мосту «на вечность». Дальше — вдоль воды к Новой Голландии.' },
      { photos: ['street'], title: 'Двор у Мариинского театра', text: 'Загляните в афиши: иногда бывают льготные билеты на дневные спектакли.' },
      { photos: ['table', 'teapot'], title: 'Пироговый дворик на Декабристов', text: 'Пироги с капустой и чай из самовара — финал в лучших традициях.' },
    ],
    hue: 200,
  },
  {
    id: 'vasilevsky',
    cover: 'isaac-table',
    title: 'Васильевский: стрелка, львы и закат над Невой',
    district: 'Васильевский',
    duration: '2 часа',
    price: 'от 300 ₽',
    tags: ['Пешком'],
    description:
      'От Леонтьевского мысли до стрелки: львы, ростральные колонны и самый широкий закат в городе.',
    points: [
      { photos: ['bridge'], title: 'Египетские львы на набережной', text: 'Легенда: потрите льву лапу — и неделя будет доброй.' },
      { photos: ['isaac-table'], title: 'Стрелка Васильевского острова', text: 'Лучшая точка на закат: приходите за 40 минут до солнца.' },
      { photos: ['teapot'], title: 'Мороженое на 6-й линии', text: 'Финишная точка — пломбир в вафельном стакане, как в детстве.' },
    ],
    hue: 260,
  },
];

export type EventCategory = 'музыка' | 'кино' | 'выставки' | 'лекции' | 'еда' | 'игры';
export const EVENT_CATEGORIES: { key: EventCategory; label: string }[] = [
  { key: 'музыка', label: 'Музыка' },
  { key: 'кино', label: 'Кино' },
  { key: 'выставки', label: 'Выставки' },
  { key: 'лекции', label: 'Лекции' },
  { key: 'еда', label: 'Еда и маркеты' },
  { key: 'игры', label: 'Игры и мастер-классы' },
];

export interface CityEvent {
  id: string;
  title: string;
  dayOffset: number; // день недели: 0 — понедельник, 6 — воскресенье
  time: string;
  price: string;
  place: string;
  category: EventCategory;
  description: string;
  hue: number;
  pick?: boolean; // «Выбор To Date»
  link?: string; // страница партнёра: сайт, телеграм-канал, афиша
  photo?: string; // файл в public/events
  sponsored?: boolean; // рекламное размещение партнёра (по закону нужна пометка «Реклама»)
  /** Точная дата ГГГГ-ММ-ДД (ставит админка). Если задана, день недели считается от неё */
  date?: string;
  advertiser?: string; // рекламодатель для пометки «Реклама»
  erid?: string; // токен рекламы из ОРД
}

// Дни привязаны к неделе, поэтому афиша не устаревает; тексты и места — демо
export const EVENTS: CityEvent[] = [
  { id: 'candlelight', title: 'Candlelight: саундтреки при свечах', dayOffset: 5, time: '20:00', price: 'от 1 500 ₽', place: 'Капелла', category: 'музыка', pick: true, photo: 'concert',
    description: 'Струнный квартет играет музыку из кино в зале, освещённом тысячей свечей.', hue: 35 },
  { id: 'market', title: 'Маркет локальных брендов «Сезон»', dayOffset: 5, time: '12:00', price: 'бесплатно', place: 'Севкабель Порт', category: 'еда', pick: true, sponsored: true,
    description: 'Керамика, свечи, винтаж и уличная еда. Можно найти подарок «просто так».', hue: 150 },
  { id: 'lecture', title: 'Лекция «Как читать Питер по вывескам»', dayOffset: 2, time: '19:30', price: 'от 500 ₽', place: 'Дом радио', category: 'лекции', pick: true,
    description: 'История города через шрифты, адреса и детали, которые мы не замечаем.', hue: 210 },
  { id: 'degust', title: 'Дегустация северной кухни', dayOffset: 4, time: '19:00', price: 'от 2 500 ₽', place: 'Ресторан «Береста»', category: 'еда',
    description: 'Пять подач из местных продуктов: гольцы, брусника, хлеб на закваске.', hue: 25 },
  { id: 'boardgames', title: 'Ночь настолок для пар', dayOffset: 4, time: '21:00', price: 'от 400 ₽', place: 'Антикафе «Зелёная комната»', category: 'игры',
    description: 'Командные и парные игры, ведущий и неограниченный чай с печеньем.', hue: 90 },
];

export interface Note {
  id: string;
  author: string;
  text: string;
  contact: string;
}

export const NOTES: Note[] = [
  { id: 'n1', author: 'Катя и Марк', text: 'Ведём телеграм-канал о небанальных местах Питера. Загляните, если любите заброшки и крыши.', contact: '@spb_hidden' },
  { id: 'n2', author: 'Антон', text: 'Ищу компанию на утренние пробежки по Елагину. Темп спокойный, кофе после — святое.', contact: '@anton_run' },
  { id: 'n3', author: 'Мастерская «Глина»', text: 'Парные занятия по керамике на Петроградке. За два часа сделаете по кружке — и друг другу.', contact: 'glina.spb' },
];

export const PLANS = [
  { id: 'week', title: 'Неделя', price: '299 ₽', per: 'попробовать', days: 7 },
  { id: 'month', title: 'Месяц', price: '690 ₽', per: '≈ 23 ₽ в день', days: 30 },
  { id: 'quarter', title: '3 месяца', price: '1 590 ₽', per: '≈ 18 ₽ в день', days: 90, best: true },
];
