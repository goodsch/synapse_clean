<template>
  <div class="modal-overlay fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
    <div class="modal bg-white rounded-lg shadow-xl max-w-md w-full mx-4">
      <div class="modal-header border-b border-gray-200 p-4">
        <h3 class="text-lg font-semibold">{{ annotation ? 'Edit' : 'Create' }} Annotation</h3>
      </div>
      
      <div class="modal-body p-4 space-y-4">
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Type</label>
          <select v-model="form.type" class="w-full border border-gray-300 rounded-md px-3 py-2">
            <option value="highlight">Highlight</option>
            <option value="note">Note</option>
            <option value="bookmark">Bookmark</option>
            <option value="question">Question</option>
          </select>
        </div>
        
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Note</label>
          <textarea 
            v-model="form.note"
            rows="4"
            class="w-full border border-gray-300 rounded-md px-3 py-2"
            placeholder="Add your note..."
          ></textarea>
        </div>
        
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Tags</label>
          <input 
            v-model="form.tags"
            type="text"
            class="w-full border border-gray-300 rounded-md px-3 py-2"
            placeholder="tag1, tag2, tag3"
          />
        </div>
      </div>
      
      <div class="modal-footer border-t border-gray-200 p-4 flex justify-end space-x-3">
        <button @click="$emit('cancel')" class="btn-secondary">Cancel</button>
        <button @click="handleSave" class="btn-primary">Save</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue'

const props = defineProps({
  annotation: Object
})

const emit = defineEmits(['save', 'cancel'])

const form = ref({
  type: 'note',
  note: '',
  tags: ''
})

watch(() => props.annotation, (annotation) => {
  if (annotation) {
    form.value = {
      type: annotation.type,
      note: annotation.note || '',
      tags: annotation.tags?.join(', ') || ''
    }
  }
}, { immediate: true })

function handleSave() {
  const data = {
    type: form.value.type,
    note: form.value.note,
    tags: form.value.tags.split(',').map(t => t.trim()).filter(t => t)
  }
  emit('save', data)
}
</script>