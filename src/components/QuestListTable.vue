<script setup lang="ts">
import DataTable from '@/components/DataTable.vue'

const columns = [
  { prop: 'QuestId', label: 'QuestId', minWidth: '120' },
  { prop: 'QuestName', label: 'Quest Name', minWidth: '200' },
]
const searchFields = ['QuestId', 'QuestName']
</script>

<template>
  <DataTable
    data-type="questdata"
    :columns="columns"
    :search-fields="searchFields"
    input-id="quest-data-search"
    placeholder="Search Id or Content here."
  />
</template>
