import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: () => import('../views/HomeView.vue'),
      meta: { title: 'NeuroGarden - Home' }
    },
    {
      path: '/library',
      name: 'library',
      component: () => import('../views/LibraryView.vue'),
      meta: { title: 'NeuroGarden - Library' }
    },
    {
      path: '/reader/:id',
      name: 'reader',
      component: () => import('../components/Reader/ReaderView.vue'),
      props: true,
      meta: { title: 'NeuroGarden - Reader' }
    },
    {
      path: '/explorer',
      name: 'explorer',
      component: () => import('../views/ExplorerView.vue'),
      meta: { title: 'NeuroGarden - Knowledge Explorer' }
    },
    {
      path: '/explorer/:contentId',
      name: 'content-explorer',
      component: () => import('../views/ExplorerView.vue'),
      props: true,
      meta: { title: 'NeuroGarden - Content Explorer' }
    },
    {
      path: '/chat',
      name: 'chat',
      component: () => import('../components/Assistant/ChatInterface.vue'),
      meta: { title: 'NeuroGarden - AI Assistant' }
    },
    {
      path: '/upload',
      name: 'upload',
      component: () => import('../views/UploadView.vue'),
      meta: { title: 'NeuroGarden - Upload Content' }
    },
    {
      path: '/search',
      name: 'search',
      component: () => import('../views/SearchView.vue'),
      meta: { title: 'NeuroGarden - Search' }
    },
    {
      path: '/annotations',
      name: 'annotations',
      component: () => import('../views/AnnotationsView.vue'),
      meta: { title: 'NeuroGarden - Annotations' }
    },
    {
      path: '/settings',
      name: 'settings',
      component: () => import('../views/SettingsView.vue'),
      meta: { title: 'NeuroGarden - Settings' }
    },
    {
      path: '/analytics',
      name: 'analytics',
      component: () => import('../views/AnalyticsDashboardView.vue'),
      meta: { title: 'NeuroGarden - Analytics Dashboard' }
    },
    {
      // Catch all route for 404
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: () => import('../views/NotFoundView.vue'),
      meta: { title: 'NeuroGarden - Page Not Found' }
    }
  ]
})

// Navigation guards
router.beforeEach((to, from, next) => {
  // Update document title
  if (to.meta.title) {
    document.title = to.meta.title
  }
  
  next()
})

export default router