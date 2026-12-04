import { createRouter, createWebHistory } from 'vue-router'
import EntryView from '../views/EntryView.vue'
import ExamView from '../views/ExamView.vue'
import ResultView from '../views/ResultView.vue'
import AdminView from '../views/AdminView.vue'
import CourseLearn from '../views/CourseLearn.vue'
import PackageLearn from '../views/PackageLearn.vue'
import PackageLearnMagazine from '../views/PackageLearnMagazine.vue'
import MineView from '../views/MineView.vue'
import ExamCenter from '../views/ExamCenter.vue'
import HomeView from '../views/HomeView.vue'
import BindingView from '../views/BindingView.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'entry', component: EntryView },
    { path: '/home', name: 'home', component: HomeView },
    { path: '/learn', name: 'learn', component: PackageLearnMagazine },
    { path: '/learn/package/:key', name: 'package-learn', component: PackageLearnMagazine },
    { path: '/learn/manual', name: 'manual-learn', component: PackageLearn },
    { path: '/learn/manual/package/:key', name: 'manual-package-learn', component: PackageLearn },
    { path: '/learn/magazine', name: 'magazine-learn', component: PackageLearnMagazine },
    { path: '/learn/magazine/package/:key', name: 'magazine-package-learn', component: PackageLearnMagazine },
    { path: '/learn/course/:id', name: 'course-learn', component: CourseLearn },
    { path: '/query', redirect: to => ({ path: '/mine', query: to.query }) },
    { path: '/mine', name: 'mine', component: MineView },
    { path: '/exam-center', name: 'exam-center', component: ExamCenter },
    { path: '/binding', name: 'binding', component: BindingView },
    { path: '/exam', name: 'exam', component: ExamView },
    { path: '/result', name: 'result', component: ResultView },
    { path: '/admin', name: 'admin', component: AdminView },
  ]
})

export default router
