import {
  CYCLE_ENUMERATION_VERSION, describeCycle, parseCycleDigits, parseCycleSize,
} from '@/cycleEnumeration';

export function cycleSettings(params: Record<string, unknown>, inputs: Record<string, string | undefined>) {
  if ((params.enumerationVersion ?? CYCLE_ENUMERATION_VERSION) !== CYCLE_ENUMERATION_VERSION) {
    throw new Error('Unsupported cycle enumeration version.');
  }
  const savedSize = parseCycleSize(params.size ?? 8);
  const size = parseCycleSize(inputs.size ?? savedSize);
  const { levels, count } = describeCycle(size);
  const zero = levels.map(() => '0').join(' ');
  const text = inputs.digits ?? (size === savedSize ? String(params.digits ?? zero) : zero);
  const digits = parseCycleDigits(size, text, params.mode === 'modulo');
  return { size, levels, count, digits };
}
