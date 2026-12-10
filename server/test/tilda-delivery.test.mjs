// Правила корзины Tilda (assets/tilda-delivery.js): доставка заказов с фольгой и минимум для промокода.
// Функции Tilda заменены заглушками, в сеть тест не ходит.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const SRC = readFileSync(new URL('../../assets/tilda-delivery.js', import.meta.url), 'utf8');
const FOIL = { name: 'Набор фольги для колористов', uid: 744969333973, quantity: 1, amount: 3347 };
const item = (amount) => ({ name: 'Шампунь', uid: 1, quantity: 1, amount });

function shop(products) {
  const set = [], radios = [], errors = [], activated = [];
  const w = {
    setTimeout: () => 0, addEventListener: () => {}, CustomEvent: class {},
    document: { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] },
    tcart: { products },
    tcart_newDelivery: { createRadio: (o) => radios.push(o), updatePriceValueInRadio: (price, id) => set.push([id, price]) },
    t_promocode__setError: (group, text) => errors.push(text.replace(/ /g, ' ')),
    t_promocode__renderActivated: (group, promo) => activated.push(promo.promocode),
    tcart__updateTotalProductsinCartObj() {
      const t = w.tcart;
      t.prodamount = t.products.reduce((s, p) => s + p.amount, 0);
      if (t.promocode) t.prodamount_withdiscount = t.prodamount - 600; else delete t.prodamount_withdiscount;
    }
  };
  w.window = w;
  vm.runInNewContext(SRC, w);
  w.tcart__updateTotalProductsinCartObj();
  const price = (title, value) => {
    w.tcart_newDelivery.createRadio({ serviceId: title, title, minimumPrice: value, staticPrice: 0 });
    w.tcart_newDelivery.updatePriceValueInRadio(value, title);
    return [radios.at(-1).minimumPrice, set.at(-1)[1]];
  };
  return { w, price, errors, activated };
}

test('фольга, меньше 4500: Яндекс −20%, СДЭК и Почта +20%, остальное без изменений', () => {
  const { price } = shop([FOIL, item(1152)]); // 4499
  assert.deepEqual(price('Яндекс Доставка', 890.6), [712.48, 712.48]);
  assert.deepEqual(price('Доставка СДЭК', 413.39), [496.07, 496.07]);
  assert.deepEqual(price('Почта России', 708), [849.6, 849.6]);
  assert.deepEqual(price('Товар за границу', 650), [650, 650]);
  assert.deepEqual(price('Доставка СДЭК', 0), [0, 0]);
});

test('от 4500, без фольги или с удалённой фольгой цены не меняются', () => {
  for (const products of [[FOIL, item(1153)], [item(3600)], [{ ...FOIL, deleted: 'yes' }, item(500)]]) {
    const { w, price } = shop(products);
    if (products[0].deleted) w.tcart.prodamount = 500;
    for (const t of ['Яндекс Доставка', 'Доставка СДЭК', 'Почта России']) assert.deepEqual(price(t, 500), [500, 500]);
  }
});

test('PILULYA2026: до 4990 не принимается, с 4990 действует, другие коды не трогаем', () => {
  const low = shop([item(4989)]);
  low.w.t_promocode__renderActivated({}, { promocode: 'pilulya2026' });
  assert.deepEqual(low.activated, []);
  assert.match(low.errors[0], /от 4 990 ₽.*на 1 ₽/);
  low.w.t_promocode__renderActivated({}, { promocode: 'ДРУГОЙ' });
  assert.deepEqual(low.activated, ['ДРУГОЙ']);

  const ok = shop([item(4990)]);
  ok.w.t_promocode__renderActivated({}, { promocode: 'PILULYA2026' });
  assert.deepEqual(ok.activated, ['PILULYA2026']);
});

test('промокод снимается, когда товаров стало меньше чем на 4990', () => {
  const { w } = shop([item(5500)]);
  w.tcart.promocode = { promocode: 'PILULYA2026', discountsum: '600' };
  w.tcart__updateTotalProductsinCartObj();
  assert.equal(w.tcart.prodamount_withdiscount, 4900);
  w.tcart.products[0].amount = 3947;
  w.tcart__updateTotalProductsinCartObj();
  assert.equal(w.tcart.promocode, undefined);
  assert.equal(w.tcart.prodamount_withdiscount, undefined);
});
