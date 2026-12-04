<template>
  <div class="portal-page learn-page">
    <AppHeader />
    <section class="portal-heading"><h1>我的学习课包</h1><p>完成必修课程，逐章解锁考试。</p></section>

    <div v-if="loading" class="portal-empty">正在读取课程与学习进度…</div>
    <template v-else>
      <nav v-if="packages.length" class="package-tabs" aria-label="选择学习课包">
        <button v-for="item in packages" :key="item.id" type="button" :class="{ active: pkg && pkg.id === item.id }" :aria-current="pkg && pkg.id === item.id ? 'page' : undefined" @click="selectPackage(item)">
          {{ item.name }} · {{ item.chain_locked ? '未解锁' : `${item.completed_courses}/${item.total_courses}` }}
        </button>
      </nav>

      <template v-if="pkg">
        <section class="learn-hero" aria-labelledby="package-title">
          <div class="learn-hero-copy"><span>{{ pkg.name }}</span><h2 id="package-title">{{ pkg.key === 'sister' ? '新人成长' : '带教进阶' }}<br>必修课程</h2><p>从平台规则到实际承接，按自己的节奏完成。</p></div>
          <img class="learn-hero-art" :src="pkg.key === 'sister' ? '/img/pkg-sister.jpg' : '/img/pkg-trainer.jpg'" :alt="`${pkg.name}封面`">
        </section>

        <section class="learn-progress" aria-label="课包必修进度">
          <strong>{{ pkg.completed_courses }}<small> / {{ pkg.total_courses }}</small></strong>
          <span>{{ pkg.all_completed ? '必修课程已完成，可以前往考试。' : `本期必修进度 · 再完成 ${Math.max(pkg.total_courses - pkg.completed_courses, 0)} 课解锁考试` }}</span>
          <div class="portal-progress" role="progressbar" aria-label="必修课程进度" aria-valuemin="0" :aria-valuemax="pkg.total_courses" :aria-valuenow="pkg.completed_courses"><i :style="{ width: `${progressPercent}%` }"></i></div>
        </section>

        <div v-if="pkg.chain_locked" class="portal-empty"><h2>下一期尚未解锁</h2><p>先通过姐妹团考试，再开始{{ pkg.name }}。</p></div>

        <section v-else class="portal-section" aria-labelledby="contents-title">
          <div class="portal-section-head"><h2 id="contents-title">课程目录</h2><small>{{ pkg.courses.length }} 门课程</small></div>
          <div v-if="!pkg.courses.length" class="portal-empty">课程内容正在筹备中。</div>

          <div v-if="pkg.chapter_mode" class="chapter-directory">
            <article v-for="chapter in chapterList" :key="chapter.id" class="chapter-block" :class="{ locked: !chapter.unlocked, passed: chapter.passed }">
              <header class="chapter-head"><div><span>{{ chapter.category === 'optional' ? '选修章节' : '必修章节' }}</span><h3>{{ chapter.title }}</h3><p v-if="chapter.description">{{ chapter.description }}</p></div><strong>{{ chapterStatusText(chapter) }}</strong></header>
              <div v-if="!chapter.unlocked" class="chapter-locked-note">通过上一必修章节考试后开放。</div>
              <div v-else class="portal-panel chapter-course-list">
                <button v-for="course in chapter.courses" :key="course.id" type="button" class="portal-course-row" @click="openCourse(course)">
                  <span class="chapter-course-art"><img v-if="course.image_path || COURSE_ART[course.id]" :src="course.image_path || COURSE_ART[course.id]" :alt="`${course.title}插画`"><BookOpenIcon v-else :size="22" aria-hidden="true" /></span>
                  <span class="portal-course-copy"><b>{{ course.title }}</b><small>{{ course.duration_minutes ? `约 ${course.duration_minutes} 分钟` : '课程' }}<template v-if="course.completed"> · 已学完</template></small></span>
                  <span class="portal-course-go"><CheckCircleIcon v-if="course.completed" :size="19" aria-hidden="true" /><svg v-else viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg></span>
                </button>
              </div>
              <button v-if="chapter.category === 'required' && chapter.unlocked" type="button" class="chapter-exam-action" :class="{ ready: chapter.exam_status.status === 'ready' }" :disabled="chapter.exam_status.status !== 'ready'" @click="startExam(chapter.exam_config_id)">{{ chapterExamActionText(chapter) }}</button>
            </article>
          </div>

          <template v-if="!pkg.chapter_mode">
            <section v-for="group in courseGroups" :key="group.name" class="course-group" :aria-labelledby="`group-${group.name}`">
              <div class="course-group-head"><h3 :id="`group-${group.name}`">{{ group.name }}</h3><span>{{ group.list.filter(course => course.completed).length }}/{{ group.list.length }} 已完成</span></div>
              <div class="portal-panel">
                <button v-for="course in group.list" :key="course.id" type="button" class="portal-course-row" :class="{ lead: leadCourse && course.id === leadCourse.id }" @click="openCourse(course)">
                  <span class="portal-course-number" :class="{ done: course.completed }">{{ course.completed ? '✓' : String(orderedCourses.findIndex(item => item.id === course.id) + 1).padStart(2, '0') }}</span>
                  <span class="portal-course-copy"><b>{{ course.title }}</b><small>{{ course.category === 'optional' ? '选修' : '必修' }} · {{ course.type === 'video' ? '视频课' : '图文课' }}<template v-if="course.duration_minutes"> · 约 {{ course.duration_minutes }} 分钟</template><template v-if="course.completed"> · 已学完</template></small><span v-if="!course.completed && course.progress_percent > 0" class="portal-course-progress"><i :style="{ width: `${course.progress_percent}%` }"></i></span></span>
                  <span class="portal-course-go"><CheckCircleIcon v-if="course.completed" :size="19" aria-hidden="true" /><svg v-else viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg></span>
                </button>
              </div>
            </section>
          </template>
        </section>
      </template>
      <div v-else class="portal-empty">暂时没有可学习的课包。</div>
    </template>

    <button v-if="showBackTop && pkg && !pkg.chain_locked" type="button" class="learn-back-top" aria-label="回到顶部" @click="scrollTop"><svg viewBox="0 0 24 24"><path d="m6 14 6-6 6 6"/></svg></button>

    <div v-if="pkg" class="learn-exam-dock">
      <div class="learn-exam-inner">
        <button type="button" class="learn-record-button" aria-label="我的成绩记录" @click="showRecords = true"><svg viewBox="0 0 24 24"><path d="M8 21h8M12 17v4M7 4h10v4a5 5 0 0 1-10 0z"/><path d="M7 5H4a2 2 0 0 0 2 4h1M17 5h3a2 2 0 0 1-2 4h-1"/></svg></button>
        <div class="learn-dock-copy"><span>{{ dockChapter ? (pkg.exam_status.status === 'ready' ? '本章课程已完成' : '当前章节') : '本期学习' }}</span><strong>{{ dockChapter ? `${dockChapter.title.split('｜')[0]} · ${dockChapter.completed_courses}/${dockChapter.course_count}课` : `${pkg.completed_courses}/${pkg.total_courses}` }}</strong></div>
        <button v-if="pkg.exam_status.status === 'passed'" disabled class="learn-exam-button passed">已通过 {{ pkg.exam_status.percentage }}分</button>
        <button v-else-if="pkg.exam_status.status === 'cooldown'" disabled class="learn-exam-button cooldown">冷却中 {{ cooldownText }}</button>
        <button v-else-if="pkg.exam_status.status === 'ready'" type="button" class="learn-exam-button primary" :disabled="startingExam" @click="startExam()">{{ startingExam ? '正在进入…' : pkg.chapter_mode ? '本章小考' : '去考试' }}</button>
        <button v-else disabled class="learn-exam-button">{{ pkg.chain_locked ? '未解锁' : pkg.exam_status.status === 'no_exam' ? '考试未配置' : `还差 ${pkg.exam_status.remaining_courses} 门` }}</button>
      </div>
    </div>

    <Teleport to="body">
      <Transition name="portal-fade">
        <div v-if="showRecords" class="portal-modal-mask" @click.self="showRecords = false">
          <section class="portal-modal" role="dialog" aria-modal="true" aria-labelledby="records-title">
            <button type="button" class="portal-modal-close" aria-label="关闭成绩记录" @click="showRecords = false"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
            <h2 id="records-title">我的成绩记录</h2>
            <div v-if="!results.length" class="records-empty">暂无考试记录</div>
            <button v-for="result in results" v-else :key="result.id" type="button" class="record-row" @click="showRecords = false; router.push({ path: '/exam-center', query: { tab: 'grades' } })"><span><strong>{{ result.exam_name || '未知试卷' }}</strong><small>{{ formatTime(result.created_at) }}</small></span><b :class="result.passed ? 'passed' : 'failed'">{{ result.percentage }}分</b></button>
            <button type="button" class="portal-primary records-all" @click="showRecords = false; router.push({ path: '/exam-center', query: { tab: 'grades' } })">查看答题明细</button>
          </section>
        </div>
      </Transition>
    </Teleport>

    <BottomNav active="learn" :uid="uid" />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, inject } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useExamStore } from '../stores/exam.js'
import { BookOpenIcon, CheckCircleIcon } from 'naive-icons-vue'
import AppHeader from '../components/AppHeader.vue'
import BottomNav from '../components/BottomNav.vue'

const route = useRoute()
const router = useRouter()
const store = useExamStore()
const showToast = inject('showToast')
const COURSE_ART = { 10: '/img/courses/course-10.jpg', 11: '/img/courses/course-11.jpg', 13: '/img/courses/course-13.jpg', 16: '/img/courses/course-16.jpg', 17: '/img/courses/course-17.jpg', 19: '/img/courses/course-19.jpg', 20: '/img/courses/course-20.jpg', 23: '/img/courses/course-23.jpg', 24: '/img/courses/course-24.jpg', 25: '/img/courses/course-25.jpg', 26: '/img/courses/course-26.jpg', 27: '/img/courses/course-27.jpg', 28: '/img/courses/course-28.jpg' }
const uid = ref('')
const userName = ref('')
const loading = ref(true)
const packages = ref([])
const results = ref([])
const pkg = ref(null)
const showRecords = ref(false)
const startingExam = ref(false)
const showBackTop = ref(false)
const now = ref(Date.now())
let clockTimer = null
let loadedAt = Date.now()

const courseGroups = computed(() => {
  if (!pkg.value) return []
  const required = pkg.value.courses.filter(course => course.category !== 'optional')
  const optional = pkg.value.courses.filter(course => course.category === 'optional')
  const groups = []
  if (required.length) groups.push({ name: '必修课', list: required })
  if (optional.length) groups.push({ name: '选修课', list: optional })
  return groups
})
const orderedCourses = computed(() => courseGroups.value.flatMap(group => group.list))
const leadCourse = computed(() => orderedCourses.value.find(course => !course.completed && !course.locked) || orderedCourses.value[0] || null)
const chapterList = computed(() => {
  if (!pkg.value?.chapter_mode) return []
  return (pkg.value.chapters || []).map(chapter => ({ ...chapter, courses: pkg.value.courses.filter(course => course.chapter_id === chapter.id) }))
})
const dockChapter = computed(() => {
  if (!pkg.value?.chapter_mode) return null
  return chapterList.value.find(chapter => chapter.id === pkg.value.exam_status.chapter_id) || chapterList.value.find(chapter => chapter.exam_status.status === 'ready') || null
})
const progressPercent = computed(() => pkg.value?.total_courses ? pkg.value.completed_courses / pkg.value.total_courses * 100 : 0)
const cooldownText = computed(() => {
  if (!pkg.value || pkg.value.exam_status.status !== 'cooldown') return ''
  const remain = Math.max(0, pkg.value.exam_status.remaining_seconds - Math.floor((now.value - loadedAt) / 1000))
  const days = Math.floor(remain / 86400)
  const hours = Math.floor((remain % 86400) / 3600)
  const minutes = Math.floor((remain % 3600) / 60)
  if (days > 0) return `${days}天${hours}时`
  if (hours > 0) return `${hours}时${minutes}分`
  return `${minutes}分`
})
function onPageScroll() { showBackTop.value = window.scrollY > 360 }
function scrollTop() { window.scrollTo({ top: 0, behavior: 'smooth' }) }
function selectPackage(item) {
  if (pkg.value?.id === item.id) return
  pkg.value = item
  router.replace(`/learn/package/${item.key}`)
}
function openCourse(course) {
  if (course.locked) { showToast('请先通过上一必修章节考试', 'warning'); return }
  router.push(`/learn/course/${course.id}`)
}
function chapterStatusText(chapter) {
  if (!chapter.unlocked) return '未解锁'
  if (chapter.category === 'optional') return '自由学习'
  if (chapter.passed) return `已通过 ${chapter.latest_percentage}分`
  if (chapter.exam_status.status === 'ready') return '可以考试'
  if (chapter.exam_status.status === 'cooldown') return '重考冷却中'
  return `已学 ${chapter.completed_courses}/${chapter.course_count}`
}
function chapterExamActionText(chapter) {
  if (chapter.passed) return `本章已通过 · ${chapter.latest_percentage}分`
  const status = chapter.exam_status.status
  if (status === 'ready') return `参加本章考试${chapter.exam_name ? `：${chapter.exam_name}` : ''}`
  if (status === 'cooldown') return '本章重考冷却中'
  if (status === 'no_exam') return '本章暂未配置考试'
  if (status === 'no_courses') return '本章暂未配置课程'
  return `完成本章课程后考试（还差 ${chapter.exam_status.remaining_courses || 0} 门）`
}
async function startExam(chapterExamId = null) {
  const examConfigId = chapterExamId || pkg.value?.exam_status.exam_config_id || pkg.value?.exam_config_id
  if (!examConfigId) return
  startingExam.value = true
  try {
    store.setUserInfo(userName.value, uid.value)
    await store.fetchExamConfig(examConfigId)
    if (store.loadError) { showToast(store.loadError, 'error'); return }
    router.push('/exam')
  } finally { startingExam.value = false }
}
function formatTime(value) {
  if (!value) return ''
  const date = new Date(value)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}
async function load() {
  loading.value = true
  try {
    const response = await fetch(`/api/learn/home?uid=${encodeURIComponent(uid.value)}`)
    const data = await response.json()
    if (data.success) {
      packages.value = data.data.packages || []
      results.value = data.data.results || []
      loadedAt = Date.now()
      now.value = Date.now()
      const key = route.params.key
      pkg.value = packages.value.find(item => item.key === key) || packages.value.find(item => item.key === 'sister') || packages.value[0] || null
    } else showToast(data.error || '加载失败', 'error')
  } catch (error) { showToast('网络错误，请稍后重试', 'error') } finally { loading.value = false }
}
onMounted(() => {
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
  load()
  clockTimer = setInterval(() => { now.value = Date.now() }, 1000)
  window.addEventListener('scroll', onPageScroll, { passive: true })
})
onUnmounted(() => {
  if (clockTimer) clearInterval(clockTimer)
  window.removeEventListener('scroll', onPageScroll)
})
</script>

<style scoped>
.package-tabs { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 5px; margin: 0 16px 16px; padding: 5px; border: 1px solid var(--portal-border); border-radius: 14px; background: #f0ebe2; }
.package-tabs button { min-height: 44px; padding: 6px; border: 0; border-radius: 10px; background: transparent; color: var(--portal-muted); font-size: 12px; font-weight: 800; }
.package-tabs button.active { background: var(--portal-text); color: #fffaf2; }
.learn-hero { position: relative; display: flex; min-height: 244px; margin: 0 16px 22px; overflow: hidden; border-radius: 24px; background: #2f2118; color: #fff9ed; box-shadow: 0 20px 45px rgba(47,33,24,.14); }
.learn-hero-copy { position: relative; z-index: 1; width: 64%; padding: 25px 0 24px 22px; }
.learn-hero-copy > span { color: #edc77d; font-size: 11px; font-weight: 700; }
.learn-hero h2 { margin: 14px 0 10px; font-size: 25px; line-height: 1.35; }
.learn-hero p { margin: 0; color: #d8cabe; font-size: 12px; line-height: 1.7; }
.learn-hero-art { position: absolute; right: 0; bottom: 0; width: 42%; height: 100%; object-fit: cover; object-position: top right; }
.learn-progress { display: grid; grid-template-columns: auto 1fr; gap: 5px 14px; margin: 0 16px 24px; padding: 18px; border: 1px solid var(--portal-border); border-radius: 16px; background: var(--portal-surface); align-items: center; }
.learn-progress > strong { grid-row: 1/3; font-size: 34px; font-variant-numeric: tabular-nums; }
.learn-progress > strong small { color: var(--portal-muted); font-size: 16px; }
.learn-progress > span { color: var(--portal-muted); font-size: 11px; line-height: 1.5; }
.course-group { margin-top: 22px; }
.course-group-head { display: flex; margin-bottom: 10px; align-items: center; justify-content: space-between; }
.course-group-head h3 { margin: 0; font-size: 15px; }
.course-group-head span { color: var(--portal-muted); font-size: 11px; }
.portal-course-row.lead { background: #fffaf0; }
.chapter-directory { display: grid; grid-template-columns: minmax(0,1fr); gap: 18px; }
.chapter-block { min-width: 0; padding: 18px; border: 1px solid var(--portal-border); border-radius: 16px; background: var(--portal-surface); }
.chapter-block.passed { border-color: #b9d4c4; }
.chapter-block.locked { background: #f0ebe2; color: var(--portal-muted); }
.chapter-head { display: flex; min-width: 0; align-items: flex-start; justify-content: space-between; flex-wrap: wrap; gap: 12px; margin-bottom: 12px; }
.chapter-head > div { min-width: 0; flex: 1 1 190px; }
.chapter-head span { color: var(--portal-primary); font-size: 10px; font-weight: 800; }
.chapter-head h3 { margin: 5px 0 0; overflow-wrap: anywhere; font-size: 19px; line-height: 1.45; }
.chapter-head p { margin: 6px 0 0; color: var(--portal-muted); font-size: 11px; line-height: 1.6; }
.chapter-head > strong { max-width: 100%; white-space: normal; }
.chapter-exam-action { min-width: 0; white-space: normal; overflow-wrap: anywhere; }
@media (min-width: 900px) {
  .chapter-directory { grid-template-columns: repeat(2,minmax(0,1fr)); align-items: start; }
  .course-group .portal-panel { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 0 24px; }
}
.chapter-head > strong { flex-shrink: 0; padding: 5px 8px; border-radius: 9px; background: var(--portal-soft); color: var(--portal-primary); font-size: 10px; }
.chapter-course-art { display: flex; width: 48px; height: 48px; flex-shrink: 0; overflow: hidden; border-radius: 11px; background: var(--portal-soft); color: var(--portal-primary); align-items: center; justify-content: center; }
.chapter-course-art img { width: 100%; height: 100%; object-fit: cover; }
.chapter-locked-note { padding: 8px 0; color: var(--portal-muted); font-size: 12px; }
.chapter-exam-action { width: 100%; min-height: 44px; margin-top: 13px; padding: 9px 12px; border: 1px solid var(--portal-border); border-radius: 12px; background: #f0ebe2; color: var(--portal-muted); font-size: 12px; font-weight: 800; line-height: 1.6; }
.chapter-exam-action.ready { border-color: #f1bd5c; background: #f1bd5c; color: var(--portal-text); }
.chapter-exam-action:disabled { opacity: 1; }
.learn-back-top { position: fixed; z-index: 50; right: max(20px,calc((100vw - 760px)/2 + 20px)); bottom: calc(164px + env(safe-area-inset-bottom)); display: grid; width: 44px; height: 44px; border: 1px solid var(--portal-border); border-radius: 50%; background: var(--portal-surface); color: var(--portal-text); box-shadow: 0 8px 20px rgba(60,42,26,.1); place-items: center; }
.learn-back-top svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.8; }
.learn-exam-dock { position: fixed; z-index: 60; left: 50%; right: auto; bottom: calc(78px + env(safe-area-inset-bottom)); width: min(100%,760px); padding: 0 16px; pointer-events: none; transform: translateX(-50%); }
.learn-exam-inner { display: flex; min-height: 66px; padding: 10px 12px; border-radius: 17px; background: rgba(47,33,24,.97); color: #fff; box-shadow: 0 12px 32px rgba(47,33,24,.2); align-items: center; gap: 11px; pointer-events: auto; }
.learn-record-button { display: grid; width: 44px; height: 44px; flex-shrink: 0; border: 1px solid rgba(237,199,125,.45); border-radius: 12px; background: transparent; color: #edc77d; place-items: center; }
.learn-record-button svg { width: 21px; height: 21px; fill: none; stroke: currentColor; stroke-width: 1.7; }
.learn-dock-copy { flex: 1; min-width: 0; }
.learn-dock-copy span { display: block; overflow: hidden; color: #d8cabe; font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.learn-dock-copy strong { display: block; margin-top: 3px; font-size: 14px; }
.learn-exam-button { min-height: 44px; flex-shrink: 0; padding: 0 15px; border: 0; border-radius: 12px; background: #4f4138; color: #d8cabe; font-size: 12px; font-weight: 800; }
.learn-exam-button.primary { background: #f1bd5c; color: var(--portal-text); }
.learn-exam-button.passed { background: #e0eee5; color: #20543d; }
.learn-exam-button.cooldown { background: #f7e5e1; color: #8f3f35; }
.record-row { display: flex; width: 100%; min-height: 68px; padding: 12px 0; border: 0; border-bottom: 1px solid var(--portal-border); background: transparent; color: var(--portal-text); align-items: center; justify-content: space-between; gap: 12px; text-align: left; }
.record-row strong, .record-row small { display: block; }
.record-row strong { font-size: 13px; }
.record-row small { margin-top: 4px; color: var(--portal-muted); font-size: 11px; }
.record-row b { white-space: nowrap; }
.records-empty { padding: 30px 0; color: var(--portal-muted); text-align: center; }
.records-all { width: 100%; margin-top: 18px; }
.passed { color: #20543d; }
.failed { color: #b54a42; }
.learn-page { padding-bottom: calc(176px + env(safe-area-inset-bottom)); }
@media (max-width: 420px) { .learn-exam-inner { gap: 8px; } .learn-exam-button { padding: 0 12px; } .learn-record-button { width: 40px; height: 40px; } }
</style>
