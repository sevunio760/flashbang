// ===================================================================
//  СКИНЫ, КЕЙСЫ, ИНВЕНТАРЬ, МАГАЗИН, КОНТРАКТЫ + сохранение
// ===================================================================
const TIERS = [
  { id: 0, name: 'Ширпотреб', col: '#b0c3d9', w: 0 },
  { id: 1, name: 'Промышленное', col: '#5e98d9', w: 0 },
  { id: 2, name: 'Армейское', col: '#4b69ff', w: 0.7992 },
  { id: 3, name: 'Запрещённое', col: '#8847ff', w: 0.1598 },
  { id: 4, name: 'Засекреченное', col: '#d32ce6', w: 0.032 },
  { id: 5, name: 'Тайное', col: '#eb4b4b', w: 0.0064 },
  { id: 6, name: 'Редкий предмет ★', col: '#e4ae39', w: 0.0026 },
];
const TIER_BASE = [8, 26, 62, 230, 930, 3900, 14500];
const WEARS = [
  { id: 0, name: 'Прямо с завода', short: 'FN', lo: 0, hi: 0.07, mul: 1.7, w: 0.03 },
  { id: 1, name: 'Немного поношенное', short: 'MW', lo: 0.07, hi: 0.15, mul: 1.28, w: 0.24 },
  { id: 2, name: 'После полевых испытаний', short: 'FT', lo: 0.15, hi: 0.38, mul: 1.0, w: 0.33 },
  { id: 3, name: 'Поношенное', short: 'WW', lo: 0.38, hi: 0.45, mul: 0.82, w: 0.07 },
  { id: 4, name: 'Закалённое в боях', short: 'BS', lo: 0.45, hi: 1.0, mul: 0.66, w: 0.33 },
];
const wearIdx = f => f < 0.07 ? 0 : f < 0.15 ? 1 : f < 0.38 ? 2 : f < 0.45 ? 3 : 4;
const COLLECTIONS = {
  common: { id: 'common', name: 'Общий арсенал', case: false },
  knives: { id: 'knives', name: 'Ножевой кейс «Клинок»', case: true, knives: true, price: 180, accent: '#c9d4e4' },
  desert: { id: 'desert', name: 'Пустынный эскорт', case: true, price: 80, accent: '#e0a040' },
  neon: { id: 'neon', name: 'Неоновый квартал', case: true, price: 100, accent: '#ff2ad0' },
  arctic: { id: 'arctic', name: 'Полярный круг', case: true, price: 100, accent: '#4ac8ff' },
  forge: { id: 'forge', name: 'Кузница', case: true, price: 120, accent: '#ff6a1a' },
  jungle: { id: 'jungle', name: 'Дикие джунгли', case: true, price: 100, accent: '#3fd060' },
  polygon: { id: 'polygon', name: 'Полигон', case: true, price: 80, accent: '#a8b060' },
  toxic: { id: 'toxic', name: 'Радиация', case: true, price: 90, accent: '#9aff2a' },
  space: { id: 'space', name: 'Космодром', case: true, price: 120, accent: '#5a7aff' },
  sakura: { id: 'sakura', name: 'Сакура', case: true, price: 120, accent: '#ff7aa8' },
  royal: { id: 'royal', name: 'Королевский двор', case: true, price: 150, accent: '#d8b030' },
  depths: { id: 'depths', name: 'Глубины', case: true, price: 110, accent: '#2ad0c8' },
  arcade: { id: 'arcade', name: 'Аркада', case: true, price: 90, accent: '#b45aff' },
  graffiti: { id: 'graffiti', name: 'Граффити', case: true, price: 100, accent: '#ff4a6a' },
  savanna: { id: 'savanna', name: 'Саванна', case: true, price: 90, accent: '#ffd84a' },
};
const CASE_IDS = Object.keys(COLLECTIONS).filter(k => COLLECTIONS[k].case);
const KEY_PRICE = 220;
const WNAME = { knife: 'Нож', bayonet: 'Штык M9', karambit: 'Керамбит', butterfly: 'Нож-бабочка', flip: 'Складной нож', gut: 'Разделочный нож', hunter: 'Охотничий нож', stiletto: 'Стилет', kukri: 'Кукри', tanto: 'Танто', falchion: 'Фальшион', pushdagger: 'Тычковый нож', kris: 'Крис', tomahawk: 'Томагавк', trench: 'Окопный нож', machete: 'Мачете' };
for (const id in WEAPONS) if (WEAPONS[id].slot !== 2 && !WEAPONS[id].grenade) WNAME[id] = WEAPONS[id].name;
const isKnife = k => CAT[k] === 'knife', slotOf = k => isKnife(k) ? 'knife' : k;
const SKINS = [], SKIN_BY_ID = {};
(function defineSkins() {
  // D(коллекция, название, оружие, tier, узор, палитра, {m,r,glow,val})
  const D = (coll, name, weapon, tier, pat, pal, o) => { o = o || {}; const kn = isKnife(weapon), s = { id: coll + '_' + SKINS.length, name, weapon, slot: slotOf(weapon), tier, coll, pat, pal, m: o.m != null ? o.m : (kn ? 1 : 0.55), r: o.r != null ? o.r : (kn ? 0.25 : 0.42), glow: !!o.glow, val: o.val || 1 }; SKINS.push(s); SKIN_BY_ID[s.id] = s; };
  // --- общий арсенал
  D('common', 'Серая сталь', 'pistol', 0, 'solid', ['#6d7278', '#4d5156']);
  D('common', 'Грязный хаки', 'smg', 0, 'camo', ['#6b6a45', '#55543a', '#7d7b55']);
  D('common', 'Старая древесина', 'shotgun', 0, 'solid', ['#6a5238', '#4e3a26'], { m: 0.1, r: 0.7 });
  D('common', 'Выцветший песок', 'rifle', 0, 'solid', ['#a89874', '#8c7e5c'], { m: 0.3, r: 0.6 });
  D('common', 'Синий анод', 'pistol', 1, 'solid', ['#2f5f9a', '#1f3f6a'], { m: 0.85, r: 0.3 });
  D('common', 'Зелёная краска', 'rifle', 1, 'solid', ['#3f6a3a', '#2c4c2a'], { m: 0.3, r: 0.55 });
  D('common', 'Оранжевые полосы', 'smg', 1, 'stripes', ['#2a2a2e', '#e2762a', '#f2b24a']);
  D('common', 'Бетонные пятна', 'sniper', 1, 'camo', ['#8a8c8e', '#6a6c70', '#a6a8aa']);
  D('common', 'Городской цифровой', 'rifle', 2, 'digital', ['#3a4658', '#27303f', '#566378', '#1a212c']);
  D('common', 'Красный сектор', 'pistol', 2, 'fade', ['#7a1218', '#d02a2a', '#2a0a0c'], { m: 0.7, r: 0.3 });
  D('common', 'Стальная сетка', 'smg', 2, 'hex', ['#2c3036', '#6c7480', '#1b1e22'], { m: 0.8 });
  D('common', 'Бирюзовый туман', 'sniper', 3, 'swirl', ['#0d2f3a', '#1fb5b0', '#7fe8d8'], { m: 0.7, r: 0.28 });
  // --- Пустынный эскорт
  D('desert', 'Дюна', 'pistol', 2, 'camo', ['#c8b27a', '#a38a55', '#7d6a3e', '#e0d2a0'], { m: 0.3, r: 0.6 });
  D('desert', 'Ржавый шторм', 'smg', 2, 'splash', ['#4a2c1c', '#a8532a', '#d98b3a'], { m: 0.4 });
  D('desert', 'Караван', 'shotgun', 2, 'stripes', ['#8a6a3a', '#c9a35a', '#3a2e20'], { m: 0.3, r: 0.6 });
  D('desert', 'Оазис', 'rifle', 2, 'fade', ['#20584a', '#9bc470', '#e0c882'], { m: 0.5 });
  D('desert', 'Песчаный змей', 'sniper', 3, 'scales', ['#6e5a2c', '#b89a55', '#8a7238'], { m: 0.6 });
  D('desert', 'Раскалённый асфальт', 'pistol', 3, 'topo', ['#24201c', '#d4772a', '#8a4a1a'], { glow: true });
  D('desert', 'Мираж', 'smg', 3, 'wave', ['#c84a2a', '#e8a040', '#4a2a60'], { m: 0.6, r: 0.3 });
  D('desert', 'Скарабей', 'rifle', 4, 'hex', ['#10241c', '#d9b43a', '#07120e'], { m: 0.9, r: 0.25, glow: true });
  D('desert', 'Золотой шторм', 'sniper', 4, 'swirl', ['#7a4a10', '#c89a2a', '#f5de80'], { m: 0.95, r: 0.22, val: 1.2 });
  D('desert', 'Королевская кобра', 'rifle', 5, 'scales', ['#0b2416', '#2fd070', '#e8c03a'], { m: 0.8, r: 0.25, glow: true });
  D('desert', 'Клинок пустыни', 'knife', 6, 'fade', ['#2a1a10', '#c98a3a', '#f0d890'], { m: 1, r: 0.25 });
  D('desert', 'Дамасская дюна', 'knife', 6, 'wave', ['#2c2a28', '#9a8a6a', '#d8c8a0'], { m: 1, r: 0.3, val: 0.8 });
  // --- Неоновый квартал
  D('neon', 'Ночной город', 'pistol', 2, 'circuit', ['#0a0e1c', '#2a6aff', '#7ab0ff'], { glow: true });
  D('neon', 'Фиолетовый импульс', 'smg', 2, 'stripes', ['#150a2a', '#9a2aff', '#e08aff'], { glow: true });
  D('neon', 'Кислота', 'shotgun', 2, 'splash', ['#0c1a0c', '#6aff2a', '#d8ff7a'], { glow: true });
  D('neon', 'Киберкамо', 'rifle', 2, 'digital', ['#0d1224', '#00e0d0', '#ff2a8a', '#1a2244'], { glow: true });
  D('neon', 'Розовый закат', 'sniper', 3, 'fade', ['#1a0a30', '#ff2a8a', '#ffb04a'], { m: 0.7, r: 0.25 });
  D('neon', 'Голограмма', 'pistol', 3, 'tri', ['#2a3a6a', '#4ae0ff', '#ff7ae0', '#a0ffd8'], { m: 0.9, r: 0.15 });
  D('neon', 'Плата', 'smg', 3, 'circuit', ['#06180e', '#2aff8a', '#0a3a22'], { glow: true });
  D('neon', 'Неоновый тигр', 'rifle', 4, 'tiger', ['#14061f', '#ff4a9a', '#ffd84a'], { glow: true, val: 1.15 });
  D('neon', 'Глитч', 'sniper', 4, 'digital', ['#05060a', '#ff2a2a', '#2affea', '#ffffff'], { glow: true });
  D('neon', 'Синтвейв', 'rifle', 5, 'wave', ['#0a0a22', '#ff2ad0', '#2ad0ff'], { m: 0.8, r: 0.2, glow: true });
  D('neon', 'Неон-фейд', 'knife', 6, 'fade', ['#2a0a4a', '#ff2a8a', '#2ae0ff'], { m: 1, r: 0.25, glow: true, val: 1.1 });
  D('neon', 'Матрица', 'knife', 6, 'circuit', ['#020a04', '#20ff60', '#0a4a1a'], { m: 0.9, r: 0.3, glow: true });
  // --- Полярный круг
  D('arctic', 'Иней', 'pistol', 2, 'hex', ['#cfe4f0', '#8fb4cc', '#eef8ff'], { m: 0.4, r: 0.35 });
  D('arctic', 'Белая тундра', 'smg', 2, 'camo', ['#e4eaee', '#b8c4cc', '#8a96a0'], { m: 0.2, r: 0.6 });
  D('arctic', 'Ледяной шторм', 'shotgun', 2, 'swirl', ['#2a4a6a', '#a8d8f0', '#eaf8ff'], { m: 0.6, r: 0.3 });
  D('arctic', 'Снежный барс', 'rifle', 2, 'splash', ['#d8dde2', '#5a6068', '#2a2e34'], { m: 0.3, r: 0.5 });
  D('arctic', 'Айсберг', 'sniper', 3, 'fade', ['#0b2a4a', '#3a8ad0', '#d8f0ff'], { m: 0.6, r: 0.25 });
  D('arctic', 'Северное сияние', 'pistol', 3, 'wave', ['#06141e', '#2aff9a', '#8a4aff'], { glow: true });
  D('arctic', 'Метель', 'smg', 3, 'stripes', ['#e8eef4', '#5a8ab0', '#1a2a3a'], { m: 0.4 });
  D('arctic', 'Кристалл', 'rifle', 4, 'tri', ['#1a3a5a', '#6ad0ff', '#d8f4ff', '#3a6a9a'], { m: 0.85, r: 0.12 });
  D('arctic', 'Белый медведь', 'sniper', 4, 'tiger', ['#e0e4e8', '#a0a8b0', '#4a5058'], { m: 0.3, r: 0.5 });
  D('arctic', 'Ледяной дракон', 'rifle', 5, 'scales', ['#0a2038', '#4ac8ff', '#e8faff'], { m: 0.8, r: 0.2, glow: true });
  D('arctic', 'Морозный клинок', 'knife', 6, 'fade', ['#102a44', '#4aa8e8', '#eaf8ff'], { m: 1, r: 0.2 });
  D('arctic', 'Полярная ночь', 'knife', 6, 'swirl', ['#05101e', '#2a5a9a', '#9ad0ff'], { m: 1, r: 0.25, val: 0.9 });
  // --- Кузница
  D('forge', 'Углерод', 'pistol', 2, 'hex', ['#141416', '#34363a', '#0a0a0c'], { m: 0.9, r: 0.3 });
  D('forge', 'Окалина', 'smg', 2, 'splash', ['#2a2a2c', '#6a3a22', '#a85a2a'], { m: 0.5 });
  D('forge', 'Закалка', 'shotgun', 2, 'fade', ['#1a1a1e', '#2a4a8a', '#c8a02a'], { m: 0.8, r: 0.3 });
  D('forge', 'Чёрная сталь', 'rifle', 2, 'stripes', ['#18181a', '#3a3c40', '#8a8e94'], { m: 0.85, r: 0.3 });
  D('forge', 'Лава', 'sniper', 3, 'flame', ['#140808', '#e03a1a', '#ffc83a'], { glow: true });
  D('forge', 'Раскалённый добела', 'pistol', 3, 'fade', ['#3a0a0a', '#ff6a1a', '#fff0a0'], { glow: true });
  D('forge', 'Клёпаная броня', 'smg', 3, 'dots', ['#2e3238', '#8a9098', '#d0d4d8'], { m: 0.85, r: 0.3 });
  D('forge', 'Огненный дракон', 'rifle', 4, 'flame', ['#0e0606', '#ff3a1a', '#ffd04a'], { glow: true, val: 1.15 });
  D('forge', 'Рунная сталь', 'sniper', 4, 'circuit', ['#0e1218', '#c8a02a', '#ff6a2a'], { glow: true });
  D('forge', 'Кузнечное пламя', 'rifle', 5, 'swirl', ['#1a0604', '#ff4a10', '#ffe070'], { glow: true, m: 0.7, r: 0.25 });
  D('forge', 'Раскалённый клинок', 'knife', 6, 'flame', ['#1a0a08', '#ff4a10', '#ffd860'], { m: 1, r: 0.25, glow: true, val: 1.1 });
  D('forge', 'Дамасская сталь', 'knife', 6, 'wave', ['#18181c', '#6a6e76', '#c8ccd2'], { m: 1, r: 0.3 });
  // ======== расширение: больше оружия, узоров, ножей и кейсов ========
  const W = { tn: 'tanto', fc: 'falchion', pd: 'pushdagger', ks: 'kris', th: 'tomahawk', tr: 'trench', mc: 'machete', pi: 'pistol', p2: 'pistol2', rv: 'revolver', mp: 'mpistol', sm: 'smg', s2: 'smg2', s3: 'smg3', rf: 'rifle', r2: 'rifle2', r3: 'rifle3', sn: 'sniper', n2: 'sniper2', sg: 'shotgun', g2: 'shotgun2', lm: 'lmg', kn: 'knife', by: 'bayonet', kr: 'karambit', bf: 'butterfly', fl: 'flip', gt: 'gut', hn: 'hunter', st: 'stiletto', ku: 'kukri' };
  const E = (coll, name, w, tier, pat, pal, o) => D(coll, name, W[w] || w, tier, pat, pal.split(' ').map(h => '#' + h), o);
  const G = { g: 1 }, M = (m, r, glow) => ({ m, r, glow: !!glow });
  // --- общий арсенал (дополнение)
  E('common', 'Матовый графит', 'p2', 0, 'solid', '3a3d42 2a2c30');
  E('common', 'Песочная краска', 'r2', 0, 'solid', 'b09a6a 8f7c50', M(0.2, 0.65));
  E('common', 'Оливковый', 'mp', 0, 'solid', '56603a 3e4628', M(0.3, 0.55));
  E('common', 'Серый камуфляж', 'lm', 0, 'camo', '6a6e72 52565a 80858a');
  E('common', 'Тёмное дерево', 'rv', 0, 'woodgrain', '4a3220 2e1e12 6a4a30', M(0.1, 0.6));
  E('common', 'Белая эмаль', 'pi', 1, 'solid', 'e8eaec c0c4c8', M(0.3, 0.35));
  E('common', 'Анодированная синь', 's2', 1, 'brushed', '2a4a8a 1c3566 9ab8ee', M(0.9, 0.3));
  E('common', 'Ржавчина', 'g2', 1, 'rust', '5a5a5e 9a4a22 c8702e', M(0.5, 0.6));
  E('common', 'Жёлтые полосы', 'n2', 1, 'hazard', '2a2a2e e0b820', M(0.4, 0.5));
  E('common', 'Зелёный цифровой', 'r3', 1, 'digital', '3a4a34 27331f 566a4a 17200f');
  E('common', 'Тактический чёрный', 's3', 1, 'carbon', '121214 3a3c40', M(0.8, 0.3));
  E('common', 'Лесная краска', 'lm', 1, 'clouds', '3a4a2a 56683a 2a361c', M(0.2, 0.65));
  // --- Пустынный эскорт (+)
  E('desert', 'Солнечный ожог', 's2', 2, 'fade', '7a2a10 e0782a f8d070');
  E('desert', 'Бархан', 'g2', 2, 'wave', 'b8996a d8bd88 8a6c3c', M(0.3, 0.6));
  E('desert', 'Пыльная буря', 'lm', 3, 'clouds', '7a5a3a a8845a d8b88a');
  E('desert', 'Скорпион-убийца', 'rv', 3, 'scales', '1a1008 d8982a 6a4a18', M(0.7, 0.4));
  E('desert', 'Фараон', 'r3', 4, 'lattice', '1a1408 d8a82a f0e08a', M(0.9, 0.25, 1));
  E('desert', 'Песчаный коготь', 'kr', 6, 'damascus', '3a2c1c a88a5a e8d8a8');
  E('desert', 'Золото барханов', 'bf', 6, 'fade', '3a2410 e0a838 fff0b0');
  // --- Неоновый квартал (+)
  E('neon', 'Лазерная сетка', 'mp', 2, 'lattice', '0a0a1a ff2ad0 2ad0ff', G);
  E('neon', 'Электрик', 's2', 2, 'plasma', '06061a 2a8aff e8f4ff', G);
  E('neon', 'Ультрафиолет', 'rv', 3, 'stars', '1a0a3a 4a0a8a e0a0ff ff40ff', G);
  E('neon', 'Токио-дрифт', 'rf', 3, 'chevron', '0a0a14 ff2a6a 2ad0ff', G);
  E('neon', 'Вирус', 'lm', 4, 'cracked', '0a0a0a 2aff4a', G);
  E('neon', 'Неоновая бабочка', 'bf', 6, 'fade', '12062a 2ae0ff ff2ad0', G);
  E('neon', 'Лазерный стилет', 'st', 6, 'circuit', '060612 ff2a4a 2ad0ff', G);
  // --- Полярный круг (+)
  E('arctic', 'Снегопад', 'g2', 2, 'dots', 'e0e8f0 90a8c0 ffffff', M(0.3, 0.5));
  E('arctic', 'Голубой лёд', 'p2', 2, 'marble', 'b8d8f0 6aa8d8 ffffff', M(0.4, 0.2));
  E('arctic', 'Ледокол', 's3', 3, 'chevron', '1a2a3a 5a8ab0 d8f0ff', M(0.7, 0.35));
  E('arctic', 'Сибирь', 'r2', 3, 'clouds', 'd8dee4 98a8b8 586878', M(0.2, 0.6));
  E('arctic', 'Аврора', 'n2', 4, 'plasma', '04101c 2aff9a 8a4aff', G);
  E('arctic', 'Ледяной штык', 'by', 6, 'marble', '1a3a5a 6ac0f0 ffffff');
  E('arctic', 'Снежное кукри', 'ku', 6, 'cracked', '0a1a2a 4ac8ff', G);
  // --- Кузница (+)
  E('forge', 'Шлак', 's2', 2, 'rust', '2a2a2c 6a3a22 d87a2a');
  E('forge', 'Булат', 'mp', 2, 'damascus', '1a1a1e 5a5e66 b8bcc4', M(0.9, 0.3));
  E('forge', 'Магма', 'g2', 3, 'cracked', '160804 ff5a1a', G);
  E('forge', 'Тигель', 'r2', 3, 'casehard', '14100c c8782a 6a3a1a e8b45a', M(0.85, 0.3));
  E('forge', 'Расплав', 'lm', 4, 'flame', '0c0604 ff4a1a ffd84a', G);
  E('forge', 'Кованое кукри', 'ku', 6, 'damascus', '1c1c20 6a6e76 d8dce4');
  E('forge', 'Угольный нож', 'fl', 6, 'carbon', '0a0a0c 3a3c40 ff5a1a');
  // --- Дикие джунгли
  E('jungle', 'Мох', 'p2', 2, 'camo', '2a3a1c 4a6a2c 6a8a3c', M(0.3, 0.6));
  E('jungle', 'Папоротник', 's2', 2, 'splash', '10200c 3a8a2a 7acc4a');
  E('jungle', 'Бамбук', 'g2', 2, 'stripes', '3a4a1a 8ab43a 1a2a0a', M(0.3, 0.6));
  E('jungle', 'Болото', 'r2', 2, 'clouds', '2a3a24 4a5a30 6a6a3a', M(0.3, 0.6));
  E('jungle', 'Лесной страж', 'lm', 2, 'digital', '1e2a1a 2e4a28 4a6a3c 0e160c');
  E('jungle', 'Ягуар', 'rv', 3, 'leopard', 'd69a2a 1c1208 f0c060');
  E('jungle', 'Ядовитая лягушка', 'rf', 3, 'splash', '0a1a0a 2aff3a 1a8a2a ffe02a', G);
  E('jungle', 'Анаконда', 'n2', 3, 'scales', '1a2a10 4a8a2a 8ac64a');
  E('jungle', 'Гриб', 's3', 3, 'dots', '2a1a10 c8302a f0e0c0');
  E('jungle', 'Тигр джунглей', 'r3', 4, 'tiger', '1a1a0a e88a1a 2a1a0a');
  E('jungle', 'Хамелеон', 'sn', 4, 'fade', '1a6a2a 7acc2a 2ac0c0', M(0.7, 0.25));
  E('jungle', 'Орхидея', 'sm', 4, 'swirl', '1a0a24 d62ae0 ffa0f0', M(0.6, 0.3));
  E('jungle', 'Изумрудная змея', 'rf', 5, 'scales', '081a0c 18d060 f0f0c0', { m: 0.8, r: 0.25, glow: true });
  E('jungle', 'Король джунглей', 'lm', 5, 'leopard', 'e8a020 1a0e04 ffd870', { m: 0.8, r: 0.25, glow: true });
  E('jungle', 'Коготь ягуара', 'kr', 6, 'leopard', 'c88a20 1a0e04 f0c060');
  E('jungle', 'Лиственная бабочка', 'bf', 6, 'splash', '0a1a0a 2ac84a b8ff7a');
  E('jungle', 'Охотник на тропе', 'gt', 6, 'woodgrain', '3a2a14 1a2a0a 6a4a20');
  // --- Полигон
  E('polygon', 'Учебная тревога', 'p2', 2, 'hazard', '1a1a1a e0c020');
  E('polygon', 'Бронеплита', 's2', 2, 'carbon', '2a2e2a 4a5248', M(0.7, 0.35));
  E('polygon', 'Окоп', 'g2', 2, 'camo', '5a5a3a 3a3a22 7a7a4a', M(0.2, 0.65));
  E('polygon', 'Пустынный камуфляж', 'rf', 2, 'clouds', 'b8a070 8a7a4a d8c898', M(0.2, 0.65));
  E('polygon', 'Городской камуфляж', 'lm', 2, 'digital', '4a4e54 2a2e34 6a7078 1a1c20');
  E('polygon', 'Лесной цифровой', 'r2', 3, 'digital', '2a3a22 1a2a14 4a6a34 0e1a0a');
  E('polygon', 'Ночное задание', 'rv', 3, 'carbon', '0a0e12 1a2a2a 2aff6a', M(0.8, 0.3, 1));
  E('polygon', 'Засада', 'n2', 3, 'clouds', '4a5a3a 2a3a22 6a7a4a', M(0.2, 0.6));
  E('polygon', 'Боевой разрез', 's3', 3, 'tiger', '3a3a2a 6a6a44 1a1a10');
  E('polygon', 'Спецназ', 'r3', 4, 'digital', '0e0e12 2a2a34 4a4a5a 1a1a22', M(0.6, 0.4));
  E('polygon', 'Штурмовик', 'rf', 4, 'stripes', '2a2e22 8a9a5a e0d060');
  E('polygon', 'Хищник', 'sm', 4, 'splash', '2a3a20 8a6a2a 1a1a10');
  E('polygon', 'Рассвет', 'rf', 5, 'fade', '1a1a2a e8602a ffd870', M(0.8, 0.3));
  E('polygon', 'Тактический нуль', 'lm', 5, 'carbon', '08080a 2a2a30 ff3a1a', { m: 0.9, r: 0.25, glow: true });
  E('polygon', 'Армейский штык', 'by', 6, 'brushed', '3a3e34 6a7058 d0d4c0');
  E('polygon', 'Полевой нож', 'hn', 6, 'camo', '3a3a2a 5a5a3a 7a7a4a');
  E('polygon', 'Тактический складной', 'fl', 6, 'carbon', '0a0a0c 2a2a30 8aff4a', G);
  // --- Радиация
  E('toxic', 'Опасная зона', 'p2', 2, 'hazard', '1a1a14 d8e020');
  E('toxic', 'Слизь', 's2', 2, 'splash', '10180a 5ac81a b8ff4a', G);
  E('toxic', 'Утечка', 'g2', 2, 'rust', '3a4a2a 8aa82a 5a6a1a');
  E('toxic', 'Респиратор', 'r2', 2, 'dots', '2a2e24 7a8a5a 3a4a2a');
  E('toxic', 'Контейнер', 'lm', 2, 'stripes', '3a4a2a d8d020 1a1a10');
  E('toxic', 'Реактор', 'rv', 3, 'cracked', '0a1208 8aff2a', G);
  E('toxic', 'Мутант', 'rf', 3, 'camo', '1a2a10 4a7a1a 8aff2a 0e180a');
  E('toxic', 'Кислотный дождь', 'n2', 3, 'fade', '0a1a0a 4ae02a e0ff60', M(0.6, 0.3));
  E('toxic', 'Зелёный изотоп', 's3', 3, 'plasma', '04100a 2aff4a eaffea', G);
  E('toxic', 'Зона отчуждения', 'r3', 4, 'hazard', '0a0a0a ff9a1a');
  E('toxic', 'Вирус-Х', 'sg', 4, 'tri', '06140a 2aff6a 0a5a2a b0ff90', G);
  E('toxic', 'Распад', 'sm', 4, 'geo', '1a2a0a 8aff2a c8ff80 3a5a14', G);
  E('toxic', 'Токсичный гений', 'rf', 5, 'swirl', '040a04 2aff2a c8ff2a', { m: 0.7, r: 0.25, glow: true });
  E('toxic', 'Ядерная зима', 'lm', 5, 'marble', '0a1a0a 9aff2a f0ffd0', G);
  E('toxic', 'Мутировавший коготь', 'kr', 6, 'cracked', '060e06 6aff1a', G);
  E('toxic', 'Радиоактивный штык', 'by', 6, 'plasma', '040c04 3aff3a eaffea', G);
  E('toxic', 'Реагент', 'gt', 6, 'splash', '0c180a 9aff2a e0ff80', G);
  // --- Космодром
  E('space', 'Орбита', 'p2', 2, 'stars', '06081a 1a2a6a ffffff 3a5aff');
  E('space', 'Пустота', 's2', 2, 'brushed', '0a0c18 1a2038 5a7aff', M(0.9, 0.3));
  E('space', 'Лунная пыль', 'g2', 2, 'clouds', '8a8e96 b8bcc4 5a5e66', M(0.3, 0.6));
  E('space', 'Метеорит', 'r2', 2, 'casehard', '1a1a22 5a5a6a 8a6a4a', M(0.8, 0.4));
  E('space', 'Станция', 'lm', 2, 'hazard', '2a2e36 d8d8e0');
  E('space', 'Туманность', 'rv', 3, 'stars', '1a0a2a 6a1ad0 ff5ad0 3a0a6a', G);
  E('space', 'Гравитация', 'rf', 3, 'swirl', '06061a 3a5aff aab8ff', M(0.7, 0.3));
  E('space', 'Сверхновая', 'n2', 3, 'plasma', '0a0620 ff8a2a fff0c0', G);
  E('space', 'Скафандр', 's3', 3, 'geo', 'e8eaee b8bcc6 8a8e9a 3a5aff', M(0.5, 0.4));
  E('space', 'Чёрная дыра', 'r3', 4, 'swirl', '000000 3a1a8a ff7a2a', { m: 0.8, r: 0.2, glow: true });
  E('space', 'Комета', 'sg', 4, 'plasma', '04101a 2ad0ff ffffff', G);
  E('space', 'Марс', 'sm', 4, 'rust', '3a1a10 c8502a e8a070');
  E('space', 'Галактика', 'rf', 5, 'stars', '020210 4a1ad0 ff2ad0 2a6aff', { m: 0.8, r: 0.2, glow: true });
  E('space', 'Квазар', 'sn', 5, 'plasma', '020208 ff2aff 2affff', G);
  E('space', 'Звёздный керамбит', 'kr', 6, 'stars', '04041a 2a3aff ffffff ff2ad0', G);
  E('space', 'Лунный нож', 'fl', 6, 'marble', '0a0a1a 8a8ea8 ffffff');
  E('space', 'Космический штык', 'by', 6, 'geo', '0a0e1a 3a5aff 8aa8ff 1a2a6a', G);
  // --- Сакура
  E('sakura', 'Лепестки', 'p2', 2, 'sakura', 'f8d8e0 ff9ab8 5a3a28 fff0f4', M(0.3, 0.5));
  E('sakura', 'Бумажный фонарь', 's2', 2, 'stripes', 'f0e0d0 d02a2a 1a1a1a', M(0.3, 0.5));
  E('sakura', 'Тушь', 'g2', 2, 'wave', 'f0eee8 1a1a1e 5a5a60', M(0.3, 0.5));
  E('sakura', 'Рисовая бумага', 'r2', 2, 'lattice', 'f0ead8 c8b898 8a7a5a', M(0.2, 0.6));
  E('sakura', 'Бонсай', 'lm', 2, 'woodgrain', '4a3a24 2a6a2a 8a5a30', M(0.1, 0.6));
  E('sakura', 'Красный журавль', 'rv', 3, 'fade', 'f0f0f0 d02a2a 1a1a1a');
  E('sakura', 'Лунный храм', 'rf', 3, 'clouds', '1a1a2a 5a3a6a f0a0c0');
  E('sakura', 'Дракон-оникс', 'n2', 3, 'scales', '08080a 3a3a44 d02a2a', M(0.7, 0.3));
  E('sakura', 'Ветер', 's3', 3, 'wave', 'e8f0f4 8ac0d8 2a4a6a');
  E('sakura', 'Харакири', 'r3', 4, 'tiger', '0a0a0c d02a2a f0f0f0');
  E('sakura', 'Цветущая вишня', 'sg', 4, 'sakura', '1a0a14 ff7aa8 5a3a28 3a1428', G);
  E('sakura', 'Самурай', 'sm', 4, 'chevron', '1a0a0a c02a2a e8c060', M(0.7, 0.3));
  E('sakura', 'Сёгун', 'r2', 5, 'damascus', '0a0a0e d02a2a f0e0d0', { m: 1, r: 0.25 });
  E('sakura', 'Оми-но-хана', 'sn', 5, 'sakura', '0a0a18 ff5a98 3a2a20 14081a', { m: 0.7, r: 0.25, glow: true });
  E('sakura', 'Коготь сакуры', 'kr', 6, 'sakura', 'f8d0dc ff7aa8 4a2a1c 2a1020');
  E('sakura', 'Журавлиная бабочка', 'bf', 6, 'marble', 'f0f0f0 d02a2a 1a1a1a');
  E('sakura', 'Кинжал ронина', 'st', 6, 'damascus', '1a1a1e 7a7e86 e8ecf0');
  // --- Королевский двор
  E('royal', 'Пурпур', 'p2', 2, 'marble', '2a1040 8a3ad0 e0c0ff', M(0.6, 0.25));
  E('royal', 'Бордо', 's2', 2, 'brushed', '5a1020 8a2030 e8c060', M(0.9, 0.3));
  E('royal', 'Слоновая кость', 'g2', 2, 'marble', 'f0ead8 c8b88a 8a7a50', M(0.3, 0.35));
  E('royal', 'Лазурь', 'r2', 2, 'wave', '1a3a8a 4a7ae0 f0d070', M(0.7, 0.3));
  E('royal', 'Эбеновое дерево', 'lm', 2, 'woodgrain', '2a1a10 120a06 5a3a20', M(0.1, 0.5));
  E('royal', 'Золотая филигрань', 'rv', 3, 'lattice', '1a1408 d8a82a fff0a0', { m: 0.95, r: 0.2, glow: true });
  E('royal', 'Гобелен', 'rf', 3, 'chevron', '3a0a1a d8a82a 8a1a3a', M(0.7, 0.3));
  E('royal', 'Рубин', 'n2', 3, 'tri', '3a0610 d01a3a ff7a8a 8a0a20', M(0.9, 0.1));
  E('royal', 'Сапфир', 's3', 3, 'tri', '06143a 1a4ad0 7aa8ff 0a2a8a', M(0.9, 0.1));
  E('royal', 'Бриллиант', 'r3', 4, 'geo', 'e8eef4 a8c0e0 ffffff 6a8ac0', M(0.95, 0.08));
  E('royal', 'Изумруд', 'sg', 4, 'geo', '062a1a 18c060 a0ffc8 0a8a40', M(0.95, 0.1));
  E('royal', 'Императорский дракон', 'sm', 4, 'scales', '2a0608 d8a82a c82a2a', M(0.85, 0.25));
  E('royal', 'Золотой век', 'rf', 5, 'damascus', '2a1a08 d8a82a fff0b0', { m: 1, r: 0.2, glow: true, val: 1.15 });
  E('royal', 'Корона', 'sn', 5, 'casehard', '1a1a3a 6a3ad0 d8a82a ffe08a', { m: 0.95, r: 0.15, glow: true });
  E('royal', 'Королевский штык', 'by', 6, 'damascus', '1a1a22 8a8ea8 e8c060');
  E('royal', 'Золотой стилет', 'st', 6, 'brushed', '5a3a08 d8a82a fff0b0', { val: 1.2 });
  E('royal', 'Скипетр', 'hn', 6, 'marble', '2a0a3a 8a3ad0 e8c060');
  // ======== новые типы ножей в прежних кейсах ========
  E('desert', 'Песчаный фальшион', 'fc', 6, 'damascus', '3a2c1c c8a870 f0e0b0');
  E('neon', 'Неоновое танто', 'tn', 6, 'plasma', '06061a 2ae8ff ff2ad0', G);
  E('arctic', 'Ледяной томагавк', 'th', 6, 'marble', '1a3a5a 6ac0f0 ffffff');
  E('forge', 'Горнило', 'mc', 6, 'flame', '0c0604 ff4a1a ffd84a', G);
  E('jungle', 'Мачете джунглей', 'mc', 6, 'woodgrain', '3a2a14 1a2a0a 6a4a20');
  E('polygon', 'Окопный нож', 'tr', 6, 'brushed', '3a3e34 6a7058 d0d4c0');
  E('toxic', 'Токсичное танто', 'tn', 6, 'plasma', '040c04 3aff3a eaffea', G);
  E('space', 'Волнистый крис', 'ks', 6, 'stars', '04041a 2a3aff ffffff ff2ad0', G);
  E('sakura', 'Танто сёгуна', 'tn', 6, 'damascus', '0a0a0e d02a2a f0e0d0');
  E('royal', 'Королевский крис', 'ks', 6, 'casehard', '1a1a3a 6a3ad0 d8a82a ffe08a');
  // --- Глубины
  E('depths', 'Лагуна', 'p2', 2, 'wave', '0a3a4a 2ab8c8 d8f8f8', M(0.5, 0.3));
  E('depths', 'Коралл', 's2', 2, 'splash', '0a2a3a ff6a5a ffc8a8');
  E('depths', 'Планктон', 'g2', 2, 'dots', '062a3a 2ae8c8 b8fff0', G);
  E('depths', 'Ил', 'r2', 2, 'clouds', '1a3a3a 2a5a4a 4a7a5a', M(0.2, 0.65));
  E('depths', 'Якорь', 'lm', 2, 'rust', '2a3a40 6a4a2a a8683a');
  E('depths', 'Медуза', 'rv', 3, 'plasma', '04122a 2ad8ff ff7aff', G);
  E('depths', 'Акула', 'rf', 3, 'fade', '0a2038 4a7aa8 e8f0f8', M(0.6, 0.3));
  E('depths', 'Мурена', 'n2', 3, 'scales', '0a2a1a 3a8a4a e0c84a');
  E('depths', 'Глубоководный', 's3', 3, 'geo', '04141e 1a6a7a 5ad8e8 0a3a4a', M(0.7, 0.3));
  E('depths', 'Кракен', 'r3', 4, 'swirl', '04101a 2a8a7a 8affd8', M(0.7, 0.25));
  E('depths', 'Биолюминесценция', 'sg', 4, 'cracked', '020a14 2affd8', G);
  E('depths', 'Ржавый кит', 'sm', 4, 'rust', '1a2a34 5a6a74 a88a68');
  E('depths', 'Левиафан', 'rf', 5, 'scales', '020a16 1ad8b8 b8fff0', { m: 0.8, r: 0.25, glow: true });
  E('depths', 'Бездна', 'lm', 5, 'stars', '020812 0a3a6a a8e8ff 2ab8ff', { m: 0.8, r: 0.25, glow: true });
  E('depths', 'Морской коготь', 'kr', 6, 'wave', '04202e 2ab8c8 e8ffff');
  E('depths', 'Жемчужная бабочка', 'bf', 6, 'marble', 'f0f8f8 8ac8d8 d8a8e8');
  E('depths', 'Щупальце', 'ks', 6, 'wave', '0a1a2a 2ad8b8 a8fff0', G);
  // --- Аркада
  E('arcade', 'Пиксель', 'p2', 2, 'digital', '1a1a3a 2a2aaa ff2a8a 2ae8ff');
  E('arcade', 'Джойстик', 's2', 2, 'chevron', '14143a ff2a2a ffe02a');
  E('arcade', 'Жетон', 'g2', 2, 'dots', '2a1a4a ffd02a fff0a0', M(0.7, 0.3));
  E('arcade', 'Игровой автомат', 'r2', 2, 'stripes', '1a1a2e ff2a8a 2ae8ff', G);
  E('arcade', 'Бонус-раунд', 'lm', 2, 'checker', '1a1a2e ff5ae0 000000');
  E('arcade', 'Ретро-волна', 'rv', 3, 'wave', '1a0a2e ff5ae0 2ae8ff', G);
  E('arcade', 'Конец игры', 'rf', 3, 'cracked', '0a0a14 ff2a4a', G);
  E('arcade', 'Высший балл', 'n2', 3, 'stars', '0a0a2e 2a2aff ffe02a ff2ad0', G);
  E('arcade', 'Лабиринт', 's3', 3, 'lattice', '0a0a2a 2a2aff ffd02a', G);
  E('arcade', 'Босс-файт', 'r3', 4, 'tri', '1a0a2a ff2a8a 2ae8ff ffe02a', G);
  E('arcade', 'Чит-код', 'sg', 4, 'circuit', '06060f 2aff8a ff2a8a', G);
  E('arcade', 'Скоростной уровень', 'sm', 4, 'plasma', '08082a ffe02a ff2a8a', G);
  E('arcade', 'Мировой рекорд', 'rf', 5, 'fade', '1a0a2e ff2ad0 ffe02a', { m: 0.8, r: 0.25, glow: true });
  E('arcade', 'Суперкомбо', 'lm', 5, 'geo', '0a0a1e ff2a8a 2ae8ff ffe02a', { m: 0.8, r: 0.25, glow: true });
  E('arcade', 'Пиксельный керамбит', 'kr', 6, 'digital', '0a0a1e 2aff8a ff2a8a 2a2aff', G);
  E('arcade', 'Аркадный нож', 'fl', 6, 'stripes', '14143a ffe02a ff2a8a', G);
  E('arcade', 'Лазерный штык', 'by', 6, 'plasma', '06061a ff2ad0 2ae8ff', G);
  // --- Граффити
  E('graffiti', 'Тэг', 'p2', 2, 'splash', '1a1a1e ff2a8a 2ae8ff ffe02a');
  E('graffiti', 'Баллончик', 's2', 2, 'splash', '0a1a2a 2a8aff ff5a2a');
  E('graffiti', 'Кирпичная стена', 'g2', 2, 'lattice', '5a3a2a 8a5a4a c8a08a', M(0.2, 0.7));
  E('graffiti', 'Подворотня', 'r2', 2, 'rust', '2a2a2e 6a5a4a a8885a');
  E('graffiti', 'Стикербомбинг', 'lm', 2, 'chevron', '1a1a1e ff2a2a ffe02a');
  E('graffiti', 'Уличный художник', 'rv', 3, 'swirl', '0e0e12 ff2ad0 2ae8ff');
  E('graffiti', 'Неоновый тэг', 'rf', 3, 'plasma', '08080e ff2a8a ffffff', G);
  E('graffiti', 'Аэрозоль', 'n2', 3, 'fade', '0e1a2a 2ae8ff ff2ad0', M(0.6, 0.3));
  E('graffiti', 'Рейв', 's3', 3, 'stripes', '0a0a14 2aff8a ff2a8a', G);
  E('graffiti', 'Бомбер', 'r3', 4, 'geo', '1a1a20 ff2a4a ffe02a 2a8aff');
  E('graffiti', 'Мурал', 'sg', 4, 'marble', '1a1a2a ff5a2a 2ae8ff');
  E('graffiti', 'Вандал', 'sm', 4, 'tiger', '0e0e12 ff2a8a ffe02a');
  E('graffiti', 'Королева улиц', 'rf', 5, 'tri', '0e0e14 ff2ad0 2ae8ff ffe02a', { m: 0.8, r: 0.25, glow: true });
  E('graffiti', 'Мастер-тэг', 'sn', 5, 'splash', '08080c ff2a2a ffffff 2a8aff', G);
  E('graffiti', 'Баллончик-нож', 'kr', 6, 'splash', '1a1a1e ff2a8a 2ae8ff');
  E('graffiti', 'Бабочка-бомбер', 'bf', 6, 'geo', '1a1a20 ff5a2a ffe02a 2a8aff');
  E('graffiti', 'Кастет-вандал', 'pd', 6, 'stripes', '0e0e12 ff2a4a ffffff');
  // --- Саванна
  E('savanna', 'Закат', 'p2', 2, 'fade', '5a1a0a e8782a ffd870');
  E('savanna', 'Трава', 's2', 2, 'stripes', '5a4a1a a8903a e8d870', M(0.3, 0.6));
  E('savanna', 'Баобаб', 'g2', 2, 'woodgrain', '5a3a20 3a2410 8a5a30', M(0.1, 0.6));
  E('savanna', 'Зебра', 'r2', 2, 'zebra', 'ece8e0 1a1a1c', M(0.3, 0.5));
  E('savanna', 'Охра', 'lm', 2, 'clouds', 'a8783a d8a860 7a5426', M(0.2, 0.65));
  E('savanna', 'Пятнистая гиена', 'rv', 3, 'leopard', 'c89a4a 5a3a14 e8c880');
  E('savanna', 'Жираф', 'rf', 3, 'leopard', 'e8b858 6a3a14 3a1c08');
  E('savanna', 'Носорог', 'n2', 3, 'clouds', '6a6a70 4a4a52 8a8a92', M(0.4, 0.5));
  E('savanna', 'Страус', 's3', 3, 'dots', 'e8e0d0 2a2a2e c88a4a');
  E('savanna', 'Тигровая охота', 'r3', 4, 'tiger', 'c8780a 1a0e04 f0b858');
  E('savanna', 'Мираж саванны', 'sg', 4, 'wave', 'd89a4a ffd870 8a4a1a', M(0.5, 0.35));
  E('savanna', 'Африканская ночь', 'sm', 4, 'stars', '0a0a1e 3a1a4a ffd870 ff8a3a');
  E('savanna', 'Король саванны', 'rf', 5, 'damascus', '3a1c08 d8982a ffe8a0', { m: 1, r: 0.2, glow: true });
  E('savanna', 'Золотая грива', 'sn', 5, 'fade', '2a1608 e8a830 fff0b0', { m: 0.9, r: 0.2, glow: true });
  E('savanna', 'Коготь льва', 'kr', 6, 'leopard', 'c89a4a 3a1c08 f0d890');
  E('savanna', 'Охотничий топор', 'th', 6, 'woodgrain', '5a3a20 3a2410 e8c880');
  E('savanna', 'Бивень', 'st', 6, 'marble', 'f0ead8 d8c8a0 a89878');
  // --- ножевой кейс «Клинок»: выпадают только ножи, все 16 видов
  const KV = v => ({ val: v });
  E('knives', 'Полевая сталь', 'kn', 2, 'brushed', '7a8088 4e545c a8b0b8', Object.assign(M(1, 0.3), KV(1.5)));
  E('knives', 'Тёмный анод', 'by', 2, 'solid', '2a2c34 1a1c22', Object.assign(M(0.9, 0.3), KV(1.5)));
  E('knives', 'Охотничья древесина', 'hn', 2, 'woodgrain', '6a4a2a 4a3018 8a6a3c', Object.assign(M(0.4, 0.5), KV(1.5)));
  E('knives', 'Ржавое кукри', 'ku', 2, 'rust', '5a3018 8a4a20 c07a38', Object.assign(M(0.7, 0.55), KV(1.4)));
  E('knives', 'Цифровой лес', 'tr', 2, 'digital', '3a4a2a 28361c 566a3a 1a2412', Object.assign(M(0.6, 0.4), KV(1.5)));
  E('knives', 'Пустынный окрас', 'mc', 2, 'camo', 'a89874 8c7e5c c0b088', Object.assign(M(0.5, 0.5), KV(1.5)));
  E('knives', 'Серые полосы', 'tn', 2, 'stripes', '2a2a2e 7a7e86 b0b4bc', Object.assign(M(0.9, 0.3), KV(1.5)));
  E('knives', 'Угольная сетка', 'gt', 2, 'hex', '2c3036 6c7480 1b1e22', Object.assign(M(0.9, 0.3), KV(1.5)));
  E('knives', 'Синяя закалка', 'kr', 3, 'fade', '0a2a6a 2a7ae8 a0d0ff', Object.assign(M(1, 0.22), KV(1.3)));
  E('knives', 'Лиловый дым', 'fl', 3, 'swirl', '1a0a2a 7a3ae8 d0a0ff', Object.assign(M(1, 0.22), KV(1.3)));
  E('knives', 'Травяной сплав', 'fc', 3, 'clouds', '1a3a1a 3a8a3a a0e0a0', Object.assign(M(0.9, 0.3), KV(1.3)));
  E('knives', 'Кровавый узор', 'ks', 3, 'splash', '2a0606 b81818 ff6060', Object.assign(M(0.9, 0.3), KV(1.3)));
  E('knives', 'Шеврон', 'bf', 3, 'chevron', '14161a 3a8ae8 d0e8ff', Object.assign(M(1, 0.25), KV(1.3)));
  E('knives', 'Карбон', 'st', 3, 'carbon', '1a1a1e 3a3a42 6a6a74', Object.assign(M(0.6, 0.35), KV(1.3)));
  E('knives', 'Тигриный глаз', 'kr', 4, 'tiger', 'c8780a 1a0e04 f0b858', Object.assign(M(1, 0.22), KV(1.1)));
  E('knives', 'Электрошторм', 'bf', 4, 'plasma', '0a0a2a 2a8aff c0f0ff', { m: 1, r: 0.2, glow: true, val: 1.1 });
  E('knives', 'Сакуровая ветвь', 'tn', 4, 'sakura', '2a1018 e86a98 ffd0e0', Object.assign(M(1, 0.25), KV(1.1)));
  E('knives', 'Лавовый штык', 'by', 4, 'flame', '1a0a08 ff4a10 ffd860', { m: 1, r: 0.25, glow: true, val: 1.1 });
  E('knives', 'Нефрит', 'ku', 4, 'marble', '0a3a24 2ab070 b8ffd8', Object.assign(M(0.9, 0.2), KV(1.1)));
  E('knives', 'Дамасский узор', 'fl', 5, 'damascus', '16161a 6a6e76 e0e4ea', Object.assign(M(1, 0.2), KV(1)));
  E('knives', 'Золотая закалка', 'hn', 5, 'casehard', 'e8b030 3a2a08 fff0b0', { m: 1, r: 0.2, glow: true, val: 1 });
  E('knives', 'Тёмная материя', 'ks', 5, 'stars', '04041a 3a1a7a c08aff ff5aff', { m: 1, r: 0.2, glow: true, val: 1 });
  E('knives', 'Ледяной клинок', 'gt', 5, 'cracked', '0a2a4a 4ac8ff e8faff', { m: 1, r: 0.15, glow: true, val: 1 });
  E('knives', 'Хроматическая вспышка', 'kr', 6, 'fade', 'ff2a8a 2a8aff 2aff8a ffd02a', { m: 1, r: 0.15, glow: true, val: 1.15 });
  E('knives', 'Золотая лихорадка', 'by', 6, 'damascus', 'e8b030 7a5a10 fff4b0', { m: 1, r: 0.15, glow: true, val: 1.1 });
  E('knives', 'Бездна', 'bf', 6, 'wave', '020812 0a4a8a 4ac8ff', { m: 1, r: 0.15, glow: true, val: 1.1 });
  E('knives', 'Огненный лотос', 'ku', 6, 'flame', 'ff3a10 ffb020 fff0a0', { m: 1, r: 0.15, glow: true, val: 1.05 });
  E('knives', 'Кристальный шип', 'pd', 6, 'splash', '1a0a3a 8a4aff e0c8ff', { m: 1, r: 0.12, glow: true, val: 1 });
  // --- заводские ножи: каждый тип доступен сразу (без кейсов)
  for (const k of ['kn', 'by', 'kr', 'bf', 'fl', 'gt', 'hn', 'st', 'ku', 'tn', 'fc', 'pd', 'ks', 'th', 'tr', 'mc']) E('common', 'Заводская сталь', k, 0, 'brushed', '9aa0a8 6e747c c4cad2', M(1, 0.32));
})();
const skinsOf = (coll, tier) => SKINS.filter(s => (coll == null || s.coll === coll) && (tier == null || s.tier === tier));

// ---------- узоры (рисуются в 256×256; u — вдоль оружия) ----------
const SkinPat = {
  solid(c, w, h, p, r) { c.fillStyle = p[0]; c.fillRect(0, 0, w, h); const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,0.08)'); g.addColorStop(1, 'rgba(0,0,0,0.16)'); c.fillStyle = g; c.fillRect(0, 0, w, h); if (p[1]) { c.fillStyle = p[1]; c.fillRect(0, h * 0.45, w, h * 0.1); } },
  fade(c, w, h, p, r) { const g = c.createLinearGradient(0, 0, w, h * 0.35); g.addColorStop(0, p[0]); g.addColorStop(0.5, p[1]); g.addColorStop(1, p[2] || p[1]); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,0.05)'; for (let i = 0; i < 18; i++) c.fillRect(0, i * 14 + r() * 4, w, 2); },
  camo(c, w, h, p, r) { c.fillStyle = p[0]; c.fillRect(0, 0, w, h); for (let l = 1; l < p.length; l++) { c.fillStyle = p[l]; for (let i = 0; i < 26; i++) { c.beginPath(); const x = r() * w, y = r() * h, rx = 14 + r() * 34, ry = 8 + r() * 22, a = r() * 3; c.ellipse(x, y, rx, ry, a, 0, 6.3); c.ellipse(x + rx * 0.5, y + ry * 0.4, rx * 0.5, ry * 0.7, a + 1, 0, 6.3); c.fill(); } } },
  stripes(c, w, h, p, r) { c.fillStyle = p[0]; c.fillRect(0, 0, w, h); c.save(); c.translate(w / 2, h / 2); c.rotate(-0.55); const bw = 22 + (r() * 10) | 0; for (let x = -w; x < w; x += bw * 2) { c.fillStyle = p[1]; c.fillRect(x, -h * 2, bw, h * 4); if (p[2]) { c.fillStyle = p[2]; c.fillRect(x + bw, -h * 2, 3, h * 4); } } c.restore(); },
  hex(c, w, h, p, r) { c.fillStyle = p[0]; c.fillRect(0, 0, w, h); const s = 17, hh = s * 0.866; for (let row = -1; row < h / hh + 1; row++) for (let col = -1; col < w / (s * 1.5) + 1; col++) { const x = col * s * 1.5, y = row * hh * 2 + (col % 2 ? hh : 0); c.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; c.lineTo(x + Math.cos(a) * s * 0.92, y + Math.sin(a) * s * 0.92); } c.closePath(); const q = r(); if (q < 0.18) { c.fillStyle = p[2] || p[1]; c.globalAlpha = 0.45; c.fill(); c.globalAlpha = 1; } else if (q < 0.4) { c.fillStyle = p[1]; c.globalAlpha = 0.14; c.fill(); c.globalAlpha = 1; } c.strokeStyle = p[1]; c.lineWidth = 2; c.stroke(); } },
  splash(c, w, h, p, r) { c.fillStyle = p[0]; c.fillRect(0, 0, w, h); for (let i = 0; i < 34; i++) { c.fillStyle = p[1 + (i % (p.length - 1))]; const x = r() * w, y = r() * h, rr = 4 + r() * 20; c.beginPath(); c.arc(x, y, rr, 0, 6.3); c.fill(); for (let k = 0; k < 6; k++) { c.beginPath(); const a = r() * 6.3, d = rr + r() * 26; c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 1 + r() * 4, 0, 6.3); c.fill(); } } },
  wave(c, w, h, p, r) { c.fillStyle = p[0]; c.fillRect(0, 0, w, h); for (let y = -10; y < h + 20; y += 16) { c.beginPath(); for (let x = 0; x <= w; x += 6) { const yy = y + Math.sin(x * 0.045 + y * 0.09 + r() * 0.01) * 14; x === 0 ? c.moveTo(x, yy) : c.lineTo(x, yy); } c.strokeStyle = (y / 16 | 0) % 2 ? p[1] : (p[2] || p[1]); c.lineWidth = 6 + (y / 16 % 3); c.globalAlpha = 0.9; c.stroke(); } c.globalAlpha = 1; },
  circuit(c, w, h, p, r) { c.fillStyle = p[0]; c.fillRect(0, 0, w, h); c.lineCap = 'round'; c.lineJoin = 'round'; for (let i = 0; i < 26; i++) { let x = ((r() * w / 16) | 0) * 16, y = ((r() * h / 16) | 0) * 16; c.beginPath(); c.moveTo(x, y); const n = 2 + (r() * 4 | 0); for (let k = 0; k < n; k++) { if (k % 2) y += (r() < 0.5 ? -1 : 1) * (16 + (r() * 3 | 0) * 16); else x += (r() < 0.5 ? -1 : 1) * (16 + (r() * 4 | 0) * 16); c.lineTo(x, y); } c.strokeStyle = p[1]; c.lineWidth = 2.5; c.globalAlpha = 0.9; c.stroke(); c.globalAlpha = 1; c.fillStyle = p[2] || p[1]; c.beginPath(); c.arc(x, y, 4.5, 0, 6.3); c.fill(); } },
  scales(c, w, h, p, r) { c.fillStyle = p[0]; c.fillRect(0, 0, w, h); const s = 26; for (let row = -1; row < h / (s * 0.55) + 1; row++) for (let col = -1; col < w / s + 1; col++) { const x = col * s + (row % 2 ? s / 2 : 0), y = row * s * 0.55; const g = c.createRadialGradient(x, y - s * 0.2, 2, x, y, s * 0.62); g.addColorStop(0, p[(row + col) % 2 ? 1 : 2] || p[1]); g.addColorStop(1, p[0]); c.fillStyle = g; c.beginPath(); c.arc(x, y, s * 0.56, 0, 6.3); c.fill(); c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = 1.5; c.stroke(); } },
  flame(c, w, h, p, r) { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, p[0]); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, w, h); for (let layer = 0; layer < 3; layer++) for (let i = 0; i < 12; i++) { const x = r() * w, hh = h * (0.4 + r() * 0.6) * (1 - layer * 0.22), ww = 10 + r() * 26; const gr = c.createLinearGradient(0, h, 0, h - hh); gr.addColorStop(0, layer === 2 ? (p[2] || p[1]) : p[1]); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.beginPath(); c.moveTo(x - ww, h); c.bezierCurveTo(x - ww, h - hh * 0.5, x + ww * 0.4, h - hh * 0.6, x, h - hh); c.bezierCurveTo(x + ww * 0.2, h - hh * 0.5, x + ww, h - hh * 0.4, x + ww, h); c.fill(); } },
  dots(c, w, h, p, r) { c.fillStyle = p[0]; c.fillRect(0, 0, w, h); const s = 22; for (let y = 0; y < h + s; y += s) for (let x = 0; x < w + s; x += s) { const rr = 3 + 5 * (0.5 + 0.5 * Math.sin(x * 0.04 + y * 0.03)); c.fillStyle = p[1]; c.beginPath(); c.arc(x + (y / s % 2 ? s / 2 : 0), y, rr, 0, 6.3); c.fill(); c.fillStyle = p[2] || p[1]; c.beginPath(); c.arc(x + (y / s % 2 ? s / 2 : 0) - 1, y - 1, rr * 0.35, 0, 6.3); c.fill(); } },
  swirl(c, w, h, p, r) { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, p[0]); g.addColorStop(1, p[0]); c.fillStyle = g; c.fillRect(0, 0, w, h); for (let i = 0; i < 46; i++) { c.save(); c.translate(r() * w, r() * h); c.rotate(r() * 3.14); c.beginPath(); c.ellipse(0, 0, 20 + r() * 70, 6 + r() * 18, 0, 0, 6.3); c.strokeStyle = p[1 + (i % 2)]; c.globalAlpha = 0.16 + r() * 0.24; c.lineWidth = 3 + r() * 12; c.stroke(); c.restore(); } c.globalAlpha = 1; },
  checker(c, w, h, p, r) { const s = 32; for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) { c.fillStyle = ((x + y) / s) % 2 ? p[0] : p[1]; c.fillRect(x, y, s, s); } c.strokeStyle = p[2] || '#000'; c.lineWidth = 2; for (let x = 0; x < w; x += s) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } },
  tiger(c, w, h, p, r) { c.fillStyle = p[0]; c.fillRect(0, 0, w, h); c.lineCap = 'round'; for (let i = 0; i < 18; i++) { let x = r() * w, y = -10; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (r() - 0.5) * 36; y += 20 + r() * 20; c.lineTo(x, y); } c.strokeStyle = p[1]; c.lineWidth = 6 + r() * 12; c.globalAlpha = 0.9; c.stroke(); c.strokeStyle = p[2] || p[1]; c.lineWidth = 2; c.globalAlpha = 0.6; c.stroke(); } c.globalAlpha = 1; },
  tri(c, w, h, p, r) { const s = 34; for (let y = -1; y < h / s + 1; y++) for (let x = -1; x < w / s + 1; x++) for (let k = 0; k < 2; k++) { const x0 = x * s, y0 = y * s; c.beginPath(); if (k) { c.moveTo(x0 + s, y0); c.lineTo(x0 + s, y0 + s); c.lineTo(x0, y0 + s); } else { c.moveTo(x0, y0); c.lineTo(x0 + s, y0); c.lineTo(x0, y0 + s); } c.closePath(); c.fillStyle = p[(r() * p.length) | 0]; c.globalAlpha = 0.55 + r() * 0.45; c.fill(); c.globalAlpha = 1; c.strokeStyle = 'rgba(255,255,255,0.18)'; c.lineWidth = 1; c.stroke(); } },
  topo(c, w, h, p, r) { c.fillStyle = p[0]; c.fillRect(0, 0, w, h); for (let b = 0; b < 4; b++) { const cx = r() * w, cy = r() * h, ph = r() * 6; for (let k = 1; k < 9; k++) { c.beginPath(); for (let a = 0; a <= 6.3; a += 0.15) { const rr = k * 11 * (1 + 0.18 * Math.sin(a * 3 + ph) + 0.1 * Math.sin(a * 5 + ph * 2)); const x = cx + Math.cos(a) * rr * 1.5, y = cy + Math.sin(a) * rr; a === 0 ? c.moveTo(x, y) : c.lineTo(x, y); } c.strokeStyle = k % 3 ? p[1] : (p[2] || p[1]); c.globalAlpha = 0.8; c.lineWidth = 2; c.stroke(); } } c.globalAlpha = 1; },
  carbon(c, w, h, p, r) { c.fillStyle = p[0]; c.fillRect(0, 0, w, h); const s = 8; for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) { const k = ((x + y) / s) % 2; const g = c.createLinearGradient(x, y, x + s, y + s); g.addColorStop(0, k ? p[1] : 'rgba(0,0,0,0.45)'); g.addColorStop(1, k ? 'rgba(0,0,0,0.35)' : p[1]); c.globalAlpha = 0.55; c.fillStyle = g; c.fillRect(x, y, s - 1, s - 1); } c.globalAlpha = 1; if (p[2]) { c.fillStyle = p[2]; c.fillRect(0, h * 0.47, w, h * 0.04); } },
  damascus(c, w, h, p, r) { c.fillStyle = p[0]; c.fillRect(0, 0, w, h); for (let y = -20; y < h + 20; y += 5) { c.beginPath(); for (let x = 0; x <= w; x += 4) { const yy = y + Math.sin(x * 0.05 + y * 0.12) * 9 + Math.sin(x * 0.13 + y * 0.05) * 4; x ? c.lineTo(x, yy) : c.moveTo(x, yy); } c.strokeStyle = ((y / 5) | 0) % 3 === 0 ? (p[2] || p[1]) : p[1]; c.globalAlpha = 0.55 + ((y / 5) % 2) * 0.25; c.lineWidth = 2.2; c.stroke(); } c.globalAlpha = 1; },
  casehard(c, w, h, p, r) { c.fillStyle = p[0]; c.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, rr = 14 + r() * 40, g = c.createRadialGradient(x, y, 1, x, y, rr); g.addColorStop(0, p[1 + (i % (p.length - 1))]); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = 0.55; c.fillStyle = g; c.fillRect(x - rr, y - rr, rr * 2, rr * 2); } c.globalAlpha = 1; },
  marble(c, w, h, p, r) { c.fillStyle = p[0]; c.fillRect(0, 0, w, h); for (let i = 0; i < 9; i++) { let x = r() * w, y = r() * h; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 14; k++) { x += (r() - 0.3) * 26; y += (r() - 0.5) * 20; c.lineTo(x, y); } c.strokeStyle = p[1 + (i % (p.length - 1))]; c.globalAlpha = 0.7; c.lineWidth = 1 + r() * 3; c.stroke(); } for (let i = 0; i < 4; i++) { const x = r() * w, y = r() * h, rr = 30 + r() * 50, g = c.createRadialGradient(x, y, 2, x, y, rr); g.addColorStop(0, 'rgba(255,255,255,0.18)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.globalAlpha = 1; c.fillStyle = g; c.fillRect(x - rr, y - rr, rr * 2, rr * 2); } c.globalAlpha = 1; },
  geo(c, w, h, p, r) { c.fillStyle = p[0]; c.fillRect(0, 0, w, h); for (let i = 0; i < 34; i++) { const x = r() * w, y = r() * h, n = 3 + (r() * 2 | 0); c.beginPath(); for (let k = 0; k < n; k++) { const a = r() * 6.3, d = 14 + r() * 40; c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } c.closePath(); c.fillStyle = p[1 + (i % (p.length - 1))]; c.globalAlpha = 0.4 + r() * 0.5; c.fill(); c.globalAlpha = 1; c.strokeStyle = 'rgba(255,255,255,0.15)'; c.stroke(); } },
  rust(c, w, h, p, r) { c.fillStyle = p[0]; c.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { const x = r() * w, y = r() * h, rr = 3 + r() * 18; c.fillStyle = i % 3 ? p[1] : (p[2] || p[1]); c.globalAlpha = 0.25 + r() * 0.5; c.beginPath(); c.ellipse(x, y, rr, rr * (0.4 + r() * 0.6), r() * 3, 0, 6.3); c.fill(); } c.globalAlpha = 1; for (let i = 0; i < 60; i++) { c.fillStyle = 'rgba(20,10,5,0.35)'; c.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); } },
  brushed(c, w, h, p, r) { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, p[0]); g.addColorStop(1, p[1] || p[0]); c.fillStyle = g; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y++) { c.fillStyle = `rgba(255,255,255,${r() * 0.09})`; c.fillRect(0, y, w, 1); c.fillStyle = `rgba(0,0,0,${r() * 0.08})`; c.fillRect(0, y + 0.5, w, 1); } if (p[2]) { c.fillStyle = p[2]; c.fillRect(0, h * 0.4, w, h * 0.06); c.fillRect(0, h * 0.52, w, h * 0.02); } },
  hazard(c, w, h, p, r) { c.fillStyle = p[0]; c.fillRect(0, 0, w, h); c.save(); c.rotate(-0.7); c.fillStyle = p[1]; for (let x = -w * 2; x < w * 2; x += 44) c.fillRect(x, -h * 2, 22, h * 4); c.restore(); for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(r() * w, r() * h, 2 + r() * 8, 1 + r() * 2); } },
  leopard(c, w, h, p, r) { c.fillStyle = p[0]; c.fillRect(0, 0, w, h); for (let i = 0; i < 46; i++) { const x = r() * w, y = r() * h, rr = 8 + r() * 9; c.strokeStyle = p[1]; c.lineWidth = 3 + r() * 3; c.beginPath(); c.arc(x, y, rr, 0.4, 5.6); c.stroke(); c.fillStyle = p[2] || p[1]; c.globalAlpha = 0.35; c.beginPath(); c.arc(x, y, rr * 0.6, 0, 6.3); c.fill(); c.globalAlpha = 1; } },
  sakura(c, w, h, p, r) { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, p[0]); g.addColorStop(1, p[3] || p[0]); c.fillStyle = g; c.fillRect(0, 0, w, h); c.strokeStyle = p[2] || '#3a2418'; c.lineWidth = 5; c.beginPath(); c.moveTo(-10, h * 0.7); c.bezierCurveTo(w * 0.3, h * 0.4, w * 0.6, h * 0.9, w + 10, h * 0.35); c.stroke(); for (let i = 0; i < 30; i++) { const x = r() * w, y = r() * h, s = 6 + r() * 8; c.save(); c.translate(x, y); c.rotate(r() * 6.3); c.fillStyle = p[1]; for (let k = 0; k < 5; k++) { c.rotate(1.2566); c.beginPath(); c.ellipse(s * 0.6, 0, s * 0.6, s * 0.38, 0, 0, 6.3); c.fill(); } c.fillStyle = '#ffe08a'; c.beginPath(); c.arc(0, 0, s * 0.2, 0, 6.3); c.fill(); c.restore(); } },
  plasma(c, w, h, p, r) { c.fillStyle = p[0]; c.fillRect(0, 0, w, h); for (let i = 0; i < 10; i++) { let x = r() * w, y = r() * h; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 12; k++) { x += (r() - 0.2) * 30; y += (r() - 0.5) * 28; c.lineTo(x, y); } c.strokeStyle = p[1]; c.shadowColor = p[1]; c.shadowBlur = 10; c.lineWidth = 2 + r() * 2; c.globalAlpha = 0.9; c.stroke(); c.strokeStyle = p[2] || '#fff'; c.shadowBlur = 0; c.lineWidth = 1; c.stroke(); } c.globalAlpha = 1; c.shadowBlur = 0; },
  clouds(c, w, h, p, r) { c.fillStyle = p[0]; c.fillRect(0, 0, w, h); for (let l = 1; l < p.length; l++) for (let i = 0; i < 16; i++) { const x = r() * w, y = r() * h, rr = 24 + r() * 42, g = c.createRadialGradient(x, y, rr * 0.2, x, y, rr); g.addColorStop(0, p[l]); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = 0.8; c.fillStyle = g; c.fillRect(x - rr, y - rr, rr * 2, rr * 2); } c.globalAlpha = 1; },
  woodgrain(c, w, h, p, r) { c.fillStyle = p[0]; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 2) { c.strokeStyle = r() < 0.3 ? (p[2] || p[1]) : p[1]; c.globalAlpha = 0.25 + r() * 0.3; c.lineWidth = 1 + r() * 2; c.beginPath(); for (let x = 0; x <= w; x += 8) { const yy = y + Math.sin(x * 0.02 + y * 0.05) * 6 + Math.sin(x * 0.08) * 1.5; x ? c.lineTo(x, yy) : c.moveTo(x, yy); } c.stroke(); } c.globalAlpha = 1; for (let i = 0; i < 3; i++) { const x = r() * w, y = r() * h; c.strokeStyle = p[2] || p[1]; c.lineWidth = 2; for (let k = 1; k < 6; k++) { c.beginPath(); c.ellipse(x, y, k * 9, k * 4, 0, 0, 6.3); c.stroke(); } } },
  chevron(c, w, h, p, r) { c.fillStyle = p[0]; c.fillRect(0, 0, w, h); const s = 30; for (let x = -s; x < w + s; x += s) { c.beginPath(); for (let y = -s; y < h + s; y += s) { c.moveTo(x, y); c.lineTo(x + s * 0.5, y + s * 0.5); c.lineTo(x, y + s); } c.strokeStyle = (x / s) % 2 ? p[1] : (p[2] || p[1]); c.lineWidth = 8; c.stroke(); } },
  lattice(c, w, h, p, r) { c.fillStyle = p[0]; c.fillRect(0, 0, w, h); c.strokeStyle = p[1]; c.lineWidth = 3; for (let k = -h; k < w + h; k += 24) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k + h, h); c.moveTo(k, h); c.lineTo(k + h, 0); c.stroke(); } c.fillStyle = p[2] || p[1]; for (let y = 0; y < h; y += 24) for (let x = 0; x < w; x += 24) if (r() < 0.18) c.fillRect(x + 9, y + 9, 6, 6); },
  cracked(c, w, h, p, r) { c.fillStyle = p[0]; c.fillRect(0, 0, w, h); c.lineCap = 'round'; for (let i = 0; i < 22; i++) { let x = r() * w, y = r() * h; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (r() - 0.5) * 40; y += (r() - 0.5) * 40; c.lineTo(x, y); } c.strokeStyle = p[1]; c.shadowColor = p[1]; c.shadowBlur = 8; c.lineWidth = 1.5 + r() * 2; c.stroke(); } c.shadowBlur = 0; },
  stars(c, w, h, p, r) { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, p[0]); g.addColorStop(1, p[1]); c.fillStyle = g; c.fillRect(0, 0, w, h); for (let i = 0; i < 5; i++) { const x = r() * w, y = r() * h, rr = 26 + r() * 40, gg = c.createRadialGradient(x, y, 1, x, y, rr); gg.addColorStop(0, p[3] || p[1]); gg.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = 0.35; c.fillStyle = gg; c.fillRect(x - rr, y - rr, rr * 2, rr * 2); } for (let i = 0; i < 120; i++) { const x = r() * w, y = r() * h, s = r() * 2.2; c.fillStyle = p[2] || '#fff'; c.globalAlpha = 0.4 + r() * 0.6; c.beginPath(); c.arc(x, y, s, 0, 6.3); c.fill(); } c.globalAlpha = 1; },
  zebra(c, w, h, p, r) { c.fillStyle = p[0]; c.fillRect(0, 0, w, h); c.fillStyle = p[1]; for (let i = 0; i < 14; i++) { c.beginPath(); const y = i * 20; c.moveTo(0, y); for (let x = 0; x <= w; x += 12) c.lineTo(x, y + Math.sin(x * 0.05 + i) * 8 + Math.sin(x * 0.2 + i * 3) * 3); for (let x = w; x >= 0; x -= 12) c.lineTo(x, y + 7 + Math.sin(x * 0.05 + i) * 8 + Math.sin(x * 0.17 + i * 2) * 3 + r() * 3); c.fill(); } },
  digital(c, w, h, p, r) { const s = 16, ph = r() * 9; for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) { const v = (Math.sin(x * 0.045 + ph) + Math.cos(y * 0.06 + ph * 0.7) + r() * 1.6) / 3.6 + 0.5; c.fillStyle = p[Math.min(p.length - 1, Math.max(0, Math.floor(v * p.length)))]; c.fillRect(x, y, s, s); } },
};
function drawSkinTexture(skin, wear, variant) {
  const seed = (variant | 0) * 7919 + skin.id.length * 131 + skin.name.charCodeAt(0) * 17, r = mulberry32(seed);
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d');
  (SkinPat[skin.pat] || SkinPat.solid)(c, 256, 256, skin.pal, r);
  // потёртости
  if (wear > 0.01) {
    const n = Math.floor(wear * 46);
    for (let i = 0; i < n; i++) { const x = r() * 256, y = r() * 256, rr = 8 + r() * 36; const g = c.createRadialGradient(x, y, 1, x, y, rr); g.addColorStop(0, `rgba(24,16,8,${wear * 0.34})`); g.addColorStop(1, 'rgba(24,16,8,0)'); c.fillStyle = g; c.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    const sc = Math.floor(wear * wear * 150 + wear * 24);
    c.lineCap = 'round'; for (let i = 0; i < sc; i++) { c.strokeStyle = `rgba(${215 + r() * 30 | 0},${215 + r() * 30 | 0},${220 + r() * 30 | 0},${0.25 + r() * 0.5})`; c.lineWidth = 0.5 + r() * 1.3; c.beginPath(); const x = r() * 256, y = r() * 256, a = r() * 6.3, l = 4 + r() * 26 * (0.5 + wear); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
    if (wear > 0.3) { const n2 = Math.floor((wear - 0.3) * 36); for (let i = 0; i < n2; i++) { c.fillStyle = `rgba(${135 + r() * 30 | 0},${140 + r() * 30 | 0},${146 + r() * 30 | 0},${0.55 + r() * 0.3})`; c.beginPath(); const x = r() * 256, y = r() * 256, s = 2 + r() * 8 * wear; c.moveTo(x, y); for (let k = 0; k < 6; k++) c.lineTo(x + (r() - 0.5) * s * 2.4, y + (r() - 0.5) * s * 2); c.closePath(); c.fill(); } }
    c.fillStyle = `rgba(112,106,98,${wear * 0.22})`; c.fillRect(0, 0, 256, 256);
  }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t;
}

// ---------- материалы и применение скина к модели оружия ----------
const Skins = {
  texCache: {}, matCache: {},
  tex(skin, wear, variant) { const k = skin.id + '|' + wearIdx(wear) + '|' + (variant % 4); return this.texCache[k] || (this.texCache[k] = drawSkinTexture(skin, [0.03, 0.11, 0.26, 0.42, 0.7][wearIdx(wear)], variant % 4)); },
  material(spec, role) {
    const skin = SKIN_BY_ID[spec.skinId]; if (!skin) return null;
    const wi = wearIdx(spec.wear), k = skin.id + '|' + wi + '|' + (spec.seed % 4) + '|' + role;
    if (this.matCache[k]) return this.matCache[k];
    const tex = this.tex(skin, spec.wear, spec.seed), wf = [0.03, 0.11, 0.26, 0.42, 0.7][wi];
    const m = new THREE.MeshStandardMaterial({ map: tex, metalness: lerp(skin.m, 0.25, wf * 0.7), roughness: clamp(skin.r + wf * 0.5, 0.1, 0.95), envMapIntensity: 1.0, color: role === 'furn' ? 0xdddddd : 0xffffff });
    if (skin.glow) { m.emissive = new THREE.Color(0xffffff); m.emissiveMap = tex; m.emissiveIntensity = 0.28 * (1 - wf * 0.6); }
    return this.matCache[k] = m;
  },
  applyToGun(group, spec) {
    group.traverse(m => {
      if (!m.isMesh) return; const r = m.userData.role; if (r !== 'body' && r !== 'furn') return;
      if (!m.userData.defMat) m.userData.defMat = m.material;
      m.material = (spec && SKIN_BY_ID[spec.skinId]) ? this.material(spec, r) : m.userData.defMat;
    });
  },
  // скины ботов: детерминированно по зерну модели
  botSpec(model, kind) {
    const u = model.userData; if (u.botSeed == null) u.botSeed = Math.random() * 1e6 | 0; u.botSkins = u.botSkins || {};
    if (kind in u.botSkins) return u.botSkins[kind];
    const r = mulberry32(u.botSeed + kind.length * 977 + kind.charCodeAt(0));
    let spec = null;
    if (r() < 0.55) { const pool = SKINS.filter(s => s.weapon === kind && s.tier <= 4); if (pool.length) { const sk = pool[(r() * pool.length) | 0]; spec = { skinId: sk.id, wear: r(), seed: (r() * 1000) | 0, st: false }; } }
    return u.botSkins[kind] = spec;
  },
  value(spec) { const sk = SKIN_BY_ID[spec.skinId]; if (!sk) return 0; return Math.max(1, Math.round(TIER_BASE[sk.tier] * sk.val * WEARS[wearIdx(spec.wear)].mul * (spec.st ? 1.6 : 1))); },
  name(spec) { const sk = SKIN_BY_ID[spec.skinId]; if (!sk) return WNAME[spec.weapon] || ''; return (spec.st ? 'StatTrak™ ' : '') + (isKnife(sk.weapon) ? '★ ' : '') + WNAME[sk.weapon] + ' | ' + sk.name; },
};
SkinHook = {
  knifeKind() { const it = Store.equipped('knife'); return it ? SKIN_BY_ID[it.skinId].weapon : 'knife'; },
  specFor(kind) { const it = Store.equipped(slotOf(kind)); return (it && SKIN_BY_ID[it.skinId].weapon === kind) ? it : null; },
  applyView(kind) { const it = View.items[kind]; if (!it) return; const item = this.specFor(kind); const key = item ? item.uid + ':' + item.wear : 0; if (it.gun.userData.skinKey === key) return; it.gun.userData.skinKey = key; Skins.applyToGun(it.gun, item); },
  applyAllViews() { for (const k in View.items) { View.items[k].gun.userData.skinKey = -1; } if (View.current) this.applyView(View.current); },
  refresh() { View.stale = true; this.applyAllViews(); },
  applyBot(model, kind) {
    if (!SKIN_BY_ID || CAT[kind] === 'nade') return;
    const spec = model.userData.human ? this.specFor(kind) : Skins.botSpec(model, kind);
    Skins.applyToGun(model.userData.gun, spec);
  },
};

// ---------- превью (3D-миниатюры через render target) ----------
const Preview = {
  ready: false, rt: null, scene: null, cam: null, guns: {}, queue: [], cache: {}, busy: false,
  init() {
    if (this.ready) return; this.ready = true;
    this.scene = new THREE.Scene(); this.scene.environment = scene.environment;
    this.cam = new THREE.PerspectiveCamera(24, 2, 0.05, 20);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x888899, 0.9));
    const k = new THREE.DirectionalLight(0xffffff, 2.0); k.position.set(1.2, 1.6, 2.2); this.scene.add(k);
    const f = new THREE.DirectionalLight(0xaaccff, 0.8); f.position.set(-2, 0.4, 1.2); this.scene.add(f);
  },
  gun(kind) { return this.guns[kind] || (this.guns[kind] = buildGun(kind)); },
  // spec: {skinId?, wear, seed, weapon}; возвращает canvas w×h
  render(spec, w, h, yaw, pitch) {
    this.init();
    if (!this.rt || this.rt.width !== w || this.rt.height !== h) { this.rt && this.rt.dispose(); this.rt = new THREE.WebGLRenderTarget(w, h, { samples: 4, encoding: THREE.sRGBEncoding }); this.rt.texture.encoding = THREE.sRGBEncoding; }
    const kind = spec.weapon || (SKIN_BY_ID[spec.skinId] || {}).weapon || 'rifle', g = this.gun(kind);
    Skins.applyToGun(g, spec.skinId ? spec : null);
    for (const k in this.guns) { if (this.guns[k].parent) this.scene.remove(this.guns[k]); }
    g.rotation.set(pitch || 0, Math.PI / 2 + (yaw == null ? -0.4 : yaw), 0); g.position.set(0, 0, 0); g.updateMatrixWorld(true); this.scene.add(g);
    const box = new THREE.Box3().setFromObject(g), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
    g.position.sub(c); g.updateMatrixWorld(true);
    const fit = Math.max(sz.x / (w / h), sz.y) * 0.5 / Math.tan(this.cam.fov * DEG / 2) * 1.12 + sz.z * 0.5;
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.cam.position.set(0, 0, fit); this.cam.lookAt(0, 0, 0);
    const prevRT = renderer.getRenderTarget(), prevAuto = renderer.autoClear, prevCol = renderer.getClearColor(new THREE.Color()), prevA = renderer.getClearAlpha();
    renderer.setRenderTarget(this.rt); renderer.autoClear = true; renderer.setClearColor(0x000000, 0); renderer.clear();
    renderer.render(this.scene, this.cam);
    const buf = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(this.rt, 0, 0, w, h, buf);
    renderer.setRenderTarget(prevRT); renderer.autoClear = prevAuto; renderer.setClearColor(prevCol, prevA);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const ctx = cv.getContext('2d'), id = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) id.data.set(buf.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    ctx.putImageData(id, 0, 0); return cv;
  },
  key(spec, w) { return (spec.skinId || spec.weapon) + '|' + wearIdx(spec.wear == null ? 0.1 : spec.wear) + '|' + ((spec.seed || 0) % 4) + '|' + w; },
  url(spec, w, h) { const k = this.key(spec, w); return this.cache[k] || (this.cache[k] = this.render(spec, w || 256, h || 128).toDataURL('image/png')); },
  // ленивая подстановка: ставит <img>.src по очереди, не фризя кадр
  lazy(img, spec, w, h) { const k = this.key(spec, w || 256); if (this.cache[k]) { img.src = this.cache[k]; return; } this.queue.push({ img, spec, w: w || 256, h: h || 128 }); this.pump(); },
  pump() { if (this.busy) return; this.busy = true; const step = () => { let n = 0; const t0 = performance.now(); while (this.queue.length && (n < 2 || performance.now() - t0 < 5)) { const q = this.queue.shift(); if (!q.img.isConnected) continue; try { q.img.src = this.url(q.spec, q.w, q.h); } catch (e) { console.warn('preview', e); } n++; } if (this.queue.length) requestAnimationFrame(step); else this.busy = false; }; requestAnimationFrame(step); },
};

// ---------- хранилище: инвентарь, кредиты, кейсы ----------
const SAVE_KEY = 'flashpoint_save_v2';
const Store = {
  state: null, listeners: [], dirty: false, saveTimer: 0, cloud: null, cloudWriting: false, cloudReady: false, cloudMsg: '',
  fresh() {
    const s = { v: 2, ts: Date.now(), credits: 2500, keys: 3, cases: { desert: 2, neon: 1 }, items: [], equip: {}, uid: 1, stats: { matches: 0, wins: 0, kills: 0, opened: 0, contracts: 0, bestUid: 0 }, daily: { day: 0, bought: [] }, lastBonus: 0, kills: {} };
    this.state = s;
    for (const id of ['common_0', 'common_3', 'common_1']) this.addItem({ skinId: id, wear: 0.3 + Math.random() * 0.5, seed: (Math.random() * 1000) | 0, st: false, src: 'start' }, true);
    this.migrate();
    return s;
  },
  // выдаёт керамбит и штык M9 всем (в том числе старым сохранениям) и надевает керамбит, если нож не выбран
  migrate() {
    const s = this.state; if (!s || s.starterKnives) return;
    s.starterKnives = 1;
    const mk = w => SKINS.find(k => k.coll === 'common' && k.weapon === w && k.tier === 0 && k.name === 'Заводская сталь');
    const kr = mk('karambit'), by = mk('bayonet'); if (!kr || !by) return;
    const a = this.addItem({ skinId: kr.id, wear: 0.08, seed: 11, st: false, src: 'start' }, true);
    this.addItem({ skinId: by.id, wear: 0.08, seed: 12, st: false, src: 'start' }, true);
    if (!s.equip || !s.equip.knife) { s.equip = s.equip || {}; s.equip.knife = a.uid; }
    this.dirty = true;
  },
  load() {
    let raw = null; try { raw = localStorage.getItem(SAVE_KEY); } catch (e) { }
    if (raw) { try { const s = JSON.parse(raw); if (s && s.v === 2) { this.state = s; this.migrate(); return; } } catch (e) { } }
    this.fresh();
  },
  on(fn) { this.listeners.push(fn); },
  emit(what) { for (const f of this.listeners) { try { f(what); } catch (e) { console.error(e); } } },
  save() { this.state.ts = Date.now(); this.dirty = true; clearTimeout(this.saveTimer); this.saveTimer = setTimeout(() => this.flush(), 350); },
  flush() { if (!this.dirty) return; this.dirty = false; try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.state)); } catch (e) { } this.pushCloud(); },
  async initCloud() {
    try {
      if (typeof claude === 'undefined' || !claude.use) return;
      const db = await claude.use('db'), user = await claude.use('user'); if (!db || !user) return;
      const id = await user.id(); if (!id) return;
      this.cloud = db.doc('data/users/' + id + '/flashpoint_save');
      const snap = await this.cloud.get(); this.cloudReady = true;
      const d = snap.exists ? snap.data() : null;
      if (d && d.json) {
        let cs = null; try { cs = JSON.parse(d.json); } catch (e) { }
        if (cs && cs.v === 2 && (cs.ts || 0) > (this.state.ts || 0)) { this.state = cs; this.migrate(); try { localStorage.setItem(SAVE_KEY, d.json); } catch (e) { } this.emit('cloud'); SkinHook.applyAllViews(); this.cloudMsg = 'Прогресс загружен из облака'; return; }
      }
      this.cloudMsg = 'Облачное сохранение активно'; this.dirty = true; this.pushCloud();
    } catch (e) { console.warn('cloud', e); }
  },
  async pushCloud() {
    if (!this.cloud || !this.cloudReady) return; if (this.cloudWriting) { this.pendingCloud = true; return; }
    this.cloudWriting = true;
    try { await this.cloud.set({ json: JSON.stringify(this.state), ts: this.state.ts }); } catch (e) { console.warn('cloud write', e); }
    this.cloudWriting = false; if (this.pendingCloud) { this.pendingCloud = false; setTimeout(() => this.pushCloud(), 1500); }
  },
  get credits() { return this.state.credits; },
  add(n) { this.state.credits = Math.max(0, Math.round(this.state.credits + n)); this.save(); this.emit('credits'); },
  addItem(spec, silent) { const it = { uid: this.state.uid++, skinId: spec.skinId, wear: spec.wear, seed: spec.seed, st: !!spec.st, stKills: 0, src: spec.src || '', t: Date.now() }; this.state.items.push(it); if (!silent) { this.save(); this.emit('items'); } return it; },
  item(uid) { return this.state.items.find(i => i.uid === uid); },
  skin(item) { return SKIN_BY_ID[item.skinId]; },
  equipped(slot) { const uid = this.state.equip[slot]; if (!uid) return null; const it = this.item(uid); if (!it || !SKIN_BY_ID[it.skinId] || SKIN_BY_ID[it.skinId].slot !== slot) { delete this.state.equip[slot]; return null; } return it; },
  equip(uid) { const it = this.item(uid); if (!it) return; const w = SKIN_BY_ID[it.skinId].slot; if (this.state.equip[w] === uid) delete this.state.equip[w]; else this.state.equip[w] = uid; this.save(); SkinHook.refresh(); this.emit('equip'); },
  isEquipped(uid) { const it = this.item(uid); return !!it && this.state.equip[SKIN_BY_ID[it.skinId].slot] === uid; },
  sellValue(it) { return Math.max(1, Math.round(Skins.value(it) * 0.85)); },
  sell(uids) { let tot = 0; for (const u of uids) { const it = this.item(u); if (!it) continue; if (this.isEquipped(u)) { const w = SKIN_BY_ID[it.skinId].slot; delete this.state.equip[w]; } tot += this.sellValue(it); this.state.items = this.state.items.filter(i => i.uid !== u); } this.state.credits += tot; this.save(); SkinHook.applyAllViews(); this.emit('items'); return tot; },
  // --- генерация выпадения
  rollWear(rng) { let r = rng() * 1, a = 0; for (const w of WEARS) { a += w.w; if (r <= a + 1e-9) return w.lo + rng() * (w.hi - w.lo); } return 0.5 + rng() * 0.5; },
  rollCase(caseId, rng) {
    rng = rng || Math.random; let r = rng(), acc = 0, tier = 2;
    for (const t of [6, 5, 4, 3, 2]) { acc += TIERS[t].w; if (r < acc) { tier = t; break; } }
    const pool = skinsOf(caseId, tier); const sk = pool[(rng() * pool.length) | 0];
    return { skinId: sk.id, wear: this.rollWear(rng), seed: (rng() * 1000) | 0, st: rng() < 0.1 };
  },
  buyCase(id, n) { n = n || 1; const c = COLLECTIONS[id]; const cost = c.price * n; if (this.state.credits < cost) return false; this.state.credits -= cost; this.state.cases[id] = (this.state.cases[id] || 0) + n; this.save(); this.emit('credits'); return true; },
  buyKey(n) { n = n || 1; const cost = KEY_PRICE * n; if (this.state.credits < cost) return false; this.state.credits -= cost; this.state.keys += n; this.save(); this.emit('credits'); return true; },
  canOpen(id) { return (this.state.cases[id] || 0) > 0 && this.state.keys > 0; },
  // открывает кейс: списывает кейс+ключ, возвращает предмет
  openCase(id) { if (!this.canOpen(id)) return null; this.state.cases[id]--; this.state.keys--; const spec = this.rollCase(id); spec.src = 'case:' + id; const it = this.addItem(spec, true); this.state.stats.opened++; this.noteBest(it); this.save(); this.emit('items'); return it; },
  noteBest(it) { const b = this.item(this.state.stats.bestUid); if (!b || Skins.value(it) > Skins.value(b)) this.state.stats.bestUid = it.uid; },
  // --- контракт обмена: 10 предметов одного ранга -> 1 предмет следующего
  contract(uids) {
    if (uids.length !== 10) return null; const items = uids.map(u => this.item(u)); if (items.some(i => !i)) return null;
    const tier = SKIN_BY_ID[items[0].skinId].tier; if (items.some(i => SKIN_BY_ID[i.skinId].tier !== tier) || tier >= 5) return null;
    const colls = {}; let avg = 0; for (const it of items) { const sk = SKIN_BY_ID[it.skinId]; colls[sk.coll] = (colls[sk.coll] || 0) + 1; avg += it.wear / 10; }
    const out = []; for (const c in colls) for (const s of skinsOf(c, tier + 1)) if (!isKnife(s.weapon) || tier + 1 < 6) out.push({ s, w: colls[c] });
    if (!out.length) return null; let tot = out.reduce((a, o) => a + o.w, 0), r = Math.random() * tot, pick = out[0].s; for (const o of out) { r -= o.w; if (r <= 0) { pick = o.s; break; } }
    for (const u of uids) { if (this.isEquipped(u)) { delete this.state.equip[SKIN_BY_ID[this.item(u).skinId].slot]; } }
    this.state.items = this.state.items.filter(i => !uids.includes(i.uid));
    const it = this.addItem({ skinId: pick.id, wear: clamp(avg + (Math.random() - 0.5) * 0.06, 0, 1), seed: (Math.random() * 1000) | 0, st: false, src: 'contract' }, true);
    this.state.stats.contracts++; this.noteBest(it); this.save(); SkinHook.applyAllViews(); this.emit('items'); return it;
  },
  // --- ежедневный рынок
  dayNum() { return Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000); },
  offers() {
    const d = this.dayNum(), r = mulberry32(d * 2654435761 % 4294967296), list = [];
    const pool = SKINS.filter(s => s.tier >= 1 && s.tier <= 5);
    for (let i = 0; i < 8; i++) { const sk = pool[(r() * pool.length) | 0]; const spec = { skinId: sk.id, wear: this.rollWear(r), seed: (r() * 1000) | 0, st: r() < 0.12 }; list.push({ id: d + '-' + i, spec, price: Math.round(Skins.value(spec) * 1.25) }); }
    return list;
  },
  boughtToday() { if (this.state.daily.day !== this.dayNum()) { this.state.daily = { day: this.dayNum(), bought: [] }; } return this.state.daily.bought; },
  buyOffer(o) { const b = this.boughtToday(); if (b.includes(o.id) || this.state.credits < o.price) return null; this.state.credits -= o.price; b.push(o.id); const s = Object.assign({}, o.spec, { src: 'market' }); const it = this.addItem(s, true); this.save(); this.emit('items'); return it; },
  dailyBonus() { const d = this.dayNum(); if (this.state.lastBonus !== d) { this.state.lastBonus = d; this.state.credits += 300; this.save(); return 300; } return 0; },
  // --- события игры
  onKill(weapon) {
    this.state.stats.kills++; const it = this.equipped(slotOf(WEAPONS[weapon] ? WEAPONS[weapon].kind : weapon)); if (it && it.st) it.stKills++; this.kills = (this.kills || 0) + 1; this.dirtyKills = true;
  },
  matchEnd(r) {
    const s = this.state.stats; s.matches++; if (r.won) s.wins++;
    const credits = (r.won ? 420 : 160) + r.kills * 14 + r.roundsWon * 18;
    this.state.credits += credits;
    // трофей: выпадение из общего пула с шансами
    const x = Math.random(); let tier = x < 0.62 ? 1 : x < 0.9 ? 2 : x < 0.985 ? 3 : 4; if (r.won && Math.random() < 0.25) tier = Math.min(4, tier + 1);
    const pool = SKINS.filter(sk => sk.tier === tier && !isKnife(sk.weapon)); const sk = pool[(Math.random() * pool.length) | 0];
    const drop = this.addItem({ skinId: sk.id, wear: this.rollWear(Math.random), seed: (Math.random() * 1000) | 0, st: Math.random() < 0.08, src: 'drop' }, true);
    this.noteBest(drop);
    // шанс выпадения кейса
    let caseDrop = null; if (Math.random() < 0.55) { caseDrop = CASE_IDS[(Math.random() * CASE_IDS.length) | 0]; this.state.cases[caseDrop] = (this.state.cases[caseDrop] || 0) + 1; }
    this.save(); this.emit('items'); return { credits, drop, caseDrop };
  },
};
Store.load();
window.addEventListener('pagehide', () => Store.flush()); window.addEventListener('beforeunload', () => Store.flush());
setTimeout(() => Store.initCloud(), 400);
