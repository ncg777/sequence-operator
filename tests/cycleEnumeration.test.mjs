import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { after, before, test } from 'node:test';
import { strToU8, zipSync } from 'fflate';
import { createServer } from 'vite';

let server;
let cycles;
let evaluateGraph;
let createEmptyGraph;
let basePaletteEntries;
let store;
let importBundle;
const root = fileURLToPath(new URL('../', import.meta.url));

before(async () => {
  server = await createServer({
    configFile: false,
    root,
    resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    logLevel: 'error',
  });
  cycles = await server.ssrLoadModule('/src/cycleEnumeration.ts');
  ({ evaluateGraph } = await server.ssrLoadModule('/src/patch/evaluator.ts'));
  ({ createEmptyGraph } = await server.ssrLoadModule('/src/patch/graph.ts'));
  ({ basePaletteEntries } = await server.ssrLoadModule('/src/patch/nodes.ts'));
  store = await server.ssrLoadModule('/src/patch/store.ts');
  ({ importBundle } = await server.ssrLoadModule('/src/patch/bundle.ts'));
});

after(async () => { await server?.close(); });

function* traversals(prefix, remaining) {
  if (!remaining.length) yield prefix;
  for (const item of remaining) {
    yield* traversals([...prefix, item], remaining.filter(value => value !== item));
  }
}

test('enumerates and ranks every full cycle up through size 9', () => {
  const { decodeCycleIndex, describeCycle, generateCycle, permutationPower, rankCycle } = cycles;
  for (let size = 1; size <= 9; size++) {
    const { count, levels } = describeCycle(size);
    const remaining = Array.from({ length: size - 1 }, (_, i) => i + 1);
    const expected = new Set();
    for (const traversal of traversals([0], remaining)) {
      const map = [];
      traversal.forEach((value, i) => { map[value] = traversal[(i + 1) % size]; });
      expected.add(map.join(' '));
    }
    assert.equal(count, BigInt(expected.size));
    for (let index = 0n; index < count; index++) {
      const digits = decodeCycleIndex(size, index);
      const map = generateCycle(size, digits);
      assert.ok(expected.delete(map.join(' ')));
      assert.deepEqual(rankCycle(map), { size, digits, index });
      for (const [i, level] of levels.entries()) {
        const power = permutationPower(map, BigInt(size / level.order));
        assert.equal(cycles.permutationOrder(power), BigInt(level.order));
        const sibling = generateCycle(size, digits.map((digit, j) => j <= i ? digit : 0n));
        assert.deepEqual(power, permutationPower(sibling, BigInt(size / level.order)));
      }
    }
    assert.equal(expected.size, 0);
  }
});

test('preserves the version-one ranking and exact counts', () => {
  const { decodeCycleIndex, describeCycle, generateCycle, rankCycle } = cycles;
  assert.deepEqual(generateCycle(4, [0n, 0n]), [2, 3, 1, 0]);
  assert.deepEqual(describeCycle(16).levels.map(level => level.radix), [2027025n, 1680n, 48n, 8n]);
  assert.deepEqual(describeCycle(12).levels.map(level => level.radix), [10395n, 120n, 32n]);
  for (const size of [12, 16, 17, 25, 30, 32, 64, 251, 256]) {
    const { count } = describeCycle(size);
    for (const index of [0n, count / 7n, count - 1n]) {
      const digits = decodeCycleIndex(size, index);
      assert.deepEqual(rankCycle(generateCycle(size, digits)), { size, index, digits });
    }
  }
});

test('powers arbitrary permutations exactly and validates their inputs', () => {
  const { permutationPower, permutationOrder, parseCycleDigits, parsePermutation, rankCycle } = cycles;
  const map = [1, 0, 3, 4, 2, 5];
  assert.equal(permutationOrder(map), 6n);
  assert.deepEqual(permutationPower(map, 0n), [0, 1, 2, 3, 4, 5]);
  assert.deepEqual(permutationPower(map, -1n), [1, 0, 4, 2, 3, 5]);
  const k = -(10n ** 55n);
  assert.deepEqual(permutationPower(permutationPower(map, k), 7n), permutationPower(map, k * 7n));
  assert.throws(() => rankCycle(map), /one full cycle/);
  assert.throws(() => rankCycle(parsePermutation('1 1')), /Duplicate/);
  assert.throws(() => parsePermutation('1 1.5'), /decimal/);
  assert.throws(() => parseCycleDigits(12, '42 7 -1'), /Order 12/);
  assert.deepEqual(parseCycleDigits(12, '42 7 -1', true), [42n, 7n, 31n]);
});

test('Patch nodes share a cube, preserve exact wired coordinates and survive graph serialization', () => {
  const palette = basePaletteEntries();
  assert.ok(palette.some(entry => entry.type === 'cycleGenerator'));
  assert.ok(palette.some(entry => entry.type === 'permutationPower'));
  const graph = createEmptyGraph();
  const makeNode = (id, type, params) => ({ id, type, params, x: 0, y: 0 });
  graph.nodes.push(
    makeNode('cycle', 'cycleGenerator', { size: '12', digits: '42 7 0', enumerationVersion: 1 }),
    makeNode('cube', 'permutationPower', { k: '3' }),
    makeNode('data', 'sequence', { value: '10 11 12 13 14 15 16 17 18 19 20 21' }),
    makeNode('blocks', 'permuteBlocks', {}),
  );
  const edge = (from, to, port, out = 'out') => graph.edges.push({
    id: from + '-' + to + '-' + port, from: { node: from, port: out }, to: { node: to, port },
  });
  edge('cycle', 'cube', 'in');
  edge('cube', 'blocks', 'p');
  edge('data', 'blocks', 'in');
  const evaluate = () => evaluateGraph(JSON.parse(JSON.stringify(graph)), {
    base: 10, wordSize: 16, memory: { read: () => '', write: () => {} },
  });
  const initial = evaluate();
  for (let i = 1; i < 32; i++) {
    graph.nodes[0].params.digits = '42 7 ' + i;
    const results = evaluate();
    assert.notEqual(results.get('cycle').outputs.out, initial.get('cycle').outputs.out);
    assert.equal(results.get('cube').outputs.out, initial.get('cube').outputs.out);
    assert.equal(results.get('blocks').outputs.out, initial.get('blocks').outputs.out);
  }
  const huge = '900719925474099312345';
  graph.nodes.push(makeNode('size', 'number', { value: 23 }), makeNode('digits', 'sequence', { value: huge }));
  edge('size', 'cycle', 'size');
  assert.equal(evaluate().get('cycle').outputs.coords, '0');
  edge('digits', 'cycle', 'digits');
  assert.equal(evaluate().get('cycle').outputs.coords, huge);
  graph.nodes.at(-1).params.value = '';
  assert.equal(evaluate().get('cycle').waiting, true);
  graph.nodes.at(-1).params.value = '0 1';
  assert.match(evaluate().get('cycle').error, /Expected 1 coordinates/);
});

test('cycle settings survive a ZIP import and a connected power branch can be undone', async () => {
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const data = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) },
  });
  try {
    const graph = createEmptyGraph('Cycle example');
    graph.nodes.push({
      id: 'cycle', type: 'cycleGenerator', x: 0, y: 0,
      params: { size: '23', digits: '900719925474099312345', locks: '1', mode: 'strict', enumerationVersion: 1 },
    });
    const undo = new store.UndoStack();
    undo.push(graph);
    graph.nodes.push({ id: 'power', type: 'permutationPower', x: 280, y: 0, params: { k: '23' } });
    graph.edges.push({ id: 'wire', from: { node: 'cycle', port: 'out' }, to: { node: 'power', port: 'in' } });
    undo.push(graph);
    assert.equal(undo.undo().edges.length, 0);
    assert.deepEqual(undo.redo(), graph);
    const zip = zipSync({
      'manifest.json': strToU8(JSON.stringify({ folders: [], programs: [{ file: 'program.json' }] })),
      'program.json': strToU8(JSON.stringify(graph)),
    });
    assert.equal((await importBundle(new File([zip], 'cycle.zip'), 'skip')).imported, 1);
    const restored = store.getProgram(graph.id);
    assert.deepEqual(restored, graph);
    const results = evaluateGraph(restored, { base: 10, wordSize: 16, memory: { read: () => '', write: () => {} } });
    assert.equal(results.get('cycle').outputs.coords, '900719925474099312345');
    assert.equal(results.get('power').outputs.out, Array.from({ length: 23 }, (_, i) => i).join(' '));
  } finally {
    if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
    else delete globalThis.localStorage;
  }
});

test('compiled CLI agrees with the library and reports the release version', () => {
  const entry = fileURLToPath(new URL('../dist-tools/cli.js', import.meta.url));
  const cli = (...args) => execFileSync(process.execPath, [entry, ...args], { encoding: 'utf8' }).trim();
  const rank = '900719925474099312345';
  const map = cli('cycle', '--size', '23', '--index', rank);
  assert.equal(map, cycles.generateCycle(23, [BigInt(rank)]).join(' '));
  assert.deepEqual(JSON.parse(cli('cycle-rank', '--permutation', map, '--json')), {
    size: 23, digits: [rank], index: rank,
  });
  assert.deepEqual(JSON.parse(cli('cycle', '--size', '12', '--describe', '--json')).levels.map(l => l.radix),
    ['10395', '120', '32']);
  assert.equal(cli('permutation-power', '--permutation', '2 3 1 0', '--exponent', '-1'), '3 2 0 1');
  const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(cli('--version'), version);
  const invalid = spawnSync(process.execPath, [entry, 'cycle', '--size', '12', '--index', '999999999'], { encoding: 'utf8' });
  assert.equal(invalid.status, 1);
  assert.match(invalid.stderr, /Index must be between/);
});
