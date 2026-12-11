// Someone else saved the Hachi repo first (409): the app retries on the Hachi repo only, nothing is sent to main.
import fs from 'node:fs';
const expect = (c, msg) => { if (!c) throw new Error(msg); };
const HACHI = 'hachi-org/tandem-hachi';
const all = JSON.parse(fs.readFileSync(new URL('../fixture/board.json', import.meta.url)));
const part = b => Object.fromEntries(Object.entries(all.tasks).filter(([, t]) => (t.board || 'personal') === b));
export default {
  title: 'Two repos: a conflict retries on its own repo only',
  open: { board: 'hachi', conflict: HACHI, main: { meta: { ...all.meta, stores: ['hachi'] }, tasks: part('personal'), notes: {} }, repos: { [HACHI]: { meta: {}, tasks: part('hachi'), notes: {} } } },
  steps: [
    ['One retry on the Hachi repo, none on main', async (p, env) => {
      await p.click('[data-tick="t-todo2"]'); await p.waitForTimeout(1200);
      expect(env.puts.join(',') === [HACHI, HACHI].join(','), 'PUTs: ' + env.puts.join(', '));
      expect(env.board(HACHI).tasks['t-todo2'].status === 'done', 'not saved after the retry');
    }],
  ],
};
