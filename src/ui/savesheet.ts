// The book's Saves (panel.ts `showSaves`): Save now, a card per save with Load and Delete, a new
// game from a seed, the ledger's export, the version and the test mode switch. Shows the save store's
// list; decides nothing (GAME-02).
import type { SaveMeta } from '../persist/index.ts';
import { diceButton } from './dice.ts';
import { el } from './dom.ts';
import type { PanelActions } from './panel.ts';
import { versionLine } from './version.ts';

/** The sheet's rows; Save now, Export and the test switch are answered by the panel's clicks. */
export function saveRows(
  seed: string,
  saves: readonly SaveMeta[],
  problem: string,
  actions: PanelActions,
  debug: boolean,
): HTMLElement[] {
  const form = el('form', { class: 'row', 'aria-label': 'New game' });
  const input = el('input', {
    name: 'seed',
    value: seed,
    'aria-label': 'Seed',
    autocomplete: 'off',
    spellcheck: 'false',
  });
  // The die only fills the box; New game still begins the world (6W Slice 1).
  const dice = diceButton((next) => (input.value = next));
  form.append(input, dice, el('button', { type: 'submit' }, 'New game'));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (input.value.trim()) actions.newGame(input.value.trim());
  });
  const wide = (act: string, words: string, solid = '') =>
    el('button', { type: 'button', class: `wide ${solid}`, 'data-act': act }, words);
  // Test mode is a switch you can find on a phone (Morgan's playtest), off by default.
  const test = el('button', { type: 'button', class: 'link', 'data-act': 'testmode' });
  test.dataset['testid'] = 'test-switch';
  test.setAttribute('aria-pressed', String(debug));
  test.append(debug ? 'Test mode: on' : 'Test mode: off');
  return [
    ...(problem ? [el('p', { class: 'problem', role: 'alert' }, problem)] : []),
    wide('save', 'Save now', 'solid'),
    ...(saves.length
      ? saves.map((meta) => saveRow(meta, actions))
      : [el('p', { class: 'muted' }, 'No saves yet.')]),
    el('h3', { class: 'seamed' }, 'A new valley'),
    el(
      'p',
      {},
      'The seed names a region, and you choose its valley; the die rolls another. Save first if you want to come back to this one.',
    ),
    form,
    el('h3', { class: 'seamed' }, 'Take a copy'),
    wide('export', 'Export the ledger'),
    versionLine(),
    test,
    el(
      'p',
      { class: 'aside' },
      'Direct tools for trying things out: dig down, mark a tree, add a store tile. Your colonists choose their own work in the normal game.',
    ),
  ];
}

/** One save on its own dyed cloth: its picture, its day, where and how many, when it was written,
 * then Load, and Delete for any save but an autosave. */
function saveRow(meta: SaveMeta, actions: PanelActions): HTMLElement {
  const row = el('div', { class: 'save', 'data-testid': 'save' });
  const picture = el('img', { class: 'thumb', alt: '', src: meta.thumbnail || 'data:,' });
  const text = el('div', { class: 'meta' });
  // A save is named "<seed> · <day>".
  const day = meta.name.replace(`${meta.seed} · `, '');
  const folk = meta.people === 1 ? '1 person' : `${meta.people} people`;
  const where = meta.place ? [`${meta.place}, ${folk}`] : [];
  const by = meta.auto ? ['saved by itself'] : [];
  const saved = new Date(meta.savedAt).toLocaleString([], {
    dateStyle: 'short',
    timeStyle: 'short',
  });
  const name = el('b', {}, day);
  if (meta.rescue) name.append(el('span', { class: 'tag', title: meta.rescue }, 'RESCUE'));
  text.append(
    name,
    el('span', {}, [...where, ...by].join(' · ')),
    el('span', {}, `Seed ${meta.seed}, ${saved}`),
  );
  const acts = el('div', { class: 'row' });
  const load = el('button', { type: 'button' }, 'Load');
  load.addEventListener('click', () => actions.load(meta));
  acts.append(load);
  if (!meta.auto) {
    const remove = el('button', { type: 'button', class: 'dim' }, 'Delete');
    remove.addEventListener('click', () => actions.remove(meta));
    acts.append(remove);
  }
  row.append(picture, text, acts);
  return row;
}
