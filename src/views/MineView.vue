<template>
  <div class="portal-page mine-page">
    <AppHeader />
    <section class="mine-profile">
      <div class="mine-profile-user"><img src="/logo.png" alt="点点开黑头像"><div><h1>{{ userName || '同学' }}</h1><p>UID {{ uid }} · 个人成长档案</p></div></div>
    </section>

    <section class="portal-section" aria-labelledby="qualification-title"><div class="portal-section-head"><h2 id="qualification-title">资质进度</h2><small>每一步都有明确下一步</small></div></section>
    <div v-if="loading" class="portal-empty">正在读取资质与课程状态…</div>
    <div v-else class="qualification-list">
      <article v-for="pkg in applyPackages" :key="pkg.key" class="qualification-item">
        <div class="qualification-head"><strong>{{ pkg.name }}</strong><button type="button" :disabled="!pkg.canApply" :class="{ 'can-apply': pkg.canApply }" @click="applyFor(pkg)">{{ pkg.btnText }}</button></div>
        <div class="mini-steps">
          <span v-for="(step, index) in pkg.steps" :key="step.label" class="mini-step" :class="{ done: step.done, active: step.active }"><i><CheckCircleIcon v-if="step.done" :size="13" aria-hidden="true" /><template v-else>{{ index + 1 }}</template></i>{{ step.label }}</span>
        </div>
        <p v-if="pkg.app?.status === 'rejected'" class="qualification-note rejected">已驳回：{{ pkg.app.reason || '未填写原因' }}，可重新申请。</p>
        <p v-else-if="pkg.app?.status === 'pending'" class="qualification-note">申请已提交（{{ pkg.app.created_at }}），等待管理员审核。</p>
      </article>
      <div v-if="!applyPackages.length" class="qualification-empty">暂未配置资质课包。</div>
    </div>

    <section class="portal-section" aria-labelledby="learning-record-title"><div class="portal-section-head"><h2 id="learning-record-title">学习记录</h2><small>根据当前账号数据汇总</small></div></section>
    <div class="learning-stats"><div><strong>{{ completedCount }} 门</strong><small>完成课程</small></div><div><strong>{{ results?.length || 0 }} 次</strong><small>考试记录</small></div><div><strong>{{ activatedCount }} 项</strong><small>已激活资质</small></div></div>
    <div v-if="results === null" class="portal-empty">正在读取成绩…</div>
    <div v-else-if="!results.length" class="portal-empty">完成考试后，成绩会显示在这里。</div>
    <template v-else>
      <div class="result-list">
        <button v-for="result in visibleResults" :key="result.id" type="button" class="result-row" @click="showQueryDetail(result)">
          <span><strong>{{ result.exam_name || '未知试卷' }}</strong><small>{{ formatTime(result.created_at) }}</small></span><span class="result-score" :class="result.percentage >= 60 ? 'passed' : 'failed'">{{ result.percentage }} 分</span><span class="result-arrow">→</span>
        </button>
      </div>
      <button v-if="results.length > 3" type="button" class="result-toggle" :aria-expanded="showAllResults" @click="showAllResults = !showAllResults">{{ showAllResults ? '收起考试记录' : `展开其余 ${results.length - 3} 次考试` }}<svg viewBox="0 0 24 24" :class="{ open: showAllResults }"><path d="m6 9 6 6 6-6"/></svg></button>
    </template>

    <section class="portal-section" aria-labelledby="binding-title"><div class="portal-section-head"><h2 id="binding-title">我的绑定</h2><small>{{ trainerActivated ? '培训师资质已激活' : '资质激活后开放' }}</small></div></section>
    <div class="binding-preview"><div><strong>培训师带教与名额</strong><p>{{ trainerActivated ? '进入绑定工作台，查看妹妹、名额与奖励。' : '完成培训师资质后，在这里查看妹妹、名额与奖励。' }}</p></div><button type="button" class="portal-secondary" :disabled="!trainerActivated" @click="goBinding">{{ trainerActivated ? '进入 →' : '未激活' }}</button></div>

    <section class="portal-section" aria-labelledby="service-title"><div class="portal-section-head"><h2 id="service-title">账号与服务</h2><small>规则、支持与账号</small></div></section>
    <div class="service-menu"><button type="button" @click="showHelp = true"><span><BookOpenIcon :size="19" aria-hidden="true" />平台规则与帮助</span><span>→</span></button><button type="button" @click="showContact = true"><span><UserIcon :size="19" aria-hidden="true" />联系管理员</span><span>→</span></button></div>
    <div class="service-menu"><button type="button" class="account-danger" @click="logout"><span><LogoutIcon :size="19" aria-hidden="true" />退出登录</span><span>→</span></button></div>

    <Teleport to="body">
      <Transition name="portal-fade">
        <div v-if="showHelp" class="portal-modal-mask" @click.self="showHelp = false">
          <section class="portal-modal" role="dialog" aria-modal="true" aria-labelledby="mine-help-title">
            <button type="button" class="portal-modal-close" aria-label="关闭帮助" @click="showHelp = false"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
            <h2 id="mine-help-title">平台规则与帮助</h2>
            <div class="help-copy"><p><strong>学习与考试</strong>必修课达到学习要求后解锁考试；培训师课包按章节逐一完成。</p><p><strong>资质申请</strong>考试通过后可提交申请，审核进度会在本页实时显示。</p><p><strong>成绩复盘</strong>点击任意成绩记录，可以查看得分、正确答案与解析。</p></div>
          </section>
        </div>
      </Transition>
    </Teleport>
    <Teleport to="body">
      <Transition name="portal-fade">
        <div v-if="showContact" class="portal-modal-mask" @click.self="showContact = false">
          <section class="portal-modal" role="dialog" aria-modal="true" aria-labelledby="contact-title">
            <button type="button" class="portal-modal-close" aria-label="关闭联系方式" @click="showContact = false"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
            <h2 id="contact-title">联系管理员</h2><p class="contact-tip">请带上你的 UID 和问题截图。</p>
            <div class="portal-qr"><figure><img src="/wutong.png" alt="梧桐联系二维码"><figcaption>联系梧桐</figcaption></figure><figure><img src="/ludeng.png" alt="卢登联系二维码"><figcaption>联系卢登</figcaption></figure></div>
            <p class="portal-design-credit">design by Ludeng</p>
          </section>
        </div>
      </Transition>
    </Teleport>

    <ResultDetail :result="queryDetailResult" @close="queryDetailResult = null" />
    <BottomNav active="mine" :uid="uid" />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, inject } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { BookOpenIcon, UserIcon, LogoutIcon, CheckCircleIcon } from 'naive-icons-vue'
import { useExamStore } from '../stores/exam.js'
import AppHeader from '../components/AppHeader.vue'
import BottomNav from '../components/BottomNav.vue'
import ResultDetail from '../components/ResultDetail.vue'

const router = useRouter()
const route = useRoute()
const store = useExamStore()
const showToast = inject('showToast')
const uid = ref('')
const userName = ref('')
const applyPackages = ref([])
const results = ref(null)
const queryDetailResult = ref(null)
const loading = ref(true)
const showHelp = ref(false)
const showContact = ref(false)
const accountRole = ref('')
const showAllResults = ref(false)
const visibleResults = computed(() => showAllResults.value ? (results.value || []) : (results.value || []).slice(0, 3))
const completedCount = computed(() => applyPackages.value.reduce((sum, pkg) => sum + (pkg.completed || 0), 0))
const activatedCount = computed(() => applyPackages.value.filter(pkg => pkg.app?.status === 'approved').length)
const trainerActivated = computed(() => accountRole.value === 'trainer' || applyPackages.value.some(pkg => pkg.key === 'trainer' && pkg.app?.status === 'approved'))

async function loadAll() {
  loading.value = true
  try {
    const [homeResponse, statusResponse, resultsResponse] = await Promise.all([
      fetch(`/api/learn/home?uid=${encodeURIComponent(uid.value)}`).then(response => response.json()),
      fetch(`/api/apply/status?uid=${encodeURIComponent(uid.value)}`).then(response => response.json()),
      fetch(`/api/results/by-uid?uid=${encodeURIComponent(uid.value)}`).then(response => response.json()),
    ])
    const packages = homeResponse.success ? homeResponse.data.packages : []
    const applications = statusResponse.success ? statusResponse.data : {}
    results.value = resultsResponse.success ? resultsResponse.data : []
    applyPackages.value = packages.map(pkg => {
      const examStatus = pkg.exam_status || {}
      const passed = examStatus.status === 'passed'
      const app = applications[pkg.key] || null
      const activated = app?.status === 'approved'
      let btnText = '申请资质'
      let canApply = false
      if (activated) btnText = '已激活'
      else if (app?.status === 'pending') btnText = '审核中'
      else if (passed) { canApply = true; btnText = app?.status === 'rejected' ? '重新申请' : '申请资质' }
      const steps = [
        { label: `课程 ${pkg.completed_courses}/${pkg.total_courses}`, done: pkg.all_completed, active: !pkg.all_completed },
        { label: passed ? `考试 ${examStatus.percentage}分` : '考试', done: passed, active: pkg.all_completed && !passed },
        { label: activated ? '已通过' : app?.status === 'pending' ? '审核中' : '申请', done: Boolean(app && (app.status === 'pending' || activated)), active: passed && !app },
        { label: '激活', done: activated, active: false },
      ]
      return { key: pkg.key, name: pkg.name, app, canApply, btnText, steps, completed: pkg.completed_courses }
    })
  } catch (error) { showToast('数据读取失败，请稍后重试', 'error') } finally { loading.value = false }
}
async function applyFor(pkg) {
  if (!pkg.canApply || !confirm(`确认申请「${pkg.name}」资质？管理员审核通过后即激活`)) return
  try {
    const response = await fetch('/api/apply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ uid: uid.value, nickname: userName.value, package_key: pkg.key }) })
    const data = await response.json()
    if (data.success) { showToast('申请已提交，请等待审核', 'success'); loadAll() }
    else showToast(data.error || '申请失败', 'error')
  } catch (error) { showToast('网络错误，请稍后重试', 'error') }
}
async function showQueryDetail(result) {
  try {
    const response = await fetch(`/api/results/${result.id}`)
    const data = await response.json()
    queryDetailResult.value = data.success ? data.data : result
  } catch (error) { queryDetailResult.value = result }
}
function formatTime(value) {
  if (!value) return ''
  const date = new Date(value)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}
function goBinding() { if (trainerActivated.value) router.push('/binding') }
function logout() {
  localStorage.removeItem('learn_user')
  store.setUserInfo('', '')
  router.push('/')
}
onMounted(() => {
  let name = store.userName
  let id = store.userPhone
  try { accountRole.value = JSON.parse(localStorage.getItem('learn_user') || 'null')?.role || '' } catch (error) { accountRole.value = '' }
  if (route.query.uid) {
    id = String(route.query.uid)
    if (route.query.nickname) name = String(route.query.nickname)
    store.setUserInfo(name, id)
    localStorage.setItem('learn_user', JSON.stringify({ name, uid: id }))
  }
  if (!id) {
    try {
      const saved = JSON.parse(localStorage.getItem('learn_user') || 'null')
      if (saved?.uid) { name = saved.name; id = saved.uid; store.setUserInfo(name, id) }
    } catch (error) { /* 使用登录入口兜底 */ }
  }
  if (!id) { router.push('/'); return }
  userName.value = name
  uid.value = id
  loadAll()
})
</script>

<style scoped>
.mine-profile { margin: 12px 16px 24px; padding: 22px; border-radius: 20px; background: #2f2118; color: #fff9ed; box-shadow: 0 16px 36px rgba(47,33,24,.14); }
.mine-profile-user { display: flex; align-items: center; gap: 14px; }
.mine-profile-user img { width: 58px; height: 58px; border-radius: 16px; }
.mine-profile-user h1 { margin: 0 0 4px; font-size: 24px; }
.mine-profile-user p { margin: 0; color: #d8cabe; font-size: 12px; }
.qualification-list { margin: 0 16px 24px; padding: 4px 18px; border: 1px solid var(--portal-border); border-radius: 16px; background: var(--portal-surface); }
.qualification-item { padding: 16px 0; border-bottom: 1px solid var(--portal-border); }
.qualification-item:last-child { border-bottom: 0; }
.qualification-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.qualification-head strong { font-size: 14px; }
.qualification-head button { min-height: 36px; padding: 0; border: 0; background: transparent; color: var(--portal-muted); font-size: 11px; font-weight: 800; }
.qualification-head button.can-apply { min-height: 34px; padding: 0 11px; border-radius: 10px; background: var(--portal-primary); color: #fffaf2; }
.mini-steps { display: grid; grid-template-columns: repeat(4,1fr); gap: 4px; margin-top: 14px; }
.mini-step { color: var(--portal-muted); font-size: 10px; text-align: center; }
.mini-step i { display: grid; width: 24px; height: 24px; margin: 0 auto 5px; border-radius: 50%; background: #f0ebe2; color: var(--portal-muted); place-items: center; font-style: normal; font-size: 10px; font-weight: 800; }
.mini-step.done { color: #20543d; }
.mini-step.done i { background: #e0eee5; color: #20543d; }
.mini-step.active { color: var(--portal-primary); font-weight: 800; }
.mini-step.active i { background: #f9e8bd; color: var(--portal-primary); }
.qualification-note { margin: 12px 0 0; color: var(--portal-muted); font-size: 10px; line-height: 1.6; }
.qualification-note.rejected { color: #b54a42; }
.qualification-empty { padding: 24px 0; color: var(--portal-muted); text-align: center; }
.learning-stats { display: grid; grid-template-columns: repeat(3,1fr); margin: 0 16px 18px; padding: 14px 0; border-top: 1px solid var(--portal-border); border-bottom: 1px solid var(--portal-border); text-align: center; }
.learning-stats strong { display: block; font-size: 18px; font-variant-numeric: tabular-nums; }
.learning-stats small { display: block; margin-top: 3px; color: var(--portal-muted); font-size: 10px; }
.result-list { margin: 0 16px 24px; padding: 4px 18px; border: 1px solid var(--portal-border); border-radius: 16px; background: var(--portal-surface); }
.result-row { display: grid; grid-template-columns: minmax(0,1fr) auto auto; gap: 12px; width: 100%; padding: 14px 0; border: 0; border-bottom: 1px solid var(--portal-border); background: transparent; color: var(--portal-text); align-items: center; text-align: left; }
.result-row:last-child { border-bottom: 0; }
.result-row strong { display: block; font-size: 13px; }
.result-row small { display: block; margin-top: 4px; color: var(--portal-muted); font-size: 10px; }
.result-score { font-size: 15px; font-weight: 800; white-space: nowrap; }
.result-arrow { color: var(--portal-muted); }
.binding-preview { display: flex; margin: 0 16px 26px; padding: 17px; border: 1px solid var(--portal-border); border-radius: 15px; background: #f0ebe2; align-items: center; justify-content: space-between; gap: 14px; }
.binding-preview strong { display: block; font-size: 13px; }
.binding-preview p { margin: 4px 0 0; color: var(--portal-muted); font-size: 10px; line-height: 1.5; }
.binding-preview button { flex-shrink: 0; min-height: 36px; padding: 0 11px; font-size: 11px; }
.service-menu { margin: 0 16px 16px; overflow: hidden; border: 1px solid var(--portal-border); border-radius: 16px; background: var(--portal-surface); }
.service-menu button { display: flex; width: 100%; min-height: 60px; padding: 0 16px; border: 0; border-bottom: 1px solid var(--portal-border); background: transparent; color: var(--portal-text); align-items: center; justify-content: space-between; text-align: left; }
.service-menu button:last-child { border-bottom: 0; }
.service-menu button > span:first-child { display: flex; align-items: center; gap: 10px; }
.service-menu .account-danger { color: #b54a42; }
.help-copy p { margin: 0 0 15px; color: var(--portal-muted); font-size: 13px; line-height: 1.8; }
.help-copy strong { display: block; color: var(--portal-text); }
.contact-tip { color: var(--portal-muted); font-size: 12px; }
.passed { color: #20543d; }
.failed { color: #b54a42; }
.result-toggle { display: flex; min-height: 44px; margin: -8px auto 14px; padding: 0 14px; border: 1px solid var(--portal-border); border-radius: 11px; background: var(--portal-surface); color: var(--portal-primary); align-items: center; gap: 7px; font-size: 11px; font-weight: 800; }
.result-toggle:hover { border-color: #d6c3a5; background: #fffaf0; }
.result-toggle svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.8; transition: transform .2s; }
.result-toggle svg.open { transform: rotate(180deg); }
@media (min-width: 900px) {
  .qualification-list { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 0 24px; }
  .result-list { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 0 24px; }
  .result-row:nth-last-child(2):nth-child(odd) { border-bottom: 0; }
}
</style>
