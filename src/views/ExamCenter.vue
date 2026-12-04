<template>
  <div class="portal-page exam-center-page">
    <AppHeader />
    <section class="portal-heading"><h1>考试中心</h1><p>查看当前任务，按章节完成检验。</p></section>

    <div v-if="loading" class="portal-empty">正在整理考试科目与解锁状态…</div>
    <template v-else>
      <section v-if="overviewPackage" class="exam-overview" aria-labelledby="exam-overview-title">
        <div class="exam-overview-head"><strong id="exam-overview-title">{{ overviewPackage.name }}考试准备度</strong><span>{{ overviewPackage.completed_courses }} / {{ overviewPackage.total_courses }} 门</span></div>
        <p>{{ overviewDescription }}</p>
        <div class="portal-progress" role="progressbar" aria-label="考试课程准备度" aria-valuemin="0" :aria-valuemax="overviewPackage.total_courses" :aria-valuenow="overviewPackage.completed_courses"><i :style="{ width: `${overviewPercent}%` }"></i></div>
        <button type="button" class="portal-primary" :disabled="startingExam" @click="overviewAction">{{ overviewActionText }}</button>
      </section>

      <div class="exam-tabs" role="tablist" aria-label="考试中心栏目">
        <button type="button" role="tab" :class="{ active: activeTab === 'subjects' }" :aria-selected="activeTab === 'subjects'" @click="switchTab('subjects')">考试科目</button>
        <button type="button" role="tab" :class="{ active: activeTab === 'grades' }" :aria-selected="activeTab === 'grades'" @click="switchTab('grades')">成绩复盘</button>
      </div>

      <Transition name="portal-fade" mode="out-in">
        <div v-if="activeTab === 'subjects'" key="subjects">
          <section v-for="pkg in packages" :key="pkg.id" class="exam-package" :aria-labelledby="`exam-package-${pkg.id}`">
            <div class="portal-section-head"><h2 :id="`exam-package-${pkg.id}`">{{ pkg.name }}</h2><small>{{ pkg.chapter_mode ? '逐章学习，逐章检验' : '60 分及格' }}</small></div>
            <template v-if="pkg.chapter_mode">
              <div v-if="requiredChapters(pkg).length" class="chapter-track">
                <article v-for="(chapter, index) in requiredChapters(pkg)" :key="chapter.id" class="chapter-step" :class="chapterClass(chapter)">
                  <span class="chapter-marker"><CheckCircleIcon v-if="chapter.passed" :size="17" aria-hidden="true" /><template v-else>{{ String(index + 1).padStart(2, '0') }}</template></span>
                  <div class="chapter-copy"><strong>{{ chapter.title }}</strong><small>{{ chapterExamStatus(chapter) }}</small></div>
                  <button v-if="chapter.passed" type="button" class="portal-secondary chapter-action" @click="showChapterResult(chapter)">查看成绩</button>
                  <button v-else-if="chapter.exam_status.status === 'ready'" type="button" class="portal-primary chapter-action" :disabled="startingExam" @click="startChapterExam(chapter)">{{ startingExam ? '进入中…' : '开始考试' }}</button>
                  <button v-else type="button" class="portal-secondary chapter-action" disabled>{{ chapterExamAction(chapter) }}</button>
                </article>
              </div>
              <div v-else class="portal-empty">当前课包暂未配置必修章节。</div>
            </template>
            <div v-else class="qualification-exam">
              <img :src="pkg.key === 'sister' ? '/img/pkg-sister.jpg' : '/img/pkg-trainer.jpg'" :alt="`${pkg.name}考试封面`">
              <div class="qualification-exam-body">
                <h3>{{ pkg.exam_status.exam_name || `${pkg.name}考试` }}</h3>
                <p>60 分及格 · 一次机会 · 挂科冷却 {{ pkg.cooldown_days }} 天</p>
                <div v-if="pkg.exam_status.status === 'passed'" class="exam-passed"><span>已通过 · {{ pkg.exam_status.total_score }}/{{ pkg.exam_status.max_score }} 分</span><strong>{{ pkg.exam_status.percentage }}<small>分</small></strong></div>
                <div v-else-if="pkg.exam_status.status === 'cooldown'" class="exam-cooldown"><strong>上次未及格（{{ pkg.exam_status.last_percentage }}分）</strong><span>冷却剩余 {{ cooldownText(pkg) }}</span></div>
                <button v-if="pkg.exam_status.status === 'ready'" type="button" class="portal-primary" :disabled="startingExam" @click="startExam(pkg)">{{ startingExam ? '正在进入…' : '开始考试' }}</button>
                <button v-else-if="pkg.exam_status.status !== 'passed'" type="button" class="portal-secondary" disabled>{{ pkg.chain_locked ? '需先通过姐妹团考试' : pkg.exam_status.status === 'no_exam' ? '考试未配置，请联系管理员' : pkg.exam_status.status === 'cooldown' ? '冷却结束后可重考' : `完成全部必修课后解锁（还差 ${pkg.exam_status.remaining_courses} 门）` }}</button>
              </div>
            </div>
          </section>
          <div v-if="!packages.length" class="portal-empty">暂未配置考试科目。</div>
        </div>

        <section v-else key="grades" class="grades-section" aria-labelledby="grades-title">
          <div class="portal-section-head"><h2 id="grades-title">最近成绩</h2><small>点击查看答题明细</small></div>
          <div v-if="results === null" class="portal-empty">正在读取成绩…</div>
          <div v-else-if="!results.length" class="portal-empty"><h2>还没有考试记录</h2><p>去「考试科目」参加你的第一场考试。</p><button type="button" class="portal-primary" @click="switchTab('subjects')">去考试科目</button></div>
          <div v-else class="result-list">
            <button v-for="result in results" :key="result.id" type="button" class="result-row" @click="showQueryDetail(result)">
              <span><strong>{{ result.exam_name || '未知试卷' }}</strong><small>{{ formatTime(result.created_at) }} · {{ result.percentage >= 60 ? '已通过' : '未通过' }}</small></span>
              <span class="result-score" :class="result.percentage >= 60 ? 'passed' : 'failed'">{{ result.percentage }}</span><span class="result-arrow">→</span>
            </button>
          </div>
        </section>
      </Transition>
    </template>

    <ResultDetail :result="queryDetailResult" @close="queryDetailResult = null" />
    <BottomNav active="exam" :uid="uid" />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, inject } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useExamStore } from '../stores/exam.js'
import { CheckCircleIcon } from 'naive-icons-vue'
import AppHeader from '../components/AppHeader.vue'
import BottomNav from '../components/BottomNav.vue'
import ResultDetail from '../components/ResultDetail.vue'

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
const activeTab = ref('subjects')
const results = ref(null)
const queryDetailResult = ref(null)
let clockTimer = null
let loadedAt = Date.now()

const overviewPackage = computed(() => packages.value.find(pkg => pkg.key === 'sister') || packages.value[0] || null)
const overviewPercent = computed(() => overviewPackage.value?.total_courses ? overviewPackage.value.completed_courses / overviewPackage.value.total_courses * 100 : 0)
const overviewDescription = computed(() => {
  const pkg = overviewPackage.value
  if (!pkg) return ''
  const status = pkg.exam_status.status
  if (status === 'passed') return `考试已通过，成绩 ${pkg.exam_status.percentage} 分。可前往成绩复盘查看答题明细。`
  if (status === 'ready') return '必修课程已完成，考试现已解锁。准备好后即可开始。'
  if (status === 'cooldown') return `上次考试未通过，冷却剩余 ${cooldownText(pkg)}。`
  return `再完成 ${pkg.exam_status.remaining_courses || 0} 门必修课即可考试 · 60 分及格 · 冷却 ${pkg.cooldown_days} 天`
})
const overviewActionText = computed(() => {
  const status = overviewPackage.value?.exam_status.status
  if (status === 'passed') return '查看成绩复盘'
  if (status === 'ready') return startingExam.value ? '正在进入…' : '开始考试'
  if (status === 'cooldown') return '去复习课程'
  return '先完成剩余课程'
})
function overviewAction() {
  if (overviewPackage.value?.exam_status.status === 'passed') switchTab('grades')
  else if (overviewPackage.value?.exam_status.status === 'ready') startExam(overviewPackage.value)
  else router.push('/learn')
}
function switchTab(tab) { activeTab.value = tab; if (tab === 'grades') loadResults() }
async function loadResults() {
  if (results.value !== null) return
  try {
    const response = await fetch(`/api/results/by-uid?uid=${encodeURIComponent(uid.value)}`)
    const data = await response.json()
    results.value = data.success ? (data.data || []) : []
  } catch (error) { results.value = []; showToast('成绩读取失败，请稍后重试', 'error') }
}
async function showQueryDetail(result) {
  try {
    const response = await fetch(`/api/results/${result.id}`)
    const data = await response.json()
    queryDetailResult.value = data.success ? data.data : result
  } catch (error) { queryDetailResult.value = result }
}
function showChapterResult(chapter) {
  const result = (results.value || []).find(item => Number(item.exam_id) === Number(chapter.exam_config_id))
  if (result) showQueryDetail(result)
  else { switchTab('grades'); showToast('请在成绩列表中查看本章考试记录', 'info') }
}
function formatTime(value) {
  if (!value) return ''
  const date = new Date(value)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}
function cooldownText(pkg) {
  if (pkg.exam_status.status !== 'cooldown') return ''
  const remain = Math.max(0, pkg.exam_status.remaining_seconds - Math.floor((now.value - loadedAt) / 1000))
  const days = Math.floor(remain / 86400)
  const hours = Math.floor((remain % 86400) / 3600)
  const minutes = Math.floor((remain % 3600) / 60)
  if (days > 0) return `${days}天${hours}时`
  if (hours > 0) return `${hours}时${minutes}分`
  return `${minutes}分`
}
function requiredChapters(pkg) { return (pkg.chapters || []).filter(chapter => chapter.category === 'required') }
function chapterClass(chapter) { return { passed: chapter.passed, locked: !chapter.unlocked, current: chapter.unlocked && !chapter.passed } }
function chapterExamStatus(chapter) {
  if (!chapter.unlocked) return '上一章通过后开放'
  if (chapter.passed) return `已通过 ${chapter.latest_percentage}分`
  if (chapter.exam_status.status === 'ready') return '可以参加本章考试'
  if (chapter.exam_status.status === 'cooldown') return '重考冷却中'
  return `课程 ${chapter.completed_courses}/${chapter.course_count}`
}
function chapterExamAction(chapter) {
  if (!chapter.unlocked) return '未解锁'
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
    if (store.loadError) { showToast(store.loadError, 'error'); return }
    router.push('/exam')
  } finally { startingExam.value = false }
}
async function startExam(pkg) {
  const examConfigId = pkg.exam_status.exam_config_id || pkg.exam_config_id
  if (!examConfigId) return
  startingExam.value = true
  try {
    store.setUserInfo(userName.value, uid.value)
    await store.fetchExamConfig(examConfigId)
    if (store.loadError) { showToast(store.loadError, 'error'); return }
    router.push('/exam')
  } finally { startingExam.value = false }
}
onMounted(async () => {
  let name = store.userName
  let id = store.userPhone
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
  if (!id) { showToast('请先填写昵称和UID', 'warning'); router.push('/'); return }
  userName.value = name
  uid.value = id
  try {
    const response = await fetch(`/api/learn/home?uid=${encodeURIComponent(id)}`)
    const data = await response.json()
    if (data.success) {
      packages.value = data.data.packages || []
      results.value = data.data.results || []
      loadedAt = Date.now()
      now.value = Date.now()
    }
  } catch (error) { showToast('网络错误，请稍后重试', 'error') } finally { loading.value = false }
  if (route.query.tab === 'grades') switchTab('grades')
  clockTimer = setInterval(() => { now.value = Date.now() }, 1000)
})
onUnmounted(() => { if (clockTimer) clearInterval(clockTimer) })
</script>

<style scoped>
.exam-overview { margin: 0 16px 18px; padding: 19px; border: 1px solid var(--portal-border); border-radius: 16px; background: var(--portal-surface); }
.exam-overview-head { display: flex; margin-bottom: 12px; align-items: center; justify-content: space-between; gap: 14px; }
.exam-overview-head strong { font-size: 15px; }
.exam-overview-head span { color: var(--portal-primary); font-size: 12px; font-weight: 800; }
.exam-overview p { margin: 0 0 12px; color: var(--portal-muted); font-size: 11px; line-height: 1.65; }
.exam-overview .portal-primary, .exam-overview .portal-secondary { min-height: 38px; margin-top: 14px; padding: 0 13px; font-size: 11px; }
.exam-tabs { display: grid; grid-template-columns: repeat(2,1fr); gap: 5px; margin: 0 16px 20px; padding: 5px; border: 1px solid var(--portal-border); border-radius: 14px; background: #f0ebe2; }
.exam-tabs button { min-height: 42px; border: 0; border-radius: 10px; background: transparent; color: var(--portal-muted); font-size: 12px; font-weight: 800; }
.exam-tabs button.active { background: var(--portal-text); color: #fffaf2; }
.exam-package { margin: 0 0 26px; }
.exam-package > .portal-section-head, .grades-section > .portal-section-head { margin: 0 20px 12px; }
.chapter-track { margin: 0 16px 24px; padding: 4px 18px; border: 1px solid var(--portal-border); border-radius: 16px; background: var(--portal-surface); }
.chapter-step { display: grid; grid-template-columns: 34px minmax(0,1fr) auto; gap: 11px; padding: 15px 0; border-bottom: 1px solid var(--portal-border); align-items: center; }
.chapter-step:last-child { border-bottom: 0; }
.chapter-marker { display: grid; width: 32px; height: 32px; border-radius: 50%; background: var(--portal-soft); color: var(--portal-primary); place-items: center; font-size: 11px; font-weight: 800; }
.chapter-step.passed .chapter-marker { background: #e0eee5; color: #20543d; }
.chapter-step.current .chapter-marker { background: #f9e8bd; color: var(--portal-primary); }
.chapter-step.locked { color: var(--portal-muted); }
.chapter-copy strong { display: block; font-size: 13px; line-height: 1.45; }
.chapter-copy small { display: block; margin-top: 4px; color: var(--portal-muted); font-size: 10px; line-height: 1.5; }
.chapter-action { min-height: 36px; padding: 0 10px; font-size: 10px; white-space: nowrap; }
.qualification-exam { margin: 0 16px 16px; overflow: hidden; border: 1px solid var(--portal-border); border-radius: 17px; background: var(--portal-surface); }
.qualification-exam > img { display: block; width: 100%; height: 132px; object-fit: cover; object-position: top; }
.qualification-exam-body { padding: 19px; }
.qualification-exam-body h3 { margin: 0 0 8px; font-size: 20px; }
.qualification-exam-body > p { margin: 0 0 16px; color: var(--portal-muted); font-size: 12px; line-height: 1.7; }
.qualification-exam-body > button { width: 100%; }
.exam-passed { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.exam-passed span { color: #20543d; font-size: 12px; }
.exam-passed strong { color: #20543d; font-size: 28px; }
.exam-passed small { margin-left: 2px; font-size: 12px; }
.exam-cooldown { padding: 13px; border-radius: 12px; background: #f7e5e1; }
.exam-cooldown strong, .exam-cooldown span { display: block; font-size: 12px; }
.exam-cooldown strong { color: #8f3f35; }
.exam-cooldown span { margin-top: 5px; color: var(--portal-muted); }
.result-list { margin: 0 16px 18px; padding: 4px 18px; border: 1px solid var(--portal-border); border-radius: 16px; background: var(--portal-surface); }
.result-row { display: grid; grid-template-columns: minmax(0,1fr) auto auto; gap: 12px; width: 100%; padding: 14px 0; border: 0; border-bottom: 1px solid var(--portal-border); background: transparent; color: var(--portal-text); align-items: center; text-align: left; }
.result-row:last-child { border-bottom: 0; }
.result-row strong { display: block; font-size: 13px; }
.result-row small { display: block; margin-top: 4px; color: var(--portal-muted); font-size: 10px; }
.result-score { font-size: 18px; font-weight: 800; font-variant-numeric: tabular-nums; }
.result-arrow { color: var(--portal-muted); }
.passed { color: #20543d; }
.failed { color: #b54a42; }
@media (min-width: 900px) {
  .qualification-exam { display: grid; grid-template-columns: 260px minmax(0,1fr); }
  .qualification-exam > img { height: 100%; min-height: 220px; }
  .qualification-exam-body { align-self: center; }
}
@media (max-width: 380px) { .chapter-step { grid-template-columns: 30px minmax(0,1fr); } .chapter-action { grid-column: 2; justify-self: start; } }
</style>
