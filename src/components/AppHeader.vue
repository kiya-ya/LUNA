<template>
  <header class="app-header">
    <div class="app-brand"><img src="/logo.png" alt="点点开黑"><span>点点开黑</span></div>
    <button type="button" class="app-menu-button" aria-label="系统说明" :aria-expanded="showMenu" @click="showMenu = true">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
    </button>
  </header>

  <Teleport to="body">
    <Transition name="portal-fade">
      <div v-if="showMenu" class="portal-modal-mask" @click.self="showMenu = false" @keydown.esc="showMenu = false">
        <section class="portal-modal" role="dialog" aria-modal="true" aria-labelledby="app-menu-title">
          <button type="button" class="portal-modal-close" aria-label="关闭系统说明" @click="showMenu = false"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
          <h2 id="app-menu-title">学习与成长</h2>
          <div class="app-guide">
            <p><strong>按课包完成学习</strong>必修课达到要求后，对应考试会自动解锁。</p>
            <p><strong>按章节完成检验</strong>培训师资课包逐章学习、逐章考试，成绩与答题明细可随时查看。</p>
            <p><strong>遇到问题</strong>请带上 UID 和页面截图联系管理员。</p>
          </div>
          <div class="portal-qr">
            <figure><img src="/wutong.png" alt="梧桐联系二维码"><figcaption>联系梧桐</figcaption></figure>
            <figure><img src="/ludeng.png" alt="卢登联系二维码"><figcaption>联系卢登</figcaption></figure>
          </div>
          <p class="portal-design-credit">design by Ludeng</p>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { ref } from 'vue'
const showMenu = ref(false)
</script>

<style scoped>
.app-header { display: flex; min-height: 68px; padding: 13px 18px 8px; align-items: center; justify-content: space-between; }
.app-brand { display: flex; align-items: center; gap: 10px; font-size: 15px; font-weight: 800; }
.app-brand img { width: 43px; height: 43px; border-radius: 13px; object-fit: cover; }
.app-menu-button { display: grid; width: 44px; height: 44px; padding: 0; border: 0; border-radius: 50%; background: var(--portal-soft); color: var(--portal-text); place-items: center; }
.app-menu-button svg { width: 21px; height: 21px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; }
.app-guide { color: var(--portal-muted); font-size: 13px; line-height: 1.8; }
.app-guide p { margin: 0 0 13px; }
.app-guide strong { display: block; margin-bottom: 2px; color: var(--portal-text); }
</style>
