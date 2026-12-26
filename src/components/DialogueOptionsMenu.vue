<script setup lang="ts">
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import LanguageRadioGroup from '@/components/LanguageRadioGroup.vue'

defineProps<{
  disabled?: boolean
}>()

const audioLangs = ['None', 'en', 'ja', 'ko', 'zh']
const audioLang = defineModel<string>('audioLang', { required: true })
const lang = defineModel<string>('lang', { required: true })
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <Button variant="outline" class="px-4" :disabled="disabled">Options</Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent class="w-full">
      <DropdownMenuGroup>
        <DropdownMenuLabel>Options</DropdownMenuLabel>
        <slot />
      </DropdownMenuGroup>

      <DropdownMenuSeparator />

      <DropdownMenuGroup>
        <DropdownMenuLabel>Audio Language</DropdownMenuLabel>
        <DropdownMenuRadioGroup v-model="audioLang">
          <DropdownMenuRadioItem v-for="audio in audioLangs" :key="audio" :value="audio">
            {{ audio }}
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuGroup>

      <DropdownMenuSeparator />

      <DropdownMenuGroup>
        <DropdownMenuLabel>Dialogue Language</DropdownMenuLabel>
        <LanguageRadioGroup v-model="lang" />
      </DropdownMenuGroup>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
