<template>
  <div class="course-image-field">
    <span class="field-label">课程图标</span>
    <div class="image-editor">
      <div class="image-preview">
        <img v-if="modelValue" :src="modelValue" alt="课程图标预览">
        <span v-else>暂无图标</span>
      </div>
      <div class="image-controls">
        <input v-model="detail" type="text" :disabled="!courseId" placeholder="生成描述（可选），例如：礼盒、皇冠、对话气泡">
        <div class="image-actions">
          <button type="button" :disabled="uploading || generating" @click="fileInput.click()">{{ uploading ? '上传中…' : '上传图标' }}</button>
          <button type="button" class="generate" :disabled="!courseId || generating || uploading" @click="generate">{{ generating ? '魔塔生成中…' : '魔塔自动生成' }}</button>
          <button v-if="modelValue" type="button" class="remove" :disabled="uploading || generating" @click="$emit('update:modelValue', '')">移除</button>
        </div>
        <small>{{ courseId ? '上传后请保存课程；魔塔生成成功后会立即保存图标。' : '新课程可先上传图标，保存课程后即可使用魔塔自动生成。' }}</small>
      </div>
    </div>
    <input ref="fileInput" type="file" accept=".png,.jpg,.jpeg,.webp,.gif" class="file-input" @change="upload">
  </div>
</template>

<script setup>
import { inject, ref } from 'vue'

const props = defineProps({
  modelValue: { type: String, default: '' },
  courseId: { type: Number, default: null },
  courseTitle: { type: String, default: '' },
})
const emit = defineEmits(['update:modelValue', 'changed'])
const showToast = inject('showToast')
const fileInput = ref(null)
const detail = ref('')
const uploading = ref(false)
const generating = ref(false)

async function upload(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return
  if (file.size > 5 * 1024 * 1024) {
    showToast('课程图标不能超过 5MB', 'warning')
    return
  }
  uploading.value = true
  try {
    const res = await fetch('/api/admin/upload-image', {
      method: 'POST',
      headers: { 'X-Filename': encodeURIComponent(file.name) },
      body: file,
    })
    const data = await res.json()
    if (!res.ok || !data.success) throw new Error(data.error || '上传失败')
    emit('update:modelValue', data.data.path)
    showToast('图标已上传，请点击保存课程', 'success')
  } catch (e) {
    showToast(e.message || '图标上传失败', 'error')
  } finally {
    uploading.value = false
  }
}

async function generate() {
  if (!props.courseId) return
  generating.value = true
  try {
    const res = await fetch(`/api/admin/courses/${props.courseId}/generate-image`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: detail.value }),
    })
    const data = await res.json()
    if (!res.ok || !data.success) throw new Error(data.error || '生成失败')
    emit('update:modelValue', data.data.path)
    emit('changed')
    showToast('课程图标已生成并保存', 'success')
  } catch (e) {
    showToast(e.message || '魔塔生成失败', 'error')
  } finally {
    generating.value = false
  }
}
</script>

<style scoped>
.course-image-field { margin-bottom: 14px; }
.field-label { display: block; margin-bottom: 6px; color: #4b5563; font-size: 12px; font-weight: 700; }
.image-editor { display: flex; align-items: center; gap: 14px; padding: 12px; border: 1px solid #d1d5db; background: #fff; }
.image-preview { display: flex; align-items: center; justify-content: center; width: 82px; height: 82px; flex-shrink: 0; overflow: hidden; border: 1px solid #e5e7eb; background: #f3f4f6; color: #9ca3af; font-size: 11px; }
.image-preview img { width: 100%; height: 100%; object-fit: cover; }
.image-controls { flex: 1; min-width: 0; }
.image-controls > input { width: 100%; padding: 8px 10px; border: 1px solid #d1d5db; background: #fff; font-size: 12px; }
.image-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
.image-actions button { min-height: 32px; padding: 0 12px; border: 1px solid #8E6BC8; background: #f5f0fb; color: #7257a8; font-size: 12px; font-weight: 700; }
.image-actions .generate { background: #8E6BC8; color: #fff; }
.image-actions .remove { border-color: #d1d5db; background: #fff; color: #6b7280; }
.image-actions button:disabled { cursor: not-allowed; opacity: .5; }
.image-controls small { display: block; margin-top: 7px; color: #9ca3af; font-size: 11px; }
.file-input { display: none; }
@media (max-width: 560px) {
  .image-editor { align-items: flex-start; }
  .image-preview { width: 64px; height: 64px; }
}
</style>
