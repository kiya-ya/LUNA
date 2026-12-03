<template>
  <nav class="bottom-nav" :style="{ '--active-index': activeIndex }" aria-label="主导航">
    <span class="nav-slider" aria-hidden="true"></span>
    <button class="bnav-item" :class="{ active: active === 'home' }" :aria-current="active === 'home' ? 'page' : undefined" @click="goPortal()">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V20a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5"/><path d="M9.5 21v-6h5v6"/></svg>
      <span>首页</span>
    </button>
    <button class="bnav-item" :class="{ active: active === 'learn' }" :aria-current="active === 'learn' ? 'page' : undefined" @click="go('/learn')">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 5.5S5 4 8.5 4s6 1.5 6 1.5v15s-2.5-1.5-6-1.5-6 1.5-6 1.5z"/><path d="M21.5 5.5S19 4 15.5 4s-6 1.5-6 1.5v15"/></svg>
      <span>学习</span>
    </button>
    <button class="bnav-item" :class="{ active: active === 'exam' }" :aria-current="active === 'exam' ? 'page' : undefined" @click="goExam">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4.5V3h6v1.5"/><path d="m9.5 13.5 2 2 4-4.5"/></svg>
      <span>考试</span>
    </button>
    <button class="bnav-item" :class="{ active: active === 'mine' }" :aria-current="active === 'mine' ? 'page' : undefined" @click="goMine">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c1.5-3.5 4.5-5 7.5-5s6 1.5 7.5 5"/></svg>
      <span>我的</span>
    </button>
  </nav>
</template>

<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'

// 统一入口（培训师系统 v2）
const PORTAL_URL = 'http://192.168.100.117:5000/portal-v2'

const props = defineProps({
  active: { type: String, default: 'learn' },  // home / learn / exam / mine
  uid: { type: String, default: '' },
})

const router = useRouter()
const activeIndex = computed(() => Math.max(0, ['home', 'learn', 'exam', 'mine'].indexOf(props.active)))

function go(path) {
  router.push(path)
}
function goExam() {
  router.push({ path: '/exam-center', query: props.uid ? { uid: props.uid } : {} })
}
function goMine() {
  location.href = PORTAL_URL + '#mine'
}
function goPortal() {
  location.href = PORTAL_URL
}
</script>

<style scoped>
.bottom-nav {
  --active-index: 0;
  position: fixed; bottom: 0; left: 0; right: 0; z-index: 88;
  display: grid; grid-template-columns: repeat(4, 1fr);
  padding: 7px 8px calc(7px + env(safe-area-inset-bottom));
  border-top: 1px solid rgba(228,220,208,.9);
  background: linear-gradient(120deg, rgba(255,255,255,.9), rgba(255,247,232,.82));
  backdrop-filter: blur(24px) saturate(150%);
  -webkit-backdrop-filter: blur(24px) saturate(150%);
  box-shadow: 0 -8px 24px rgba(60,42,26,.07);
}
.nav-slider {
  position: absolute; top: 7px; left: 8px; width: calc((100% - 16px) / 4); height: 53px;
  border: 1px solid rgba(232,169,60,.2); border-radius: 12px;
  background: rgba(238,215,178,.65); box-shadow: inset 0 1px 0 rgba(255,255,255,.75), 0 4px 12px rgba(139,78,36,.07);
  pointer-events: none; transform: translateX(calc(var(--active-index) * 100%));
  transition: transform .32s cubic-bezier(.2,.75,.2,1);
}
.bnav-item {
  position: relative; z-index: 1; display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 2px; min-height: 53px; padding: 5px; border: 0; border-radius: 12px; background: transparent;
  color: #57493f; cursor: pointer; font-size: 11px; font-weight: 600;
  transition: color .18s ease, transform .18s ease;
}
.bnav-item:active { transform: scale(.94); }
.bnav-item svg { width: 22px; height: 22px; transition: transform .18s ease; }
.bnav-item.active { color: #64300f; font-weight: 800; }
.bnav-item.active svg { transform: translateY(-2px); stroke-width: 2.3; }
.bnav-item:focus-visible { outline: 3px solid rgba(232,169,60,.5); outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) {
  .nav-slider,
  .bnav-item,
  .bnav-item svg { transition: none; }
}
</style>
