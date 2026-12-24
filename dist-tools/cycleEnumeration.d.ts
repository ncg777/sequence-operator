/** Canonical prime-factor hierarchy of full cycles on zero-based indices. */
export declare const MAX_CYCLE_SIZE = 256;
export declare const CYCLE_ENUMERATION_VERSION = 1;
export interface CycleLevel {
    factor: number;
    order: number;
    radix: bigint;
}
export declare function parseDecimal(value: unknown, label: string): bigint;
export declare function parseCycleSize(value: unknown): number;
export declare function describeCycle(size: number): {
    levels: CycleLevel[];
    count: bigint;
};
export declare function modulo(value: bigint, radix: bigint): bigint;
export declare function parseCycleDigits(size: number, text: string, wrap?: boolean): bigint[];
export declare function encodeCycleIndex(size: number, digits: readonly bigint[]): bigint;
export declare function decodeCycleIndex(size: number, index: bigint): bigint[];
export declare function parsePermutation(text: string): number[];
export declare function permutationCycles(map: readonly number[]): number[][];
export declare function permutationPower(map: readonly number[], exponent: bigint): number[];
export declare function permutationOrder(map: readonly number[]): bigint;
export declare function generateCycle(size: number, digits: readonly bigint[]): number[];
export declare function rankCycle(map: readonly number[]): {
    size: number;
    digits: bigint[];
    index: bigint;
};
