import { workflow, trigger, node, ifElse, switchCase, expr } from '@n8n/workflow-sdk';

const entry = trigger({
  type: 'n8n-nodes-base.executeWorkflowTrigger', version: 1.1,
  config: { name: 'When Executed by Another Workflow', position: [0, 368], parameters: {
    inputSource: 'workflowInputs', workflowInputs: { values: [
      { name: 'action', type: 'string' }, { name: 'data', type: 'any' },
      { name: 'telegram_user_id', type: 'number' }, { name: 'whatsapp_phone', type: 'string' },
      { name: 'channel', type: 'string' }, { name: 'private_chat', type: 'boolean' }
    ] }
  } },
  output: [{ action: 'check_availability', data: '{}', channel: 'telegram', telegram_user_id: 123456, whatsapp_phone: '', private_chat: true }]
});

const restaurantDefaults = node({
  type: 'n8n-nodes-base.supabase', version: 1,
  config: { name: 'Read Restaurant Reservation Defaults', position: [240, 560], executeOnce: true, alwaysOutputData: true, onError: 'continueRegularOutput', parameters: {
    resource: 'row', operation: 'getAll', tableId: 'restaurants', returnAll: true, filterType: 'manual', matchType: 'allFilters',
    filters: { conditions: [
      { keyName: 'id', condition: 'eq', keyValue: '3de87f08-f41e-4242-ba08-e84759a29efa' }
    ] }
  } }, credentials: { supabaseApi: { id: 'KwVIutGwvhPQCI4c', name: 'Supabase account' } }, output: [{ id: '3de87f08-f41e-4242-ba08-e84759a29efa', default_duration_min: 90 }] });

const normalize = node({
  type: 'n8n-nodes-base.code', version: 2,
  config: { name: 'Normalize and Validate Request', position: [240, 368], parameters: {
    mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `const raw=$('When Executed by Another Workflow').first()?.json??{};
const settingItems=$input.all().map(x=>x.json??{});
const settingError=settingItems.some(x=>x.error||x.errorMessage||Number(x.statusCode)>=400);
const restaurantSettings=settingItems.find(x=>x.id==='3de87f08-f41e-4242-ba08-e84759a29efa');
const action=String(raw.action??'');
const channel=String(raw.channel??'telegram');
const whatsapp_phone=String(raw.whatsapp_phone??'').trim();
let data={};let error=null;
try { data=typeof raw.data==='string'?JSON.parse(raw.data):raw.data; if(!data||typeof data!=='object'||Array.isArray(data)) throw new Error(); }
catch { data={}; error='data debe ser JSON válido'; }
const restaurant_id='3de87f08-f41e-4242-ba08-e84759a29efa';
const supported=['check_availability','create_reservation','link_telegram_contact','list_my_reservations','modify_reservation','cancel_reservation'];
if(!error&&!supported.includes(action)) error='Acción no válida';
if(!error&&!['telegram','whatsapp'].includes(channel)) error='Canal no válido';
const telegram_user_id=Number(raw.telegram_user_id);
const private_chat=raw.private_chat===true||raw.private_chat==='true';
const hasTelegramIdentity=Number.isSafeInteger(telegram_user_id)&&telegram_user_id>0;
const hasWhatsappIdentity=/^[0-9]{8,15}$/.test(whatsapp_phone.replace(/[^0-9]/g,''));
if(!error&&action!=='check_availability'&&channel==='telegram'&&(!private_chat||!hasTelegramIdentity)) error='Para gestionar reservas propias, comparte tu contacto desde un chat privado.';
if(!error&&action!=='check_availability'&&channel==='whatsapp'&&(!private_chat||!hasWhatsappIdentity)) error='No se pudo verificar la identidad del número de WhatsApp.';
if(!error&&(action==='check_availability'||action==='create_reservation')&&(data.duration_minutes===undefined||data.duration_minutes===null||data.duration_minutes==='')) {
 if(settingError) error='No se pudo leer la duración configurada del restaurante. Inténtalo de nuevo en unos minutos.';
 else { const configured=Number(restaurantSettings?.default_duration_min??90); if(!Number.isInteger(configured)||configured<30||configured>360) error='La duración predeterminada del restaurante no es válida.'; else data.duration_minutes=configured; }
}
const need=['reservation_date','start_time','duration_minutes','party_size'];
if(!error&&(action==='check_availability'||action==='create_reservation')) {
 const missing=need.filter(k=>data[k]===undefined||data[k]===null||data[k]==='');
 if(missing.length) error='Faltan datos: '+missing.join(', ');
}
if(!error&&action==='modify_reservation') {
 if(!data.reservation_id) error='Falta reservation_id';
 else if(!['reservation_date','start_time','duration_minutes','party_size'].some(k=>data[k]!==undefined&&data[k]!==null&&data[k]!=='')) error='Indica qué dato de la reserva quieres cambiar';
 if(!error&&data.reservation_date!==undefined&&data.reservation_date!==null&&data.reservation_date!=='') {
  const d=String(data.reservation_date); const parsed=new Date(d+'T00:00:00Z');
  if(!/^\\d{4}-\\d{2}-\\d{2}$/.test(d)||Number.isNaN(parsed.getTime())||parsed.toISOString().slice(0,10)!==d) error='reservation_date debe ser una fecha válida YYYY-MM-DD';
 }
 if(!error&&data.start_time!==undefined&&data.start_time!==null&&data.start_time!=='') {
  const m=String(data.start_time).match(/^(\\d{2}):(\\d{2})(?::(\\d{2}))?$/);
  if(!m||+m[1]>23||+m[2]>59||+(m[3]??0)>59) error='start_time debe ser una hora válida HH:mm';
  else data.start_time=[m[1],m[2],String(m[3]??'00').padStart(2,'0')].join(':');
 }
 if(!error&&data.duration_minutes!==undefined&&data.duration_minutes!==null&&data.duration_minutes!=='') {
  const n=Number(data.duration_minutes); if(!Number.isInteger(n)||n<1||n>1440) error='duration_minutes debe ser un entero de 1 a 1440'; else data.duration_minutes=n;
 }
 if(!error&&data.party_size!==undefined&&data.party_size!==null&&data.party_size!=='') {
  const n=Number(data.party_size); if(!Number.isInteger(n)||n<1) error='party_size debe ser un entero positivo'; else data.party_size=n;
 }
}
if(!error&&action==='cancel_reservation'&&!data.reservation_id) error='Falta reservation_id';
if(!error&&(action==='check_availability'||action==='create_reservation')) {
 if(!/^\\d{4}-\\d{2}-\\d{2}$/.test(String(data.reservation_date))) error='reservation_date debe tener formato YYYY-MM-DD';
 const m=String(data.start_time??'').match(/^(\\d{2}):(\\d{2})(?::(\\d{2}))?$/);
 if(!error&&!m) error='start_time debe tener formato HH:mm';
 if(!error) { const h=+m[1],mi=+m[2],s=+(m[3]??0); if(h>23||mi>59||s>59) error='Hora no válida'; else data.start_time=[m[1],m[2],String(s).padStart(2,'0')].join(':'); }
 const dur=Number(data.duration_minutes), party=Number(data.party_size);
 if(!error&&(!Number.isInteger(dur)||dur<1||dur>1440)) error='duration_minutes debe ser un entero de 1 a 1440';
 if(!error&&(!Number.isInteger(party)||party<1)) error='party_size debe ser un entero positivo';
 if(!error) { const [h,mi,s]=data.start_time.split(':').map(Number); const end=h*3600+mi*60+s+dur*60; if(end>=86400) error='La reserva debe terminar el mismo día'; else { data.end_time=[Math.floor(end/3600),Math.floor(end%3600/60),end%60].map(x=>String(x).padStart(2,'0')).join(':'); data.duration_minutes=dur; data.party_size=party; } }
}
return [{json:{action,data,restaurant_id,channel,telegram_user_id:hasTelegramIdentity?telegram_user_id:null,whatsapp_phone:channel==='whatsapp'?whatsapp_phone:null,private_chat,ok:!error,error}}];` } },
  output: [{ action: 'check_availability', data: { reservation_date: '2026-12-01', start_time: '20:00:00', end_time: '21:30:00', duration_minutes: 90, party_size: 2 }, restaurant_id: '3de87f08-f41e-4242-ba08-e84759a29efa', ok: true }]
});

const route = switchCase({ version: 3.2, config: { name: 'Route Reservation Action', position: [480, 368], parameters: {
  rules: { values: [
    { outputKey: 'availability', conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'strict' }, conditions: [{ leftValue: expr('{{ $json.action }}'), operator: { type: 'string', operation: 'equals' }, rightValue: 'check_availability' }], combinator: 'and' } },
    { outputKey: 'create', conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'strict' }, conditions: [{ leftValue: expr('{{ $json.action }}'), operator: { type: 'string', operation: 'equals' }, rightValue: 'create_reservation' }], combinator: 'and' } },
    { outputKey: 'manage', conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'strict' }, conditions: [{ leftValue: expr('{{ ["link_telegram_contact","list_my_reservations","modify_reservation","cancel_reservation"].includes($json.action) }}'), operator: { type: 'boolean', operation: 'true' } }], combinator: 'and' } }
  ] }
} } });

const getReservations = node({ type: 'n8n-nodes-base.supabase', version: 1,
  config: { name: 'Get Reservations for Availability', position: [720, 112], executeOnce: true, alwaysOutputData: true, onError: 'continueRegularOutput', parameters: {
    resource: 'row', operation: 'getAll', tableId: 'reservations', returnAll: true, filterType: 'manual', matchType: 'allFilters',
    filters: { conditions: [
      { keyName: 'restaurant_id', condition: 'eq', keyValue: expr('{{ $("Normalize and Validate Request").first().json.restaurant_id }}') },
      { keyName: 'reservation_date', condition: 'eq', keyValue: expr('{{ $("Normalize and Validate Request").first().json.data.reservation_date }}') }
    ] }
  } }, credentials: { supabaseApi: { id: 'KwVIutGwvhPQCI4c', name: 'Supabase account' } }, output: [{ id: 'r1', status: 'confirmed' }] });

const getTables = node({ type: 'n8n-nodes-base.supabase', version: 1,
  config: { name: 'Get Active Tables for Availability', position: [960, 112], executeOnce: true, alwaysOutputData: true, onError: 'continueRegularOutput', parameters: {
    resource: 'row', operation: 'getAll', tableId: 'tables', returnAll: true, filterType: 'manual', matchType: 'allFilters',
    filters: { conditions: [
      { keyName: 'restaurant_id', condition: 'eq', keyValue: expr('{{ $("Normalize and Validate Request").first().json.restaurant_id }}') },
      { keyName: 'active', condition: 'eq', keyValue: 'true' }
    ] }
  } }, credentials: { supabaseApi: { id: 'KwVIutGwvhPQCI4c', name: 'Supabase account' } }, output: [{ id: 't1', active: true, capacity: 2 }] });

const getHours = node({ type: 'n8n-nodes-base.supabase', version: 1,
  config: { name: 'Get Opening Hours for Availability', position: [1200, 112], executeOnce: true, alwaysOutputData: true, onError: 'continueRegularOutput', parameters: {
    resource: 'row', operation: 'getAll', tableId: 'opening_hours', returnAll: true, filterType: 'manual', matchType: 'allFilters',
    filters: { conditions: [
      { keyName: 'restaurant_id', condition: 'eq', keyValue: expr('{{ $("Normalize and Validate Request").first().json.restaurant_id }}') },
      { keyName: 'weekday', condition: 'eq', keyValue: expr('{{ (new Date($("Normalize and Validate Request").first().json.data.reservation_date + "T00:00:00Z").getUTCDay() + 6) % 7 }}') }
    ] }
  } }, credentials: { supabaseApi: { id: 'KwVIutGwvhPQCI4c', name: 'Supabase account' } }, output: [{ opens_at: '13:00:00', closes_at: '23:00:00', closed: false }] });

const evaluate = node({ type: 'n8n-nodes-base.code', version: 2,
  config: { name: 'Evaluate Availability', position: [1440, 112], parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `const req=$('Normalize and Validate Request').first().json;
const rows=(name)=>$(name).all().map(x=>x.json);
const reads=[['Get Reservations for Availability',rows('Get Reservations for Availability')],['Get Active Tables for Availability',rows('Get Active Tables for Availability')],['Get Opening Hours for Availability',rows('Get Opening Hours for Availability')]];
const bad=reads.find(([_,a])=>a.some(x=>x.error||x.errorMessage));
if(bad) return [{json:{success:false,action:'check_availability',available:null,availability_checked:false,availability_guaranteed:false,reason:'No se pudo leer '+bad[0]+' en Supabase.'}}];
const reservations=reads[0][1].filter(x=>x.id), tables=reads[1][1].filter(x=>x.id), hours=reads[2][1].filter(x=>x.id&&!x.closed);
const d=req.data,start=String(d.start_time).slice(0,8),end=String(d.end_time).slice(0,8);
const open=hours.some(h=>start>=String(h.opens_at).slice(0,8)&&end<=String(h.closes_at).slice(0,8));
if(!open) return [{json:{success:true,action:'check_availability',available:false,availability_checked:true,availability_guaranteed:false,reason:'El restaurante está cerrado o ese horario queda fuera de sus turnos.'}}];
const active=r=>['pending','confirmed','seated'].includes(String(r.status??'').trim().toLowerCase());
const overlaps=reservations.filter(r=>active(r)&&r.restaurant_id===req.restaurant_id&&r.reservation_date===d.reservation_date&&start<String(r.end_time).slice(0,8)&&end>String(r.start_time).slice(0,8));
if(overlaps.some(r=>!r.table_id)) return [{json:{success:false,action:'check_availability',available:null,availability_checked:true,availability_guaranteed:false,reason:'Hay una reserva activa sin mesa asignada; no puedo comprobarlo con seguridad.'}}];
const candidates=tables.filter(t=>t.restaurant_id===req.restaurant_id&&t.active===true&&Number(t.capacity)>=Number(d.party_size));
const free=candidates.filter(t=>!overlaps.some(r=>r.table_id===t.id));
return [{json:{success:true,action:'check_availability',available:free.length>0,availability_checked:true,availability_guaranteed:false,reason:free.length?'La consulta actual encuentra una mesa compatible; aún no queda reservada.':'No hay mesa activa compatible libre en ese intervalo.',candidate_table_count:candidates.length,available_table_count:free.length,request:{reservation_date:d.reservation_date,start_time:d.start_time,end_time:d.end_time,duration_minutes:d.duration_minutes,party_size:d.party_size}}}];` } }, output: [{ success: true, action: 'check_availability', available: true, availability_guaranteed: false }] });

const atomicRpc = node({ type: 'n8n-nodes-base.httpRequest', version: 4.4,
  config: { name: 'Call Atomic Reservation RPC', position: [720, 464], onError: 'continueRegularOutput', parameters: {
    method: 'POST', url: expr('{{ $("Normalize and Validate Request").first().json.action === "create_reservation" ? "https://qxlraamdvwyoqtppqzkt.supabase.co/rest/v1/rpc/piloto_create_channel_reservation_atomic" : "https://qxlraamdvwyoqtppqzkt.supabase.co/rest/v1/rpc/piloto_manage_channel_reservation_atomic" }}'),
    authentication: 'predefinedCredentialType', nodeCredentialType: 'supabaseApi', sendBody: true, contentType: 'json', specifyBody: 'json',
    jsonBody: expr('{{ (() => { const q=$("Normalize and Validate Request").first().json; if(q.action==="create_reservation") return {p_restaurant_id:q.restaurant_id,p_channel:q.channel,p_telegram_user_id:q.telegram_user_id,p_whatsapp_phone:q.whatsapp_phone,p_reservation_date:q.data.reservation_date,p_start_time:q.data.start_time,p_duration_minutes:q.data.duration_minutes,p_party_size:q.data.party_size,p_notes:q.data.notes??null}; return {p_action:q.action,p_restaurant_id:q.restaurant_id,p_channel:q.channel,p_telegram_user_id:q.telegram_user_id,p_whatsapp_phone:q.whatsapp_phone,p_data:q.data}; })() }}'),
    options: { response: { responseFormat: 'json' } }
  } }, credentials: { supabaseApi: { id: 'KwVIutGwvhPQCI4c', name: 'Supabase account' } }, output: [{ success: true, reservation: { id: 'sample-id' } }] });

const normalizeResult = node({ type: 'n8n-nodes-base.code', version: 2,
  config: { name: 'Normalize Database Result', position: [1680, 384], parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `const raw=$input.first()?.json??{};const p=raw.body??raw;const action=$('Normalize and Validate Request').first().json.action;
const base={action,available:p.available??null,availability_checked:p.availability_checked??false,availability_guaranteed:p.availability_guaranteed??false,reason:String(p.reason??'La base de datos no confirmó la operación.')};
if(raw.error||raw.errorMessage||Number(raw.statusCode)>=400||p.error) return [{json:{...base,success:false}}];
if(action==='check_availability') return [{json:{...base,success:p.success===true&&typeof p.available==='boolean'}}];
if(action==='list_my_reservations') return [{json:{...base,success:p.success===true,verified:p.verified===true,reservations:Array.isArray(p.reservations)?p.reservations:[]}}];
if(action==='link_telegram_contact') return [{json:{...base,success:p.success===true,verified:p.verified===true}}];
const r=p.reservation??null;
const ok=p.success===true&&Boolean(r?.id)&&(action!=='cancel_reservation'||r.status==='cancelled');
return [{json:{...base,success:ok,reservation:ok?r:null}}];` } }, output: [{ success: true, reservation: { id: 'sample-id' } }] });

const invalidResult = node({ type: 'n8n-nodes-base.code', version: 2,
  config: { name: 'Return Validation Error', position: [720, 760], parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `const x=$('Normalize and Validate Request').first().json;return [{json:{success:false,action:x.action,available:null,availability_checked:false,availability_guaranteed:false,reason:x.error??'Solicitud no válida.'}}];` } },
  output: [{ success: false, reason: 'Solicitud no válida.' }] });

const validate = ifElse({ version: 2.2,
  config: { name: 'Valid Request?', position: [360, 368], parameters: {
    conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'strict' }, conditions: [{ leftValue: expr('{{ $json.ok }}'), operator: { type: 'boolean', operation: 'true' } }], combinator: 'and' }
  } }, output: [{ ok: true }] });

export default workflow('GUqtvYbSXdCTAl2n', 'My Sub-Workflow 1')
  .add(entry)
  .to(restaurantDefaults)
  .to(normalize)
  .to(validate.onTrue(route
    .onCase(0, getReservations.to(getTables.to(getHours.to(evaluate))))
    .onCase(1, atomicRpc.to(normalizeResult))
    .onCase(2, atomicRpc.to(normalizeResult)))
    .onFalse(invalidResult));
