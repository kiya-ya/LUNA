<template>
  <div class="paper-deck">
    <div class="paper-stage" :style="{ minHeight: expanded ? '570px' : '268px' }" tabindex="0" role="group" aria-roledescription="carousel" aria-label="小队长带教经验卡片，使用左右方向键切换" @keydown.left.prevent="go(active - 1)" @keydown.right.prevent="go(active + 1)" @touchstart="touchStart" @touchend="touchEnd">
      <article v-for="(share, index) in shares" :key="`${share.uid}-${share.title}`" class="paper-sheet" :class="sheetClass(index)" :aria-hidden="active !== index">
        <div class="paper-top"><span class="paper-author">小队长 · {{ share.author }}</span><span class="paper-index">{{ String(index + 1).padStart(2, '0') }}</span></div>
        <h3>{{ share.title }}</h3>
        <p class="paper-brief">{{ share.brief }}</p>
        <button type="button" class="paper-expand" :tabindex="active === index ? 0 : -1" :aria-expanded="expanded && active === index" :aria-controls="`share-body-${index}`" @click="toggle(index)">
          <span>{{ expanded && active === index ? '收起经验' : '展开经验' }}</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
        </button>
        <div class="paper-body" :id="`share-body-${index}`" :aria-hidden="!(expanded && active === index)"><div><p>{{ share.body }}</p><small>{{ share.hall }} · UID {{ share.uid }}</small></div></div>
      </article>
    </div>
    <div class="paper-controls" aria-label="选择经验卡片">
      <button v-for="(share, index) in shares" :key="share.title" type="button" :class="{ active: active === index }" :aria-label="`查看第${index + 1}张：${share.title}`" :aria-current="active === index ? 'true' : undefined" @click="go(index)"></button>
    </div>
    <p class="paper-hint">圆点或左右滑动切换 · 点击展开完整经验</p>
    <p class="paper-live" aria-live="polite">第 {{ active + 1 }} 张：{{ shares[active].title }}</p>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { PORTAL_SHARES } from '../data/shares.js'

const shares = PORTAL_SHARES
const active = ref(0)
const expanded = ref(false)
let touchX = null

function go(index) {
  active.value = (index + shares.length) % shares.length
  expanded.value = false
}
function toggle(index) {
  if (active.value !== index) { go(index); return }
  expanded.value = !expanded.value
}
function sheetClass(index) {
  return {
    'is-active': index === active.value,
    'is-expanded': index === active.value && expanded.value,
    'is-next': index === (active.value + 1) % shares.length,
    'is-prev': index === (active.value - 1 + shares.length) % shares.length,
  }
}
function touchStart(event) { touchX = event.touches[0].clientX }
function touchEnd(event) {
  if (touchX !== null) {
    const distance = event.changedTouches[0].clientX - touchX
    if (Math.abs(distance) > 42) go(active.value + (distance < 0 ? 1 : -1))
  }
  touchX = null
}
</script>

<style scoped>
.paper-deck { margin: 0 16px 28px; }
.paper-stage { position: relative; margin: 0 5px; transition: min-height .36s cubic-bezier(.16,1,.3,1); }
.paper-sheet { position: absolute; inset: 0; padding: 23px; overflow: hidden; border: 1px solid var(--portal-border); border-radius: 20px; background: var(--portal-surface); color: var(--portal-text); box-shadow: 0 12px 28px rgba(60,42,26,.09); opacity: 0; pointer-events: none; transform-origin: 50% 100%; transition: transform .38s cubic-bezier(.16,1,.3,1),opacity .28s,box-shadow .28s; }
.paper-sheet.is-active { z-index: 3; opacity: 1; pointer-events: auto; transform: translate(0,0) rotate(0) scale(1); touch-action: pan-y; }
.paper-sheet:not(.is-active) > * { visibility: hidden; }
.paper-sheet.is-next { z-index: 2; opacity: .82; transform: translate(-7px,9px) rotate(-2deg) scale(.985); }
.paper-sheet.is-prev { z-index: 1; opacity: .58; transform: translate(7px,16px) rotate(2deg) scale(.97); }
.paper-stage:hover .paper-sheet.is-next, .paper-stage:focus-within .paper-sheet.is-next { transform: translate(-11px,15px) rotate(-3.5deg) scale(.985); }
.paper-stage:hover .paper-sheet.is-prev, .paper-stage:focus-within .paper-sheet.is-prev { transform: translate(11px,25px) rotate(3.5deg) scale(.97); }
.paper-stage:focus-visible { outline: 3px solid rgba(232,169,60,.5); outline-offset: 4px; border-radius: 20px; }
.paper-top { display: flex; margin-bottom: 15px; align-items: center; justify-content: space-between; gap: 12px; }
.paper-author { overflow: hidden; color: var(--portal-primary); font-size: 11px; font-weight: 800; text-overflow: ellipsis; white-space: nowrap; }
.paper-index { color: var(--portal-primary); font-size: 27px; font-weight: 800; font-variant-numeric: tabular-nums; }
.paper-sheet h3 { margin: 0 0 9px; font-size: 20px; line-height: 1.45; }
.paper-brief { margin: 0; color: var(--portal-muted); font-size: 12px; line-height: 1.75; }
.paper-expand { display: inline-flex; min-height: 44px; margin-top: 13px; padding: 0; border: 0; background: transparent; color: var(--portal-primary); align-items: center; gap: 7px; font-size: 12px; font-weight: 800; }
.paper-expand svg { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 1.8; transition: transform .28s; }
.paper-sheet.is-expanded .paper-expand svg { transform: rotate(180deg); }
.paper-body { display: grid; grid-template-rows: 0fr; opacity: 0; transition: grid-template-rows .36s cubic-bezier(.16,1,.3,1),opacity .22s; }
.paper-body > div { overflow: hidden; }
.paper-body p { margin: 0; padding-top: 14px; border-top: 1px solid var(--portal-border); color: #4f4138; font-size: 13px; line-height: 1.85; }
.paper-body small { display: block; margin-top: 12px; color: var(--portal-muted); font-size: 10px; }
.paper-sheet.is-expanded .paper-body { grid-template-rows: 1fr; opacity: 1; }
.paper-controls { display: flex; min-height: 48px; padding-top: 15px; align-items: center; justify-content: center; gap: 0; }
.paper-controls button { position: relative; width: 26px; height: 36px; padding: 0; border: 0; background: transparent; }
.paper-controls button::after { content: ''; position: absolute; top: 15px; left: 9px; width: 6px; height: 6px; border-radius: 99px; background: #b9aa99; transition: transform .2s,background .2s; }
.paper-controls button.active::after { background: var(--portal-primary); transform: scaleX(2.2); }
.paper-hint { margin: -3px 0 0; color: var(--portal-muted); font-size: 10px; text-align: center; }
.paper-live { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
@media (max-width: 380px) { .paper-stage { min-height: 286px !important; } .paper-stage:has(.is-expanded) { min-height: 640px !important; } }
</style>
