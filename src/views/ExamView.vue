<template>
  <div class="mag-page exam-page">
    <header class="exam-header">
      <div class="exam-header-inner">
        <div class="exam-heading">
          <h1>{{ store.chapterTitle || store.examName || '资格考试' }}</h1>
          <span>{{ store.packageName ? `${store.packageName} · ` : '' }}{{ store.examName }} · 第 {{ store.currentIndex + 1 }}/{{ store.totalQuestions }} 题</span>
        </div>
        <div class="exam-metrics">
          <span v-if="store.timeLimitMin > 0" class="exam-timer" :class="{ warning: store.isWarning, danger: store.isDanger }">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/></svg>
            {{ store.timerText }}
          </span>
          <span>已答 <strong>{{ store.answeredCount }}</strong> 题</span>
        </div>
      </div>
      <div class="exam-progress"><span :style="{ width: (store.totalQuestions ? (store.currentIndex + 1) / store.totalQuestions * 100 : 0) + '%' }"></span></div>
    </header>

    <main class="exam-main" :style="{ paddingBottom: keyboardHeight > 0 ? '110px' : '106px' }">
      <section v-if="store.currentQuestion" :key="store.currentQuestion.id" class="question-sheet" :aria-labelledby="`question-${store.currentQuestion.id}`">
        <div class="question-meta">
          <span class="question-number">{{ String(store.currentIndex + 1).padStart(2, '0') }}</span>
          <span class="question-type">{{ typeLabel }}</span>
          <span class="question-score">{{ store.currentQuestion.score || 5 }} 分</span>
          <span class="question-pass">{{ store.passScore }} 分及格</span>
        </div>
        <div class="question-nav-top">
          <button type="button" @click="goPrev" :disabled="store.isFirst" class="question-nav-button">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"/></svg>
            上一题
          </button>
          <button v-if="!store.isLast" type="button" @click="goNext" class="question-nav-button">
            下一题
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/></svg>
          </button>
          <button v-else type="button" @click="confirmSubmit" class="question-nav-button submit-last">交卷</button>
        </div>

        <h2 :id="`question-${store.currentQuestion.id}`" class="mag-serif question-title">{{ store.currentQuestion.title }}</h2>

        <div v-if="store.currentQuestion.type === 'single'" class="answer-options">
          <button
            v-for="(opt, i) in store.currentQuestion.options"
            :key="'s-' + store.currentQuestion.id + '-' + i"
            type="button"
            class="answer-option"
            :class="{ selected: store.userAnswers[store.currentIndex] === String.fromCharCode(65 + i) }"
            :aria-pressed="store.userAnswers[store.currentIndex] === String.fromCharCode(65 + i)"
            @click="selectOption(String.fromCharCode(65 + i))"
          >
            <span class="option-letter">{{ String.fromCharCode(65 + i) }}</span>
            <span class="option-text">{{ opt }}</span>
            <svg v-if="store.userAnswers[store.currentIndex] === String.fromCharCode(65 + i)" class="option-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 13l4 4L19 7"/></svg>
          </button>
        </div>

        <div v-else-if="store.currentQuestion.type === 'multiple'" class="answer-options">
          <button
            v-for="(opt, i) in store.currentQuestion.options"
            :key="'m-' + store.currentQuestion.id + '-' + i"
            type="button"
            class="answer-option"
            :class="{ selected: isMultipleSelected(String.fromCharCode(65 + i)) }"
            :aria-pressed="isMultipleSelected(String.fromCharCode(65 + i))"
            @click="toggleMultipleOption(String.fromCharCode(65 + i))"
          >
            <span class="option-letter">{{ String.fromCharCode(65 + i) }}</span>
            <span class="option-text">{{ opt }}</span>
            <svg v-if="isMultipleSelected(String.fromCharCode(65 + i))" class="option-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 13l4 4L19 7"/></svg>
          </button>
        </div>

        <div v-else-if="store.currentQuestion.type === 'fill'" class="fill-answers">
          <label v-for="blank in store.currentQuestion.blanks" :key="'f-' + store.currentQuestion.id + '-' + blank.blank_no">
            <span>第 {{ blank.blank_no }} 空</span>
            <input
              v-model="fillAnswers[blank.blank_no]"
              @input="onFillInput"
              @focus="onInputFocus"
              @blur="onInputBlur"
              type="text"
              :placeholder="`请输入第${blank.blank_no}空答案`"
            >
          </label>
        </div>

        <div v-else-if="store.currentQuestion.type === 'essay'" class="essay-answer">
          <textarea
            id="textAnswer"
            v-model="textAnswer"
            @input="onTextInput"
            @focus="onInputFocus"
            @blur="onInputBlur"
            placeholder="请在此输入你的答案…"
            :style="{ height: keyboardHeight > 0 ? '120px' : '180px' }"
          ></textarea>
          <p>已输入 {{ textCount }} 字</p>
        </div>
      </section>

      <div v-else-if="store.isLoading" class="exam-state"><span class="loading-line"></span><p>正在加载题目…</p></div>
      <div v-else-if="store.loadError" class="exam-state"><p>{{ store.loadError }}</p><button type="button" class="mag-primary" @click="store.fetchExamConfig()">重试</button></div>
    </main>

    <div class="question-dock">
      <div class="question-dock-inner">
        <div class="question-numbers" role="group" aria-label="题目导航">
          <button
            v-for="i in store.totalQuestions"
            :key="'nav-' + i"
            type="button"
            :class="navClass(i - 1)"
            :aria-label="`第 ${i} 题`"
            :aria-current="i - 1 === store.currentIndex ? 'step' : undefined"
            @click="goToQuestion(i - 1)"
          >{{ i }}</button>
        </div>
        <button type="button" class="submit-exam" @click="confirmSubmit">交卷</button>
      </div>
    </div>

    <div v-if="showLeaveWarning" class="exam-modal-overlay">
      <div class="exam-modal" role="alertdialog" aria-modal="true" aria-labelledby="leave-title">
        <svg class="modal-symbol" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 2.5 20h19z"/><path d="M12 9v5M12 17v.1"/></svg>
        <h3 id="leave-title" class="mag-serif">切屏警告</h3>
        <p>你已离开考试页面 <strong>{{ store.leaveCount }}</strong> 次</p>
        <p>累计 5 次将强制交卷，请专注答题。</p>
        <button type="button" class="mag-primary" @click="showLeaveWarning = false">我知道了</button>
      </div>
    </div>

    <div v-if="showSubmitConfirm" class="exam-modal-overlay">
      <div class="exam-modal" role="dialog" aria-modal="true" aria-labelledby="submit-title">
        <h3 id="submit-title" class="mag-serif">确认交卷？</h3>
        <p>你还有 <strong>{{ store.unansweredCount }}</strong> 题未作答</p>
        <p>未作答题目将按 0 分计算。</p>
        <div class="modal-actions">
          <button type="button" class="mag-secondary" @click="showSubmitConfirm = false">继续答题</button>
          <button type="button" class="mag-primary" @click="submitExam">确认交卷</button>
        </div>
      </div>
    </div>

    <div v-if="showGradingLoading" class="exam-modal-overlay">
      <div class="exam-modal" role="status" aria-live="polite">
        <span class="grading-line"></span>
        <h3 class="mag-serif">正在阅卷</h3>
        <p>正在批改简答题，请稍候。</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, inject } from 'vue'
import { useRouter } from 'vue-router'
import { useExamStore } from '../stores/exam.js'

const router = useRouter()
const store = useExamStore()
const showToast = inject('showToast', null)

const textAnswer = ref('')
const textCount = ref(0)
const fillAnswers = ref({})
const showLeaveWarning = ref(false)
const showSubmitConfirm = ref(false)
const showGradingLoading = ref(false)
const keyboardHeight = ref(0)

let timerHandle = null
let autoSubmitted = false
function startTimer() {
  timerHandle = setInterval(() => {
    store.tick()
    if (store.timeLimitMin > 0 && store.timeLeft <= 0 && !autoSubmitted) {
      autoSubmitted = true
      if (showToast) showToast('考试时间到，已自动交卷', 'warning')
      submitExam()
    }
  }, 1000)
}

const typeLabel = computed(() => {
  const t = store.currentQuestion?.type
  if (t === 'single') return '单选题'
  if (t === 'multiple') return '多选题'
  if (t === 'fill') return '填空题'
  if (t === 'essay') return '简答题'
  return '题目'
})

function onTextInput() {
  textCount.value = textAnswer.value.length
  store.selectAnswer(store.currentIndex, textAnswer.value)
}

function selectOption(letter) {
  store.selectAnswer(store.currentIndex, letter)
}

function isMultipleSelected(letter) {
  const ans = store.userAnswers[store.currentIndex]
  if (!ans) return false
  const arr = String(ans).toUpperCase().split('')
  return arr.includes(letter)
}

function toggleMultipleOption(letter) {
  let current = String(store.userAnswers[store.currentIndex] || '')
  const arr = current.split('')
  const idx = arr.indexOf(letter)
  if (idx >= 0) {
    arr.splice(idx, 1)
  } else {
    arr.push(letter)
  }
  arr.sort()
  store.selectAnswer(store.currentIndex, arr.join(''))
}

function onFillInput() {
  store.selectAnswer(store.currentIndex, { ...fillAnswers.value })
}

function goToQuestion(index) {
  saveCurrentAnswer()
  store.goTo(index)
  loadCurrentAnswer()
}

function goPrev() {
  saveCurrentAnswer()
  store.goPrev()
  loadCurrentAnswer()
}

function goNext() {
  saveCurrentAnswer()
  store.goNext()
  loadCurrentAnswer()
}

function saveCurrentAnswer() {
  if (!store.currentQuestion) return
  const t = store.currentQuestion.type
  if (t === 'essay') {
    store.selectAnswer(store.currentIndex, textAnswer.value)
  } else if (t === 'fill') {
    store.selectAnswer(store.currentIndex, { ...fillAnswers.value })
  }
}

function loadCurrentAnswer() {
  if (!store.currentQuestion) return
  const t = store.currentQuestion.type
  const saved = store.userAnswers[store.currentIndex]
  if (t === 'essay') {
    textAnswer.value = saved || ''
    textCount.value = textAnswer.value.length
  } else if (t === 'fill') {
    fillAnswers.value = saved && typeof saved === 'object' ? { ...saved } : {}
  }
}

function navClass(index) {
  if (index === store.currentIndex) return 'current'
  const ans = store.userAnswers[index]
  const hasAnswer = ans !== undefined && ans !== '' && ans !== null && (typeof ans !== 'object' || Object.keys(ans).length > 0)
  return hasAnswer ? 'answered' : 'unanswered'
}

function confirmSubmit() {
  saveCurrentAnswer()
  showSubmitConfirm.value = true
}

async function submitExam() {
  showSubmitConfirm.value = false
  showGradingLoading.value = true
  try {
    await store.submit()
  } catch (err) {
    console.error('提交失败', err)
  } finally {
    showGradingLoading.value = false
    router.push('/result')
  }
}

function onInputFocus(e) {
  setTimeout(() => {
    e.target.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, 300)
}

function onInputBlur() {
  setTimeout(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, 100)
}

function onVisualViewportResize() {
  if (window.visualViewport) {
    const vh = window.visualViewport.height
    const wh = window.innerHeight
    const diff = wh - vh
    if (diff > 150) {
      keyboardHeight.value = diff
    } else {
      keyboardHeight.value = 0
    }
  }
}

const touchStartX = ref(0)
const touchStartY = ref(0)
const isSwiping = ref(false)

function onTouchStart(e) {
  touchStartX.value = e.touches[0].clientX
  touchStartY.value = e.touches[0].clientY
  isSwiping.value = true
}

function onTouchMove() {}

function onTouchEnd(e) {
  if (!isSwiping.value) return
  isSwiping.value = false
  const endX = e.changedTouches[0].clientX
  const endY = e.changedTouches[0].clientY
  const deltaX = endX - touchStartX.value
  const deltaY = endY - touchStartY.value
  if (Math.abs(deltaX) > 50 && Math.abs(deltaX) > Math.abs(deltaY)) {
    if (deltaX < 0 && !store.isLast) {
      goNext()
    } else if (deltaX > 0 && !store.isFirst) {
      goPrev()
    }
  }
}

function onVisibilityChange() {
  if (document.hidden) {
    store.addLeave()
    if (store.leaveCount >= 3) {
      showLeaveWarning.value = true
    }
    if (store.leaveCount >= 5) {
      submitExam()
    }
  }
}

function onCopy(e) { e.preventDefault() }
function onCut(e) { e.preventDefault() }
function onKeyDown(e) {
  if ((e.ctrlKey || e.metaKey) && ['c','v','x','a','p','s'].includes(e.key.toLowerCase())) {
    e.preventDefault()
  }
  if (e.key === 'F12') {
    e.preventDefault()
  }
}

function preventContextMenu(e) { e.preventDefault() }
function preventBack() { history.pushState(null, null, document.URL) }

onMounted(() => {
  loadCurrentAnswer()
  startTimer()
  document.addEventListener('visibilitychange', onVisibilityChange)
  document.addEventListener('contextmenu', preventContextMenu)
  document.addEventListener('copy', onCopy)
  document.addEventListener('cut', onCut)
  document.addEventListener('keydown', onKeyDown)
  history.pushState(null, null, document.URL)
  window.addEventListener('popstate', preventBack)
  document.addEventListener('touchstart', onTouchStart, { passive: true })
  document.addEventListener('touchmove', onTouchMove, { passive: true })
  document.addEventListener('touchend', onTouchEnd, { passive: true })
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', onVisualViewportResize)
  }
})

onUnmounted(() => {
  if (timerHandle) clearInterval(timerHandle)
  document.removeEventListener('visibilitychange', onVisibilityChange)
  document.removeEventListener('contextmenu', preventContextMenu)
  document.removeEventListener('copy', onCopy)
  document.removeEventListener('cut', onCut)
  document.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('popstate', preventBack)
  document.removeEventListener('touchstart', onTouchStart)
  document.removeEventListener('touchmove', onTouchMove)
  document.removeEventListener('touchend', onTouchEnd)
  if (window.visualViewport) {
    window.visualViewport.removeEventListener('resize', onVisualViewportResize)
  }
})
</script>

<style scoped>
.exam-page { background: var(--mag-paper); }
.exam-header { position: fixed; z-index: 50; top: 0; left: 0; right: 0; padding-top: env(safe-area-inset-top, 0px); background: var(--mag-ink); color: #fff; }
.exam-header-inner { display: flex; align-items: center; justify-content: space-between; gap: 12px; max-width: 800px; min-height: 62px; margin: 0 auto; padding: 10px 20px; }
.exam-heading { min-width: 0; }
.exam-heading h1 { max-width: 200px; margin: 0; overflow: hidden; font-size: 13px; font-weight: 750; text-overflow: ellipsis; white-space: nowrap; }
.exam-heading > span { display: block; max-width: 225px; margin-top: 4px; overflow: hidden; color: #C9C4CF; font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.exam-metrics { display: flex; align-items: center; gap: 14px; font-size: 11px; }
.exam-metrics strong { font-size: 14px; }
.exam-timer { display: flex; align-items: center; gap: 5px; font-weight: 750; font-variant-numeric: tabular-nums; }
.exam-timer svg { width: 16px; height: 16px; }
.exam-timer.warning { color: #F0CB55; }
.exam-timer.danger { color: #FF9BAA; }
.exam-progress { height: 4px; background: #48444D; }
.exam-progress > span { display: block; height: 100%; background: #F0CB55; transition: width .25s ease; }
.exam-main { max-width: 800px; margin: 0 auto; padding: calc(82px + env(safe-area-inset-top, 0px)) 20px 106px; }
.question-sheet { padding: 20px; border: 2px solid var(--mag-ink); background: #fff; }
.question-meta { display: flex; align-items: center; gap: 9px; }
.question-number { color: var(--mag-teal); font-family: 'Songti SC', 'SimSun', serif; font-size: 26px; font-weight: 900; font-variant-numeric: tabular-nums; }
.question-type,
.question-score { padding: 4px 7px; border: 1px solid var(--mag-ink); font-size: 11px; font-weight: 750; }
.question-pass { color: var(--mag-muted); font-size: 11px; font-weight: 650; white-space: nowrap; }
.question-score { margin-left: auto; }
.question-nav-top { display: flex; justify-content: space-between; margin: 14px 0 18px; padding-top: 12px; border-top: 1px solid var(--mag-line); }
.question-nav-button { display: inline-flex; align-items: center; gap: 5px; min-height: 40px; padding: 0 10px; border: 1px solid var(--mag-ink); border-radius: 0; background: transparent; color: var(--mag-ink); font-size: 12px; font-weight: 750; }
.question-nav-button:disabled { opacity: .35; }
.question-nav-button svg { width: 16px; height: 16px; }
.question-nav-button.submit-last { background: #F0CB55; }
.question-title { margin: 0 0 22px; font-size: 22px; line-height: 1.65; font-weight: 900; }
.answer-options { display: grid; gap: 11px; }
.answer-option { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 62px; padding: 11px 12px; border: 1px solid #8B8690; border-radius: 0; background: #fff; color: var(--mag-ink); text-align: left; transition: background .15s ease, border-color .15s ease; }
.answer-option:hover { background: var(--mag-paper); border-color: var(--mag-ink); }
.answer-option.selected { border: 2px solid var(--mag-ink); background: var(--mag-lavender); padding: 10px 11px; }
.option-letter { display: flex; align-items: center; justify-content: center; width: 36px; height: 36px; flex-shrink: 0; border: 1px solid var(--mag-ink); border-radius: 50%; font-family: 'Songti SC', 'SimSun', serif; font-size: 16px; font-weight: 900; }
.answer-option.selected .option-letter { background: var(--mag-ink); color: #fff; }
.option-text { flex: 1; font-size: 14px; line-height: 1.7; }
.option-check { width: 20px; height: 20px; flex-shrink: 0; color: var(--mag-violet); }
.fill-answers { display: grid; gap: 14px; }
.fill-answers label { display: grid; grid-template-columns: 70px 1fr; align-items: center; gap: 10px; font-size: 13px; font-weight: 750; }
.fill-answers input { width: 100%; height: 44px; padding: 0 12px; border: 1px solid var(--mag-ink); border-radius: 0; background: var(--mag-paper); color: var(--mag-ink); font-size: 14px; }
.essay-answer textarea { width: 100%; padding: 14px; resize: none; border: 1px solid var(--mag-ink); border-radius: 0; background: var(--mag-paper); color: var(--mag-ink); font-size: 14px; line-height: 1.8; }
.essay-answer p { margin: 6px 0 0; color: var(--mag-muted); font-size: 11px; text-align: right; }
.exam-state { padding: 52px 20px; border: 2px solid var(--mag-ink); background: #fff; text-align: center; }
.exam-state p { margin: 14px 0; }
.loading-line,
.grading-line { display: block; width: 72px; height: 6px; margin: 0 auto; overflow: hidden; background: var(--mag-lavender); }
.loading-line::after,
.grading-line::after { content: ''; display: block; width: 32px; height: 100%; background: var(--mag-violet); animation: loading-slide 1s ease-in-out infinite alternate; }
@keyframes loading-slide { from { transform: translateX(0); } to { transform: translateX(40px); } }

.question-dock { position: fixed; z-index: 45; left: 0; right: 0; bottom: 0; padding-bottom: env(safe-area-inset-bottom, 0px); border-top: 2px solid var(--mag-ink); background: var(--mag-paper); }
.question-dock-inner { display: flex; align-items: center; gap: 12px; max-width: 800px; margin: 0 auto; padding: 10px 20px; }
.question-numbers { display: flex; flex: 1; gap: 7px; overflow-x: auto; padding: 2px 0; scrollbar-width: none; }
.question-numbers::-webkit-scrollbar { display: none; }
.question-numbers button { width: 38px; height: 38px; flex-shrink: 0; border: 1px solid #8B8690; border-radius: 50%; background: transparent; color: var(--mag-ink); font-size: 12px; font-weight: 750; }
.question-numbers button.answered { border-color: #317454; color: #317454; }
.question-numbers button.current { border-color: var(--mag-ink); background: var(--mag-ink); color: #fff; }
.submit-exam { min-height: 42px; flex-shrink: 0; padding: 0 18px; border: 2px solid var(--mag-ink); border-radius: 0; background: #F0CB55; color: var(--mag-ink); font-size: 13px; font-weight: 850; }
.exam-modal-overlay { position: fixed; z-index: 100; inset: 0; display: flex; align-items: center; justify-content: center; padding: 20px; background: rgba(25,22,29,.62); }
.exam-modal { width: 100%; max-width: 390px; padding: 24px; border: 2px solid var(--mag-ink); background: var(--mag-paper); box-shadow: 8px 8px 0 rgba(0,0,0,.28); text-align: center; }
.exam-modal h3 { margin: 0 0 12px; font-size: 26px; }
.exam-modal p { margin: 7px 0; font-size: 13px; line-height: 1.7; }
.exam-modal > .mag-primary { width: 100%; margin-top: 18px; }
.modal-symbol { width: 40px; height: 40px; margin-bottom: 12px; color: #8A365D; }
.modal-actions { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-top: 20px; }

@media (max-width: 380px) {
  .exam-header-inner,
  .question-dock-inner { padding-left: 16px; padding-right: 16px; }
  .exam-main { padding-left: 16px; padding-right: 16px; }
  .exam-heading h1 { max-width: 145px; }
  .exam-metrics { gap: 9px; }
  .question-sheet { padding: 16px; }
  .question-title { font-size: 20px; }
  .question-dock-inner { gap: 9px; }
  .question-numbers button { width: 35px; height: 35px; }
  .submit-exam { padding-left: 14px; padding-right: 14px; }
}

@media (orientation: landscape) and (max-height: 500px) {
  .exam-main { padding-top: calc(76px + env(safe-area-inset-top, 0px)); }
  .question-sheet { padding: 16px; }
}

@media (prefers-reduced-motion: reduce) {
  .exam-progress > span,
  .answer-option { transition: none; }
  .loading-line::after,
  .grading-line::after { animation: none; }
}
</style>
