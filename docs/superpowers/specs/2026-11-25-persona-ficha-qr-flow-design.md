# Diseño: persona, ficha y QR

## Intención

Cada persona bajo una cuenta tiene su propia ficha y un QR de acceso. Una cuenta admite hasta cinco personas. Casco, cartera, fondo de pantalla y tamaños de adhesivo son formatos de descarga que reutilizan el QR de esa persona.

## Enfoques considerados

1. **Reutilizar `perfiles` como personas (elegido):** asociar la ficha y los QR ya existentes al perfil, calcular completitud en backend y ocultar la colección de QR en la interfaz. Mantiene el modelo actual y sus controles de propiedad.
2. Crear una entidad nueva de personas y migrar fichas/QR: duplicaría el rol de `perfiles`, las asociaciones actuales y la lógica de acceso.
3. Hacer un QR por cuenta: mezclaría las fichas de dependientes bajo una URL y no permitiría que cada persona tenga una ficha pública propia.

## Flujo y rutas

- Registro deja creada la cuenta, no una persona. Tras registro, verificación e inicio de sesión se entra en `/redirector`.
- El redirector lleva a `/verificar-correo` si la cuenta aún no está verificada; si `GET /perfiles` devuelve cero personas, abre `/asistente`; con una o más, abre `/inicio`.
- `/asistente` crea una persona nueva en el backend y continúa con su `perfilId`; `/asistente?perfil=ID` carga y edita una persona existente. Crear un perfil usa el nombre de cuenta y rol Titular como valores iniciales, que el asistente puede corregir.
- El asistente usa preguntas cortas y omitibles para nombre, sangre, alergias y gravedad, medicamentos y criticidad, condiciones, contacto y canal, seguro y otros datos. Muestra porcentaje de completitud del backend en lugar de “Paso X de N”. “Generar QR” permanece fijo, se habilita al tener nombre y abre una sola revisión (bottom sheet en móvil, modal en PC) con confirmación RF-09.
- No hay paso `/revision` en este flujo. Confirmar guarda ficha y resumen priorizado con respaldo, asegura un QR, deja contactos pendientes e inicia invitaciones solo después del commit; luego navega a `/qr/:perfilId`. Privacidad queda para edición posterior. Si falla IA se ofrece el formulario clásico.
- Crear perfiles dependientes usa `POST /perfiles`, luego abre `/asistente?perfil=ID`. El límite de cinco se valida en backend.
- `/qr/:perfilId` administra/descarga el QR de ese perfil; `/mi-qr` conserva compatibilidad y abre el perfil activo. Ambas rutas cargan datos y QR con scope explícito de perfil.
- Las rutas existentes de ajustes, historial, contactos y privacidad permanecen y deben operar sobre el perfil activo o explícito.

## Backend y completitud

- `GET /perfiles` devuelve el identificador activo y perfiles propios con `id`, `nombre`, `parentesco_o_rol`, `porcentaje_completado`, `faltantes`, `estado_qr`, `ultima_actualizacion` y `cambios_sin_publicar`.
- `POST /perfiles` crea perfil y ficha borrador, impide el perfil número seis incluso ante solicitudes concurrentes y no acepta ni confía en el propietario enviado por el cliente.
- Los cambios por ID mantienen comprobaciones de pertenencia a `req.auth.usuarioId`; perfiles ajenos se ocultan con `404` o responden `403` según el endpoint existente.
- `backend/src/utils/completitud.ts` calcula en servidor: nombre 10, sangre 15, alergias 15, medicamentos 10, condiciones 10, contacto 25, seguro 5 y otros datos 10. Suma 100. Valores explícitos “Ninguna” y “No tomo” completan sus rubros; vacío y “No declarado” no. `faltantes` incluye etiqueta y la pregunta correspondiente.

## QR y formatos

- Cada persona muestra un solo QR canónico en la interfaz; el backend conserva las rutas y almacenamiento de múltiples QR para compatibilidad.
- Al confirmar una ficha por primera vez, el servidor crea el QR si esa persona no tiene uno activo. Las confirmaciones posteriores no crean otro.
- La confirmación guarda ficha, resumen priorizado y QR antes de enviar invitaciones. Si falla el envío, la ficha sigue confirmada y los contactos permanecen pendientes para reintento.
- Regenerar invalida el QR actual y crea su reemplazo; la pantalla avisa que deben sustituirse todas las impresiones.
- Se quitan de la interfaz crear/renombrar/eliminar/seleccionar códigos por objeto. La descarga ofrece formatos/tamaños usando el mismo token. El formato no altera el modelo ni el destino QR.

## Contrato, pruebas y restricciones

- Actualizar `docs/contrato-api.md` y `backend/openapi.yaml` para GET/POST perfiles, esquema de resumen, completitud y vínculo QR.
- Añadir prueba de contrato de perfiles y pruebas de redirector con cero y varias personas, límite cinco, IDOR entre dos cuentas y porcentajes/sentinel “Ninguna” frente a “No declarado”.
- Mantener componentes, estilos y tokens existentes. No rediseñar otras pantallas fuera de los cambios necesarios para selector/lista de personas, asistente por perfil y descarga QR.

## Decisiones de implementación

- Los QR adicionales históricos no se borran automáticamente; la interfaz solo presenta el QR activo canónico. La acción explícita de regenerar invalida el QR que se presenta como actual.
- El primer perfil de una cuenta se crea al entrar al asistente después de que el redirector detecta cero perfiles; así se conserva la ruta inicial solicitada y no se crean perfiles vacíos en el registro.
- Se reutiliza el QR activo más reciente al cargar perfiles heredados con varios activos. Los demás permanecen almacenados en backend sin mostrarse.
