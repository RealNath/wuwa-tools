<script setup lang="ts">
import { ref } from 'vue'
import DataTable from '@/components/DataTable.vue'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import LanguageRadioGroup from '@/components/LanguageRadioGroup.vue'

const langPosition = ref('en')

const columns = [
  { prop: 'Id', label: 'Id', minWidth: '120' },
  { prop: 'Content', label: 'Content', minWidth: '200' },
]
const searchFields = ['Id', 'Content']
</script>

<template>
  <DataTable
    class="border rounded-md bg-card md:p-4"
    data-type="multitext"
    :columns="columns"
    :search-fields="searchFields"
    :lang="langPosition"
    input-id="other-language-search"
    placeholder="Search Id or Content here."
  >
    <template #toolbar>
      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <Button variant="outline" class="px-4">{{ langPosition }}</Button>
        </DropdownMenuTrigger>

        <DropdownMenuContent>
          <DropdownMenuGroup>
            <DropdownMenuLabel>Select a Language</DropdownMenuLabel>
            <LanguageRadioGroup v-model="langPosition" />
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </template>
  </DataTable>
</template>
