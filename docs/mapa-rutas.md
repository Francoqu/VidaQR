# Mapa de rutas de VidaQR

## Públicas

| Ruta | Uso |
|---|---|
| `/` | Landing y acceso a registro o inicio de sesión. |
| `/registro` | Crear cuenta. |
| `/verificar-correo` | Verificar correo y continuar al redirector. |
| `/redirector` | Elegir destino según el estado de la cuenta y sus perfiles. |
| `/e/:token` | Ficha pública asociada al QR, sin iniciar sesión. |
| `/comenzar` | Consentimiento de entrada. |
| `/ingresar` | Inicio de sesión. |
| `/recuperar` | Recuperar contraseña. |
| `/terminos`, `/privacidad-aviso`, `/ayuda`, `/contacto` | Información, ayuda y soporte. |

## Con sesión

| Ruta | Uso |
|---|---|
| `/asistente` | Crear una persona cuando la cuenta aún no tiene ficha. El asistente tiene ocho pasos médicos; privacidad no es un paso. |
| `/asistente?nuevo=1&paso=1` | Comenzar una persona dependiente con resumen vacío; el perfil se crea al responder el nombre. |
| `/asistente?perfil=:id` | Editar la ficha de una persona existente. El botón Generar QR abre la revisión modal. |
| `/qr/:perfilId` | Previsualizar, imprimir o descargar los formatos del QR único y editar privacidad/publicación. |
| `/mi-qr` | Administrar personas registradas y su completitud. |
| `/inicio` | Resumen de personas, alertas y actividad. |
| `/historial` | Historial de accesos y avisos. |
| `/ajustes` | Preferencias, seguridad, notificaciones y accesibilidad. |
| `/contactos`, `/privacidad` | Contactos y privacidad, como ajustes posteriores al alta. |
| `/formulario` y `/ficha` | Edición manual alternativa; vuelve a la revisión del asistente para publicar. |
| `/piloto` | Métricas del piloto. |

## Compatibilidad

`/revision` ya no muestra una página propia: redirige a `/mi-qr`. La revisión obligatoria para confirmar o publicar vive en una hoja/modal del asistente o de la pantalla `/qr/:perfilId`. La API conserva endpoints heredados de colecciones QR, pero la interfaz solo presenta un QR canónico por persona; casco, cartera, auto, moto y fondo de pantalla son formatos de descarga.

En todas las vistas, los datos de una ficha no confirmada permanecen como borrador. El QR público cambia solo después de confirmar. El progreso se recibe de `GET /api/v1/perfiles` y no se calcula en el navegador.
