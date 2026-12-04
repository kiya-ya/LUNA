<template>
  <main class="entry-page">
    <header class="entry-top"><div class="entry-brand"><img src="/logo.png" alt="点点开黑"><span>点点开黑</span></div></header>
    <section class="entry-hero"><h1>把每一课，<br>变成能上手的经验。</h1><p>听课、考试、资质与成长记录，在一个清晰的页面里完成。</p></section>
    <form class="entry-card" novalidate @submit.prevent="handleSubmit">
      <h2>进入学习中心</h2><p>使用点点昵称和 UID 继续你的课程</p>
      <div class="entry-field" :class="{ 'is-filled': form.name }"><input id="entry-name" v-model="form.name" type="text" placeholder=" " autocomplete="nickname" required><label for="entry-name">点点昵称</label></div>
      <div class="entry-field" :class="{ 'is-filled': form.phone }"><input id="entry-uid" v-model="form.phone" type="text" inputmode="numeric" pattern="[0-9]*" placeholder=" " autocomplete="username" required><label for="entry-uid">点点 UID</label></div>
      <section class="entry-notice">
        <button type="button" :aria-expanded="showNotice" aria-controls="entry-notice-body" @click="showNotice = !showNotice"><span>考试须知</span><svg :class="{ open: showNotice }" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg></button>
        <div v-show="showNotice" id="entry-notice-body" class="entry-notice-body"><p>共 {{ totalQuestions }} 道题目，每人题目顺序不同。</p><p>考试时间由管理员设置，到时间自动截止；答题自动保存，断网可续考。</p><p>离开页面 3 次警告，5 次强制交卷；同一试卷每人仅限答题 1 次。</p></div>
      </section>
      <button type="submit" class="entry-submit">进入学习<svg viewBox="0 0 24 24"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></button>
      <button type="button" class="entry-query" @click="goQuery">查询我的成绩</button>
      <button type="button" class="entry-direct" @click="handleDirectExam">直接考试</button>
    </form>
    <p class="entry-credit">点点开黑 · design by Ludeng</p>
  </main>
</template>

<script setup>
import { ref, inject, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useExamStore } from '../stores/exam.js'

const router = useRouter()
const store = useExamStore()
const showToast = inject('showToast')
localStorage.removeItem('exam_admin_test')
const form = ref({ name: '', phone: '' })
const showNotice = ref(false)
const examInfo = ref(null)

onMounted(async () => {
  const params = new URLSearchParams(location.search)
  if (params.get('uid')) {
    form.value.phone = params.get('uid')
    form.value.name = params.get('nickname') || ''
  }
  try {
    const response = await fetch('/api/exam-configs')
    const data = await response.json()
    if (data.success && Array.isArray(data.data)) examInfo.value = data.data.find(config => config.status === 'published') || null
  } catch (error) { console.log('获取考试信息失败', error) }
})
const totalQuestions = computed(() => {
  if (!examInfo.value) return '--'
  const config = examInfo.value
  return (config.single || 0) + (config.multiple || 0) + (config.fill || 0) + (config.essay || 0)
})
function goQuery() { router.push('/mine') }
async function handleSubmit() {
  const name = form.value.name.trim()
  const uid = form.value.phone.trim()
  if (!name || !uid) { showToast('请填写完整信息', 'warning'); return }
  store.setUserInfo(name, uid)
  localStorage.setItem('learn_user', JSON.stringify({ name, uid }))
  router.push('/home')
}
async function handleDirectExam() {
  const name = form.value.name.trim()
  const uid = form.value.phone.trim()
  if (!name || !uid) { showToast('请先填写昵称和UID', 'warning'); return }
  store.initDeviceId()
  if (localStorage.getItem('exam_admin_test') !== '1') {
    try {
      const response = await fetch(`/api/check-eligibility?uid=${encodeURIComponent(uid)}&device_id=${encodeURIComponent(store.deviceId)}`)
      const data = await response.json()
      if (!data.success) { showToast(data.error || '无法进入考试', data.code === 'EXAM_TAKEN' ? 'warning' : 'error'); return }
    } catch (error) { showToast('检查考试资格失败，请稍后重试', 'error'); return }
  }
  store.setUserInfo(name, uid)
  localStorage.setItem('learn_user', JSON.stringify({ name, uid }))
  await store.fetchExamConfig()
  if (store.loadError) { showToast(store.loadError, 'error'); return }
  router.push('/exam')
}
</script>

<style scoped>
.entry-page { --portal-text: #2f2118; --portal-muted: #57493f; --portal-primary: #64300f; --portal-border: #e4dcd0; width: min(100%,760px); min-height: 100vh; margin: 0 auto; padding-bottom: 28px; background: #f6f3ed; color: var(--portal-text); font-family: -apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif; }
.entry-page * { box-sizing: border-box; }
.entry-top { padding: 17px 20px 8px; }
.entry-brand { display: flex; align-items: center; gap: 10px; font-size: 15px; font-weight: 800; }
.entry-brand img { width: 43px; height: 43px; border-radius: 13px; }
.entry-hero { padding: 30px 22px 24px; }
.entry-hero h1 { margin: 0 0 12px; font-size: 31px; line-height: 1.35; letter-spacing: -.03em; }
.entry-hero p { margin: 0; color: var(--portal-muted); font-size: 13px; line-height: 1.75; }
.entry-card { margin: 0 16px; padding: 24px 22px; border: 1px solid var(--portal-border); border-radius: 20px; background: #fffdf9; box-shadow: 0 18px 42px rgba(60,42,26,.1); }
.entry-card h2 { margin: 0 0 5px; font-size: 23px; }
.entry-card > p { margin: 0 0 14px; color: var(--portal-muted); font-size: 12px; }
.entry-field { position: relative; margin: 17px 0 5px; }
.entry-field input { width: 100%; height: 56px; padding: 0 15px; border: 1px solid var(--portal-border); border-radius: 12px; outline: none; background: #fffdf9; color: var(--portal-text); font: inherit; font-size: 16px; transition: border-color .18s,box-shadow .18s; }
.entry-field label { position: absolute; top: 50%; left: 12px; padding: 0 5px; background: #fffdf9; color: var(--portal-muted); font-size: 13px; pointer-events: none; transform: translateY(-50%); transition: top .18s,font-size .18s,color .18s; }
.entry-field:focus-within label, .entry-field.is-filled label { top: 0; color: var(--portal-primary); font-size: 11px; }
.entry-field:focus-within input { border-color: #e8a93c; box-shadow: 0 0 0 3px rgba(232,169,60,.18); }
.entry-notice { margin: 14px 0; border: 1px solid var(--portal-border); border-radius: 12px; background: #f6f3ed; }
.entry-notice > button { display: flex; width: 100%; min-height: 44px; padding: 0 13px; border: 0; background: transparent; color: var(--portal-text); align-items: center; justify-content: space-between; font-size: 12px; font-weight: 800; }
.entry-notice svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.8; transition: transform .2s; }
.entry-notice svg.open { transform: rotate(180deg); }
.entry-notice-body { padding: 0 13px 8px; color: var(--portal-muted); font-size: 11px; line-height: 1.7; }
.entry-notice-body p { margin: 6px 0; }
.entry-submit { display: flex; width: 100%; min-height: 48px; padding: 0 17px; border: 1px solid var(--portal-text); border-radius: 12px; background: var(--portal-text); color: #fffaf2; align-items: center; justify-content: center; gap: 8px; font-size: 14px; font-weight: 800; }
.entry-submit svg { width: 19px; height: 19px; fill: none; stroke: currentColor; stroke-width: 1.8; }
.entry-query { width: 100%; min-height: 44px; margin-top: 10px; border: 1px solid var(--portal-border); border-radius: 12px; background: #fffdf9; color: var(--portal-primary); font-size: 12px; font-weight: 800; }
.entry-direct { display: block; min-height: 36px; margin: 7px auto 0; border: 0; background: transparent; color: var(--portal-muted); font-size: 11px; }
.entry-credit { margin: 20px 0 0; color: var(--portal-muted); font-size: 10px; text-align: center; }
.entry-page button:focus-visible, .entry-page input:focus-visible { outline: 3px solid rgba(232,169,60,.55); outline-offset: 3px; }
@media (prefers-reduced-motion: reduce) { .entry-field input, .entry-field label, .entry-notice svg { transition: none; } }
</style>
