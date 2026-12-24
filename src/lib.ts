import { Combiner, Numbers, Operation, Sequence } from 'ultra-mega-enumerator';

export {
  decodeCycleIndex, describeCycle, encodeCycleIndex, generateCycle, parseCycleDigits,
  parseCycleSize, parseDecimal, parsePermutation, permutationOrder, permutationPower, rankCycle,
} from './cycleEnumeration.js';

export { Combiner, Numbers, Operation, Sequence };

export const COMBINERS = Object.values(Combiner);
export const OPERATIONS = Object.values(Operation);

export type UnaryTritwiseOpName =
  | 'Buf' | 'Not' | 'Pnot' | 'Nnot' | 'Abs'
  | 'Clu' | 'Cld' | 'Inc' | 'Dec'
  | 'Rtu' | 'Rtd' | 'Isp' | 'Isz' | 'Isn';

export const UNARY_TRITWISE_OPS: Record<UnaryTritwiseOpName, (n: number) => number> = {
  Buf:  Numbers.tritBuf,
  Not:  Numbers.tritNot,
  Pnot: Numbers.tritPnot,
  Nnot: Numbers.tritNnot,
  Abs:  Numbers.tritAbs,
  Clu:  Numbers.tritClu,
  Cld:  Numbers.tritCld,
  Inc:  Numbers.tritInc,
  Dec:  Numbers.tritDec,
  Rtu:  Numbers.tritRtu,
  Rtd:  Numbers.tritRtd,
  Isp:  Numbers.tritIsp,
  Isz:  Numbers.tritIsz,
  Isn:  Numbers.tritIsn,
};

/** Parse a space-separated sequence string into a Sequence object. */
export function parseSeq(s: string): Sequence {
  return Sequence.parse(s.trim());
}

/** Combine two sequences using the specified combiner and operation. */
export function combine(
  combiner: Combiner,
  operation: Operation,
  x: string,
  y: string
): string {
  const seqX = parseSeq(x);
  const seqY = parseSeq(y);
  return Sequence.combine(combiner, operation, seqX, seqY).toString();
}

/** Append two sequences end-to-end. */
export function append(x: string, y: string): string {
  const arrX = parseSeq(x).toArray();
  const arrY = parseSeq(y).toArray();
  return new Sequence(...arrX, ...arrY).toString();
}

/**
 * Alternate elements from x and y, starting with x, cycling both sequences
 * until their lengths reach a common cycle. The output has 2 * LCM(|x|, |y|)
 * elements. An empty input produces an empty result.
 */
export function merge(x: string, y: string): string {
  const seqX = parseSeq(x);
  const seqY = parseSeq(y);
  if (seqX.size() === 0 || seqY.size() === 0) return '';

  const rounds = Numbers.lcm(seqX.size(), seqY.size());
  const out = new Sequence();
  for (let i = 0; i < rounds; i++) {
    out.add(seqX.get(i % seqX.size())!);
    out.add(seqY.get(i % seqY.size())!);
  }
  return out.toString();
}

/** Rotate a sequence by n steps. */
export function rotate(sequence: string, n: number): string {
  return parseSeq(sequence).rotate(n).toString();
}

/** Reverse a sequence. */
export function reverse(sequence: string): string {
  const arr = parseSeq(sequence).toArray().reverse();
  return new Sequence(...arr).toString();
}

/** Compute the cyclical difference of a sequence. */
export function cyclicalDifference(sequence: string): string {
  return parseSeq(sequence).cyclicalDifference().toString();
}

/** Compute the cyclical antidifference of a sequence starting from k. */
export function cyclicalAntidifference(sequence: string, k: number): string {
  return parseSeq(sequence).cyclicalAntidifference(k).toString();
}

/** Compute the difference of a sequence. */
export function difference(sequence: string): string {
  return parseSeq(sequence).difference().toString();
}

/** Compute the antidifference of a sequence starting from k. */
export function antidifference(sequence: string, k: number): string {
  return parseSeq(sequence).antidifference(k).toString();
}

/** Return the sign of each element in the sequence (+1, -1, or 0). */
export function signs(sequence: string): string {
  return parseSeq(sequence).signs().toString();
}

/** Indices for (d*x³ + a*x² + b*x + c) mod size, in output order. */
export function polynomialIndices(size: number, a: number, b: number, c: number = 0, d: number = 0): number[] {
  if (!Number.isSafeInteger(size) || size < 0) {
    throw new Error('Sequence length must be a non-negative safe integer.');
  }
  if (![a, b, c, d].every(Number.isSafeInteger)) {
    throw new Error('Polynomial coefficients must be safe integers.');
  }
  if (size === 0) return [];

  const modulus = BigInt(size);
  const [quadratic, linear, constant, cubic] = [a, b, c, d].map(BigInt);
  // Keep cubic evaluation exact even when intermediate values exceed Number's range.
  return Array.from({ length: size }, (_, x) => {
    const index = BigInt(x);
    const value = (((cubic * index + quadratic) * index + linear) * index + constant) % modulus;
    return Number((value + modulus) % modulus);
  });
}

/** Whether the polynomial visits every position once in a nonempty sequence. */
export function isPolynomialPermutation(size: number, a: number, b: number, c: number = 0, d: number = 0): boolean {
  const indices = polynomialIndices(size, a, b, c, d);
  return size > 0 && new Set(indices).size === size;
}

/** Sample elements using d*x³ + a*x² + b*x + c, modulo the sequence length. */
export function polynomial(sequence: string, a: number, b: number, c: number = 0, d: number = 0): string {
  const s = parseSeq(sequence);
  const size = s.size();
  const indices = polynomialIndices(size, a, b, c, d);
  const out = new Sequence(...Array(size).fill(0));
  for (let x = 0; x < size; x++) {
    out.set(x, s.get(indices[x])!);
  }
  return out.toString();
}

/**
 * Permute the blocks of a sequence according to a permutation array.
 * The sequence is divided into `permutation.length` blocks as evenly as possible,
 * and the blocks are reordered according to the permutation.
 */
export function permuteBlocks(sequence: string, permutation: number[]): string {
  const seqArr = sequence.trim().split(/\s+/).filter(item => item !== '');
  const numBlocks = Math.max(...permutation) + 1;
  if (numBlocks > seqArr.length) {
    throw new Error('More blocks than elements in sequence.');
  }
  const baseBlock = Math.floor(seqArr.length / numBlocks);
  const rem = seqArr.length % numBlocks;
  const blockSizes = Array(numBlocks).fill(baseBlock).map((blockSize: number, i: number) => blockSize + (i < rem ? 1 : 0));

  let idx = 0;
  const blocks: string[][] = [];
  for (let i = 0; i < numBlocks; i++) {
    blocks.push(seqArr.slice(idx, idx + blockSizes[i]));
    idx += blockSizes[i];
  }

  const permuted: string[] = [];
  for (const pi of permutation) {
    if (pi < 0 || pi >= numBlocks) {
      throw new Error(`Permutation index ${pi} is out of range.`);
    }
    permuted.push(...blocks[pi]);
  }
  return permuted.join(' ');
}

/**
 * Generate a Composition-Driven Binary Hierarchical Permutation and apply it
 * to a sequence.  The sequence length must equal 2^sum(composition).
 *
 * @param sequence     Space-separated integers to permute.
 * @param composition  Array of positive integers defining binary subdivision levels.
 * @param permutation  A permutation of {0 … k-1} where k = composition.length.
 */
export function hierarchicalPermute(
  sequence: string,
  composition: number[],
  permutation: number[],
): string {
  const k = composition.length;
  if (permutation.length !== k) {
    throw new Error(
      `Composition length (${k}) must equal permutation length (${permutation.length}).`,
    );
  }
  for (let i = 0; i < k; i++) {
    if (!Number.isInteger(composition[i]) || composition[i] < 1) {
      throw new Error(`Composition values must be positive integers (got ${composition[i]} at index ${i}).`);
    }
  }
  const sortedPerm = [...permutation].sort((a, b) => a - b);
  for (let i = 0; i < k; i++) {
    if (sortedPerm[i] !== i) {
      throw new Error(
        `Permutation must be a rearrangement of 0..${k - 1} (got ${permutation.join(', ')}).`,
      );
    }
  }

  const sumComp = composition.reduce((a, b) => a + b, 0);
  const z = Math.pow(2, sumComp);

  const seqArr = sequence.trim().split(/\s+/).filter(s => s !== '');
  if (seqArr.length !== z) {
    throw new Error(
      `Sequence length (${seqArr.length}) must equal 2^sum(composition) = ${z}.`,
    );
  }

  // Build the p (place-value) array
  const p: number[] = [1];
  for (let i = 1; i < k; i++) {
    p[i] = p[i - 1] * Math.pow(2, composition[permutation[i - 1]]);
  }

  // Generate the CDBHP index mapping
  const o: number[] = new Array(z);
  for (let m = 0; m < z; m++) {
    let t = m;
    const j: number[] = new Array(k);
    for (let i = 0; i < k; i++) {
      const n = Math.pow(2, composition[i]);
      j[i] = t % n;
      t = (t - j[i]) / n;
    }
    let f = 0;
    for (let i = 0; i < k; i++) {
      f += j[permutation[i]] * p[i];
    }
    o[m] = f;
  }

  // Apply the permutation: newResult[i] = sequence[o[i]]
  return o.map(idx => seqArr[idx]).join(' ');
}

/** Apply a unary tritwise operation to every element in the sequence. */
export function unaryTritwise(sequence: string, op: UnaryTritwiseOpName): string {
  const fn = UNARY_TRITWISE_OPS[op];
  const numbers = parseSeq(sequence).toArray().map(fn);
  return new Sequence(...numbers).toString();
}

/**
 * Compute the orbit of a permutation. The sequence must be a valid permutation
 * of 0..n-1 (n = sequence length). The permutation is repeatedly composed with
 * itself until it returns to the identity; the permutation number of each step
 * along the way (including the final identity) is returned as the result.
 *
 * Throws an error if the sequence is not a valid permutation.
 */
export function permutationOrbit(sequence: string): string {
  const permutation = parseSeq(sequence).toArray();
  const orbit = Numbers.getPermutationOrbitNumbers(permutation);
  return orbit.join(' ');
}
