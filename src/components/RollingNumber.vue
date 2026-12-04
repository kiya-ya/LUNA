<template>
  <span class="rolling-number" :aria-label="String(value)" aria-live="polite">
    <span v-for="(char, index) in chars" :key="index" class="rolling-character">
      <span v-if="changed.has(index)" class="digit-wheel" aria-hidden="true">
        <span :class="['digit-old', direction]">{{ previousChars[index] || '' }}</span>
        <span :class="['digit-new', direction]">{{ char }}</span>
      </span>
      <template v-else>{{ char }}</template>
    </span>
  </span>
</template>

<script setup>
import { computed, onUnmounted, ref, watch } from 'vue'

const props = defineProps({ value: { type: Number, default: 0 } })
const chars = computed(() => String(props.value).split(''))
const previousChars = ref([])
const changed = ref(new Set())
const direction = ref('up')
let timer

watch(() => props.value, (current, previous) => {
  const before = String(previous)
  previousChars.value = before.split('')
  direction.value = current > previous ? 'up' : 'down'
  changed.value = new Set([...String(current)].map((_, index) => index).filter(index => before[index] !== String(current)[index]))
  clearTimeout(timer)
  timer = setTimeout(() => { changed.value = new Set() }, 320)
})

onUnmounted(() => clearTimeout(timer))
</script>

<style scoped>
.rolling-number,
.rolling-character { display: inline-flex; }
.digit-wheel { position: relative; display: inline-block; width: .62em; height: 1.3em; overflow: hidden; }
.digit-old,
.digit-new { display: block; height: 1.3em; line-height: 1.3em; }
.digit-old { position: absolute; inset: 0; }
.digit-new.up { animation: digit-in-up .3s cubic-bezier(.16,1,.3,1); }
.digit-old.up { animation: digit-out-up .3s cubic-bezier(.16,1,.3,1); }
.digit-new.down { animation: digit-in-down .3s cubic-bezier(.16,1,.3,1); }
.digit-old.down { animation: digit-out-down .3s cubic-bezier(.16,1,.3,1); }
@keyframes digit-in-up { from { opacity: 0; transform: translateY(100%); } to { opacity: 1; transform: none; } }
@keyframes digit-out-up { to { opacity: 0; transform: translateY(-100%); } }
@keyframes digit-in-down { from { opacity: 0; transform: translateY(-100%); } to { opacity: 1; transform: none; } }
@keyframes digit-out-down { to { opacity: 0; transform: translateY(100%); } }
@media (prefers-reduced-motion: reduce) {
  .digit-old,
  .digit-new { animation: none; }
}
</style>
