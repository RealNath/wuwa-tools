<script setup lang="ts">
import { ref, shallowRef, computed, onMounted, onUnmounted, watch } from 'vue'
import { Input } from '@/components/ui/input'
import DataWorker from '@/workers/dataWorker?worker'

type Column = {
  prop: string
  label: string
  minWidth?: string
}

const props = defineProps<{
  dataType: 'multitext' | 'questdata'
  columns: Column[]
  searchFields: string[]
  inputId?: string
  placeholder?: string
  lang?: string
}>()

const searchQuery = ref('')
const allItems = shallowRef<Record<string, any>[]>([])
const sortedItems = shallowRef<Record<string, any>[]>([])
const appliedSearchQuery = ref('')
const isLoading = ref(true)
let worker: Worker | null = null

const currentPage = ref(1)
const pageSize = ref(10)
const sortProp = ref('')
const sortOrder = ref<string | null>(null)

function handleSearch() {
  appliedSearchQuery.value = searchQuery.value.trim().toLowerCase()
  currentPage.value = 1
}

function handleSortChange({ prop, order }: { prop: string; order: string | null }) {
  sortProp.value = prop
  sortOrder.value = order
}

const filteredItems = computed(() => {
  let result = allItems.value
  const query = appliedSearchQuery.value

  if (query) {
    result = result.filter((item) =>
      props.searchFields.some((field) => {
        const value = item[field]
        return value !== undefined && value !== null && String(value).toLowerCase().includes(query)
      }),
    )
  }

  return result
})

watch(
  [filteredItems, sortProp, sortOrder],
  ([newFilteredItems, newSortProp, newSortOrder]) => {
    isLoading.value = true
    worker?.postMessage({
      command: 'sort_data',
      data: newFilteredItems,
      prop: newSortProp,
      order: newSortOrder,
    })
  },
  { immediate: true },
)

const paginatedItems = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value
  return sortedItems.value.slice(start, start + pageSize.value)
})

function loadData() {
  isLoading.value = true
  worker?.postMessage({
    command: 'fetch_data',
    dataType: props.dataType,
    version: 'latest',
    lang: props.lang,
  })
}

watch(
  () => props.lang,
  (newLang) => {
    if (newLang !== undefined) loadData()
  },
)

onMounted(() => {
  worker = new DataWorker()

  worker.onmessage = (event) => {
    const result = event.data

    if (result.command === 'sort_data_result') {
      if (result.status === 'success') {
        sortedItems.value = result.data
      } else {
        console.error(result.message)
      }
    } else if (result.status === 'success') {
      allItems.value = result.data
    } else {
      console.error(result.message)
    }

    isLoading.value = false
  }

  loadData()
})

onUnmounted(() => {
  if (worker) worker.terminate()
})
</script>

<template>
  <div class="text-card-foreground shadow-sm p-0 space-y-4">
    <div class="flex items-center p-2 md:p-0 md:pb-4 gap-2">
      <Input
        :id="inputId"
        :disabled="isLoading"
        v-model="searchQuery"
        @keydown.enter="handleSearch"
        type="text"
        :placeholder="placeholder"
      />
      <slot name="toolbar" />
    </div>
    <el-table
      :data="paginatedItems"
      v-loading="isLoading"
      style="width: 100%"
      @sort-change="handleSortChange"
    >
      <el-table-column
        v-for="column in columns"
        :key="column.prop"
        :prop="column.prop"
        :label="column.label"
        sortable="custom"
        :min-width="column.minWidth ?? '120'"
      />
      <template #empty>
        <div v-if="!isLoading">No results found.</div>
        <div v-else>Loading text data...</div>
      </template>
    </el-table>

    <div class="flex justify-center pt-2">
      <el-pagination
        v-model:current-page="currentPage"
        v-model:page-size="pageSize"
        :pager-count="6"
        :page-sizes="[10, 25, 50, 100]"
        layout="total, sizes, prev, pager, next, jumper"
        :total="filteredItems.length"
        class="pagination"
      />
    </div>
  </div>
</template>

<style scoped>
@media (max-width: 768px) {
  .pagination {
    flex-wrap: wrap;
    justify-content: center;
  }
  :deep(.btn-prev) {
    margin-left: 0 !important;
    order: 1;
    margin-top: 5px;
  }
  :deep(.el-pager) {
    order: 2;
    margin-top: 5px;
  }
  :deep(.btn-next) {
    order: 3;
    margin-top: 5px;
  }
  .pagination::before {
    content: '';
    flex-basis: 100%;
    order: 4;
  }
  :deep(.el-pagination__total) {
    order: 5;
    margin-inline: 5px !important;
    margin-top: 5px;
  }
  :deep(.el-pagination__sizes) {
    order: 6;
    margin-inline: 5px !important;
    margin-top: 5px;
  }
  :deep(.el-pagination__jump) {
    order: 7;
    margin-inline: 5px !important;
    margin-top: 5px;
  }
}
</style>
