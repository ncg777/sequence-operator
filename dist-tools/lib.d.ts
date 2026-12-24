import { Combiner, Numbers, Operation, Sequence } from 'ultra-mega-enumerator';
export { decodeCycleIndex, describeCycle, encodeCycleIndex, generateCycle, parseCycleDigits, parseCycleSize, parseDecimal, parsePermutation, permutationOrder, permutationPower, rankCycle, } from './cycleEnumeration.js';
export { Combiner, Numbers, Operation, Sequence };
export declare const COMBINERS: Combiner[];
export declare const OPERATIONS: Operation[];
export type UnaryTritwiseOpName = 'Buf' | 'Not' | 'Pnot' | 'Nnot' | 'Abs' | 'Clu' | 'Cld' | 'Inc' | 'Dec' | 'Rtu' | 'Rtd' | 'Isp' | 'Isz' | 'Isn';
export declare const UNARY_TRITWISE_OPS: Record<UnaryTritwiseOpName, (n: number) => number>;
/** Parse a space-separated sequence string into a Sequence object. */
export declare function parseSeq(s: string): Sequence;
/** Combine two sequences using the specified combiner and operation. */
export declare function combine(combiner: Combiner, operation: Operation, x: string, y: string): string;
/** Append two sequences end-to-end. */
export declare function append(x: string, y: string): string;
/**
 * Alternate elements from x and y, starting with x, cycling both sequences
 * until their lengths reach a common cycle. The output has 2 * LCM(|x|, |y|)
 * elements. An empty input produces an empty result.
 */
export declare function merge(x: string, y: string): string;
/** Rotate a sequence by n steps. */
export declare function rotate(sequence: string, n: number): string;
/** Reverse a sequence. */
export declare function reverse(sequence: string): string;
/** Compute the cyclical difference of a sequence. */
export declare function cyclicalDifference(sequence: string): string;
/** Compute the cyclical antidifference of a sequence starting from k. */
export declare function cyclicalAntidifference(sequence: string, k: number): string;
/** Compute the difference of a sequence. */
export declare function difference(sequence: string): string;
/** Compute the antidifference of a sequence starting from k. */
export declare function antidifference(sequence: string, k: number): string;
/** Return the sign of each element in the sequence (+1, -1, or 0). */
export declare function signs(sequence: string): string;
/** Indices for (d*x³ + a*x² + b*x + c) mod size, in output order. */
export declare function polynomialIndices(size: number, a: number, b: number, c?: number, d?: number): number[];
/** Whether the polynomial visits every position once in a nonempty sequence. */
export declare function isPolynomialPermutation(size: number, a: number, b: number, c?: number, d?: number): boolean;
/** Sample elements using d*x³ + a*x² + b*x + c, modulo the sequence length. */
export declare function polynomial(sequence: string, a: number, b: number, c?: number, d?: number): string;
/**
 * Permute the blocks of a sequence according to a permutation array.
 * The sequence is divided into `permutation.length` blocks as evenly as possible,
 * and the blocks are reordered according to the permutation.
 */
export declare function permuteBlocks(sequence: string, permutation: number[]): string;
/**
 * Generate a Composition-Driven Binary Hierarchical Permutation and apply it
 * to a sequence.  The sequence length must equal 2^sum(composition).
 *
 * @param sequence     Space-separated integers to permute.
 * @param composition  Array of positive integers defining binary subdivision levels.
 * @param permutation  A permutation of {0 … k-1} where k = composition.length.
 */
export declare function hierarchicalPermute(sequence: string, composition: number[], permutation: number[]): string;
/** Apply a unary tritwise operation to every element in the sequence. */
export declare function unaryTritwise(sequence: string, op: UnaryTritwiseOpName): string;
/**
 * Compute the orbit of a permutation. The sequence must be a valid permutation
 * of 0..n-1 (n = sequence length). The permutation is repeatedly composed with
 * itself until it returns to the identity; the permutation number of each step
 * along the way (including the final identity) is returned as the result.
 *
 * Throws an error if the sequence is not a valid permutation.
 */
export declare function permutationOrbit(sequence: string): string;
