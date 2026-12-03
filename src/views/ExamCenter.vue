<template>
  <div class="mag-page">
    <header class="mag-topbar">
      <div class="mag-shell mag-topbar-inner">
        <div class="mag-brand"><img src="/logo.png" alt="点点开黑" class="mag-logo"><span>点点开黑</span></div>
        <div class="mag-user"><span>{{ userName || '学员' }}</span><small>UID {{ uid || '-' }}</small></div>
      </div>
    </header>

    <main class="mag-shell exam-center-main">
      <header class="exam-masthead">
        <p>学习成果检验</p>
        <h1 class="mag-serif">考试中心</h1>
        <span>选择科目，完成考试后查看每题明细。</span>
      </header>

      <nav class="exam-tabs" aria-label="考试中心栏目">
        <button type="button" :class="{ on: activeTab === 'subjects' }" :aria-current="activeTab === 'subjects' ? 'page' : undefined" @click="switchTab('subjects')">考试科目</button>
        <button type="button" :class="{ on: activeTab === 'grades' }" :aria-current="activeTab === 'grades' ? 'page' : undefined" @click="switchTab('grades')">我的成绩</button>
      </nav>

      <Transition name="tab-swap" mode="out-in">
        <div v-if="activeTab === 'subjects'" key="subjects">
          <div v-if="loading" class="exam-notice">正在整理考试科目…</div>
          <div v-else class="exam-issues">
            <section v-for="pkg in packages" :key="pkg.id" class="exam-issue" :class="[`exam-${pkg.key}`, { 'has-chapters': pkg.chapter_mode }]">
              <img :src="pkg.key === 'sister' ? '/img/pkg-sister-cutout.png' : '/img/pkg-trainer-cutout.png'" :alt="`${pkg.name}封面人物`" class="exam-figure">
              <div class="exam-issue-copy">
                <p class="exam-kicker">{{ pkg.name }} · {{ pkg.chapter_mode ? '逐章学习，逐章检验' : '资格检验' }}</p>
                <h2 class="mag-serif">{{ pkg.exam_status.exam_name || pkg.name + '考试' }}</h2>
                <p class="exam-rule">{{ pkg.chapter_mode ? `每章独立小考 · 60 分及格 · 挂科冷却 ${pkg.cooldown_days} 天` : `60 分及格 · 一次机会 · 挂科冷却 ${pkg.cooldown_days} 天` }}</p>

                <div v-if="pkg.chapter_mode" class="chapter-exam-list">
                  <div v-for="chapter in requiredChapters(pkg)" :key="chapter.id" class="chapter-exam-row" :class="{ locked: !chapter.unlocked, passed: chapter.passed }">
                    <div class="chapter-exam-copy">
                      <strong>{{ chapter.title }}</strong>
                      <small>{{ chapterExamStatus(chapter) }}</small>
                    </div>
                    <button v-if="chapter.exam_status.status === 'ready'" type="button" class="chapter-start" @click="startChapterExam(chapter)" :disabled="startingExam" :aria-label="`参加${chapter.title}考试`">
                      {{ startingExam ? '进入中…' : '本章小考' }}
                    </button>
                    <button v-else type="button" class="chapter-wait" disabled>{{ chapterExamAction(chapter) }}</button>
                  </div>
                </div>

                <div v-else class="exam-status">
                  <div v-if="pkg.exam_status.status === 'passed'" class="exam-passed">
                    <div><strong>已通过</strong><span>{{ pkg.exam_status.total_score }}/{{ pkg.exam_status.max_score }} 分</span></div>
                    <b>{{ pkg.exam_status.percentage }}<small>分</small></b>
                  </div>
                  <div v-else-if="pkg.exam_status.status === 'cooldown'" class="exam-cooldown">
                    <strong>上次未及格（{{ pkg.exam_status.last_percentage }}分）</strong>
                    <span>冷却剩余 {{ cooldownText(pkg) }}</span>
                  </div>
                  <button v-else-if="pkg.exam_status.status === 'ready'" type="button" class="exam-start" @click="startExam(pkg)" :disabled="startingExam">
                    {{ startingExam ? '正在进入…' : '开始考试' }}
                  </button>
                  <button v-else type="button" class="exam-locked" disabled>
                    {{ pkg.chain_locked ? '需先通过姐妹团考试' : pkg.exam_status.status === 'no_exam' ? '考试未配置，请联系管理员' : `完成全部必修课后解锁（还差 ${pkg.exam_status.remaining_courses} 门）` }}
                  </button>
                </div>
              </div>
            </section>

            <aside class="grades-guide">
              <p>考完出分后，可在「我的成绩」查看每题明细。</p>
              <button type="button" @click="switchTab('grades')">查看我的成绩 <span>→</span></button>
            </aside>
          </div>
        </div>

        <div v-else key="grades" class="grades-section">
          <div v-if="results === null" class="exam-notice">正在读取成绩…</div>
          <div v-else-if="results.length === 0" class="exam-notice empty-grades">
            <BookOpenIcon :size="38" aria-hidden="true" />
            <h2 class="mag-serif">还没有考试记录</h2>
            <p>去「考试科目」参加你的第一场考试。</p>
            <button type="button" class="mag-primary" @click="switchTab('subjects')">去考试科目</button>
          </div>
          <div v-else>
            <div class="grades-heading"><h2 class="mag-serif">成绩档案</h2><span>{{ results.length }} 次考试</span></div>
            <button v-for="r in results" :key="r.id" type="button" class="result-row" @click="showQueryDetail(r)">
              <span class="result-copy"><strong>{{ r.exam_name || '未知试卷' }}</strong><small>{{ formatTime(r.created_at) }}</small></span>
              <span class="result-score" :class="r.percentage >= 60 ? 'passed' : 'failed'">{{ r.percentage }}<small>分</small></span>
              <span class="result-state" :class="r.percentage >= 60 ? 'passed' : 'failed'">{{ r.percentage >= 60 ? '及格' : '未及格' }}</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>
            </button>
            <p class="grades-hint">点击记录可查看每题明细</p>
          </div>
        </div>
      </Transition>
    </main>

    <Transition name="fade-scale">
      <div v-if="queryDetailResult" class="detail-overlay" @click.self="queryDetailResult = null">
        <div class="detail-modal" role="dialog" aria-modal="true" aria-labelledby="detail-title">
          <div class="detail-heading">
            <h3 id="detail-title" class="mag-serif">答题明细</h3>
            <button type="button" class="detail-close" @click="queryDetailResult = null" aria-label="关闭答题明细">×</button>
          </div>
          <div class="detail-summary">
            <span><small>试卷</small><strong>{{ queryDetailResult.exam_name || '未知试卷' }}</strong></span>
            <span><small>得分</small><strong :class="queryDetailResult.percentage >= 60 ? 'passed' : 'failed'">{{ queryDetailResult.total_score }} / {{ queryDetailResult.max_score }}</strong></span>
            <span><small>正确率</small><strong>{{ queryDetailResult.percentage }}%</strong></span>
            <span><small>时间</small><strong>{{ formatTime(queryDetailResult.created_at) }}</strong></span>
          </div>
          <div v-if="queryDetailResult.details && queryDetailResult.details.length > 0" class="answer-list">
            <article v-for="(d, idx) in queryDetailResult.details" :key="idx" class="answer-item" :class="d.is_correct ? 'correct' : 'wrong'">
              <div class="answer-title"><h4>{{ idx + 1 }}. {{ d.title || '题目 ' + d.q_id }}</h4><span>{{ d.is_correct ? '正确' : '错误' }}</span></div>
              <dl>
                <div><dt>你的答案</dt><dd :class="d.is_correct ? 'passed' : 'failed'">{{ formatAnswerDisplay(d.user_answer) || '(未作答)' }}</dd></div>
                <div><dt>正确答案</dt><dd class="passed">{{ formatAnswerDisplay(d.correct_answer) || '-' }}</dd></div>
                <div v-if="d.key_points"><dt>解析</dt><dd>{{ d.key_points }}</dd></div>
                <div v-if="d.feedback"><dt>反馈</dt><dd>{{ d.feedback }}</dd></div>
              </dl>
            </article>
          </div>
          <div v-else class="exam-notice">暂无答题明细</div>
        </div>
      </div>
    </Transition>

    <BottomNav active="exam" :uid="uid" />
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, inject } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useExamStore } from '../stores/exam.js'
import { BookOpenIcon } from 'naive-icons-vue'
import BottomNav from '../components/BottomNav.vue'

const route = useRoute()
const router = useRouter()
const store = useExamStore()
const showToast = inject('showToast')

const uid = ref('')
const userName = ref('')
const loading = ref(true)
const packages = ref([])
const startingExam = ref(false)
const now = ref(Date.now())
let clockTimer = null
let loadedAt = Date.now()

const activeTab = ref('subjects')
const results = ref(null)
const queryDetailResult = ref(null)

function switchTab(tab) {
  activeTab.value = tab
  if (tab === 'grades') loadResults()
}

async function loadResults() {
  if (results.value !== null) return
  try {
    const res = await fetch(`/api/results/by-uid?uid=${encodeURIComponent(uid.value)}`)
    const data = await res.json()
    results.value = data.success ? (data.data || []) : []
  } catch (e) {
    results.value = []
  }
}

async function showQueryDetail(result) {
  try {
    const res = await fetch(`/api/results/${result.id}`)
    const data = await res.json()
    queryDetailResult.value = data.success ? data.data : result
  } catch (err) {
    queryDetailResult.value = result
  }
}

function formatAnswerDisplay(ans) {
  if (typeof ans === 'object' && ans !== null) {
    return Object.entries(ans).map(([k, v]) => `空${k}:${v}`).join(' ')
  }
  return String(ans)
}

function formatTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function cooldownText(pkg) {
  if (pkg.exam_status.status !== 'cooldown') return ''
  const remain = Math.max(0, pkg.exam_status.remaining_seconds - Math.floor((now.value - loadedAt) / 1000))
  const d = Math.floor(remain / 86400)
  const h = Math.floor((remain % 86400) / 3600)
  const m = Math.floor((remain % 3600) / 60)
  if (d > 0) return `${d}天${h}时`
  if (h > 0) return `${h}时${m}分`
  return `${m}分`
}

function requiredChapters(pkg) {
  return (pkg.chapters || []).filter(ch => ch.category === 'required')
}

function chapterExamStatus(chapter) {
  if (!chapter.unlocked) return '上一章通过后开放'
  if (chapter.passed) return `已通过 ${chapter.latest_percentage}分`
  if (chapter.exam_status.status === 'ready') return '可以参加本章考试'
  if (chapter.exam_status.status === 'cooldown') return '重考冷却中'
  return `课程 ${chapter.completed_courses}/${chapter.course_count}`
}

function chapterExamAction(chapter) {
  if (!chapter.unlocked) return '未解锁'
  if (chapter.passed) return `已通过 ${chapter.latest_percentage}分`
  const status = chapter.exam_status.status
  if (status === 'cooldown') return '冷却中'
  if (status === 'no_exam') return '未配置考试'
  if (status === 'no_courses') return '未配置课程'
  return `还差 ${chapter.exam_status.remaining_courses || 0} 门`
}

async function startChapterExam(chapter) {
  if (!chapter.exam_config_id) return
  startingExam.value = true
  try {
    store.setUserInfo(userName.value, uid.value)
    await store.fetchExamConfig(chapter.exam_config_id)
    if (store.loadError) {
      showToast(store.loadError, 'error')
      return
    }
    router.push('/exam')
  } finally {
    startingExam.value = false
  }
}

async function startExam(pkg) {
  const examConfigId = pkg.exam_status.exam_config_id || pkg.exam_config_id
  if (!examConfigId) return
  startingExam.value = true
  try {
    store.setUserInfo(userName.value, uid.value)
    await store.fetchExamConfig(examConfigId)
    if (store.loadError) {
      showToast(store.loadError, 'error')
      return
    }
    router.push('/exam')
  } finally {
    startingExam.value = false
  }
}

onMounted(async () => {
  let name = store.userName
  let id = store.userPhone
  if (route.query.uid) {
    id = String(route.query.uid)
    if (route.query.nickname) name = String(route.query.nickname)
    store.setUserInfo(name, id)
    try { localStorage.setItem('learn_user', JSON.stringify({ name, uid: id })) } catch (e) { /* ignore */ }
  }
  if (!id) {
    try {
      const saved = JSON.parse(localStorage.getItem('learn_user') || 'null')
      if (saved && saved.uid) {
        name = saved.name
        id = saved.uid
        store.setUserInfo(name, id)
      }
    } catch (e) { /* ignore */ }
  }
  if (!id) {
    showToast('请先填写昵称和UID', 'warning')
    router.push('/')
    return
  }
  userName.value = name
  uid.value = id
  if (route.query.tab === 'grades') switchTab('grades')
  try {
    const res = await fetch(`/api/learn/home?uid=${encodeURIComponent(id)}`)
    const data = await res.json()
    if (data.success) {
      packages.value = data.data.packages || []
      loadedAt = Date.now()
      now.value = Date.now()
    }
  } catch (e) {
    showToast('网络错误，请稍后重试', 'error')
  } finally {
    loading.value = false
  }
  clockTimer = setInterval(() => { now.value = Date.now() }, 1000)
})

onUnmounted(() => {
  if (clockTimer) clearInterval(clockTimer)
})
</script>

<style scoped>
.exam-center-main { padding-top: 22px; padding-bottom: 110px; }
.exam-masthead { padding-bottom: 18px; border-bottom: 3px solid var(--mag-ink); }
.exam-masthead > p { margin: 0 0 6px; color: var(--mag-teal); font-size: 11px; font-weight: 800; }
.exam-masthead h1 { margin: 0; font-size: 34px; line-height: 1.2; font-weight: 900; letter-spacing: -.04em; }
.exam-masthead > span { display: block; margin-top: 8px; color: var(--mag-muted); font-size: 12px; }
.exam-tabs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); margin: 14px 0 24px; border-bottom: 2px solid var(--mag-ink); }
.exam-tabs button { min-height: 46px; border: 0; border-top: 1px solid var(--mag-line); background: transparent; color: var(--mag-ink); font-size: 13px; font-weight: 750; }
.exam-tabs button + button { border-left: 1px solid var(--mag-line); }
.exam-tabs button.on { background: var(--mag-ink); color: #fff; }
.exam-issues { display: grid; gap: 18px; }
.exam-issue { position: relative; min-height: 238px; overflow: hidden; border: 2px solid var(--mag-ink); background: var(--mag-lavender); }
.exam-issue.exam-sister { background: #E8E1D5; }
.exam-figure { position: absolute; right: 0; bottom: 0; height: 205px; max-width: 145px; object-fit: contain; object-position: right bottom; pointer-events: none; }
.exam-issue-copy { position: relative; z-index: 2; padding: 20px 140px 20px 18px; }
.exam-kicker { margin: 0 0 8px; font-size: 11px; font-weight: 800; }
.exam-issue h2 { margin: 0; font-size: 23px; line-height: 1.35; font-weight: 900; }
.exam-rule { margin: 8px 0 18px; font-size: 11px; line-height: 1.6; }
.exam-status { max-width: 100%; }
.exam-issue.has-chapters .exam-issue-copy { padding-right: 108px; }
.chapter-exam-list { border-bottom: 1px solid rgba(33,31,37,.28); }
.chapter-exam-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 11px 0; border-top: 1px solid rgba(33,31,37,.28); }
.chapter-exam-copy { flex: 1; min-width: 0; }
.chapter-exam-copy strong,
.chapter-exam-copy small { display: block; }
.chapter-exam-copy strong { font-size: 12px; line-height: 1.45; }
.chapter-exam-copy small { margin-top: 4px; color: #4B4653; font-size: 11px; line-height: 1.4; }
.chapter-exam-row.passed .chapter-exam-copy strong { color: #317454; }
.chapter-start,
.chapter-wait { flex-shrink: 0; min-height: 34px; padding: 5px 9px; border: 1px solid var(--mag-ink); border-radius: 0; font-size: 11px; font-weight: 750; }
.chapter-start { background: #F0CB55; color: var(--mag-ink); }
.chapter-wait { border-color: rgba(33,31,37,.4); background: rgba(255,255,255,.35); color: #625D67; }
.exam-start,
.exam-locked { width: 100%; min-height: 46px; padding: 8px 12px; border-radius: 0; font-size: 13px; font-weight: 800; line-height: 1.5; }
.exam-start { border: 2px solid var(--mag-ink); background: #F0CB55; color: var(--mag-ink); }
.exam-locked { border: 1px solid #8C8791; background: rgba(255,255,255,.58); color: #625D67; }
.exam-passed { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding-top: 12px; border-top: 2px solid var(--mag-ink); }
.exam-passed > div strong,
.exam-passed > div span { display: block; }
.exam-passed > div strong { color: #317454; font-size: 14px; }
.exam-passed > div span { margin-top: 4px; font-size: 11px; }
.exam-passed > b { color: #317454; font-size: 28px; font-variant-numeric: tabular-nums; }
.exam-passed > b small { margin-left: 2px; font-size: 12px; }
.exam-cooldown { padding-top: 12px; border-top: 2px solid var(--mag-ink); }
.exam-cooldown strong,
.exam-cooldown span { display: block; font-size: 12px; }
.exam-cooldown strong { color: #8A365D; }
.exam-cooldown span { margin-top: 5px; }
.grades-guide { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 13px 0; border-top: 1px solid var(--mag-line); border-bottom: 1px solid var(--mag-line); }
.grades-guide p { margin: 0; color: var(--mag-muted); font-size: 11px; }
.grades-guide button { flex-shrink: 0; border: 0; background: transparent; color: var(--mag-violet); font-size: 12px; font-weight: 800; }
.exam-notice { padding: 48px 20px; border: 2px solid var(--mag-ink); background: #fff; text-align: center; }
.empty-grades h2 { margin: 14px 0 6px; font-size: 25px; }
.empty-grades p { margin: 0 0 18px; color: var(--mag-muted); font-size: 12px; }
.grades-heading { display: flex; align-items: baseline; justify-content: space-between; padding-bottom: 10px; border-bottom: 3px solid var(--mag-ink); }
.grades-heading h2 { margin: 0; font-size: 28px; }
.grades-heading > span { color: var(--mag-muted); font-size: 11px; }
.result-row { display: grid; grid-template-columns: 1fr 58px 50px 18px; gap: 10px; align-items: center; width: 100%; min-height: 78px; padding: 12px 2px; border: 0; border-bottom: 1px solid var(--mag-line); background: transparent; color: var(--mag-ink); text-align: left; }
.result-row:hover { background: rgba(255,255,255,.55); }
.result-copy strong { display: block; font-size: 13px; line-height: 1.5; }
.result-copy small { display: block; margin-top: 4px; color: var(--mag-muted); font-size: 11px; }
.result-score { font-family: 'Songti SC', 'SimSun', serif; font-size: 23px; font-weight: 900; text-align: right; font-variant-numeric: tabular-nums; }
.result-score small { margin-left: 2px; font-size: 11px; }
.result-state { font-size: 11px; font-weight: 750; text-align: right; }
.passed { color: #317454; }
.failed { color: #8A365D; }
.result-row > svg { width: 18px; height: 18px; color: var(--mag-muted); }
.grades-hint { margin: 12px 0 0; color: var(--mag-muted); font-size: 11px; text-align: center; }

.detail-overlay { position: fixed; z-index: 100; inset: 0; display: flex; align-items: center; justify-content: center; padding: 20px; background: rgba(25,22,29,.62); }
.detail-modal { width: 100%; max-width: 700px; max-height: 85vh; overflow-y: auto; border: 2px solid var(--mag-ink); background: var(--mag-paper); padding: 22px; box-shadow: 8px 8px 0 rgba(0,0,0,.28); }
.detail-heading { display: flex; align-items: center; justify-content: space-between; margin-bottom: 18px; }
.detail-heading h3 { margin: 0; font-size: 26px; }
.detail-close { width: 36px; height: 36px; border: 1px solid var(--mag-ink); border-radius: 50%; background: transparent; color: var(--mag-ink); font-size: 23px; }
.detail-summary { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-bottom: 20px; padding: 15px; border: 2px solid var(--mag-ink); background: var(--mag-lavender); }
.detail-summary small,
.detail-summary strong { display: block; }
.detail-summary small { margin-bottom: 4px; font-size: 11px; }
.detail-summary strong { font-size: 12px; line-height: 1.5; }
.answer-list { display: grid; gap: 12px; }
.answer-item { padding: 15px; border: 1px solid var(--mag-ink); background: #fff; }
.answer-item.correct { border-color: #317454; }
.answer-item.wrong { border-color: #8A365D; }
.answer-title { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.answer-title h4 { margin: 0; font-size: 13px; line-height: 1.6; }
.answer-title > span { flex-shrink: 0; font-size: 11px; font-weight: 750; }
.answer-item dl { margin: 12px 0 0; }
.answer-item dl > div { display: grid; grid-template-columns: 68px 1fr; gap: 8px; margin-top: 7px; font-size: 12px; line-height: 1.65; }
.answer-item dt { color: var(--mag-muted); }
.answer-item dd { margin: 0; overflow-wrap: anywhere; white-space: pre-wrap; }
.tab-swap-enter-active { transition: opacity .18s ease, transform .18s ease; }
.tab-swap-leave-active { transition: opacity .1s ease; }
.tab-swap-enter-from { opacity: 0; transform: translateY(6px); }
.tab-swap-leave-to { opacity: 0; }
.fade-scale-enter-active,
.fade-scale-leave-active { transition: opacity .18s ease; }
.fade-scale-enter-from,
.fade-scale-leave-to { opacity: 0; }

@media (max-width: 380px) {
  .exam-issue-copy { padding-left: 15px; padding-right: 118px; }
  .exam-figure { max-width: 122px; height: 190px; }
  .exam-issue.has-chapters .exam-issue-copy { padding-right: 14px; }
  .exam-issue.has-chapters .exam-figure { display: none; }
  .exam-issue h2 { font-size: 21px; }
  .grades-guide { align-items: flex-start; }
  .result-row { grid-template-columns: 1fr 50px 42px 16px; gap: 7px; }
  .detail-modal { padding: 17px; }
}

.exam-masthead { border-bottom-width: 1px; }
.exam-masthead h1 { font-weight: 750; }
.exam-tabs { gap: 6px; padding: 5px; border: 1px solid var(--mag-line); border-radius: 15px; background: #f0ebe2; }
.exam-tabs button { min-height: 44px; border: 0; border-radius: 11px; }
.exam-tabs button + button { border-left: 0; }
.exam-tabs button.on { background: var(--mag-ink); color: #fffaf2; box-shadow: 0 6px 16px rgba(47,33,24,.14); }
.exam-issue { border: 1px solid var(--mag-line); border-radius: 18px; background: #f1e7d8; box-shadow: 0 12px 30px rgba(60,42,26,.07); }
.exam-issue.exam-sister { background: #f9e8bd; }
.chapter-start,
.chapter-wait,
.exam-start,
.exam-locked { border-radius: 12px; }
.chapter-start,
.exam-start { border: 1px solid #e8a93c; background: #f1bd5c; }
.chapter-wait,
.exam-locked { border-color: var(--mag-line); background: rgba(255,253,249,.72); color: var(--mag-muted); }
.grades-guide button { color: var(--mag-violet); }
.exam-notice { border: 1px solid var(--mag-line); border-radius: 16px; background: #fffdf9; }
.grades-heading { border-bottom-width: 1px; }
.result-row { margin-top: 9px; padding: 14px; border: 1px solid var(--mag-line); border-radius: 14px; background: #fffdf9; }
.result-row:hover { border-color: #d6c3a5; box-shadow: 0 8px 20px rgba(60,42,26,.07); }
.result-score { font-family: inherit; }
.detail-overlay { background: rgba(47,33,24,.52); backdrop-filter: blur(6px); }
.detail-modal { border: 0; border-radius: 20px; background: #fffdf9; box-shadow: 0 24px 60px rgba(47,33,24,.24); }
.detail-close { border: 0; border-radius: 12px; background: #f0ebe2; }
.detail-summary { border: 1px solid var(--mag-line); border-radius: 14px; background: #f1e7d8; }
.answer-item,
.answer-item.correct,
.answer-item.wrong { border: 1px solid var(--mag-line); border-radius: 14px; background: #fff; }
.answer-item.correct { border-color: #b9d4c4; }
.answer-item.wrong { border-color: #e5b8b2; }

@media (prefers-reduced-motion: reduce) {
  .tab-swap-enter-active,
  .tab-swap-leave-active,
  .fade-scale-enter-active,
  .fade-scale-leave-active { transition: none; }
}
</style>
