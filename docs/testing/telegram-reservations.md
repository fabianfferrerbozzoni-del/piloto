# PILOTO — plan de pruebas de modificación y cancelación

Estado: preparado, sin ejecutar. Ninguna prueba debe apuntar a Demo 1 hasta disponer de autorización expresa y un conjunto de datos de prueba aislado.

## Datos y reglas comunes

- Restaurante fijo: Demo 1 (`3de87f08-f41e-4242-ba08-e84759a29efa`).
- Zona horaria de conversación: `Europe/Madrid`.
- Teléfono: comparar con el teléfono asociado al cliente en el mismo `restaurant_id`; no revelar resultados si no hay coincidencia.
- Una operación de cambio/cancelación requiere identificar una sola reserva futura. Si hay varias, devolver una lista mínima para desambiguar.
- Cancelar requiere confirmación explícita del usuario y pasa a `cancelled`, conservando la fila.
- Modificar requiere mesa activa con capacidad suficiente y comprobación transaccional de solapamiento; debe conservar `id`, `customer_id`, `notes`, `source` y demás columnas no solicitadas.
- El agente solo confirma cuando la respuesta estructurada devuelve `success: true` y el `id` esperado.

## Casos

| ID | Caso | Preparación | Resultado esperado |
|---|---|---|---|
| T01 | Consultar disponibilidad | Fecha/hora futura, duración y comensales válidos | `available` refleja consulta de mesas activas/capacidad/solapamientos; `availability_guaranteed` queda en false en una consulta no transaccional. |
| T02 | Crear reserva | Contacto Telegram verificado, franja libre, fecha/hora/duración/comensales válidos | RPC devuelve `success: true` + `reservation.id`; aparece una sola fila en panel con la misma mesa y sin duplicar el cliente vinculado. |
| T03 | Modificar hora | Una reserva futura inequívoca y nuevo horario libre | Mismo `id`; fecha/hora/fin actualizados; cliente, notas y estado preservados; panel refleja el cambio. |
| T04 | Cambiar comensales y mesa | Una reserva futura, nueva capacidad requiere otra mesa | Mismo `id`; reasignación a mesa activa compatible; no duplica cliente ni reserva; panel muestra nueva mesa. |
| T05 | Franja ocupada | Solicitar una hora que se solapa con otra reserva activa de todas las mesas compatibles | `success: false`, motivo de no disponibilidad; ninguna columna de la reserva cambia. |
| T06 | Cancelar | Reserva futura identificada; confirmación expresa | `success: true`; estado `cancelled`; fila e ID siguen presentes; panel la muestra cancelada y la mesa queda disponible. |
| T07 | Reserva inexistente | Teléfono propio y `reservation_id` que no existe | `success: false`; sin modificación/cancelación ni filtración de datos de otros clientes. |
| T08 | Teléfono ajeno | `reservation_id` real de otro cliente y teléfono diferente | Resultado indistinguible de inexistente; ningún cambio. Añadir prueba de contacto Telegram verificado/OTP antes de afirmar autenticación de titular. |
| T09 | Varias reservas futuras | Cliente con dos o más reservas | Listado acotado para desambiguar; no mutar hasta seleccionar un ID; cancelar solo tras confirmar la reserva concreta. |
| T10 | Dos solicitudes simultáneas misma mesa | Dos peticiones con intervalos solapados y una sola mesa compatible | Como máximo una termina con éxito; la otra recibe conflicto/no disponibilidad; nunca hay dos reservas activas solapadas. |
| T11 | Compartir contacto propio en privado | Compartir desde el botón nativo; `contact.user_id` coincide con `message.from.id` | `verified: true`; un solo vínculo por cliente/restaurante y cuenta; no duplicar cliente si el teléfono ya existe. |
| T12 | Contacto ajeno o sin `user_id` | Enviar un contacto cuyo `user_id` falta o no coincide con el remitente | No crear vínculo ni permitir consultar/crear/modificar/cancelar; pedir que comparta su propio contacto en privado. |
| T13 | Contacto enviado desde grupo | Enviar un contacto desde chat no privado | No procesarlo ni vincularlo; pedir continuar en privado. La disponibilidad general puede seguir consultándose en grupo. |
| T14 | Teléfono escrito como texto | Usuario escribe un número y pide acceso a sus reservas | Número ignorado como identidad; pedir el botón nativo; no devolver ni modificar reservas. |
| T15 | Apropación de vínculo existente | Una segunda cuenta Telegram comparte un teléfono ya vinculado | No reasignar ni revelar el titular; devolver error genérico de vinculación. |
| T16 | Aislamiento de memoria | Dos usuarios hablan en privado y grupo, intercalando solicitudes | Cada conversación usa `telegram_user_id + chat_id`; ningún contexto, teléfono ni reserva cruza usuarios/chats. |

## Validación posterior de cada mutación autorizada

1. Comparar antes/después por `id`, `customer_id`, `restaurant_id`, `table_id`, fecha, horas, comensales, estado, notas y origen.
2. Consultar el panel y confirmar que usa la misma fila de Supabase, sin alta duplicada de cliente.
3. Revisar la ejecución n8n y el JSON entregado al agente; comprobar que un error del RPC no se transforma en éxito conversacional.
4. Para T10, revisar además la restricción de exclusión de solapamientos de la base de datos.
