<template>
  <div class="mag-page" :class="{ 'course-is-locked': course && course.locked }">
    <header class="mag-topbar">
      <div class="mag-shell mag-topbar-inner">
        <button type="button" class="mag-back" @click="goBack" aria-label="返回课程列表">
          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"/></svg>
        </button>
        <span class="course-top-title">课程学习</span>
        <span class="course-status" :class="{ done: completed }">{{ course && course.locked ? '未解锁' : completed ? '已完成' : '学习中' }}</span>
      </div>
    </header>

    <main class="mag-shell course-main">
      <div v-if="loading" class="course-notice">正在打开课程…</div>
      <div v-else-if="!course" class="course-notice">
        <h1>课程不存在或已下线</h1>
        <button type="button" class="mag-primary" @click="goBack">返回课程列表</button>
      </div>

      <template v-else>
        <header class="course-heading">
          <p>{{ course.category === 'optional' ? '选修课' : '必修课' }} · {{ course.type === 'video' ? '视频课程' : '图文课程' }}</p>
          <h1 class="mag-serif">{{ course.title }}</h1>
          <div class="course-byline">
            <span v-if="course.duration_minutes">约 {{ course.duration_minutes }} 分钟</span>
            <span>{{ nickname || '学员' }} · UID {{ uid }}</span>
          </div>
        </header>

        <section v-if="course.locked" class="locked-chapter-notice">
          <h2 class="mag-serif">本章尚未解锁</h2>
          <p>通过上一必修章节考试后，即可学习本课程。</p>
          <button type="button" class="mag-primary" @click="goBack">返回章节目录</button>
        </section>

        <section v-if="course.type === 'video'" class="video-chapter" aria-label="视频课程">
          <div ref="playerRef" class="mag-player">
            <video
              ref="videoRef"
              :src="course.video_path"
              playsinline
              class="w-full max-h-[60vh] bg-black"
              @timeupdate="onTimeUpdate"
              @play="onPlay"
              @pause="onPauseOrEnd"
              @ended="onPauseOrEnd"
              @ratechange="onRateChange"
              @loadedmetadata="onLoadedMetadata"
              @click="togglePlay"
            ></video>
            <button v-if="!isPlaying" type="button" class="player-cover" @click="togglePlay" aria-label="播放">
              <span class="player-play-icon"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></span>
            </button>
            <div class="player-controls">
              <input type="range" class="player-seek w-full" min="0" :max="videoDuration || 0" step="0.1" :value="currentTime" @input="onSeek" aria-label="播放进度">
              <div class="player-control-row">
                <button type="button" @click="togglePlay" aria-label="播放/暂停">
                  <svg v-if="isPlaying" viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>
                  <svg v-else viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
                </button>
                <span class="player-time">{{ fmtTime(currentTime) }} / {{ fmtTime(videoDuration) }}</span>
                <span class="flex-1"></span>
                <button type="button" class="player-rate" @click="cycleRate">{{ playbackRate }}x</button>
                <button type="button" @click="toggleFullscreen" aria-label="全屏（手机横屏）">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5"/></svg>
                </button>
              </div>
            </div>
          </div>
          <div class="watch-progress">
            <strong>{{ completed ? '已完成' : Math.floor(progressPercent) + '%' }}</strong>
            <div class="mag-track"><span :class="{ complete: completed }" :style="{ width: Math.min(100, progressPercent) + '%' }"></span></div>
            <small>看到 90% 即完成 · 切出页面自动暂停</small>
          </div>
          <article v-if="course.content" class="article-content video-article" v-html="course.content"></article>
        </section>

        <article v-else class="article-sheet">
          <div class="reading-progress">
            <div>
              <span>{{ completed ? '学习时长已达标' : '阅读进度' }}</span>
              <strong v-if="!completed">{{ remainText }}</strong>
              <strong v-else>100%</strong>
            </div>
            <div class="mag-track"><span :class="{ complete: completed }" :style="{ width: Math.min(100, progressPercent) + '%' }"></span></div>
          </div>
          <div class="article-content" v-html="course.content"></div>
          <p v-if="!completed" class="reading-note">停留在本页面即可累计学习时长，切出页面暂停计时</p>
        </article>

        <section class="course-social" aria-label="课程互动">
          <button type="button" class="act-btn like-act-btn" :class="{ on: social.my_value === 1 }" :disabled="socialPending" @click="toggleLike(1)" :aria-pressed="social.my_value === 1" :aria-label="social.my_value === 1 ? '取消点赞' : '点赞'">
            <span class="like-icon"><svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z"/></svg><span v-if="likeBurst" :key="likeBurst" class="like-burst" aria-hidden="true"><i v-for="n in 6" :key="n" :style="{ '--x': `${Math.cos((n - 1) * Math.PI / 3) * 36}px`, '--y': `${Math.sin((n - 1) * Math.PI / 3) * 36}px` }"></i></span></span>
            <RollingNumber :value="social.likes" />
          </button>
          <button type="button" class="act-btn" :class="{ on: social.my_value === -1 }" :disabled="socialPending" @click="toggleLike(-1)" :aria-pressed="social.my_value === -1" :aria-label="social.my_value === -1 ? '取消点踩' : '点踩'">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="dislike-icon"><path d="M7 10v11H4a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h3z"/><path d="M7 10l4-7a2 2 0 0 1 2 2v4h6.5a2 2 0 0 1 2 2.4l-1.5 7a2 2 0 0 1-2 1.6H7z"/></svg>
            <RollingNumber :value="social.dislikes" />
          </button>
          <button type="button" class="act-btn" :class="{ on: showComments }" @click="showComments = !showComments" aria-label="评论">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-8 8H4l2-3a8 8 0 1 1 15-5z"/></svg>
            <span>{{ social.comment_count }}</span>
          </button>
        </section>

        <section v-if="showComments" class="comments-section" aria-labelledby="comments-title">
          <h2 id="comments-title" class="mag-serif">课程评论 <span>{{ social.comment_count }}</span></h2>
          <div class="comment-form">
            <input v-model="commentInput" type="text" maxlength="500" placeholder="写下你的学习心得…" @keyup.enter="submitComment">
            <button type="button" class="mag-primary" @click="submitComment" :disabled="commentSending || !commentInput.trim()">{{ commentSending ? '发送中' : '发送' }}</button>
          </div>
          <div v-if="social.comments.length === 0" class="comments-empty">
            <MessageCircleIcon :size="34" aria-hidden="true" />
            <p>还没有评论，来写下第一条。</p>
          </div>
          <div v-else>
            <article v-for="c in social.comments" :key="c.id" class="comment-row">
              <div><strong>{{ c.nickname || '学员' }}</strong><time>{{ formatTime(c.created_at) }}</time></div>
              <p>{{ c.content }}</p>
            </article>
          </div>
        </section>

        <section v-if="completed" class="course-completed">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m8 12.5 3 3 5-6"/></svg>
          <div><h2 class="mag-serif">本课已完成</h2><p>全部必修课完成后解锁考试。</p></div>
          <button type="button" class="mag-primary" @click="goBack">返回目录</button>
        </section>

        <section v-if="otherCourses.length" class="other-courses" aria-labelledby="other-courses-title">
          <div class="other-heading"><h2 id="other-courses-title" class="mag-serif">继续阅读</h2><span>{{ otherCourses.length }} 门</span></div>
          <button v-for="c in otherCourses" :key="c.id" type="button" class="other-course" @click="goCourse(c)">
            <span class="other-art">
              <img v-if="(c.image_path || COURSE_ART[c.id])" :src="(c.image_path || COURSE_ART[c.id])" :alt="`${c.title}插画`">
              <span v-else>
                <CheckCircleIcon v-if="c.completed" :size="24" aria-hidden="true" />
                <VideoIcon v-else-if="c.type === 'video'" :size="24" aria-hidden="true" />
                <BookOpenIcon v-else :size="24" aria-hidden="true" />
              </span>
            </span>
            <span class="other-copy">
              <strong>{{ c.title }}</strong>
              <small>{{ c.type === 'video' ? '视频课' : '图文课' }}<template v-if="c.duration_minutes"> · 约 {{ c.duration_minutes }} 分钟</template></small>
            </span>
            <span class="other-state" :class="{ done: c.completed }">
              <svg v-if="c.completed" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13l4 4L19 7"/></svg>
              <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg>
            </span>
          </button>
        </section>
      </template>
    </main>

    <BottomNav active="learn" :uid="uid" />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, inject } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { MessageCircleIcon, BookOpenIcon, VideoIcon, CheckCircleIcon } from 'naive-icons-vue'
import BottomNav from '../components/BottomNav.vue'
import RollingNumber from '../components/RollingNumber.vue'

const route = useRoute()
const router = useRouter()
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

const courseId = parseInt(route.params.id)
const uid = ref('')
const nickname = ref('')
const course = ref(null)
const otherCourses = ref([])
const loading = ref(true)
const completed = ref(false)
const progressPercent = ref(0)
const watchedSeconds = ref(0)

const social = ref({ likes: 0, dislikes: 0, my_value: 0, comments: [], comment_count: 0 })
const showComments = ref(false)
const commentInput = ref('')
const commentSending = ref(false)
const socialPending = ref(false)
const likeBurst = ref(0)

const videoRef = ref(null)
const playerRef = ref(null)
const videoDuration = ref(0)
const isPlaying = ref(false)
const currentTime = ref(0)
const playbackRate = ref(1)
let lastTime = 0
let playing = false
let reportTimer = null
let heartbeatTimer = null

function togglePlay() {
  const v = videoRef.value
  if (!v) return
  if (v.paused) v.play()
  else v.pause()
}

function onSeek(e) {
  const v = videoRef.value
  if (!v) return
  v.currentTime = Number(e.target.value)
  currentTime.value = Number(e.target.value)
}

function cycleRate() {
  const v = videoRef.value
  if (!v) return
  const rates = [1, 1.5, 2]
  playbackRate.value = rates[(rates.indexOf(playbackRate.value) + 1) % rates.length]
  v.playbackRate = playbackRate.value
}

function fmtTime(sec) {
  if (!sec || !isFinite(sec)) return '0:00'
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

async function toggleFullscreen() {
  const el = playerRef.value
  const v = videoRef.value
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen()
    } else if (el && el.requestFullscreen) {
      await el.requestFullscreen()
      if (screen.orientation && screen.orientation.lock) {
        try { await screen.orientation.lock('landscape') } catch (e) { /* iOS 等不支持时忽略 */ }
      }
    } else if (v && v.webkitEnterFullscreen) {
      v.webkitEnterFullscreen()
    }
  } catch (e) {
    if (v && v.webkitEnterFullscreen) v.webkitEnterFullscreen()
  }
}

function onFullscreenChange() {
  if (!document.fullscreenElement && screen.orientation && screen.orientation.unlock) {
    try { screen.orientation.unlock() } catch (e) { /* ignore */ }
  }
}

const requiredSeconds = computed(() => (course.value ? (course.value.duration_minutes || 0) * 60 : 0))

const remainText = computed(() => {
  const remain = Math.max(0, requiredSeconds.value - watchedSeconds.value)
  const m = Math.floor(remain / 60)
  const s = Math.ceil(remain % 60)
  return m > 0 ? `${m} 分 ${s} 秒` : `${s} 秒`
})

function goBack() {
  router.push('/learn')
}

function goCourse(c) {
  router.push(`/learn/course/${c.id}`)
}

function formatTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return `${d.getMonth() + 1}-${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

async function loadCourse() {
  try {
    const res = await fetch(`/api/learn/home?uid=${encodeURIComponent(uid.value)}`)
    const data = await res.json()
    if (data.success) {
      for (const pkg of data.data.packages || []) {
        const found = (pkg.courses || []).find(c => c.id === courseId)
        if (found) {
          course.value = found
          otherCourses.value = (pkg.courses || []).filter(c => c.id !== courseId)
          watchedSeconds.value = found.watched_seconds || 0
          progressPercent.value = found.progress_percent || 0
          completed.value = !!found.completed
          break
        }
      }
    }
  } catch (e) {
    console.error('加载课程失败', e)
    showToast('网络错误，请稍后重试', 'error')
  } finally {
    loading.value = false
  }
}

async function loadSocial() {
  try {
    const res = await fetch(`/api/learn/social?course_id=${courseId}&uid=${encodeURIComponent(uid.value)}`)
    const data = await res.json()
    if (data.success) social.value = data.data
  } catch (e) { /* 忽略 */ }
}

async function toggleLike(v) {
  if (socialPending.value) return
  const before = { ...social.value }
  const nextValue = social.value.my_value === v ? 0 : v
  const optimistic = { ...social.value, my_value: nextValue }
  if (social.value.my_value === 1) optimistic.likes--
  if (social.value.my_value === -1) optimistic.dislikes--
  if (nextValue === 1) optimistic.likes++
  if (nextValue === -1) optimistic.dislikes++
  social.value = optimistic
  if (nextValue === 1) likeBurst.value++
  socialPending.value = true
  try {
    const res = await fetch('/api/learn/like', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid: uid.value, course_id: courseId, value: v })
    })
    const data = await res.json()
    if (!res.ok || !data.success) {
      social.value = before
      likeBurst.value = 0
      showToast(data.error || '操作未保存，请稍后重试', 'error')
      return
    }
    social.value = data.data
  } catch (e) {
    social.value = before
    likeBurst.value = 0
    showToast('网络错误，操作未保存', 'error')
  } finally {
    socialPending.value = false
  }
}

async function submitComment() {
  const content = commentInput.value.trim()
  if (!content || commentSending.value) return
  commentSending.value = true
  try {
    const res = await fetch('/api/learn/comment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid: uid.value, nickname: nickname.value, course_id: courseId, content })
    })
    const data = await res.json()
    if (data.success) {
      commentInput.value = ''
      showToast('评论成功', 'success')
      loadSocial()
    } else {
      showToast(data.error || '评论失败', 'error')
    }
  } catch (e) {
    showToast('网络错误', 'error')
  } finally {
    commentSending.value = false
  }
}

function onLoadedMetadata() {
  const v = videoRef.value
  if (v && v.duration && isFinite(v.duration)) {
    videoDuration.value = v.duration
  }
  lastTime = v ? v.currentTime : 0
  currentTime.value = v ? v.currentTime : 0
}

function onPlay() {
  playing = true
  isPlaying.value = true
  lastTime = videoRef.value ? videoRef.value.currentTime : 0
}

function onTimeUpdate() {
  const v = videoRef.value
  if (!v) return
  const cur = v.currentTime
  currentTime.value = cur
  if (!playing) return
  const delta = cur - lastTime
  lastTime = cur
  if (delta > 0 && delta < 2) {
    watchedSeconds.value += delta
    updatePercent()
  }
}

function updatePercent() {
  const base = videoDuration.value > 0 ? videoDuration.value : requiredSeconds.value
  if (base > 0) {
    progressPercent.value = Math.min(100, watchedSeconds.value / base * 100)
  }
}

function onRateChange() {
  const v = videoRef.value
  if (v && v.playbackRate > 2) {
    v.playbackRate = 2
    showToast('倍速最高 2x', 'warning')
  }
}

function onPauseOrEnd() {
  playing = false
  isPlaying.value = false
  reportVideoProgress()
}

async function reportVideoProgress() {
  if (!course.value || course.value.type !== 'video' || completed.value) return
  try {
    const res = await fetch('/api/learn/video-progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        uid: uid.value,
        nickname: nickname.value,
        course_id: courseId,
        watched_seconds: Math.round(watchedSeconds.value * 10) / 10,
        progress_percent: Math.round(progressPercent.value * 10) / 10
      })
    })
    const data = await res.json()
    if (data.success && data.data) {
      progressPercent.value = Math.max(progressPercent.value, data.data.progress_percent)
      watchedSeconds.value = Math.max(watchedSeconds.value, data.data.watched_seconds)
      if (data.data.completed && !completed.value) {
        completed.value = true
        if (videoRef.value) videoRef.value.pause()
      }
    }
  } catch (e) {
    console.error('上报视频进度失败', e)
  }
}

async function sendHeartbeat() {
  if (completed.value || document.visibilityState !== 'visible') return
  try {
    const res = await fetch('/api/learn/heartbeat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid: uid.value, nickname: nickname.value, course_id: courseId, seconds: 5 })
    })
    const data = await res.json()
    if (data.success && data.data) {
      watchedSeconds.value = data.data.watched_seconds
      progressPercent.value = data.data.progress_percent
      if (data.data.completed && !completed.value) {
        completed.value = true
        showToast('本课程学习完成！', 'success')
      }
    }
  } catch (e) {
    console.error('心跳上报失败', e)
  }
}

function onVisibilityChange() {
  if (document.visibilityState !== 'visible') {
    if (videoRef.value && !videoRef.value.paused) {
      videoRef.value.pause()
    }
  }
}

onMounted(() => {
  if (route.query.uid) {
    uid.value = String(route.query.uid)
    if (route.query.nickname) nickname.value = String(route.query.nickname)
    try { localStorage.setItem('learn_user', JSON.stringify({ name: nickname.value, uid: uid.value })) } catch (e) { /* ignore */ }
  }
  if (!uid.value) {
    try {
      const saved = JSON.parse(localStorage.getItem('learn_user') || 'null')
      if (saved && saved.uid) {
        uid.value = saved.uid
        nickname.value = saved.name || ''
      }
    } catch (e) { /* ignore */ }
  }
  if (!uid.value) {
    showToast('请先填写昵称和UID', 'warning')
    router.push('/')
    return
  }
  document.addEventListener('visibilitychange', onVisibilityChange)
  document.addEventListener('fullscreenchange', onFullscreenChange)
  loadCourse().then(() => {
    loadSocial()
    if (course.value && course.value.type === 'video') {
      reportTimer = setInterval(() => {
        if (playing) reportVideoProgress()
      }, 10000)
    } else if (course.value && course.value.type === 'article') {
      heartbeatTimer = setInterval(sendHeartbeat, 5000)
    }
  })
})

onUnmounted(() => {
  document.removeEventListener('visibilitychange', onVisibilityChange)
  document.removeEventListener('fullscreenchange', onFullscreenChange)
  if (reportTimer) clearInterval(reportTimer)
  if (heartbeatTimer) clearInterval(heartbeatTimer)
  if (course.value && course.value.type === 'video' && watchedSeconds.value > 0) {
    const body = JSON.stringify({
      uid: uid.value, nickname: nickname.value, course_id: courseId,
      watched_seconds: Math.round(watchedSeconds.value * 10) / 10,
      progress_percent: Math.round(progressPercent.value * 10) / 10
    })
    if (navigator.sendBeacon) {
      navigator.sendBeacon('/api/learn/video-progress', new Blob([body], { type: 'application/json' }))
    }
  }
})
</script>

<style scoped>
.course-top-title { flex: 1; font-size: 13px; font-weight: 800; }
.course-status { flex-shrink: 0; padding: 5px 8px; border: 1px solid var(--mag-ink); font-size: 11px; font-weight: 750; }
.course-status.done { border-color: #317454; color: #317454; }
.course-main { padding-top: 22px; padding-bottom: 110px; }
.course-notice { padding: 60px 20px; border: 2px solid var(--mag-ink); background: #fff; text-align: center; }
.course-notice h1 { margin: 0 0 20px; font-family: 'Songti SC', 'SimSun', serif; font-size: 24px; }
.locked-chapter-notice { padding: 32px 20px; border: 2px solid var(--mag-ink); background: var(--mag-lavender); text-align: center; }
.locked-chapter-notice h2 { margin: 0; font-size: 27px; }
.locked-chapter-notice p { margin: 8px 0 18px; font-size: 12px; }
.course-is-locked .video-chapter,
.course-is-locked .article-sheet,
.course-is-locked .course-social,
.course-is-locked .comments-section,
.course-is-locked .course-completed { display: none; }
.course-heading { padding: 0 0 20px; border-bottom: 3px solid var(--mag-ink); margin-bottom: 18px; }
.course-heading > p { margin: 0 0 9px; color: var(--mag-teal); font-size: 11px; font-weight: 800; }
.course-heading h1 { margin: 0; font-size: 32px; line-height: 1.25; font-weight: 900; letter-spacing: -.035em; }
.course-byline { display: flex; flex-wrap: wrap; gap: 6px 16px; margin-top: 12px; color: var(--mag-muted); font-size: 11px; }

.mag-player { position: relative; overflow: hidden; border: 2px solid var(--mag-ink); background: #000; }
.mag-player video { display: block; }
.player-cover { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; border: 0; background: rgba(0,0,0,.28); }
.player-play-icon { display: flex; align-items: center; justify-content: center; width: 64px; height: 64px; border-radius: 50%; background: #fff; color: var(--mag-ink); }
.player-play-icon svg { width: 28px; height: 28px; margin-left: 3px; }
.player-controls { position: absolute; left: 0; right: 0; bottom: 0; padding: 8px 12px 7px; background: rgba(0,0,0,.88); }
.player-control-row { display: flex; align-items: center; gap: 12px; margin-top: 4px; color: #fff; }
.player-control-row button { padding: 2px; border: 0; background: transparent; color: #fff; }
.player-control-row svg { display: block; width: 20px; height: 20px; }
.player-control-row .player-rate { padding: 3px 7px; border: 1px solid #8E8E8E; font-size: 11px; font-weight: 750; }
.player-time { font-size: 11px; font-variant-numeric: tabular-nums; }
.player-seek { -webkit-appearance: none; appearance: none; height: 4px; border-radius: 0; background: #777; cursor: pointer; }
.player-seek::-webkit-slider-thumb { -webkit-appearance: none; width: 12px; height: 12px; border-radius: 50%; background: #F0CB55; }
.player-seek::-moz-range-thumb { width: 12px; height: 12px; border: none; border-radius: 50%; background: #F0CB55; }
:fullscreen video { max-height: 100vh !important; height: 100%; object-fit: contain; }
:fullscreen .mag-player { border: 0; }

.watch-progress { display: grid; grid-template-columns: 52px 1fr; gap: 8px 12px; align-items: center; padding: 13px 0 18px; }
.watch-progress strong { grid-row: span 2; color: var(--mag-violet); font-size: 18px; font-variant-numeric: tabular-nums; }
.watch-progress small { color: var(--mag-muted); font-size: 11px; }
.mag-track { height: 6px; overflow: hidden; background: #DAD9D5; }
.mag-track > span { display: block; height: 100%; background: var(--mag-violet); transition: width .3s ease; }
.mag-track > span.complete { background: #317454; }
.video-article { padding: 18px 0; border-top: 1px solid var(--mag-line); }

.article-sheet { padding: 20px 0; border-top: 1px solid var(--mag-line); background: transparent; }
.reading-progress { margin-bottom: 20px; padding-bottom: 16px; border-bottom: 1px solid var(--mag-line); }
.reading-progress > div:first-child { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin-bottom: 10px; font-size: 12px; }
.reading-progress strong { color: var(--mag-violet); font-size: 17px; font-variant-numeric: tabular-nums; }
.reading-note { margin: 20px 0 0; color: var(--mag-muted); font-size: 11px; text-align: center; }
.article-content :deep(h1),
.article-content :deep(h2),
.article-content :deep(h3) { margin: 1.4rem 0 .65rem; color: var(--mag-ink); font-family: 'Songti SC', 'SimSun', serif; font-weight: 900; line-height: 1.4; }
.article-content :deep(h1) { font-size: 26px; }
.article-content :deep(h2) { font-size: 22px; }
.article-content :deep(h3) { font-size: 18px; }
.article-content :deep(p) { margin: .8rem 0; font-size: 15px; line-height: 1.9; }
.article-content :deep(img) { max-width: 100%; margin: .8rem 0; border-radius: 0; }
.article-content :deep(ul),
.article-content :deep(ol) { margin: .8rem 0; padding-left: 1.4rem; font-size: 15px; line-height: 1.9; }
.article-content :deep(a) { color: var(--mag-violet); text-decoration: underline; }

.course-social { display: flex; align-items: center; gap: 28px; margin: 22px 0; padding: 11px 0; border-top: 1px solid var(--mag-line); border-bottom: 1px solid var(--mag-line); }
.act-btn { display: flex; align-items: center; gap: 6px; min-height: 40px; padding: 4px 2px; border: 0; background: none; color: var(--mag-muted); font-size: 13px; font-weight: 750; }
.act-btn svg { width: 22px; height: 22px; }
.act-btn:hover,
.act-btn.on { color: var(--mag-violet); }
.act-btn:disabled { opacity: .55; cursor: wait; }
.like-act-btn.on { color: #b54a42; }
.like-icon { position: relative; display: inline-flex; width: 22px; height: 22px; align-items: center; justify-content: center; }
.like-icon svg { fill: transparent; }
.like-act-btn.on .like-icon svg { fill: currentColor; animation: like-heart-in .32s cubic-bezier(.16,1,.3,1); }
.like-burst { position: absolute; inset: 0; pointer-events: none; }
.like-burst i { position: absolute; top: 8px; left: 8px; width: 5px; height: 5px; border-radius: 50%; background: #e8a93c; animation: like-particle .48s cubic-bezier(.16,1,.3,1) both; }
@keyframes like-heart-in { 0% { transform: scale(.65); } 65% { transform: scale(1.15); } 100% { transform: scale(1); } }
@keyframes like-particle { from { opacity: 1; transform: translate(0,0) scale(.65); } to { opacity: 0; transform: translate(var(--x),var(--y)) scale(0); } }
.dislike-icon { transform: scaleY(-1); }

.comments-section { margin-bottom: 24px; padding: 20px 0; border-top: 1px solid var(--mag-line); background: transparent; }
.comments-section h2 { margin: 0 0 16px; font-size: 24px; }
.comments-section h2 span { color: var(--mag-muted); font-family: inherit; font-size: 14px; }
.comment-form { display: flex; gap: 8px; margin-bottom: 16px; }
.comment-form input { flex: 1; min-width: 0; height: 42px; padding: 0 12px; border: 1px solid var(--mag-ink); border-radius: 0; background: var(--mag-paper); color: var(--mag-ink); font-size: 13px; }
.comments-empty { padding: 28px 0; color: var(--mag-muted); text-align: center; }
.comments-empty p { margin: 8px 0 0; font-size: 12px; }
.comment-row { padding: 13px 0; border-top: 1px solid var(--mag-line); }
.comment-row > div { display: flex; align-items: center; gap: 10px; }
.comment-row strong { font-size: 13px; }
.comment-row time { color: var(--mag-muted); font-size: 11px; }
.comment-row p { margin: 6px 0 0; font-size: 13px; line-height: 1.75; overflow-wrap: anywhere; }

.course-completed { display: grid; grid-template-columns: 38px 1fr; gap: 12px; align-items: center; margin: 22px 0; padding: 18px; border: 2px solid var(--mag-ink); background: var(--mag-lavender); }
.course-completed > svg { width: 36px; height: 36px; color: #317454; }
.course-completed h2 { margin: 0; font-size: 22px; }
.course-completed p { margin: 4px 0 0; font-size: 11px; }
.course-completed .mag-primary { grid-column: 1 / -1; }

.other-courses { margin-top: 30px; }
.other-heading { display: flex; align-items: baseline; justify-content: space-between; padding-bottom: 9px; border-bottom: 3px solid var(--mag-ink); }
.other-heading h2 { margin: 0; font-size: 26px; }
.other-heading > span { color: var(--mag-muted); font-size: 11px; }
.other-course { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 78px; padding: 11px 2px; border: 0; border-bottom: 1px solid var(--mag-line); background: transparent; color: var(--mag-ink); text-align: left; }
.other-course:hover { background: rgba(255,255,255,.55); }
.other-art { display: block; width: 50px; height: 50px; flex-shrink: 0; overflow: hidden; border-radius: 3px; background: #E5E0E9; color: var(--mag-violet); }
.other-art > span { display: flex; align-items: center; justify-content: center; width: 100%; height: 100%; }
.other-art img { display: block; width: 100%; height: 100%; object-fit: cover; }
.other-copy { flex: 1; min-width: 0; }
.other-copy strong { display: block; font-size: 13px; line-height: 1.5; }
.other-copy small { display: block; margin-top: 4px; color: var(--mag-muted); font-size: 11px; }
.other-state { width: 21px; flex-shrink: 0; color: var(--mag-muted); }
.other-state.done { color: #317454; }
.other-state svg { display: block; width: 21px; height: 21px; }

@media (max-width: 600px) {
  .course-main { padding-top: 16px; }
  .article-sheet { padding: 14px 0; }
  .article-content { padding: 0 14px; }
  .article-content :deep(iframe) { display: block; width: 100vw !important; max-width: none !important; margin-left: calc(50% - 50vw) !important; }
  .reading-progress { margin-bottom: 14px; padding-bottom: 12px; }
  .reading-note { margin: 16px 14px 0; }
  .comments-section { padding: 16px 0; }
  .course-social { gap: 22px; }
  .comment-form .mag-primary { padding-left: 13px; padding-right: 13px; }
}
@media (max-width: 380px) {
  .course-heading h1 { font-size: 29px; }
}

.course-status { border: 0; border-radius: 9px; background: #f0ebe2; color: var(--mag-muted); }
.course-status.done { background: #e0eee5; color: #20543d; }
.course-notice,
.locked-chapter-notice { border: 1px solid var(--mag-line); border-radius: 16px; background: #fffdf9; }
.course-notice h1 { font-family: inherit; }
.locked-chapter-notice { background: var(--mag-lavender); }
.course-heading { border-bottom-width: 1px; }
.course-heading h1 { font-weight: 750; }
.course-heading h1,
.article-content :deep(h1),
.article-content :deep(h2),
.article-content :deep(h3) { font-family: inherit; }
.mag-player { border: 0; border-radius: 18px; box-shadow: 0 16px 36px rgba(47,33,24,.14); }
.watch-progress strong,
.reading-progress strong { color: var(--mag-violet); }
.mag-track { border-radius: 6px; background: #ece4d8; }
.mag-track > span { border-radius: inherit; background: #e8a93c; }
.mag-track > span.complete { background: #20543d; }
.article-sheet { padding: 22px; border: 1px solid var(--mag-line); border-radius: 17px; background: #fffdf9; }
.article-content :deep(a) { text-underline-offset: 3px; }
.article-content :deep(img) { border-radius: 12px; }
.comment-form input { border-color: var(--mag-line); border-radius: 12px; background: #fffdf9; }
.course-completed { border: 1px solid #b9d4c4; border-radius: 16px; background: #e0eee5; }
.course-completed h2 { font-size: 20px; }
.other-heading { border-bottom-width: 1px; }
.other-course { min-height: 82px; margin-top: 9px; padding: 12px; border: 1px solid var(--mag-line); border-radius: 14px; background: #fffdf9; }
.other-course:hover { border-color: #d6c3a5; box-shadow: 0 8px 20px rgba(60,42,26,.07); }
.other-art { border-radius: 11px; background: #f1e7d8; }

@media (prefers-reduced-motion: reduce) {
  .mag-track > span { transition: none; }
  .like-burst { display: none; }
}
</style>
