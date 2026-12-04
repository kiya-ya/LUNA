<template>
  <div class="portal-page binding-page">
    <AppHeader />
    <section class="portal-heading"><h1>我的带教</h1><p>名额、绑定、奖励与成长记录，在同一个模块里完成。</p></section>
    <nav v-if="authorized" class="binding-tabs" role="tablist" aria-label="带教功能">
      <button v-for="tab in tabs" :key="tab.key" type="button" role="tab" :class="{ active: activeView === tab.key }" :aria-selected="activeView === tab.key" @click="switchModule(tab.key)">{{ tab.label }}</button>
    </nav>
    <div v-if="loading" class="portal-empty">正在核验培训师权限…</div>
    <div v-else-if="!authorized" class="portal-empty binding-denied">
      <h2>{{ expired ? '登录状态已过期' : '账号无培训师权限' }}</h2>
      <p>{{ expired ? '重新登录后即可继续查看绑定信息。' : '当前账号可以学习考试，但不能进入培训师绑定工作台。' }}</p>
      <button v-if="expired" type="button" class="portal-primary" @click="router.push('/')">重新登录</button>
    </div>
    <iframe v-else :key="activeView" class="binding-frame" :src="bindingUrl" :style="{ height: `${frameHeight}px` }" title="培训师绑定工作台"></iframe>
    <BottomNav active="binding" :uid="uid" />
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import AppHeader from '../components/AppHeader.vue'
import BottomNav from '../components/BottomNav.vue'

const router = useRouter()
const uid = ref('')
const loading = ref(true)
const authorized = ref(false)
const expired = ref(false)
const activeView = ref('home')
const frameHeight = ref(900)
const tabs = [{ key: 'home', label: '我的带教' }, { key: 'bind', label: '新建绑定' }, { key: 'rewards', label: '奖励记录' }, { key: 'rules', label: '规则帮助' }]
const bindingUrl = computed(() => `http://${location.hostname}:5000/portal?embedded=1&view=${activeView.value}`)
function switchModule(view) { activeView.value = view }
function syncModuleMessage(event) {
  if (event.origin !== `http://${location.hostname}:5000`) return
  if (event.data?.type === 'trainer-view-change' && tabs.some(tab => tab.key === event.data.view)) activeView.value = event.data.view
  if (event.data?.type === 'trainer-content-height' && Number.isFinite(event.data.height)) {
    frameHeight.value = Math.max(520, Math.min(20000, Math.ceil(event.data.height)))
  }
}

onMounted(async () => {
  window.addEventListener('message', syncModuleMessage)
  try {
    const saved = JSON.parse(localStorage.getItem('learn_user') || 'null')
    uid.value = saved?.uid || ''
  } catch (error) { uid.value = '' }
  if (!uid.value) { router.push('/'); return }
  try {
    const response = await fetch('/api/learn/session')
    const data = await response.json()
    expired.value = response.status === 401
    authorized.value = response.ok && data.role === 'trainer'
    if (response.ok && data.trainer) {
      localStorage.setItem('learn_user', JSON.stringify({ name: data.trainer.nickname, uid: data.trainer.uid, role: data.role }))
      uid.value = data.trainer.uid
    }
  } catch (error) {
    expired.value = true
  } finally {
    loading.value = false
  }
})
onUnmounted(() => window.removeEventListener('message', syncModuleMessage))
</script>

<style scoped>
.binding-page { min-height: 100vh; padding-bottom: calc(104px + env(safe-area-inset-bottom)); }
.binding-tabs { position: sticky; top: 0; z-index: 70; display: grid; grid-template-columns: repeat(4,minmax(0,1fr)); gap: 5px; margin: 0 16px 12px; padding: 5px; border: 1px solid var(--portal-border); border-radius: 14px; background: #f0ebe2; box-shadow: 0 8px 20px rgba(60,42,26,.08); }
.binding-tabs button { min-height: 42px; padding: 4px 2px; border: 0; border-radius: 10px; background: transparent; color: var(--portal-muted); font-size: 11px; font-weight: 800; transition: background .2s,color .2s,transform .18s; }
.binding-tabs button:hover { color: var(--portal-primary); transform: translateY(-1px); }
.binding-tabs button.active { background: var(--portal-text); color: #fffaf2; }
.binding-frame { display: block; width: 100%; min-height: 520px; border: 0; background: var(--portal-bg); }
.binding-denied { margin-top: 30px; }
@media (max-width: 480px) { .binding-page .portal-heading { padding-top: 10px; padding-bottom: 14px; } }
</style>
