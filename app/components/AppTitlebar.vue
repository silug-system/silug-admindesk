<script setup lang="ts">
import { Settings, Minus, Square, X } from '@lucide/vue'
import type { Preferences } from '../lib/preferences'
import { createWindowControls, type WindowAction } from '../lib/window-controls'
const props = defineProps<{ preferences: Preferences }>()
const emit = defineEmits<{ settings: []; error: [message: string]; native: [available: boolean] }>()
const native = ref(false)
let controls = createWindowControls(null)
onMounted(async () => { try { const { isTauri } = await import('@tauri-apps/api/core'); if (isTauri()) { const { getCurrentWindow } = await import('@tauri-apps/api/window'); controls = createWindowControls(getCurrentWindow()); native.value = true; emit('native', true) } } catch { emit('error', 'Desktop window controls are unavailable.') } })
async function action(value: WindowAction) { try { await controls.run(value) } catch { emit('error', 'The window action could not be completed. Use the system keyboard controls or try again.') } }
</script>
<template><header class="app-titlebar"><div class="titlebar-drag" data-tauri-drag-region><img src="/brand/silug-launch-symbol.svg" alt="" width="18" height="18" data-tauri-drag-region /><span data-tauri-drag-region>Silug <strong data-tauri-drag-region>AdminDesk</strong></span></div><div class="window-actions"><button class="titlebar-button" title="Settings (Ctrl+,)" aria-label="Open Settings" @click="emit('settings')"><Settings :size="14" /></button><template v-if="native"><button v-if="props.preferences.minimize" class="titlebar-button" aria-label="Minimize window" title="Minimize" @click="action('minimize')"><Minus :size="15" /></button><button v-if="props.preferences.maximize" class="titlebar-button" aria-label="Maximize or restore window" title="Maximize / restore" @click="action('maximize')"><Square :size="12" /></button><button v-if="props.preferences.close" class="titlebar-button window-close" aria-label="Close window" title="Close (Alt+F4)" @click="action('close')"><X :size="16" /></button></template></div></header></template>
