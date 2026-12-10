// Sign-in screen for an invited person who has not accepted yet (new message from the Worker).
const expect = (c, msg) => { if (!c) throw new Error(msg); };
export default {
  title: 'Sign-in: invited, not accepted yet',
  open: { signedOut: true, hash: '#' + new URLSearchParams({ error: "You're invited to hachi-org but haven't accepted yet", invite: 'hachi-org' }) },
  steps: [
    ['Reason and invite link stay on the card', async p => {
      expect(/invited to hachi-org/.test(await p.textContent('#sWhy')), 'reason missing on the card');
      expect(await p.getAttribute('#sInvite', 'href') === 'https://github.com/orgs/hachi-org/invitation', 'no invite link');
      expect(/Sign in again/.test(await p.textContent('#login')), 'second button not "Sign in again"');
    }],
    ['No empty board behind it', async p => {
      for (const s of ['#seg', '#queue', '#groups', '#add']) expect(!(await p.locator(s).isVisible()), s + ' still shows');
    }],
  ],
};
