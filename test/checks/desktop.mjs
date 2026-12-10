// The same board at desktop size (1280x800).
const expect = (c, msg) => { if (!c) throw new Error(msg); };
export default {
  title: 'Board at desktop size',
  open: { board: 'hachi', width: 1280, height: 800 },
  steps: [
    ['Questions and lanes fit the width', async p => {
      const over = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
      expect(!over, 'page scrolls sideways');
      expect(await p.locator('#asks .ask').count() === 2, 'questions missing');
    }],
  ],
};
