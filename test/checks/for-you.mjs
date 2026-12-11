// Flow v2 M6.6: the per-person Hachi view (For you), on sample data with two people.
// Owner lucasmasuno decides business/ui/ux; blau-catsup decides architecture/system (meta.people).
import forYouBoard from '../for-you-board.mjs';
const expect = (c, msg) => { if (!c) throw new Error(msg); };
const txt = p => p.$eval('#projects .fy', e => e.innerText);
export default {
  title: 'For you: per-person Hachi view',
  open: { board: 'hachi', main: forYouBoard() },
  steps: [
    ['Hachi opens on For you', async p => {
      expect(await p.locator('#view [data-vw=foryou].on').isVisible(), 'For you is not the open tab');
      expect(await p.locator('#asks').isHidden(), 'the full question list still shows');
    }],
    ['Owner: own questions and areas first', async p => {
      const t = await txt(p);
      expect(/Questions for you · 1/i.test(t) && /Which layout/.test(t), 'owner question missing');
      expect(/Tasks in your areas · 1/i.test(t) && /Sample urgent task/.test(t), 'UI task missing');
      expect(/Waiting on blau-catsup\s*1 question/.test(t), 'no "Waiting on blau-catsup" row');
      expect((await p.$eval('#view [data-vw=foryou] .badge', b => b.textContent)) === '1', 'badge is not 1');
    }],
    ['Everything else opens the Board', async p => {
      await p.click('.fy .more:last-child'); await p.waitForTimeout(300);
      expect(await p.locator('#groups').isVisible(), 'Board did not open');
    }],
  ],
};
