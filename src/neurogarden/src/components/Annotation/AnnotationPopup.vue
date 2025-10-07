<template>
  <Teleport to="body">
    <div
      v-if="visible"
      ref="popup"
      :style="popupStyle"
      class="annotation-popup fixed z-50 bg-white rounded-lg shadow-lg border border-gray-200 p-3 min-w-48"
      @click.stop
    >
      <!-- Quick Actions -->
      <div class="flex items-center space-x-2 mb-3">
        <button
          @click="quickHighlight"
          class="flex items-center px-2 py-1 bg-yellow-50 text-yellow-700 rounded text-sm hover:bg-yellow-100"
          title="Highlight"
        >
          <span class="w-3 h-3 bg-yellow-400 rounded mr-1"></span>
          Highlight
        </button>
        <button
          @click="quickNote"
          class="flex items-center px-2 py-1 bg-blue-50 text-blue-700 rounded text-sm hover:bg-blue-100"
          title="Add Note"
        >
          <ChatBubbleLeftIcon class="w-3 h-3 mr-1" />
          Note
        </button>
        <button
          @click="quickBookmark"
          class="flex items-center px-2 py-1 bg-green-50 text-green-700 rounded text-sm hover:bg-green-100"
          title="Bookmark"
        >
          <BookmarkIcon class="w-3 h-3 mr-1" />
          Bookmark
        </button>
      </div>

      <!-- Expanded Form -->
      <div v-if="showForm" class="space-y-3">
        <div>
          <label class="block text-xs font-medium text-gray-700 mb-1">Type</label>
          <select 
            v-model="annotationType" 
            class="w-full text-sm border border-gray-300 rounded px-2 py-1"
          >
            <option value="highlight">Highlight</option>
            <option value="note">Note</option>
            <option value="bookmark">Bookmark</option>
            <option value="question">Question</option>
          </select>
        </div>

        <div>
          <label class="block text-xs font-medium text-gray-700 mb-1">Note</label>
          <textarea
            ref="noteInput"
            v-model="note"
            placeholder="Add your thoughts..."
            class="w-full text-sm border border-gray-300 rounded px-2 py-1 resize-none"
            rows="3"
            @keydown.escape="cancel"
          ></textarea>
        </div>

        <div>
          <label class="block text-xs font-medium text-gray-700 mb-1">Tags</label>
          <input
            v-model="tagsInput"
            type="text"
            placeholder="tag1, tag2, tag3"
            class="w-full text-sm border border-gray-300 rounded px-2 py-1"
            @keydown.escape="cancel"
          />
          <p class="text-xs text-gray-500 mt-1">Separate tags with commas</p>
        </div>

        <div class="flex items-center justify-between pt-2">
          <button
            @click="cancel"
            class="px-3 py-1 text-sm text-gray-600 hover:text-gray-800"
          >
            Cancel
          </button>
          <button
            @click="save"
            :disabled="!canSave"
            :class="[
              'px-3 py-1 text-sm rounded',
              canSave
                ? 'bg-primary-600 text-white hover:bg-primary-700'
                : 'bg-gray-100 text-gray-400 cursor-not-allowed'
            ]"
          >
            Save
          </button>
        </div>
      </div>

      <!-- Selected Text Preview -->
      <div v-if="selection?.text" class="text-xs text-gray-600 mt-2 pt-2 border-t border-gray-100">
        <p class="font-medium mb-1">Selected:</p>
        <p class="italic">"{{ truncateText(selection.text, 80) }}"</p>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, computed, nextTick, onMounted, onUnmounted } from 'vue'
import { ChatBubbleLeftIcon, BookmarkIcon } from '@heroicons/vue/24/outline'

const props = defineProps({
  position: {
    type: Object,
    required: true,
    default: () => ({ x: 0, y: 0 })
  },
  selection: {
    type: Object,
    default: null
  },
  visible: {
    type: Boolean,
    default: true
  }
})

const emit = defineEmits(['create', 'cancel'])

// State
const popup = ref(null)
const noteInput = ref(null)
const showForm = ref(false)
const annotationType = ref('highlight')
const note = ref('')
const tagsInput = ref('')

// Computed
const popupStyle = computed(() => {
  const style = {
    left: `${props.position.x}px`,
    top: `${props.position.y}px`,
    transform: 'translate(-50%, -100%)',
    marginTop: '-10px'
  }

  // Adjust position if popup would go off screen
  if (popup.value) {
    const rect = popup.value.getBoundingClientRect()
    const viewportWidth = window.innerWidth
    const viewportHeight = window.innerHeight

    // Adjust horizontal position
    if (props.position.x + rect.width / 2 > viewportWidth) {
      style.left = `${viewportWidth - rect.width - 10}px`
      style.transform = 'translate(0, -100%)'
    } else if (props.position.x - rect.width / 2 < 0) {
      style.left = '10px'
      style.transform = 'translate(0, -100%)'
    }

    // Adjust vertical position if popup would go above viewport
    if (props.position.y - rect.height < 0) {
      style.top = `${props.position.y}px`
      style.transform = style.transform.replace('-100%', '10px')
      style.marginTop = '10px'
    }
  }

  return style
})

const canSave = computed(() => {
  return annotationType.value === 'highlight' || note.value.trim().length > 0
})

const tags = computed(() => {
  return tagsInput.value
    .split(',')
    .map(tag => tag.trim())
    .filter(tag => tag.length > 0)
})

// Methods
function quickHighlight() {
  annotationType.value = 'highlight'
  save()
}

function quickNote() {
  annotationType.value = 'note'
  showForm.value = true
  nextTick(() => {
    if (noteInput.value) {
      noteInput.value.focus()
    }
  })
}

function quickBookmark() {
  annotationType.value = 'bookmark'
  note.value = 'Bookmarked'
  save()
}

function save() {
  if (!canSave.value) return

  const annotation = {
    type: annotationType.value,
    note: note.value.trim() || undefined,
    tags: tags.value.length > 0 ? tags.value : undefined,
    selection: props.selection
  }

  emit('create', annotation)
  reset()
}

function cancel() {
  emit('cancel')
  reset()
}

function reset() {
  showForm.value = false
  annotationType.value = 'highlight'
  note.value = ''
  tagsInput.value = ''
}

function truncateText(text, maxLength) {
  if (!text) return ''
  return text.length > maxLength ? text.substring(0, maxLength) + '...' : text
}

// Handle clicks outside popup
function handleClickOutside(event) {
  if (popup.value && !popup.value.contains(event.target)) {
    cancel()
  }
}

// Handle escape key
function handleEscape(event) {
  if (event.key === 'Escape') {
    cancel()
  }
}

// Lifecycle
onMounted(() => {
  document.addEventListener('click', handleClickOutside)
  document.addEventListener('keydown', handleEscape)
})

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside)
  document.removeEventListener('keydown', handleEscape)
})
</script>

<style scoped>
.annotation-popup {
  animation: fadeInUp 0.15s ease-out;
}

@keyframes fadeInUp {
  from {
    opacity: 0;
    transform: translate(-50%, -100%) translateY(10px);
  }
  to {
    opacity: 1;
    transform: translate(-50%, -100%) translateY(0);
  }
}

/* Arrow pointing down */
.annotation-popup::after {
  content: '';
  position: absolute;
  top: 100%;
  left: 50%;
  transform: translateX(-50%);
  width: 0;
  height: 0;
  border-left: 8px solid transparent;
  border-right: 8px solid transparent;
  border-top: 8px solid white;
  filter: drop-shadow(0 2px 1px rgba(0, 0, 0, 0.1));
}
</style>