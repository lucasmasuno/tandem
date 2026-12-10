// The list: three lanes, To do order (in progress top, Someday bottom).
const expect = (c, msg) => { if (!c) throw new Error(msg); };
export default {
  title: 'Board list: lanes and To do order',
  open: { board: 'hachi' },
  fullPage: true,
  steps: [
    ['Only three lanes show', async p => {
      const names = await p.$$eval('#groups .gh', g => g.map(x => x.innerText.replace(/\s*\d+\s*[›⌄]?\s*$/, '').trim()));
      expect(names.every(n => ['Waiting on you', 'To do', 'Done'].includes(n)), 'lanes: ' + names.join(', '));
      expect(!names.includes('In progress') && !names.includes('Someday'), 'extra lanes: ' + names.join(', '));
    }],
    ['To do: in progress first, Someday last', async p => {
      const rows = await p.$$eval('#groups .group', g => { const s = g.find(x => /To do/.test(x.querySelector('.gh').innerText)); return [...s.querySelectorAll('.row')].map(r => r.innerText); });
      const lastWorking = rows.findLastIndex(r => /Working on it/.test(r)), firstOther = rows.findIndex(r => !/Working on it/.test(r));
      expect(rows.some(r => /Build the card/.test(r) && /Working on it/.test(r)), 'in-progress task missing its tag');
      expect(lastWorking < firstOther, 'an in-progress item sits below a regular to-do');
      expect(/someday idea/.test(rows.at(-1)) && /Someday/.test(rows.at(-1)), 'last row is not the Someday item');
    }],
  ],
};
