<template>
  <section v-if="posters.length" class="poster" aria-label="平台规则海报轮播" @mouseenter="stop" @mouseleave="start" @focusin="stop" @focusout="start" @touchstart="touchStart" @touchend="touchEnd" @keydown.left.prevent="go(current - 1, true)" @keydown.right.prevent="go(current + 1, true)">
    <div class="poster-track" :style="{ transform: `translateX(-${current * 100}%)` }">
      <button v-for="(poster, index) in posters" :key="poster.image" type="button" class="poster-slide" :disabled="poster.action === 'none'" :aria-label="poster.action === 'none' ? poster.title : `查看${poster.title}完整海报`" @click="openPoster(poster)">
        <img :src="poster.image" :alt="poster.title">
        <span class="poster-caption"><strong>{{ poster.title }}</strong><small>{{ poster.subtitle }}</small></span>
      </button>
    </div>
    <span class="poster-count">{{ current + 1 }} / {{ posters.length }}</span>
    <div class="poster-dots" aria-label="选择海报">
      <button v-for="(poster, index) in posters" :key="poster.title" type="button" :class="{ active: current === index }" :aria-label="`显示${poster.title}`" :aria-current="current === index ? 'true' : undefined" @click="go(index, true)"></button>
    </div>
  </section>

  <Teleport to="body">
    <Transition name="portal-fade">
      <div v-if="selected" class="portal-modal-mask" @click.self="selected = null" @keydown.esc="selected = null">
        <section class="portal-modal" role="dialog" aria-modal="true" aria-labelledby="poster-title">
          <button type="button" class="portal-modal-close" aria-label="关闭海报" @click="selected = null"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
          <h2 id="poster-title">{{ selected.title }}</h2>
          <img class="poster-full" :src="selected.image" :alt="selected.title">
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { onMounted, onUnmounted, ref } from 'vue'

const posters = ref([
  { image: '/img/rule-protection.jpg', title: '保护期流水规则', subtitle: '两种礼物模式对照 · 点击查看完整规则', action: 'modal' },
  { image: '/img/rule-redline.jpg', title: '红线行为须知', subtitle: '认清高风险场景 · 保护自身权益', action: 'modal' },
  { image: '/img/banner-learn.jpg', title: '新人培训中心', subtitle: '课程、考试与成长进度一站查看', action: 'none' },
])
const current = ref(0)
const selected = ref(null)
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
let timer = null
let touchX = null

function go(index, manual = false) {
  current.value = (index + posters.value.length) % posters.value.length
  if (manual) stop()
}
function stop() { if (timer) clearInterval(timer); timer = null }
function start() {
  stop()
  if (reducedMotion.matches || selected.value) return
  timer = setInterval(() => { if (!document.hidden) go(current.value + 1) }, 5000)
}
function openPoster(poster) {
  if (poster.action !== 'modal') return
  stop()
  selected.value = poster
}
function touchStart(event) { touchX = event.touches[0].clientX; stop() }
function touchEnd(event) {
  if (touchX !== null) {
    const distance = event.changedTouches[0].clientX - touchX
    if (Math.abs(distance) > 40) go(current.value + (distance < 0 ? 1 : -1), true)
  }
  touchX = null
}
async function loadPosters() {
  try {
    const response = await fetch('/api/learn/banners')
    const data = await response.json()
    if (!data.success) throw new Error(data.error || '海报读取失败')
    const items = data.data.items || []
    if (!items.length) {
      posters.value = []
      selected.value = null
      stop()
      return
    }
    posters.value = items.map(item => {
      const path = item.image_path || ''
      return {
        image: /^https?:\/\//.test(path) ? path : `http://${location.hostname}:5000${path}`,
        title: item.title,
        subtitle: item.subtitle || '',
        action: item.action || 'none',
      }
    })
    current.value = 0
  } catch (error) { /* 接口不可用时保留内置海报 */ }
}
onMounted(() => { start(); loadPosters() })
onUnmounted(stop)
</script>

<style scoped>
.poster { position: relative; margin: 0 0 14px; overflow: hidden; border-radius: 0 0 20px 20px; background: #2f2118; box-shadow: 0 16px 36px rgba(47,33,24,.14); }
.poster-track { display: flex; transition: transform .46s cubic-bezier(.16,1,.3,1); }
.poster-slide { position: relative; flex: 0 0 100%; width: 100%; height: 280px; padding: 0; border: 0; background: #2f2118; color: #fff; text-align: left; }
.poster-slide:disabled { opacity: 1; }
.poster-slide > img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: top; }
.poster-caption { position: absolute; right: 14px; bottom: 14px; left: 14px; padding: 11px 13px; border-radius: 12px; background: rgba(47,33,24,.9); color: #fff9ed; }
.poster-caption strong, .poster-caption small { display: block; }
.poster-caption strong { font-size: 15px; }
.poster-caption small { margin-top: 3px; color: #d8cabe; font-size: 11px; white-space: pre-wrap; }
.poster-count { position: absolute; top: 12px; left: 12px; padding: 4px 9px; border-radius: 99px; background: rgba(47,33,24,.88); color: #fff9ed; font-size: 10px; font-variant-numeric: tabular-nums; }
.poster-dots { position: absolute; top: 7px; right: 8px; display: flex; }
.poster-dots button { position: relative; width: 28px; height: 32px; padding: 0; border: 0; background: transparent; }
.poster-dots button::after { content: ''; position: absolute; top: 13px; left: 4px; width: 18px; height: 6px; border-radius: 99px; background: #f1bd5c; opacity: .42; transform: translateX(6px) scaleX(.3333); transform-origin: left center; transition: transform .2s,opacity .2s; }
.poster-dots button.active::after { opacity: 1; transform: translateX(0) scaleX(1); }
.poster-full { display: block; width: 100%; height: auto; border-radius: 12px; }
@media (min-width: 600px) { .poster { margin: 0 16px 18px; border-radius: 20px; } }
</style>
