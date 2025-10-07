<template>
  <nav class="navbar fixed top-0 left-0 right-0 z-40 bg-white border-b border-gray-200 no-print">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div class="flex justify-between items-center h-16">
        <!-- Logo and Brand -->
        <div class="flex items-center space-x-4">
          <router-link to="/" class="flex items-center space-x-2">
            <div class="w-8 h-8 bg-gradient-to-r from-primary-600 to-primary-700 rounded-lg flex items-center justify-center">
              <span class="text-white font-bold text-sm">NG</span>
            </div>
            <span class="text-xl font-semibold text-gray-900">NeuroGarden</span>
          </router-link>
        </div>

        <!-- Main Navigation -->
        <div class="hidden md:flex items-center space-x-1">
          <router-link
            to="/library"
            v-slot="{ isActive }"
            class="nav-link"
          >
            <div :class="[
              'px-3 py-2 rounded-md text-sm font-medium transition-colors',
              isActive
                ? 'bg-primary-100 text-primary-700'
                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
            ]">
              <BookOpenIcon class="w-4 h-4 mr-2 inline" />
              Library
            </div>
          </router-link>

          <router-link
            to="/search"
            v-slot="{ isActive }"
            class="nav-link"
          >
            <div :class="[
              'px-3 py-2 rounded-md text-sm font-medium transition-colors',
              isActive
                ? 'bg-primary-100 text-primary-700'
                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
            ]">
              <MagnifyingGlassIcon class="w-4 h-4 mr-2 inline" />
              Search
            </div>
          </router-link>

          <router-link
            to="/knowledge-graph"
            v-slot="{ isActive }"
            class="nav-link"
          >
            <div :class="[
              'px-3 py-2 rounded-md text-sm font-medium transition-colors',
              isActive
                ? 'bg-primary-100 text-primary-700'
                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
            ]">
              <Square3Stack3DIcon class="w-4 h-4 mr-2 inline" />
              Graph
            </div>
          </router-link>

          <router-link
            to="/pathways"
            v-slot="{ isActive }"
            class="nav-link"
          >
            <div :class="[
              'px-3 py-2 rounded-md text-sm font-medium transition-colors',
              isActive
                ? 'bg-primary-100 text-primary-700'
                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
            ]">
              <ShareIcon class="w-4 h-4 mr-2 inline" />
              Pathways
            </div>
          </router-link>

          <router-link
            to="/annotations"
            v-slot="{ isActive }"
            class="nav-link"
          >
            <div :class="[
              'px-3 py-2 rounded-md text-sm font-medium transition-colors',
              isActive
                ? 'bg-primary-100 text-primary-700'
                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
            ]">
              <BookmarkIcon class="w-4 h-4 mr-2 inline" />
              Notes
            </div>
          </router-link>
        </div>

        <!-- Right Side Actions -->
        <div class="flex items-center space-x-3">
          <!-- Search Dropdown -->
          <SearchDropdown
            :documents="documents"
            placeholder="Search..."
            aria-label="Search documents"
            class="hidden sm:block w-64"
            @select="handleSearchSelect"
          />

          <!-- Upload Button -->
          <router-link
            to="/upload"
            class="btn-primary text-sm px-3 py-2"
          >
            <PlusIcon class="w-4 h-4 mr-1 inline" />
            Upload
          </router-link>

          <!-- User Menu -->
          <Menu as="div" class="relative">
            <MenuButton class="flex items-center p-2 rounded-full hover:bg-gray-100 focus:ring-2 focus:ring-primary-500">
              <UserCircleIcon class="w-6 h-6 text-gray-600" />
            </MenuButton>
            
            <transition
              enter-active-class="transition ease-out duration-100"
              enter-from-class="transform opacity-0 scale-95"
              enter-to-class="transform opacity-100 scale-100"
              leave-active-class="transition ease-in duration-75"
              leave-from-class="transform opacity-100 scale-100"
              leave-to-class="transform opacity-0 scale-95"
            >
              <MenuItems class="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none">
                <div class="py-1">
                  <MenuItem v-slot="{ active }">
                    <router-link
                      to="/settings"
                      :class="[
                        active ? 'bg-gray-100' : '',
                        'group flex items-center px-4 py-2 text-sm text-gray-700'
                      ]"
                    >
                      <CogIcon class="w-4 h-4 mr-3" />
                      Settings
                    </router-link>
                  </MenuItem>
                  
                  <MenuItem v-slot="{ active }">
                    <button
                      @click="exportData"
                      :class="[
                        active ? 'bg-gray-100' : '',
                        'group flex w-full items-center px-4 py-2 text-sm text-gray-700'
                      ]"
                    >
                      <ArrowDownTrayIcon class="w-4 h-4 mr-3" />
                      Export Data
                    </button>
                  </MenuItem>
                  
                  <div class="border-t border-gray-100 my-1"></div>
                  
                  <MenuItem v-slot="{ active }">
                    <button
                      @click="showHelp"
                      :class="[
                        active ? 'bg-gray-100' : '',
                        'group flex w-full items-center px-4 py-2 text-sm text-gray-700'
                      ]"
                    >
                      <QuestionMarkCircleIcon class="w-4 h-4 mr-3" />
                      Help
                    </button>
                  </MenuItem>
                </div>
              </MenuItems>
            </transition>
          </Menu>

          <!-- Mobile Menu Button -->
          <button
            @click="mobileMenuOpen = !mobileMenuOpen"
            class="md:hidden p-2 rounded-md hover:bg-gray-100 focus:ring-2 focus:ring-primary-500"
          >
            <Bars3Icon v-if="!mobileMenuOpen" class="w-6 h-6 text-gray-600" />
            <XMarkIcon v-else class="w-6 h-6 text-gray-600" />
          </button>
        </div>
      </div>
    </div>

    <!-- Mobile Menu -->
    <div v-if="mobileMenuOpen" class="md:hidden border-t border-gray-200 bg-white">
      <div class="px-2 pt-2 pb-3 space-y-1">
        <!-- Mobile Search -->
        <div class="px-3 py-2">
          <SearchDropdown
            :documents="documents"
            placeholder="Search..."
            aria-label="Search documents"
            class="w-full"
            @select="handleSearchSelect"
          />
        </div>

        <!-- Mobile Navigation Links -->
        <router-link
          to="/library"
          class="mobile-nav-link"
          @click="mobileMenuOpen = false"
        >
          <BookOpenIcon class="w-5 h-5 mr-3" />
          Library
        </router-link>

        <router-link
          to="/search"
          class="mobile-nav-link"
          @click="mobileMenuOpen = false"
        >
          <MagnifyingGlassIcon class="w-5 h-5 mr-3" />
          Search
        </router-link>

        <router-link
          to="/knowledge-graph"
          class="mobile-nav-link"
          @click="mobileMenuOpen = false"
        >
          <Square3Stack3DIcon class="w-5 h-5 mr-3" />
          Knowledge Graph
        </router-link>

        <router-link
          to="/pathways"
          class="mobile-nav-link"
          @click="mobileMenuOpen = false"
        >
          <ShareIcon class="w-5 h-5 mr-3" />
          Neural Pathways
        </router-link>

        <router-link
          to="/annotations"
          class="mobile-nav-link"
          @click="mobileMenuOpen = false"
        >
          <BookmarkIcon class="w-5 h-5 mr-3" />
          Notes
        </router-link>

        <router-link
          to="/upload"
          class="mobile-nav-link"
          @click="mobileMenuOpen = false"
        >
          <PlusIcon class="w-5 h-5 mr-3" />
          Upload Content
        </router-link>

        <router-link
          to="/settings"
          class="mobile-nav-link"
          @click="mobileMenuOpen = false"
        >
          <CogIcon class="w-5 h-5 mr-3" />
          Settings
        </router-link>
      </div>
    </div>
  </nav>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { Menu, MenuButton, MenuItems, MenuItem } from '@headlessui/vue'
import {
  BookOpenIcon,
  Square3Stack3DIcon,
  BookmarkIcon,
  ShareIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  UserCircleIcon,
  CogIcon,
  ArrowDownTrayIcon,
  QuestionMarkCircleIcon,
  Bars3Icon,
  XMarkIcon
} from '@heroicons/vue/24/outline'
import SearchDropdown from '../Search/SearchDropdown.vue'
import apiClient from '../../services/api'

const router = useRouter()

// State
const mobileMenuOpen = ref(false)
const documents = ref([])
const documentsLoading = ref(false)

// Computed
const hasDocuments = computed(() => documents.value.length > 0)

// Methods
async function loadDocuments() {
  if (documentsLoading.value) return

  documentsLoading.value = true

  try {
    const response = await apiClient.get('/api/documents', {
      params: { limit: 1000 } // Load enough for effective search
    })

    documents.value = response.data.results || response.data || []
    console.log(`[Navbar] Loaded ${documents.value.length} documents for search`)
  } catch (error) {
    console.warn('[Navbar] Failed to load documents for search:', error.message)
    documents.value = []
  } finally {
    documentsLoading.value = false
  }
}

function handleSearchSelect(result) {
  console.log('[Navbar] Document selected:', result.title)
  mobileMenuOpen.value = false
}

function exportData() {
  // Implement data export functionality
  console.log('Export data')
}

function showHelp() {
  // Implement help functionality
  console.log('Show help')
}

// Lifecycle
onMounted(() => {
  loadDocuments()
})
</script>

<style scoped>
.navbar {
  backdrop-filter: blur(8px);
  background-color: rgba(255, 255, 255, 0.95);
}

.nav-link {
  position: relative;
}

.mobile-nav-link {
  display: flex;
  align-items: center;
  padding: 0.5rem 0.75rem;
  border-radius: 0.375rem;
  font-size: 1rem;
  font-weight: 500;
  color: #374151;
  transition: all 0.2s;
}

.mobile-nav-link:hover {
  color: #111827;
  background-color: #f3f4f6;
}

.router-link-active .mobile-nav-link {
  background-color: #dbeafe;
  color: #1d4ed8;
}

/* Smooth transitions */
.nav-link > div,
.mobile-nav-link {
  transition: all 0.15s ease;
}
</style>