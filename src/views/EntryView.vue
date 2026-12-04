<template>
  <main class="login-screen">
    <div v-if="progressVisible" class="login-progress" :class="{ complete: progressComplete }" role="progressbar" aria-label="正在登录"><i></i></div>
    <div class="login-aurora" aria-hidden="true"><i></i><i></i><i></i></div>
    <header class="login-brand"><img src="/logo.png" alt="点点开黑"><span>点点开黑</span></header>
    <div class="login-layout">
      <section class="login-story">
        <span class="login-kicker"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7z"/></svg>学习与成长中心</span>
        <h1><span>把每一位新人，</span><span>带成能独当一面的王牌。</span></h1>
        <p>课程、考试、资质与带教，在一个清晰的工作台里完成。</p>
        <div class="story-points"><span><svg viewBox="0 0 24 24"><path d="m5 12 4 4L19 6"/></svg>课程进度清晰可见</span><span><svg viewBox="0 0 24 24"><path d="m5 12 4 4L19 6"/></svg>考试状态随时掌握</span><span><svg viewBox="0 0 24 24"><path d="m5 12 4 4L19 6"/></svg>学习绑定一次登录</span></div>
      </section>
      <form class="login-card" :class="{ 'has-error': errorMessage }" novalidate :aria-busy="submitting" @submit.prevent="handleSubmit">
        <h2>欢迎回来</h2><p>使用 UID 和密码进入系统</p>
        <div class="login-field" :class="{ 'is-filled': form.uid }"><input id="login-uid" v-model="form.uid" inputmode="numeric" autocomplete="username" placeholder=" " required @input="errorMessage = ''"><label for="login-uid">UID</label></div>
        <div class="login-field password-field" :class="{ 'is-filled': form.password }"><input id="login-password" v-model="form.password" :type="showPassword ? 'text' : 'password'" autocomplete="current-password" placeholder=" " aria-describedby="login-error" required @input="errorMessage = ''"><label for="login-password">密码</label><button type="button" class="password-toggle" :aria-label="showPassword ? '隐藏密码' : '显示密码'" :aria-pressed="showPassword" @click="showPassword = !showPassword"><svg viewBox="0 0 24 24"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="2.5"/></svg></button></div>
        <div v-if="needNickname" class="login-field" :class="{ 'is-filled': form.nickname }"><input id="login-nickname" v-model="form.nickname" autocomplete="nickname" placeholder=" " required><label for="login-nickname">昵称（首次登录）</label></div>
        <p v-if="errorMessage" id="login-error" class="login-error" role="alert">{{ errorMessage }}</p>
        <button type="submit" class="login-submit" :disabled="submitting"><span>{{ submitting ? '正在登录…' : '进入系统' }}</span><svg viewBox="0 0 24 24"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></button>
        <span class="login-tip">首次登录密码为 UID 后 5 位</span>
      </form>
    </div>
    <p class="login-credit">design by Ludeng</p>
  </main>
</template>

<script setup>
import { ref, inject, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useExamStore } from '../stores/exam.js'

const router = useRouter()
const store = useExamStore()
const showToast = inject('showToast')
localStorage.removeItem('exam_admin_test')
const form = ref({ uid: '', password: '', nickname: '' })
const showPassword = ref(false)
const needNickname = ref(false)
const submitting = ref(false)
const progressVisible = ref(false)
const progressComplete = ref(false)
const errorMessage = ref('')
let progressTimer = null

onMounted(() => {
  const uid = new URLSearchParams(location.search).get('uid')
  if (uid) form.value.uid = uid
})
async function handleSubmit() {
  const uid = form.value.uid.trim()
  const password = form.value.password
  if (!uid || !password) { errorMessage.value = '请输入 UID 和密码'; return }
  if (submitting.value) return
  clearTimeout(progressTimer)
  submitting.value = true
  progressVisible.value = true
  progressComplete.value = false
  errorMessage.value = ''
  try {
    const response = await fetch('/api/learn/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ uid, password, nickname: form.value.nickname.trim() }) })
    const data = await response.json()
    if (response.status === 422 && data.need_nickname) { needNickname.value = true; errorMessage.value = '首次登录请补充昵称'; return }
    if (!response.ok || !data.ok) { errorMessage.value = data.msg || '登录失败，请检查 UID 和密码'; return }
    const name = data.nickname || form.value.nickname.trim()
    store.setUserInfo(name, data.uid || uid)
    localStorage.setItem('learn_user', JSON.stringify({ name, uid: data.uid || uid, role: data.role || 'new' }))
    router.push('/home')
  } catch (error) {
    errorMessage.value = '网络连接失败，请稍后重试'
    showToast('网络连接失败，请稍后重试', 'error')
  } finally {
    submitting.value = false
    progressComplete.value = true
    progressTimer = setTimeout(() => { progressVisible.value = false }, 350)
  }
}
</script>

<style scoped>
.login-screen { --bg: #f6f3ed; --surface: #fffdf9; --text: #2f2118; --muted: #57493f; --brand: #64300f; --line: #e4dcd0; --gold: #e8a93c; position: relative; min-height: 100vh; padding: 28px clamp(24px,6vw,90px) 20px; overflow: hidden; background: radial-gradient(circle at 20% 15%,#fff9e9 0,transparent 38%),radial-gradient(circle at 82% 76%,#eee0d0 0,transparent 40%),var(--bg); color: var(--text); font-family: -apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif; }
.login-screen * { box-sizing: border-box; }
.login-progress { position: fixed; z-index: 20; top: 0; left: 0; right: 0; height: 3px; overflow: hidden; background: rgba(232,169,60,.14); }
.login-progress i { display: block; width: 34%; height: 100%; background: linear-gradient(90deg,var(--brand),var(--gold),#f7d78e); animation: login-loading 1s cubic-bezier(.45,0,.55,1) infinite; }
.login-progress.complete i { width: 100%; animation: none; transition: width .22s ease; }
@keyframes login-loading { from { transform: translateX(-110%); } to { transform: translateX(310%); } }
.login-aurora { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
.login-aurora i { position: absolute; display: block; width: 460px; height: 460px; border-radius: 50%; filter: blur(55px); opacity: .3; animation: aurora-drift 13s ease-in-out infinite alternate; }
.login-aurora i:nth-child(1) { left: -140px; top: -180px; background: #f2c66f; }
.login-aurora i:nth-child(2) { right: -120px; bottom: -190px; background: #dba7bc; animation-delay: -5s; }
.login-aurora i:nth-child(3) { left: 45%; top: 30%; width: 300px; height: 300px; background: #c3b6dc; animation-delay: -8s; }
@keyframes aurora-drift { from { transform: translate(0,0) rotate(-8deg) scale(.9); } to { transform: translate(50px,-35px) rotate(15deg) scale(1.12); } }
.login-brand { position: relative; z-index: 2; display: flex; align-items: center; gap: 12px; font-weight: 800; animation: login-fade-down .55s ease-out both; }
.login-brand img { width: 42px; height: 42px; border-radius: 13px; box-shadow: 0 8px 24px rgba(139,78,36,.2); }
.login-layout { position: relative; z-index: 2; display: grid; grid-template-columns: 1.25fr .75fr; align-items: center; gap: 8vw; max-width: 1100px; min-height: calc(100vh - 180px); margin: auto; }
.login-kicker { display: inline-flex; margin-bottom: 18px; color: var(--brand); align-items: center; gap: 7px; font-size: 12px; font-weight: 700; }
.login-kicker svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.8; }
.login-story h1 { margin: 0 0 22px; font-size: clamp(38px,5vw,62px); line-height: 1.25; letter-spacing: -.04em; }
.login-story h1 span { display: block; animation: title-reveal .7s cubic-bezier(.16,.8,.24,1) both; }
.login-story h1 span:nth-child(2) { animation-delay: .1s; }
.login-story > p { max-width: 520px; margin: 0; color: var(--muted); font-size: 16px; line-height: 1.8; }
.story-points { display: flex; flex-wrap: wrap; gap: 14px 22px; margin-top: 30px; }
.story-points span { display: flex; color: var(--brand); align-items: center; gap: 7px; font-size: 12px; }
.story-points svg { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 1.8; }
@keyframes title-reveal { from { opacity: 0; transform: translateY(24px); } to { opacity: 1; transform: none; } }
@keyframes login-fade-down { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; transform: none; } }
.login-card { position: relative; padding: 34px; overflow: hidden; border: 1px solid rgba(180,140,90,.28); border-radius: 25px; background: var(--surface); box-shadow: 0 20px 55px rgba(60,42,26,.12); animation: login-card-in .55s .12s ease-out both; transition: box-shadow .25s; }
.login-card::after { content: ''; position: absolute; top: 0; left: 12%; width: 55%; height: 1px; background: linear-gradient(90deg,transparent,#e8b85d,transparent); }
.login-card:hover { box-shadow: 0 24px 60px rgba(77,49,26,.15); }
.login-card h2 { margin: 0 0 8px; font-size: 28px; }
.login-card > p:not(.login-error) { margin: 0 0 24px; color: var(--muted); font-size: 12px; }
@keyframes login-card-in { from { opacity: 0; translate: 0 20px; } to { opacity: 1; translate: 0 0; } }
.login-field { position: relative; margin: 15px 0 5px; }
.login-field input { width: 100%; height: 54px; padding: 0 14px; border: 1px solid var(--line); border-radius: 12px; outline: none; background: #fff; color: var(--text); font: inherit; font-size: 16px; caret-color: var(--brand); transition: border-color .2s,box-shadow .2s,background .2s; }
.login-field label { position: absolute; top: 50%; left: 12px; padding: 0 5px; background: #fff; color: var(--muted); font-size: 13px; pointer-events: none; transform: translateY(-50%); transition: top .18s,font-size .18s,color .18s; }
.login-field:focus-within label, .login-field.is-filled label { top: 0; color: var(--brand); font-size: 11px; }
.login-field input:focus { border-color: #c89343; background: #fffdf8; box-shadow: 0 0 0 4px rgba(232,169,60,.12); }
.password-field input { padding-right: 54px; }
.password-toggle { position: absolute; top: 5px; right: 4px; display: grid; width: 44px; height: 44px; padding: 0; border: 0; border-radius: 10px; background: transparent; color: var(--muted); place-items: center; }
.password-toggle:hover, .password-toggle[aria-pressed="true"] { background: #f1e7d8; color: var(--brand); }
.password-toggle svg { width: 19px; height: 19px; fill: none; stroke: currentColor; stroke-width: 1.8; }
.login-error { margin: 10px 0 0; padding: 10px 12px; border: 1px solid #e5b8b2; border-radius: 9px; background: #f7e5e1; color: #9e352c; font-size: 11px; line-height: 1.6; }
.login-card.has-error { border-color: rgba(181,74,66,.5); }
.login-submit { position: relative; display: flex; width: 100%; min-height: 48px; margin-top: 16px; padding: 0 18px; overflow: hidden; border: 1px solid var(--text); border-radius: 12px; background: var(--text); color: #fffaf2; align-items: center; justify-content: center; gap: 8px; font-size: 13px; font-weight: 800; transition: transform .18s,box-shadow .18s,background .18s; }
.login-submit::after { content: ''; position: absolute; top: -30%; bottom: -30%; left: -45%; width: 32%; background: linear-gradient(90deg,transparent,rgba(255,255,255,.24),transparent); transform: skewX(-20deg); transition: left .55s ease; }
.login-submit:hover:not(:disabled) { background: #4b3322; box-shadow: 0 8px 20px rgba(47,33,24,.18); transform: translateY(-2px); }
.login-submit:hover::after { left: 120%; }
.login-submit:active:not(:disabled) { transform: scale(.98); }
.login-submit:disabled { cursor: wait; opacity: .65; }
.login-submit svg { width: 19px; height: 19px; fill: none; stroke: currentColor; stroke-width: 1.8; transition: transform .2s; }
.login-submit:hover svg { transform: translateX(4px); }
.login-tip { display: block; margin-top: 13px; color: var(--muted); font-size: 10px; text-align: center; }
.login-credit { position: relative; z-index: 2; margin: 0; color: var(--muted); font-size: 10px; text-align: center; }
.login-screen button:focus-visible, .login-screen input:focus-visible { outline: 3px solid rgba(232,169,60,.55); outline-offset: 3px; }
.login-screen ::selection { background: #f9e8bd; color: var(--text); }
@media (max-width: 760px) { .login-screen { padding: 22px; } .login-layout { grid-template-columns: 1fr; gap: 30px; min-height: auto; margin: 45px 0 25px; } .login-story h1 { font-size: 36px; } .login-story > p { font-size: 13px; } .story-points { display: grid; gap: 10px; margin-top: 20px; } .login-card { padding: 25px 20px; } .login-aurora i { width: 320px; height: 320px; opacity: .23; } }
@media (max-width: 360px) { .login-screen { padding: 18px; } .login-layout { margin-top: 34px; } .login-story h1 { font-size: 32px; } }
@media (prefers-reduced-motion: reduce) { .login-screen *, .login-screen *::before, .login-screen *::after { animation: none !important; transition: none !important; } .login-progress i { width: 100%; } }
</style>
