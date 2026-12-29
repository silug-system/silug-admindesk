<script setup lang="ts">
import { useAdminContext, readableError } from '../lib/context'
import { boardWritePayload } from '../lib/board-payload'
import { boardStatuses, type Board, type BoardInput } from '../types/inventory'
const props=defineProps<{board:Board}>(), emit=defineEmits<{saved:[]}>()
const {api,session}=useAdminContext(), saving=ref(false),error=ref(''),notice=ref('')
const snapshot=(board:Board):BoardInput=>({moduleId:board.moduleId,serialNumber:board.serialNumber||'',status:board.status||'produced',hardwareRevision:board.hardwareRevision||'',firmwareVersion:board.firmwareVersion||'',batch:board.batch||'',location:board.location||'',notes:board.notes||''})
const baseline=ref(snapshot(props.board)),form=reactive<BoardInput>({...baseline.value}),refreshPending=ref(false)
const dirty=computed(()=>JSON.stringify(form)!==JSON.stringify(baseline.value))
function loadRefreshedRecord(){Object.assign(form,snapshot(props.board));baseline.value={...form};refreshPending.value=false;error.value='';notice.value=''}
watch(()=>props.board,board=>{
  const latest=snapshot(board)
  if(JSON.stringify(latest)===JSON.stringify(baseline.value))return
  if(dirty.value){refreshPending.value=true;return}
  loadRefreshedRecord()
},{deep:true})

const fields=[{key:'hardwareRevision',label:'Hardware revision',max:100},{key:'firmwareVersion',label:'Firmware version',max:100},{key:'batch',label:'Production batch',max:100},{key:'location',label:'Inventory location',max:150}] as const
const writable=computed(()=>['administrator','operator'].includes(session.value?.role||''))
async function save(){if(!writable.value||saving.value||refreshPending.value)return;error.value='';notice.value='';if(!form.serialNumber.trim()){error.value='Enter the serial number.';return}saving.value=true;try{await api.request(`/admin/boards/${props.board.moduleId}`,{method:'PATCH',body:boardWritePayload(form,props.board)});baseline.value={...form};refreshPending.value=false;notice.value='Board details saved.';emit('saved')}catch(e){error.value=readableError(e)}finally{saving.value=false}}
</script>
<template><section class="detail-panel"><h2>Inventory record</h2><form @submit.prevent="save"><div v-if="refreshPending" class="alert warning" role="status"><div><p>Newer board data arrived. Your unsaved edits are kept below. Copy them if needed, then load the refreshed record before saving.</p><button type="button" class="button secondary" :disabled="saving" @click="loadRefreshedRecord">Load refreshed record</button></div></div><fieldset class="board-fields" :disabled="!writable||saving"><div class="form-grid"><label class="full-width">Board ID<input :value="board.moduleId" class="mono" readonly aria-describedby="immutable-id" /><small id="immutable-id">The board ID cannot be changed after registration.</small></label><label>Serial number *<input v-model="form.serialNumber" name="serialNumber" maxlength="100" required /><small v-if="board.serialProvisional">Provisional identifier. Enter the physical serial to confirm it.</small></label><label>Inventory status<select v-model="form.status" name="status"><option v-for="status in boardStatuses" :key="status">{{ status }}</option></select></label><label v-for="field in fields" :key="field.key">{{ field.label }}<input v-model="form[field.key]" :name="field.key" :maxlength="field.max" /></label><label class="full-width">Notes<textarea v-model="form.notes" name="notes" maxlength="2000" rows="3" /></label></div></fieldset><p v-if="error" class="alert error" role="alert">{{ error }}</p><p v-if="notice" class="alert success" role="status">{{ notice }}</p><button v-if="writable" class="button primary" :disabled="saving||refreshPending">{{ saving?'Saving…':'Save changes' }}</button><p v-else>Inventory is read-only for your staff role.</p></form></section></template>
