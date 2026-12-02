/* LisinaShop — витрина. Обычные адреса (History API), корзина и избранное в localStorage.
   Заказы и оплата идут через сервер (/api). Без сервера (LS_API = '') работает демо. */
(function () {
  'use strict';

  var PRODUCTS = window.LS_PRODUCTS || [];
  var PARTS = window.LS_PARTS || {};
  var PAGES = window.LS_PAGES || {};
  var byId = {};
  var bySlug = {};
  /* Цены, заданные на сайте поверх Tilda (её API отдаёт свою цену при каждом открытии): эта цена видна на сайте и уходит в корзину.
     24.11.2026: филлер PILULYA MOLECULAR LIPID — 1 499 ₽ без старой цены (в Tilda стоит 1 490 ₽, там поправить вручную). */
  var PRICE_FIX = { '595861466273': 1499 };
  function fixPrice(p) { if (PRICE_FIX[p.id]) { p.price = PRICE_FIX[p.id]; p.old = 0; } }
  PRODUCTS.forEach(function (p) { fixPrice(p); byId[p.id] = p; bySlug[p.slug] = p; });

  var FREE_SHIP = 4500;
  var app = document.getElementById('app');

  /* Настройки сборки: LS_BASE (папка сайта), LS_SITE (полный адрес для canonical), LS_API ('' = демо без сервера) */
  var BASE = window.LS_BASE || '/';
  var SITE = String(window.LS_SITE || '').replace(/\/+$/, '');
  var API = typeof window.LS_API === 'string' ? window.LS_API : '/api';
  var DEMO = !API;
  var PRERENDER = !!window.LS_PRERENDER;
  /* Режим «внутри страницы Tilda»: адреса через #/, картинки с внешнего адреса, оформление в корзине Tilda */
  var TILDA = window.LS_MODE === 'tilda';
  var HASH = window.LS_ROUTING === 'hash';
  var ASSET_BASE = window.LS_ASSET_BASE || BASE;
  /* Ссылка на чат техподдержки в MAX. Пока её нет, кнопка MAX открывает форму вопроса (как на старом сайте) */
  var MAX_URL = window.LS_MAX_URL || '';

  /* Разделы каталога повторяют страницы lisinashop.ru. Полки идут в том же порядке, что на Tilda;
     номер полки — группа товаров Tilda (storepartuid), состав и порядок товаров берутся из data/products.js (LS_PARTS) */
  var SECTIONS = {
    pilulya_prof: { title: 'Pilulya Prof', lead: 'Профессиональная линия PILULYA для салонов и мастеров: шампунь, маска, лосьон-концентрат и колор-добавки, которые берегут волосы во время окрашивания.',
      shelves: [['Профессиональная линия', '926658578592'], ['Добавки', '870102572382'], ['Гиалуроновые мисты', '137248273552']] },
    pilulya: { title: 'Уход дома', lead: 'Средства PILULYA для домашнего ухода: серия с феромонами, Cloud of Love, уход для роста волос, мисты и парфюмированные кремы.',
      shelves: [['Серия с феромонами', '607263580471'], ['Серия Cloud of Love', '724367431762'], ['Серия для роста волос и постковид', '451135886322'], ['Мист и парфюм', '137248273552'], ['Кремы для рук и тела', '897377975092']] },
    badi: { title: 'Бады', lead: 'Активы и ингредиенты для создания уходовой косметики своими руками. У каждого указаны INCI, рекомендованный ввод и pH.',
      shelves: [['Бады', '957178389161'], ['Увлажняющие функциональные активы', '929553320771'], ['Масла для волос', '934719894231'], ['ПАВ и эмульгаторы', '633110686221'], ['Протеины и аминокислоты', '193185097271'], ['Липиды', '795498095471'], ['Водорастворимые и масляные экстракты CO2', '194568811531'], ['Силиконы и плёнкообразователи', '352549965931'], ['Консерванты, загустители, кислоты', '891778197451'], ['Базовые компоненты, Teaser', '838877989631'], ['Бокс тритментолога', '795663430411']] },
    rezept: { title: 'Сборники', lead: 'Авторские рецепты и протоколы Татьяны Лисиной в электронном формате. Ссылка приходит на почту сразу после оплаты.',
      shelves: [['', '315090565642']] },
    /* Страница акции «Рапунцель» (16–22 ноября): филлер, серии Cloud of Love и для роста волос, без подарочного набора.
       Запись после «Уход дома», чтобы новые товары этих групп попадали в «Уход дома». skip/only — см. shelfItems */
    rapunzel: { title: 'Хочешь волосы как у Рапунцель?', lead: 'Акция 16–22 ноября. Филлер, серия Cloud of Love и серия для роста волос PILULYA по специальным ценам.', nav: 'akzia',
      shelves: [['Серия Cloud of Love', '724367431762', { skip: ['279717742663'], add: ['595861466273'] }],['Серия для роста волос и постковид', '451135886322']] },
    /* Страница акции «Мамины руки» (22–30 ноября): все кремы для рук и тела и все мисты с наборами, как в группах Tilda */
    mama: { title: 'Мамины руки заботились о тебе. Теперь твоя очередь', lead: 'Акция 22–30 ноября. Парфюмированные кремы для рук и тела, гиалуроновые мисты и подарочные наборы PILULYA по специальным ценам.', nav: 'akzia',
      shelves: [['Кремы для рук и тела', '897377975092'], ['Гиалуроновые мисты', '137248273552']] }
  };
  var MAIN = { prof: 'pilulya_prof', home: 'pilulya', badi: 'badi', rezept: 'rezept' };
  var INFO = { payment: 'delivery', oferta: 'oferta', politika: 'politika', 'politika-konfidenczialnosti': 'politika-konfidenczialnosti', garant: 'garant' };
  var SALE_LEAD = 'Выгодные наборы PILULYA. Количество акционных наборов ограничено.';

  function asset(p) { return /^(https?:|\/|data:)/.test(p) ? p : ASSET_BASE + p; }
  function link(path) { return HASH ? '#/' + path : BASE + path; }
  /* Адреса как на Tilda: /badi, /payment…, окно товара — /<страница>/tproduct/<номер>-<uid>-<slug> */
  function productPath(p) { return p.oldPath ? p.oldPath.replace(/^\/+/, '') : (MAIN[p.cat] || 'pilulya_prof') + '/tproduct/0-' + p.id + '-' + p.slug; }
  var U = {
    home: function () { return link(''); },
    section: function (key) { return link(key); },
    catalog: function () { return link('pilulya_prof'); },
    product: function (id) { var p = byId[id]; return p ? link(productPath(p)) : link(''); },
    page: function (slug) { return link(slug); },
    order: function (id) { return link('order/' + id + '/'); }
  };

  var REVIEWS = [
    { n: 'Людмила Чеснокова', r: 'колорист, Архангельск', t: 'Отличные компоненты. Заказываю постоянно, только здесь. Если всё сделать правильно, получается рабочий продукт, который быстро восстанавливает волосы. Все мои блондинки обожают эту косметику.' },
    { n: 'Евгения Крюкова', r: 'руководитель салона, Волгодонск', t: 'Заказываю бады для создания индивидуальных масок для клиентов. Качество и упаковка продукции отличные. Клиенты стоят в очереди за нашими масками. Спасибо за знания и такую шикарную продукцию!' },
    { n: 'Муяссара Курбанова', r: 'парикмахер-колорист, Калуга', t: 'Не первый раз беру в этом надёжном магазине БАДы для изготовления уходовой косметики. Всегда хорошо упаковано, доставка в срок. На продукцию нареканий не было и нет.' },
    { n: 'Александра Филина', r: 'парикмахер, Мытищи', t: 'Очень нравятся в работе все концентраты. Прохожу все обучения у Татьяны. Работать стала увереннее, применяю знания и БАДы. Заметила, что увеличила свой чек услуг.' },
    { n: 'Татьяна Игнатова', r: 'женский мастер', t: 'Прошла обучение на курсе «Тритментолог-лаборант» и активно использую БАДы в работе. Делаю собственную косметику для волос. Очень качественные продукты — я и мои клиенты в восторге от результата.' },
    { n: 'Екатерина Гусева', r: 'мастер', t: 'Уже два года заказываю активы с сайта LisinaShop и всегда уверена, что качество отличное. Все составы рабочие! Вижу результат на своих клиентах.' },
    { n: 'Елена Петренко', r: 'мастер по наращиванию, Междуреченск', t: 'Курс «Тритментолог» — это просто восхищение. Теперь я могу сама делать косметику для волос! Все активы куплены в этом магазине, и они работают на 100%.' },
    { n: 'Олеся Горелова', r: 'парикмахер-колорист', t: 'Пользуюсь косметикой от LisinaShop уже почти год и всегда довольна продукцией и доставкой. Огромная благодарность за ваш магазин!' }
  ];

  /* ---------- Утилиты ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  /* Журнал на экране для проверки на телефоне: открыть сайт с ?lsdebug=1 (до закрытия вкладки), выключить — ?lsdebug=0 */
  var DEBUG = false;
  try {
    var dq = location.search.match(/[?&]lsdebug=([01])/);
    if (dq) sessionStorage.setItem('ls_debug', dq[1]);
    DEBUG = sessionStorage.getItem('ls_debug') === '1';
  } catch (e) { DEBUG = /[?&]lsdebug=1/.test(location.search); }
  /* Журнал переходов пишется всегда: последние 120 событий во вкладке (sessionStorage, никуда не отправляется) переживают
     перезагрузку. Сбой на телефоне: в той же вкладке открыть lisinashop.ru/?lsdebug=1 — журнал вместе с прошлыми событиями на экране */
  var JKEY = 'ls_journal', journal = [];
  try { journal = JSON.parse(sessionStorage.getItem(JKEY) || '[]'); if (!Array.isArray(journal)) journal = []; } catch (e) { journal = []; }
  var dbgBox = null;
  function dbgShow() {
    if (!DEBUG || !document.body) return;
    if (!dbgBox) {
      dbgBox = document.createElement('pre');
      dbgBox.style.cssText = 'position:fixed;left:4px;right:4px;bottom:4px;z-index:2147483647;max-height:45vh;overflow:auto;margin:0;padding:6px 8px;background:rgba(0,0,0,.86);color:#9f9;font:10px/1.35 ui-monospace,Menlo,monospace;white-space:pre-wrap;word-break:break-all;border-radius:8px;-webkit-overflow-scrolling:touch';
      document.body.appendChild(dbgBox);
    }
    dbgBox.textContent = journal.join('\n');
    dbgBox.scrollTop = dbgBox.scrollHeight;
  }
  function dbg(msg) {
    var t = new Date();
    journal.push(t.toTimeString().slice(0, 8) + '.' + ('00' + t.getMilliseconds()).slice(-3) + ' ' + String(msg).slice(0, 300));
    if (journal.length > 120) journal = journal.slice(-120);
    try { sessionStorage.setItem(JKEY, JSON.stringify(journal)); } catch (e) {}
    dbgShow();
  }
  // какой чужой скрипт вызвал смену адреса: первый адрес в стеке, кроме app.js
  function callerScript() {
    var s = String(new Error().stack || '').split('\n');
    for (var i = 0; i < s.length; i++) {
      var m = s[i].match(/(https?:\/\/[^\s()]+?):\d+:\d+/);
      if (m && m[1].indexOf('/assets/app.js') === -1) return m[1].replace(/^https?:\/\//, '').replace(/\?.*$/, '').slice(-70);
    }
    return '?';
  }
  window.addEventListener('error', function (e) { dbg('ERROR ' + e.message + ' @' + String(e.filename || '').split('/').pop().split('?')[0] + ':' + e.lineno); });
  window.addEventListener('unhandledrejection', function (e) { dbg('REJECT ' + (e.reason && e.reason.message || e.reason)); });
  window.addEventListener('pageshow', function (e) { if (e.persisted) dbg('pageshow из кэша ' + location.href); });
  window.addEventListener('pagehide', function () { dbg('pagehide ' + location.href); });
  window.addEventListener('hashchange', function (e) { dbg('hashchange ' + String(e.oldURL || '').replace(/^[^#]*/, '') + ' → ' + location.hash); }, true);
  window.addEventListener('popstate', function () { dbg('popstate ' + location.hash); }, true);
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href], [data-action]');
    dbg('click ' + (a ? (a.getAttribute('href') || '[' + a.getAttribute('data-action') + ']') : e.target.tagName) + (e.defaultPrevented ? ' (prevented)' : ''));
  }, true);
  dbg('load ' + location.href + ' ref=' + String(document.referrer || '-').slice(0, 60) + ' | ' + navigator.userAgent.replace(/^Mozilla\/5\.0 /, '').slice(0, 120) + ' ' + innerWidth + 'x' + innerHeight);
  /* Родные pushState/replaceState: сайт меняет адрес ими в обход обёрток (пиксель Facebook на странице Tilda подменяет
     history.pushState). Вызовы чужих скриптов пишем в журнал с именем скрипта */
  var NATIVE_HIST = {}, ownHist = false;
  ['pushState', 'replaceState'].forEach(function (k) {
    var HPr = window.History && History.prototype;
    if (!HPr || typeof HPr[k] !== 'function') return;
    var orig = NATIVE_HIST[k] = HPr[k];
    function logged(target, base) {
      return function (s, t, u) {
        var r = base.apply(target === 'proto' ? this : history, arguments);
        try { dbg(k + ' ' + u + ' → ' + location.hash + ' [' + (ownHist ? 'сайт' : callerScript()) + ']'); } catch (e) {}
        return r;
      };
    }
    try {
      HPr[k] = logged('proto', orig);
      // обёртка, поставленная раньше нас прямо на history (fbevents.js), зовёт родной метод мимо прототипа: оборачиваем и её
      if (Object.prototype.hasOwnProperty.call(history, k)) history[k] = logged('own', history[k]);
    } catch (e) {}
  });

  function money(n) { return Number(n).toLocaleString('ru-RU', { maximumFractionDigits: 2 }) + ' ₽'; }
  function norm(s) { return String(s || '').toLowerCase().replace(/ё/g, 'е'); }
  function icon(id, cls) { return '<svg class="i' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><use href="#' + id + '"/></svg>'; }
  function fox(cls) { return '<svg class="' + (cls || 'fox') + '" viewBox="0 0 64 64" aria-hidden="true"><use href="#fox"/></svg>'; }
  function plural(n, a, b, c) { var m = n % 10, h = n % 100; return (m === 1 && h !== 11) ? a : (m >= 2 && m <= 4 && (h < 12 || h > 14)) ? b : c; }
  function find(part) { part = norm(part); for (var i = 0; i < PRODUCTS.length; i++) if (norm(PRODUCTS[i].title).indexOf(part) !== -1) return PRODUCTS[i]; return null; }
  function pick(list) { return list.map(find).filter(Boolean); }
  function isDigital(p) { return p.cat === 'rezept'; }
  function minPrice(p) { return p.opts ? Math.min.apply(null, p.opts.values.map(function (v) { return v.price; })) : p.price; }
  function optPrice(p, opt) { return p.opts && p.opts.values[opt] ? p.opts.values[opt].price : p.price; }
  /* Кремы «Назначение…» заведены в Tilda с вариантом «Вес: 100 / 350», а это банки 150 и 350 мл (поправка 22.11).
     Меняется только подпись на сайте: в корзину Tilda вариант уходит как записан в Tilda. Когда там вариант
     переименуют в «Объем» и поставят 150, правило перестанет срабатывать само */
  var CREAM_PART = '897377975092', CREAM_ML = { '100': '150' };
  function creamMl(p) { return !!p.opts && /^\s*вес\s*$/i.test(p.opts.title) && (PARTS[CREAM_PART] || []).indexOf(p.id) !== -1; }
  function optName(p) { return creamMl(p) ? 'Объём' : p.opts.title; }
  function optLabel(p, opt) {
    if (!p.opts || !p.opts.values[opt]) return '';
    var label = String(p.opts.values[opt].label);
    if (creamMl(p)) return (CREAM_ML[label] || label) + ' мл';
    var unit = /вес/i.test(p.opts.title) ? ' г' : /объ/i.test(p.opts.title) ? ' мл' : '';
    return label + unit;
  }
  /* Объём или вес для карточки: варианты товара, иначе поле «Характеристики» из Tilda */
  function volOf(p) {
    if (p.opts) return /вес|объ/i.test(p.opts.title) ? p.opts.values.map(function (v, i) { return optLabel(p, i); }).join(' · ') : '';
    var c = (p.chars || []).filter(function (x) { return /^(объ[её]м|вес)$/i.test(x[0]); })[0];
    return c ? c[1] : '';
  }
  /* Остаток как в Tilda: null — количество не ведётся, 0 — нет в наличии. closed — товар снят с витрины в Tilda */
  function stockOf(p, opt) {
    if (p.closed) return 0;
    var v = p.opts ? p.opts.values[opt || 0] : null;
    var q = v ? v.qty : p.qty;
    return q == null ? Infinity : q;
  }
  function firstOpt(p) {
    if (!p.opts) return 0;
    for (var i = 0; i < p.opts.values.length; i++) if (stockOf(p, i) > 0) return i;
    return 0;
  }
  function inStock(p) { return stockOf(p, firstOpt(p)) > 0; }
  function img(p, i) { return p.images[i || 0] || ''; }
  function imgTag(src, alt, extra) {
    return src ? '<img src="' + esc(asset(src)) + '" alt="' + esc(alt || '') + '" loading="lazy" decoding="async"' + (extra || '') + '>' : '';
  }
  function textBtn(action, label) {
    return '<button type="button" class="link-arrow linklike" data-action="' + action + '">' + label + '</button>';
  }

  /* Достаём INCI, ввод и pH из описания актива */
  function specOf(p) {
    if (p._spec) return p._spec;
    var spec = {};
    String(p.html || '').split(/<br\s*\/?>|<\/?p>|<\/li>/i).forEach(function (line) {
      var t = line.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      var m = t.match(/^(INCI|Ввод|pH)\s*:\s*(.+)$/i);
      if (m && !spec[m[1].toLowerCase()]) spec[m[1].toLowerCase()] = m[2].trim();
    });
    p._spec = spec;
    return spec;
  }

  /* ---------- Хранилище ---------- */
  function load(key, def) { try { var v = JSON.parse(localStorage.getItem(key)); return v == null ? def : v; } catch (e) { return def; } }
  function save(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* хранилище недоступно — работаем в памяти */ } }
  var cart = load('ls_cart', []).filter(function (l) { return l && byId[l.id]; });
  var favs = load('ls_fav', []).filter(function (id) { return byId[id]; });

  function keyOf(id, opt) { return id + ':' + (opt || 0); }
  function lineByKey(key) { for (var i = 0; i < cart.length; i++) if (keyOf(cart[i].id, cart[i].opt) === key) return cart[i]; return null; }
  function qtyOf(id, opt) { var l = lineByKey(keyOf(id, opt)); return l ? l.qty : 0; }
  function cartTotal() { return cart.reduce(function (s, l) { return s + optPrice(byId[l.id], l.opt) * l.qty; }, 0); }
  function cartCount() { return cart.reduce(function (s, l) { return s + l.qty; }, 0); }
  function cartDigitalOnly() { return cart.length > 0 && cart.every(function (l) { return isDigital(byId[l.id]); }); }

  function addToCart(id, opt) {
    opt = opt || 0;
    var l = lineByKey(keyOf(id, opt));
    if ((l ? l.qty : 0) >= stockOf(byId[id], opt)) { toast(l ? 'Больше нет в наличии' : 'Нет в наличии', 'i-x'); return; }
    if (l) l.qty += 1; else cart.push({ id: id, opt: opt, qty: 1 });
    save('ls_cart', cart);
    cartChanged(id, true);
  }
  function setQty(key, qty) {
    var l = lineByKey(key);
    if (!l) return;
    var id = l.id;
    if (qty > l.qty && qty > stockOf(byId[id], l.opt)) { toast('Больше нет в наличии', 'i-x'); return; }
    if (qty <= 0) cart.splice(cart.indexOf(l), 1); else l.qty = qty;
    save('ls_cart', cart);
    cartChanged(id);
  }
  function toggleFav(id) {
    var i = favs.indexOf(id);
    if (i === -1) favs.push(id); else favs.splice(i, 1);
    save('ls_fav', favs);
    var on = i === -1;
    $all('[data-fav="' + id + '"]').forEach(function (b) {
      b.classList.toggle('is-fav', on);
      b.setAttribute('aria-pressed', on);
      b.innerHTML = icon(on ? 'i-heart-fill' : 'i-heart');
    });
    updateBadges(false, on);
    if (on) toast('Сохранено в избранном', 'i-heart-fill', 'Открыть', 'go-favs');
    if (route().name === 'favorites') render();
  }

  /* ---------- Значки в шапке ---------- */
  function bump(el) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
  function updateBadges(bumpCart, bumpFav) {
    var c = cartCount() + (TILDA ? tildaCount() : 0); // вместе с товарами, уже перенесёнными в корзину Tilda
    $all('[data-cart-count]').forEach(function (b) { b.textContent = c; b.hidden = !c; if (bumpCart) bump(b); });
    $all('[data-cart-sum]').forEach(function (b) { b.textContent = cartCount() ? money(cartTotal()) : ''; });
    $all('[data-fav-count]').forEach(function (b) { b.textContent = favs.length; b.hidden = !favs.length; if (bumpFav) bump(b); });
  }

  function cartChanged(id, added) {
    updateBadges(added);
    $all('[data-foot="' + id + '"]').forEach(function (el) { el.innerHTML = footInner(byId[id]); });
    var buy = $('[data-buy="' + id + '"]');
    if (buy) buy.outerHTML = buyBlock(byId[id], pdpOpt);
    if (!$('#cart').hidden) renderCart();
    if (route().name === 'checkout') { checkoutState.quote = null; refreshQuote(); }
    if (added && $('#cart').hidden) toast('В корзине: ' + byId[id].title, 'i-check', 'Корзина', 'open-cart');
  }

  /* ---------- Карточка ---------- */
  function marks(p) {
    var out = '';
    if (p.mark === 'NEW') out += '<span class="mark">New</span>';
    else if (p.mark) out += '<span class="mark mark--sale">' + esc(p.mark.replace('-', '−')) + '</span>';
    var pm = promoMark(p);
    if (pm) out += '<span class="mark mark--sale mark--event">' + esc(pm) + '</span>';
    else if (p.old > 0 && !/^-/.test(p.mark)) out +='<span class="mark mark--sale">−' + Math.round((1 - p.price / p.old) * 100) + '%</span>';
    if (isDigital(p)) out += '<span class="mark mark--soft">PDF</span>';
    return out ? '<div class="card__marks">' + out + '</div>' : '';
  }
  // зачёркнутая старая цена; у товаров страницы идущей акции с плашкой (mark в PROMOS) её не показываем — только цену сейчас
  function oldPrice(p) { return p.old > 0 && !onPromoPage(p) ? p.old : 0; }
  function priceHTML(p) {
    var old = oldPrice(p);
    return '<div class="price"><b>' + (p.opts ? 'от ' : '') + money(minPrice(p)) + '</b>' + (old ? '<s>' + money(old) + '</s>' : '') + '</div>';
  }
  function stepper(key, q, light) {
    return '<div class="stepper' + (light ? ' stepper--light' : '') + '"><button type="button" data-action="dec" data-key="' + key + '" aria-label="Уменьшить количество">' + icon('i-minus') + '</button><span aria-live="polite">' + q + '</span><button type="button" data-action="inc" data-key="' + key + '" aria-label="Увеличить количество">' + icon('i-plus') + '</button></div>';
  }
  function footInner(p) {
    var o = firstOpt(p);
    var q = qtyOf(p.id, o);
    var ctrl = q ? stepper(keyOf(p.id, o), q)
      : stockOf(p, o) > 0 ? '<button type="button" class="add" data-action="add" data-id="' + p.id + '" data-opt="' + o + '" aria-label="Добавить в корзину: ' + esc(p.title) + '">' + icon('i-plus') + '</button>'
      : '<span class="card__out">Нет в наличии</span>';
    return priceHTML(p) + ctrl;
  }
  function favBtn(p, cls) {
    var on = favs.indexOf(p.id) !== -1;
    return '<button type="button" class="icon-btn ' + cls + (on ? ' is-fav' : '') + '" data-action="fav" data-fav="' + p.id + '" aria-pressed="' + on + '" aria-label="В избранное">' + icon(on ? 'i-heart-fill' : 'i-heart') + '</button>';
  }
  function card(p, label) {
    var spec = p.cat === 'badi' ? specOf(p) : null;
    var sub = label == null ? p.sub : label;
    var line = spec && spec.inci ? '<p class="card__inci" title="' + esc(spec.inci) + '">INCI: ' + esc(spec.inci) + '</p>' : '';
    var vol = volOf(p);
    if (vol) line = '<p class="card__vol">' + esc(vol) + '</p>' + line;
    return '<article class="card">' +
      '<a class="card__media" href="' + U.product(p.id) + '" aria-label="' + esc(p.title) + '">' + imgTag(img(p, 0), p.title) + marks(p) + '</a>' +
      favBtn(p, 'card__fav') +
      '<div class="card__body">' + (sub ? '<span class="card__sub">' + esc(sub) + '</span>' : '') +
      '<a class="card__title" href="' + U.product(p.id) + '">' + esc(p.title) + '</a>' + line +
      '<div class="card__foot" data-foot="' + p.id + '">' + footInner(p) + '</div></div></article>';
  }

  /* ---------- Роутинг ---------- */
  var lastHashRel = '';
  // forcedHash — адрес, на который сайт только что перешёл сам: страница выбирается по нему, даже если браузер адрес не сменил.
  // pinHash — наш адрес, который браузер стёр и вернуть не дал: пока строка пустая, открытой считается эта страница
  var pinHash = '';
  function route(forcedHash) {
    var rel;
    if (HASH) {
      var h = forcedHash != null ? forcedHash : (pinHash && (!location.hash || location.hash === '#') ? pinHash : location.hash);
      if (!h || h === '#' || h === '#/') lastHashRel = '';
      else if (h.indexOf('#/') === 0) lastHashRel = decodeURIComponent(h.slice(2));
      rel = lastHashRel; // чужие якоря Tilda (#order, #rec…) страницу не меняют
    } else {
      rel = location.pathname;
      if (rel.indexOf(BASE) === 0) rel = rel.slice(BASE.length);
    }
    rel = rel.replace(/index\.html$/, '').replace(/^\/+|\/+$/g, '');
    if (!rel) return { name: 'home' };
    var parts = rel.split('/');
    var m = rel.match(/^(?:([a-z0-9_]+)\/)?tproduct\/\d+-(\d+)(?:-|$)/);
    if (m && byId[m[2]]) return { name: 'product', id: m[2], page: m[1] || '' };
    if (parts.length === 1) {
      if (SECTIONS[rel]) return { name: 'section', key: rel };
      if (rel === 'akzia' || rel === 'contakt' || rel === 'checkout' || rel === 'favorites') return { name: rel };
      if (INFO[rel]) return { name: 'page', slug: rel };
      // адреса прошлой версии витрины
      if (rel === 'pilulya_1') return { name: 'section', key: 'pilulya' }; // служебные страницы Tilda
      if (rel === 'teaser_1' || rel === 'teaser2') return { name: 'section', key: 'badi' };
      if (rel === 'catalog') return { name: 'section', key: 'pilulya_prof' };
      if (rel === 'delivery') return { name: 'page', slug: 'payment' };
      if (rel === 'contacts') return { name: 'contakt' };
      // закончившиеся акции (old_money 1–9 ноября, «Попадай в цвет» 10–16 ноября): ссылки на них ведут в «Акции»
      if (rel === 'old_money' || rel === 'black_akzia') return { name: 'akzia' };
    }
    if (parts[0] === 'catalog' && parts.length === 2) {
      if (parts[1] === 'sale') return { name: 'akzia' };
      if (MAIN[parts[1]]) return { name: 'section', key: MAIN[parts[1]] };
    }
    if (parts[0] === 'product' && parts.length === 2 && bySlug[parts[1]]) return { name: 'product', id: bySlug[parts[1]].id, page: '' };
    if (parts[0] === 'order' && parts.length <= 2) return { name: 'order', oid: parts[1] || '' };
    return { name: 'notfound' };
  }
  function routeKey(r) { return r.name + ':' + (r.key || r.slug || r.oid || ''); }
  function urlFor(r) {
    if (r.name === 'home' || r.name === 'notfound') return U.home();
    if (r.name === 'section') return U.section(r.key);
    if (r.name === 'page') return U.page(r.slug);
    if (r.name === 'order') return U.order(r.oid);
    return U.page(r.name);
  }
  /* Под окном товара открыта страница раздела, где он стоит (как на Tilda) */
  function baseOf(r) {
    if (SECTIONS[r.page]) return { name: 'section', key: r.page };
    if (r.page === 'akzia') return { name: 'akzia' };
    return { name: 'section', key: MAIN[byId[r.id].cat] || 'pilulya_prof' };
  }

  var pdpOpt = 0;
  var lastOrder = null;

  /* Возможности сервера (оплата, СДЭК). В демо сервера нет, поэтому всё «готово» сразу. */
  var shop = { state: DEMO ? 'ready' : 'loading', payments: false, cdek: false, delivery: false, pickupCity: 'Волгоград' };
  function loadShop() {
    if (DEMO || PRERENDER) return;
    fetch(API + '/config', { headers: { accept: 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error('config'); return r.json(); })
      .then(function (c) {
        shop.payments = !!c.payments; shop.cdek = !!c.cdek; shop.delivery = !!c.delivery;
        shop.pickupCity = c.pickupCity || shop.pickupCity;
        if (c.freeShippingFromRub) FREE_SHIP = c.freeShippingFromRub;
        shop.state = 'ready';
      })
      .catch(function () { shop.state = 'error'; })
      .then(function () { if (route().name === 'checkout') render(); });
  }

  /* ---------- Заголовки страниц, canonical, Open Graph, микроразметка ---------- */
  function plainText(h) { return String(h || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim(); }
  function clip(s, n) {
    s = String(s || '').trim();
    if (s.length <= n) return s;
    var c = s.slice(0, n);
    return c.slice(0, Math.max(c.lastIndexOf(' '), 40)).replace(/[,.;:\s-]+$/, '') + '…';
  }
  function absUrl(path) {
    var a = asset(path);
    return /^https?:/.test(a) ? a : (SITE || location.origin) + a;
  }
  function setTag(sel, make, attrs) {
    var el = document.head.querySelector(sel);
    if (!el) { el = document.createElement(make); document.head.appendChild(el); }
    Object.keys(attrs).forEach(function (k) { el.setAttribute(k, attrs[k]); });
    return el;
  }
  function setMeta(m) {
    document.title = m.title;
    if (TILDA) return; // на странице Tilda описание, canonical и запрет индексации задаёт сама Tilda
    var url = SITE ? SITE + location.pathname.replace(/(.)\/+$/, '$1') : '';
    setTag('meta[name="description"]', 'meta', { name: 'description', content: m.description });
    if (url) setTag('link[rel="canonical"]', 'link', { rel: 'canonical', href: url });
    else { var c = document.head.querySelector('link[rel="canonical"]'); if (c) c.remove(); }
    var og = { 'og:title': m.title, 'og:description': m.description, 'og:type': m.type || 'website', 'og:site_name': 'LisinaShop', 'og:locale': 'ru_RU', 'og:image': absUrl(m.image || 'assets/img/hero-wide.webp') };
    if (url) og['og:url'] = url;
    Object.keys(og).forEach(function (k) { setTag('meta[property="' + k + '"]', 'meta', { property: k, content: og[k] }); });
    var rb = document.head.querySelector('meta[data-dyn="robots"]');
    if (m.noindex) setTag('meta[data-dyn="robots"]', 'meta', { name: 'robots', content: 'noindex,nofollow', 'data-dyn': 'robots' });
    else if (rb) rb.remove();
    var ld = document.head.querySelector('script[type="application/ld+json"]');
    if (m.ld) {
      if (!ld) { ld = document.createElement('script'); ld.type = 'application/ld+json'; document.head.appendChild(ld); }
      ld.textContent = JSON.stringify(m.ld);
    } else if (ld) ld.remove();
  }

  var HOME_DESC = 'Интернет-магазин LisinaShop: косметика PILULYA для волос, активы и БАДы для создания уходовой косметики, сборники рецептов. Бесплатная доставка СДЭК от 4 500 ₽.';
  function metaFor(r) {
    var home = SITE || location.origin;
    if (r.name === 'home') {
      return { title: 'LisinaShop — профессиональная косметика PILULYA, активы и рецепты для волос', description: HOME_DESC,
        ld: { '@context': 'https://schema.org', '@type': 'Organization', name: 'LisinaShop', legalName: 'ООО «ЛИСИНА»', url: home + BASE, logo: absUrl('assets/img/hero-wide.webp'), email: 'info@lisinashop.ru', telephone: '+7 927 510-30-30', taxID: '3460085337', sameAs: ['https://t.me/lisinashopGroop'] } };
    }
    if (r.name === 'section') return { title: SECTIONS[r.key].title + ' — купить в LisinaShop', description: SECTIONS[r.key].lead };
    if (r.name === 'akzia') return { title: 'Акции — LisinaShop', description: SALE_LEAD + ' Бесплатная доставка СДЭК от 4 500 ₽.' };
    if (r.name === 'contakt') return { title: 'Контакты — LisinaShop', description: 'Телефон, почта и техподдержка интернет-магазина LisinaShop в Telegram и MAX. ООО «ЛИСИНА», Волгоград.' };
    if (r.name === 'product') {
      var p = byId[r.id];
      var desc = clip((p.short ? p.short.replace(/[.\s]+$/, '') + '. ' : '') + plainText(p.html), 155);
      var ld = { '@context': 'https://schema.org', '@type': 'Product', name: p.title, image: p.images.map(absUrl), description: clip(plainText(p.html) || p.short, 300), sku: p.sku || p.id,
        offers: { '@type': 'Offer', url: home + U.product(p.id), priceCurrency: 'RUB', price: String(minPrice(p)), availability: 'https://schema.org/InStock', seller: { '@type': 'Organization', name: 'ООО «ЛИСИНА»' } } };
      if (/PILULYA/i.test(p.title)) ld.brand = { '@type': 'Brand', name: 'PILULYA' };
      return { title: p.title + ' — купить в LisinaShop', description: desc || HOME_DESC, image: p.images[0], type: 'product', ld: ld };
    }
    if (r.name === 'page') {
      var pg = PAGES[INFO[r.slug]] || {};
      return { title: (pg.title || 'Информация') + ' — LisinaShop', description: pg.description || HOME_DESC };
    }
    if (r.name === 'checkout') return { title: 'Оформление заказа — LisinaShop', description: HOME_DESC, noindex: true };
    if (r.name === 'order') return { title: 'Ваш заказ — LisinaShop', description: HOME_DESC, noindex: true };
    if (r.name === 'favorites') return { title: 'Избранное — LisinaShop', description: HOME_DESC, noindex: true };
    return { title: 'Страница не найдена — LisinaShop', description: HOME_DESC, noindex: true };
  }

  var renderedKey = '';
  var renderedRoute = null;
  var productOpen = false;
  function render(resetScroll, rr) {
    var r = rr || route();
    closeAll(true);
    if (r.name === 'product') {
      if (!renderedKey) { renderBase(baseOf(r)); if (resetScroll) scrollTop(); }
      showProduct(byId[r.id]);
    } else if (productOpen && routeKey(r) === renderedKey) {
      hideProduct();
      if (r.name === 'favorites') renderBase(r);
    } else {
      hideProduct();
      renderBase(r);
      if (resetScroll) scrollTop();
    }
    setMeta(metaFor(r));
  }

  /* Страница под окном товара. Блок техподдержки — на каждой странице, кроме оформления, как на старом сайте */
  function renderBase(r) {
    renderedKey = routeKey(r);
    renderedRoute = r;
    var v;
    if (r.name === 'home') v = homeView();
    else if (r.name === 'section') v = sectionView(r.key);
    else if (r.name === 'akzia') v = akziaView();
    else if (r.name === 'contakt') v = contactsView();
    else if (r.name === 'checkout') v = checkoutView();
    else if (r.name === 'favorites') v = favoritesView();
    else if (r.name === 'page') v = pageView(r.slug);
    else if (r.name === 'order') v = orderView(r.oid);
    else v = notFoundView();
    app.innerHTML = v + (r.name === 'checkout' || r.name === 'order' ? '' : supportView());
    if (r.name === 'checkout') afterCheckoutRender();
    if (r.name === 'order') startOrderPolling(r.oid);
    var nav = r.name === 'section' ? SECTIONS[r.key].nav || r.key : r.name === 'page' ? r.slug : r.name;
    $all('[data-nav]').forEach(function (a) { a.classList.toggle('is-active', a.getAttribute('data-nav') === nav); });
    setupReveal(app);
    setupMagnetic(app);
    setupPhero();
  }

  /* ---------- Окно товара (как всплывающая карточка на Tilda) ---------- */
  var pmodal = document.getElementById('pmodal');
  var productFocus = null;
  function showProduct(p) {
    $('[data-product-body]', pmodal).innerHTML = productView(p);
    if (!productOpen) {
      productFocus = document.activeElement;
      productOpen = true;
      pmodal.hidden = false;
      document.body.style.overflow = 'hidden';
      if (lenis) lenis.stop();
      setTimeout(function () { var c = $('.pmodal__close', pmodal); if (c) c.focus({ preventScroll: true }); }, 40);
    }
    pmodal.scrollTop = 0;
  }
  function hideProduct() {
    if (!productOpen && pmodal.hidden) return;
    productOpen = false;
    pmodal.hidden = true;
    $('[data-product-body]', pmodal).innerHTML = '';
    document.body.style.overflow = '';
    if (lenis && booted) lenis.start();
    if (productFocus && productFocus.focus && document.contains(productFocus)) productFocus.focus({ preventScroll: true });
    productFocus = null;
  }

  /* ---------- Общие куски страниц ---------- */
  function pageHead(title, lead, extra) {
    return '<section class="page-head"><div class="wrap">' + crumbs(esc(title)) + '<h1 class="h2">' + esc(title) + '</h1>' +
      (lead ? '<p class="lead">' + lead + '</p>' : '') + (extra || '') + '</div></section>';
  }
  function railNav(target) {
    return '<div class="rail-nav"><button type="button" data-action="rail" data-dir="-1" data-target="' + target + '" aria-label="Прокрутить назад">' + icon('i-chevron-left') + '</button><button type="button" data-action="rail" data-dir="1" data-target="' + target + '" aria-label="Прокрутить вперёд">' + icon('i-chevron') + '</button></div>';
  }
  function scrollToEl(el) {
    var y = el.getBoundingClientRect().top + (window.scrollY || 0) - (header.offsetHeight + 16);
    if (lenis) lenis.scrollTo(y); else window.scrollTo({ top: y, behavior: REDUCED ? 'auto' : 'smooth' });
  }
  // o — третий элемент полки в SECTIONS: { skip: [id…] } убирает товары группы, { only: [id…] } оставляет только эти,
  // { add: [id…] } ставит в начало полки товары из других групп
  function shelfItems(part, o) {
    var ids = (o && o.add ? o.add : []).concat(PARTS[part] || []);
    return ids.filter(function (id, i) { return ids.indexOf(id) === i; }).map(function (id) { return byId[id]; }).filter(function (p) {
      return p && (!o || ((!o.skip || o.skip.indexOf(p.id) === -1) && (!o.only || o.only.indexOf(p.id) !== -1)));
    });
  }
  // плашка идущей акции (mark в PROMOS) вместо −N%: на всех товарах её страницы и, с 24.11.2026, на всех товарах со скидкой
  // (старая цена), кроме тех, у кого своя плашка вида «−62%». Снимается сама, когда акция кончилась
  function activePromo(p) {
    var today = isoDate(new Date()), found = null;
    PROMOS.some(function (a) {
      if (a.mark && a.from <= today && a.to >= today && (!a.markSkip || a.markSkip.indexOf(p.id) === -1)) found = a;
      return !!found;
    });
    return found;
  }
  // товар стоит на странице идущей акции с плашкой
  function onPromoPage(p) {
    var a = activePromo(p), s = a && SECTIONS[a.page];
    return !!(s && s.shelves.some(function (sh) { return shelfItems(sh[1], sh[2]).indexOf(p) !== -1; }));
  }
  function promoMark(p) {
    var a = activePromo(p);
    if (!a) return '';
    return onPromoPage(p) || (p.old > 0 && !/^-/.test(p.mark || '')) ? a.mark : '';
  }
  function eNote() {
    return '<div class="note">' + icon('i-mail') + '<span>' + (TILDA
      ? 'Если вы заказываете только сборники или видеоуроки, выбирайте способ доставки «Заказ электронных сборников»: ссылки придут на почту.'
      : 'Если вы заказываете только сборники или видеоуроки, доставка не нужна: ссылки придут на почту, указанную при оформлении, сразу после оплаты.') + '</span></div>';
  }

  /* ---------- Главная: первый экран, дальше блоки в порядке старого сайта ---------- */
  function homeView() {
    // порядок с 01.12.2026 (просьба Захара): баннеры → акции проф → стартовый набор проф → всё остальное
    return promoHero(true) + promosSection(true) + kitSection() + setsSection() + noveltySection() + tilesSection() + shipBanner(true) +
      quizSection() + collabSection() + reviewsSection() + reviewFormSection();
  }

  /* Акции на первом экране: прошедшие скрываются сами, текущая стоит первой, дальше по датам.
     Баннер (img): квадрат от 1200×1200 с ровным фоном. Чтобы фото сливалось с фоном слайда:
     bg — цвета левого края фото сверху вниз (ПК), bgm — цвет его нижнего края (телефон).
     Пока баннера нет, показывается фото товара (product). sale — скидка, её выделяем крупно.
     item — слайд ведёт в карточку этого товара, а не в раздел page. markSkip — товары страницы акции без плашки mark */
  var MIST_SET = '169659347623'; // «Подарочный набор 5 ароматов - 5 настроений», заведён в Tilda 19.11, в снимке каталога его пока нет
  var PROMOS = [
    // декабрьская акция 01.12.2026: промокод заведён в Tilda, скидка считается в корзине Tilda
    { from: '2026-12-01', to: '2026-12-31', dates: 'декабрь', title: 'На твоём счету уже лежит 600 ₽', sale: '600 ₽', saleLabel: 'Промокод PILULYA2026', text: 'Собирай любимый уход PILULYA от 4 990 ₽ и вводи промокод при оформлении: 600 ₽ из корзины оплатим мы. Доставка Яндексом тоже за наш счёт', page: 'pilulya', img: 'assets/img/promo/promo600.webp', bg: 'linear-gradient(180deg, #bdcff5, #d2d4e3, #cacbdd, #c3c6d7, #c9cee2)', bgm: '#c8cadd' },
    { from: '2026-11-16', to: '2026-11-22', dates: '16–22 ноября', title: 'Хочешь волосы как у Рапунцель?', sale: 'до 50%', mark: 'Чёрная пятница: скидки до 50%', text: 'Пора обновить уход: филлер, серия Cloud of Love и серия для роста волос', page: 'rapunzel', img: 'assets/img/promo/rapunzel.webp', bg: 'linear-gradient(180deg, #cecdd4, #cfced5, #d0cfd6, #cccbd2, #c4c2cb)', bgm: '#cfced5' },
    // noHero: слайд на главной убран 30.11 по просьбе клиента; плашка «Чёрная пятница» и страница #/mama остаются до конца акции
    { noHero: true, from: '2026-11-22', to: '2026-11-30', dates: '22–30 ноября', title: 'Мамины руки заботились о тебе. Теперь твоя очередь', sale: 'до 50%', mark: 'Чёрная пятница: скидки до 50%', markSkip: [MIST_SET], text: 'на наборы, кремы и мисты: подари маме заботу о коже и волосах', page: 'mama', img: 'assets/img/promo/mama.webp', bg: 'linear-gradient(180deg, #f6f3f9, #f5f1f9, #f5f1f9, #f5f2f9, #f8f5fb)', bgm: '#eeeaf2' },
    { badge: 'Набор', title: 'Пять поводов услышать: «Как же вкусно ты пахнешь!»', text: 'Набор из пяти мистов: пять ароматов, чтобы выбирать настроение каждый день', page: 'pilulya', item: MIST_SET, img: 'assets/img/promo/misty.webp', bg: 'linear-gradient(180deg, #f9dce5, #fadbe5, #fadce7, #f3c8d4, #f2c9d4)', bgm: '#e9bcc9' }
  ];
  function isoDate(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function promoHero(withH1) {
    var today = isoDate(new Date());
    var list = PROMOS.filter(function (a) { return !a.noHero && (!a.to || a.to >= today); });
    if (!list.length) return '';
    return '<section class="phero" aria-label="Акции">' +
      (withH1 ? '<h1 class="phero__h1">Косметика PILULYA, активы и рецепты для волос: акции LisinaShop</h1>' : '') +
      '<div class="phero__track" id="phero-track">' + list.map(function (a, i) {
        var p = a.product && byId[a.product];
        var src = a.img || (p ? img(p, 0) : '');
        var now = a.from && a.from <= today;
        var label = a.dates ? (now ? 'Акция сейчас' : 'Скоро') : a.badge;
        // товара может ещё не быть в снимке каталога (новая позиция Tilda): адрес по номеру товара откроется, когда Tilda ответит
        var href = a.item ? (byId[a.item] ? U.product(a.item) : link('pilulya_prof/tproduct/0-' + a.item)) : U.section(a.page);
        return '<article class="pslide" style="--bg:' + a.bg + ';--bgm:' + a.bgm + '">' +
          '<div class="pslide__text">' +
            '<p class="pslide__date"><b' + (now ? ' class="is-now"' : '') + '>' + label + '</b>' + (a.dates ? '<span>' + a.dates + '</span>' : '') + '</p>' +
            '<h2 class="pslide__title">' + esc(a.title) + '</h2>' +
            (a.sale ? '<p class="pslide__sale"><small>' + (a.saleLabel || 'Скидка') + '</small>' + a.sale + '</p>' : '') +
            '<p class="pslide__lead">' + esc(a.text) + '</p>' +
            '<a class="btn" href="' + href + '">' + (a.item ? 'Смотреть набор ' : 'Смотреть товары ') + icon('i-arrow') + '</a>' +
          '</div>' +
          '<a class="pslide__media" href="' + href + '" tabindex="-1" aria-hidden="true">' +
            (i === 0 ? '<img src="' + esc(asset(src)) + '" alt="" fetchpriority="high">' : imgTag(src, '')) +
          '</a></article>';
      }).join('') + '</div>' +
      (list.length > 1 ? '<div class="wrap phero__bar"><div class="phero__dots">' + list.map(function (a, i) {
        return '<button type="button" data-action="phero-go" data-i="' + i + '" aria-label="Акция ' + (i + 1) + ' из ' + list.length + '"' + (i ? '' : ' class="is-on"') + '></button>';
      }).join('') + '</div>' + railNav('phero-track') + '</div>' : '') +
    '</section>';
  }
  /* Фото на слайде квадратное, а высоту слайда задаёт самый длинный текст. Колонку с фото подгоняем под высоту,
     иначе на ноутбуках фото уже слайда и его края срезаются */
  function fitPhero() {
    var track = document.getElementById('phero-track');
    if (!track) return;
    track.style.removeProperty('--h');
    if (!window.matchMedia('(min-width: 861px)').matches) return;
    // два прохода: с широкой колонкой фото текст может занять лишнюю строку; больше половины слайда фото не занимает
    var slide = track.children[0];
    for (var i = 0; i < 2; i++) track.style.setProperty('--h', Math.min(slide.offsetHeight, Math.round(slide.offsetWidth * 0.52)) + 'px');
  }
  window.addEventListener('resize', fitPhero);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitPhero);
  function setupPhero() {
    var track = document.getElementById('phero-track');
    if (!track) return;
    fitPhero();
    var dots = $all('.phero__dots button');
    track.addEventListener('scroll', function () {
      var step = track.children[1] ? track.children[1].offsetLeft - track.children[0].offsetLeft : 1;
      var on = Math.round(track.scrollLeft / step);
      dots.forEach(function (d, i) { d.classList.toggle('is-on', i === on); });
    }, { passive: true });
  }

  /* Подарочные наборы на главной: в общем каталоге они теряются */
  function setsSection() {
    var cards = promo(byId[MIST_SET], 'promo--set promo--mist', 'Набор «5&nbsp;ароматов&nbsp;— 5&nbsp;настроений»', 'Пять мистов для волос с&nbsp;гиалуроновой кислотой: «Каникулы в&nbsp;Дубае», «Острая интрига», «Любовные иллюзии», «Первая любовь» и&nbsp;«Запах любви».', '', 'Подарочный набор') +
      promo(byId['542109948603'], 'promo--set promo--creams', 'Набор из&nbsp;3 парфюмированных кремов', 'Три аромата с&nbsp;феромонами: «Амазонка-59», «Карнавал-68» и&nbsp;«Бразильянка-62». Для рук и&nbsp;тела, по&nbsp;50&nbsp;мл.', '', 'Подарочный набор') +
      promo(byId['279717742663'], 'promo--set promo--cloud', 'Набор для волос Cloud of Love', 'Три средства с&nbsp;феромонами для комплексного ухода: мягкость, гладкость и&nbsp;блеск.', '', 'Подарочный набор');
    if (!cards) return '';
    var n = cards.split('<article class="promo ').length - 1, mist = cards.indexOf('promo--mist') !== -1;
    return '<section class="section section--tight" data-sets="sets"><div class="wrap">' +
      '<div class="section-head"><div><p class="eyebrow">Подарочные наборы</p><h2 class="h2">' + (mist ? 'Мисты, кремы и&nbsp;Cloud of Love' : 'Кремы и&nbsp;Cloud of Love') + '</h2></div><a class="link-arrow" href="' + U.section('pilulya') + '">Вся серия ' + icon('i-arrow') + '</a></div>' +
      '<div class="promos' + (n === 3 ? ' promos--3' : '') + '">' + cards + '</div></div></section>';
  }

  function kitSection() {
    var kit = find('тартовый набор');
    if (!kit) return '';
    var items = (kit.html.match(/<li>(.*?)<\/li>/g) || []).map(function (s) { return s.replace(/<[^>]+>/g, '').trim(); }).filter(function (s) { return /\d\s*шт/.test(s); });
    var share = kit.old ? Math.round(kit.price / kit.old * 100) : 0;
    return '<section class="section kit"><div class="wrap kit__grid">' +
      '<div class="kit__img">' + imgTag('assets/img/starter-kit.webp', 'Стартовый набор PILULYA') + (kit.old ? '<span class="mark mark--sale">−' + (100 - share) + '%</span>' : '') + '</div>' +
      '<div class="kit__text"><p class="eyebrow">Специальное предложение</p>' +
        '<h2 class="h2">Стартовый набор «Пилюля»</h2>' +
        '<p class="lead">69 единиц продукции: полный розничный ассортимент бренда и профессиональные средства для работы в салоне.</p>' +
        '<div class="kit__save">' +
          (kit.old ? '<div class="kit__row"><span>Стоимость по розничным ценам</span><s>' + money(kit.old) + '</s></div>' : '') +
          '<div class="kit__row"><strong data-count="' + kit.price + '"' + (kit.old ? ' data-from="' + kit.old + '"' : '') + ' data-suffix=" ₽">' + money(kit.price) + '</strong>' + (kit.old ? '<span class="kit__save-badge">Экономия ' + money(kit.old - kit.price) + '</span>' : '') + '</div>' +
          '<div class="kit__bar" aria-hidden="true"><i></i></div>' +
          (share ? '<p class="kit__note">Вы платите ' + share + '% от розничной стоимости. Всего 100 наборов.</p>' : '') +
        '</div>' +
        (items.length ? '<ul class="kit__list">' + items.slice(0, 6).map(function (s) { return '<li>' + icon('i-check') + '<span>' + esc(s) + '</span></li>'; }).join('') + '</ul>' : '') +
        '<div class="kit__actions"><button type="button" class="btn btn--rose" data-magnetic data-action="add" data-id="' + kit.id + '">Добавить в корзину ' + icon('i-bag') + '</button><a class="btn btn--outline-light" href="' + U.product(kit.id) + '">Весь состав набора</a></div>' +
      '</div></div></section>';
  }

  function promosSection(withLink) {
    var cards = [
      promo(byId['555292846813'], 'promo--set promo--mmp', 'Маска + Молочко + Протектор = Подарок (добавка в&nbsp;порошок)', 'Купи набор PILULYA PROFESSIONAL и&nbsp;получи добавку в&nbsp;порошок в&nbsp;подарок.', '', 'Подарочный набор'),
      promo(find('Шампунь + Маска + Подарок'), 'promo--set promo--smf', 'Купи маску + шампунь PROF — филлер в подарок', 'На 15% дешевле, чем на WB. Шампунь и маска серии PROFESSIONAL и филлер Molecular Lipid в подарок.'),
      promo(find('КОЛОР СТРАХОВКА'), 'promo--set promo--kolor', 'Колор страховка 3 + 1', 'Профессиональный пакет добавок PILULYA защищает волосы при обесцвечивании, окрашивании и тонировании.')
    ].filter(Boolean);
    if (!cards.length) return '';
    return '<section class="section" data-sets="' + (withLink ? 'promos-link' : 'promos') + '"><div class="wrap">' +
      '<div class="section-head"><div><p class="eyebrow">Акции</p><h2 class="h2">Выгодные наборы <span class="brand">PILULYA</span></h2></div>' + (withLink ? '<a class="link-arrow" href="' + U.page('akzia') + '">Все акции ' + icon('i-arrow') + '</a>' : '') + '</div>' +
      '<div class="promos' + (cards.length === 3 ? ' promos--3' : '') + '">' + cards.join('') + '</div></div></section>';
  }
  // фото набора целиком (все банки в кадре), без обрезки; src — то же фото с белым фоном, если у исходного фон серый.
  // набора нет в продаже — карточки нет
  function promo(p, cls, title, text, src, badge) {
    if (!p || !inStock(p)) return '';
    return '<article class="promo ' + cls + '"><div class="promo__text">' +
      '<span class="promo__limit">' + icon('i-gift') + ' ' + (badge || 'Всего 100 наборов') + '</span>' +
      '<h3 class="h3">' + title + '</h3><p>' + text + '</p>' +
      '<div class="promo__foot"><div class="price"><b style="font-size:24px">' + money(p.price) + '</b>' + (oldPrice(p) ? '<s>' + money(p.old) + '</s>' : '') + '</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn btn--sm" data-action="add" data-id="' + p.id + '">В корзину</button><a class="btn btn--sm btn--ghost" href="' + U.product(p.id) + '">Подробнее</a></div></div>' +
      '</div><div class="promo__img promo__img--pack">' + imgTag(src || img(p, 0), p.title) +
      (promoMark(p) ? '<span class="mark mark--sale mark--event promo__mark">' + esc(promoMark(p)) + '</span>' : '') + '</div></article>';
  }

  function noveltySection() {
    var f = find('MOLECULAR LIPID');
    if (!f) return '';
    var pts = ['Плотные, гладкие и эластичные волосы', 'Меньше ломкости при расчёсывании', 'Меньше пушения', 'Зеркальный блеск и шёлковый финиш'];
    return '<section class="section"><div class="wrap"><div class="novelty">' +
      '<a class="novelty__img" href="' + U.product(f.id) + '" aria-label="' + esc(f.title) + '">' + imgTag('assets/img/filler.webp', 'Филлер PILULYA Molecular Lipid, 150 мл') + '<span class="mark">New</span></a>' +
      '<div class="novelty__text"><p class="eyebrow">Новинка · уже в продаже</p>' +
        '<h2 class="h2">Интеллектуальный филлер-реконструктор <span class="brand">PILULYA</span> <em>Molecular Lipid</em></h2>' +
        '<p class="lead">Уход нового поколения для волос после окрашивания, осветления и термоукладок. Эффект молекулярной реконструкции за 15 минут.</p>' +
        '<ul class="novelty__list">' + pts.map(function (t) { return '<li>' + icon('i-check') + '<span>' + t + '</span></li>'; }).join('') + '</ul>' +
        '<div class="novelty__foot"><div class="price"><b>' + money(f.price) + '</b><span class="muted">150 мл</span></div>' +
          '<div class="novelty__actions"><button type="button" class="btn" data-magnetic data-action="add" data-id="' + f.id + '">В корзину ' + icon('i-bag') + '</button><a class="btn btn--ghost" href="' + U.product(f.id) + '">Подробнее</a></div></div>' +
      '</div></div></div></section>';
  }

  function tilesSection() {
    var box = find('ТРИТМЕНТОЛОГА');
    return '<section class="section section--tight"><div class="wrap"><div class="cats cats--2">' +
      tile('pilulya', 'Уход домашний', 'assets/img/growth.webp', 'Серия с феромонами, Cloud of Love, уход для роста волос, мисты и кремы PILULYA.') +
      tile('badi', 'Бады', box ? img(box, 0) : 'assets/img/trio.webp', 'Активы с INCI, вводом и pH для создания своей косметики для волос.') +
      '</div></div></section>';
  }
  function tile(key, title, src, text) {
    return '<a class="cat" href="' + U.section(key) + '">' + imgTag(src, '') +
      '<span class="cat__go" aria-hidden="true">' + icon('i-arrow') + '</span>' +
      '<h3>' + title + '</h3><p>' + text + '</p><span class="cat__more">Подробнее ' + icon('i-arrow', 'i--xs') + '</span></a>';
  }

  function shipBanner(withNote, noLink) {
    return '<section class="section section--tight"><div class="wrap"><div class="ship-banner">' +
      '<span class="ship-banner__ic">' + icon('i-truck') + '</span>' +
      '<div class="ship-banner__text"><p class="eyebrow">Доставка СДЭК по России</p><h2 class="h2">Бесплатная доставка от&nbsp;<em>4&nbsp;500&nbsp;₽</em></h2><p>В пункт выдачи или курьером. Отправляем заказы три раза в неделю.</p></div>' +
      (noLink ? '' : '<a class="btn btn--rose" href="' + U.page('payment') + '">Условия доставки ' + icon('i-arrow') + '</a>') +
      '</div>' + (withNote ? eNote() : '') + '</div></section>';
  }

  function quizSection() {
    return '<section class="section section--tight"><div class="wrap"><div class="quiz-cta">' + fox('quiz-cta__fox') +
      '<div class="quiz-cta__text"><p class="eyebrow">Протокол ухода</p><h2 class="h2">Пройдите тест и&nbsp;получите протокол ухода</h2><p class="lead">Ответьте на три вопроса о волосах, а мы соберём персональный протокол из средств PILULYA и активов.</p><button type="button" class="btn" data-magnetic data-action="open-quiz">Пройти тест ' + icon('i-arrow') + '</button></div>' +
      '<div class="quiz-cta__steps"><div><b>1</b>Какие у вас волосы</div><div><b>2</b>Где вы за ними ухаживаете</div><div><b>3</b>Какой результат нужен</div></div>' +
      '</div></div></section>';
  }

  function collabSection() {
    return '<section class="section section--tight"><div class="wrap"><div class="collab">' +
      '<div class="collab__img">' + imgTag('assets/img/pool.webp', 'Косметика PILULYA у бассейна') + '</div>' +
      '<div class="collab__text"><p class="eyebrow">Для блогеров</p><h2 class="h2">Дарим косметику PILULYA за&nbsp;честный отзыв</h2>' +
        '<p class="lead">Ведёте Telegram-канал или блог ВКонтакте от 500 подписчиков? Оставьте заявку, мы пришлём косметику и обсудим детали.</p>' +
        formHtml('collab', true) + '</div>' +
      '</div></div></section>';
  }

  function reviewsSection() {
    return '<section class="section section--tight reviews"><div class="wrap">' +
      '<div class="section-head"><div><p class="eyebrow">Отзывы мастеров</p><h2 class="h2">Нам доверяют колористы и&nbsp;салоны</h2></div>' +
      '<div class="head-tools"><button type="button" class="btn btn--ghost btn--sm" data-action="jump" data-target="review-form">Оставить отзыв</button>' + railNav('rev-rail') + '</div></div>' +
      '<div class="rail" id="rev-rail">' + REVIEWS.map(function (r) {
        var ini = r.n.split(' ').map(function (w) { return w[0]; }).join('').slice(0, 2);
        return '<figure class="review" style="margin:0"><div class="review__stars" role="img" aria-label="Оценка 5 из 5">' + icon('i-star') + icon('i-star') + icon('i-star') + icon('i-star') + icon('i-star') + '</div><blockquote>' + esc(r.t) + '</blockquote><figcaption class="review__who"><span class="avatar" aria-hidden="true">' + esc(ini) + '</span><div><b>' + esc(r.n) + '</b><span>' + esc(r.r) + '</span></div></figcaption></figure>';
      }).join('') + '</div></div></section>';
  }
  function reviewFormSection() {
    return '<section class="section section--tight" id="review-form"><div class="wrap"><div class="lead-block">' +
      '<div class="lead-block__text"><p class="eyebrow">Ваш отзыв</p><h2 class="h2">Нам будет приятно, если вы напишете отзыв</h2>' +
        '<p class="lead">Расскажите, какие средства вы пробовали и какой получили результат. Фото до и после можно прислать в Telegram ' + TG_SUPPORT + '.</p></div>' +
      formHtml('review') + '</div></div></section>';
  }

  /* ---------- Разделы каталога: полки как на страницах Tilda, по 3 товара в ряд ---------- */
  function sectionView(key) {
    var s = SECTIONS[key];
    var shelves = s.shelves.map(function (sh) { return { title: sh[0], id: sh[1], list: shelfItems(sh[1], sh[2]) }; }).filter(function (sh) { return sh.list.length; });
    var jump = shelves.length > 1 ? '<div class="cat-tabs" aria-label="Разделы страницы">' + shelves.map(function (sh) {
      return '<button type="button" class="chip" data-action="jump" data-target="shelf-' + sh.id + '">' + esc(sh.title) + ' <span class="count">' + sh.list.length + '</span></button>';
    }).join('') + '</div>' : '';
    var box = find('ТРИТМЕНТОЛОГА');
    var note = key === 'rezept' ? eNote()
      : key === 'badi' && box ? '<div class="note">' + icon('i-flask') + '<span>Не знаете, с чего начать? Посмотрите <a href="' + U.product(box.id) + '" style="text-decoration:underline">Бокс тритментолога</a>: три набора активов для создания профессионального ухода.</span></div>' : '';
    return pageHead(s.title, s.lead, jump) +
      '<section class="catalog-body"><div class="wrap">' + note +
      (shelves.length ? shelves.map(function (sh) {
        return '<section class="shelf" id="shelf-' + sh.id + '" aria-label="' + esc(sh.title || s.title) + '">' +
          (sh.title && shelves.length > 1 ? '<div class="shelf__head"><h2 class="h3">' + esc(sh.title) + '</h2><span class="muted">' + sh.list.length + ' ' + plural(sh.list.length, 'товар', 'товара', 'товаров') + '</span></div>' : '') +
          '<div class="grid grid--3">' + sh.list.map(function (p) { return card(p, ''); }).join('') + '</div></section>';
      }).join('') : '<div class="empty">' + fox() + '<h3 class="h3">Скоро здесь появятся товары</h3><p>Раздел обновляется. Загляните позже или напишите нам в Telegram ' + TG_SUPPORT + '.</p></div>') +
      '</div></section>';
  }

  /* ---------- Акции: как на старой странице akzia ---------- */
  function akziaView() {
    return pageHead('Акции', SALE_LEAD) + promoHero(false) + kitSection() + promosSection(false) + shipBanner(false) + reviewFormSection();
  }

  /* ---------- Техподдержка (на каждой странице) ---------- */
  function supportView() {
    var max = MAX_URL
      ? '<a class="btn btn--outline-light" href="' + esc(MAX_URL) + '" target="_blank" rel="noopener">Техподдержка MAX</a>'
      : '<button type="button" class="btn btn--outline-light" data-action="max">Техподдержка MAX</button>';
    return '<section class="section section--tight support-band" id="support"><div class="wrap"><div class="lead-block lead-block--dark">' +
      '<div class="lead-block__text"><p class="eyebrow">Техподдержка</p><h2 class="h2">Добрый день! Техподдержка LisinaShop на&nbsp;связи</h2>' +
        '<p class="lead">Задайте вопрос о заказе, доставке или подборе ухода. Ответим в мессенджере или перезвоним.</p>' +
        '<div class="support-band__btns"><a class="btn btn--rose" href="https://t.me/piiilulya" target="_blank" rel="noopener">' + icon('i-send') + ' Техподдержка Telegram</a>' + max + '</div>' +
        '<a class="support-band__phone" href="tel:+79275103030">' + icon('i-phone') + '+7 (927) 510-30-30</a></div>' +
      formHtml('support', true) + '</div></div></section>';
  }

  /* ---------- Формы: блогеры, отзыв, вопрос в техподдержку ---------- */
  // [поле, подпись, тип, обязательное, autocomplete, подсказка]
  var FORMS = {
    collab: { title: 'Заявка блогера', btn: 'Отправить заявку', ok: 'Заявка принята! Мы напишем вам в течение двух рабочих дней.', fields: [
      ['name', 'Имя', 'text', true, 'given-name', 'Как к вам обращаться'], ['surname', 'Фамилия', 'text', false, 'family-name', ''],
      ['email', 'E-mail', 'email', false, 'email', 'name@mail.ru'], ['phone', 'Телефон', 'tel', true, 'tel', '+7 (900) 000-00-00'],
      ['tg', 'Телеграм', 'text', false, '', '@username или t.me/…'], ['vk', 'ВК', 'text', false, '', 'vk.com/…']] },
    review: { title: 'Отзыв', btn: 'Отправить отзыв', ok: 'Спасибо за отзыв! Нам очень приятно.', fields: [
      ['name', 'Имя', 'text', true, 'name', 'Как вас зовут'], ['about', 'Город и профессия', 'text', false, '', 'Например: колорист, Казань'],
      ['text', 'Отзыв', 'textarea', true, '', 'Какие средства пробовали и какой получили результат'], ['contact', 'Телефон или e-mail', 'text', false, '', 'Чтобы мы могли уточнить детали']] },
    support: { title: 'Вопрос в техподдержку', btn: 'Отправить вопрос', ok: 'Вопрос отправлен! Ответим как можно скорее.', fields: [
      ['name', 'Имя', 'text', true, 'name', 'Как к вам обращаться'], ['phone', 'Телефон', 'tel', true, 'tel', '+7 (900) 000-00-00'],
      ['text', 'Ваш вопрос', 'textarea', true, '', 'Например: когда отправят мой заказ?']] }
  };
  function formHtml(kind, dark) {
    var def = FORMS[kind];
    var cls = 'input' + (dark ? ' input--dark' : '');
    function field(x) {
      var id = 'f-' + kind + '-' + x[0];
      var attrs = ' id="' + id + '" name="' + x[0] + '"' + (x[3] ? ' required' : '') + (x[4] ? ' autocomplete="' + x[4] + '"' : '') + (x[5] ? ' placeholder="' + esc(x[5]) + '"' : '');
      var ctl = x[2] === 'textarea' ? '<textarea class="' + cls + '"' + attrs + ' maxlength="3000"></textarea>' : '<input class="' + cls + '" type="' + x[2] + '"' + attrs + ' maxlength="200">';
      return '<div class="field"><label for="' + id + '">' + x[1] + (x[3] ? '' : ' <span class="field__opt">необязательно</span>') + '</label>' + ctl + '</div>';
    }
    var short = def.fields.filter(function (x) { return x[2] !== 'textarea'; });
    var rows = '';
    for (var i = 0; i < short.length; i += 2) rows += short[i + 1] ? '<div class="form__row">' + field(short[i]) + field(short[i + 1]) + '</div>' : field(short[i]);
    return '<form class="form lead-form" data-form="lead" data-kind="' + kind + '" novalidate>' + rows +
      def.fields.filter(function (x) { return x[2] === 'textarea'; }).map(field).join('') +
      '<label class="check"><input type="checkbox" name="agree" required><span>Даю согласие на <a href="' + U.page('politika') + '" target="_blank" rel="noopener">обработку персональных данных</a></span></label>' +
      '<button class="btn' + (dark ? ' btn--rose' : '') + '" type="submit">' + def.btn + '</button></form>';
  }
  function submitLead(f) {
    var kind = f.getAttribute('data-kind'), def = FORMS[kind], vals = {};
    def.fields.forEach(function (x) { var el = f.elements[x[0]]; vals[x[0]] = el ? el.value.trim() : ''; });
    var btn = $('[type="submit"]', f);
    if (btn) btn.disabled = true;
    function done(demo) {
      f.outerHTML = '<div class="form-success" role="status">' + icon('i-check') + '<span>' + def.ok + (demo ? ' (Демоверсия: сообщение никуда не отправлено.)' : '') + '</span></div>';
    }
    function fail(html) {
      if (btn) btn.disabled = false;
      var box = $('.form-err', f);
      if (!box) { box = document.createElement('p'); box.className = 'field__err form-err'; f.appendChild(box); }
      box.innerHTML = html;
    }
    if (TILDA) {
      tildaLead(kind, vals).then(function () { done(false); }, function (e) {
        if (e && e.message === 'phone') { fail('Укажите номер телефона, чтобы мы могли с вами связаться.'); return; }
        fail((e && e.message === 'noform' ? 'Форма временно недоступна.' : 'Не удалось отправить, попробуйте ещё раз.') + ' Можно написать нам в Telegram ' + TG_SUPPORT + '.');
      });
    } else if (DEMO) {
      done(true);
    } else {
      apiCall('POST', '/leads', { type: kind, fields: vals, consent: true }).then(function () { done(false); }).catch(function (e) { fail(esc(friendly(e))); });
    }
  }

  /* Режим Tilda: наши формы отправляются через скрытую форму Tilda на этой же странице
     (блок формы с полями «Имя», «Email» и «Текст»: заявки уходят туда же, куда и раньше — на почту и в Telegram) */
  function tildaForm() {
    var list = $all('form.js-form-proccess, form.t-form');
    for (var i = 0; i < list.length; i++) {
      if (!list[i].closest('.t706') && !list[i].closest('#ls-root') && !list[i].closest('.t-popup')) return list[i];
    }
    // запасной путь: форма окна «Техподдержка» (#max) — её получатели те же, что у вопросов с сайта
    return document.querySelector('.t-popup[data-tooltip-hook="#max"] form');
  }
  function phoneDigits(v) {
    var d = String(v || '').replace(/\D/g, '');
    if (d.length === 11 && (d.charAt(0) === '7' || d.charAt(0) === '8')) d = d.slice(1);
    return d.length === 10 ? d : '';
  }
  function tildaLead(kind, vals) {
    return new Promise(function (resolve, reject) {
      var f = tildaForm();
      if (!f) { reject(new Error('noform')); return; }
      var def = FORMS[kind];
      var text = def.title + '\n' + def.fields.map(function (x) { return vals[x[0]] ? x[1] + ': ' + vals[x[0]] : ''; }).filter(Boolean).join('\n') + '\nСтраница: ' + location.href;
      function put(el, v) {
        if (!el) return;
        el.value = v;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }
      var email = vals.email || (/@/.test(vals.contact || '') ? vals.contact : '');
      put(f.querySelector('.t-input-group_ta textarea') || f.querySelector('textarea'), text);
      put(f.querySelector('.t-input-group_nm input') || f.querySelector('input[name="Name"]'), vals.name || '');
      put(f.querySelector('.t-input-group_em input') || f.querySelector('input[name="Email"]'), email);
      var tel = vals.phone || (/@/.test(vals.contact || '') ? '' : vals.contact || '');
      var phone = f.querySelector('.t-input-group_ph input[type="tel"]:not(.t-input-phonemask)');
      if (phone && tel.replace(/\D/g, '').length >= 10) put(phone, tel);
      // поле с маской Tilda: вводим 10 цифр номера, полный номер Tilda собирает сама в скрытое поле
      var mask = f.querySelector('input.t-input-phonemask');
      if (mask) put(mask, phoneDigits(tel));
      var needPhone = f.querySelector('input[data-tilda-rule="phone"][data-tilda-req="1"]');
      if (needPhone && !phoneDigits(tel)) { reject(new Error('phone')); return; }
      var ok = f.querySelector('.js-successbox'), err = f.querySelector('.js-errorbox-all'), inputs = f.querySelector('.t-form__inputsbox');
      if (ok) ok.style.display = 'none';
      if (inputs) inputs.style.display = '';
      if (err) err.style.display = 'none';
      var t0 = Date.now(), finished = false, timer;
      function shown(el) { return el && getComputedStyle(el).display !== 'none' && el.textContent.trim(); }
      function finish(good) {
        if (finished) return;
        finished = true;
        clearInterval(timer);
        f.removeEventListener('tildaform:aftersuccess', onOk);
        if (good) resolve(); else reject(new Error('tilda'));
      }
      function onOk() { finish(true); }
      f.addEventListener('tildaform:aftersuccess', onOk);
      timer = setInterval(function () {
        if (shown(ok) || f.classList.contains('js-send-form-success')) finish(true);
        else if (shown(err) || Date.now() - t0 > 20000) finish(false);
      }, 250);
      var b = f.querySelector('[type="submit"]') || f.querySelector('.t-submit');
      if (b) b.click(); else if (f.requestSubmit) f.requestSubmit(); else finish(false);
    });
  }

  /* ---------- Плавающее меню контактов ---------- */
  function toggleFab(open) {
    var fab = $('#fab');
    var on = open == null ? !fab.classList.contains('is-open') : open;
    fab.classList.toggle('is-open', on);
    $('#fab-menu').hidden = !on;
    $('.fab__btn', fab).setAttribute('aria-expanded', on);
  }
  function openMax() {
    toggleFab(false);
    if (MAX_URL) { window.open(MAX_URL, '_blank', 'noopener'); return; }
    // как на старом сайте: окно Tilda «Техподдержка» по ссылке #max (Tilda ловит клики по таким ссылкам внутри блоков .r)
    var hook = TILDA && document.querySelector('.t-popup[data-tooltip-hook="#max"]');
    var rec = hook && hook.closest('.r');
    if (rec) {
      if (productOpen) closeProduct();
      var a = document.createElement('a');
      a.href = '#max';
      a.style.display = 'none';
      rec.appendChild(a);
      a.click();
      rec.removeChild(a);
      return;
    }
    function go() {
      var s = $('#support');
      if (!s) return false;
      scrollToEl(s);
      var i = $('input, textarea', s);
      if (i) setTimeout(function () { i.focus({ preventScroll: true }); }, 600);
      return true;
    }
    if (productOpen) { closeProduct(); setTimeout(go, 400); return; }
    if (!go()) { navigate(U.page('contakt')); setTimeout(go, 700); }
  }

  /* ---------- Товар ---------- */
  function productView(p) {
    pdpOpt = firstOpt(p);
    var spec = specOf(p);
    var cur = route();
    var sec = cur.name === 'product' && SECTIONS[cur.page] ? cur.page : MAIN[p.cat] || 'pilulya_prof';
    var start = optImg(p, pdpOpt);
    var thumbs = p.images.length > 1 ? '<div class="gallery__thumbs">' + p.images.map(function (src, i) {
      return '<button type="button" class="' + (i === start ? 'is-active' : '') + '" data-action="thumb" data-src="' + esc(asset(src)) + '" aria-label="Фото ' + (i + 1) + '">' + imgTag(src, '') + '</button>';
    }).join('') + '</div>' : '';
    var specs = [];
    if (spec.inci) specs.push('<div class="spec--wide"><span>INCI</span><b>' + esc(spec.inci) + '</b></div>');
    if (spec['ввод']) specs.push('<div><span>Ввод</span><b>' + esc(spec['ввод']) + '</b></div>');
    if (spec.ph) specs.push('<div><span>pH</span><b>' + esc(spec.ph) + '</b></div>');
    if (isDigital(p)) specs.push('<div><span>Формат</span><b>Электронный, PDF</b></div><div><span>Доставка</span><b>На e-mail после оплаты</b></div>');
    // Характеристики как в карточке Tilda. У товара с вариантами объём и вес выбираются кнопками, а размеры у каждого варианта свои
    var chars = p.chars || [];
    chars.forEach(function (c) { specs.push('<div><span>' + esc(c[0]) + '</span><b>' + esc(c[1]) + '</b></div>'); });
    if (!p.opts && !isDigital(p)) {
      if (p.size) specs.push('<div><span>Размер</span><b>' + esc(p.size) + '</b></div>');
      if (p.weight && !chars.some(function (c) { return /^вес$/i.test(c[0]); })) specs.push('<div><span>Вес</span><b>' + p.weight + ' г</b></div>');
    }
    if (p.brand) specs.push('<div><span>Бренд</span><b>' + esc(p.brand) + '</b></div>');
    if (p.sku) specs.push('<div><span>Артикул</span><b>' + esc(p.sku) + '</b></div>');

    // «С этим товаром также покупают»: соседи по полке на странице Tilda, затем товары того же раздела
    var shelf = [];
    Object.keys(PARTS).some(function (k) { if (PARTS[k].indexOf(p.id) !== -1) { shelf = PARTS[k]; return true; } return false; });
    var related = shelf.filter(function (id) { return id !== p.id && byId[id]; }).map(function (id) { return byId[id]; }).slice(0, 8);
    if (related.length < 4) related = related.concat(PRODUCTS.filter(function (x) { return x.id !== p.id && x.cat === p.cat && related.indexOf(x) === -1; }).slice(0, 8 - related.length));

    return '<div class="wrap pdp">' +
        '<div class="gallery' + (thumbs ? '' : ' gallery--single') + '">' + thumbs + '<div class="gallery__main" data-main>' + imgTag(img(p, start), p.title) + marks(p) + '</div></div>' +
        '<div class="pdp__info">' +
          '<div style="display:grid;gap:12px"><nav class="crumbs" aria-label="Навигация"><a href="' + U.home() + '">Главная</a>' + icon('i-chevron') + '<a href="' + U.section(sec) + '">' + SECTIONS[sec].title + '</a></nav><h1 class="pdp__title">' + esc(p.title) + '</h1></div>' +
          '<div class="pdp__price" data-pdp-price>' + pdpPrice(p, pdpOpt) + '</div>' +
          (p.short && p.cat !== 'badi' ? '<p class="pdp__short">' + esc(p.short) + '</p>' : '') +
          (p.opts ? '<div class="opts"><span class="opts__label">' + esc(optName(p)) + '</span><div class="opts__list">' + p.opts.values.map(function (v, i) {
            return optBtn(p, i);
          }).join('') + '</div></div>' : '') +
          buyBlock(p, pdpOpt) +
          (specs.length ? '<div class="spec">' + specs.join('') + '</div>' : '') +
          '<div class="assure">' +
            (isDigital(p)
              ? '<div>' + icon('i-mail') + 'Ссылка на сборник придёт на почту сразу после оплаты</div>'
              : '<div>' + icon('i-truck') + 'Бесплатная доставка СДЭК при заказе от 4 500 ₽</div>') +
            '<div>' + icon('i-shield') + 'Оригинальная продукция напрямую от бренда</div>' +
            '<div>' + icon('i-chat') + 'Поможем с выбором в Telegram: @piiilulya</div>' +
          '</div>' +
          '<div class="acc"><details open><summary>Описание и применение ' + icon('i-plus') + '</summary><div class="prose">' + (p.html || esc(p.short)) + '</div></details>' +
          '<details><summary>Доставка и оплата ' + icon('i-plus') + '</summary><div class="prose">Отправляем заказы через СДЭК в пункт выдачи или курьером. При заказе от 4 500 ₽ доставка бесплатная. Электронные сборники и видеоуроки приходят на e-mail, указанный при оформлении. <a href="' + U.page('payment') + '" style="text-decoration:underline">Подробнее</a></div></details></div>' +
        '</div>' +
      '</div>' +
      (related.length ? '<section class="section section--tight pdp__related"><div class="wrap"><div class="section-head"><div><p class="eyebrow">Рекомендуем</p><h2 class="h2">С этим товаром также покупают</h2></div>' +
        '<div class="head-tools">' + railNav('rel-rail') + '</div></div>' +
        '<div class="rail" id="rel-rail">' + related.map(function (x) { return card(x); }).join('') + '</div></div></section>' : '');
  }
  // номер фото варианта в галерее (в Tilda у варианта может быть своё фото), иначе первое фото
  function optImg(p, opt) {
    var v = p.opts && p.opts.values[opt];
    return v && v.img != null && p.images[v.img] ? v.img : 0;
  }
  function showPhoto(i) {
    var b = $all('.gallery__thumbs button');
    b.forEach(function (x, k) { x.classList.toggle('is-active', k === i); });
    var main = $('[data-main] img');
    if (main && b[i]) main.src = b[i].getAttribute('data-src');
  }
  function selectOpt(p, i) {
    pdpOpt = i;
    $all('.opts__list button').forEach(function (b) { b.classList.toggle('is-active', parseInt(b.getAttribute('data-i'), 10) === i); });
    $('[data-pdp-price]').innerHTML = pdpPrice(p, i);
    $('[data-buy="' + p.id + '"]').outerHTML = buyBlock(p, i);
  }
  function optBtn(p, i) {
    var out = stockOf(p, i) <= 0;
    return '<button type="button" class="' + (i === pdpOpt ? 'is-active' : '') + (out ? ' is-out' : '') + '" data-action="opt" data-i="' + i + '"' + (out ? ' title="Нет в наличии"' : '') + '>' + esc(optLabel(p, i)) + '</button>';
  }
  function pdpPrice(p, opt) {
    return '<b>' + money(optPrice(p, opt)) + '</b>' + (oldPrice(p) ? '<s>' + money(p.old) + '</s><span class="mark mark--sale">Экономия ' + money(p.old - p.price) + '</span>' : '');
  }
  function buyBlock(p, opt) {
    var key = keyOf(p.id, opt);
    var q = qtyOf(p.id, opt);
    var main = q
      ? stepper(key, q, true) + '<button type="button" class="btn" data-action="open-cart">В корзине · оформить ' + icon('i-arrow') + '</button>'
      : stockOf(p, opt) > 0 ? '<button type="button" class="btn" data-action="add" data-id="' + p.id + '" data-opt="' + opt + '">Добавить в корзину ' + icon('i-bag') + '</button>'
      : '<button type="button" class="btn" disabled>Нет в наличии</button>';
    return '<div class="buy" data-buy="' + p.id + '">' + main + favBtn(p, 'buy__fav') + '</div>';
  }

  /* ---------- Корзина ---------- */
  function renderCart() {
    var body = $('[data-cart-body]');
    var n = cartCount();
    $('#cart-title').innerHTML = 'Корзина' + (n ? '<small>' + n + ' ' + plural(n, 'товар', 'товара', 'товаров') + '</small>' : '');
    if (!cart.length) {
      body.innerHTML = '<div class="cart__empty">' + fox() + '<h3 class="h3">В корзине пока пусто</h3><p>Загляните в каталог: там больше ' + (Math.floor(PRODUCTS.length / 10) * 10) + ' средств и активов.</p><a class="btn" href="' + U.catalog() + '" data-action="close">Перейти в каталог</a></div>';
      return;
    }
    var total = cartTotal();
    var left = Math.max(0, FREE_SHIP - total);
    var meter = cartDigitalOnly()
      ? '<div class="ship-meter is-done"><span>Электронные товары: <b>доставка на e-mail бесплатно</b></span></div>'
      : '<div class="ship-meter' + (left ? '' : ' is-done') + '"><span>' + (left ? 'До бесплатной доставки осталось <b>' + money(left) + '</b>' : '<b>Доставка СДЭК бесплатная</b>') + '</span><div class="meter"><i style="width:' + Math.min(100, total / FREE_SHIP * 100) + '%"></i></div></div>';
    var lines = cart.map(function (l) {
      var p = byId[l.id], key = keyOf(l.id, l.opt);
      return '<div class="line"><a class="line__img" href="' + U.product(p.id) + '" data-action="close">' + imgTag(img(p, optImg(p, l.opt)), '') + '</a><div class="line__body">' +
        '<a class="line__title" href="' + U.product(p.id) + '" data-action="close">' + esc(p.title) + '</a>' +
        (p.opts ? '<span class="line__opt">' + esc(optName(p)) + ': ' + esc(optLabel(p, l.opt)) + '</span>' : isDigital(p) ? '<span class="line__opt">Электронный формат</span>' : '') +
        '<div class="line__row">' + stepper(key, l.qty, true) +
        '<b>' + money(optPrice(p, l.opt) * l.qty) + '</b><button type="button" class="line__del" data-action="del" data-key="' + key + '" aria-label="Удалить из корзины">' + icon('i-trash') + '</button></div>' +
        '</div></div>';
    }).join('');
    var inCartIds = cart.map(function (l) { return l.id; });
    var ups = pick(['MOLECULAR LIPID', 'Биоэликсир', 'Сборник №1']).filter(function (p) { return inCartIds.indexOf(p.id) === -1; }).slice(0, 2);
    body.innerHTML = meter + '<div class="cart__list">' + lines + '</div>' +
      (ups.length ? '<div class="cart__upsell"><h4>Добавьте к заказу</h4><div style="display:grid;gap:10px">' + ups.map(function (p) {
        return '<div class="upsell">' + imgTag(img(p, 0), '') + '<div><div style="font-weight:500;line-height:1.3">' + esc(p.title) + '</div><span class="muted">' + money(minPrice(p)) + '</span></div><button type="button" class="add" data-action="add" data-id="' + p.id + '" aria-label="Добавить: ' + esc(p.title) + '">' + icon('i-plus') + '</button></div>';
      }).join('') + '</div></div>' : '') +
      (TILDA && tildaCount() ? '<p class="muted" style="margin:0 0 10px;font-size:14px">Ещё ' + tildaCount() + ' ' + plural(tildaCount(), 'товар', 'товара', 'товаров') + ' уже в оформлении заказа — они останутся в заказе.</p>' : '') +
      '<div class="cart__foot"><div class="cart__total"><span>Итого</span><b>' + money(total) + '</b></div>' +
      (TILDA
        ? '<button type="button" class="btn btn--block" data-action="tilda-checkout">Оформить заказ ' + icon('i-arrow') + '</button>'
        : '<a class="btn btn--block" href="' + U.page('checkout') + '" data-action="close">Оформить заказ ' + icon('i-arrow') + '</a>') +
      '<button type="button" class="btn btn--ghost btn--block btn--sm" data-action="close">Продолжить покупки</button></div>';
  }

  /* ---------- Запросы к серверу ---------- */
  function rub(kop) { return money(kop / 100); }
  function apiCall(method, path, body) {
    return fetch(API + path, {
      method: method,
      headers: body ? { 'content-type': 'application/json', accept: 'application/json' } : { accept: 'application/json' },
      body: body ? JSON.stringify(body) : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) {
          var e = new Error((j.error && j.error.message) || 'Не удалось выполнить запрос');
          e.code = j.error && j.error.code;
          e.status = r.status;
          throw e;
        }
        return j;
      });
    });
  }
  function friendly(e) { return e && e.status ? e.message : 'Нет связи с сервером. Проверьте интернет и попробуйте ещё раз'; }
  function crumbs(label) {
    return '<nav class="crumbs" aria-label="Навигация"><a href="' + U.home() + '">Главная</a>' + icon('i-chevron') + '<span>' + label + '</span></nav>';
  }
  var TG_SUPPORT = '<a href="https://t.me/piiilulya" target="_blank" rel="noopener" style="text-decoration:underline">@piiilulya</a>';

  /* ---------- Оформление ---------- */
  var checkoutState = { ship: '', promo: '', promoMsg: '', city: null, cityQuery: '', cityList: null, points: null, pointFilter: '', point: null, quote: null, quoteErr: '', busy: false, formErr: '' };
  var quoteSeq = 0, quoteTimer = null, citySeq = 0, cityTimer = null;

  function shipOptions(digitalOnly) {
    if (digitalOnly) return [['email', 'Электронная доставка', 'Ссылки на материалы придут на e-mail']];
    var list = [];
    if (DEMO || shop.cdek) {
      list.push(['cdek_pvz', 'СДЭК, пункт выдачи', 'Заберёте заказ в ближайшем пункте выдачи']);
      list.push(['cdek_courier', 'СДЭК, курьер', 'Доставка до двери']);
    }
    list.push(['pickup', 'Самовывоз, ' + shop.pickupCity, 'Бесплатно. Менеджер свяжется с вами после оплаты']);
    return list;
  }

  function checkoutHead() {
    return '<section class="page-head"><div class="wrap">' + crumbs('Оформление заказа') + '<h1 class="h2">Оформление заказа</h1></div></section>';
  }
  function checkoutMessage(icn, title, text, extra) {
    return checkoutHead() + '<div class="wrap"><div class="empty" style="padding-block:72px">' + (icn || fox()) + '<h2 class="h3">' + title + '</h2><p>' + text + '</p>' + (extra || '') + '</div></div>';
  }

  /* ---------- Оформление через корзину Tilda (режим TILDA) ---------- */
  function tildaCart() { return window.tcart && Array.isArray(window.tcart.products) ? window.tcart : null; }
  function tildaCount() {
    var t = tildaCart();
    return t ? t.products.reduce(function (s, p) { return s + (Number(p.quantity) || 1); }, 0) : 0;
  }
  function openTildaCart() {
    if (typeof window.tcart__openCartFullscreen === 'function') return window.tcart__openCartFullscreen();
    if (typeof window.tcart__openCart === 'function') return window.tcart__openCart();
    var icon = document.querySelector('.t706__carticon');
    if (icon) icon.click();
  }
  /* Переносит товары из нашей корзины в корзину Tilda: там доставка СДЭК, оплата ЮKassa и заказ в Telegram */
  function tildaCheckout() {
    var add = window.tcart__addProduct || window.tcartaddProduct;
    if (!add || !tildaCart()) {
      toast('На странице нет корзины Tilda: добавьте блок корзины', 'i-x');
      return;
    }
    if (!cart.length) { if (tildaCount()) openTildaCart(); return; }
    // товары, которых уже нет в наличии, в корзину Tilda не переносим: она не даст оформить весь заказ
    var gone = cart.filter(function (l) { return stockOf(byId[l.id], l.opt) <= 0; });
    if (gone.length) {
      cart = cart.filter(function (l) { return gone.indexOf(l) === -1; });
      save('ls_cart', cart);
      updateBadges();
      if (!cart.length) { renderCart(); toast('Товаров из корзины больше нет в наличии', 'i-x'); return; }
    }
    try {
      /* Корзину Tilda не очищаем: 28.11 при повторном «Оформить заказ» товары, уже перенесённые туда раньше, пропадали из заказа.
         Tilda сама складывает одинаковые товары, а сверх остатка показывает alert и товар не берёт — поэтому берём не больше остатка */
      if (typeof window.tcart__syncProductsObject__LStoObj === 'function') window.tcart__syncProductsObject__LStoObj();
      var cut = 0;
      cart.forEach(function (l) {
        var p = byId[l.id];
        var v = p.opts ? p.opts.values[l.opt] : null;
        var inv = stockOf(p, l.opt);
        var uid = Number((v && v.uid) || p.id);
        var inTilda = (window.tcart.products || []).reduce(function (s, x) { return s + (x && String(x.uid) === String(uid) ? Number(x.quantity) || 0 : 0); }, 0);
        var qty = Math.min(l.qty, inv - inTilda);
        if (qty < l.qty) cut++;
        if (qty <= 0) return;
        // Как кнопка магазина Tilda: uid — вариант товара (по нему корзина проверяет остаток), gen_uid — сам товар
        var prod = { name: p.title, price: optPrice(p, l.opt), quantity: qty, uid: uid, gen_uid: Number(p.id), img: absUrl(img(p, optImg(p, l.opt))) };
        if (inv !== Infinity) prod.inv = inv;
        // lid (номер товара каталога) и упаковку кладёт в заказ и кнопка Tilda. 14.11 выяснилось, что купленные через нас
        // сборники не приходят на почту и в личный кабинет; lid у нас не было — добавлен, чтобы заказ не отличался от родного
        prod.lid = String(p.id);
        if (p.pack && p.pack.label) { prod.pack_label = p.pack.label; prod.pack_x = String(p.pack.x); prod.pack_y = String(p.pack.y); prod.pack_z = String(p.pack.z); }
        if (p.weight) prod.pack_m = String(p.weight);
        var parts = Object.keys(PARTS).filter(function (k) { return PARTS[k].indexOf(p.id) !== -1; });
        if (parts.length) prod.part_uids = parts;
        var rec = /tproduct\/(\d+)-/.exec(p.oldPath || '');
        if (rec) { prod.recid = rec[1]; prod.url = location.origin + p.oldPath; }
        var sku = (v && v.sku) || p.sku;
        if (sku) prod.sku = sku;
        if (v) prod.options = [{ option: p.opts.title, variant: String(v.label) }];
        add(prod);
      });
      if (gone.length) toast('Убрали из заказа: нет в наличии (' + gone.length + ')', 'i-x');
      else if (cut) toast('Часть товаров уже в заказе — добавили сколько есть в наличии', 'i-check');
      dbg('в корзину Tilda: ' + cart.length + ' поз., теперь там ' + tildaCount() + ' шт.');
      cart = [];
      save('ls_cart', cart);
      closeAll(true);
      updateBadges();
      setTimeout(openTildaCart, 400);
    } catch (e) {
      dbg('tildaCheckout: ' + e.message);
      toast('Не удалось открыть оформление. Обновите страницу', 'i-x');
    }
  }

  function checkoutView() {
    if (TILDA) return checkoutMessage('', 'Оформление в корзине магазина', 'Там выбираются доставка СДЭК и оплата. Товары из вашей корзины перенесутся туда автоматически.', '<button type="button" class="btn" data-action="tilda-checkout">Перейти к оформлению ' + icon('i-arrow') + '</button>');
    if (shop.state === 'loading') return checkoutMessage('', 'Загружаем оформление…', 'Это займёт секунду.');
    if (shop.state === 'error') return checkoutMessage('', 'Оформление временно недоступно', 'Не получилось связаться с сервером. Обновите страницу или напишите нам в Telegram ' + TG_SUPPORT + ', оформим заказ вручную.', '<a class="btn" href="' + U.page('checkout') + '">Обновить страницу</a>');
    if (!cart.length) return checkoutMessage('', 'Корзина пуста', 'Добавьте товары, чтобы оформить заказ.', '<a class="btn" href="' + U.catalog() + '">Перейти в каталог</a>');
    if (!DEMO && !shop.payments) return checkoutMessage('', 'Оплата на сайте временно недоступна', 'Напишите нам в Telegram ' + TG_SUPPORT + ' или позвоните +7 (927) 510-30-30, оформим заказ вручную.');

    var digitalOnly = cartDigitalOnly();
    var mixed = !digitalOnly && cart.some(function (l) { return isDigital(byId[l.id]); });
    var opts = shipOptions(digitalOnly);
    if (!opts.some(function (o) { return o[0] === checkoutState.ship; })) {
      checkoutState.ship = opts[0][0];
      checkoutState.point = null;
    }
    var ships = opts.map(function (s) {
      var on = checkoutState.ship === s[0];
      return '<label class="' + (on ? 'is-checked' : '') + '"><input type="radio" name="ship" value="' + s[0] + '"' + (on ? ' checked' : '') + '><span class="ship__t"><b>' + s[1] + '</b><span>' + s[2] + '</span></span><span class="ship__p" data-ship-price="' + s[0] + '"></span></label>';
    }).join('');

    return checkoutHead() +
      '<div class="wrap"><form class="checkout" data-form="checkout" novalidate>' +
        '<div class="checkout__main">' +
          '<div class="panel"><h2 class="panel__title"><b>1</b>Контакты</h2><div class="form">' +
            '<div class="field"><label for="o-name">Имя и фамилия</label><input class="input" id="o-name" name="name" autocomplete="name" placeholder="Анна Иванова" required></div>' +
            '<div class="form__row"><div class="field"><label for="o-phone">Телефон</label><input class="input" id="o-phone" name="phone" type="tel" autocomplete="tel" placeholder="+7 (900) 000-00-00" required></div>' +
            '<div class="field"><label for="o-email">E-mail</label><input class="input" id="o-email" name="email" type="email" autocomplete="email" placeholder="anna@mail.ru" required></div></div>' +
            '<p class="muted" style="font-size:13px">На e-mail придёт подтверждение заказа' + (digitalOnly || mixed ? ' и ссылки на электронные материалы' : '') + '. Чек пришлёт платёжный сервис.</p>' +
          '</div></div>' +
          '<div class="panel"><h2 class="panel__title"><b>2</b>Доставка</h2><div class="ship">' + ships + '</div>' +
            (mixed ? '<p class="muted" style="font-size:13px;margin-top:12px">Электронные материалы из заказа придут на почту, физические товары доставим выбранным способом.</p>' : '') +
            '<div class="form ship-extra" data-ship-extra>' + shipExtraHtml() + '</div>' +
          '</div>' +
          '<div class="panel"><h2 class="panel__title"><b>3</b>Комментарий</h2><div class="field"><label for="o-comment" class="muted">Пожелания к заказу (необязательно)</label><textarea class="input" id="o-comment" name="comment" maxlength="500" placeholder="Например: позвонить перед доставкой"></textarea></div>' +
          '<label class="check" style="margin-top:16px"><input type="checkbox" id="o-agree" name="agree" required><span>Я принимаю условия <a href="' + U.page('oferta') + '" target="_blank" rel="noopener" style="text-decoration:underline">договора оферты</a> и <a href="' + U.page('politika-konfidenczialnosti') + '" target="_blank" rel="noopener" style="text-decoration:underline">политики конфиденциальности</a>, даю согласие на <a href="' + U.page('politika') + '" target="_blank" rel="noopener" style="text-decoration:underline">обработку персональных данных</a></span></label></div>' +
        '</div>' +
        '<aside class="summary panel" data-summary></aside>' +
      '</form></div>';
  }

  function shipExtraHtml() {
    var s = checkoutState.ship;
    if (s === 'email') return '';
    if (s === 'pickup') {
      return '<div class="note note--flat">' + icon('i-truck') + '<span>Самовывоз в городе ' + esc(shop.pickupCity) + '. После оплаты менеджер свяжется с вами и согласует время получения. Заказ хранится 7 дней, затем за каждый день хранения начисляется 50 ₽.</span></div>';
    }
    var cityField = '<div class="field city"><label for="o-city">Город</label><input class="input" id="o-city" name="city" autocomplete="off" placeholder="' + (DEMO ? 'Москва' : 'Начните вводить название города') + '" value="' + esc(checkoutState.cityQuery) + '" required data-city-input' + (DEMO ? '' : ' aria-autocomplete="list"') + '><div class="city-list" data-city-list hidden></div></div>';
    if (DEMO) {
      return cityField + '<div class="field"><label for="o-addr">' + (s === 'cdek_pvz' ? 'Пункт выдачи' : 'Адрес доставки') + '</label><input class="input" id="o-addr" name="addr" autocomplete="street-address" placeholder="ул. Тверская, 1" required></div>';
    }
    if (s === 'cdek_courier') {
      return cityField + '<div class="field"><label for="o-addr">Адрес доставки</label><input class="input" id="o-addr" name="addr" autocomplete="street-address" placeholder="Улица, дом, квартира" required></div>';
    }
    return cityField + '<div class="field"><div data-points>' + pointsHtml() + '</div></div>';
  }

  function pointsHtml() {
    var st = checkoutState;
    if (!st.city) return '<p class="muted" style="font-size:14px">Выберите город, и здесь появятся пункты выдачи СДЭК.</p>';
    if (st.points === null) return '<p class="muted" style="font-size:14px">Загружаем пункты выдачи…</p>';
    if (st.points === false) return '<p class="field__err">Не удалось загрузить пункты выдачи. Выберите город ещё раз.</p>';
    if (!st.points.length) return '<p class="muted" style="font-size:14px">В этом городе нет пунктов выдачи. Попробуйте курьера или другой город.</p>';
    var q = norm(st.pointFilter);
    var list = st.points.filter(function (p) { return !q || norm(p.address + ' ' + p.name).indexOf(q) !== -1; }).slice(0, 80);
    return '<label for="o-point-q">Пункт выдачи <span class="muted">(' + st.points.length + ')</span></label>' +
      '<input class="input" id="o-point-q" placeholder="Поиск по адресу или названию" value="' + esc(st.pointFilter) + '" autocomplete="off" data-point-filter>' +
      '<div class="points" role="radiogroup" aria-label="Пункты выдачи СДЭК">' + (list.length ? list.map(function (p) {
        var on = st.point && st.point.code === p.code;
        return '<label class="point' + (on ? ' is-checked' : '') + '"><input type="radio" name="point" value="' + esc(p.code) + '" data-address="' + esc(p.address) + '"' + (on ? ' checked' : '') + '><span><b>' + esc(p.address) + '</b><small>' + esc([p.workTime, p.note].filter(Boolean).join(' · ')) + '</small></span></label>';
      }).join('') : '<p class="muted" style="font-size:14px;padding:12px">Ничего не найдено</p>') + '</div>';
  }

  function afterCheckoutRender() {
    if (!$('[data-summary]')) return;
    if (!DEMO && checkoutState.city && checkoutState.points === null && checkoutState.ship === 'cdek_pvz') loadPoints(checkoutState.city.code);
    refreshQuote();
  }

  function renderShipExtra() {
    var box = $('[data-ship-extra]');
    if (box) box.innerHTML = shipExtraHtml();
  }

  /* Подсказки городов СДЭК */
  function onCityInput(input) {
    checkoutState.cityQuery = input.value;
    checkoutState.city = null;
    checkoutState.point = null;
    checkoutState.points = null;
    var list = $('[data-city-list]');
    if (DEMO) { return; }
    clearTimeout(cityTimer);
    if (input.value.trim().length < 2) { if (list) list.hidden = true; return; }
    cityTimer = setTimeout(function () {
      var seq = ++citySeq;
      apiCall('GET', '/cdek/cities?q=' + encodeURIComponent(input.value.trim())).then(function (r) {
        if (seq !== citySeq || !list) return;
        list.innerHTML = r.cities.length ? r.cities.map(function (c) {
          return '<button type="button" data-action="pick-city" data-code="' + esc(c.code) + '" data-name="' + esc(c.name) + '">' + esc(c.name) + '</button>';
        }).join('') : '<p class="muted" style="padding:10px 14px;font-size:14px">Город не найден</p>';
        list.hidden = false;
      }).catch(function () { if (list) { list.innerHTML = '<p class="field__err" style="padding:10px 14px">Не удалось получить список городов</p>'; list.hidden = false; } });
    }, 250);
    renderSummary();
  }
  function pickCity(code, name) {
    checkoutState.city = { code: Number(code), name: name };
    checkoutState.cityQuery = name.split(',')[0];
    checkoutState.point = null;
    checkoutState.points = null;
    var input = $('[data-city-input]');
    if (input) { input.value = checkoutState.cityQuery; input.classList.remove('is-error'); }
    var list = $('[data-city-list]');
    if (list) list.hidden = true;
    if (checkoutState.ship === 'cdek_pvz') { var pb = $('[data-points]'); if (pb) pb.innerHTML = pointsHtml(); loadPoints(Number(code)); }
    refreshQuote();
  }
  function loadPoints(code) {
    apiCall('GET', '/cdek/points?city=' + code).then(function (r) {
      if (!checkoutState.city || checkoutState.city.code !== code) return;
      checkoutState.points = r.points;
    }).catch(function () { if (checkoutState.city && checkoutState.city.code === code) checkoutState.points = false; })
      .then(function () { var pb = $('[data-points]'); if (pb) pb.innerHTML = pointsHtml(); });
  }

  /* Расчёт итогов на сервере: цены, скидка и доставка считаются только там */
  function refreshQuote() {
    if (DEMO) { renderSummary(); return; }
    clearTimeout(quoteTimer);
    renderSummary();
    quoteTimer = setTimeout(function () {
      if (!cart.length) return;
      var seq = ++quoteSeq;
      var d = { method: checkoutState.ship };
      if (checkoutState.city) d.cityCode = checkoutState.city.code;
      apiCall('POST', '/quote', {
        items: cart.map(function (l) { return { id: l.id, opt: l.opt, qty: l.qty }; }),
        promo: checkoutState.promo || undefined,
        delivery: d
      }).then(function (q) {
        if (seq !== quoteSeq) return;
        checkoutState.quote = q;
        checkoutState.quoteErr = '';
        if (q.promo) checkoutState.promoMsg = 'Промокод «' + q.promo.code + '» применён';
        renderSummary();
      }).catch(function (e) {
        if (seq !== quoteSeq) return;
        if (e.code === 'promo_invalid' || e.code === 'promo_min') {
          checkoutState.promo = '';
          checkoutState.promoMsg = e.message;
          refreshQuote();
          return;
        }
        checkoutState.quote = null;
        checkoutState.quoteErr = friendly(e);
        renderSummary();
      });
    }, 150);
  }

  function renderSummary() {
    var box = $('[data-summary]');
    if (!box) return;
    if (!cart.length) { render(); return; }
    var st = checkoutState;
    var q = DEMO ? null : st.quote;
    var local = Math.round(cartTotal() * 100);
    var physical = !cartDigitalOnly();
    var sub = q ? q.subtotal : local;
    var discount = q ? q.discount : 0;
    var total = q ? q.total : local;
    var shipTxt, shipOk = false;
    if (!physical) { shipTxt = 'Не требуется'; shipOk = true; }
    else if (st.ship === 'pickup') { shipTxt = 'Бесплатно'; shipOk = true; }
    else if (DEMO) { shipOk = local >= FREE_SHIP * 100; shipTxt = shipOk ? 'Бесплатно' : 'По тарифу СДЭК'; }
    else if (q && q.deliveryReady) { shipOk = !q.delivery; shipTxt = q.delivery ? rub(q.delivery) : 'Бесплатно'; if (q.deliveryDays && q.delivery) shipTxt += ' · ' + q.deliveryDays[0] + '–' + q.deliveryDays[1] + ' дн.'; }
    else shipTxt = st.ship === 'cdek_pvz' ? 'Выберите город и пункт' : 'Выберите город';
    $all('[data-ship-price]').forEach(function (el) {
      var k = el.getAttribute('data-ship-price');
      el.textContent = k === 'email' || k === 'pickup' ? 'Бесплатно' : (shipOk && st.ship === k ? 'Бесплатно' : '');
    });
    var left = FREE_SHIP * 100 - (sub - discount);
    box.innerHTML = '<h2 class="panel__title">Ваш заказ</h2>' +
      '<div class="sum-items">' + cart.map(function (l) {
        var p = byId[l.id];
        return '<div class="sum-item">' + imgTag(img(p, optImg(p, l.opt)), '') + '<div>' + esc(p.title) + '<small>' + (p.opts ? esc(optLabel(p, l.opt)) + ' · ' : '') + l.qty + ' шт.</small></div><b>' + money(optPrice(p, l.opt) * l.qty) + '</b></div>';
      }).join('') + '</div>' +
      '<div class="sum-line"><span>Товары (' + cartCount() + ')</span><span>' + rub(sub) + '</span></div>' +
      (discount ? '<div class="sum-line sum-line--ok"><span>Скидка по промокоду</span><span>−' + rub(discount) + '</span></div>' : '') +
      '<div class="sum-line' + (shipOk ? ' sum-line--ok' : '') + '"><span>Доставка</span><span>' + shipTxt + '</span></div>' +
      (physical && st.ship !== 'pickup' && left > 0 && (DEMO || shop.cdek) ? '<p class="muted" style="font-size:13px">Добавьте товаров на ' + rub(left) + ', и доставка станет бесплатной.</p>' : '') +
      '<div class="promo-code"><input class="input" id="o-promo" placeholder="Промокод" value="' + esc(st.promo) + '" aria-label="Промокод" autocomplete="off"><button type="button" class="btn btn--ghost" data-action="promo">Применить</button></div>' +
      '<p class="muted" style="font-size:13px" data-promo-msg>' + esc(st.promoMsg) + '</p>' +
      '<div class="sum-line sum-line--total"><span>К оплате</span><span>' + rub(total) + '</span></div>' +
      (st.quoteErr ? '<p class="field__err" style="margin-top:8px">' + esc(st.quoteErr) + '</p>' : '') +
      '<p class="field__err" style="margin-top:8px" data-form-error' + (st.formErr ? '' : ' hidden') + '>' + esc(st.formErr) + '</p>' +
      '<button type="submit" class="btn btn--block" style="margin-top:16px"' + (st.busy ? ' disabled' : '') + '>' + (st.busy ? 'Создаём платёж…' : (DEMO ? 'Оплатить заказ' : 'Перейти к оплате')) + ' ' + icon('i-arrow') + '</button>' +
      (DEMO ? '<div class="demo-note">' + icon('i-spark') + '<span>Демоверсия: заказ не отправляется и оплата не списывается.</span></div>'
        : '<p class="muted" style="font-size:12px;margin-top:12px">Оплата проходит на защищённой странице ЮKassa. Данные карты мы не получаем.</p>');
  }

  function showFormError(msg) {
    checkoutState.formErr = msg;
    var el = $('[data-form-error]');
    if (el) { el.textContent = msg; el.hidden = !msg; }
  }

  /* Отправка заказа. Проверка полей формы уже выполнена в общем обработчике submit */
  function submitCheckout(form) {
    var st = checkoutState;
    if (st.busy) return;
    var needsCity = st.ship === 'cdek_pvz' || st.ship === 'cdek_courier';
    if (!DEMO && needsCity && !st.city) { showFormError('Выберите город из списка подсказок'); var ci = $('[data-city-input]'); if (ci) { ci.classList.add('is-error'); ci.focus(); } return; }
    if (!DEMO && st.ship === 'cdek_pvz' && !st.point) { showFormError('Выберите пункт выдачи СДЭК'); return; }
    var get = function (id) { var el = $(id, form); return el ? el.value.trim() : ''; };

    if (DEMO) {
      lastOrder = { no: 'LS-' + String(Date.now()).slice(-6), email: get('#o-email') };
      cart = []; save('ls_cart', cart); updateBadges();
      navigate(U.order('demo'));
      return;
    }

    var delivery = { method: st.ship };
    if (needsCity) { delivery.cityCode = st.city.code; delivery.cityName = st.city.name.split(',')[0]; }
    if (st.ship === 'cdek_pvz') { delivery.pointCode = st.point.code; delivery.pointAddress = st.point.address; }
    if (st.ship === 'cdek_courier') delivery.address = get('#o-addr');

    st.busy = true;
    showFormError('');
    renderSummary();
    apiCall('POST', '/orders', {
      items: cart.map(function (l) { return { id: l.id, opt: l.opt, qty: l.qty }; }),
      customer: { name: get('#o-name'), phone: get('#o-phone'), email: get('#o-email') },
      delivery: delivery,
      comment: get('#o-comment'),
      promo: st.promo || undefined,
      consent: !!$('#o-agree', form).checked
    }).then(function (r) {
      window.location.href = r.confirmationUrl;
    }).catch(function (e) {
      st.busy = false;
      st.formErr = friendly(e);
      renderSummary();
    });
  }

  /* ---------- Страница заказа (после оплаты) ---------- */
  var orderTimer = null;
  function orderView(oid) {
    if (oid === 'demo') return doneView();
    return '<section class="page-head"><div class="wrap">' + crumbs('Ваш заказ') + '</div></section><div class="wrap"><div class="success" data-order><p class="muted">Проверяем статус заказа…</p></div></div>';
  }
  function startOrderPolling(oid) {
    clearTimeout(orderTimer);
    if (!oid || oid === 'demo' || PRERENDER || DEMO) return;
    if (!/^[0-9a-f-]{36}$/.test(oid)) { renderOrderState({ error: 'notfound' }); return; }
    var started = Date.now();
    (function tick() {
      var r = route();
      if (r.name !== 'order' || r.oid !== oid) return;
      apiCall('GET', '/orders/' + oid).then(function (s) {
        renderOrderState(s);
        if (s.status === 'pending' && Date.now() - started < 10 * 60 * 1000) orderTimer = setTimeout(tick, 3000);
      }).catch(function (e) {
        if (e.status === 404) renderOrderState({ error: 'notfound' });
        else { renderOrderState({ error: 'network' }); orderTimer = setTimeout(tick, 6000); }
      });
    })();
  }
  function renderOrderState(s) {
    var box = $('[data-order]');
    if (!box) return;
    var actions = function (primary) {
      return '<div class="hero__actions" style="justify-content:center">' + primary + '<a class="btn btn--ghost" href="https://t.me/lisinashopGroop" target="_blank" rel="noopener">Наш Telegram-канал</a></div>';
    };
    if (s.error === 'notfound') { box.innerHTML = '<h1 class="h2">Заказ не найден</h1><p class="lead">Проверьте ссылку или напишите нам в Telegram ' + TG_SUPPORT + '.</p>' + actions('<a class="btn" href="' + U.catalog() + '">В каталог</a>'); return; }
    if (s.error === 'network') { box.innerHTML = '<p class="muted">Не удаётся проверить статус. Пробуем ещё раз…</p>'; return; }
    if (s.status === 'paid') {
      try {
        if (!sessionStorage.getItem('ls_cleared_' + s.number)) {
          sessionStorage.setItem('ls_cleared_' + s.number, '1');
          cart = []; save('ls_cart', cart); updateBadges();
        }
      } catch (e) { cart = []; save('ls_cart', cart); updateBadges(); }
      box.innerHTML = '<div class="success__ic">' + icon('i-check') + '</div><p class="eyebrow">Заказ ' + esc(s.number) + '</p><h1 class="h2">Оплата прошла, спасибо!</h1>' +
        '<p class="lead">Подтверждение ' + (s.emailSent ? 'отправили' : 'отправим') + ' на <b>' + esc(s.email) + '</b>. Чек придёт от платёжного сервиса. ' +
        (s.hasDigital ? 'Ссылки на материалы будут в письме. Если его нет в течение нескольких минут, загляните в «Спам» или напишите нам. ' : '') +
        (s.hasPhysical ? 'Мы передадим заказ в доставку и свяжемся с вами, если понадобится что-то уточнить.' : '') + '</p>' +
        actions('<a class="btn" href="' + U.catalog() + '">Вернуться в каталог</a>');
    } else if (s.status === 'canceled') {
      box.innerHTML = '<h1 class="h2">Оплата не прошла</h1><p class="lead">Деньги не списаны. Вы можете попробовать снова: товары остались в корзине.</p>' +
        actions('<a class="btn" href="' + U.page('checkout') + '">Вернуться к оформлению</a>');
    } else {
      box.innerHTML = '<span class="spinner" aria-hidden="true"></span><p class="eyebrow">Заказ ' + esc(s.number) + '</p><h1 class="h2">Ждём подтверждение оплаты</h1>' +
        '<p class="lead">Обычно это занимает несколько секунд, страница обновится сама. Если вы уже оплатили, ничего повторно делать не нужно.</p>' +
        actions(s.payUrl ? '<a class="btn" href="' + esc(s.payUrl) + '">Вернуться к оплате</a>' : '');
    }
  }
  function doneView() {
    var o = lastOrder;
    return '<div class="wrap success"><div class="success__ic">' + icon('i-check') + '</div><p class="eyebrow">' + (o ? 'Заказ № ' + o.no : 'Заказ оформлен') + '</p><h1 class="h2">Спасибо за заказ!</h1>' +
      '<p class="lead">' + (o ? 'Подтверждение придёт на <b>' + esc(o.email) + '</b>. ' : '') + 'Менеджер свяжется с вами, если понадобится уточнить детали доставки.</p>' +
      '<div class="hero__actions" style="justify-content:center"><a class="btn" href="' + U.catalog() + '">Вернуться в каталог</a><a class="btn btn--ghost" href="https://t.me/lisinashopGroop" target="_blank" rel="noopener">Наш Telegram-канал</a></div>' +
      '<p class="demo-note" style="max-width:460px">' + icon('i-spark') + '<span>Это демоверсия магазина: заказ никуда не отправлен.</span></p></div>';
  }

  /* ---------- Информационные страницы ---------- */
  function pageView(slug) {
    var pg = PAGES[INFO[slug]];
    if (!pg) return notFoundView();
    var pay = slug === 'payment';
    var head = pageHead(pg.title, pay ? 'Отправляем заказы по России через СДЭК. Электронные товары приходят на почту сразу после оплаты.' : '');
    var cards = pay ? shipBanner(false, true) + '<div class="wrap"><div class="info-grid">' +
      '<div class="info-card"><span class="perk__ic">' + icon('i-truck') + '</span><h3>СДЭК по России</h3><p>Доставка в пункт выдачи или курьером. При заказе от 4 500 ₽ доставка бесплатная, при меньшей сумме стоимость рассчитывается при оформлении.</p></div>' +
      '<div class="info-card"><span class="perk__ic">' + icon('i-mail') + '</span><h3>Электронные товары</h3><p>Сборники и видеоуроки приходят ссылкой на e-mail, указанный при заказе. Доставка для них не нужна.</p></div>' +
      '<div class="info-card"><span class="perk__ic">' + icon('i-shield') + '</span><h3>Оплата онлайн</h3><p>Картой, через ЮMoney или с телефона. Платёж проходит на защищённой странице ЮKassa, чек придёт на почту.</p></div>' +
      '</div></div>' : '';
    var foot = pay ? '<p class="muted" style="margin-top:32px">Условия возврата и обмена: <a href="' + U.page('garant') + '" style="text-decoration:underline">Гарантия и возврат</a>.</p>' : '';
    return head + cards + '<div class="wrap" style="padding-bottom:clamp(56px,7vw,96px)"><article class="legal prose">' + pg.html + foot + '</article></div>';
  }
  function contactsView() {
    return pageHead('Контакты', 'Поможем подобрать уход, рассчитать формулу или отследить заказ.') +
      '<div class="wrap"><div class="support support--4">' +
        '<a class="support__item" href="tel:+79275103030"><span class="perk__ic">' + icon('i-phone') + '</span><div><b>+7 (927) 510-30-30</b><span>Звонок по России</span></div></a>' +
        '<a class="support__item" href="mailto:info@lisinashop.ru"><span class="perk__ic">' + icon('i-mail') + '</span><div><b>info@lisinashop.ru</b><span>Для заказов и предложений</span></div></a>' +
        '<a class="support__item" href="https://t.me/piiilulya" target="_blank" rel="noopener"><span class="perk__ic">' + icon('i-send') + '</span><div><b>Техподдержка в Telegram</b><span>@piiilulya</span></div></a>' +
        '<a class="support__item" href="https://t.me/lisinashopGroop" target="_blank" rel="noopener"><span class="perk__ic">' + icon('i-chat') + '</span><div><b>Telegram-канал</b><span>@lisinashopGroop</span></div></a>' +
      '</div>' +
      '<div class="panel" style="margin-top:24px"><h2 class="panel__title">Реквизиты</h2><div class="prose" style="padding:0">ООО «ЛИСИНА»<br>ИНН 3460085337<br>ОГРН 1233400011833<br><br>Самовывоз заказов возможен в городе ' + esc(shop.pickupCity) + ': договоритесь с менеджером после оформления заказа.</div></div></div>';
  }
  function notFoundView() {
    return '<div class="wrap"><div class="empty" style="padding-block:120px">' + fox() + '<h1 class="h2">Страница не найдена</h1><p>Возможно, ссылка устарела. Начните с каталога или главной страницы.</p><div class="hero__actions" style="justify-content:center"><a class="btn" href="' + U.catalog() + '">Перейти в каталог</a><a class="btn btn--ghost" href="' + U.home() + '">На главную</a></div></div></div>';
  }

  /* ---------- Избранное ---------- */
  function favoritesView() {
    var list = favs.map(function (id) { return byId[id]; }).filter(Boolean);
    return '<section class="page-head"><div class="wrap"><nav class="crumbs" aria-label="Навигация"><a href="' + U.home() + '">Главная</a>' + icon('i-chevron') + '<span>Избранное</span></nav><h1 class="h2">Избранное</h1></div></section>' +
      '<section class="catalog-body" style="padding-top:0"><div class="wrap">' +
      (list.length ? '<p class="result-count">' + list.length + ' ' + plural(list.length, 'товар', 'товара', 'товаров') + '</p><div class="grid">' + list.map(function (p) { return card(p); }).join('') + '</div>'
        : '<div class="empty">' + fox() + '<h3 class="h3">Здесь пока пусто</h3><p>Нажмите на сердечко на карточке товара, чтобы сохранить его и вернуться к нему позже.</p><a class="btn" href="' + U.catalog() + '">Перейти в каталог</a></div>') +
      '</div></section>';
  }

  /* ---------- Тест «Протокол ухода» ---------- */
  var QUIZ = [
    { q: 'Какие у вас волосы?', a: [
      ['color', 'Окрашенные или блонд', 'Нужно сохранить цвет и качество'],
      ['dry', 'Сухие и повреждённые', 'Ломкость, пористость, секущиеся кончики'],
      ['growth', 'Выпадают или медленно растут', 'Хочется густоты и плотности'],
      ['thin', 'Тонкие, без блеска', 'Нужны лёгкость, блеск и защита']
    ] },
    { q: 'Где вы ухаживаете за волосами?', a: [
      ['home', 'Дома', 'Готовые средства для себя'],
      ['salon', 'В салоне — я мастер', 'Профессиональные объёмы и протоколы'],
      ['diy', 'Хочу делать косметику сама', 'Активы, основы и рецепты']
    ] },
    { q: 'Какой результат для вас главный?', a: [
      ['repair', 'Восстановление структуры', 'Плотность и эластичность'],
      ['moist', 'Увлажнение и блеск', 'Мягкость и сияние'],
      ['protect', 'Защита', 'От горячей укладки и окрашивания']
    ] }
  ];
  var quizAns = [];
  var quizResult = [];
  function quizPool() {
    var base = {
      color: ['Лосьон-концентрат', 'Маска для волос PILULYA PROFESSIONAL', 'Добавка в краситель'],
      dry: ['Маска липидная', 'Несмываемая маска-биомиметик', 'Биоэликсир'],
      growth: ['Лосьон для роста волос', 'Шампунь для роста волос', 'Несмываемая сыворотка для роста'],
      thin: ['Каникулы в Дубае', 'Amino 20 в 1', 'Баттер PILULYA']
    }[quizAns[0]] || [];
    var where = { salon: ['Шампунь для волос PILULYA PROFESSIONAL', 'КОЛОР СТРАХОВКА'], diy: ['БАЗОВАЯ МАСКА', 'Кератин гидролизованный', 'Сборник №1'], home: [] }[quizAns[1]] || [];
    var goal = { repair: ['MOLECULAR LIPID'], moist: [quizAns[1] === 'diy' ? 'Гиалуроновая кислота' : 'Первая любовь'], protect: ['Термозащитный разглаживающий'] }[quizAns[2]] || [];
    var seen = {};
    return pick(goal.concat(base, where)).filter(function (p) { if (seen[p.id]) return false; seen[p.id] = 1; return true; }).slice(0, 4);
  }
  function renderQuiz() {
    var body = $('[data-quiz-body]');
    var step = quizAns.length;
    var progress = '<div class="quiz__progress" aria-hidden="true">' + QUIZ.map(function (_, i) { return '<i class="' + (i <= step ? 'on' : '') + '"></i>'; }).join('') + '</div>';
    if (step < QUIZ.length) {
      var s = QUIZ[step];
      body.innerHTML = '<div class="quiz">' + progress + '<div style="display:grid;gap:10px"><p class="eyebrow">Вопрос ' + (step + 1) + ' из ' + QUIZ.length + '</p><h2 class="h3" id="quiz-title">' + s.q + '</h2></div>' +
        '<div class="quiz__opts">' + s.a.map(function (a) { return '<button type="button" class="quiz__opt" data-action="quiz" data-v="' + a[0] + '"><b>' + a[1] + '</b><span>' + a[2] + '</span></button>'; }).join('') + '</div>' +
        (step ? '<div>' + textBtn('quiz-back', icon('i-chevron-left') + ' Назад') + '</div>' : '') + '</div>';
    } else {
      quizResult = quizPool();
      var sum = quizResult.reduce(function (t, p) { return t + minPrice(p); }, 0);
      body.innerHTML = '<div class="quiz">' + progress + '<div style="display:grid;gap:10px"><p class="eyebrow">Ваш протокол ухода</p><h2 class="h3" id="quiz-title">Мы подобрали ' + quizResult.length + ' ' + plural(quizResult.length, 'средство', 'средства', 'средств') + '</h2><p class="muted">Используйте их вместе: так средства усиливают действие друг друга.</p></div>' +
        '<div class="quiz__res">' + quizResult.map(function (p, i) {
          return '<div class="quiz__item">' + imgTag(img(p, 0), '') + '<a href="' + U.product(p.id) + '" data-action="close"><b>' + (i + 1) + '. ' + esc(p.title) + '</b><span>' + esc(p.sub) + ' · ' + money(minPrice(p)) + '</span></a><button type="button" class="add" data-action="add" data-id="' + p.id + '" aria-label="Добавить: ' + esc(p.title) + '">' + icon('i-plus') + '</button></div>';
        }).join('') + '</div>' +
        '<div class="quiz__foot">' + textBtn('quiz-restart', 'Пройти заново') + '<button type="button" class="btn" data-action="quiz-all">Добавить всё · ' + money(sum) + '</button></div></div>';
    }
  }

  /* ---------- Поиск ---------- */
  function renderSearch(q) {
    var box = $('[data-search-results]');
    var nq = norm(q).trim();
    if (!nq) { box.innerHTML = ''; return; }
    var list = PRODUCTS.filter(function (p) { return norm(p.title + ' ' + p.short + ' ' + p.sub).indexOf(nq) !== -1; });
    var re = new RegExp('(' + esc(q.trim()).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig');
    box.innerHTML = list.length
      ? list.slice(0, 40).map(function (p) {
          return '<a class="s-item" href="' + U.product(p.id) + '" data-action="close">' + imgTag(img(p, 0), '') + '<div><b>' + esc(p.title).replace(re, '<mark>$1</mark>') + '</b><span>' + esc(p.sub) + '</span></div><span class="s-item__p">' + money(minPrice(p)) + '</span></a>';
        }).join('') + (list.length > 40 ? '<p class="search__empty">Показаны первые 40 из ' + list.length + '. Уточните запрос.</p>' : '')
      : '<p class="search__empty">По запросу «' + esc(q) + '» ничего не нашлось. Попробуйте «маска» или «масло».</p>';
  }

  /* ---------- Оверлеи ---------- */
  var lastFocus = null;
  function openLayer(id) {
    closeAll(true);
    var el = document.getElementById(id);
    lastFocus = document.activeElement;
    el.hidden = false;
    document.body.style.overflow = 'hidden';
    if (lenis) lenis.stop();
    var f = id === 'search' ? $('#search-input') : el.querySelector('.sheet__panel button, .modal__panel button, .sheet__panel a');
    if (f) setTimeout(function () { f.focus(); }, 30);
  }
  function closeAll(silent) {
    var any = false;
    ['menu', 'cart', 'search', 'quiz'].forEach(function (id) { var el = document.getElementById(id); if (!el.hidden) { el.hidden = true; any = true; } });
    document.body.style.overflow = productOpen ? 'hidden' : '';
    if (lenis && booted && !productOpen) lenis.start();
    if (any && !silent && lastFocus && lastFocus.focus) lastFocus.focus();
  }

  var toastTimer;
  function toast(text, ic, btnText, btnAction) {
    var t = $('#toast');
    t.innerHTML = icon(ic || 'i-check') + '<span>' + esc(text) + '</span>' + (btnText ? '<button type="button" data-action="' + btnAction + '">' + btnText + '</button>' : '');
    t.hidden = false;
    t.style.animation = 'none'; void t.offsetWidth; t.style.animation = '';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 3200);
  }

  /* ---------- Движение ---------- */
  var REDUCED = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var FINE = !!(window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches);
  var body = document.body;
  var header = $('#header');
  var lenis = null;
  var booted = false;

  function easeOutExpo(t) { return t === 1 ? 1 : 1 - Math.pow(2, -10 * t); }
  function countUp(el) {
    if (REDUCED || el._counted) return;
    el._counted = true;
    var to = +el.getAttribute('data-count'), from = +(el.getAttribute('data-from') || 0);
    var pre = el.getAttribute('data-prefix') || '', suf = (el.getAttribute('data-suffix') || '').replace(/^ /, ' ');
    var t0 = null, dur = 1800;
    function frame(t) {
      if (!t0) t0 = t;
      var p = Math.min(1, (t - t0) / dur);
      el.textContent = pre + Math.round(from + (to - from) * easeOutExpo(p)).toLocaleString('ru-RU') + suf;
      if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  /* Заставка: лиса прорисовывается, затем шторка уходит вверх */
  function boot() {
    var root = document.documentElement;
    var intro = $('#intro');
    function finish() {
      if (booted) return;
      booted = true;
      root.classList.add('booted');
      root.style.overflow = '';
      if (lenis) lenis.start();
    }
    if (!intro || root.classList.contains('no-intro')) { if (intro) intro.remove(); finish(); return; }
    try { sessionStorage.setItem('ls_intro', '1'); } catch (e) { /* без sessionStorage заставка покажется снова */ }
    root.style.overflow = 'hidden';
    if (lenis) lenis.stop();
    var t0 = Date.now(), closed = false;
    function close() {
      if (closed) return;
      closed = true;
      setTimeout(function () {
        intro.classList.add('is-done');
        setTimeout(finish, 280);
        setTimeout(function () { intro.remove(); }, 1100);
      }, Math.max(0, 1800 - (Date.now() - t0)));
    }
    if (document.readyState === 'complete') close(); else window.addEventListener('load', close);
    setTimeout(close, 2600);
  }

  /* Появление при прокрутке: только то, что ниже первого экрана */
  var REVEAL = '.section-head, .cat, .kit__img, .kit__text > *, .promo, .rail > *, .grid:not(.grid--pop) > .card, .shelf__head, .quiz-cta, .novelty__img, .novelty__text > *, .ship-banner, .collab, .lead-block, .support__item, .info-card, .panel';
  var io = (!REDUCED && 'IntersectionObserver' in window) ? new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      io.unobserve(e.target);
      $all('[data-count]', e.target).forEach(countUp);
    });
  }, { rootMargin: '0px 0px -8% 0px' }) : null;

  function setupReveal(root) {
    if (!io) { $all('.kit__save', root).forEach(function (el) { el.classList.add('in'); }); return; }
    var vh = window.innerHeight;
    $all(REVEAL, root).forEach(function (el) {
      if (el.closest('.rv, .rv-clip')) return;
      if (el.getBoundingClientRect().top < vh * 0.9) { el.classList.add('in'); return; }
      el.classList.add(el.classList.contains('cat') ? 'rv-clip' : 'rv');
      var idx = Array.prototype.indexOf.call(el.parentNode.children, el);
      el.style.setProperty('--d', (Math.min(idx % 6, 5) * 0.08) + 's');
      io.observe(el);
    });
  }
  document.addEventListener('transitionend', function (e) {
    var t = e.target;
    if (!t.classList || !t.classList.contains('in')) return;
    if (t.classList.contains('rv') && e.propertyName === 'transform') { t.classList.remove('rv'); t.style.removeProperty('--d'); }
    if (t.classList.contains('rv-clip') && e.propertyName === 'clip-path') { t.classList.remove('rv-clip'); t.style.removeProperty('--d'); }
  });

  /* «Магнитные» кнопки */
  function setupMagnetic(root) {
    if (!FINE || REDUCED) return;
    $all('[data-magnetic]', root).forEach(function (el) {
      if (el._mag) return;
      el._mag = true;
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        el.style.transform = 'translate(' + ((e.clientX - r.left - r.width / 2) * 0.22).toFixed(1) + 'px,' + ((e.clientY - r.top - r.height / 2) * 0.35).toFixed(1) + 'px)';
      });
      el.addEventListener('pointerleave', function () { el.style.transform = ''; });
    });
  }

  /* Свечение в блоке набора */
  if (FINE && !REDUCED) {
    document.addEventListener('pointermove', function (e) {
      if (!e.target.closest) return;
      var kit = e.target.closest('.kit');
      if (kit) {
        var k = kit.getBoundingClientRect();
        kit.style.setProperty('--gx', ((e.clientX - k.left) / k.width * 100).toFixed(1) + '%');
        kit.style.setProperty('--gy', ((e.clientY - k.top) / k.height * 100).toFixed(1) + '%');
      }
    }, { passive: true });
  }

  /* Прокрутка: шапка прячется вниз, бегущая строка наклоняется */
  var lastY = 0, ticking = false, skew = 0, skewTimer;
  function layerOpen() { return ['cart', 'menu', 'search', 'quiz'].some(function (id) { return !document.getElementById(id).hidden; }); }
  function overlayOpen() { return productOpen || layerOpen(); }
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var y = window.scrollY || 0, dy = y - lastY;
      header.classList.toggle('is-scrolled', y > 8);
      if (!REDUCED && !overlayOpen()) {
        if (y > 420 && dy > 4) { header.classList.add('is-hidden'); body.classList.add('hdr-hidden'); }
        else if (dy < -4 || y < 200) { header.classList.remove('is-hidden'); body.classList.remove('hdr-hidden'); }
      }
      if (!REDUCED) {
        var m = $('.marquee__skew');
        if (m) {
          skew += (Math.max(-7, Math.min(7, dy * 0.25)) - skew) * 0.5;
          m.style.setProperty('--skew', skew.toFixed(2) + 'deg');
          clearTimeout(skewTimer);
          skewTimer = setTimeout(function () { skew = 0; m.style.setProperty('--skew', '0deg'); }, 140);
        }
      }
      lastY = y;
    });
  }

  /* Плавный скролл */
  function initLenis() {
    if (!window.Lenis || REDUCED || TILDA) return; // внутри Tilda плавный скролл мешал бы её окнам (корзина, попапы)
    try {
      lenis = new window.Lenis({ lerp: 0.09, smoothWheel: true });
      var raf = function (t) { lenis.raf(t); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    } catch (e) { lenis = null; }
  }
  function scrollTop() {
    if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    header.classList.remove('is-hidden');
    body.classList.remove('hdr-hidden');
  }

  /* Товар улетает в корзину */
  function flyFrom(el) {
    if (REDUCED) return;
    var src = null, c;
    if ((c = el.closest('.card'))) src = c.querySelector('.card__media img');
    else if ((c = el.closest('.quiz__item, .upsell'))) src = c.querySelector('img');
    else if (el.closest('.buy')) src = $('[data-main] img');
    else if (el.closest('.kit')) src = $('.kit__img img');
    else if (el.closest('.novelty')) src = $('.novelty__img img');
    else if ((c = el.closest('.promo'))) src = c.querySelector('.promo__img img');
    var target = $('.cart-btn');
    if (!src || !target || !src.animate) return;
    var r = src.getBoundingClientRect();
    if (!r.width) return;
    var hidden = header.classList.contains('is-hidden');
    header.classList.remove('is-hidden');
    body.classList.remove('hdr-hidden');
    var t = target.getBoundingClientRect();
    var ty = t.top + t.height / 2 + (hidden ? header.offsetHeight : 0);
    var size = Math.min(r.width, r.height, 200);
    var x0 = r.left + r.width / 2 - size / 2, y0 = r.top + r.height / 2 - size / 2;
    var dx = t.left + t.width / 2 - (x0 + size / 2), dy = ty - (y0 + size / 2);
    var f = document.createElement('img');
    f.src = src.currentSrc || src.src;
    f.className = 'fly';
    f.alt = '';
    f.style.cssText = 'left:' + x0 + 'px;top:' + y0 + 'px;width:' + size + 'px;height:' + size + 'px';
    document.body.appendChild(f);
    var a = f.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1, borderRadius: '18px' },
      { transform: 'translate(' + (dx * 0.45).toFixed(1) + 'px,' + (dy * 0.45 - 90).toFixed(1) + 'px) scale(.55)', opacity: 1, offset: 0.5 },
      { transform: 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(.08)', opacity: 0.4, borderRadius: '50%' }
    ], { duration: 900, easing: 'cubic-bezier(.55,0,.35,1)' });
    a.onfinish = function () {
      f.remove();
      target.classList.remove('hit');
      void target.offsetWidth;
      target.classList.add('hit');
    };
  }

  /* ---------- События ---------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-action]');
    if (!el) return;
    var a = el.getAttribute('data-action');
    var key = el.getAttribute('data-key');
    var line;
    switch (a) {
      case 'add': flyFrom(el); addToCart(el.getAttribute('data-id'), parseInt(el.getAttribute('data-opt') || '0', 10)); break;
      case 'inc': line = lineByKey(key); if (line) setQty(key, line.qty + 1); break;
      case 'dec': line = lineByKey(key); if (line) setQty(key, line.qty - 1); break;
      case 'del': setQty(key, 0); break;
      case 'fav': e.preventDefault(); toggleFav(el.getAttribute('data-fav')); break;
      case 'go-favs': $('#toast').hidden = true; navigate(U.page('favorites')); break;
      case 'tilda-checkout': tildaCheckout(); break;
      case 'open-cart': {
        $('#toast').hidden = true;
        if (TILDA && !cart.length && tildaCount()) { openTildaCart(); break; }
        renderCart();
        var cartEl = $('#cart');
        cartEl.classList.add('is-opening');
        setTimeout(function () { cartEl.classList.remove('is-opening'); }, 800);
        openLayer('cart');
        break;
      }
      case 'open-menu': openLayer('menu'); break;
      case 'open-search': openLayer('search'); break;
      case 'open-quiz': quizAns = []; renderQuiz(); openLayer('quiz'); break;
      case 'close': closeAll(el.tagName === 'A'); break;
      case 'quiz': quizAns.push(el.getAttribute('data-v')); renderQuiz(); break;
      case 'quiz-back': quizAns.pop(); renderQuiz(); break;
      case 'quiz-restart': quizAns = []; renderQuiz(); break;
      case 'quiz-all':
        quizResult.forEach(function (p) { if (!qtyOf(p.id, 0)) cart.push({ id: p.id, opt: 0, qty: 1 }); });
        save('ls_cart', cart);
        updateBadges(true);
        quizResult.forEach(function (p) { $all('[data-foot="' + p.id + '"]').forEach(function (f) { f.innerHTML = footInner(p); }); });
        renderCart(); openLayer('cart');
        break;
      case 'rail': {
        var r = document.getElementById(el.getAttribute('data-target'));
        if (r) r.scrollBy({ left: r.clientWidth * 0.85 * parseInt(el.getAttribute('data-dir'), 10), behavior: 'smooth' });
        break;
      }
      case 'phero-go': {
        var tr = document.getElementById('phero-track');
        var sl = tr && tr.children[+el.getAttribute('data-i')];
        if (sl) tr.scrollTo({ left: sl.offsetLeft - tr.children[0].offsetLeft, behavior: REDUCED ? 'auto' : 'smooth' });
        break;
      }
      case 'jump': {
        var t = document.getElementById(el.getAttribute('data-target'));
        if (t) scrollToEl(t);
        break;
      }
      case 'close-product': closeProduct(); break;
      case 'fab': toggleFab(); break;
      case 'max': openMax(); break;
      case 'thumb': {
        var shots = $all('.gallery__thumbs button');
        shots.forEach(function (b) { b.classList.toggle('is-active', b === el); });
        var main = $('[data-main] img');
        if (main) { main.src = el.getAttribute('data-src'); main.style.animation = 'none'; void main.offsetWidth; main.style.animation = ''; }
        // Фото варианта выбирает сам вариант: вместе с фото меняются цена и кнопка покупки
        var shown = byId[route().id];
        if (shown && shown.opts) shown.opts.values.some(function (v, i) {
          if (optImg(shown, i) !== shots.indexOf(el)) return false;
          selectOpt(shown, i);
          return true;
        });
        break;
      }
      case 'opt': {
        var p = byId[route().id];
        var picked = parseInt(el.getAttribute('data-i'), 10);
        if (p.opts.values[picked].img != null) showPhoto(optImg(p, picked));
        selectOpt(p, picked);
        break;
      }
      case 'promo': {
        var v = ($('#o-promo').value || '').trim();
        checkoutState.promo = v;
        checkoutState.promoMsg = DEMO ? (v ? 'Промокод «' + v + '» будет применён при оплате.' : 'Введите промокод.') : (v ? '' : 'Введите промокод.');
        refreshQuote();
        break;
      }
      case 'pick-city': pickCity(el.getAttribute('data-code'), el.getAttribute('data-name')); break;
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if ($('#fab').classList.contains('is-open')) toggleFab(false);
    else if (layerOpen()) closeAll();
    else if (productOpen) closeProduct();
  });
  /* Меню контактов закрывается кликом в стороне */
  document.addEventListener('click', function (e) {
    if (e.target.closest && !e.target.closest('#fab') && $('#fab').classList.contains('is-open')) toggleFab(false);
  });

  document.addEventListener('input', function (e) {
    if (e.target.id === 'search-input') renderSearch(e.target.value);
    if (e.target.hasAttribute && e.target.hasAttribute('data-city-input')) onCityInput(e.target);
    if (e.target.hasAttribute && e.target.hasAttribute('data-point-filter')) {
      checkoutState.pointFilter = e.target.value;
      var tmp = document.createElement('div');
      tmp.innerHTML = pointsHtml();
      var fresh = tmp.querySelector('.points'), old = $('[data-points] .points');
      if (fresh && old) old.replaceWith(fresh);
    }
  });
  document.addEventListener('change', function (e) {
    if (e.target.name === 'ship') {
      checkoutState.ship = e.target.value;
      checkoutState.point = null;
      $all('.ship label').forEach(function (l) { l.classList.toggle('is-checked', l.contains(e.target)); });
      renderShipExtra();
      if (checkoutState.ship === 'cdek_pvz' && checkoutState.city && checkoutState.points === null) loadPoints(checkoutState.city.code);
      refreshQuote();
    }
    if (e.target.name === 'point') {
      checkoutState.point = { code: e.target.value, address: e.target.getAttribute('data-address') || '' };
      $all('.points .point').forEach(function (l) { l.classList.toggle('is-checked', l.contains(e.target)); });
      showFormError('');
    }
  });
  /* Список городов закрывается кликом в стороне */
  document.addEventListener('click', function (e) {
    if (e.target.closest('.city')) return;
    var cl = $('[data-city-list]');
    if (cl && !cl.hidden) cl.hidden = true;
  });
  $all('[data-search]').forEach(function (b) {
    b.addEventListener('click', function () { var i = $('#search-input'); i.value = b.getAttribute('data-search'); renderSearch(i.value); i.focus(); });
  });

  document.addEventListener('submit', function (e) {
    var f = e.target;
    e.preventDefault();
    var ok = true;
    $all('.field__err', f).forEach(function (x) { x.remove(); });
    $all('[required]', f).forEach(function (inp) {
      var v = inp.value.trim();
      var bad = inp.type === 'checkbox' ? !inp.checked
        : !v || (inp.type === 'email' && !/^\S+@\S+\.\S+$/.test(v)) || (inp.type === 'tel' && v.replace(/\D/g, '').length < 10);
      inp.classList.toggle('is-error', bad);
      if (bad && inp.type !== 'checkbox') {
        var msg = !v ? 'Заполните поле' : inp.type === 'email' ? 'Проверьте адрес почты' : 'Проверьте номер телефона';
        inp.insertAdjacentHTML('afterend', '<span class="field__err">' + msg + '</span>');
      }
      if (bad) ok = false;
    });
    if (!ok) { var first = $('.is-error', f); if (first) first.focus(); return; }
    var kind = f.getAttribute('data-form');
    if (kind === 'lead') {
      submitLead(f);
    } else if (kind === 'checkout') {
      submitCheckout(f);
    }
  });

  document.addEventListener('focusout', function (e) {
    var t = e.target;
    if (t.classList && t.classList.contains('is-error') && t.value && t.value.trim()) {
      t.classList.remove('is-error');
      var n = t.nextElementSibling; if (n && n.classList.contains('field__err')) n.remove();
    }
  });

  window.addEventListener('scroll', onScroll, { passive: true });

  /* Переходы между страницами без перезагрузки */
  // ошибка отрисовки не должна оставлять страницу полупрозрачной (view-leave); в журнал ?lsdebug=1 она тоже попадает
  function safeRender(resetScroll, r) {
    try { render(resetScroll, r); }
    catch (err) { dbg('RENDER ' + err.message + ' ' + String(err.stack || '').split('\n').slice(0, 3).join(' | ')); setTimeout(function () { throw err; }); }
  }
  // страница выбрана в момент перехода: если за 200 мс анимации чужой скрипт сбросит адрес, всё равно откроется нужная
  function transitionTo(r) {
    if (REDUCED) { safeRender(true, r); return; }
    app.classList.add('view-leave');
    setTimeout(function () {
      safeRender(true, r);
      app.classList.remove('view-leave');
      app.classList.remove('view-enter');
      void app.offsetWidth;
      app.classList.add('view-enter');
    }, 200);
  }
  /* Адрес меняем родными pushState/replaceState из History.prototype. Пиксель Facebook на странице Tilda (fbevents.js)
     подменяет history.pushState своей обёрткой, и тогда смену адреса Safari 26 считает действием скрипта-трекера:
     27.11 на iPhone по ссылке с хвостом в адресе баннеры и разделы снова открывали главную */
  function histCall(kind, url) {
    ownHist = true;
    try { (NATIVE_HIST[kind] || history[kind]).call(history, null, '', url); } finally { ownHist = false; }
  }
  /* Окно товара открывается и закрывается без перерисовки страницы под ним */
  var productDepth = 0, navPushed = false;
  function onRouteChange(forcedHash) {
    var r = route(forcedHash);
    if (navPushed) productDepth = r.name === 'product' ? productDepth + 1 : 0;
    else productDepth = r.name === 'product' ? Math.max(0, productDepth - 1) : 0;
    navPushed = false;
    var swap = r.name === 'product' ? !!renderedKey : productOpen && routeKey(r) === renderedKey;
    dbg('route ' + routeKey(r) + (swap ? ' (окно)' : ''));
    if (swap) safeRender(false, r); else transitionTo(r);
  }
  function closeProduct() {
    // ownNavAt = 0: возврат на главную через history.go — наш, защита от стёртого адреса его не держит
    var url = urlFor(renderedRoute || { name: 'home' });
    if (productDepth > 0) {
      var n = productDepth; productDepth = 0; ownNavAt = 0; history.go(-n);
      // если чужой скрипт добавил в историю лишний шаг и окно после «назад» осталось открытым — закрываем заменой адреса
      if (HASH) setTimeout(function () { if (productOpen && route().name === 'product') setHash(url.charAt(0) === '#' ? url : '#/', true); }, 600);
      return;
    }
    if (HASH) { setHash(url.charAt(0) === '#' ? url : '#/', true); return; }
    histCall('replaceState', url);
    onRouteChange();
  }
  /* Адрес #/… меняем сами и сразу перерисовываем страницу, не дожидаясь hashchange:
     на части новых iPhone событие не доходило, и поиск закрывался, а страница оставалась прежней */
  var handledHash = location.hash;
  function sameHash(a, b) { try { return decodeURIComponent(a) === decodeURIComponent(b); } catch (x) { return a === b; } }
  function setHash(target, replace) {
    // Метки из ссылки (?ysclid=… от Яндекса, utm_…) при переходе по сайту убираем из адреса: 16.11 на новых iPhone по ссылке
    // с ?ysclid=… акции и страницы не открывались, а без метки открывались. Метрика читает метки раньше, при загрузке
    var url = location.search ? location.pathname + target : target;
    var pushed = false;
    try { histCall(replace ? 'replaceState' : 'pushState', url); pushed = true; }
    catch (x) { dbg('history: ' + x.message); }
    // Safari 26 (защита от отслеживания) может срезать #… из адреса, если смену адреса провёл чужой скрипт.
    // Тогда переходим через location: запись в истории уже есть — заменяем её, иначе добавляем
    if (!sameHash(location.hash, target)) {
      dbg('адрес не сменился (' + location.href + '), через location');
      if (replace || pushed) location.replace(target); else location.hash = target.slice(1);
    }
    // страница открывается по адресу, который выбрали нажатием, а не по тому, что браузер оставил в строке
    handledHash = sameHash(location.hash, target) ? location.hash : target;
    pinHash = handledHash === target && !sameHash(location.hash, target) ? target : '';
    ownNavAt = Date.now();
    dbg((replace ? 'replace ' : 'push ') + target);
    onRouteChange(target);
  }
  var ownNavAt = 0;
  function syncHash(e) {
    var h = location.hash;
    if (h === handledHash) return;
    /* 27.11 и 02.12 на iPhone (Safari, частный доступ): после нажатия на баннер или «Подробнее» адрес #/… тут же стирался,
       и сайт уходил на главную. 28.11 защищали только от стирания без событий, а 02.12 оно пришло с hashchange/popstate.
       Адрес стал пустым меньше чем через 1,5 с после нашего перехода: так быстро «назад» не нажимают — это чужой скрипт.
       Возвращаем наш адрес, страницу не меняем */
    if ((!h || h === '#') && handledHash.indexOf('#/') === 0 && Date.now() - ownNavAt < 1500) {
      dbg('адрес стёрт (' + e.type + ', ' + location.href + '), возвращаю ' + handledHash);
      var ours = handledHash;
      try { histCall('replaceState', location.pathname + location.search + ours); } catch (x) {}
      handledHash = location.hash;
      pinHash = sameHash(location.hash, ours) ? '' : ours; // браузер адрес не вернул — страница всё равно остаётся та же
      return;
    }
    if (!h || h === '#' || h.indexOf('#/') === 0) pinHash = '';
    // корзина Tilda сама ставит и стирает #tcart/#opencart через replaceState: пустой адрес после её якоря — не переход на главную
    if (e.type === 'check' && (!h || h === '#') && handledHash.indexOf('#/') !== 0) { handledHash = h; return; }
    handledHash = h;
    dbg(e.type + ' ' + h);
    if (!h || h === '#' || h.indexOf('#/') === 0) onRouteChange();
  }
  function navigate(url) {
    if (HASH) {
      var target = url.charAt(0) === '#' ? url : '#/' + url.replace(/^\/+/, '');
      var cur = pinHash || location.hash;
      if (target === cur || (target === '#/' && !cur)) { if (!productOpen) scrollTop(); return; }
      navPushed = true;
      setHash(target, false);
      return;
    }
    var u = new URL(url, location.href);
    if (u.pathname === location.pathname && u.search === location.search) { if (!productOpen) scrollTop(); return; }
    histCall('pushState', u.pathname + u.search);
    navPushed = true;
    onRouteChange();
  }
  if (HASH) {
    // назад/вперёд и ручная смена адреса; свои переходы syncHash пропускает (адрес уже обработан)
    window.addEventListener('hashchange', syncHash);
    window.addEventListener('popstate', syncHash);
    // страховка, если события так и не пришли (назад в Safari, закрытие окна товара через history.go)
    setInterval(function () { if (location.hash !== handledHash) syncHash({ type: 'check' }); }, 400);
    // свои ссылки #/… обрабатываем раньше скриптов Tilda: у неё свои обработчики якорей
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#/"]');
      if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank') return;
      e.preventDefault();
      e.stopPropagation();
      if (a.getAttribute('data-action') === 'close') closeAll(true);
      navigate(a.getAttribute('href'));
    }, true);
  } else {
    window.addEventListener('popstate', onRouteChange);
  }
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
    var u;
    try { u = new URL(a.href, location.href); } catch (x) { return; }
    if (u.origin !== location.origin || u.pathname.indexOf(BASE) !== 0) return;
    if (/^\/members(\/|$)/.test(u.pathname)) return; // вход в личный кабинет Tilda
    if (u.hash && u.pathname === location.pathname) return;
    if (/\.[a-z0-9]{2,5}$/i.test(u.pathname)) return;
    e.preventDefault();
    navigate(u.pathname + u.search);
  });
  app.addEventListener('animationend', function (e) { if (e.target === app) app.classList.remove('view-enter'); });

  /* ---------- Свежие цены и остатки из магазина Tilda ----------
     Каталог в data/products.js — снимок на момент сборки. Пока товары ведутся в Tilda,
     при каждом открытии сайта берём из её API цены, остатки, варианты и состав полок. */
  var TILDA_STORE_API = 'https://store.tildaapi.com/api/getproductslist/';
  function tildaStock(s) { s = String(s == null ? '' : s).trim(); return s === '' ? null : Number(s.replace(',', '.')) || 0; }
  function tildaNum(s) { return Number(String(s == null ? '' : s).replace(/\s/g, '').replace(',', '.')) || 0; }
  function tildaText(h) { return String(h == null ? '' : h).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim(); }
  function tildaHtml(h) {
    var ok = ['strong', 'b', 'br', 'ul', 'ol', 'li', 'em', 'i', 'u', 'p'];
    return String(h == null ? '' : h).replace(/<(\/?)(\w+)[^>]*>/g, function (m, c, t) { t = t.toLowerCase(); return ok.indexOf(t) !== -1 ? '<' + c + (t === 'b' ? 'strong' : t) + '>' : ''; }).replace(/&nbsp;/g, ' ');
  }
  function tildaOpts(x) {
    var o;
    try { o = JSON.parse(x.json_options || 'null'); } catch (e) { o = null; }
    if (!o || !o[0] || !x.editions || x.editions.length < 2) return null;
    var t = o[0].title, gal = tildaGallery(x);
    return { title: t, values: x.editions.map(function (e) {
      var i = e.img ? gal.indexOf(e.img) : -1;
      return { label: e[t], sku: e.sku || '', price: tildaNum(e.price), old: tildaNum(e.priceold), qty: tildaStock(e.quantity), uid: String(e.uid), img: i >= 0 ? i : null };
    }) };
  }
  function tildaGallery(x) {
    try { return JSON.parse(x.gallery || '[]').map(function (g) { return g.img; }).filter(Boolean).slice(0, 8); } catch (e) { return []; }
  }
  function tildaThumb(u) { var m = /static\.tildacdn\.com\/([^/]+)\/(.+)$/.exec(u); return m ? 'https://thb.tildacdn.com/' + m[1] + '/-/resize/720x/' + m[2] : u; }
  function tildaApply(p, x) {
    var ed0 = (x.editions && x.editions[0]) || {};
    // фото заменили в Tilda (у нового фото новый адрес): показываем его с CDN Tilda, не дожидаясь пересборки
    var src = tildaGallery(x), redraw = false;
    if (src.length && JSON.stringify(src) !== JSON.stringify(p.src || [])) { redraw = !!p.src; p.src = src; p.images = src.map(tildaThumb); }
    // название поменяли в Tilda: показываем новое, не дожидаясь пересборки (регистр и опечатку правит импорт, это не переименование)
    var title = tildaText(x.title).replace(/PROFFESSIONAL/g, 'PROFESSIONAL');
    if (title && norm(title) !== norm(p.title)) { p.title = title; redraw = true; }
    var before = JSON.stringify([p.price, p.old, p.qty, p.mark, p.opts]);
    var volBefore = volOf(p);
    p.price = tildaNum(x.price);
    p.old = tildaNum(x.priceold);
    fixPrice(p);
    p.qty = tildaStock(String(x.quantity == null ? '' : x.quantity).trim() !== '' ? x.quantity : ed0.quantity);
    p.mark = x.mark || '';
    p.opts = tildaOpts(x);
    // характеристики: заполнили в Tilda — сразу видны в карточке и на плитке
    p.chars = (x.characteristics || []).filter(function (c) { return c.title && c.value; }).map(function (c) { return [tildaText(c.title), tildaText(c.value)]; });
    var pl = tildaNum(x.pack_x), pw = tildaNum(x.pack_y), ph = tildaNum(x.pack_z);
    p.size = pl && pw && ph ? pl + '×' + pw + '×' + ph + ' мм' : '';
    p.weight = tildaNum(x.pack_m == null ? ed0.pack_m : x.pack_m);
    p.pack = { label: String(x.pack_label || ''), x: pl, y: pw, z: ph }; // габариты как их отдаёт Tilda, для корзины
    p.brand = tildaText(x.brand);
    p.sku = String(x.sku || '').trim();
    if (volOf(p) !== volBefore) redraw = true;
    // 2 — поменялось то, что видно на плитке (фото, объём): нужно перерисовать карточки; true — цены или остатки
    return redraw ? 2 : JSON.stringify([p.price, p.old, p.qty, p.mark, p.opts]) !== before;
  }
  // новый товар, появившийся в Tilda после сборки: фото берём прямо с её CDN
  function tildaNew(x, part) {
    var sec = null, sub = '';
    Object.keys(SECTIONS).some(function (k) { return SECTIONS[k].shelves.some(function (s) { if (s[1] === part) { sec = k; sub = s[0]; return true; } return false; }); });
    var cat = 'prof';
    Object.keys(MAIN).forEach(function (c) { if (MAIN[c] === sec) cat = c; });
    var gallery = tildaGallery(x);
    var id = String(x.uid);
    var p = { id: id, sku: String(x.sku || '').trim(), title: tildaText(x.title), cat: cat, sub: sub, in: [[cat, sub]], short: tildaText(x.descr), html: tildaHtml(x.text),
      images: gallery.map(tildaThumb), src: gallery,
      weight: 0, oldPath: '', slug: 'item-' + id, order: PRODUCTS.length };
    try { p.oldPath = x.url ? new URL(x.url).pathname : ''; } catch (e) { /* без адреса */ }
    tildaApply(p, x);
    return p;
  }
  function tildaGet(url) {
    return fetch(url).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }
  function tildaPart(part) { return tildaGet(TILDA_STORE_API + '?storepartuid=' + part + '&getparts=true&getoptions=true&slice=1&size=100'); }
  // страница сайта для раздела магазина Tilda — по адресу, к которому раздел привязан в Tilda
  var TILDA_PAGE_ALIAS = { pilulya_1: 'pilulya', badi_1: 'badi', teaser2: 'badi', teaser_1: 'badi' };
  function sectionOfUrl(u) {
    var key;
    try { key = new URL(u).pathname.replace(/^\/+|\/+$/g, ''); } catch (e) { return null; }
    key = TILDA_PAGE_ALIAS[key] || key;
    return SECTIONS[key] ? key : null;
  }
  function shelfTitle(t) {
    t = tildaText(t);
    return t && t === t.toUpperCase() ? t.charAt(0) + t.slice(1).toLowerCase() : t;
  }
  function syncTilda() {
    var ids = Object.keys(PARTS);
    Object.keys(SECTIONS).forEach(function (k) { SECTIONS[k].shelves.forEach(function (sh) { if (ids.indexOf(sh[1]) === -1) ids.push(sh[1]); }); });
    if (PRERENDER || !(TILDA || DEMO) || !window.fetch || !window.Promise || !ids.length) return;
    var rec = document.getElementById('allrecords');
    var project = rec && rec.getAttribute('data-tilda-project-id');
    Promise.all([
      Promise.all(ids.map(tildaPart)),
      project ? tildaGet('https://store.tildaapi.com/api/getstoreparts/?projectid=' + encodeURIComponent(project)) : null
    ]).then(function (both) {
      var res = both[0];
      // применяем только полный ответ: иначе часть полок опустела бы
      if (res.some(function (j) { return !j || !Array.isArray(j.products); })) return;
      var parts = {}, items = {}, firstPart = {};
      function collect(part, j) {
        parts[part] = [];
        j.products.forEach(function (x) {
          var id = String(x.uid);
          if (parts[part].indexOf(id) === -1) parts[part].push(id);
          if (!items[id]) { items[id] = x; firstPart[id] = part; }
        });
      }
      res.forEach(function (j, i) { collect(ids[i], j); });
      // Новые разделы магазина Tilda: показываем полкой на странице, к которой раздел привязан в Tilda,
      // если в нём есть товары, которых нет на известных полках (служебные разделы-копии вроде «Скидка бады» пропускаем)
      var extra = (Array.isArray(both[1]) ? both[1] : []).filter(function (s) {
        return s && s.uid && !PARTS[s.uid] && ids.indexOf(String(s.uid)) === -1 && !s.hideonpublic && sectionOfUrl(s.url);
      });
      return Promise.all(extra.map(function (s) { return tildaPart(s.uid); })).then(function (more) {
        more.forEach(function (j, i) {
          if (!j || !Array.isArray(j.products) || !j.products.some(function (x) { return !items[String(x.uid)]; })) return;
          var part = String(extra[i].uid);
          SECTIONS[sectionOfUrl(extra[i].url)].shelves.push([shelfTitle(extra[i].title), part]);
          collect(part, j);
        });
        applyTilda(parts, items, firstPart);
      });
    });
  }
  function applyTilda(parts, items, firstPart) {
    var changed = false, added = false;
    Object.keys(items).forEach(function (id) {
      if (byId[id]) { var r = tildaApply(byId[id], items[id]); if (r) changed = true; if (r === 2) added = true; return; }
      var p = tildaNew(items[id], firstPart[id]);
      PRODUCTS.push(p); byId[id] = p; bySlug[p.slug] = p;
      added = true;
    });
    // товары, снятые с витрины в Tilda, убираем из списков и закрываем для покупки (в корзине они видны до оформления, при оформлении убираются)
    for (var i = PRODUCTS.length - 1; i >= 0; i--) if (!items[PRODUCTS[i].id]) { PRODUCTS[i].closed = true; PRODUCTS.splice(i, 1); added = true; }
    if (JSON.stringify(parts) !== JSON.stringify(PARTS)) { PARTS = parts; added = true; }
    if (changed || added) { refreshStock(); refreshSets(); }
    if (added) refreshShelves();
    // адрес нового товара открыли до ответа Tilda и получили «не найдено»: теперь товар известен, показываем его
    if (added && renderedRoute && renderedRoute.name === 'notfound' && route().name !== 'notfound') { renderedKey = ''; render(false); }
  }
  // блоки наборов нарисованы из снимка каталога: закрытый или раскупленный набор убираем, цены ставим свежие
  function refreshSets() {
    $all('[data-sets]', app).forEach(function (s) {
      var kind = s.getAttribute('data-sets');
      var tmp = document.createElement('div');
      tmp.innerHTML = kind === 'sets' ? setsSection() : promosSection(kind === 'promos-link');
      var fresh = tmp.firstChild;
      if (fresh) { s.parentNode.replaceChild(fresh, s); setupReveal(fresh); }
      else s.parentNode.removeChild(s);
    });
  }
  // состав полок поменялся: перерисовываем полки открытого раздела, не трогая остальную страницу (формы, прокрутку)
  function refreshShelves() {
    var r = renderedRoute;
    if (!r || r.name !== 'section') return;
    var tmp = document.createElement('div');
    tmp.innerHTML = sectionView(r.key);
    var body = $('.catalog-body', app), fresh = $('.catalog-body', tmp);
    if (body && fresh) { body.parentNode.replaceChild(fresh, body); setupReveal(fresh); }
    var tabs = $('.page-head .cat-tabs', app), freshTabs = $('.cat-tabs', tmp), head = $('.page-head .wrap', app);
    if (tabs && freshTabs) tabs.parentNode.replaceChild(freshTabs, tabs);
    else if (tabs) tabs.parentNode.removeChild(tabs);
    else if (freshTabs && head) head.appendChild(freshTabs);
  }
  // обновляем цены и кнопки на открытой странице, не перерисовывая её
  function refreshStock() {
    $all('[data-foot]').forEach(function (f) { var p = byId[f.getAttribute('data-foot')]; if (p) f.innerHTML = footInner(p); });
    var r = route();
    var p = productOpen && r.name === 'product' ? byId[r.id] : null;
    if (p && $('[data-buy="' + p.id + '"]')) {
      if (p.opts && pdpOpt >= p.opts.values.length) pdpOpt = firstOpt(p);
      $('[data-pdp-price]').innerHTML = pdpPrice(p, pdpOpt);
      var list = $('.opts__list');
      if (list && p.opts) list.innerHTML = p.opts.values.map(function (v, i) { return optBtn(p, i); }).join('');
      $('[data-buy="' + p.id + '"]').outerHTML = buyBlock(p, pdpOpt);
    }
    if ($('#cart') && !$('#cart').hidden) renderCart();
  }

  loadShop();
  syncTilda();
  initLenis();
  render(true);
  updateBadges();
  boot();
  if (TILDA) setInterval(function () { updateBadges(); }, 2000); // корзина Tilda меняется своими кнопками
  /* Личный кабинет покупателя (Tilda Members): шапка Tilda со своим значком спрятана, поэтому значок в нашей шапке.
     Ссылку #openmembersbar перехватывает скрипт Tilda: открывает окно входа или меню кабинета */
  if (TILDA && $('[data-account]')) $('[data-account]').hidden = false;
  window.__lsRendered = true; // сигнал для tools/build.mjs: страница отрисована, можно сохранять HTML
})();
