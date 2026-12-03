<template>
  <section class="chapter-manager" aria-labelledby="chapter-manager-title">
    <div class="chapter-manager-head">
      <div>
        <h2 id="chapter-manager-title">章节与章节考试</h2>
        <p>章节模式关闭时，仍按原课包流程学习和考试。</p>
      </div>
      <button v-if="currentPackage" type="button" class="chapter-mode" :class="{ on: currentPackage.chapter_mode }" @click="toggleChapterMode">
        {{ currentPackage.chapter_mode ? '章节模式已开启' : '开启章节模式' }}
      </button>
    </div>

    <div v-if="currentPackage" class="chapter-layout">
      <aside class="chapter-tree">
        <label>当前课包
          <select v-model="selectedPackageId" @change="onPackageChange">
            <option v-for="p in packages" :key="p.id" :value="p.id">{{ p.name }}</option>
          </select>
        </label>
        <div v-for="group in chapterGroups" :key="group.key" class="chapter-group">
          <div class="chapter-group-title">{{ group.label }}</div>
          <button v-for="chapter in group.list" :key="chapter.id" type="button" class="chapter-link" :class="{ selected: chapter.id === selectedChapterId }" @click="selectChapter(chapter)">
            <span>{{ chapter.title }}</span>
            <small>{{ courseCount(chapter.id) }} 门 · {{ chapter.exam_config_id ? '已配试卷' : '未配试卷' }}</small>
          </button>
        </div>
        <button type="button" class="chapter-add" @click="newChapter">新增章节</button>
      </aside>

      <div class="chapter-detail">
        <template v-if="draft">
          <div class="chapter-detail-heading">
            <h3>{{ draft.id ? '编辑章节' : '新增章节' }}</h3>
            <span>{{ draft.id ? `章节 ID ${draft.id}` : '保存后出现在左侧目录' }}</span>
          </div>
          <div class="chapter-form">
            <label>章节名称<input v-model="draft.title" type="text" placeholder="例如：第一章 平台基础"></label>
            <label>所属分类
              <select v-model="draft.category"><option value="required">必修</option><option value="optional">选修</option></select>
            </label>
            <label>显示顺序<input v-model.number="draft.sort" type="number" min="0"></label>
            <label>章节试卷
              <select v-model="draft.exam_config_id">
                <option :value="null">暂不配置</option>
                <option v-for="cfg in availableExamConfigs" :key="cfg.id" :value="cfg.id">{{ cfg.name }}（{{ statusLabel(cfg.status) }}）</option>
              </select>
            </label>
            <label class="chapter-description">章节说明<input v-model="draft.description" type="text" placeholder="说明本章学习目标"></label>
          </div>
          <div class="chapter-form-actions">
            <button type="button" class="save" @click="saveChapter" :disabled="saving || !draft.title.trim()">{{ saving ? '保存中…' : '保存章节' }}</button>
            <button v-if="draft.id" type="button" @click="newChapter">新增另一章</button>
            <button v-if="draft.id" type="button" class="delete" @click="deleteChapter">删除章节</button>
          </div>
          <p v-if="draft.category === 'required' && !draft.exam_config_id" class="chapter-warning">必修章暂未配置试卷，启用章节模式前请先完成配置。</p>

          <div v-if="draft.id" class="chapter-courses">
            <div class="chapter-courses-head"><h4>本章课程</h4><span>{{ currentCourses.length }} 门</span></div>
            <div v-if="currentCourses.length === 0" class="chapter-empty">本章暂无课程，可在下方新增课程后归入本章。</div>
            <div v-for="course in currentCourses" :key="course.id" class="chapter-course-row">
              <div><strong>{{ course.title }}</strong><small>{{ course.type === 'video' ? '视频课' : '图文课' }} · {{ course.duration_minutes || 0 }} 分钟</small></div>
              <label>移动到
                <select :value="course.chapter_id" @change="moveCourse(course, $event.target.value)">
                  <option v-for="chapter in compatibleChapters(course)" :key="chapter.id" :value="chapter.id">{{ chapter.title }}</option>
                </select>
              </label>
            </div>
          </div>
          <div v-if="unassignedCourses.length" class="chapter-courses chapter-unassigned">
            <div class="chapter-courses-head"><h4>待归入章节</h4><span>{{ unassignedCourses.length }} 门</span></div>
            <p>以下课程尚未选择章节，请为课程设置归属。</p>
            <div v-for="course in unassignedCourses" :key="course.id" class="chapter-course-row">
              <div><strong>{{ course.title }}</strong><small>{{ course.category === 'optional' ? '选修' : '必修' }} · {{ course.type === 'video' ? '视频课' : '图文课' }}</small></div>
              <label>归入
                <select value="" @change="moveCourse(course, $event.target.value)">
                  <option value="" disabled>选择章节</option>
                  <option v-for="chapter in compatibleChapters(course)" :key="chapter.id" :value="chapter.id">{{ chapter.title }}</option>
                </select>
              </label>
            </div>
          </div>
        </template>
        <div v-else class="chapter-empty">选择左侧章节，或新增一个章节。</div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, inject, ref, watch } from 'vue'

const props = defineProps({
  packages: { type: Array, default: () => [] },
  examConfigs: { type: Array, default: () => [] },
})
const emit = defineEmits(['changed'])
const showToast = inject('showToast')
const selectedPackageId = ref(null)
const selectedChapterId = ref(null)
const draft = ref(null)
const saving = ref(false)

const currentPackage = computed(() => props.packages.find(p => p.id === selectedPackageId.value) || props.packages[0] || null)
const chapters = computed(() => currentPackage.value?.chapters || [])
const chapterGroups = computed(() => ['required', 'optional'].map(key => ({
  key,
  label: key === 'required' ? '必修章节' : '选修章节',
  list: chapters.value.filter(c => c.category === key),
})).filter(g => g.list.length))
const availableExamConfigs = computed(() => props.examConfigs.filter(c => !dbChapterByExam(c.id) || c.id === draft.value?.exam_config_id))
const currentCourses = computed(() => (currentPackage.value?.courses || []).filter(c => c.chapter_id === selectedChapterId.value))
const unassignedCourses = computed(() => (currentPackage.value?.courses || []).filter(c => !c.chapter_id))

function dbChapterByExam(examId) {
  for (const p of props.packages) {
    const found = (p.chapters || []).find(c => c.exam_config_id === examId && c.id !== selectedChapterId.value)
    if (found) return found
  }
  return null
}

function statusLabel(status) {
  return { published: '已发布', draft: '草稿', stopped: '已停止' }[status] || status
}

function courseCount(chapterId) {
  return (currentPackage.value?.courses || []).filter(c => c.chapter_id === chapterId).length
}

function compatibleChapters(course) {
  return chapters.value.filter(c => c.category === (course.category || 'required'))
}

function selectChapter(chapter) {
  selectedChapterId.value = chapter.id
  draft.value = { ...chapter }
}

function onPackageChange() {
  const first = chapters.value[0]
  selectedChapterId.value = first ? first.id : null
  draft.value = first ? { ...first } : null
}

function newChapter() {
  if (!currentPackage.value) return
  selectedChapterId.value = null
  const maxSort = Math.max(0, ...chapters.value.map(c => c.sort || 0))
  draft.value = {
    id: null, package_id: currentPackage.value.id, title: '', description: '',
    category: 'required', sort: maxSort + 10, exam_config_id: null, enabled: true,
  }
}

async function request(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || data.success === false) throw new Error(data.error || `操作失败 (${res.status})`)
  return data
}

async function saveChapter() {
  if (!draft.value || !draft.value.title.trim()) return
  saving.value = true
  try {
    const id = draft.value.id
    const data = await request(id ? `/api/admin/chapters/${id}` : '/api/admin/chapters', {
      method: id ? 'PUT' : 'POST', body: JSON.stringify(draft.value),
    })
    selectedChapterId.value = data.data.id
    draft.value = { ...data.data }
    showToast('章节已保存', 'success')
    emit('changed')
  } catch (e) {
    showToast(e.message, 'error')
  } finally {
    saving.value = false
  }
}

async function deleteChapter() {
  if (!draft.value?.id || !confirm(`确认删除「${draft.value.title}」？仅无课程章节可删除。`)) return
  try {
    await request(`/api/admin/chapters/${draft.value.id}`, { method: 'DELETE' })
    showToast('章节已删除', 'success')
    draft.value = null
    selectedChapterId.value = null
    emit('changed')
  } catch (e) {
    showToast(e.message, 'error')
  }
}

async function moveCourse(course, chapterId) {
  const targetId = Number(chapterId)
  if (!targetId || targetId === course.chapter_id) return
  try {
    await request(`/api/admin/courses/${course.id}`, {
      method: 'PUT', body: JSON.stringify({ chapter_id: targetId }),
    })
    showToast(`已将「${course.title}」移动到新章节`, 'success')
    emit('changed')
  } catch (e) {
    showToast(e.message, 'error')
    emit('changed')
  }
}

async function toggleChapterMode() {
  if (!currentPackage.value) return
  const enabled = !currentPackage.value.chapter_mode
  if (enabled) {
    const missing = chapters.value.filter(c => c.category === 'required' && (!c.exam_config_id || !courseCount(c.id)))
    if (missing.length) {
      showToast(`请先为 ${missing.map(c => c.title).join('、')} 配置课程和试卷`, 'error')
      return
    }
  }
  try {
    await request(`/api/admin/packages/${currentPackage.value.id}`, {
      method: 'PUT', body: JSON.stringify({ chapter_mode: enabled }),
    })
    showToast(enabled ? '章节模式已开启' : '已恢复原课包模式', 'success')
    emit('changed')
  } catch (e) {
    showToast(e.message, 'error')
  }
}

watch(() => props.packages, () => {
  if (!currentPackage.value) {
    selectedPackageId.value = null
    draft.value = null
    return
  }
  if (selectedPackageId.value !== currentPackage.value.id) selectedPackageId.value = currentPackage.value.id
  const selected = chapters.value.find(c => c.id === selectedChapterId.value)
  if (selected) draft.value = { ...selected }
  else if (!draft.value || draft.value.id) onPackageChange()
}, { immediate: true, deep: true })
</script>

<style scoped>
.chapter-manager { margin-bottom: 22px; padding: 20px; border: 2px solid var(--mag-ink, #211F25); background: #fff; }
.chapter-manager-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; margin-bottom: 18px; }
.chapter-manager-head h2 { margin: 0; font-family: 'Songti SC', 'SimSun', serif; font-size: 24px; }
.chapter-manager-head p { margin: 5px 0 0; color: var(--mag-muted, #66616C); font-size: 12px; }
.chapter-mode { flex-shrink: 0; min-height: 38px; padding: 0 13px; border: 2px solid var(--mag-ink, #211F25); background: transparent; color: var(--mag-ink, #211F25); font-size: 12px; font-weight: 750; }
.chapter-mode.on { background: var(--mag-ink, #211F25); color: #fff; }
.chapter-layout { display: grid; grid-template-columns: 230px minmax(0, 1fr); gap: 20px; }
.chapter-tree { border-right: 1px solid var(--mag-line, #CFCDD2); padding-right: 16px; }
.chapter-tree > label { display: block; font-size: 12px; font-weight: 700; }
.chapter-tree select,
.chapter-form input,
.chapter-form select,
.chapter-course-row select { width: 100%; margin-top: 6px; padding: 8px 9px; border: 1px solid #8B8690; border-radius: 0; background: #fff; color: #211F25; font-size: 12px; }
.chapter-group { margin-top: 16px; }
.chapter-group-title { margin-bottom: 5px; color: #66616C; font-size: 11px; font-weight: 700; }
.chapter-link { display: block; width: 100%; padding: 10px 8px; border: 0; border-bottom: 1px solid #E3E1E5; background: transparent; color: #211F25; text-align: left; }
.chapter-link.selected { background: #D9CDEF; }
.chapter-link span,
.chapter-link small { display: block; }
.chapter-link span { font-size: 13px; font-weight: 700; }
.chapter-link small { margin-top: 4px; color: #66616C; font-size: 10px; }
.chapter-add { width: 100%; margin-top: 14px; padding: 8px; border: 1px solid #211F25; background: transparent; color: #211F25; font-size: 12px; font-weight: 750; }
.chapter-detail { min-width: 0; }
.chapter-detail-heading { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin-bottom: 14px; }
.chapter-detail-heading h3 { margin: 0; font-size: 16px; }
.chapter-detail-heading span { color: #66616C; font-size: 11px; }
.chapter-form { display: grid; grid-template-columns: 2fr 1fr 1fr; gap: 12px; }
.chapter-form label { font-size: 12px; font-weight: 700; }
.chapter-form .chapter-description { grid-column: 1 / 3; }
.chapter-form-actions { display: flex; gap: 9px; margin-top: 14px; }
.chapter-form-actions button { min-height: 36px; padding: 0 13px; border: 1px solid #211F25; background: transparent; color: #211F25; font-size: 12px; font-weight: 700; }
.chapter-form-actions .save { background: #211F25; color: #fff; }
.chapter-form-actions .delete { margin-left: auto; border-color: #8A365D; color: #8A365D; }
.chapter-warning { margin: 12px 0 0; color: #8A365D; font-size: 12px; }
.chapter-courses { margin-top: 20px; border-top: 2px solid #211F25; }
.chapter-courses-head { display: flex; align-items: center; justify-content: space-between; padding: 12px 0 8px; }
.chapter-courses-head h4 { margin: 0; font-size: 14px; }
.chapter-courses-head span { color: #66616C; font-size: 11px; }
.chapter-unassigned > p { margin: 0 0 8px; color: #8A365D; font-size: 12px; }
.chapter-course-row { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 10px 0; border-top: 1px solid #E3E1E5; }
.chapter-course-row strong,
.chapter-course-row small { display: block; }
.chapter-course-row strong { font-size: 13px; }
.chapter-course-row small { margin-top: 3px; color: #66616C; font-size: 11px; }
.chapter-course-row label { display: flex; align-items: center; gap: 6px; color: #66616C; font-size: 11px; white-space: nowrap; }
.chapter-course-row select { min-width: 150px; margin-top: 0; }
.chapter-empty { padding: 24px 10px; color: #66616C; font-size: 12px; text-align: center; }
@media (max-width: 900px) {
  .chapter-layout { grid-template-columns: 1fr; }
  .chapter-tree { border-right: 0; border-bottom: 1px solid #CFCDD2; padding: 0 0 14px; }
  .chapter-form { grid-template-columns: 1fr 1fr; }
}
</style>
