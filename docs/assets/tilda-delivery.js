/* LisinaShop: правила корзины Tilda, которых нет в её настройках.
   1. Доставка (просьба клиента 09.12.2026, вместо +300 ₽ от 05.12): в корзине есть набор фольги, а товаров меньше чем на 4 500 ₽ —
      Яндекс Доставка на 20% дешевле, СДЭК и Почта России на 20% дороже. Остальные способы без изменений.
   2. Промокод PILULYA2026 действует от 4 990 ₽: у промокодов Tilda минимальной суммы нет, 09.12 он сработал на заказе в 3 947 ₽.
   Цену доставки и скидку считает Tilda (tilda-delivery, tilda-cart, tilda-promocode); скрипт оборачивает её функции.
   На странице Tilda 10.12 стоят чужие вставки со старыми условиями (плашка «+300 ₽» в корзине, промокод от 4 500 ₽):
   плашку переписываем, а про промокод отвечаем раньше них, чтобы покупатель не видел двух разных условий.
   Файл подключается на всех страницах сайта Tilda (корзина общая) и из ls-tilda.js на главной. */
(function () {
  'use strict';
  if (window.__LS_DELIVERY) return;
  window.__LS_DELIVERY = true;

  var LIMIT = 4500;
  var FOIL_UIDS = ['744969333973']; // «Набор фольги для колористов», страница /rashod
  var RATES = [{ re: /яндекс|yandex/i, k: 0.8 }, { re: /сдэк|cdek|почт/i, k: 1.2 }]; // первое совпадение по названию службы
  var PROMO_MIN = { PILULYA2026: 4990 };
  var titles = {};

  function live(p) { return !!p && p.deleted !== 'yes' && Number(p.quantity) > 0; }

  /* ---------- доставка ---------- */
  function isFoil(p) {
    if (!live(p)) return false;
    return FOIL_UIDS.indexOf(String(p.gen_uid || '')) !== -1 || FOIL_UIDS.indexOf(String(p.uid || '')) !== -1 || /фольг/i.test(String(p.name || ''));
  }
  // та же сумма, по которой Tilda считает бесплатную доставку (см. getServices в tilda-delivery)
  function cartAmount() {
    var t = window.tcart || {};
    if (t.prodamount_withdiscount || t.prodamount_withdiscount === 0) return Number(t.prodamount_withdiscount) || 0;
    return goodsAmount();
  }
  function applies() {
    var t = window.tcart;
    return !!(t && t.products && t.products.some(isFoil) && cartAmount() < LIMIT);
  }
  function rate(title) {
    for (var i = 0; i < RATES.length; i++) if (RATES[i].re.test(title || '')) return RATES[i].k;
    return 1;
  }
  function serviceTitle(id) {
    if (titles[id]) return titles[id];
    var input = document.querySelector('.t706 input.t-radio_delivery[data-service-id="' + id + '"]');
    var label = input && input.closest('label');
    return label ? label.textContent : '';
  }
  // цена приходит от Tilda как число или строка; пустую и нулевую (бесплатно) не трогаем
  function price(v, title) {
    if (!(Number(v) > 0) || !applies()) return v;
    return Math.round(Number(v) * rate(title) * 100) / 100;
  }
  function wrapDelivery() {
    var d = window.tcart_newDelivery;
    if (!d || typeof d.createRadio !== 'function' || typeof d.updatePriceValueInRadio !== 'function') return false;
    if (d.__lsExtra) return true;
    d.__lsExtra = true;
    var create = d.createRadio;
    d.createRadio = function (o) {
      if (o && o.serviceId) titles[o.serviceId] = o.title || '';
      if (o) { o.minimumPrice = price(o.minimumPrice, o.title); o.staticPrice = price(o.staticPrice, o.title); }
      return create.apply(this, arguments);
    };
    var setPrice = d.updatePriceValueInRadio;
    d.updatePriceValueInRadio = function (v, id) {
      var args = Array.prototype.slice.call(arguments);
      args[0] = price(v, serviceTitle(id));
      return setPrice.apply(this, args);
    };
    // список служб успел нарисоваться раньше нас — пересчитать
    if (document.querySelector('#delivery-services-wrapper input') && typeof window.tcart__rerenderDeliveryServices === 'function') window.tcart__rerenderDeliveryServices();
    return true;
  }

  /* плашка #foil-shipping-conditions: её вставляет и убирает код страницы Tilda, мы меняем только текст */
  var NOTICE = 'Если в заказе до 4\u00a0500\u00a0₽ есть фольга, Яндекс Доставка на\u00a020% дешевле, а\u00a0СДЭК и\u00a0Почта России на\u00a020% дороже. Цены доставки указаны уже с\u00a0учётом этого.';
  function fixNotice() {
    var n = document.getElementById('foil-shipping-conditions');
    if (!n || n.getAttribute('data-ls')) return;
    n.setAttribute('data-ls', '1');
    var p = document.createElement('p');
    p.textContent = NOTICE;
    n.textContent = '';
    n.appendChild(p);
  }
  if (window.MutationObserver) new MutationObserver(fixNotice).observe(document, { childList: true, subtree: true });
  fixNotice();

  /* ---------- промокод ---------- */
  // сумма товаров до промокода (с учётом скидок магазина, если они есть)
  function goodsAmount() {
    var t = window.tcart || {};
    if (window.t_cart__discounts && window.t_cart__discounts.length && t.prodamount_withdyndiscount !== undefined) return Number(t.prodamount_withdyndiscount) || 0;
    return Number(t.prodamount) || 0;
  }
  function promoMin(promo) {
    var code = promo && typeof promo.promocode === 'string' ? promo.promocode.trim().toUpperCase() : '';
    return Object.prototype.hasOwnProperty.call(PROMO_MIN, code) ? PROMO_MIN[code] : 0;
  }
  function rub(n) { return String(Math.ceil(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ₽'; }
  function promoText(min) { return 'Промокод действует при заказе от ' + rub(min) + '. Добавьте товаров ещё на ' + rub(min - goodsAmount()) + '.'; }
  function showPromoError(group, text) {
    if (group && typeof window.t_promocode__setError === 'function') window.t_promocode__setError(group, text);
  }
  function showPromoErrors(min) {
    Array.prototype.forEach.call(document.querySelectorAll('.t706 .t-inputpromocode__wrapper'), function (w) { showPromoError(w.closest('[data-input-lid]'), promoText(min)); });
  }
  // нажатие «применить» и Enter: window ловит событие раньше обработчиков на document
  function guardInput(e) {
    var el = e.target, wrap = el && el.closest && el.closest('.t706 .t-inputpromocode__wrapper');
    if (!wrap || (e.type === 'click' ? !el.closest('.t-inputpromocode__btn') : e.key !== 'Enter' || !el.matches('.t-inputpromocode'))) return;
    var field = wrap.querySelector('.t-inputpromocode');
    var min = field ? promoMin({ promocode: field.value }) : 0;
    if (!min || goodsAmount() >= min) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    showPromoError(wrap.closest('[data-input-lid]'), promoText(min));
  }
  window.addEventListener('click', guardInput, true);
  window.addEventListener('keydown', guardInput, true);
  // промокод уже стоит, а товаров в корзине стало меньше минимума: снять его, поле ввода вернуть
  function dropPromo() {
    var t = window.tcart, code = t.promocode.promocode;
    delete t.promocode;
    delete t.prodamount_discountsum;
    delete t.prodamount_withdiscount;
    (t.products || []).forEach(function (p) { if (p) delete p.promocode_discountsum; });
    if (window.cartCalculator) window.cartCalculator.appliedPromocode = null;
    Array.prototype.forEach.call(document.querySelectorAll('.t706 .t-inputpromocode__wrapper'), function (w) {
      w.dispatchEvent(new CustomEvent('tcart:promocode:reset', { detail: code }));
    });
    if (window.tcart_newDeliveryActive && typeof window.tcart__rerenderDeliveryServices === 'function') window.tcart__rerenderDeliveryServices();
  }
  function wrapPromoInput() {
    var orig = window.t_promocode__renderActivated;
    if (typeof orig !== 'function') return false;
    window.t_promocode__renderActivated = function (group, promo) {
      var min = promoMin(promo);
      if (min && goodsAmount() < min) { showPromoError(group, promoText(min)); return; }
      return orig.apply(this, arguments);
    };
    return true;
  }
  function wrapTotals() {
    var orig = window.tcart__updateTotalProductsinCartObj;
    if (typeof orig !== 'function') return false;
    window.tcart__updateTotalProductsinCartObj = function () {
      var t = window.tcart;
      var min = t ? promoMin(t.promocode) : 0; // смотрим до пересчёта: вставка на странице может снять промокод сама
      var r = orig.apply(this, arguments);
      if (min && goodsAmount() < min) {
        if (window.tcart.promocode) { dropPromo(); r = orig.apply(this, arguments); }
        setTimeout(function () { if (goodsAmount() < min) showPromoErrors(min); }, 0);
      }
      return r;
    };
    return true;
  }

  // скрипты Tilda грузятся в своём порядке (доставка — иногда только при открытии корзины): ждём каждый и оборачиваем один раз
  var todo = [wrapDelivery, wrapPromoInput, wrapTotals];
  (function wait() {
    todo = todo.filter(function (f) { return !f(); });
    if (todo.length) setTimeout(wait, 200);
  })();
})();
