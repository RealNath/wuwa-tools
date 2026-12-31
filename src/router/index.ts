import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'

declare module 'vue-router' {
  interface RouteMeta {
    title?: string
  }
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: HomeView,
    },
    {
      path: '/multi-text',
      name: 'MultiText',
      component: () => import('../views/MultiTextView.vue'),
      meta: { title: 'MultiText Viewer | Wuwa Wiki Tools' },
    },
    {
      path: '/other-languages',
      name: 'Other Languages',
      component: () => import('../views/OtherLanguageView.vue'),
      meta: { title: 'Other Languages | Wuwa Wiki Tools' },
    },
    {
      path: '/dialogue-generator',
      name: 'Generate Dialogue',
      component: () => import('../views/GenerateDialogueView.vue'),
      meta: { title: 'Dialogue Generator | Wuwa Wiki Tools' },
    },
    {
      path: '/about',
      name: 'about',
      // route level code-splitting
      // this generates a separate chunk (About.[hash].js) for this route
      // which is lazy-loaded when the route is visited.
      component: () => import('../views/AboutView.vue'),
      meta: { title: 'About Wuwa Wiki Tools' },
    },
  ],
})

const DEFAULT_TITLE = 'Wuthering Waves Wiki Tools'
router.afterEach((to) => {
  document.title = to.meta.title || DEFAULT_TITLE
})

export default router
