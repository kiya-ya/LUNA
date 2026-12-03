<template>
  <div class="mag-page result-page">
    <header class="mag-topbar">
      <div class="mag-shell mag-topbar-inner">
        <div class="mag-brand"><img src="/logo.png" alt="点点开黑" class="mag-logo"><span>点点开黑</span></div>
        <span class="result-top-label">考试成绩单</span>
      </div>
    </header>

    <main class="mag-shell result-main">
      <section class="result-cover" :class="{ passed }" aria-labelledby="result-title">
        <p class="result-exam-name">{{ store.chapterTitle || store.examName || '资格考试' }}</p>
        <div v-if="isPerfect" class="perfect-mark">
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 7.5 7 11l5-6 5 6 4-3.5V17a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17V7.5z"/><rect x="4.5" y="19" width="15" height="2"/></svg>
          满分达成
        </div>
        <div class="result-stars" role="img" aria-label="三星评价">
          <svg v-for="n in 3" :key="n" viewBox="0 0 24 24" fill="currentColor" :class="{ filled: n <= starCount }" :style="{ animationDelay: (n * 0.1) + 's' }" aria-hidden="true"><path d="M12 2l2.9 6.3 6.6.7-4.9 4.5 1.4 6.5L12 16.9 6 20l1.4-6.5L2.5 9l6.6-.7z"/></svg>
        </div>
        <h1 id="result-title" class="mag-serif">{{ gradeTitle }}</h1>
        <p class="result-subtitle">{{ gradeSubtitle }}</p>
        <div class="result-score"><strong class="mag-serif">{{ examScore }}</strong><span>/ {{ examMaxScore }} 分</span></div>
        <span class="result-status" :class="{ passed }">{{ passed ? '考试及格' : '尚未及格' }}</span>
      </section>

      <section class="result-stats" aria-label="答题统计">
        <div><strong>{{ correctCount }}</strong><span>正确</span></div>
        <div><strong>{{ totalQuestions - correctCount }}</strong><span>错误</span></div>
        <div><strong>{{ timeUsed }}</strong><span>用时</span></div>
      </section>

      <section class="time-sheet" aria-labelledby="time-title">
        <div class="time-heading"><h2 id="time-title" class="mag-serif">答题用时</h2><strong>{{ timeUsed }}</strong></div>
        <div class="time-track"><span :style="{ width: timePercent + '%' }"></span></div>
        <div class="time-range"><span>开始 {{ startTimeStr }}</span><span>结束 {{ endTimeStr }}</span></div>
      </section>

      <section class="result-actions">
        <template v-if="passed">
          <button type="button" class="mag-primary" @click="goHome">查看成绩与申请资质</button>
        </template>
        <template v-else>
          <div class="retry-note">
            <strong>60 分合格</strong>
            <p>{{ cooldownText || '冷却结束后可重新参加考试' }}</p>
          </div>
          <button type="button" class="mag-primary" @click="goReview">回到学习复习</button>
          <button type="button" class="mag-secondary" @click="goHome">查看成绩明细</button>
        </template>
      </section>
    </main>

    <footer class="result-footer"><p>点点开黑 · 新人成长月刊</p><small>design by Ludeng</small></footer>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useExamStore } from '../stores/exam.js'

const router = useRouter()
const store = useExamStore()
const cooldownText = ref('')

const passed = computed(() => examPercentage.value >= 60)

onMounted(async () => {
  const storedFull = localStorage.getItem('exam_result_full')
  if (storedFull && !store.examResult) {
    try {
      store.examResult = JSON.parse(storedFull)
    } catch (e) {
      console.warn('恢复考试结果失败', e)
    }
  }
  if (!passed.value && store.userPhone) {
    try {
      const res = await fetch(`/api/learn/home?uid=${encodeURIComponent(store.userPhone)}`)
      const data = await res.json()
      if (data.success) {
        const pkg = (data.data.packages || []).find(p => p.exam_config_id === store.examId)
        if (pkg) {
          const d = pkg.cooldown_days || 0
          cooldownText.value = d > 0 ? `挂科冷却 ${d} 天，${d} 天后可重新参加考试` : '现在就可以重新参加考试'
        }
      }
    } catch (e) { /* 冷却文案拉取失败时用默认文案 */ }
  }
})

const examScore = computed(() => store.examResult?.total_score ?? store.calculateScore())
const examMaxScore = computed(() => store.examResult?.max_score ?? 100)
const examPercentage = computed(() => {
  const max = examMaxScore.value
  return max > 0 ? Math.round((examScore.value / max) * 100) : 0
})
const totalQuestions = computed(() => store.questions.length)
const isPerfect = computed(() => examPercentage.value === 100)
const starCount = computed(() => {
  const p = examPercentage.value
  if (p >= 60) return 3
  if (p >= 40) return 2
  return 1
})
const gradeTitle = computed(() => {
  const p = examPercentage.value
  if (p === 100) return '完美通关'
  if (p >= 60) return '考试完成'
  if (p >= 40) return '再接再厉'
  return '继续加油'
})
const gradeSubtitle = computed(() => {
  const p = examPercentage.value
  if (p === 100) return '全部回答正确，已完成本次考核。'
  if (p >= 60) return '你已完成本次考核，可以查看成绩并申请资质。'
  if (p >= 40) return '还有进步空间，复习后可以再试一次。'
  return '回到课程复习，下次继续完成考核。'
})
const correctCount = computed(() => {
  return store.questions.filter((q, i) => {
    const ans = store.userAnswers[i]
    if (!ans) return false
    if (q.type === 'single' || q.type === 'multiple') return ans === q.answer
    if (q.type === 'fill') return true
    return store.aiGrade(ans, q.keyPoints) >= 3
  }).length
})
const timeUsed = computed(() => {
  const start = store.examResult?.start_time || store.startTime || localStorage.getItem('exam_start_time')
  const end = store.examResult?.end_time || Date.now()
  let usedSeconds = 0
  if (start) {
    const startTime = new Date(start).getTime()
    const endTime = typeof end === 'string' ? new Date(end).getTime() : end
    usedSeconds = Math.max(0, Math.floor((endTime - startTime) / 1000))
  } else {
    const limit = store.examResult?.time_limit || 30
    usedSeconds = limit * 60 - store.timeLeft
  }
  if (usedSeconds < 60) return usedSeconds + '秒'
  const minutes = Math.floor(usedSeconds / 60)
  const seconds = usedSeconds % 60
  if (seconds === 0) return minutes + '分钟'
  return minutes + '分' + seconds + '秒'
})
const timePercent = computed(() => {
  const start = store.examResult?.start_time || store.startTime || localStorage.getItem('exam_start_time')
  if (!start) return 50
  const startTime = new Date(start).getTime()
  const endTime = store.examResult?.end_time ? new Date(store.examResult.end_time).getTime() : Date.now()
  const usedSeconds = Math.floor((endTime - startTime) / 1000)
  const limit = (store.examResult?.time_limit || 30) * 60
  return limit > 0 ? Math.min(100, Math.round((usedSeconds / limit) * 100)) : 50
})
const startTimeStr = computed(() => {
  const start = store.examResult?.start_time || store.startTime || localStorage.getItem('exam_start_time')
  if (!start) return '--:--'
  const d = new Date(start)
  return d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
})
const endTimeStr = computed(() => {
  const end = store.examResult?.end_time
  if (end) {
    const d = new Date(end)
    return d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  }
  return new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
})

function goHome() {
  router.push('/mine')
}

function goReview() {
  router.push('/learn')
}
</script>

<style scoped>
.result-page { min-height: 100vh; }
.result-top-label { font-size: 12px; font-weight: 750; }
.result-main { padding-top: 24px; padding-bottom: 36px; }
.result-cover { padding: 26px 22px; border: 2px solid var(--mag-ink); background: #E8E1D5; text-align: center; }
.result-cover.passed { background: var(--mag-lavender); }
.result-exam-name { margin: 0 0 18px; font-size: 11px; font-weight: 800; }
.perfect-mark { display: flex; align-items: center; justify-content: center; gap: 6px; margin-bottom: 10px; color: #755600; font-size: 12px; font-weight: 800; }
.perfect-mark svg { width: 28px; height: 28px; }
.result-stars { display: flex; justify-content: center; gap: 10px; margin-bottom: 16px; }
.result-stars svg { width: 30px; height: 30px; color: #B9B5BD; animation: star-in .35s ease both; }
.result-stars svg.filled { color: var(--mag-violet); }
@keyframes star-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
.result-cover h1 { margin: 0; font-size: 34px; font-weight: 900; letter-spacing: -.04em; }
.result-subtitle { max-width: 320px; margin: 10px auto 0; font-size: 12px; line-height: 1.7; }
.result-score { display: flex; align-items: baseline; justify-content: center; gap: 8px; margin-top: 20px; }
.result-score strong { font-size: 70px; line-height: 1; font-weight: 900; font-variant-numeric: tabular-nums; }
.result-score > span { color: var(--mag-muted); font-size: 12px; }
.result-status { display: inline-block; margin-top: 14px; padding: 5px 9px; border: 1px solid #8A365D; color: #8A365D; font-size: 11px; font-weight: 800; }
.result-status.passed { border-color: #317454; color: #317454; }
.result-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin-top: 18px; border-top: 2px solid var(--mag-ink); border-bottom: 2px solid var(--mag-ink); }
.result-stats > div { padding: 16px 6px; text-align: center; }
.result-stats > div + div { border-left: 1px solid var(--mag-line); }
.result-stats strong,
.result-stats span { display: block; }
.result-stats strong { font-family: 'Songti SC', 'SimSun', serif; font-size: 24px; font-variant-numeric: tabular-nums; }
.result-stats span { margin-top: 4px; color: var(--mag-muted); font-size: 11px; }
.time-sheet { margin-top: 26px; }
.time-heading { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
.time-heading h2 { margin: 0; font-size: 23px; }
.time-heading strong { color: var(--mag-violet); font-size: 14px; }
.time-track { height: 7px; margin-top: 12px; background: #DAD9D5; }
.time-track > span { display: block; height: 100%; background: var(--mag-violet); }
.time-range { display: flex; justify-content: space-between; gap: 12px; margin-top: 7px; color: var(--mag-muted); font-size: 11px; font-variant-numeric: tabular-nums; }
.result-actions { display: grid; gap: 10px; margin-top: 28px; }
.result-actions > button { width: 100%; }
.retry-note { margin-bottom: 4px; padding: 13px 15px; border: 1px solid #8A365D; color: #8A365D; }
.retry-note strong { font-size: 13px; }
.retry-note p { margin: 4px 0 0; font-size: 11px; line-height: 1.6; }
.result-footer { padding: 0 20px 24px; color: var(--mag-muted); text-align: center; }
.result-footer p { margin: 0; font-size: 11px; }
.result-footer small { display: block; margin-top: 5px; font-size: 10px; }

@media (max-width: 380px) {
  .result-cover { padding: 22px 16px; }
  .result-cover h1 { font-size: 31px; }
  .result-score strong { font-size: 62px; }
}

@media (prefers-reduced-motion: reduce) {
  .result-stars svg { animation: none; }
}
</style>
