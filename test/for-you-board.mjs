// Sample board for the For you checks: two people with areas, one question routed to the teammate, tagged tasks.
import fs from 'node:fs';
export default function forYouBoard() {
  const base = JSON.parse(fs.readFileSync(new URL('./fixture/board.json', import.meta.url)));
  base.meta.people = { lucasmasuno: { name: 'Lucas', areas: ['business', 'ui', 'ux'] }, 'blau-catsup': { name: 'blau-catsup', areas: ['architecture', 'system'] } };
  base.tasks['q-b'].ask.for = ['blau-catsup']; base.tasks['q-b'].ask.role = ['system'];
  base.tasks['t-todo1'].role = ['ui'];
  base.tasks['t-todo2'].role = ['architecture'];
  return base;
}
