<template>
  <div class="magazine-page min-h-screen">
    <header class="magazine-topbar">
      <div class="magazine-shell topbar-inner">
        <div class="brand-lockup">
          <img src="/logo.png" alt="点点开黑" class="magazine-logo">
          <span>点点开黑</span>
        </div>
        <div class="magazine-user">
          <span>{{ userName }}</span>
          <small>UID {{ uid }}</small>
        </div>
      </div>
    </header>

    <main class="magazine-shell magazine-main">
      <div v-if="loading" class="magazine-loading">正在编辑本期课程…</div>

      <template v-else>
        <section v-if="pkg" class="magazine-cover" aria-labelledby="magazine-title">
          <div class="cover-main">
            <div class="cover-copy">
              <p class="issue-label">{{ issueLabel }} · 新人培训专题</p>
              <h1 id="magazine-title">新人<br>成长月刊</h1>
              <p class="cover-deck">从平台规则到实际带教，把每一课变成能上手的经验。</p>
            </div>
            <img
              :src="pkg.key === 'sister' ? '/img/pkg-sister-cutout.png' : '/img/pkg-trainer-cutout.png'"
              :alt="`${pkg.name}封面人物`"
              class="cover-figure"
            >
          </div>
          <div class="cover-footer">
            <span>本期专题</span>
            <strong>{{ pkg.name }}</strong>
            <span class="cover-progress">{{ pkg.completed_courses }}/{{ pkg.total_courses }} 已完成</span>
          </div>
        </section>

        <nav v-if="packages.length" class="package-tabs" aria-label="选择杂志专题">
          <button
            v-for="p in packages" :key="p.id"
            type="button"
            :class="{ selected: pkg && pkg.id === p.id }"
            :aria-current="pkg && pkg.id === p.id ? 'page' : undefined"
            @click="selectPackage(p)"
          >
            <span>{{ p.name }}</span>
            <small>{{ p.chain_locked ? '尚未解锁' : `${p.completed_courses}/${p.total_courses} 门` }}</small>
          </button>
        </nav>

        <section v-if="pkg" class="issue-progress" aria-label="本期必修进度">
          <div class="progress-copy">
            <p>本期必修进度</p>
            <strong>{{ pkg.completed_courses }}<span>/{{ pkg.total_courses }}</span></strong>
          </div>
          <div class="progress-story">
            <p>{{ pkg.all_completed ? '必修课程已完成，前往考试检验学习成果。' : `再完成 ${Math.max(pkg.total_courses - pkg.completed_courses, 0)} 门必修课，即可解锁考试。` }}</p>
            <div class="magazine-progress" role="progressbar" aria-label="必修课程进度" aria-valuemin="0" :aria-valuemax="pkg.total_courses" :aria-valuenow="pkg.completed_courses">
              <span :class="{ complete: pkg.all_completed }" :style="{ width: pkg.total_courses ? (pkg.completed_courses / pkg.total_courses * 100) + '%' : '0%' }"></span>
            </div>
          </div>
        </section>

        <div v-if="pkg && pkg.chain_locked" class="magazine-locked">
          <h2>下一期尚未解锁</h2>
          <p>先通过姐妹团考试，再开始{{ pkg.name }}。</p>
        </div>

        <section v-else-if="pkg" class="magazine-contents" aria-labelledby="contents-title">
          <div class="contents-heading">
            <h2 id="contents-title">课程目录</h2>
            <span>{{ pkg.courses.length }} 门课程</span>
          </div>

          <div v-if="pkg.courses.length === 0" class="magazine-empty">
            <HourglassIcon :size="34" aria-hidden="true" />
            <p>编辑正在筹备课程内容</p>
          </div>

          <div v-if="pkg.chapter_mode" class="chapter-directory">
            <article v-for="chapter in chapterList" :key="chapter.id" class="chapter-block" :class="{ locked: !chapter.unlocked, passed: chapter.passed }">
              <header class="chapter-block-head">
                <div>
                  <p>{{ chapter.category === 'optional' ? '选修章节' : '必修章节' }}</p>
                  <h3 class="mag-serif">{{ chapter.title }}</h3>
                  <span v-if="chapter.description">{{ chapter.description }}</span>
                </div>
                <strong>{{ chapterStatusText(chapter) }}</strong>
              </header>
              <div v-if="!chapter.unlocked" class="chapter-locked-note">通过上一必修章节考试后开放。</div>
              <div v-else class="chapter-course-list">
                <button v-for="course in chapter.courses" :key="course.id" type="button" class="chapter-course" @click="openCourse(course)">
                  <span class="chapter-course-art">
                    <img v-if="(course.image_path || COURSE_ART[course.id])" :src="(course.image_path || COURSE_ART[course.id])" :alt="`${course.title}插画`">
                    <BookOpenIcon v-else :size="23" aria-hidden="true" />
                  </span>
                  <span><strong>{{ course.title }}</strong><small>{{ course.duration_minutes ? `约 ${course.duration_minutes} 分钟` : '课程' }}<template v-if="course.completed"> · 已学完</template></small></span>
                  <CheckCircleIcon v-if="course.completed" :size="20" class="chapter-course-done" aria-hidden="true" />
                  <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>
                </button>
              </div>
              <button v-if="chapter.category === 'required' && chapter.unlocked" type="button" class="chapter-exam-action" :class="{ ready: chapter.exam_status.status === 'ready' }" :disabled="chapter.exam_status.status !== 'ready'" @click="startExam(chapter.exam_config_id)">
                {{ chapterExamActionText(chapter) }}
              </button>
            </article>
          </div>

          <section v-for="group in courseGroups" :key="group.name" v-if="!pkg.chapter_mode" class="story-group" :aria-labelledby="`group-${group.name}`">
            <div class="story-group-heading">
              <h3 :id="`group-${group.name}`">{{ group.name }}</h3>
              <span>{{ group.list.filter(c => c.completed).length }}/{{ group.list.length }} 已完成</span>
            </div>
            <div class="story-list">
              <button
                v-for="course in group.list" :key="course.id"
                type="button"
                class="course-story"
                :class="{ lead: leadCourse && course.id === leadCourse.id }"
                @click="openCourse(course)"
              >
                <span class="story-number">{{ String(orderedCourses.findIndex(item => item.id === course.id) + 1).padStart(2, '0') }}</span>
                <span class="story-art">
                  <img v-if="(course.image_path || COURSE_ART[course.id])" :src="(course.image_path || COURSE_ART[course.id])" :alt="`${course.title}插画`">
                  <span v-else class="story-fallback">
                    <CheckCircleIcon v-if="course.completed" :size="28" aria-hidden="true" />
                    <VideoIcon v-else-if="course.type === 'video'" :size="28" aria-hidden="true" />
                    <BookOpenIcon v-else :size="28" aria-hidden="true" />
                  </span>
                </span>
                <span class="story-copy">
                  <span v-if="leadCourse && course.id === leadCourse.id" class="lead-label">封面课程 · 接着学习</span>
                  <span class="story-title">{{ course.title }}</span>
                  <span class="story-meta">
                    <span :class="course.category === 'optional' ? 'optional-label' : 'required-label'">{{ course.category === 'optional' ? '选修' : '必修' }}</span>
                    <span v-if="course.duration_minutes">约 {{ course.duration_minutes }} 分钟</span>
                    <span v-if="course.completed" class="completed-label">已学完</span>
                  </span>
                  <span v-if="!course.completed && course.progress_percent > 0" class="story-progress">
                    <span :style="{ width: course.progress_percent + '%' }"></span>
                  </span>
                </span>
                <span class="story-action" :class="{ completed: course.completed }">
                  <CheckCircleIcon v-if="course.completed" :size="21" aria-hidden="true" />
                  <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>
                </span>
              </button>
            </div>
          </section>
        </section>
      </template>
    </main>

    <button v-if="showBackTop && pkg && !pkg.chain_locked" type="button" class="magazine-back-top" @click="scrollTop" title="回到顶部" aria-label="回到顶部">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 14 6-6 6 6"/></svg>
    </button>

    <div v-if="pkg" class="magazine-exam-dock">
      <div class="magazine-shell exam-inner">
        <button type="button" class="magazine-record-button" @click="showRecords = true" title="我的成绩记录" aria-label="我的成绩记录">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M8 21h8M12 17v4M7 4h10v4a5 5 0 0 1-10 0z"/><path d="M7 5H4a2 2 0 0 0 2 4h1M17 5h3a2 2 0 0 1-2 4h-1"/>
          </svg>
        </button>
        <div class="exam-progress-copy">
          <span>{{ dockChapter ? (pkg.exam_status.status === 'ready' ? '本章课程已完成' : '当前章节') : '本期学习' }}</span>
          <strong>{{ dockChapter ? `${dockChapter.title.split('｜')[0]} · ${dockChapter.completed_courses}/${dockChapter.course_count}课` : `${pkg.completed_courses}/${pkg.total_courses}` }}</strong>
        </div>
        <button v-if="pkg.exam_status.status === 'passed'" disabled class="magazine-exam-button passed">已通过 {{ pkg.exam_status.percentage }}分</button>
        <button v-else-if="pkg.exam_status.status === 'cooldown'" disabled class="magazine-exam-button cooldown">冷却中 {{ cooldownText }}</button>
        <button v-else-if="pkg.exam_status.status === 'ready'" type="button" class="magazine-exam-button primary" @click="startExam()" :disabled="startingExam" :aria-label="dockChapter ? `参加${dockChapter.title}考试` : '参加课包考试'">
          {{ startingExam ? '正在进入…' : pkg.chapter_mode ? '本章小考' : '去考试' }}
        </button>
        <button v-else disabled class="magazine-exam-button locked">
          {{ pkg.chain_locked ? '未解锁' : pkg.exam_status.status === 'no_exam' ? '考试未配置' : `还差 ${pkg.exam_status.remaining_courses} 门` }}
        </button>
      </div>
    </div>

    <div v-if="showRecords" class="magazine-records-overlay" @click.self="showRecords = false">
      <div class="magazine-records-modal" role="dialog" aria-modal="true" aria-labelledby="records-title">
        <div class="records-heading">
          <h3 id="records-title">我的成绩记录</h3>
          <button type="button" class="magazine-modal-close" @click="showRecords = false" aria-label="关闭成绩记录">×</button>
        </div>
        <div v-if="results.length === 0" class="magazine-no-records">暂无考试记录</div>
        <div v-else>
          <div v-for="r in results" :key="r.id" class="magazine-record-row">
            <div>
              <p>{{ r.exam_name || '未知试卷' }}</p>
              <small>{{ formatTime(r.created_at) }}</small>
            </div>
            <div class="record-result">
              <strong :class="r.passed ? 'record-passed' : 'record-failed'">{{ r.percentage }}分</strong>
              <small :class="r.passed ? 'record-passed' : 'record-failed'">{{ r.passed ? '及格' : '未及格' }}</small>
            </div>
          </div>
        </div>
        <button type="button" class="magazine-record-detail" @click="router.push('/mine')">查看答题明细</button>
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

const today = new Date()
const issueLabel = `${today.getFullYear()} 年 ${today.getMonth() + 1} 月`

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
const leadCourse = computed(() => orderedCourses.value.find(c => !c.completed && !c.locked) || orderedCourses.value[0] || null)
const chapterList = computed(() => {
  if (!pkg.value || !pkg.value.chapter_mode) return []
  return (pkg.value.chapters || []).map(chapter => ({
    ...chapter,
    courses: pkg.value.courses.filter(c => c.chapter_id === chapter.id),
  }))
})
const dockChapter = computed(() => {
  if (!pkg.value?.chapter_mode) return null
  return chapterList.value.find(ch => ch.id === pkg.value.exam_status.chapter_id)
    || chapterList.value.find(ch => ch.exam_status.status === 'ready')
    || null
})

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
  router.replace(`/learn/package/${p.key}`)
}

function openCourse(course) {
  if (course.locked) {
    showToast('请先通过上一必修章节考试', 'warning')
    return
  }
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
.magazine-page {
  --ink: #2f2118;
  --paper: #f6f3ed;
  --violet: #64300f;
  --lavender: #f1e7d8;
  --signal: #64300f;
  --muted: #57493f;
  --line: #e4dcd0;
  --surface: #fffdf9;
  --gold: #e8a93c;
  min-height: 100vh;
  background: var(--paper);
  color: var(--ink);
}
.magazine-page button,
.magazine-page input { font: inherit; }
.magazine-page ::selection { background: #f9e8bd; color: var(--ink); }
.magazine-shell { width: 100%; max-width: 1160px; margin: 0 auto; padding-left: clamp(20px, 4vw, 48px); padding-right: clamp(20px, 4vw, 48px); }
.magazine-topbar { background: rgba(255,250,242,.92); border-bottom: 1px solid var(--line); }
.topbar-inner { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 76px; padding-top: 12px; padding-bottom: 12px; }
.brand-lockup { display: flex; align-items: center; gap: 11px; font-size: 16px; font-weight: 800; }
.magazine-logo { width: 43px; height: 43px; object-fit: cover; border-radius: 13px; }
.magazine-user { text-align: right; font-size: 13px; font-weight: 700; }
.magazine-user small { display: block; margin-top: 2px; color: var(--muted); font-size: 11px; font-weight: 500; font-variant-numeric: tabular-nums; }
.magazine-main { padding-top: 32px; padding-bottom: 190px; }

.magazine-cover { overflow: hidden; border-radius: 26px; background: var(--ink); color: #fff9ed; box-shadow: 0 20px 45px rgba(47,33,24,.14); }
.cover-main { position: relative; display: flex; align-items: center; min-height: 292px; padding: 40px 300px 40px 42px; }
.cover-copy { position: relative; z-index: 2; }
.issue-label { margin: 0 0 16px; color: #edc77d; font-size: 12px; font-weight: 600; }
.magazine-cover h1 { margin: 0; font-size: clamp(34px,4vw,48px); line-height: 1.16; font-weight: 650; letter-spacing: -.03em; }
.cover-deck { max-width: 430px; margin: 18px 0 0; color: #d8cabe; font-size: 14px; line-height: 1.8; }
.cover-figure { position: absolute; z-index: 1; right: 28px; bottom: 0; height: 258px; max-width: 250px; object-fit: contain; object-position: right bottom; }
.cover-footer { display: flex; align-items: center; gap: 10px; min-height: 54px; padding: 12px 28px; border-top: 1px solid rgba(255,255,255,.12); background: rgba(255,255,255,.04); color: #d8cabe; font-size: 12px; }
.cover-footer strong { color: #fff9ed; font-size: 13px; }
.cover-progress { margin-left: auto; color: #edc77d; font-variant-numeric: tabular-nums; }

.package-tabs { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 6px; margin: 22px 0; padding: 5px; border: 1px solid var(--line); border-radius: 15px; background: #f0ebe2; }
.package-tabs button { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 52px; padding: 10px 16px; border: 0; border-radius: 11px; background: transparent; color: var(--ink); text-align: left; transition: background .2s,color .2s,box-shadow .2s; }
.package-tabs button.selected { background: var(--ink); color: #fffaf2; box-shadow: 0 6px 16px rgba(47,33,24,.14); }
.package-tabs button > span { font-size: 14px; font-weight: 700; }
.package-tabs small { color: var(--muted); font-size: 11px; white-space: nowrap; }
.package-tabs button.selected small { color: #edc77d; }

.issue-progress { display: grid; grid-template-columns: 130px 1fr; gap: 24px; align-items: center; margin-bottom: 32px; padding: 22px 24px; border: 1px solid var(--line); border-radius: 17px; background: var(--surface); }
.progress-copy p { margin: 0 0 5px; color: var(--muted); font-size: 12px; font-weight: 700; }
.progress-copy strong { font-size: 42px; line-height: 1; font-variant-numeric: tabular-nums; }
.progress-copy strong span { margin-left: 4px; color: var(--muted); font-size: 20px; font-weight: 500; }
.progress-story > p { margin: 0 0 12px; color: #4f4138; font-size: 13px; line-height: 1.65; }
.magazine-progress { height: 8px; overflow: hidden; border-radius: 8px; background: #ece4d8; }
.magazine-progress > span { display: block; height: 100%; border-radius: inherit; background: var(--gold); transition: width .3s ease; }
.magazine-progress > span.complete { background: #20543d; }

.contents-heading { display: flex; align-items: baseline; justify-content: space-between; gap: 16px; padding-bottom: 15px; border-bottom: 1px solid var(--line); }
.contents-heading h2,
.story-group-heading h3,
.magazine-locked h2 { margin: 0; font-weight: 750; }
.contents-heading h2 { font-size: 28px; letter-spacing: -.02em; }
.contents-heading > span { color: var(--muted); font-size: 12px; }
.story-group { margin-top: 26px; }
.story-group-heading { display: flex; align-items: baseline; justify-content: space-between; gap: 16px; margin-bottom: 12px; }
.story-group-heading h3 { font-size: 20px; }
.story-group-heading > span { color: var(--muted); font-size: 11px; font-variant-numeric: tabular-nums; }
.story-list { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 12px; }
.course-story { display: flex; align-items: center; gap: 13px; width: 100%; min-height: 108px; padding: 16px; border: 1px solid var(--line); border-radius: 16px; background: var(--surface); color: var(--ink); text-align: left; transition: transform .2s,box-shadow .2s,border-color .2s; }
.course-story:hover { transform: translateY(-2px); border-color: #d6c3a5; box-shadow: 0 12px 28px rgba(60,42,26,.08); }
.course-story.lead { grid-column: 1/-1; margin: 0 0 4px; padding: 20px; border-color: #e5c98f; background: #fffaf0; }
.story-number { width: 26px; flex-shrink: 0; align-self: flex-start; padding-top: 4px; color: #8a6b46; font-size: 13px; font-weight: 800; font-variant-numeric: tabular-nums; }
.course-story.lead .story-number { color: var(--violet); font-size: 18px; padding-top: 0; }
.story-art { display: block; width: 68px; height: 68px; flex-shrink: 0; overflow: hidden; border-radius: 13px; background: #f1e7d8; }
.course-story.lead .story-art { width: 88px; height: 88px; }
.story-art img { display: block; width: 100%; height: 100%; object-fit: cover; }
.story-fallback { display: flex; align-items: center; justify-content: center; width: 100%; height: 100%; color: var(--violet); }
.story-copy { display: block; flex: 1; min-width: 0; }
.lead-label { display: block; margin-bottom: 5px; color: var(--signal); font-size: 11px; font-weight: 800; }
.story-title { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; font-size: 14px; font-weight: 750; line-height: 1.5; }
.course-story.lead .story-title { font-size: 18px; line-height: 1.4; }
.story-meta { display: flex; flex-wrap: wrap; gap: 4px 10px; margin-top: 7px; color: var(--muted); font-size: 11px; }
.required-label { color: #8f3f35; font-weight: 750; }
.optional-label { color: #496f88; font-weight: 750; }
.completed-label { color: #20543d; }
.story-progress { display: block; width: 96px; height: 5px; margin-top: 9px; overflow: hidden; border-radius: 5px; background: #ece4d8; }
.story-progress > span { display: block; height: 100%; border-radius: inherit; background: var(--gold); }
.story-action { width: 22px; flex-shrink: 0; color: #766553; }
.story-action svg { display: block; width: 21px; height: 21px; }
.story-action.completed { color: #20543d; }

.magazine-loading,
.magazine-empty,
.magazine-locked { padding: 52px 24px; border: 1px solid var(--line); border-radius: 17px; background: var(--surface); text-align: center; }
.magazine-empty { display: flex; flex-direction: column; align-items: center; gap: 12px; color: var(--muted); }
.magazine-empty p,
.magazine-locked p { margin: 8px 0 0; color: var(--muted); font-size: 13px; }
.magazine-locked h2 { font-size: 24px; }

.magazine-exam-dock { position: fixed; z-index: 60; left: 0; right: 0; bottom: calc(78px + env(safe-area-inset-bottom)); color: #fff; pointer-events: none; }
.exam-inner { display: flex; align-items: center; gap: 14px; margin-bottom: 10px; padding-top: 12px; padding-bottom: 12px; border-radius: 17px; background: rgba(47,33,24,.97); box-shadow: 0 12px 32px rgba(47,33,24,.2); pointer-events: auto; }
.magazine-record-button { display: flex; align-items: center; justify-content: center; width: 44px; height: 44px; flex-shrink: 0; border: 1px solid rgba(237,199,125,.45); border-radius: 12px; background: transparent; color: #edc77d; }
.magazine-record-button svg { width: 21px; height: 21px; }
.exam-progress-copy { flex: 1; min-width: 0; display: block; }
.exam-progress-copy > span { display: block; overflow: hidden; color: #d8cabe; font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.exam-progress-copy strong { display: block; margin-top: 3px; font-size: 14px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.magazine-exam-button { min-height: 44px; flex-shrink: 0; border: 0; border-radius: 12px; padding: 0 18px; font-size: 13px; font-weight: 800; white-space: nowrap; }
.magazine-exam-button.primary { background: #f1bd5c; color: var(--ink); }
.magazine-exam-button.passed { background: #e0eee5; color: #20543d; }
.magazine-exam-button.cooldown { background: #f7e5e1; color: #8f3f35; }
.magazine-exam-button.locked { background: #4f4138; color: #d8cabe; }
.magazine-back-top { position: fixed; z-index: 50; right: 20px; bottom: calc(164px + env(safe-area-inset-bottom)); display: flex; align-items: center; justify-content: center; width: 44px; height: 44px; border: 1px solid var(--line); border-radius: 50%; background: var(--surface); color: var(--ink); box-shadow: 0 8px 20px rgba(60,42,26,.1); }
.magazine-back-top svg { width: 20px; height: 20px; }

.magazine-records-overlay { position: fixed; z-index: 100; inset: 0; display: flex; align-items: center; justify-content: center; padding: 20px; background: rgba(47,33,24,.52); backdrop-filter: blur(6px); }
.magazine-records-modal { width: 100%; max-width: 520px; max-height: 80vh; overflow-y: auto; border-radius: 20px; background: var(--surface); padding: 24px; box-shadow: 0 24px 60px rgba(47,33,24,.24); }
.records-heading { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; }
.records-heading h3 { margin: 0; font-size: 23px; }
.magazine-modal-close { width: 40px; height: 40px; border: 0; border-radius: 12px; background: #f0ebe2; color: var(--ink); font-size: 23px; }
.magazine-no-records { padding: 30px 0; color: var(--muted); text-align: center; }
.magazine-record-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 14px 0; border-top: 1px solid var(--line); }
.magazine-record-row p { margin: 0; font-size: 13px; font-weight: 700; }
.magazine-record-row small { display: block; margin-top: 4px; color: var(--muted); font-size: 11px; }
.record-result { text-align: right; }
.record-result strong { font-size: 15px; }
.record-passed { color: #20543d; }
.record-failed { color: #b54a42; }
.magazine-record-detail { width: 100%; min-height: 44px; margin-top: 18px; border: 0; border-radius: 12px; background: var(--ink); color: #fff; font-size: 13px; font-weight: 750; }

.chapter-directory { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 16px; margin-top: 22px; align-items: start; }
.chapter-block { padding: 20px; border: 1px solid var(--line); border-radius: 17px; background: var(--surface); }
.chapter-block.passed { border-color: #b9d4c4; }
.chapter-block.locked { color: var(--muted); background: #f0ebe2; }
.chapter-block-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; padding: 0 0 14px; }
.chapter-block-head p { margin: 0 0 5px; color: var(--signal); font-size: 11px; font-weight: 800; }
.chapter-block-head h3 { margin: 0; font-size: 21px; line-height: 1.4; }
.chapter-block-head > div > span { display: block; margin-top: 6px; color: var(--muted); font-size: 11px; }
.chapter-block-head > strong { flex-shrink: 0; padding: 5px 9px; border-radius: 9px; background: #f1e7d8; color: var(--violet); font-size: 11px; }
.chapter-course { display: flex; align-items: center; gap: 11px; width: 100%; min-height: 72px; padding: 11px 0; border: 0; border-top: 1px solid var(--line); background: transparent; color: var(--ink); text-align: left; }
.chapter-course:hover { color: var(--violet); }
.chapter-course-art { display: flex; align-items: center; justify-content: center; width: 52px; height: 52px; flex-shrink: 0; overflow: hidden; border-radius: 12px; background: #f1e7d8; color: var(--violet); }
.chapter-course-art img { width: 100%; height: 100%; object-fit: cover; }
.chapter-course > span:nth-child(2) { flex: 1; min-width: 0; }
.chapter-course strong,
.chapter-course small { display: block; }
.chapter-course strong { font-size: 13px; line-height: 1.5; }
.chapter-course small { margin-top: 4px; color: var(--muted); font-size: 11px; }
.chapter-course > svg { width: 20px; height: 20px; flex-shrink: 0; }
.chapter-course-done { color: #20543d; }
.chapter-locked-note { padding: 10px 0 4px; color: var(--muted); font-size: 12px; }
.chapter-exam-action { width: 100%; min-height: 44px; margin-top: 12px; padding: 9px 12px; border: 1px solid var(--line); border-radius: 12px; background: #f0ebe2; color: var(--muted); font-size: 12px; font-weight: 750; line-height: 1.6; }
.chapter-exam-action.ready { border-color: #f1bd5c; background: #f1bd5c; color: var(--ink); }
.chapter-exam-action:disabled { opacity: 1; }

button:focus-visible { outline: 3px solid rgba(232,169,60,.5); outline-offset: 3px; }

@media (max-width: 900px) {
  .story-list,
  .chapter-directory { grid-template-columns: 1fr; }
  .course-story.lead { grid-column: auto; }
  .cover-main { padding-right: 240px; }
  .cover-figure { right: 8px; max-width: 215px; }
}
@media (max-width: 600px) {
  .magazine-shell { padding-left: 16px; padding-right: 16px; }
  .topbar-inner { min-height: 66px; }
  .magazine-logo { width: 40px; height: 40px; }
  .brand-lockup { font-size: 14px; }
  .magazine-main { padding-top: 20px; }
  .magazine-cover { border-radius: 22px; }
  .cover-main { min-height: 250px; padding: 28px 142px 28px 24px; }
  .issue-label { margin-bottom: 12px; font-size: 11px; }
  .magazine-cover h1 { font-size: 34px; }
  .cover-deck { margin-top: 14px; font-size: 12px; }
  .cover-figure { right: 0; height: 210px; max-width: 150px; }
  .cover-footer { padding: 11px 18px; }
  .package-tabs button { padding: 10px 12px; }
  .issue-progress { grid-template-columns: 92px 1fr; gap: 14px; padding: 18px; }
  .progress-copy strong { font-size: 36px; }
  .contents-heading h2 { font-size: 25px; }
  .course-story.lead { padding: 16px; }
  .course-story.lead .story-art { width: 72px; height: 72px; }
  .exam-inner { gap: 10px; margin-bottom: 8px; padding: 10px 12px; }
  .magazine-exam-button { padding-left: 14px; padding-right: 14px; }
}
@media (max-width: 380px) {
  .cover-main { min-height: 238px; padding-right: 118px; }
  .magazine-cover h1 { font-size: 31px; }
  .cover-figure { max-width: 126px; height: 194px; }
  .package-tabs button { padding-left: 9px; padding-right: 9px; }
  .package-tabs small { font-size: 10px; }
  .issue-progress { grid-template-columns: 82px 1fr; gap: 12px; }
  .course-story { gap: 9px; padding: 13px; }
  .story-number { width: 20px; }
  .story-art { width: 58px; height: 58px; }
}
@media (prefers-reduced-motion: reduce) {
  .magazine-progress > span,
  .course-story,
  .package-tabs button { transition: none; }
}
</style>
