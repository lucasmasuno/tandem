// A teammate who can read only the Hachi repo (main answers 404): only the Hachi tab, names from Hachi meta, no error.
import fs from 'node:fs';
const expect = (c, msg) => { if (!c) throw new Error(msg); };
const HACHI = 'hachi-org/tandem-hachi';
const all = JSON.parse(fs.readFileSync(new URL('../fixture/board.json', import.meta.url)));
const hachi = { meta: { people: { lucasmasuno: { name: 'Lucas' }, 'blau-catsup': { name: 'Blau', areas: ['design'] } } },
  tasks: Object.fromEntries(Object.entries(all.tasks).filter(([, t]) => t.board === 'hachi')), notes: {} };
export default {
  title: 'Teammate: Hachi repo only',
  open: { board: 'personal', me: 'blau-catsup', main: false, repos: { [HACHI]: hachi } },
  steps: [
    ['Only the Hachi tab, Hachi cards showing', async p => {
      expect(!(await p.isVisible('#seg button[data-b="personal"]')), 'Personal tab shows');
      expect(await p.$eval('#seg button[data-b="hachi"]', b => b.classList.contains('on')), 'Hachi tab not selected');
      expect(await p.isVisible('#view [data-vw=foryou].on'), 'Hachi did not open on For you');   // the board lists people (M6.6)
      await p.click('#view [data-vw=list]'); await p.waitForTimeout(300);
      expect(await p.isVisible('.row[data-id="t-todo1"]'), 'Hachi task missing');
      expect(/Synced/.test(await p.innerText('#sync')), 'sync line: ' + await p.innerText('#sync'));
    }],
    ['Owner name comes from Hachi meta', async p => {
      expect(/Lucas/.test(await p.innerText('body')), 'owner name not shown from Hachi meta');
    }],
    ['A teammate edit saves to the Hachi repo', async (p, env) => {
      await p.click('[data-tick="t-todo1"]'); await p.waitForTimeout(800);
      expect(env.puts.length === 1 && env.puts[0] === HACHI, 'PUTs: ' + env.puts.join(', '));
    }],
  ],
};
