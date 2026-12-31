<template>
  <v-dialog :model-value="modelValue" max-width="770" scrollable @update:model-value="emit('update:modelValue', $event)">
    <v-card @keydown.stop>
      <v-card-title>Cycle Generator (σ)</v-card-title>
      <v-card-text>
        <v-alert v-if="message" type="error" density="compact" class="mb-3" role="alert">{{ message }}</v-alert>
        <v-alert v-else-if="result?.error" type="error" density="compact" class="mb-3">{{ result.error }}</v-alert>
        <p v-else-if="result?.waiting" class="mb-3">Waiting for a wired input.</p>
        <v-alert v-if="wiredSize || wiredDigits" type="info" density="compact" class="mb-3">
          Wired inputs override their saved values. A different wired size uses zero coordinates unless digits are wired.
        </v-alert>

        <div class="cycle-fields">
          <v-text-field v-model="sizeText" label="Size" :disabled="wiredSize" :hint="'1–' + MAX_CYCLE_SIZE"
            persistent-hint @keydown.enter.prevent="setSize" />
          <v-btn :disabled="wiredSize || sizeText === String(params.size ?? 8)" @click="setSize">Set size</v-btn>
          <v-select label="Coordinate mode" :model-value="params.mode ?? 'strict'" :items="modes"
            @update:model-value="save({ mode: $event })" />
        </div>
        <p v-if="sizeChange">Size {{ sizeChange.size }} gives orders {{ sizeChange.orders }}. Applying it resets coordinates and locks.</p>

        <template v-if="settings">
          <div class="cycle-fields">
            <v-text-field v-model="rankText" :label="'Rank (0–' + (settings.count - 1n) + ')'" :disabled="!canEditDigits"
              @keydown.enter.prevent="setRank" />
            <v-btn :disabled="!canEditDigits" @click="setRank">Set rank</v-btn>
            <v-btn @click="copy(String(index))">Copy rank</v-btn>
          </div>
          <p class="mb-3">{{ settings.count }} full cycles · {{ available }} combinations under current locks</p>
          <p v-if="prefixOrder > 1" class="mb-3">Locked prefix preserves σ^{{ settings.size / prefixOrder }}.</p>
          <div v-for="(level, i) in settings.levels" :key="level.order" class="cycle-row">
            <v-text-field :key="settings.digits[i].toString()" :model-value="settings.digits[i].toString()"
              :label="'Order ' + level.order" :hint="'0–' + (level.radix - 1n)" persistent-hint
              :disabled="!canEditDigits || locks[i]" @change="setDigit(i, $event.target.value)" />
            <div class="cycle-buttons">
              <v-btn icon="mdi-chevron-left" size="small" :aria-label="'Previous order ' + level.order + ' coordinate'"
                :disabled="!canEditDigits || locks[i]" @click="step(i, -1n)" />
              <v-btn icon="mdi-chevron-right" size="small" :aria-label="'Next order ' + level.order + ' coordinate'"
                :disabled="!canEditDigits || locks[i]" @click="step(i, 1n)" />
              <v-btn icon="mdi-dice-multiple-outline" size="small" :aria-label="'Randomize order ' + level.order + ' coordinate'"
                :disabled="!canEditDigits || locks[i]" @click="randomize(i)" />
              <v-checkbox-btn :model-value="locks[i]" :disabled="!canEditDigits"
                :aria-label="'Lock order ' + level.order + ' coordinate'" @update:model-value="lock(i)" />
            </div>
          </div>
          <div class="cycle-fields mb-4">
            <v-btn :disabled="!canEditDigits || available === 1n" @click="randomize()">Randomize unlocked</v-btn>
            <v-btn :disabled="!canEditDigits || available === 1n" @click="reset">Reset unlocked</v-btn>
            <v-btn @click="copy(settings.digits.join(' '))">Copy coordinates</v-btn>
          </div>
        </template>

        <div class="cycle-fields">
          <v-text-field v-model="pasteText" label="Paste a permutation map" :disabled="wiredSize || wiredDigits"
            @keydown.enter.prevent="paste" />
          <v-btn :disabled="wiredSize || wiredDigits || !pasteText.trim()" @click="paste">Load permutation</v-btn>
        </div>

        <template v-if="previewItems.length">
          <div class="cycle-fields">
            <v-select v-model="selectedOrder" label="Inspect order" :items="previewItems" />
            <v-btn @click="showDiagram = !showDiagram">{{ showDiagram ? 'Hide diagram' : 'Show diagram' }}</v-btn>
            <v-btn v-if="!classic" @click="addBranch">Add power branch</v-btn>
          </div>
          <p v-if="classic" class="cycle-notation mb-2">Result (decimal) {{ inspectedMap.join(' ') }}</p>
          <p v-else class="mb-2">The branch uses the fixed exponent {{ exponent }}.</p>
          <p v-if="cycles.length" class="mb-2">{{ cycles.length }} cycles of length {{ cycles[0].length }}</p>
          <canvas v-if="showDiagram && settings && settings.size <= 32" ref="canvas" width="360" height="360"
            class="cycle-diagram" role="img" :aria-label="'Directed permutation diagram for order ' + inspectedOrder" />
          <p v-if="showDiagram" class="cycle-notation">{{ cycles.map(c => '(' + c.join(' ') + ')').join(' ') }}</p>
          <div class="cycle-fields mt-2">
            <v-btn @click="copy((classic ? inspectedMap : permutation).join(' '))">Copy permutation</v-btn>
            <v-btn @click="copy(String(settings?.count ?? ''))">Copy count</v-btn>
            <v-btn @click="copy(String(inspectedOrder))">Copy order</v-btn>
          </div>
        </template>
      </v-card-text>
      <v-alert v-if="exceedsWordSize" type="warning" density="compact">
        This word size supports up to {{ maxSize }} positions. Increase the word size or reduce the cycle size.
      </v-alert>
      <v-card-actions>
        <v-spacer />
        <v-btn @click="emit('update:modelValue', false)">{{ classic ? 'Cancel' : 'Done' }}</v-btn>
        <v-btn v-if="classic" color="primary" :disabled="!inspectedMap.length || exceedsWordSize || !!message"
          @click="emit('apply', inspectedMap, String(index), inspectedOrder)">Use as Result</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch, watchPostEffect } from 'vue';
import {
  CYCLE_ENUMERATION_VERSION, MAX_CYCLE_SIZE, decodeCycleIndex, describeCycle, encodeCycleIndex,
  generateCycle, modulo, parseCycleDigits, parseCycleSize, parseDecimal, parsePermutation, permutationCycles,
  permutationPower, rankCycle,
} from '@/cycleEnumeration';
import { cycleSettings } from '@/patch/cycle';
import type { NodeResult } from '@/patch/evaluator';

const props = defineProps<{
  modelValue: boolean;
  params: Record<string, unknown>;
  classic?: boolean;
  maxSize?: number;
  result?: NodeResult;
  wiredInputs?: string[];
}>();
const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
  (e: 'settings', params: Record<string, unknown>): void;
  (e: 'apply', map: number[], rank: string, order: number): void;
  (e: 'branch', exponent: string): void;
}>();

const modes = [{ title: 'Strict', value: 'strict' }, { title: 'Modulo', value: 'modulo' }];
const message = ref('');
const sizeText = ref('');
const rankText = ref('');
const pasteText = ref('');
const selectedOrder = ref<number | null>(null);
const showDiagram = ref(false);
const canvas = ref<HTMLCanvasElement | null>(null);
const wiredSize = computed(() => props.wiredInputs?.includes('size'));
const wiredDigits = computed(() => props.wiredInputs?.includes('digits'));
const settings = computed(() => {
  if (props.result?.waiting) return null;
  try {
    return cycleSettings(props.params, props.result?.inputs ?? {});
  } catch {
    return null;
  }
});
const canEditDigits = computed(() => !!settings.value && !wiredDigits.value
  && settings.value.size === Number(props.params.size ?? 8));
const index = computed(() => settings.value ? encodeCycleIndex(settings.value.size, settings.value.digits) : 0n);
const locks = computed(() => {
  const saved = String(props.params.locks ?? '').split(' ');
  return settings.value?.levels.map((_, i) => canEditDigits.value && saved[i] === '1') ?? [];
});
const available = computed(() => settings.value?.levels.reduce((count, level, i) => (
  locks.value[i] ? count : count * level.radix
), 1n) ?? 0n);
const prefixOrder = computed(() => {
  const firstUnlocked = locks.value.indexOf(false);
  const prefix = firstUnlocked < 0 ? locks.value.length : firstUnlocked;
  return settings.value?.levels[prefix - 1]?.order ?? 1;
});
const sizeChange = computed(() => {
  try {
    const size = parseCycleSize(sizeText.value);
    if (size === Number(props.params.size ?? 8)) return null;
    return { size, orders: describeCycle(size).levels.map(level => level.order).join(', ') || '1' };
  } catch {
    return null;
  }
});
const permutation = computed(() => {
  if (props.classic && settings.value) return generateCycle(settings.value.size, settings.value.digits);
  return props.result?.outputs.out ? parsePermutation(props.result.outputs.out) : [];
});
const previewItems = computed(() => settings.value && permutation.value.length ? [
  { title: 'Identity', value: 1 },
  ...settings.value.levels.map(({ order }) => ({ title: 'Order ' + order, value: order })),
] : []);
const inspectedOrder = computed(() => (
  previewItems.value.some(item => item.value === selectedOrder.value) ? selectedOrder.value! : settings.value?.size ?? 1
));
const exponent = computed(() => (settings.value?.size ?? 1) / inspectedOrder.value);
const inspectedMap = computed(() => previewItems.value.length
  ? permutationPower(permutation.value, BigInt(exponent.value)) : []);
const cycles = computed(() => inspectedMap.value.length ? permutationCycles(inspectedMap.value) : []);
const exceedsWordSize = computed(() => props.maxSize != null && inspectedMap.value.length > props.maxSize);
watch(() => [props.modelValue, wiredSize.value ? props.result?.inputs.size : props.params.size], () => {
  sizeText.value = String((wiredSize.value ? props.result?.inputs.size : props.params.size) ?? 8);
}, { immediate: true });
watch(() => [props.modelValue, index.value], () => { rankText.value = String(index.value); }, { immediate: true });
watch(() => props.modelValue, () => { message.value = ''; });

function run(action: () => void) {
  try {
    message.value = '';
    action();
  } catch (error) {
    message.value = (error as Error).message;
  }
}

function save(params: Record<string, unknown>) {
  emit('settings', { ...params, enumerationVersion: CYCLE_ENUMERATION_VERSION });
}

function setSize() {
  if (wiredSize.value) return;
  run(() => {
    const size = parseCycleSize(sizeText.value);
    if (!sizeChange.value) return;
    save({ size: String(size), digits: decodeCycleIndex(size, 0n).join(' '), locks: '' });
    selectedOrder.value = null;
  });
}

function saveDigits(digits: bigint[]) {
  save({ digits: digits.join(' ') });
}

function setRank() {
  if (!canEditDigits.value || !settings.value) return;
  const { size, digits, levels } = settings.value;
  run(() => {
    const proposed = decodeCycleIndex(size, parseDecimal(rankText.value, 'Rank'));
    const conflict = proposed.findIndex((value, i) => locks.value[i] && value !== digits[i]);
    if (conflict >= 0) throw new Error('Rank changes the locked coordinate for order ' + levels[conflict].order + '.');
    saveDigits(proposed);
  });
}

function setDigit(i: number, value: string) {
  if (!canEditDigits.value || locks.value[i] || !settings.value) return;
  const { size, digits } = settings.value;
  run(() => {
    const fields = digits.map(String);
    fields[i] = String(parseDecimal(value, 'Coordinate'));
    saveDigits(parseCycleDigits(size, fields.join(' '), props.params.mode === 'modulo'));
  });
}

function step(i: number, delta: bigint) {
  if (!canEditDigits.value || locks.value[i] || !settings.value) return;
  const { digits, levels } = settings.value;
  setDigit(i, String(modulo(digits[i] + delta, levels[i].radix)));
}

function lock(i: number) {
  if (!canEditDigits.value) return;
  const flags = locks.value.map((value, j) => Number(i === j ? !value : value));
  run(() => save({ locks: flags.join(' ') }));
}

function randomBelow(radix: bigint): bigint {
  if (radix === 1n) return 0n;
  const bits = (radix - 1n).toString(2).length;
  const bytes = new Uint8Array(Math.ceil(bits / 8));
  const mask = (1n << BigInt(bits)) - 1n;
  for (;;) {
    crypto.getRandomValues(bytes);
    let value = 0n;
    for (const byte of bytes) value = (value << 8n) | BigInt(byte);
    value &= mask;
    if (value < radix) return value;
  }
}

function randomize(row?: number) {
  if (!canEditDigits.value || !settings.value) return;
  const { digits, levels } = settings.value;
  run(() => saveDigits(digits.map((digit, i) => (
    locks.value[i] || (row !== undefined && i !== row) ? digit : randomBelow(levels[i].radix)
  ))));
}

function reset() {
  if (!canEditDigits.value || !settings.value) return;
  run(() => saveDigits(settings.value!.digits.map((digit, i) => locks.value[i] ? digit : 0n)));
}

function paste() {
  if (wiredSize.value || wiredDigits.value) return;
  run(() => {
    const result = rankCycle(parsePermutation(pasteText.value));
    save({ size: String(result.size), digits: result.digits.join(' '), locks: '' });
    selectedOrder.value = null;
    pasteText.value = '';
  });
}

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    message.value = '';
  } catch {
    message.value = 'Could not copy to the clipboard.';
  }
}

function addBranch() {
  emit('branch', String(exponent.value));
  emit('update:modelValue', false);
}

watchPostEffect(() => {
  const context = canvas.value?.getContext('2d');
  const size = settings.value?.size;
  if (!context || !size || !cycles.value.length) return;
  const points = Array.from({ length: size }, (_, i) => {
    const angle = (i / size - 0.25) * 2 * Math.PI;
    return { x: 180 + 149 * Math.cos(angle), y: 180 + 149 * Math.sin(angle) };
  });
  context.clearRect(0, 0, 360, 360);
  context.lineWidth = 1.6;
  for (const [i, cycle] of cycles.value.entries()) {
    context.strokeStyle = 'hsl(' + ((i * 137.5) % 360) + ' 72% 52%)';
    context.fillStyle = context.strokeStyle;
    cycle.forEach((value, j) => {
      const from = points[value];
      const to = points[cycle[(j + 1) % cycle.length]];
      if (from === to) return;
      const angle = Math.atan2(to.y - from.y, to.x - from.x);
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      // Offset both directions so a transposition shows two arrows.
      const x = to.x - 13 * dx + 3 * dy;
      const y = to.y - 13 * dy - 3 * dx;
      context.beginPath();
      context.moveTo(from.x + 13 * dx + 3 * dy, from.y + 13 * dy - 3 * dx);
      context.lineTo(x, y);
      context.stroke();
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x - 8 * dx + 4 * dy, y - 8 * dy - 4 * dx);
      context.lineTo(x - 8 * dx - 4 * dy, y - 8 * dy + 4 * dx);
      context.fill();
    });
  }
  context.font = '12px system-ui';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  points.forEach(({ x, y }, i) => {
    context.fillStyle = '#263238';
    context.beginPath();
    context.arc(x, y, 11, 0, 2 * Math.PI);
    context.fill();
    context.fillStyle = '#fff';
    context.fillText(String(i), x, y);
  });
});
</script>

<style scoped>
.cycle-fields, .cycle-row, .cycle-buttons {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
}
.cycle-fields :deep(.v-input), .cycle-row :deep(.v-input) { flex: 1 1 180px; }
.cycle-diagram { display: block; width: min(100%, 360px); margin-inline: auto; }
.cycle-notation { font-family: monospace; overflow-wrap: anywhere; }
</style>
