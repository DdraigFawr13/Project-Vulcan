// Every row the engine makes has exactly its table's fields (LESSONS 2026-11-22). The save check
// refuses a row that lacks one or has one more, so a gap makes a valley that cannot be opened
// again; this reads each `addEntity` call in the source instead of waiting for a save to meet it.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse } from '@babel/parser';
import { describe, expect, it } from 'vitest';
import { content } from '../../src/content/index.ts';
import { createSim } from '../../src/engine/index.ts';

interface Node {
  type: string;
  [key: string]: unknown;
}
/** The fields an object expression names, and the source of each spread it cannot read. */
interface Read {
  names: string[];
  open: string[];
}
type Consts = Map<string, Node | undefined>;

/** What a site's unread spreads give, by file and table: a value worked out at run time or passed
 * in. When a table gains a field, check these sites by eye before adding it here. */
const SPREADS: Readonly<Record<string, string>> = {
  'annals/season.ts annal': 'kind year season title head line',
  'band/row.ts person': 'strength agility endurance intellect willpower perception charisma',
  'band/row.ts skill': 'level potential',
  'build/burial.ts burial': 'x y w h',
  'build/fields.ts field': 'blight dry watered cut eaten drowned tended soured',
  'build/herbs.ts garden': 'x y w h',
  'build/lanes.ts road': 'from to kind',
  'build/level.ts level': 'x y w h',
  'build/mill.ts mill': 'x y w h',
  'build/stores.ts depot': 'x y w h',
  'ditch/want.ts ditch': 'kind field mill what',
  'gift/witch.ts gift': 'tier school power',
  'goods/marks.ts mark': 'x y',
  'goods/marks.ts store': 'x y',
  'goods/stacks.ts item': 'kind count x y z made',
  'goods/store.ts store': 'x y z',
  'inn/tables.ts keg': 'drink cups ready line',
  'lord/reeve.ts reeve': 'x y z',
  'marks/stocks.ts stocks': 'x y',
  'outlaw/stay.ts camp': 'x y where',
  'teach/books.ts book': 'skill level school spells',
  'townpath/signs.ts townSign': 'kind',
  'workings/air.ts air': 'x y z',
  'workings/fall.ts fall': 'x y z',
  'workings/flood.ts flood': 'x y z',
  'workings/knock.ts furniture': 'x y z',
  'workings/props.ts dug': 'x y z',
  'workings/props.ts prop': 'x y z',
};

const isNode = (v: unknown): v is Node => typeof (v as Node | null)?.type === 'string';

/** Calls `see` on every node under `node`. */
function visit(node: Node, see: (n: Node) => void): void {
  see(node);
  for (const v of Object.values(node))
    for (const c of Array.isArray(v) ? v : [v]) if (isNode(c)) visit(c, see);
}

/** Notes a name's value; one declared twice or passed in is not read. */
const note = (into: Consts, name: string, value?: Node) =>
  into.set(name, into.has(name) ? undefined : value);

function readFields(node: Node, consts: Consts, src: string): Read {
  if (node.type === 'Identifier') {
    const value = consts.get(node['name'] as string);
    if (value?.type === 'ObjectExpression') return readFields(value, consts, src);
  }
  if (node.type !== 'ObjectExpression')
    return { names: [], open: [src.slice(node['start'] as number, node['end'] as number)] };
  const out: Read = { names: [], open: [] };
  for (const p of node['properties'] as Node[]) {
    if (p.type === 'SpreadElement') {
      const inner = readFields(p['argument'] as Node, consts, src);
      out.names.push(...inner.names);
      out.open.push(...inner.open);
    } else {
      const key = p['key'] as Node;
      out.names.push((key['name'] ?? key['value']) as string);
    }
  }
  return out;
}

/** Every `addEntity` call of a source: its table (undefined when not a plain word) and fields. */
function sitesOf(src: string, shared: Consts = new Map()) {
  const ast = parse(src, { sourceType: 'module', plugins: ['typescript'] });
  const own: Consts = new Map();
  const calls: Node[] = [];
  visit(ast.program as unknown as Node, (n) => {
    const id = n['id'] as Node | undefined;
    if (n.type === 'VariableDeclarator' && id?.type === 'Identifier')
      note(own, id['name'] as string, (n['init'] as Node | null) ?? undefined);
    for (const p of (n['params'] as Node[] | undefined) ?? [])
      if (p.type === 'Identifier') note(own, p['name'] as string);
    if (n.type === 'CallExpression' && (n['callee'] as Node)['name'] === 'addEntity') calls.push(n);
  });
  const consts: Consts = new Map([...shared, ...own]);
  return calls.map((c) => {
    const [, kind, fields] = c['arguments'] as [Node, Node, Node];
    return { table: kind['value'] as string | undefined, ...readFields(fields, consts, src) };
  });
}

/** The fields a site leaves out and the ones its table does not have. */
function gapOf(schema: object, site: Read, given = '') {
  const names = [...site.names, ...given.split(' ').filter(Boolean)];
  const missing = Object.keys(schema).filter((f) => !names.includes(f));
  return [...missing, ...names.filter((f) => !(f in schema)).map((f) => `extra ${f}`)];
}

describe('rows fit their tables', () => {
  it('sees a field left out, one too many, and one hidden in a const or a spread', () => {
    const schema = { a: 'int', b: 'int' };
    const gap = (src: string) => gapOf(schema, sitesOf(src)[0]!);
    expect(gap(`addEntity(w, 't', { a: 1 });`)).toEqual(['b']);
    expect(gap(`addEntity(w, 't', { a: 1, b: 1, c: 1 });`)).toEqual(['extra c']);
    expect(gap(`const now = { b: 1 }; addEntity(w, 't', { ...{ a: 1 }, ...now });`)).toEqual([]);
    // A name passed in may be anything, whatever a const elsewhere of that name holds.
    const passed = `const r = { b: 1 }; function f(r: R) { addEntity(w, 't', { a: 1, ...r }); }`;
    expect(sitesOf(passed)[0]).toMatchObject({ names: ['a'], open: ['r'] });
  });

  it('every addEntity call in the engine sets each field of its table and no other', () => {
    const { tables } = createSim(content);
    const dir = fileURLToPath(new URL('../../src/engine/', import.meta.url));
    const files = readdirSync(dir, { recursive: true, encoding: 'utf8' })
      .filter((f) => f.endsWith('.ts') && !/test[^/]*\.ts$/.test(f))
      .map((f) => ({ name: f, src: readFileSync(`${dir}${f}`, 'utf8') }));
    // Row parts one file exports and another spreads (`FRESH`, `PASTIME_ROW`).
    const shared: Consts = new Map();
    for (const { src } of files)
      if (/^export const [A-Z_]+ = \{/m.test(src))
        for (const s of parse(src, { sourceType: 'module', plugins: ['typescript'] }).program.body)
          if (s.type === 'ExportNamedDeclaration' && s.declaration?.type === 'VariableDeclaration')
            for (const d of s.declaration.declarations)
              if (d.id.type === 'Identifier') note(shared, d.id.name, d.init as unknown as Node);
    const wrong: string[] = [];
    const used = new Set<string>();
    let read = 0;
    for (const { name, src } of files) {
      if (!src.includes('addEntity(') || name.startsWith('entity/')) continue;
      for (const site of sitesOf(src, shared)) {
        if (!site.table) continue; // a table chosen at run time (smithy.ts, came.ts)
        read += 1;
        const at = `${name} ${site.table}`;
        const schema = tables[site.table] ?? {};
        const given = site.open.length && gapOf(schema, site).length ? SPREADS[at] : '';
        if (given) used.add(at);
        const gap = gapOf(schema, site, given);
        if (gap.length) wrong.push(`${at}: ${gap.join(', ')} (unread: ${site.open.join('; ')})`);
      }
    }
    expect(wrong).toEqual([]);
    expect(read).toBeGreaterThan(100);
    expect([...used].sort()).toEqual(Object.keys(SPREADS).sort());
  });
});
