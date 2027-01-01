import type { Button, Cartridge, Screen } from '../model.ts';

export default function createGame(variant = false): Cartridge {
  // The forecast gives paying customers at each price. Cook in batches of three.
  const nights = [
    { title: 'Light rain', line: 'Office workers want a warm supper.', guests: [6, 5, 2] },
    { title: 'School fair', line: 'The students are hungry and short on coins.', guests: [12, 4, 1] },
    { title: 'Sleeper train', line: 'Six first-class passengers want the house special.', guests: [6, 6, 6] },
    { title: 'Storm warning', line: 'The last two trains are cancelled.', guests: [4, 3, 1] },
    { title: 'Fireworks', line: 'A whole crowd is waiting on the platform.', guests: [10, 9, 5] },
  ];
  const prices = [4, 6, 8];
  const sizes = [3, 6, 9];
  const rent = variant ? 146 : 116;
  let regulars = 0;
  const demand = (i: number) => nights[day].guests[i] + regulars;
  let cash = 18, day = 0, stock = 3, price = 1, total = 0;
  let receipt = '';
  const ended = () => !!receipt && day === nights.length - 1;

  function act(id: string): void {
    if (id === 'again' && ended()) {
      cash = 18; day = 0; stock = 3; price = 1; total = regulars = 0; receipt = '';
      return;
    }
    if (receipt) {
      if (id === 'next' && !ended()) { day++; receipt = ''; }
      return;
    }
    if (id.startsWith('price') && prices[+id.slice(5)]) price = +id.slice(5);
    if (id.startsWith('pot')) {
      const n = +id.slice(3);
      if (sizes.includes(n) && n * 2 <= cash) stock = n;
    }
    if (id !== 'open' || stock * 2 > cash) return;
    const guests = demand(price);
    const served = Math.min(stock, guests);
    const revenue = served * prices[price];
    const profit = revenue - stock * 2;
    total += served;
    cash += profit;
    receipt = 'Sold ' + served + ' of ' + stock + ' bowls. ' + revenue + ' in, ' + stock * 2 + ' spent. Net ' + (profit >= 0 ? '+' : '') + profit + ' coins.';
    if (variant && !ended()) {
      regulars = served === guests ? 2 : 0;
      receipt += regulars ? ' Everyone ate. Two extra guests tomorrow!' : ' Some went hungry. No regulars tomorrow.';
    }
    if (ended()) receipt += cash >= rent ? ' Rent paid! ' + (cash - rent) + ' coins to spare.' : ' Short by ' + (rent - cash) + ' coins.';
    if (stock * 2 > cash) stock = 3;
  }

  function draw(s: Screen): void {
    s.sky('#16122f', '#883977');
    s.disk(249, 21, 12, '#ffc58f');
    for (let i = 0; i < 13; i++) {
      const x = i * 27;
      s.box(x, 21 + i * 19 % 28, 24, 70, '#281e48');
      for (let j = 0; j < 5; j++) s.box(x + 4 + j % 3 * 6, 48 + j * 5, 4, 4, i % 2 ? '#f89078' : '#5076a1');
    }
    if (day === 0 || day === 3) {
      for (let i = 0; i < 95; i++) s.line(i * 29 % 320, i * 43 % 74, i * 29 % 320 - 2, i * 43 % 74 + 6, '#997bbe');
    }
    if (day === 4) {
      for (let i = 0; i < 17; i++) s.line(280, 38, 280 + 21 * Math.cos(i * 0.37), 38 + 21 * Math.sin(i * 0.37), '#ffd764');
    }
    // Red noren and wooden counter.
    for (const x of [6, 132, 304]) s.box(x, 0, 9, 120, '#682f35');
    for (let i = 0; i < 15; i++) {
      s.box(i * 22, 0, 20, 12 + i % 3, i % 2 ? '#be383a' : '#ed5440');
      s.box(i * 22, 10, 20, 2, '#ffb652');
    }
    s.box(0, 87, 320, 41, '#914337');
    for (let i = 0; i < 4; i++) s.box(0, 88 + i * 11, 320, 3, '#c6683f');
    s.box(0, 86, 320, 6, '#ffb55e');
    s.box(0, 92, 320, 4, '#662b32');
    s.disk(25, 41, 12, '#fc7547');
    s.box(16, 29, 18, 24, '#ffab53');
    s.box(20, 27, 8, 29, '#ffcf64');
    for (let i = 0; i < 4; i++) s.box(14, 33 + i * 5, 22, 1, '#cf4743');
    s.sprite(51, 30, [
      '.KKK.........KKK.', '.KPPK.......KPPK.', '.KPPPOOOOOOOPPPK.', '.KOOOOBBOBBOOOOK.',
      'KOOBOOOBOBOOOBOOK', 'KOOOOOOOOOOOOOOOK', 'KOOOKKOOOOOKKOOOK', 'KPPKOOWWWWWOOKPPK',
      'KOOOWWWWKWWWWOOOK', '.KOWWWKKWKKWWWOK.', '..KKWWWWWWWWWKK..', '...RRRRRRRRRRR...',
      '...OORRRRRRROO...', '..OWWOORROOOWWO..', '..WWWWOOOOWWWWW..',
    ], { K: '#32152c', O: '#fe9e42', B: '#bd522f', P: '#ff9382', W: '#fff3ce', R: '#df3543' }, 4);
    s.box(150, 21, 147, 56, '#e98646');
    s.box(153, 24, 141, 50, '#281b39');
    s.text(nights[day].title.toUpperCase(), 224, 36, '#ffdc79', 12);
    s.text(receipt ? total + ' served so far' : stock + ' bowls at ' + prices[price] + ' each', 224, 56, '#fff0d6', 11);
    for (let i = 0; i < stock / 3; i++) {
      const x = 162 + i * 49;
      s.sprite(x - 15, 85, [
        '...WW..W...', '....W.W....', '...W...W...', '...W..W....', '....Y..YY..',
        '.YRYWYYGGY.', 'WWWWWWWWWWW', '.RRRRRRRRR.', '..WWWWWWW..', '....RRR....',
      ], { W: '#ffefc3', R: '#ef4942', Y: '#ffce55', G: '#64aa64' }, 3);
    }
    s.box(6, 120, 308, 4, '#261929');
    s.box(6, 120, Math.min(308, 308 * cash / rent), 4, '#b6f27d');
  }

  return {
    help: variant ? 'Make 146 coins in five nights. Each bowl costs 2. Serve everyone to bring two extra guests tomorrow. They count in the forecast.'
      : 'Make 116 coins for rent in five nights. Each bowl costs 2 to prepare. Unsold bowls go to waste.',
    act, draw,
    view() {
      const stockKeys = sizes.map((n): Button => ({
        id: 'pot' + n, label: n + ' bowls', hint: 'Costs ' + n * 2,
        disabled: n * 2 > cash, pressed: n === stock, tone: n === stock ? 'selected' : undefined,
      }));
      const priceKeys = prices.map((p, i): Button => ({
        id: 'price' + i, label: p + ' coins', hint: demand(i) + (demand(i) === 1 ? ' guest' : ' guests'),
        pressed: price === i, tone: price === i ? 'selected' : undefined,
      }));
      return {
        hud: ['Night ' + (day + 1) + '/5', cash + '/' + rent + ' coins'],
        status: receipt || nights[day].line + ' Choose a batch and a price. The forecast shows who will pay.',
        state: ended() ? cash >= rent ? 'won' : 'lost' : undefined,
        description: nights[day].title + '. ' + total + ' bowls served so far. ' + stock + ' bowls at ' + prices[price] + ' coins each.',
        rows: receipt ? [[{ id: ended() ? 'again' : 'next', label: ended() ? 'New week' : 'Next night', tone: 'go' }]]
          : [stockKeys, priceKeys, [{ id: 'open', label: 'Open the stall', tone: 'go' }]],
      };
    },
  };
}
