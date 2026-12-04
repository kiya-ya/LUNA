<template>
  <nav class="bottom-nav" :style="{ '--active-index': activeIndex }" aria-label="主导航">
    <span class="nav-slider" aria-hidden="true"></span>
    <button v-for="item in items" :key="item.key" type="button" class="bnav-item" :class="{ active: active === item.key }" :aria-current="active === item.key ? 'page' : undefined" @click="open(item.key)">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" v-html="item.icon"></svg>
      <span>{{ item.label }}</span>
    </button>
  </nav>
</template>

<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'

const props = defineProps({
  active: { type: String, default: 'home' },
  uid: { type: String, default: '' },
})
const router = useRouter()
const items = [
  { key: 'home', label: '首页', icon: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V20a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5"/><path d="M9.5 21v-6h5v6"/>' },
  { key: 'learn', label: '学习', icon: '<path d="M2.5 5.5S5 4 8.5 4s6 1.5 6 1.5v15s-2.5-1.5-6-1.5-6 1.5-6 1.5z"/><path d="M21.5 5.5S19 4 15.5 4s-6 1.5-6 1.5v15"/>' },
  { key: 'exam', label: '考试', icon: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4.5V3h6v1.5"/><path d="m9.5 13.5 2 2 4-4.5"/>' },
  { key: 'binding', label: '绑定', icon: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>' },
  { key: 'mine', label: '我的', icon: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c1.5-3.5 4.5-5 7.5-5s6 1.5 7.5 5"/>' },
]
const activeIndex = computed(() => Math.max(0, items.findIndex(item => item.key === props.active)))
function open(key) {
  if (key === 'home') router.push('/home')
  else if (key === 'learn') router.push('/learn')
  else if (key === 'exam') router.push({ path: '/exam-center', query: props.uid ? { uid: props.uid } : {} })
  else if (key === 'mine') router.push('/mine')
  else if (key === 'binding') router.push('/binding')
}
</script>

<style scoped>
.bottom-nav { position: fixed; bottom: calc(12px + env(safe-area-inset-bottom)); left: 50%; right: auto; z-index: 88; display: grid; grid-template-columns: repeat(5, 1fr); width: min(calc(100% - 24px), 1056px); padding: 7px 8px; border: 1px solid var(--portal-border); border-radius: 18px; background: rgba(255,250,242,.96); box-shadow: 0 10px 30px rgba(60,42,26,.12); transform: translateX(-50%); }
.nav-slider { position: absolute; top: 7px; left: 8px; width: calc((100% - 16px) / 5); height: 53px; border: 1px solid rgba(232,169,60,.2); border-radius: 12px; background: rgba(238,215,178,.65); box-shadow: 0 4px 12px rgba(139,78,36,.07); pointer-events: none; transform: translateX(calc(var(--active-index) * 100%)); transition: transform .32s cubic-bezier(.2,.75,.2,1); }
.bnav-item { position: relative; z-index: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; min-height: 53px; padding: 5px 2px; border: 0; border-radius: 12px; background: transparent; color: var(--portal-muted); cursor: pointer; font-size: 11px; font-weight: 600; transition: color .18s ease, transform .18s ease; }
.bnav-item:active { transform: scale(.94); }
.bnav-item svg { width: 22px; height: 22px; transition: transform .18s ease; }
.bnav-item.active { color: var(--portal-primary); font-weight: 800; }
.bnav-item.active svg { transform: translateY(-2px); stroke-width: 2.3; }
.bnav-item:focus-visible { outline: 3px solid rgba(232,169,60,.5); outline-offset: 2px; }
@media (min-width: 1440px) {
  .bottom-nav { top: 50%; bottom: auto; left: max(20px,calc(50% - 720px)); display: flex; width: 150px; padding: 8px; border: 1px solid var(--portal-border); border-radius: 18px; flex-direction: column; gap: 4px; transform: translateY(-50%); }
  .nav-slider { top: 8px; left: 8px; width: calc(100% - 16px); height: 53px; transform: translateY(calc(var(--active-index) * 61px)); }
  .bnav-item { min-height: 57px; }
}
@media (prefers-reduced-motion: reduce) { .nav-slider, .bnav-item, .bnav-item svg { transition: none; } }
</style>
