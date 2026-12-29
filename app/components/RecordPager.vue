<script setup lang="ts">
import { ChevronLeft, ChevronRight } from '@lucide/vue'
const props = defineProps<{ page: number; total: number; loading?: boolean }>()
const emit = defineEmits<{ change: [page: number] }>()
const pages = computed(() => Math.max(1,Math.ceil(props.total/25)))
</script><template><div class="pagination"><span>{{ total ? (page-1)*25+1 : 0 }}–{{ Math.min(page*25,total) }} of {{ total }}</span><div><button class="icon-button" aria-label="Previous page" :disabled="page <= 1 || loading" @click="emit('change',page-1)"><ChevronLeft :size="15" /></button><span>{{ page }} / {{ pages }}</span><button class="icon-button" aria-label="Next page" :disabled="page >= pages || loading" @click="emit('change',page+1)"><ChevronRight :size="15" /></button></div></div></template>
