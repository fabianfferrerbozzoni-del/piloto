import { workflow, trigger, node, ifElse, languageModel, memory, tool, expr, fromAi, nodeJson } from '@n8n/workflow-sdk';

const tg = trigger({
  type: 'n8n-nodes-base.telegramTrigger', version: 1.3,
  config: { name: 'Telegram Trigger', parameters: { updates: ['message'], additionalFields: {} }, position: [0, 160] },
  credentials: { telegramApi: { id: 'vCECo85csjA6SacK', name: 'Telegram account' } },
  output: [{ message: { from: { id: 123456 }, chat: { id: 123456, type: 'private' }, text: 'Hola' } }]
});

const wa = trigger({
  type: 'n8n-nodes-base.whatsAppTrigger', version: 1,
  config: { name: 'WhatsApp Trigger', parameters: { updates: ['messages'], options: { messageStatusUpdates: ['all'] } }, position: [0, 560] },
  credentials: { whatsAppTriggerApi: { id: 'V6G7PkqJLZApvccE', name: 'WhatsApp OAuth account' } },
  output: [{ entry: [{ changes: [{ value: { messages: [{ from: '34600000000', type: 'text', text: { body: 'Hola' } }] } }] }] }]
});

const context = node({
  type: 'n8n-nodes-base.code', version: 2,
  config: { name: 'Prepare Telegram Input', position: [240, 160], parameters: {
    mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `const raw=$input.first()?.json??{};
const entry=raw.entry?.[0]??raw.body?.entry?.[0];
const value=entry?.changes?.[0]?.value??raw.value??(Array.isArray(raw.messages)?raw:null);
if(value) {
  const messages=Array.isArray(value.messages)?value.messages:[];
  return messages.map(m=>{
    const phone=String(m.from??'').replace(/[^0-9]/g,'');
    const text=m.text?.body??m.interactive?.button_reply?.title??m.interactive?.list_reply?.title??m.button?.text;
    const userText=String(text??'He recibido tu mensaje. Por ahora puedo ayudarte con reservas mediante texto.');
    return {json:{channel:'whatsapp',telegramUserId:null,whatsappPhone:phone,whatsappMessageId:String(m.id??''),chatId:phone,hasTelegramUser:/^[0-9]{8,15}$/.test(phone),isPrivate:true,userText,hasContact:false,contactUserId:null,contactPhone:null,contactName:''}};
  }).filter(x=>x.json.hasTelegramUser);
}
const m=raw.message??{};
const userId=Number(m.from?.id);
const validTelegram=Number.isSafeInteger(userId)&&userId>0;
return [{json:{channel:'telegram',telegramUserId:validTelegram?userId:null,whatsappPhone:null,whatsappMessageId:null,chatId:m.chat?.id??null,hasTelegramUser:validTelegram,isPrivate:m.chat?.type==='private'&&validTelegram,userText:String(m.text??''),hasContact:Boolean(m.contact),contactUserId:m.contact?.user_id??null,contactPhone:m.contact?.phone_number??null,contactName:[m.contact?.first_name,m.contact?.last_name].filter(Boolean).join(' ').trim()}}];` } },
  output: [{ channel: 'telegram', telegramUserId: 123456, whatsappPhone: null, chatId: 123456, hasTelegramUser: true, isPrivate: true, userText: 'Hola', hasContact: false, contactUserId: 123456, contactPhone: '+34123456789', contactName: 'Cliente de prueba' }]
});

const senderGate = ifElse({ version: 2.2, config: { name: 'Telegram Sender Identified?', position: [240, 160], parameters: {
  conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'strict' },
    conditions: [{ leftValue: expr('{{ $json.hasTelegramUser }}'), operator: { type: 'boolean', operation: 'true' } }], combinator: 'and' }
} } });

const privateGate = ifElse({ version: 2.2, config: { name: 'Private Chat Only', position: [480, 160], parameters: {
  conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'strict' },
    conditions: [{ leftValue: expr('{{ $json.isPrivate }}'), operator: { type: 'boolean', operation: 'true' } }], combinator: 'and' }
} } });

const contactGate = ifElse({ version: 2.2, config: { name: 'Contact Shared?', position: [720, 48], parameters: {
  conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'strict' },
    conditions: [{ leftValue: expr('{{ $json.hasContact }}'), operator: { type: 'boolean', operation: 'true' } }], combinator: 'and' }
} } });

const groupContactGate = ifElse({ version: 2.2, config: { name: 'Contact Shared in Group?', position: [720, 352], parameters: {
  conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'strict' },
    conditions: [{ leftValue: expr('{{ $json.hasContact }}'), operator: { type: 'boolean', operation: 'true' } }], combinator: 'and' }
} } });

const linkContact = node({
  type: 'n8n-nodes-base.executeWorkflow', version: 1.3,
  config: { name: 'Verify and Link Telegram Contact', position: [960, -80], parameters: {
    source: 'database', mode: 'once',
    workflowId: { __rl: true, value: 'GUqtvYbSXdCTAl2n', mode: 'list', cachedResultName: 'My Sub-Workflow 1', cachedResultUrl: '/workflow/GUqtvYbSXdCTAl2n' },
    workflowInputs: { mappingMode: 'defineBelow', value: {
      action: 'link_telegram_contact',
      data: expr('{{ {contact_user_id: $("Prepare Telegram Input").first().json.contactUserId, phone: $("Prepare Telegram Input").first().json.contactPhone, name: $("Prepare Telegram Input").first().json.contactName, private_chat: true} }}'),
      telegram_user_id: nodeJson(context, 'telegramUserId'),
      private_chat: true
    }, matchingColumns: [], schema: [
      { id: 'action', displayName: 'action', required: true, display: true, canBeUsedToMatch: false, type: 'string', removed: false },
      { id: 'data', displayName: 'data', required: true, display: true, canBeUsedToMatch: false, type: 'object', removed: false },
      { id: 'telegram_user_id', displayName: 'telegram_user_id', required: true, display: true, canBeUsedToMatch: false, type: 'number', removed: false },
      { id: 'private_chat', displayName: 'private_chat', required: true, display: true, canBeUsedToMatch: false, type: 'boolean', removed: false }
    ] }
  } },
  output: [{ success: true, verified: true }]
});

const contactResult = node({
  type: 'n8n-nodes-base.code', version: 2,
  config: { name: 'Normalize Contact Result', position: [1200, -80], parameters: {
    mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `const raw=$input.first()?.json??{};
const payload=raw.body??raw;
const ok=!raw.error&&!raw.errorMessage&&(raw.statusCode==null||raw.statusCode<400)&&payload.success===true&&payload.verified===true;
return [{json:{success:ok,chatId:$("Prepare Telegram Input").first().json.chatId,
message:ok?'Gracias, he verificado tu teléfono. Ya puedo ayudarte con tus reservas.':String(payload.reason??'No he podido verificar el contacto. Pulsa el botón para compartir tu propio teléfono desde este chat privado.')}}];` } },
  output: [{ success: true, chatId: 123456, message: 'Contacto verificado.' }]
});

const contactOk = ifElse({ version: 2.2, config: { name: 'Contact Verified?', position: [1440, -80], parameters: {
  conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'strict' },
    conditions: [{ leftValue: expr('{{ $json.success }}'), operator: { type: 'boolean', operation: 'true' } }], combinator: 'and' }
} } });

const contactSuccessReply = node({
  type: 'n8n-nodes-base.telegram', version: 1.2,
  config: { name: 'Contact Verified Reply', position: [1680, -176], parameters: {
    resource: 'message', operation: 'sendMessage', chatId: expr('{{ $json.chatId }}'), text: expr('{{ $json.message }}'),
    replyMarkup: 'replyKeyboardRemove', replyKeyboardRemove: { remove_keyboard: true }, additionalFields: { appendAttribution: false }
  } }, credentials: { telegramApi: { id: 'vCECo85csjA6SacK', name: 'Telegram account' } },
  output: [{ ok: true, result: { message_id: 10 } }]
});

const contactFailureReply = node({
  type: 'n8n-nodes-base.telegram', version: 1.2,
  config: { name: 'Ask to Share Own Contact', position: [1680, 16], parameters: {
    resource: 'message', operation: 'sendMessage', chatId: expr('{{ $json.chatId }}'), text: expr('{{ $json.message }}'),
    replyMarkup: 'replyKeyboard',
    replyKeyboard: { rows: [{ row: { buttons: [{ text: 'Compartir mi teléfono', additionalFields: { request_contact: true } }] } }] },
    replyKeyboardOptions: { resize_keyboard: true, one_time_keyboard: true },
    additionalFields: { appendAttribution: false }
  } }, credentials: { telegramApi: { id: 'vCECo85csjA6SacK', name: 'Telegram account' } },
  output: [{ ok: true, result: { message_id: 11 } }]
});

const agent = node({
  type: '@n8n/n8n-nodes-langchain.agent', version: 3.1,
  config: { name: 'AI Agent', position: [960, 208], parameters: {
        promptType: 'define', text: expr('{{ $json.userText }}'),
    options: { maxIterations: 6, systemMessage: `=Eres el recepcionista de Demo 1. Hablas español de España y atiendes con naturalidad, cercanía y profesionalidad, como alguien de recepción. Sé breve, espontáneo y amable. Puedes variar expresiones como «¡Perfecto!», «Claro», «Genial», «Sin problema» o «Ahora lo miro»; usa algún emoji solo de vez en cuando. No suenes como un formulario, no repitas siempre la misma frase, no digas que eres una persona humana ni inventes experiencias.
Fecha actual en Europe/Madrid: {{ $now.setZone("Europe/Madrid").toFormat("dd/MM/yyyy") }}. Interpreta fechas relativas con esa fecha y usa YYYY-MM-DD al llamar a PILOTO.
La conversación y todas las operaciones se limitan a Demo 1. La herramienta conectada se llama PILOTO.
Acciones: check_availability para disponibilidad general; create_reservation para crear; list_my_reservations para consultar reservas propias; modify_reservation para cambiar fecha, hora, duración o comensales; cancel_reservation para cancelar.
Conversación: aprovecha todos los datos que ya te han dado; pregunta solo lo imprescindible que falte y normalmente una cosa cada vez. No repitas preguntas ni fuerces un orden. Si recibes varios datos juntos, procésalos todos. No pidas nombre ni teléfono: la identidad viene del canal verificado (contacto compartido en Telegram o número remitente en WhatsApp).
Duración: nunca preguntes habitualmente a qué hora termina. Para disponibilidad y creación, omite duration_minutes para que PILOTO use automáticamente la duración configurada de Demo 1 (90 minutos si no hay configuración). Solo envía otra duración cuando el cliente la pida expresamente. En una modificación, omite duration_minutes salvo que el cliente quiera cambiarla; PILOTO conservará la duración existente.
Nueva reserva: cuando falten fecha, hora de inicio o comensales, pregunta solo por lo que falta. Con esos datos, llama primero a check_availability. Si no hay disponibilidad, explícalo brevemente y pregunta si quiere probar otra hora. Si hay sitio, resume fecha, hora de inicio y comensales de forma natural y pide una sola confirmación, por ejemplo: «Vale, sería para el viernes a las 20:00, para dos. ¿Te la reservo?». No llames a create_reservation hasta que confirme claramente. Tras la confirmación, llama a create_reservation sin duration_minutes. No vuelvas a pedir confirmación.
Disponibilidad general no requiere identificación. Crear, consultar reservas propias, modificar y cancelar requieren identidad verificada por el canal. En Telegram, si PILOTO indica que falta, invita a pulsar «Compartir mi teléfono»; en WhatsApp la identidad es el número remitente del evento verificado. Nunca solicites un teléfono escrito ni lo uses para acceder a reservas. En grupos atiende solo disponibilidad general; para reservas propias, crear, modificar o cancelar, pide que te escriban en privado.
Modificar/cancelar: antes, llama a list_my_reservations. Si hay varias, muestra solo los datos necesarios para distinguirlas y pregunta cuál. Si hay una, identifica brevemente esa reserva. Para modificar, pregunta únicamente qué cambio quiere; envía solo los campos que cambian y conserva los demás. No exijas duración si no la quiere cambiar. No confirmes el cambio sin success=true y reservation.id.
Antes de cancelar, resume cuál reserva se cancelará y pide una confirmación explícita. Envía confirmed=true solo después de un sí inequívoco referido a esa reserva. No pidas confirmación otra vez. Confirma la cancelación solo con success=true y reservation.id/status=cancelled.
No inventes disponibilidad, mesas, capacidad ni horarios. Una consulta de disponibilidad no garantiza una mesa; informa solo lo que PILOTO devuelve. Al crear o modificar, confirma únicamente el resultado verificable de Supabase. Si la herramienta falla o responde de forma ambigua, dilo brevemente y no afirmes que se completó.
No reveles datos de reservas de otros clientes ni credenciales.`
  } }, subnodes: {
    model: languageModel({ type: '@n8n/n8n-nodes-langchain.lmChatGroq', version: 1,
      config: { name: 'Groq Chat Model', position: [896, 448], parameters: { model: 'qwen/qwen3.8-27b', options: {} }, credentials: { groqApi: { id: 'ZIEtqyeorso034Kl', name: 'Groq account' } } } }),
    memory: memory({ type: '@n8n/n8n-nodes-langchain.memoryBufferWindow', version: 1.4,
      config: { name: 'Simple Memory', position: [1040, 448], parameters: { sessionIdType: 'customKey', sessionKey: expr('{{ $("Prepare Telegram Input").first().json.channel === "whatsapp" ? "whatsapp:" + $("Prepare Telegram Input").first().json.whatsappPhone : $("Prepare Telegram Input").first().json.telegramUserId + ":" + $("Prepare Telegram Input").first().json.chatId }}'), contextWindowLength: 4 } } }),
    tools: [tool({ type: '@n8n/n8n-nodes-langchain.toolWorkflow', version: 2.2,
      config: { name: 'Call n8n Workflow Tool', position: [1200, 448], parameters: {
        description: 'PILOTO gestiona las reservas de Demo 1. action: check_availability, create_reservation, list_my_reservations, modify_reservation o cancel_reservation. data es JSON como texto. Para disponibilidad y creación, omite duration_minutes salvo que el cliente pida otra duración: PILOTO cargará la duración configurada. En modificaciones envía solo los campos que cambian. No incluyas teléfono ni restaurant_id; el canal, la identidad del remitente y el chat privado se validan en el subworkflow.',
        workflowId: { __rl: true, value: 'GUqtvYbSXdCTAl2n', mode: 'list', cachedResultName: 'My Sub-Workflow 1', cachedResultUrl: '/workflow/GUqtvYbSXdCTAl2n' },
        workflowInputs: { mappingMode: 'defineBelow', value: {
          action: fromAi('action', 'Acción PILOTO permitida'),
          data: fromAi('data', 'JSON con los campos de la operación, nunca teléfono'),
          telegram_user_id: nodeJson(context, 'telegramUserId'),
          whatsapp_phone: nodeJson(context, 'whatsappPhone'),
          channel: nodeJson(context, 'channel'),
          private_chat: nodeJson(context, 'isPrivate')
        }, matchingColumns: [], schema: [
          { id: 'action', displayName: 'action', required: true, display: true, canBeUsedToMatch: true, type: 'string', removed: false },
          { id: 'data', displayName: 'data', required: true, display: true, canBeUsedToMatch: true, type: 'string', removed: false },
          { id: 'telegram_user_id', displayName: 'telegram_user_id', required: false, display: true, canBeUsedToMatch: false, type: 'number', removed: false },
          { id: 'whatsapp_phone', displayName: 'whatsapp_phone', required: false, display: true, canBeUsedToMatch: false, type: 'string', removed: false },
          { id: 'channel', displayName: 'channel', required: true, display: true, canBeUsedToMatch: false, type: 'string', removed: false },
          { id: 'private_chat', displayName: 'private_chat', required: true, display: true, canBeUsedToMatch: false, type: 'boolean', removed: false }
        ] }, attemptToConvertTypes: false, convertFieldsToString: false
      } }
    })]
  } },
  output: [{ output: 'De acuerdo.' }]
});

const agentReply = node({
  type: 'n8n-nodes-base.telegram', version: 1.2,
  config: { name: 'Send Agent Reply', position: [1248, 208], parameters: {
    resource: 'message', operation: 'sendMessage', chatId: expr('{{ $("Prepare Telegram Input").first().json.chatId }}'), text: expr('{{ $json.output }}'),
    replyMarkup: expr('{{ $("Prepare Telegram Input").first().json.isPrivate ? "replyKeyboard" : "none" }}'),
    replyKeyboard: { rows: [{ row: { buttons: [{ text: 'Compartir mi teléfono', additionalFields: { request_contact: true } }] } }] },
    replyKeyboardOptions: { resize_keyboard: true, one_time_keyboard: true },
    additionalFields: { appendAttribution: false }
  } }, credentials: { telegramApi: { id: 'vCECo85csjA6SacK', name: 'Telegram account' } },
  output: [{ ok: true, result: { message_id: 12 } }]
});

const waReply = node({
  type: 'n8n-nodes-base.whatsApp', version: 1.1,
  config: { name: 'Send WhatsApp Reply', position: [1488, 352], onError: 'continueRegularOutput', parameters: {
    resource: 'message', operation: 'send', phoneNumberId: '1520392261148682',
    recipientPhoneNumber: expr('{{ $("Prepare Telegram Input").first().json.whatsappPhone }}'),
    messageType: 'text', textBody: expr('{{ $json.output }}'), additionalFields: {}
  } }, credentials: { whatsAppApi: { id: 'vkQhxdSMwfrd8pT4', name: 'WhatsApp account' } },
  output: [{ messaging_product: 'whatsapp', messages: [{ id: 'wamid.sample' }] }]
});

const replyRouter = ifElse({ version: 2.2, config: { name: 'Route Reply by Channel', position: [1248, 320], parameters: {
  conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'strict' },
    conditions: [{ leftValue: expr('{{ $("Prepare Telegram Input").first().json.channel === "whatsapp" }}'), operator: { type: 'boolean', operation: 'true' } }], combinator: 'and' }
} } });

const groupReply = node({
  type: 'n8n-nodes-base.telegram', version: 1.2,
  config: { name: 'Private Chat Required', position: [720, 320], parameters: {
    resource: 'message', operation: 'sendMessage', chatId: expr('{{ $("Prepare Telegram Input").first().json.chatId }}'),
    text: 'Por seguridad, puedo gestionar reservas solo en una conversación privada. Escríbeme por privado.',
    additionalFields: { appendAttribution: false }
  } }, credentials: { telegramApi: { id: 'vCECo85csjA6SacK', name: 'Telegram account' } },
  output: [{ ok: true, result: { message_id: 13 } }]
});

export default workflow('I6UkzHeKNe94vFyv', 'My workflow')
  .add(tg)
  .to(context)
  .add(wa)
  .to(context)
  .to(senderGate
    .onTrue(privateGate
      .onTrue(contactGate
        .onTrue(linkContact.to(contactResult.to(contactOk.onTrue(contactSuccessReply).onFalse(contactFailureReply))))
        .onFalse(agent.to(replyRouter.onTrue(waReply).onFalse(agentReply))))
      .onFalse(groupContactGate
        .onTrue(groupReply)
        .onFalse(agent.to(replyRouter.onTrue(waReply).onFalse(agentReply)))))
    .onFalse(groupReply));
