<script setup lang="ts">
import { Settings } from '@lucide/vue'
const emit = defineEmits<{ settings: [] }>()
</script>

<template>
  <header class="app-header">
    <div class="app-header-brand"><img src="/brand/silug-launch-symbol.svg" alt="" width="20" height="20" /><span>Silug <strong>AdminDesk</strong></span></div>
    <button class="button secondary header-settings" aria-label="Open Settings" @click="emit('settings')"><Settings :size="14" />Settings</button>
  </header>
</template>
