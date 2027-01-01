import type { Button, Cartridge, Screen } from '../model.ts';

export default function createGame(variant = false): Cartridge {
  // Pair the smallest claim that explains the news with the two records that establish it.
  const editions = [
    {
      slug: 'THE MISSING 6:10',
      lead: 'The 6:10 never left the station. The mayor blames a walkout. Why did the train stay put?',
      records: [
        ['Union poster', '“Walk out at dawn!” The date is last May.'],
        ['Crew clock', 'All six members signed in at 5:40 today.'],
        ['Tunnel log', '4:50 · Dispatch blocked the line until 7:00.'],
        ['Street column', 'A vendor heard that drivers had quit.'],
      ],
      headlines: ['All six drivers walk off the job', 'Dispatch shut the line before the crew clocked in', 'An engine failure delays the morning train'],
      proof: [1, 2], answer: 1,
      finding: 'The tunnel log puts the closure at 4:50. Every crew member clocked in at 5:40.',
    },
    {
      slug: 'PRIVATE TRACK',
      lead: 'A reader saw lights in the closed tunnel. What went through while the passengers waited?',
      records: [
        ['Signal tape', '5:55 · Freight 17 entered the tunnel.'],
        ['Repair order', 'A crack on Platform 2 needs inspection next week.'],
        ['Station photo', 'An empty platform. The clock is out of frame.'],
        ['Cargo register', 'Freight 17 carries prize orchids for the palace.'],
      ],
      headlines: ['Repair crews replace broken rails', 'Palace orders citywide shutdown', 'Palace orchids rode through the closed tunnel'],
      proof: [0, 3], answer: 2,
      finding: 'The signal tape places Freight 17 in the tunnel. The cargo register identifies its orchids.',
    },
    {
      slug: 'FOLLOW THE FARE',
      lead: 'The palace denies buying priority. A brown envelope lands on your desk. Who actually got paid?',
      records: [
        variant ? ['Council diary', 'The mayor visited the freight yard yesterday.'] : ['Anonymous tip', '“I’d look for a bribe in the mayor’s pocket.”'],
        ['Flower invoice', 'A 900-coin priority charge paid to account 26.'],
        ['Bank register', 'Account 26 belongs to the city rail office.'],
        ['Mayor’s diary', '“Roses at noon. Speech at the flower show.”'],
      ],
      headlines: ['City rail office took a 900-coin priority fee', 'Mayor pockets 900 coins in private deal', 'Flower show cancelled over train scandal'],
      proof: [1, 2], answer: 0,
      finding: 'The invoice names account 26. The bank register traces it to the rail office, with no evidence of a personal payout.',
    },
  ];
  const endings = [
    'The paper retracts the whole series. The night editor hands you the crossword.',
    'One story holds up. The correction takes the front page and the file stays open.',
    'Two stories hold up. The station refunds the passengers and the council requests the records.',
    'Every story holds up. The crew is cleared and the city makes its priority fees public.',
  ];
  const tips = [
    { slot: 2, tip: '“Check the relay. Dispatch locked the signal before dawn.”',
      places: ['Crew locker', 'Signal cabin'], right: 1, dead: 'The locker has a timetable, no record of a closure.',
      record: ['Relay strip', '4:50 · Dispatch locked the line until 7:00.'],
      finding: 'The relay strip logs a 4:50 lockout. The crew clock shows all six arrived by 5:40.' },
    { slot: 3, tip: '“They wrapped the stems before loading. A packing slip went with them.”',
      places: ['Freight office', 'Ticket booth'], right: 0, dead: 'Passenger tickets cannot tell you what the freight carried.',
      record: ['Packing slip', 'Freight 17 · Six crates of palace orchids.'],
      finding: 'The signal tape identifies the train. Its packing slip names the cargo.' },
    { slot: 2, tip: '“The receiving account is on the last page of the public budget.”',
      places: ['Palace kitchen', 'City archive'], right: 1, dead: 'The kitchen has a delivery receipt, but no public accounts.',
      record: ['Budget annex', 'City rail office · Deposit account 26.'],
      finding: 'The invoice records the fee. The city budget assigns account 26 to the rail office.' },
  ];
  let followed = false, deadEnd = '';
  const record = (i: number) => !variant || i !== tips[page].slot ? editions[page].records[i]
    : followed ? tips[page].record : ['Follow a tip', tips[page].tip];
  let page = 0, score = 0;
  let cited: number[] = [];
  let phase: 'read' | 'trace' | 'write' | 'print' | 'end' = 'read';
  let verdict = '', printed = '';

  function act(id: string): void {
    const paper = editions[page];
    const index = Number(id.slice(1));
    if (phase === 'read') {
      if (id === 'write' && cited.length === 2) phase = 'write';
      else if (/^r[0-3]$/.test(id)) {
        if (variant && !followed && index === tips[page].slot) { phase = 'trace'; deadEnd = ''; return; }
        if (cited.includes(index)) cited = cited.filter((i) => i !== index);
        else cited = [...cited, index].slice(-2);
      }
    } else if (phase === 'trace') {
      if (id === 'back') phase = 'read';
      else if (/^t[01]$/.test(id)) {
        if (index === tips[page].right) { followed = true; phase = 'read'; }
        else deadEnd = tips[page].dead;
      }
    } else if (phase === 'write') {
      if (id === 'back') phase = 'read';
      if (/^h[0-2]$/.test(id)) {
        printed = paper.headlines[index];
        const facts = index === paper.answer;
        const proof = paper.proof.every((i) => cited.includes(i));
        if (facts && proof) score++;
        verdict = facts && proof ? 'Story verified. ' : facts ? 'Right headline, weak citations. ' : 'Correction due. ';
        phase = 'print';
      }
    } else if (phase === 'print' && id === 'next') {
      if (page === editions.length - 1) phase = 'end';
      else { phase = 'read'; page++; cited = []; printed = ''; followed = false; }
    } else if (phase === 'end' && id === 'again') {
      score = page = 0; phase = 'read'; cited = []; printed = verdict = ''; followed = false;
    }
  }

  function draw(s: Screen): void {
    s.sky('#161631', '#4e3758');
    // Rain on the window, the press desk and a string board.
    for (let i = 0; i < 10; i++) {
      const h = (i * 13) % 38 + 22;
      s.box(i * 19, 84 - h, 17, h, '#252340');
      s.box(i * 19 + 4, 90 - h, 4, 5, i % 2 ? '#fbb365' : '#66608b');
    }
    for (let i = 0; i < 42; i++) s.line(i * 23 % 166, i * 31 % 78, i * 23 % 166 - 2, i * 31 % 78 + 5, '#666692');
    s.box(0, 79, 320, 49, '#563243');
    s.box(0, 84, 320, 3, '#874c42');
    s.box(178, 0, 142, 79, '#49273a');
    s.box(184, 4, 130, 70, '#955240');
    const pins = [[204, 12], [268, 9], [229, 44], [290, 40]];
    pins.forEach(([x, y], i) => {
      s.box(x - 10, y - 2, 22, 24, cited.includes(i) ? '#ffe892' : '#e5c4a0');
      s.text('ABCD'[i], x, y + 10, '#503144', 12);
      s.disk(x, y, 2, '#c6313a');
    });
    if (cited.length === 2) {
      const [x, y] = pins[cited[0]], [a, b] = pins[cited[1]];
      s.line(x, y, a, b, '#e33140', 2);
    }
    s.box(8, 8, 164, 83, '#fae5b7');
    s.box(15, 15, 150, 2, '#40324a');
    s.text('THE NIGHT PRINT', 90, 29, '#3a263b', 14);
    s.box(15, 40, 150, 2, '#40324a');
    s.text(phase === 'end' ? 'FINAL EDITION' : editions[page].slug, 90, 56, '#5a3036', 11);
    for (let i = 0; i < 4; i++) s.box(17, 69 + i * 5, 145 - (i * 13) % 32, 2, '#c49d7d');
    s.box(3, 83, 172, 12, '#231b31');
    s.box(10, 82, 158, 4, '#697183');
    s.box(17, 94, 146, 34, '#35304a');
    for (let i = 0; i < 14; i++) for (let j = 0; j < 3; j++) s.disk(23 + i * 10 + j * 2, 100 + j * 10, 3, '#eccda3');
    s.text(phase === 'end' ? 'CLOSED' : phase === 'print' ? 'IN PRINT' : phase === 'write' ? 'HEADLINE' : 'EVIDENCE', 250, 104, '#ffcb82', 13);
  }

  return {
    help: variant ? 'Anonymous sources give leads. Follow each tip to a document you can cite. Two records must prove the headline you publish.'
      : 'Cite two records, then publish the headline they prove. A true story still needs the right evidence.',
    act, draw,
    view() {
      const paper = editions[page];
      let rows: Button[][];
      let status: string;
      if (phase === 'read') {
        status = paper.lead;
        const records = paper.records.map((_, i): Button => ({
          id: 'r' + i, keys: ['Digit' + (i + 1)], label: 'ABCD'[i] + ' · ' + record(i)[0], hint: record(i)[1],
          pressed: cited.includes(i), tone: cited.includes(i) ? 'selected' : undefined,
        }));
        rows = [records.slice(0, 2), records.slice(2), [{ id: 'write', label: 'Set headline · ' + cited.length + '/2', disabled: cited.length !== 2, tone: 'go' }]];
      } else if (phase === 'trace') {
        status = (deadEnd || tips[page].tip) + ' Where can you verify the tip?';
        rows = [tips[page].places.map((label, i) => ({ id: 't' + i, label })), [{ id: 'back', label: 'Review records', tone: 'muted' }]];
      } else if (phase === 'write') {
        status = 'On the record: ' + cited.map((i) => record(i)[0]).join(' + ') + '. Which line can you defend?';
        rows = paper.headlines.map((label, i) => [{ id: 'h' + i, label }]);
        rows.push([{ id: 'back', label: 'Review records', tone: 'muted' }]);
      } else if (phase === 'print') {
        status = '“' + printed + '” ' + verdict + (variant ? tips[page].finding : paper.finding);
        rows = [[{ id: 'next', label: page === 2 ? 'Read the aftermath' : 'Next edition', tone: 'go' }]];
      } else {
        status = endings[score];
        rows = [[{ id: 'again', label: 'Reopen the file', tone: 'go' }]];
      }
      return {
        hud: ['Edition ' + (page + 1) + '/3', score + ' verified'], rows, status,
        description: paper.slug + '. Selected records: ' + (cited.map((i) => record(i)[0]).join(', ') || 'none'),
        state: phase === 'end' ? score === 3 ? 'won' : 'lost' : undefined,
      };
    },
  };
}
