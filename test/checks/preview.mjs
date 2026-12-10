// The UAT preview copy: test board only, banner shows, feedback goes in as a uat note with its context.
const expect = (c, msg) => { if (!c) throw new Error(msg); };
export default {
  title: 'UAT preview: test board and Feedback button',
  open: { board: 'hachi', file: 'preview/index.html' },
  steps: [
    ['Reads the test board, never the live one', async (p, env) => {
      expect(env.files.length && env.files.every(f => f === 'data/uat-board.json'), 'files read: ' + env.files.join(', '));
      expect(await p.locator('#uatbar').isVisible(), 'preview banner missing');
    }],
    ['Feedback is saved with where it was sent from', async (p, env) => {
      await p.click('#view [data-vw=steering]'); await p.click('#uatOpen');
      await p.fill('#uatIn', 'Sample feedback from the test'); await p.click('#uatSend');
      await p.waitForTimeout(600);
      const n = Object.values(env.board().notes).find(x => x.uat);
      expect(n && n.text === 'Sample feedback from the test' && n.screen === 'steering' && /390x/.test(n.size), 'note: ' + JSON.stringify(n));
      expect(env.files.every(f => f === 'data/uat-board.json'), 'wrote outside the test board');
    }],
  ],
};
