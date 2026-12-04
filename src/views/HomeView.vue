<template>
  <div class="portal-page home-page">
    <AppHeader />
    <PosterCarousel />

    <section class="portal-heading">
      <h1>{{ greeting }}，{{ userName || '同学' }}</h1>
      <p>把每一课变成能上手的经验。</p>
    </section>

    <div v-if="loading" class="portal-empty">正在读取你的课程与进度…</div>
    <div v-else-if="loadError" class="portal-empty"><h2>课程暂时没有加载成功</h2><p>{{ loadError }}</p><button type="button" class="portal-primary" @click="load">重新加载</button></div>

    <template v-else>
      <button v-if="nextItem" type="button" class="home-resume" @click="openCourse(nextItem.course)">
        <span class="home-resume-index">{{ String(nextItem.index + 1).padStart(2, '0') }}</span>
        <span class="home-resume-copy"><strong>{{ nextItem.course.title }}</strong><small>{{ courseType(nextItem.course) }} · {{ nextItem.pkg.name }}</small></span>
        <span class="home-resume-value">{{ nextItem.course.completed ? '复习 →' : `${courseProgress(nextItem.course)}% · 继续 →` }}</span>
        <span class="home-resume-track"><i :style="{ width: `${courseProgress(nextItem.course)}%` }"></i></span>
      </button>
      <div v-else class="portal-empty">课包正在筹备中，课程准备好后会显示在这里。</div>

      <div class="portal-section-head home-directory-title"><h2>学习与工作目录</h2><small>按你的节奏</small></div>
      <div class="home-directory">
        <button type="button" @click="router.push('/learn')"><span class="home-directory-icon"><svg viewBox="0 0 24 24"><path d="M2.5 5.5S5 4 8.5 4s6 1.5 6 1.5v15s-2.5-1.5-6-1.5-6 1.5-6 1.5z"/><path d="M21.5 5.5S19 4 15.5 4s-6 1.5-6 1.5v15"/></svg></span><b>学习</b><small>{{ primaryPackage ? `必修 ${primaryPackage.completed_courses}/${primaryPackage.total_courses}` : '课程与进度' }}</small></button>
        <button type="button" @click="router.push('/exam-center')"><span class="home-directory-icon"><svg viewBox="0 0 24 24"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4.5V3h6v1.5"/><path d="m9.5 13.5 2 2 4-4.5"/></svg></span><b>考试</b><small>{{ examSubtitle }}</small></button>
        <button type="button" @click="goBinding"><span class="home-directory-icon"><svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg></span><b>绑定</b><small>名额 · 学员 · 奖励</small></button>
      </div>

      <section class="portal-section" aria-labelledby="share-title">
        <div class="portal-section-head"><h2 id="share-title">小队长带教经验</h2><small>左右滑动 · 点击阅读</small></div>
      </section>
      <ShareDeck />

      <section class="portal-section" aria-labelledby="courses-title">
        <div class="portal-section-head"><h2 id="courses-title">本期课程</h2><button type="button" class="portal-text-button" @click="router.push('/learn')">全部课程</button></div>
        <div v-if="homeCourses.length" class="portal-panel">
          <button v-for="item in homeCourses" :key="item.course.id" type="button" class="portal-course-row" @click="openCourse(item.course)">
            <span class="portal-course-number" :class="{ done: item.course.completed }">{{ item.course.completed ? '✓' : String(item.index + 1).padStart(2, '0') }}</span>
            <span class="portal-course-copy"><b>{{ item.course.title }}</b><small>{{ courseType(item.course) }}<template v-if="item.course.duration_minutes"> · {{ item.course.duration_minutes }} 分钟</template> · {{ item.course.completed ? '已完成' : item.course.progress_percent ? `学习到 ${courseProgress(item.course)}%` : '未开始' }}</small><span v-if="item.course.progress_percent && !item.course.completed" class="portal-course-progress"><i :style="{ width: `${courseProgress(item.course)}%` }"></i></span></span>
            <span class="portal-course-go"><svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg></span>
          </button>
        </div>
        <div v-else class="portal-empty">本期暂未配置课程。</div>
      </section>
    </template>

    <BottomNav active="home" :uid="uid" />
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useExamStore } from '../stores/exam.js'
import AppHeader from '../components/AppHeader.vue'
import PosterCarousel from '../components/PosterCarousel.vue'
import ShareDeck from '../components/ShareDeck.vue'
import BottomNav from '../components/BottomNav.vue'

const route = useRoute()
const router = useRouter()
const store = useExamStore()
const uid = ref('')
const userName = ref('')
const packages = ref([])
const loading = ref(true)
const loadError = ref('')

const greeting = computed(() => {
  const hour = new Date().getHours()
  return hour < 11 ? '早上好' : hour < 14 ? '中午好' : hour < 18 ? '下午好' : '晚上好'
})
const primaryPackage = computed(() => packages.value.find(item => item.key === 'sister') || packages.value[0] || null)
const nextItem = computed(() => {
  const pkg = primaryPackage.value
  if (!pkg) return null
  const courses = pkg.courses || []
  const index = courses.findIndex(course => !course.completed && !course.locked)
  const selectedIndex = index >= 0 ? index : 0
  return courses[selectedIndex] ? { pkg, course: courses[selectedIndex], index: selectedIndex } : null
})
const homeCourses = computed(() => {
  const pkg = primaryPackage.value
  if (!pkg) return []
  const indexed = (pkg.courses || []).map((course, index) => ({ course, index }))
  if (!nextItem.value) return indexed.slice(0, 2)
  return [indexed[nextItem.value.index], ...indexed.filter(item => item.course.id !== nextItem.value.course.id)].filter(Boolean).slice(0, 2)
})
const examSubtitle = computed(() => {
  const pkg = primaryPackage.value
  if (!pkg) return '科目与成绩'
  const status = pkg.exam_status || {}
  if (status.status === 'passed') return `已通过 ${status.percentage} 分`
  if (status.status === 'ready') return '考试已解锁'
  if (status.status === 'cooldown') return '重考冷却中'
  return `还差 ${status.remaining_courses || 0} 门`
})

function courseProgress(course) { return Math.max(0, Math.min(100, Number(course.progress_percent) || (course.completed ? 100 : 0))) }
function courseType(course) { return course.type === 'video' ? '视频课' : course.type === 'audio' ? '音频课' : '图文课' }
function openCourse(course) {
  if (course.locked) return
  router.push(`/learn/course/${course.id}`)
}
function goBinding() { router.push('/binding') }

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    const response = await fetch(`/api/learn/home?uid=${encodeURIComponent(uid.value)}`)
    const data = await response.json()
    if (!data.success) throw new Error(data.error || '加载失败')
    packages.value = data.data.packages || []
  } catch (error) {
    loadError.value = error.message || '网络错误，请稍后重试'
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  let name = store.userName
  let id = store.userPhone
  let saved = null
  try { saved = JSON.parse(localStorage.getItem('learn_user') || 'null') } catch (error) { saved = null }
  let role = saved?.role || ''
  if (route.query.uid) {
    id = String(route.query.uid)
    if (route.query.nickname) name = String(route.query.nickname)
    if (saved?.uid !== id) role = ''
  }
  if (!id && saved?.uid) { name = saved.name; id = saved.uid }
  if (!id) { router.push('/'); return }
  store.setUserInfo(name, id)
  if (route.query.uid) localStorage.setItem('learn_user', JSON.stringify({ name, uid: id, role }))
  userName.value = name
  uid.value = id
  load()
})
</script>

<style scoped>
.home-resume { display: grid; grid-template-columns: 38px minmax(0,1fr) auto; gap: 7px 12px; width: calc(100% - 32px); min-height: 88px; margin: 0 16px 24px; padding: 15px 16px; border: 1px solid var(--portal-border); border-radius: 15px; background: var(--portal-surface); color: var(--portal-text); align-items: center; text-align: left; transition: border-color .18s,box-shadow .18s; }
.home-resume:hover { border-color: #d6c3a5; box-shadow: 0 8px 20px rgba(60,42,26,.07); }
.home-resume-index { display: grid; width: 38px; height: 38px; border-radius: 11px; background: var(--portal-soft); color: var(--portal-primary); place-items: center; font-size: 12px; font-weight: 800; }
.home-resume-copy { min-width: 0; }
.home-resume-copy strong { display: block; overflow: hidden; font-size: 13px; line-height: 1.45; text-overflow: ellipsis; white-space: nowrap; }
.home-resume-copy small { display: block; margin-top: 3px; color: var(--portal-muted); font-size: 10px; }
.home-resume-value { color: var(--portal-primary); font-size: 12px; font-weight: 800; white-space: nowrap; }
.home-resume-track { grid-column: 2/-1; height: 4px; overflow: hidden; border-radius: 4px; background: var(--portal-track); }
.home-resume-track i { display: block; height: 100%; border-radius: inherit; background: var(--portal-gold); }
.home-directory-title { margin: 0 20px 14px; }
.home-directory { display: grid; margin: 0 16px 28px; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 9px; }
.home-directory button { display: flex; min-height: 132px; padding: 15px 7px; border: 1px solid var(--portal-border); border-radius: 16px; background: var(--portal-surface); color: var(--portal-text); flex-direction: column; align-items: center; justify-content: center; gap: 7px; text-align: center; transition: border-color .18s,box-shadow .18s,transform .12s; }
.home-directory button:hover { border-color: #d6c3a5; box-shadow: 0 10px 24px rgba(60,42,26,.08); }
.home-directory button:active { transform: scale(.975); }
.home-directory-icon { display: grid; width: 44px; height: 44px; border-radius: 13px; background: var(--portal-soft); color: var(--portal-primary); place-items: center; }
.home-directory-icon svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.home-directory b { font-size: 15px; }
.home-directory small { color: var(--portal-muted); font-size: 10px; line-height: 1.5; }
@media (min-width: 900px) {
  .home-page .portal-heading { padding-top: 28px; }
  .home-page .home-directory button { min-height: 150px; }
  .home-page .portal-panel { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 0 24px; }
}
@media (max-width: 380px) { .home-resume-value { font-size: 10px; } .home-directory { gap: 7px; } }
</style>
