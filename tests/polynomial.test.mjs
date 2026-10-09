import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

let server;
let polynomial;
let polynomialIndices;
let isPolynomialPermutation;
let evaluateGraph;
let createEmptyGraph;

before(async () => {
  server = await createServer({
    configFile: false,
    root: fileURLToPath(new URL('../', import.meta.url)),
    resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    logLevel: 'error',
  });
  ({ polynomial, polynomialIndices, isPolynomialPermutation } = await server.ssrLoadModule('/src/lib.ts'));
  ({ evaluateGraph } = await server.ssrLoadModule('/src/patch/evaluator.ts'));
  ({ createEmptyGraph } = await server.ssrLoadModule('/src/patch/graph.ts'));
});

after(async () => {
  await server?.close();
});

test('quadratic calls retain their existing coefficient order and sampling behavior', () => {
  assert.equal(polynomial('0 1 2 3 4 5 6 7', 1, 1), '0 2 6 4 4 6 2 0');
  assert.equal(isPolynomialPermutation(8, 1, 1), false);
  assert.equal(polynomial('0 1 2 3 4 5 6 7 8', 3, 1), '0 4 5 3 7 8 6 1 2');
});

test('permutation status supports prime, prime-power and mixed composite lengths', () => {
  assert.equal(isPolynomialPermutation(9, 3, 1), true);
  assert.equal(isPolynomialPermutation(24, 6, 1), true);
  assert.equal(isPolynomialPermutation(25, 5, 1), true);
  assert.equal(isPolynomialPermutation(5, 1, 1), false);
  assert.equal(isPolynomialPermutation(5, 0, 0, 0, 1), true);
  assert.equal(isPolynomialPermutation(15, 0, 0, 0, 1), true);
  assert.equal(isPolynomialPermutation(9, 0, 0, 0, 1), false);
  assert.equal(isPolynomialPermutation(12, 0, 7), true);
  assert.equal(isPolynomialPermutation(12, 0, 6), false);
});

test('cubic sampling uses every index once even when sequence values repeat', () => {
  assert.deepEqual(polynomialIndices(5, 0, 0, 0, 1), [0, 1, 3, 2, 4]);
  assert.equal(polynomial('10 20 30 40 50', 0, 0, 0, 1), '10 20 40 30 50');
  assert.equal(polynomial('7 7 7 7 7', 0, 0, 0, 1), '7 7 7 7 7');
  assert.equal(isPolynomialPermutation(5, 0, 0, 0, 1), true);
});

test('negative cubic coefficients and offsets wrap to valid indices', () => {
  assert.deepEqual(polynomialIndices(5, 0, 0, -1, -1), [4, 3, 1, 2, 0]);
  assert.equal(polynomial('0 1 2 3 4', 0, 0, -1, -1), '4 3 1 2 0');
  assert.equal(isPolynomialPermutation(9, 3, 1, -100), true);
});

test('large integer coefficients remain exact when intermediate cubic values overflow Number precision', () => {
  // MAX_SAFE_INTEGER is 1 modulo 5, so this must act just like x³ modulo 5.
  assert.deepEqual(polynomialIndices(5, 0, 0, 0, Number.MAX_SAFE_INTEGER), [0, 1, 3, 2, 4]);
  assert.equal(isPolynomialPermutation(5, 0, 0, 0, Number.MAX_SAFE_INTEGER), true);
});

test('empty sequences have no permutation status and a singleton is always permuted', () => {
  assert.deepEqual(polynomialIndices(0, 3, 1), []);
  assert.equal(polynomial('', 3, 1), '');
  assert.equal(isPolynomialPermutation(0, 3, 1), false);
  assert.equal(isPolynomialPermutation(1, -5, 0, 10, 2), true);
  assert.equal(polynomial('42', -5, 0, 10, 2), '42');
});

test('invalid coefficients and lengths are rejected instead of silently rounded', () => {
  for (const coefficient of [NaN, Infinity, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => polynomialIndices(5, coefficient, 1), /coefficients must be safe integers/);
    assert.throws(() => polynomialIndices(5, 0, 1, 0, coefficient), /coefficients must be safe integers/);
  }
  for (const size of [-1, 1.5, NaN, Infinity]) {
    assert.throws(() => polynomialIndices(size, 0, 1), /length must be a non-negative safe integer/);
  }
});

function polynomialPatch(params) {
  const graph = createEmptyGraph('Polynomial test');
  graph.nodes = [
    { id: 'source', type: 'sequence', x: 0, y: 0, params: { value: '0 1 2 3 4' } },
    { id: 'polynomial', type: 'polynomial', x: 0, y: 0, params },
  ];
  graph.edges = [{ id: 'sequence', from: { node: 'source', port: 'out' }, to: { node: 'polynomial', port: 'in' } }];
  return graph;
}

const options = { memory: { read: () => '', write: () => {} }, base: 10, wordSize: -1 };

test('saved quadratic patch nodes without a cubic parameter still work', () => {
  const graph = JSON.parse(JSON.stringify(polynomialPatch({ a: 0, b: 2, c: 1 })));
  const result = evaluateGraph(graph, options).get('polynomial');
  assert.equal(result.outputs.out, '1 3 0 2 4');
  assert.ok(!result.error && !result.waiting);
});

test('patch nodes support cubic parameters and a wired cubic coefficient', () => {
  const graph = polynomialPatch({ a: 0, b: 0, c: 0, d: 1 });
  assert.equal(evaluateGraph(graph, options).get('polynomial').outputs.out, '0 1 3 2 4');

  graph.nodes.push({ id: 'coefficient', type: 'sequence', x: 0, y: 0, params: { value: '-1' } });
  graph.edges.push({ id: 'cubic', from: { node: 'coefficient', port: 'out' }, to: { node: 'polynomial', port: 'd' } });
  const result = evaluateGraph(graph, options).get('polynomial');
  assert.equal(result.outputs.out, '0 4 2 3 1');
  assert.ok(!result.error && !result.waiting);
});
