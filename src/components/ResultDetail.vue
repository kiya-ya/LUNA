<template>
  <Teleport to="body">
    <Transition name="portal-fade">
      <div v-if="result" class="portal-modal-mask" @click.self="$emit('close')" @keydown.esc="$emit('close')">
        <section class="portal-modal result-detail" role="dialog" aria-modal="true" aria-labelledby="result-detail-title">
          <button type="button" class="portal-modal-close" aria-label="关闭答题明细" @click="$emit('close')"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
          <h2 id="result-detail-title">答题明细</h2>
          <div class="result-summary">
            <span><small>试卷</small><strong>{{ result.exam_name || '未知试卷' }}</strong></span>
            <span><small>得分</small><strong>{{ result.total_score }} / {{ result.max_score }}</strong></span>
            <span><small>正确率</small><strong :class="result.percentage >= 60 ? 'passed' : 'failed'">{{ result.percentage }}%</strong></span>
            <span><small>时间</small><strong>{{ formatTime(result.created_at) }}</strong></span>
          </div>
          <div v-if="result.details && result.details.length" class="answer-list">
            <article v-for="(detail, index) in result.details" :key="index" class="answer-item" :class="detail.is_correct ? 'correct' : 'wrong'">
              <div class="answer-title"><h3>{{ index + 1 }}. {{ detail.title || `题目 ${detail.q_id}` }}</h3><span>{{ detail.is_correct ? '正确' : '错误' }}</span></div>
              <dl>
                <div><dt>你的答案</dt><dd :class="detail.is_correct ? 'passed' : 'failed'">{{ formatAnswer(detail.user_answer) || '(未作答)' }}</dd></div>
                <div><dt>正确答案</dt><dd class="passed">{{ formatAnswer(detail.correct_answer) || '-' }}</dd></div>
                <div v-if="detail.key_points"><dt>解析</dt><dd>{{ detail.key_points }}</dd></div>
                <div v-if="detail.feedback"><dt>反馈</dt><dd>{{ detail.feedback }}</dd></div>
              </dl>
            </article>
          </div>
          <div v-else class="detail-empty">这份成绩暂未提供逐题明细。</div>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
defineProps({ result: { type: Object, default: null } })
defineEmits(['close'])
function formatAnswer(answer) {
  if (typeof answer === 'object' && answer !== null) return Object.entries(answer).map(([key, value]) => `空${key}:${value}`).join(' ')
  return String(answer ?? '')
}
function formatTime(value) {
  if (!value) return ''
  const date = new Date(value)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}
</script>

<style scoped>
.result-detail { width: min(100%, 700px); }
.result-summary { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 13px; margin-bottom: 18px; padding: 16px; border-radius: 14px; background: var(--portal-soft); }
.result-summary small, .result-summary strong { display: block; }
.result-summary small { margin-bottom: 4px; color: var(--portal-muted); font-size: 11px; }
.result-summary strong { overflow-wrap: anywhere; font-size: 13px; line-height: 1.5; }
.answer-list { display: grid; gap: 12px; }
.answer-item { padding: 16px; border: 1px solid var(--portal-border); border-radius: 14px; background: #fff; }
.answer-item.correct { border-color: #b9d4c4; }
.answer-item.wrong { border-color: #e5b8b2; }
.answer-title { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.answer-title h3 { margin: 0; font-size: 13px; line-height: 1.65; }
.answer-title > span { flex-shrink: 0; font-size: 11px; font-weight: 800; }
.answer-item dl { margin: 12px 0 0; }
.answer-item dl > div { display: grid; grid-template-columns: 68px 1fr; gap: 8px; margin-top: 7px; font-size: 12px; line-height: 1.65; }
.answer-item dt { color: var(--portal-muted); }
.answer-item dd { margin: 0; overflow-wrap: anywhere; white-space: pre-wrap; }
.passed { color: #20543d; }
.failed { color: #b54a42; }
.detail-empty { padding: 24px 0; color: var(--portal-muted); text-align: center; font-size: 13px; }
</style>
