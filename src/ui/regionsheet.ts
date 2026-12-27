// The book's Region (8U Slice 5, docs/FIRELIT_CLOTH.md): the region's map with the settled valley
// marked, who holds it, and the places near it, each opening to who lives there. Words from the
// worker (GAME-02).
import type { RegionDetail, RegionView } from '../worker/index.ts';
import { el, whyButton } from './dom.ts';
import type { Panel } from './panel.ts';
import { raceLegend, regionMap } from './regionmap.ts';

type RegionSite = RegionView['sites'][number];

const PLURAL: Readonly<Record<string, string>> = { Elf: 'Elves', Dwarf: 'Dwarves' };
/** "Eriana, a Lissari town of 571 · Humans · rule: republic · faith: The Scales", then on a second
 * line who holds it and when it was founded, and its most telling event from the world's history. */
export const siteWords = (site: RegionSite): string =>
  `${site.name}, a ${site.culture} ${site.kind} of ${site.people} · ${PLURAL[site.race] ?? `${site.race}s`} · rule: ${site.government} · faith: ${site.faith}\n` +
  `${site.realm ? `${site.realm}. ` : ''}${site.founded ? `Founded in Year ${site.founded}` : 'One of the first settlements'}. ${site.history}`.trimEnd();

/** A place near the valley: its name and how far it is, which open to who lives there, and since 6C
 * Slice 4 its regard for the colony, once an ask of theirs has been answered. */
function placeRow(
  near: RegionView['valleys'][number]['near'][number],
  site: RegionSite | undefined,
  regard: NonNullable<RegionDetail['regard']>[number] | undefined,
  raided: NonNullable<RegionDetail['raided']>[number] | undefined,
): HTMLElement {
  const box = el('div', { class: 'place', 'data-testid': 'region-place' });
  const name = el('button', { type: 'button', class: 'placename', 'aria-expanded': 'false' });
  const far = `${near.culture} ${near.kind}, ${near.days} days ${near.dir}`;
  name.append(el('b', {}, near.name), el('small', {}, far));
  const more = el('p', { class: 'placesaid', hidden: '' }, site ? siteWords(site) : '');
  name.addEventListener('click', () => {
    more.hidden = !more.hidden;
    name.setAttribute('aria-expanded', String(!more.hidden));
  });
  box.append(name);
  // Its regard, then the raids it made on us (P8 Slice 5).
  for (const it of [regard, raided]) {
    if (!it) continue;
    const said = el('p', { class: 'regard', 'data-line': String(it.why) }, `${it.text} `);
    if (it.why) said.append(whyButton(it.why));
    box.append(said);
  }
  box.append(more);
  return box;
}

/** The dragon in range (P8 Slice 9): its name, how far, whether it is awake, its way and its
 * record. */
function dragonRow(d: NonNullable<RegionDetail['dragon']>): HTMLElement {
  const box = el('div', { class: 'place wyrm', 'data-testid': 'region-dragon' });
  const said = el('p', { class: 'regard', 'data-line': String(d.why) }, `${d.text} `);
  said.append(whyButton(d.why));
  box.append(el('b', {}, d.name), el('small', {}, d.far), said);
  return box;
}

/** Shows the worker's answer. */
export function showRegion(
  panel: Panel,
  answer: { region?: RegionView; site: number } & RegionDetail,
): void {
  const { region, site } = answer;
  const sub = region ? 'Tap a place to read about it.' : '';
  panel.showView('region', 'The region', regionRows(region, site, answer), { sub });
}

/** The page's rows. A plain seed from before regions has no map. */
function regionRows(
  region: RegionView | undefined,
  settled: number,
  detail: RegionDetail = {},
): HTMLElement[] {
  if (!region)
    return [
      el('p', {}, 'This world began from a plain seed, before regions, so it has no region map.'),
    ];
  const valley = region.valleys[settled - 1];
  const { charter, lord } = detail;
  const said = el('p', { class: 'placesaid', 'aria-live': 'polite', hidden: '' });
  const map = regionMap(region, {
    selected: settled,
    own: charter?.name ?? valley?.name ?? 'Your valley',
    ...(detail.dragon?.mark && { dragon: detail.dragon.mark }),
    onSite: (s) => {
      said.hidden = false;
      said.textContent = siteWords(s);
    },
  });
  // 6C Slice 7 (V-242): the name the valley's charter (or, 6D Slice 7, its folk) gave it, the old
  // name beside it.
  const own = el('p', { 'data-testid': 'region-valley', 'data-chains': '' });
  const under = valley?.range ? `, under ${valley.range}` : '';
  if (valley && charter)
    own.append(
      `Your valley: ${charter.name}${under}, by ${charter.by}; ${valley.name} on the old maps. `,
      whyButton(charter.why),
    );
  else if (valley) own.append(`Your valley: ${valley.name}${under}.`);
  // 6C Slice 4: the lord, once his reeve has named him.
  const held = lord
    ? [el('p', { 'data-testid': 'region-lord', 'data-line': String(lord.why) }, `${lord.text} `)]
    : [];
  held[0]?.append(whyButton(lord!.why));
  const { dragon } = detail;
  const near = (valley?.near ?? []).map((n) =>
    placeRow(
      n,
      region.sites.find((s) => s.name === n.name),
      detail.regard?.find((r) => r.place === n.name),
      detail.raided?.find((r) => r.place === n.name),
    ),
  );
  return [
    map,
    raceLegend(region),
    said,
    own,
    ...held,
    ...(dragon ? [dragonRow(dragon)] : []),
    ...near,
  ];
}
