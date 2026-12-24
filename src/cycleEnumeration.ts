/** Canonical prime-factor hierarchy of full cycles on zero-based indices. */
export const MAX_CYCLE_SIZE = 256;
export const CYCLE_ENUMERATION_VERSION = 1;

export interface CycleLevel {
  factor: number;
  order: number;
  radix: bigint;
}

export function parseDecimal(value: unknown, label: string): bigint {
  if (typeof value === 'number' && !Number.isSafeInteger(value)) {
    throw new Error(label + ' must be a safe integer when supplied as a number.');
  }
  const token = String(value).trim();
  if (!/^[+-]?\d+$/.test(token)) throw new Error(label + ' must be a decimal integer.');
  return BigInt(token);
}

export function parseCycleSize(value: unknown): number {
  const n = parseDecimal(value, 'Size');
  if (n < 1n || n > BigInt(MAX_CYCLE_SIZE)) {
    throw new Error('Size must be between 1 and ' + MAX_CYCLE_SIZE + '.');
  }
  return Number(n);
}

function fallingFactorial(n: number, length: number): bigint {
  let result = 1n;
  for (let i = 0; i < length; i++) result *= BigInt(n - i);
  return result;
}

export function describeCycle(size: number): { levels: CycleLevel[]; count: bigint } {
  parseCycleSize(size);
  const levels: CycleLevel[] = [];
  let count = 1n;
  let remaining = size;
  for (let factor = 2; remaining > 1; factor++) {
    while (remaining % factor === 0) {
      const length = size / remaining;
      const phaseRadix = BigInt(length) ** BigInt(factor - 1);
      let radix = 1n;
      for (let r = remaining; r > 0; r -= factor) {
        radix *= fallingFactorial(r - 1, factor - 1) * phaseRadix;
      }
      remaining /= factor;
      count *= radix;
      levels.push({ factor, order: size / remaining, radix });
    }
  }
  return { levels, count };
}

function tokens(text: string): string[] {
  return text.trim() ? text.trim().split(/\s+/) : [];
}

export function modulo(value: bigint, radix: bigint): bigint {
  const remainder = value % radix;
  return remainder < 0n ? remainder + radix : remainder;
}

export function parseCycleDigits(size: number, text: string, wrap = false): bigint[] {
  const { levels } = describeCycle(size);
  const fields = tokens(text);
  if (fields.length !== levels.length) {
    throw new Error('Expected ' + levels.length + ' coordinates, received ' + fields.length + '.');
  }
  return levels.map(({ order, radix }, i) => {
    const digit = parseDecimal(fields[i], 'Order ' + order + ' coordinate');
    if (wrap) return modulo(digit, radix);
    checkDigit(digit, { order, radix });
    return digit;
  });
}

function checkDigit(digit: bigint, { order, radix }: Pick<CycleLevel, 'order' | 'radix'>): void {
  if (digit < 0n || digit >= radix) {
    throw new Error('Order ' + order + ' coordinate must be between 0 and ' + (radix - 1n) + '.');
  }
}

export function encodeCycleIndex(size: number, digits: readonly bigint[]): bigint {
  const { levels } = describeCycle(size);
  if (digits.length !== levels.length) throw new Error('Expected ' + levels.length + ' coordinates.');
  return levels.reduce((rank, level, i) => {
    checkDigit(digits[i], level);
    return rank * level.radix + digits[i];
  }, 0n);
}

export function decodeCycleIndex(size: number, index: bigint): bigint[] {
  const { levels, count } = describeCycle(size);
  if (index < 0n || index >= count) throw new Error('Index must be between 0 and ' + (count - 1n) + '.');
  return levels.map(({ radix }) => radix).reverse().map((radix) => {
    const digit = index % radix;
    index /= radix;
    return digit;
  }).reverse();
}

export function parsePermutation(text: string): number[] {
  const fields = tokens(text);
  if (!fields.length) throw new Error('Enter at least one permutation index.');
  return fields.map((field, i) => {
    const value = parseDecimal(field, 'Index at position ' + i);
    if (value < 0n || value >= BigInt(fields.length)) {
      throw new Error('Index at position ' + i + ' must be between 0 and ' + (fields.length - 1) + '.');
    }
    return Number(value);
  });
}

export function permutationCycles(map: readonly number[]): number[][] {
  if (!map.length) throw new Error('Enter at least one permutation index.');
  const used = new Set<number>();
  for (const value of map) {
    if (!Number.isSafeInteger(value) || value < 0 || value >= map.length) {
      throw new Error('Permutation index ' + value + ' is out of range.');
    }
    if (used.has(value)) throw new Error('Duplicate permutation index ' + value + '.');
    used.add(value);
  }

  const cycles: number[][] = [];
  used.clear();
  for (let start = 0; start < map.length; start++) {
    if (used.has(start)) continue;
    const cycle: number[] = [];
    for (let value = start; !used.has(value); value = map[value]) {
      used.add(value);
      cycle.push(value);
    }
    cycles.push(cycle);
  }
  return cycles;
}

export function permutationPower(map: readonly number[], exponent: bigint): number[] {
  const result = new Array<number>(map.length);
  for (const cycle of permutationCycles(map)) {
    const shift = Number(modulo(exponent, BigInt(cycle.length)));
    cycle.forEach((value, i) => {
      result[value] = cycle[(i + shift) % cycle.length];
    });
  }
  return result;
}

export function permutationOrder(map: readonly number[]): bigint {
  return permutationCycles(map).reduce((order, cycle) => {
    const length = BigInt(cycle.length);
    let a = order;
    let b = length;
    while (b) [a, b] = [b, a % b];
    return order / a * length;
  }, 1n);
}

function extendCycles(parent: number[][], factor: number, digit: bigint): number[][] {
  const length = parent[0].length;
  const phaseBase = BigInt(length);
  const phaseRadix = phaseBase ** BigInt(factor - 1);

  // Groups use the lowest remaining element as their anchor.
  const groupDigits: bigint[] = [];
  for (let r = factor; r <= parent.length; r += factor) {
    const radix = fallingFactorial(r - 1, factor - 1) * phaseRadix;
    groupDigits.push(digit % radix);
    digit /= radix;
  }
  const remaining = [...parent];
  const children: number[][] = [];
  while (remaining.length) {
    const groupDigit = groupDigits.pop()!;
    let partnerRank = groupDigit / phaseRadix;
    let phases = groupDigit % phaseRadix;
    const group = [remaining.shift()!];
    const offsets = [0];
    let choicesPerPartner = fallingFactorial(remaining.length, factor - 1);
    let phasesPerPartner = phaseRadix;
    for (let j = 1; j < factor; j++) {
      choicesPerPartner /= BigInt(remaining.length);
      const choice = Number(partnerRank / choicesPerPartner);
      partnerRank %= choicesPerPartner;
      group.push(remaining.splice(choice, 1)[0]);
      phasesPerPartner /= phaseBase;
      offsets.push(Number(phases / phasesPerPartner));
      phases %= phasesPerPartner;
    }

    const child: number[] = [];
    for (let round = 0; round < length; round++) {
      group.forEach((cycle, j) => child.push(cycle[(round + offsets[j]) % length]));
    }
    children.push(child);
  }
  return children;
}

export function generateCycle(size: number, digits: readonly bigint[]): number[] {
  encodeCycleIndex(size, digits);
  let cycles = Array.from({ length: size }, (_, i) => [i]);
  describeCycle(size).levels.forEach(({ factor }, i) => {
    cycles = extendCycles(cycles, factor, digits[i]);
  });
  const map = new Array<number>(size);
  cycles[0].forEach((value, i, cycle) => {
    map[value] = cycle[(i + 1) % size];
  });
  return map;
}

function rankLevel(parent: number[][], children: number[][], factor: number): bigint {
  const length = parent[0].length;
  const phaseBase = BigInt(length);
  const phaseRadix = phaseBase ** BigInt(factor - 1);
  const parentByElement = new Map<number, number[]>();
  for (const cycle of parent) {
    for (const value of cycle) parentByElement.set(value, cycle);
  }

  let digit = 0n;
  const remaining = [...parent];
  for (const child of children) {
    const anchor = remaining.shift()!;
    const groupRadix = fallingFactorial(remaining.length, factor - 1) * phaseRadix;
    if (anchor[0] !== child[0]) throw new Error('Inconsistent cycle hierarchy.');
    let partnerRank = 0n;
    let phases = 0n;
    for (let j = 1; j < factor; j++) {
      const partner = parentByElement.get(child[j])!;
      const choice = remaining.indexOf(partner);
      partnerRank = partnerRank * BigInt(remaining.length) + BigInt(choice);
      phases = phases * phaseBase + BigInt(partner.indexOf(child[j]));
      remaining.splice(choice, 1);
    }
    digit = digit * groupRadix + partnerRank * phaseRadix + phases;
  }
  return digit;
}

export function rankCycle(map: readonly number[]): { size: number; digits: bigint[]; index: bigint } {
  const size = parseCycleSize(map.length);
  let children = permutationCycles(map);
  if (children.length !== 1) throw new Error('Expected one full cycle, found ' + children.length + '.');
  const digits: bigint[] = [];
  for (const { factor, order } of describeCycle(size).levels.reverse()) {
    const parent = permutationCycles(permutationPower(map, BigInt(size / (order / factor))));
    digits.push(rankLevel(parent, children, factor));
    children = parent;
  }
  digits.reverse();
  return { size, digits, index: encodeCycleIndex(size, digits) };
}
