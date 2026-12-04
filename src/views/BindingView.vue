<template>
  <div class="portal-page binding-page">
    <AppHeader />
    <section class="portal-heading"><h1>我的带教</h1><p>名额、绑定、奖励与成长记录，在同一个模块里完成。</p></section>
    <div v-if="loading" class="portal-empty">正在核验培训师权限…</div>
    <div v-else-if="!authorized" class="portal-empty binding-denied">
      <h2>{{ expired ? '登录状态已过期' : '账号无培训师权限' }}</h2>
      <p>{{ expired ? '重新登录后即可继续查看绑定信息。' : '当前账号可以学习考试，但不能进入培训师绑定工作台。' }}</p>
      <button v-if="expired" type="button" class="portal-primary" @click="router.push('/')">重新登录</button>
    </div>
    <iframe v-else class="binding-frame" :src="bindingUrl" title="培训师绑定工作台"></iframe>
    <BottomNav active="binding" :uid="uid" />
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import AppHeader from '../components/AppHeader.vue'
import BottomNav from '../components/BottomNav.vue'

const router = useRouter()
const uid = ref('')
const loading = ref(true)
const authorized = ref(false)
const expired = ref(false)
const bindingUrl = computed(() => `http://${location.hostname}:5000/portal?embedded=1`)

onMounted(async () => {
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
</script>

<style scoped>
.binding-page { height: 100vh; padding-bottom: calc(76px + env(safe-area-inset-bottom)); overflow: hidden; }
.binding-frame { display: block; width: 100%; height: calc(100vh - 187px); min-height: 460px; border: 0; background: var(--portal-bg); }
.binding-denied { margin-top: 30px; }
@media (max-width: 480px) { .binding-page .portal-heading { padding-top: 10px; padding-bottom: 14px; } .binding-frame { height: calc(100vh - 172px); } }
</style>
