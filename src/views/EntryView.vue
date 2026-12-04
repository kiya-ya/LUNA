<template>
  <main class="entry-page">
    <div class="entry-glow first" aria-hidden="true"></div><div class="entry-glow second" aria-hidden="true"></div>
    <header class="entry-top"><div class="entry-brand"><img src="/logo.png" alt="点点开黑"><span>点点开黑</span></div></header>
    <section class="entry-hero"><h1>把每一位新人，<br>带成独当一面的王牌。</h1><p>听课、考试、资质与绑定，在一个清晰的工作台里完成。</p></section>
    <form class="entry-card" novalidate @submit.prevent="handleSubmit">
      <h2>欢迎回来</h2><p>使用 UID 和密码进入学习与成长中心</p>
      <div class="entry-field" :class="{ 'is-filled': form.uid }"><input id="entry-uid" v-model="form.uid" type="text" inputmode="numeric" pattern="[0-9]*" placeholder=" " autocomplete="username" required><label for="entry-uid">UID</label></div>
      <div class="entry-field password-field" :class="{ 'is-filled': form.password }"><input id="entry-password" v-model="form.password" :type="showPassword ? 'text' : 'password'" placeholder=" " autocomplete="current-password" required><label for="entry-password">密码</label><button type="button" class="password-toggle" :aria-label="showPassword ? '隐藏密码' : '显示密码'" :aria-pressed="showPassword" @click="showPassword = !showPassword"><svg viewBox="0 0 24 24"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="2.5"/></svg></button></div>
      <div v-if="needNickname" class="entry-field" :class="{ 'is-filled': form.nickname }"><input id="entry-nickname" v-model="form.nickname" type="text" placeholder=" " autocomplete="nickname" required><label for="entry-nickname">昵称（首次登录）</label></div>
      <section class="entry-notice">
        <button type="button" :aria-expanded="showNotice" aria-controls="entry-notice-body" @click="showNotice = !showNotice"><span>考试须知</span><svg :class="{ open: showNotice }" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg></button>
        <div v-show="showNotice" id="entry-notice-body" class="entry-notice-body"><p>共 {{ totalQuestions }} 道题目，每人题目顺序不同。</p><p>考试时间由管理员设置，到时间自动截止；答题自动保存，断网可续考。</p><p>离开页面 3 次警告，5 次强制交卷；同一试卷每人仅限答题 1 次。</p></div>
      </section>
      <button type="submit" class="entry-submit" :disabled="submitting">{{ submitting ? '正在登录…' : '进入学习与成长中心' }}<svg viewBox="0 0 24 24"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></button>
      <button type="button" class="entry-query" :disabled="submitting" @click="loginAndQuery">查询我的成绩</button>
      <button type="button" class="entry-direct" :disabled="submitting" @click="handleDirectExam">直接考试</button>
      <p class="entry-tip">首次登录密码为 UID 后 5 位<br>一次登录即可使用学习、考试和绑定模块</p>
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
const form = ref({ uid: '', password: '', nickname: '' })
const showNotice = ref(false)
const showPassword = ref(false)
const needNickname = ref(false)
const submitting = ref(false)
const examInfo = ref(null)

onMounted(async () => {
  const params = new URLSearchParams(location.search)
  if (params.get('uid')) form.value.uid = params.get('uid')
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
async function login() {
  const uid = form.value.uid.trim()
  const password = form.value.password
  if (!uid || !password) { showToast('请输入 UID 和密码', 'warning'); return false }
  submitting.value = true
  try {
    const response = await fetch('/api/learn/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ uid, password, nickname: form.value.nickname.trim() }) })
    const data = await response.json()
    if (response.status === 422 && data.need_nickname) { needNickname.value = true; showToast('首次登录请补充昵称', 'warning'); return false }
    if (!response.ok || !data.ok) { showToast(data.msg || '登录失败', 'error'); return false }
    const name = data.nickname || form.value.nickname.trim()
    store.setUserInfo(name, data.uid || uid)
    localStorage.setItem('learn_user', JSON.stringify({ name, uid: data.uid || uid, role: data.role || 'new' }))
    return true
  } catch (error) { showToast('网络错误，请稍后重试', 'error'); return false } finally { submitting.value = false }
}
async function handleSubmit() { if (await login()) router.push('/home') }
async function loginAndQuery() { if (await login()) router.push('/mine') }
async function handleDirectExam() {
  if (!(await login())) return
  store.initDeviceId()
  if (localStorage.getItem('exam_admin_test') !== '1') {
    try {
      const response = await fetch(`/api/check-eligibility?uid=${encodeURIComponent(store.userPhone)}&device_id=${encodeURIComponent(store.deviceId)}`)
      const data = await response.json()
      if (!data.success) { showToast(data.error || '无法进入考试', data.code === 'EXAM_TAKEN' ? 'warning' : 'error'); return }
    } catch (error) { showToast('检查考试资格失败，请稍后重试', 'error'); return }
  }
  await store.fetchExamConfig()
  if (store.loadError) { showToast(store.loadError, 'error'); return }
  router.push('/exam')
}
</script>

<style scoped>
.entry-page { --portal-text: #2a2140; --portal-muted: #57493f; --portal-primary: #64300f; --portal-border: #e4dcd0; position: relative; width: min(100%,760px); min-height: 100vh; margin: 0 auto; padding-bottom: 28px; overflow: hidden; background: linear-gradient(160deg,#2a2140 0%,#4a3663 45%,#6b4fa0 80%,#8e6bc8 100%); color: #fff7ea; font-family: -apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif; }
.entry-page * { box-sizing: border-box; }
.entry-glow { position: absolute; border-radius: 50%; pointer-events: none; filter: blur(4px); }
.entry-glow.first { top: -130px; right: -150px; width: 360px; height: 360px; background: rgba(245,179,1,.09); }
.entry-glow.second { bottom: 6%; left: -180px; width: 340px; height: 340px; background: rgba(179,157,240,.12); }
.entry-top { position: relative; padding: 17px 20px 8px; }
.entry-brand { display: flex; align-items: center; gap: 10px; font-size: 15px; font-weight: 800; }
.entry-brand img { width: 43px; height: 43px; border-radius: 13px; }
.entry-hero { position: relative; padding: 30px 22px 24px; }
.entry-hero h1 { margin: 0 0 12px; font-size: 31px; line-height: 1.35; letter-spacing: -.03em; }
.entry-hero p { margin: 0; color: rgba(255,247,234,.78); font-size: 13px; line-height: 1.75; }
.entry-card { position: relative; margin: 0 16px; padding: 24px 22px; border: 1px solid rgba(255,247,234,.16); border-radius: 20px; background: rgba(42,33,64,.62); box-shadow: 0 20px 50px rgba(20,12,40,.35); }
.entry-card h2 { margin: 0 0 5px; font-size: 23px; }
.entry-card > p { margin: 0 0 14px; color: rgba(255,247,234,.72); font-size: 12px; }
.entry-field { position: relative; margin: 17px 0 5px; }
.entry-field input { width: 100%; height: 56px; padding: 0 15px; border: 1px solid rgba(255,247,234,.2); border-radius: 12px; outline: none; background: rgba(255,247,234,.1); color: #fff7ea; font: inherit; font-size: 16px; transition: border-color .18s,box-shadow .18s; }
.entry-field label { position: absolute; top: 50%; left: 12px; padding: 0 5px; color: rgba(255,247,234,.72); font-size: 13px; pointer-events: none; transform: translateY(-50%); transition: top .18s,font-size .18s,color .18s,background .18s; }
.entry-field:focus-within label, .entry-field.is-filled label { top: 0; background: #44325a; color: #f5b301; font-size: 11px; }
.entry-field:focus-within input { border-color: #f5b301; box-shadow: 0 0 0 3px rgba(245,179,1,.18); }
.password-field input { padding-right: 54px; }
.password-toggle { position: absolute; top: 6px; right: 5px; display: grid; width: 44px; height: 44px; padding: 0; border: 0; border-radius: 10px; background: transparent; color: rgba(255,247,234,.72); place-items: center; }
.password-toggle svg { width: 19px; height: 19px; fill: none; stroke: currentColor; stroke-width: 1.8; }
.entry-notice { margin: 14px 0; border: 1px solid rgba(255,247,234,.16); border-radius: 12px; background: rgba(255,247,234,.06); }
.entry-notice > button { display: flex; width: 100%; min-height: 44px; padding: 0 13px; border: 0; background: transparent; color: #fff7ea; align-items: center; justify-content: space-between; font-size: 12px; font-weight: 800; }
.entry-notice svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.8; transition: transform .2s; }
.entry-notice svg.open { transform: rotate(180deg); }
.entry-notice-body { padding: 0 13px 8px; color: rgba(255,247,234,.76); font-size: 11px; line-height: 1.7; }
.entry-notice-body p { margin: 6px 0; }
.entry-submit { display: flex; width: 100%; min-height: 48px; padding: 0 17px; border: 1px solid #f5b301; border-radius: 12px; background: #f5b301; color: #2a2140; align-items: center; justify-content: center; gap: 8px; font-size: 14px; font-weight: 800; }
.entry-submit:disabled, .entry-query:disabled { opacity: .65; }
.entry-submit svg { width: 19px; height: 19px; fill: none; stroke: currentColor; stroke-width: 1.8; }
.entry-query { width: 100%; min-height: 44px; margin-top: 10px; border: 1px solid rgba(255,247,234,.25); border-radius: 12px; background: rgba(255,247,234,.08); color: #fff7ea; font-size: 12px; font-weight: 800; }
.entry-direct { display: block; min-height: 36px; margin: 7px auto 0; border: 0; background: transparent; color: rgba(255,247,234,.7); font-size: 11px; }
.entry-card .entry-tip { margin: 14px 0 0; color: rgba(255,247,234,.65); font-size: 10px; line-height: 1.7; text-align: center; }
.entry-credit { position: relative; margin: 20px 0 0; color: rgba(255,247,234,.6); font-size: 10px; text-align: center; }
.entry-page button:focus-visible, .entry-page input:focus-visible { outline: 3px solid rgba(245,179,1,.65); outline-offset: 3px; }
@media (prefers-reduced-motion: reduce) { .entry-field input, .entry-field label, .entry-notice svg { transition: none; } }
</style>
