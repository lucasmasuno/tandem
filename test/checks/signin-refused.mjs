// Sign-in screen as a refused person sees it (the Worker sends them back with #error=...).
const expect = (c, msg) => { if (!c) throw new Error(msg); };
export default {
  title: 'Sign-in: refused person',
  open: { signedOut: true, hash: '#error=' + encodeURIComponent('This board belongs to another account') },
  steps: [
    ['Sign-in card and message show', async p => {
      expect(await p.locator('#signin').isVisible(), 'no sign-in card');
      expect(/another account/.test(await p.textContent('#sWhy')), 'reason missing on the card');
      for (const s of ['#seg', '#queue', '#groups', '#add']) expect(!(await p.locator(s).isVisible()), s + ' still shows');
    }],
    ['Error is removed from the address', async p => {
      expect(!/error=/.test(await p.evaluate(() => location.href)), 'error stays in the URL');
    }],
  ],
};
