<template>
  <div class="manual-page min-h-screen relative">
    <header class="manual-header">
      <div class="max-w-3xl mx-auto px-5 pt-5 pb-6">
        <div class="flex items-start justify-between gap-4">
          <div class="flex items-center gap-3 min-w-0">
            <img src="/logo.png" alt="点点开黑" class="manual-logo">
            <div class="min-w-0">
              <p class="manual-kicker">点点开黑 · 新人成长</p>
              <h1 class="manual-title">学习手册</h1>
            </div>
          </div>
          <div class="user-stamp">
            <span>{{ userName }}</span>
            <small>UID {{ uid }}</small>
          </div>
        </div>
        <p class="manual-intro">按顺序完成课程，解锁对应资质考试。</p>
      </div>
    </header>

    <main class="max-w-3xl w-full mx-auto px-4 sm:px-5 pt-5 pb-52 relative z-10">
      <div v-if="loading" class="loading-state">正在整理课程目录…</div>

      <template v-else>
        <section class="package-switch" aria-label="选择课程包">
          <button
            v-for="p in packages" :key="p.id"
            type="button"
            class="package-book"
            :class="[{ selected: pkg && pkg.id === p.id }, `package-${p.key}`]"
            :aria-pressed="pkg && pkg.id === p.id"
            @click="selectPackage(p)"
          >
            <span class="book-spine" aria-hidden="true"></span>
            <span class="book-copy">
              <span class="book-name">{{ p.name }}</span>
              <span class="book-meta">
                {{ p.completed_courses }}/{{ p.total_courses }} 门已学完
                <template v-if="p.chain_locked"> · 未解锁</template>
              </span>
            </span>
            <img
              :src="p.key === 'sister' ? '/img/pkg-sister-cutout.png' : '/img/pkg-trainer-cutout.png'"
              :alt="`${p.name}插画`"
              class="book-figure"
            >
          </button>
        </section>

        <section v-if="pkg" class="manual-summary" aria-label="当前课程进度">
          <div class="summary-heading">
            <div>
              <p class="section-kicker">当前手册</p>
              <h2>{{ pkg.name }}</h2>
            </div>
            <p class="summary-count"><strong>{{ pkg.completed_courses }}</strong><span>/ {{ pkg.total_courses }} 门</span></p>
          </div>
          <div class="progress-track" role="progressbar" aria-label="课程学习进度" aria-valuemin="0" :aria-valuemax="pkg.total_courses" :aria-valuenow="pkg.completed_courses">
            <div class="progress-value" :class="{ complete: pkg.all_completed }" :style="{ width: pkg.total_courses ? (pkg.completed_courses / pkg.total_courses * 100) + '%' : '0%' }"></div>
          </div>
        </section>

        <div v-if="pkg && pkg.chain_locked" class="locked-state">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>
          <h2>{{ pkg.name }}尚未解锁</h2>
          <p>先通过姐妹团考试，再继续这本手册。</p>
        </div>

        <section v-else-if="pkg" class="course-directory" aria-labelledby="directory-title">
          <div class="directory-heading">
            <div>
              <p class="section-kicker">按顺序学习，逐课完成</p>
              <h2 id="directory-title">课程目录</h2>
            </div>
            <span>共 {{ pkg.courses.length }} 门</span>
          </div>

          <div v-if="pkg.courses.length === 0" class="empty-state">
            <HourglassIcon :size="36" color="#8B8794" aria-hidden="true" />
            <p>课程正在筹备中</p>
          </div>

          <div v-for="group in courseGroups" :key="group.name" class="course-group">
            <div class="group-heading">
              <h3>{{ group.name }}</h3>
              <span>{{ group.list.filter(c => c.completed).length }}/{{ group.list.length }} 已完成</span>
            </div>
            <div class="course-list">
              <button
                v-for="course in group.list" :key="course.id"
                type="button"
                class="course-row"
                @click="openCourse(course)"
              >
                <span class="course-index">{{ String(orderedCourses.findIndex(item => item.id === course.id) + 1).padStart(2, '0') }}</span>
                <span class="course-cover" :class="{ optional: course.category === 'optional' }">
                  <img v-if="(course.image_path || COURSE_ART[course.id])" :src="(course.image_path || COURSE_ART[course.id])" :alt="`${course.title}插画`">
                  <span v-else class="cover-fallback">
                    <CheckCircleIcon v-if="course.completed" :size="28" color="#317454" aria-hidden="true" />
                    <VideoIcon v-else-if="course.type === 'video'" :size="28" color="#7257C8" aria-hidden="true" />
                    <BookOpenIcon v-else :size="28" color="#7257C8" aria-hidden="true" />
                  </span>
                </span>
                <span class="course-info">
                  <span class="course-title">{{ course.title }}</span>
                  <span class="course-meta">
                    <span :class="course.category === 'optional' ? 'optional-label' : 'required-label'">{{ course.category === 'optional' ? '选修' : '必修' }}</span>
                    <span v-if="course.duration_minutes">约 {{ course.duration_minutes }} 分钟</span>
                    <span v-if="course.completed" class="completed-label">已学完</span>
                  </span>
                  <span v-if="!course.completed && course.progress_percent > 0" class="course-progress">
                    <span :style="{ width: course.progress_percent + '%' }"></span>
                  </span>
                </span>
                <span class="course-action" :class="{ completed: course.completed }">
                  <CheckCircleIcon v-if="course.completed" :size="21" aria-hidden="true" />
                  <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>
                </span>
              </button>
            </div>
          </div>
        </section>
      </template>
    </main>

    <button v-if="showBackTop && pkg && !pkg.chain_locked" type="button" class="back-top" @click="scrollTop" title="回到顶部" aria-label="回到顶部">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 14 6-6 6 6"/></svg>
    </button>

    <div v-if="pkg" class="exam-dock">
      <div class="max-w-3xl mx-auto exam-dock-inner">
        <button type="button" class="record-button" @click="showRecords = true" title="我的成绩记录" aria-label="我的成绩记录">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M8 21h8M12 17v4M7 4h10v4a5 5 0 0 1-10 0z"/><path d="M7 5H4a2 2 0 0 0 2 4h1M17 5h3a2 2 0 0 1-2 4h-1"/>
          </svg>
        </button>
        <div class="dock-progress">
          <div><span>学习进度</span><strong>{{ pkg.completed_courses }}/{{ pkg.total_courses }}</strong></div>
          <div class="progress-track">
            <div class="progress-value" :class="{ complete: pkg.all_completed }" :style="{ width: pkg.total_courses ? (pkg.completed_courses / pkg.total_courses * 100) + '%' : '0%' }"></div>
          </div>
        </div>
        <button v-if="pkg.exam_status.status === 'passed'" disabled class="exam-button passed">已通过 {{ pkg.exam_status.percentage }}分</button>
        <button v-else-if="pkg.exam_status.status === 'cooldown'" disabled class="exam-button cooldown">冷却中 {{ cooldownText }}</button>
        <button v-else-if="pkg.exam_status.status === 'ready'" type="button" class="exam-button primary" @click="startExam" :disabled="startingExam">
          {{ startingExam ? '正在进入…' : '去考试' }}
        </button>
        <button v-else disabled class="exam-button locked">
          {{ pkg.chain_locked ? '未解锁' : pkg.exam_status.status === 'no_exam' ? '考试未配置' : `还差 ${pkg.exam_status.remaining_courses} 门` }}
        </button>
      </div>
    </div>

    <div v-if="showRecords" class="records-overlay" @click.self="showRecords = false">
      <div class="records-modal" role="dialog" aria-modal="true" aria-labelledby="records-title">
        <div class="flex items-center justify-between mb-4">
          <h3 id="records-title" class="text-lg font-bold text-gray-900">我的成绩记录</h3>
          <button type="button" class="modal-close" @click="showRecords = false" aria-label="关闭成绩记录">×</button>
        </div>
        <div v-if="results.length === 0" class="text-center text-gray-400 py-8">暂无考试记录</div>
        <div v-else class="space-y-2">
          <div v-for="r in results" :key="r.id" class="record-row">
            <div>
              <p class="font-bold text-gray-800 text-sm">{{ r.exam_name || '未知试卷' }}</p>
              <p class="text-xs text-gray-400 mt-1">{{ formatTime(r.created_at) }}</p>
            </div>
            <div class="text-right">
              <p class="record-score" :class="r.passed ? 'text-success' : 'text-danger'">{{ r.percentage }}分</p>
              <p class="text-xs mt-0.5" :class="r.passed ? 'text-success' : 'text-danger'">{{ r.passed ? '及格' : '未及格' }}</p>
            </div>
          </div>
        </div>
        <button type="button" class="record-detail" @click="router.push('/mine')">查看答题明细</button>
      </div>
    </div>

    <BottomNav active="learn" :uid="uid" />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, inject } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useExamStore } from '../stores/exam.js'
import { HourglassIcon, BookOpenIcon, VideoIcon, CheckCircleIcon } from 'naive-icons-vue'
import BottomNav from '../components/BottomNav.vue'

const route = useRoute()
const router = useRouter()
const store = useExamStore()
const showToast = inject('showToast')

const COURSE_ART = {
  10: '/img/courses/course-10.jpg',
  11: '/img/courses/course-11.jpg',
  13: '/img/courses/course-13.jpg',
  16: '/img/courses/course-16.jpg',
  17: '/img/courses/course-17.jpg',
  19: '/img/courses/course-19.jpg',
  20: '/img/courses/course-20.jpg',
  23: '/img/courses/course-23.jpg',
  24: '/img/courses/course-24.jpg',
  25: '/img/courses/course-25.jpg',
  26: '/img/courses/course-26.jpg',
  27: '/img/courses/course-27.jpg',
  28: '/img/courses/course-28.jpg',
}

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
  const req = pkg.value.courses.filter(c => c.category !== 'optional')
  const opt = pkg.value.courses.filter(c => c.category === 'optional')
  const groups = []
  if (req.length) groups.push({ name: '必修课', list: req })
  if (opt.length) groups.push({ name: '选修课', list: opt })
  return groups
})

const orderedCourses = computed(() => courseGroups.value.flatMap(g => g.list))

const cooldownText = computed(() => {
  if (!pkg.value || pkg.value.exam_status.status !== 'cooldown') return ''
  const remain = Math.max(0, pkg.value.exam_status.remaining_seconds - Math.floor((now.value - loadedAt) / 1000))
  const d = Math.floor(remain / 86400)
  const h = Math.floor((remain % 86400) / 3600)
  const m = Math.floor((remain % 3600) / 60)
  if (d > 0) return `${d}天${h}时`
  if (h > 0) return `${h}时${m}分`
  return `${m}分`
})

function onPageScroll() {
  showBackTop.value = window.scrollY > 360
}

function scrollTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function selectPackage(p) {
  if (pkg.value && pkg.value.id === p.id) return
  pkg.value = p
  router.replace(`/learn/manual/package/${p.key}`)
}

function openCourse(course) {
  router.push(`/learn/course/${course.id}`)
}

async function startExam() {
  if (!pkg.value || !pkg.value.exam_config_id) return
  startingExam.value = true
  try {
    store.setUserInfo(userName.value, uid.value)
    await store.fetchExamConfig(pkg.value.exam_config_id)
    if (store.loadError) {
      showToast(store.loadError, 'error')
      return
    }
    router.push('/exam')
  } finally {
    startingExam.value = false
  }
}

function formatTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

async function load() {
  loading.value = true
  try {
    const res = await fetch(`/api/learn/home?uid=${encodeURIComponent(uid.value)}`)
    const data = await res.json()
    if (data.success) {
      packages.value = data.data.packages || []
      results.value = data.data.results || []
      loadedAt = Date.now()
      now.value = Date.now()
      const key = route.params.key
      pkg.value = packages.value.find(p => p.key === key)
        || packages.value.find(p => p.key === 'sister')
        || packages.value[0] || null
    } else {
      showToast(data.error || '加载失败', 'error')
    }
  } catch (e) {
    showToast('网络错误，请稍后重试', 'error')
  } finally {
    loading.value = false
  }
}

onMounted(() => {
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
.manual-page {
  --night: #27233A;
  --paper: #F5F6F8;
  --ink: #22212B;
  --muted: #65616F;
  --brand: #7257C8;
  --line: #E5E3EA;
  background: var(--paper);
  color: var(--ink);
}

.manual-header {
  background: var(--night);
  color: #fff;
  border-bottom: 3px solid var(--brand);
}

.manual-logo {
  width: 42px;
  height: 42px;
  object-fit: contain;
  border-radius: 10px;
  background: rgba(255,255,255,.08);
}

.manual-kicker,
.section-kicker {
  margin: 0;
  font-size: 11px;
  font-weight: 650;
  letter-spacing: .14em;
}

.manual-kicker { color: rgba(255,255,255,.55); }

.manual-title {
  margin: 3px 0 0;
  font-size: 25px;
  line-height: 1.2;
  font-weight: 800;
  letter-spacing: .04em;
}

.manual-intro {
  margin: 20px 0 0;
  padding-top: 14px;
  border-top: 1px solid rgba(255,255,255,.12);
  color: rgba(255,255,255,.68);
  font-size: 12px;
  line-height: 1.7;
}

.user-stamp {
  flex-shrink: 0;
  text-align: right;
  font-size: 12px;
  color: rgba(255,255,255,.84);
  padding-top: 3px;
}

.user-stamp small {
  display: block;
  margin-top: 5px;
  color: rgba(255,255,255,.68);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.package-switch {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.package-book {
  position: relative;
  min-height: 82px;
  overflow: hidden;
  text-align: left;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: #fff;
  color: var(--ink);
  padding: 16px 52px 14px 16px;
  transition: border-color .18s ease, background .18s ease;
}

.package-book.selected {
  border-color: #A99BCF;
  background: #F0EDF7;
}

.book-spine {
  position: absolute;
  inset: 0 auto 0 0;
  width: 4px;
  background: var(--brand);
}

.package-sister .book-spine { background: #B38A43; }

.book-copy { position: relative; z-index: 2; display: block; }
.book-name { display: block; font-size: 14px; font-weight: 800; line-height: 1.4; }
.book-meta { display: block; margin-top: 8px; color: var(--muted); font-size: 11px; line-height: 1.4; font-variant-numeric: tabular-nums; }

.book-figure {
  position: absolute;
  z-index: 1;
  right: -3px;
  bottom: 0;
  height: 74px;
  max-width: 58px;
  object-fit: contain;
  object-position: right bottom;
  pointer-events: none;
}

.manual-summary {
  margin: 24px 1px 20px;
}

.summary-heading,
.directory-heading,
.group-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.section-kicker { color: var(--muted); }
.summary-heading h2,
.directory-heading h2 {
  margin: 4px 0 0;
  font-size: 18px;
  line-height: 1.4;
  font-weight: 800;
}

.summary-count {
  margin: 0;
  display: flex;
  align-items: baseline;
  gap: 4px;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.summary-count strong { color: var(--ink); font-size: 28px; line-height: 1; }
.summary-count span { font-size: 12px; }

.progress-track {
  height: 4px;
  overflow: hidden;
  border-radius: 2px;
  background: #E4E2E8;
}
.manual-summary > .progress-track { margin-top: 14px; }
.progress-value { height: 100%; border-radius: inherit; background: var(--brand); transition: width .35s ease; }
.progress-value.complete { background: #317454; }

.course-directory {
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: #fff;
}

.directory-heading { padding: 17px 16px 15px; }
.directory-heading > span,
.group-heading > span { color: var(--muted); font-size: 11px; font-variant-numeric: tabular-nums; }

.group-heading {
  padding: 9px 16px;
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
  background: #FAFAFC;
}
.group-heading h3 { margin: 0; font-size: 12px; font-weight: 750; }

.course-row {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 14px 12px;
  border: 0;
  border-bottom: 1px solid #EEECF1;
  background: #fff;
  color: var(--ink);
  text-align: left;
  transition: background .16s ease;
}
.course-row:last-child { border-bottom: 0; }
.course-row:hover { background: #FAF9FC; }

.course-index {
  width: 22px;
  flex-shrink: 0;
  color: #716D79;
  font-size: 11px;
  font-weight: 650;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.course-cover {
  width: 58px;
  height: 58px;
  flex-shrink: 0;
  overflow: hidden;
  border: 1px solid #A96B6B;
  border-radius: 8px;
  background: #EFEDF3;
}
.course-cover.optional { border-color: #6D8CA6; }
.course-cover img { display: block; width: 100%; height: 100%; object-fit: cover; }
.cover-fallback { display: flex; align-items: center; justify-content: center; width: 100%; height: 100%; }

.course-info { display: block; flex: 1; min-width: 0; }
.course-title {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  font-size: 13px;
  font-weight: 700;
  line-height: 1.5;
}
.course-meta { display: flex; flex-wrap: wrap; gap: 4px 9px; margin-top: 5px; color: var(--muted); font-size: 11px; }
.required-label { color: #A34F55; font-weight: 700; }
.optional-label { color: #527892; font-weight: 700; }
.completed-label { color: #317454; }
.course-progress { display: block; width: 82px; height: 3px; margin-top: 7px; overflow: hidden; border-radius: 2px; background: #E7E4EC; }
.course-progress > span { display: block; height: 100%; background: var(--brand); }

.course-action { width: 22px; flex-shrink: 0; color: #767181; }
.course-action svg { display: block; width: 21px; height: 21px; }
.course-action.completed { color: #317454; }

.loading-state,
.empty-state,
.locked-state {
  border: 1px solid var(--line);
  border-radius: 12px;
  background: #fff;
  color: var(--muted);
  text-align: center;
}
.loading-state { padding: 48px 20px; font-size: 13px; }
.empty-state { padding: 36px 20px; border: 0; border-top: 1px solid var(--line); border-radius: 0; }
.empty-state p { margin: 10px 0 0; font-size: 12px; }
.locked-state { padding: 42px 20px; }
.locked-state > svg { width: 34px; height: 34px; color: var(--brand); }
.locked-state h2 { margin: 14px 0 6px; color: var(--ink); font-size: 16px; }
.locked-state p { margin: 0; font-size: 12px; }

.exam-dock {
  position: fixed;
  z-index: 60;
  left: 0;
  right: 0;
  bottom: calc(64px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--line);
  background: #fff;
}
.exam-dock-inner { display: flex; align-items: center; gap: 12px; padding: 11px 16px; }
.record-button {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: #fff;
  color: var(--night);
}
.record-button svg { width: 21px; height: 21px; }
.dock-progress { flex: 1; min-width: 54px; }
.dock-progress > div:first-child { display: flex; justify-content: space-between; gap: 6px; margin-bottom: 7px; color: var(--muted); font-size: 11px; }
.dock-progress strong { color: var(--ink); font-variant-numeric: tabular-nums; }

.exam-button {
  min-height: 40px;
  flex-shrink: 0;
  border: 0;
  border-radius: 10px;
  padding: 0 16px;
  font-size: 12px;
  font-weight: 750;
  white-space: nowrap;
}
.exam-button.primary { background: var(--brand); color: #fff; }
.exam-button.passed { background: #E8F1EC; color: #317454; }
.exam-button.cooldown { background: #F8ECEC; color: #A34F55; }
.exam-button.locked { background: #EFEDF2; color: #888490; }

.back-top {
  position: fixed;
  z-index: 50;
  right: 16px;
  bottom: calc(151px + env(safe-area-inset-bottom));
  display: flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  border: 1px solid var(--line);
  border-radius: 50%;
  background: #fff;
  color: var(--night);
}
.back-top svg { width: 20px; height: 20px; }

.records-overlay {
  position: fixed;
  z-index: 100;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(27,24,38,.58);
}
.records-modal {
  width: 100%;
  max-width: 480px;
  max-height: 80vh;
  overflow-y: auto;
  border-radius: 16px;
  background: #fff;
  padding: 22px;
  box-shadow: 0 20px 60px rgba(20,17,30,.24);
}
.modal-close { width: 34px; height: 34px; border: 0; border-radius: 8px; background: transparent; color: var(--muted); font-size: 24px; }
.modal-close:hover { background: var(--paper); }
.record-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 13px 0; border-bottom: 1px solid var(--line); }
.record-score { margin: 0; font-size: 15px; font-weight: 800; font-variant-numeric: tabular-nums; }
.record-detail { width: 100%; height: 42px; margin-top: 18px; border: 1px solid var(--line); border-radius: 10px; background: var(--paper); color: var(--night); font-size: 13px; font-weight: 700; }

:deep(.bottom-nav) {
  background: #fff;
  border-top: 1px solid var(--line);
  box-shadow: none;
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
}
:deep(.bnav-item) { color: #6E6A75; border-radius: 8px; }
:deep(.bnav-item.active) { color: var(--brand); background: transparent; }

button:focus-visible {
  outline: 2px solid var(--brand);
  outline-offset: 2px;
}

@media (max-width: 380px) {
  .manual-title { font-size: 23px; }
  .package-book { padding-left: 13px; padding-right: 42px; }
  .book-figure { max-width: 48px; opacity: .85; }
  .course-row { gap: 8px; padding-left: 9px; padding-right: 9px; }
  .course-index { width: 18px; }
  .course-cover { width: 52px; height: 52px; }
  .exam-dock-inner { gap: 9px; padding-left: 12px; padding-right: 12px; }
  .exam-button { padding-left: 12px; padding-right: 12px; }
}

@media (prefers-reduced-motion: reduce) {
  .package-book,
  .course-row,
  .progress-value { transition: none; }
}
</style>
