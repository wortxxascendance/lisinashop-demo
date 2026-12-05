/* LisinaShop: доплата к доставке в корзине Tilda (просьба Юли 05.12.2026).
   Если в корзине набор фольги, а сумма товаров меньше 4 500 ₽, к доставке СДЭК и Почтой России прибавляется 300 ₽.
   Яндекс Доставка, самовывоз и остальные способы — без доплаты.
   Цену доставки считает Tilda (tilda-delivery, объект tcart_newDelivery); скрипт прибавляет доплату к цене,
   которую она ставит выбранной службе, и к подписи «от … р.» в списке служб.
   Файл подключается на всех страницах сайта Tilda (корзина общая) и из ls-tilda.js на главной. */
(function () {
  'use strict';
  if (window.__LS_DELIVERY) return;
  window.__LS_DELIVERY = true;

  var EXTRA = 300;
  var LIMIT = 4500;
  var FOIL_UIDS = ['744969333973']; // «Набор фольги для колористов», страница /rashod
  var PAID = /сдэк|cdek|почт/i;
  var FREE = /яндекс|yandex/i;
  var titles = {};

  function isFoil(p) {
    if (!p || p.deleted === 'yes' || !(Number(p.quantity) > 0)) return false;
    return FOIL_UIDS.indexOf(String(p.gen_uid || '')) !== -1 || FOIL_UIDS.indexOf(String(p.uid || '')) !== -1 || /фольг/i.test(String(p.name || ''));
  }
  // та же сумма, по которой Tilda считает бесплатную доставку (см. getServices в tilda-delivery)
  function cartAmount() {
    var t = window.tcart || {};
    if (t.prodamount_withdiscount || t.prodamount_withdiscount === 0) return Number(t.prodamount_withdiscount) || 0;
    if (window.t_cart__discounts && window.t_cart__discounts.length && t.prodamount_withdyndiscount !== undefined) return Number(t.prodamount_withdyndiscount) || 0;
    return Number(t.prodamount) || 0;
  }
  function applies() {
    var t = window.tcart;
    if (!t || !t.products || !t.products.some(isFoil)) return false;
    return cartAmount() < LIMIT;
  }
  function paidTitle(title) { return PAID.test(title || '') && !FREE.test(title || ''); }
  function serviceTitle(id) {
    if (titles[id]) return titles[id];
    var input = document.querySelector('.t706 input.t-radio_delivery[data-service-id="' + id + '"]');
    var label = input && input.closest('label');
    return label ? label.textContent : '';
  }
  function plus(v) { return Math.round((Number(v) + EXTRA) * 100) / 100; }
  function isPrice(v) { return v !== '' && v !== null && v !== undefined && isFinite(Number(v)); }

  function wrap(d) {
    if (!d || d.__lsExtra) return;
    d.__lsExtra = true;
    var create = d.createRadio;
    if (typeof create === 'function') {
      d.createRadio = function (o) {
        if (o && o.serviceId) titles[o.serviceId] = o.title || '';
        if (o && paidTitle(o.title) && applies()) {
          if (isPrice(o.minimumPrice) && Number(o.minimumPrice) > 0) o.minimumPrice = plus(o.minimumPrice);
          if (Number(o.staticPrice) > 0) o.staticPrice = plus(o.staticPrice);
        }
        return create.apply(this, arguments);
      };
    }
    var setPrice = d.updatePriceValueInRadio;
    if (typeof setPrice === 'function') {
      d.updatePriceValueInRadio = function (price, id) {
        var args = Array.prototype.slice.call(arguments);
        if (isPrice(price) && paidTitle(serviceTitle(id)) && applies()) args[0] = plus(price);
        return setPrice.apply(this, args);
      };
    }
  }

  // tilda-delivery подгружается, когда открывают корзину: ждём объект и оборачиваем один раз
  var tries = 0;
  (function wait() {
    if (window.tcart_newDelivery && typeof window.tcart_newDelivery.updatePriceValueInRadio === 'function') { wrap(window.tcart_newDelivery); return; }
    tries++;
    setTimeout(wait, tries < 100 ? 300 : 2000);
  })();
})();
