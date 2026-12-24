#!/usr/bin/env node
import { Command } from 'commander';
import { readFileSync } from 'node:fs';
import { COMBINERS, OPERATIONS, UNARY_TRITWISE_OPS, antidifference, combine, merge, cyclicalAntidifference, cyclicalDifference, difference, hierarchicalPermute, permuteBlocks, permutationOrbit, reverse, rotate, signs, polynomial, unaryTritwise, decodeCycleIndex, describeCycle, generateCycle, parseCycleDigits, parseCycleSize, parseDecimal, parsePermutation, permutationOrder, permutationPower, rankCycle, } from './lib.js';
const program = new Command();
program
    .name('sequence-operator')
    .description('CLI for sequence operations')
    .version(JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version);
program
    .command('combine')
    .description('Combine two sequences using a combiner and an operation')
    .requiredOption('-x, --x <sequence>', 'First sequence (space-separated integers)')
    .requiredOption('-y, --y <sequence>', 'Second sequence (space-separated integers)')
    .requiredOption('-c, --combiner <combiner>', `Combiner: ${COMBINERS.join(', ')}`)
    .requiredOption('-o, --operation <operation>', `Operation: ${OPERATIONS.join(', ')}`)
    .action(({ x, y, combiner: c, operation: op }) => {
    console.log(combine(c, op, x, y));
});
program
    .command('merge')
    .description('Alternate elements from two sequences, cycling both to their least common cycle')
    .requiredOption('-x, --x <sequence>', 'First sequence (space-separated integers)')
    .requiredOption('-y, --y <sequence>', 'Second sequence (space-separated integers)')
    .action(({ x, y }) => {
    console.log(merge(x, y));
});
program
    .command('rotate')
    .description('Rotate a sequence by n steps')
    .requiredOption('-s, --sequence <sequence>', 'Sequence (space-separated integers)')
    .requiredOption('-n, --steps <n>', 'Number of rotation steps', parseInt)
    .action(({ sequence, steps }) => {
    console.log(rotate(sequence, steps));
});
program
    .command('reverse')
    .description('Reverse a sequence')
    .requiredOption('-s, --sequence <sequence>', 'Sequence (space-separated integers)')
    .action(({ sequence }) => {
    console.log(reverse(sequence));
});
program
    .command('cyclical-difference')
    .description('Compute the cyclical difference of a sequence')
    .requiredOption('-s, --sequence <sequence>', 'Sequence (space-separated integers)')
    .action(({ sequence }) => {
    console.log(cyclicalDifference(sequence));
});
program
    .command('cyclical-antidifference')
    .description('Compute the cyclical antidifference of a sequence')
    .requiredOption('-s, --sequence <sequence>', 'Sequence (space-separated integers)')
    .option('-k, --k <k>', 'Starting value', parseInt, 0)
    .action(({ sequence, k }) => {
    console.log(cyclicalAntidifference(sequence, k));
});
program
    .command('difference')
    .description('Compute the difference of a sequence')
    .requiredOption('-s, --sequence <sequence>', 'Sequence (space-separated integers)')
    .action(({ sequence }) => {
    console.log(difference(sequence));
});
program
    .command('antidifference')
    .description('Compute the antidifference of a sequence')
    .requiredOption('-s, --sequence <sequence>', 'Sequence (space-separated integers)')
    .option('-k, --k <k>', 'Starting value', parseInt, 0)
    .action(({ sequence, k }) => {
    console.log(antidifference(sequence, k));
});
program
    .command('signs')
    .description('Return the sign (+1, -1, 0) of each element in a sequence')
    .requiredOption('-s, --sequence <sequence>', 'Sequence (space-separated integers)')
    .action(({ sequence }) => {
    console.log(signs(sequence));
});
program
    .command('polynomial')
    .description('Sample elements at polynomial indices (result[x] = sequence[(d*x³ + a*x² + b*x + c) mod size])')
    .requiredOption('-s, --sequence <sequence>', 'Sequence (space-separated integers)')
    .requiredOption('-a, --a <a>', 'Quadratic coefficient', parseInt)
    .requiredOption('-b, --b <b>', 'Linear coefficient', parseInt)
    .option('-c, --c <c>', 'Constant offset', parseInt, 0)
    .option('-d, --d <d>', 'Cubic coefficient (0 for a quadratic)', parseInt, 0)
    .action(({ sequence, a, b, c, d }) => {
    console.log(polynomial(sequence, a, b, c, d));
});
program
    .command('permute-blocks')
    .description('Permute the blocks of a sequence')
    .requiredOption('-s, --sequence <sequence>', 'Sequence (space-separated integers)')
    .requiredOption('-p, --permutation <permutation>', 'Permutation (space-separated indices, e.g. "1 0 2")')
    .action(({ sequence, permutation }) => {
    const parsedPermutation = permutation.trim().split(/\s+/).map(Number);
    console.log(permuteBlocks(sequence, parsedPermutation));
});
program
    .command('hierarchical-permute')
    .description('Apply a composition-driven binary hierarchical permutation (CDBHP) to a sequence')
    .requiredOption('-s, --sequence <sequence>', 'Sequence (space-separated integers, length must be 2^sum(composition))')
    .requiredOption('-c, --composition <composition>', 'Composition (space-separated positive integers, e.g. "1 2 1")')
    .requiredOption('-p, --permutation <permutation>', 'Permutation of 0..k-1 where k = composition length (e.g. "2 0 1")')
    .action(({ sequence, composition, permutation }) => {
    const comp = composition.trim().split(/\s+/).map(Number);
    const perm = permutation.trim().split(/\s+/).map(Number);
    console.log(hierarchicalPermute(sequence, comp, perm));
});
program
    .command('unary-tritwise')
    .description('Apply a unary tritwise operation to every element in a sequence')
    .requiredOption('-s, --sequence <sequence>', 'Sequence (space-separated integers)')
    .requiredOption('-o, --op <op>', `Operation: ${Object.keys(UNARY_TRITWISE_OPS).join(', ')}`)
    .action(({ sequence, op }) => {
    console.log(unaryTritwise(sequence, op));
});
program
    .command('permutation-orbit')
    .description('Compute the orbit of a permutation: repeatedly compose it with itself until it returns to the identity, returning the permutation number of each step')
    .requiredOption('-s, --sequence <sequence>', 'Sequence representing a permutation of 0..n-1 (space-separated integers)')
    .action(({ sequence }) => {
    console.log(permutationOrbit(sequence));
});
function printJson(value) {
    console.log(JSON.stringify(value, (_key, field) => typeof field === 'bigint' ? String(field) : field));
}
program
    .command('cycle')
    .description('Generate a full cycle using its prime-factor hierarchy')
    .requiredOption('--size <size>', 'Number of positions')
    .option('--index <index>', 'Global rank, starting at zero')
    .option('--digits <digits>', 'Space-separated coordinates, coarse to fine')
    .option('--modulo', 'Wrap coordinates into their allowed ranges')
    .option('--describe', 'Show the hierarchy and number of full cycles')
    .option('--json', 'Output JSON with exact integers as decimal strings')
    .action((opts) => {
    const size = parseCycleSize(opts.size);
    if (opts.index !== undefined && opts.digits !== undefined)
        throw new Error('Use either --index or --digits.');
    if (opts.describe) {
        const { levels, count } = describeCycle(size);
        const ranges = levels.map((level) => ({ ...level, min: 0n, max: level.radix - 1n }));
        if (opts.json)
            printJson({ size, count, levels: ranges });
        else {
            console.log(size + ' positions, ' + count + ' full cycles');
            for (const { order, max } of ranges)
                console.log('Order ' + order + '   0–' + max);
        }
        return;
    }
    const digits = opts.digits === undefined
        ? decodeCycleIndex(size, parseDecimal(opts.index ?? '0', 'Index'))
        : parseCycleDigits(size, opts.digits, opts.modulo);
    const permutation = generateCycle(size, digits);
    if (opts.json)
        printJson({ size, digits, permutation });
    else
        console.log(permutation.join(' '));
});
program
    .command('cycle-rank')
    .description('Recover the rank and coordinates of a full cycle')
    .requiredOption('--permutation <permutation>', 'Space-separated permutation map')
    .option('--json', 'Output rank and coordinates as decimal strings in JSON')
    .action(({ permutation, json }) => {
    const result = rankCycle(parsePermutation(permutation));
    if (json)
        printJson(result);
    else
        console.log(String(result.index));
});
program
    .command('permutation-power')
    .description('Raise a permutation to a signed integer power')
    .requiredOption('--permutation <permutation>', 'Space-separated permutation map')
    .requiredOption('--exponent <k>', 'Signed decimal exponent')
    .option('--json', 'Include the powered permutation and its order')
    .action(({ permutation, exponent, json }) => {
    const result = permutationPower(parsePermutation(permutation), parseDecimal(exponent, 'Exponent'));
    if (json)
        printJson({ permutation: result, order: permutationOrder(result) });
    else
        console.log(result.join(' '));
});
try {
    program.parse();
}
catch (error) {
    console.error(error.message);
    process.exitCode = 1;
}
