// Flow v2 M6.6: the per-person Hachi view (For you), signed in as the teammate with two people.
// Owner lucasmasuno decides business/ui/ux; blau-catsup decides architecture/system (meta.people).
import forYouBoard from '../for-you-board.mjs';
const expect = (c, msg) => { if (!c) throw new Error(msg); };
const txt = p => p.$eval('#projects .fy', e => e.innerText);
export default {
  title: 'For you: teammate view',
  open: { board: 'hachi', me: 'blau-catsup', main: forYouBoard() },
  steps: [
    ['Teammate sees their own question and areas', async p => {
      const t = await txt(p);
      expect(/Questions for you · 1/i.test(t) && !/Which layout/.test(t), 'wrong questions for teammate');
      expect(/Tasks in your areas · 1/i.test(t), 'architecture task missing');
      expect(/Waiting on Lucas/.test(t), 'no "Waiting on Lucas" row');
      expect(!/answer anything/.test(t), 'teammate told they can answer anything');
    }],
    ['Teammate answers in one tap', async (p, env) => {
      await p.click('.fy [data-task="q-b"][data-opt]'); 
      for (let i = 0; i < 40 && !env.board()?.tasks['q-b'].decision; i++) await p.waitForTimeout(100);
      const t = env.board().tasks['q-b'];
      expect(t.decision && t.decidedBy === 'blau-catsup', 'answer not saved as blau-catsup');
    }],
  ],
};
