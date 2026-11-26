# Auditoría del flujo actual — VidaQR

## Flujo funcional

`Landing → registro → verificar correo → redirector → /asistente (persona nueva) → hoja de revisión y confirmación → /qr/:perfilId → formatos de descarga → /mi-qr`

Una cuenta puede tener hasta cinco personas. Cada persona tiene una ficha y un QR canónico. Casco, Cartera, Auto, Moto y Fondo de pantalla son formatos de descarga del mismo QR. La ruta antigua `/revision` redirige a `/mi-qr`; la confirmación y publicación se realizan en una hoja/modal. La privacidad se configura después del alta.

## Puntos de control y estado

| Control | Implementación | Verificación pendiente |
|---|---|---|
| Redirector posterior a autenticación | Selecciona `/asistente` para cuentas sin perfiles y `/inicio` para cuentas con perfiles. | Ejecutar con PostgreSQL local y sesiones reales. |
| Crear persona y QR | La ficha permanece en borrador; confirmar crea/publica ficha y QR y luego procesa invitaciones pendientes. | Verificar transacción, entrega y orden con PostgreSQL y proveedor de correo configurados. |
| Cambios sin publicar | Ediciones quedan en borrador y se publican desde `/qr/:perfilId` al confirmar. | Confirmar que la ficha pública conserva la versión anterior hasta la confirmación en entorno con base de datos. |
| Acceso a perfiles ajenos | Las rutas backend comprueban propiedad de la cuenta. La UI de QR muestra estado no encontrado para IDs ajenos/inexistentes. | La prueba de integración requiere PostgreSQL disponible. |
| Completitud | Se calcula en backend; el cliente consume el porcentaje devuelto por `/perfiles`. | Comparar respuesta y vista con datos reales en la integración. |
| Persistencia local | El borrador médico se envía al servidor; el flujo no escribe la ficha en `localStorage`. | E2E revisa que nombre y tipo de sangre no aparezcan en `localStorage`; revisar también almacenamiento del navegador en integración. |

## Documentos relacionados

- `docs/mapa-rutas.md`
- `docs/contrato-api.md`
- `backend/openapi.yaml`
- `docs/matriz-trazabilidad.md`
