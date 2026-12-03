# Mi Catamarca en el Portal de Trámites

El portal reúne Colonias de Verano y la inscripción de la Escuela Municipal 2027. El acceso provincial abre la misma sesión ciudadana para ambos trámites. Escuela Municipal cruza el DNI del tutor con el padrón escolar. Colonias usa ese DNI para identificar al tutor y recuperar sus reinscripciones.

## Configuración para el desarrollador a cargo

1. Confirmar con el equipo provincial las URL de autorización, intercambio de código y UserInfo, el ambiente de la aplicación, los scopes, el método de autenticación del cliente y el soporte de PKCE S256. El código espera `access_token` del intercambio y consulta UserInfo con `GET` y `Authorization: Bearer`. Confirmar que `documento_identidad` corresponde al DNI validado del titular. La implementación acepta el perfil plano o bajo `user`.
2. Cargar `MI_CATAMARCA_CLIENT_ID` y `MI_CATAMARCA_CLIENT_SECRET` en el gestor de secretos del despliegue. Configurar `MI_CATAMARCA_AUTHORIZE_URL`, `MI_CATAMARCA_TOKEN_URL`, `MI_CATAMARCA_USERINFO_URL` y `MI_CATAMARCA_SCOPES` con los valores confirmados. Usar `client_secret_post` o `client_secret_basic` en `MI_CATAMARCA_TOKEN_AUTH_METHOD`, según el registro del cliente. PKCE S256 está habilitado por defecto con `MI_CATAMARCA_PKCE=true`.
3. Servir la misma aplicación Laravel por HTTPS en `auth.fraymunicipalidad.gob.ar`. Registrar exactamente `https://auth.fraymunicipalidad.gob.ar/callback` en Mi Catamarca y `MI_CATAMARCA_REDIRECT_URI`. El portal permanece en ese host después del ingreso. Configurar `SESSION_SECURE_COOKIE=true` y `SESSION_SAME_SITE=lax`, con `SESSION_DOMAIN` sin definir para limitar la cookie al host. Si hay un proxy, Laravel debe reconocer el esquema HTTPS. Mantener el mismo almacenamiento de sesión entre réplicas.
4. Colonias exige la misma sesión ciudadana que Escuela Municipal para inscribirse o reinscribirse. Actualizar la caché de configuración y compilar los recursos con `npm run build` antes de publicar.
5. Probar con una cuenta de prueba del proveedor. Entrar a `/tramites` desde el sitio municipal, iniciar sesión con Mi Catamarca, abrir ambos trámites sin volver a autenticarse y verificar que la Escuela muestre solo los alumnos asociados al DNI del tutor. En Colonias, verificar los datos del tutor y las reinscripciones de ese DNI durante una temporada abierta. Probar también la cancelación del acceso y el cierre de sesión.

El canje del código y la llamada a UserInfo se realizan en el servidor. El alta municipal se hace por DNI, con una cuenta ciudadana sin permisos internos. Se conserva la cuenta ciudadana existente si ya tiene ese DNI. Para altas nuevas se genera un correo interno no entregable y una contraseña aleatoria. El correo provincial, el CUIL, la fecha de nacimiento y los tokens quedan fuera del almacenamiento municipal. Si los tokens del ejemplo corresponden a una sesión real, revocarlos con el proveedor antes de compartir el material de prueba.

## Publicación de trámites y datos de prueba

El panel **Administrar trámites**, en la ruta `/admin/tramites`, está disponible para administradores activos. Los campos complementarios se pueden guardar como borrador y publicar después de revisar la vista previa. Las fichas guardan las preguntas y respuestas de la versión que se usó al enviarlas.

Preparar una base aislada para la prueba de migración y ejecutar `php artisan migrate --no-interaction`. El catálogo y Escuela Municipal usan la conexión principal. Colonias puede usar otra conexión mediante `COLONIES_DATABASE_URL`. Conservar el `APP_KEY` de la base de prueba para volver a abrir los datos cifrados.

Exportar como CSV UTF-8 los inscriptos y las asistencias de Colonias 2026. Exportar por separado la pestaña principal `inscripciones` de Escuela 2026, con las filas que resulten aptas después del cruce de identidad. Los archivos de origen, la base de prueba y el informe del cruce se manejan por una vía privada, fuera de Git.

Validar primero los archivos.

```bash
php artisan colonias:importar-2026 /ruta/privada/colonias-inscriptos.csv --dry-run --no-interaction
php artisan educacion:importar-padron /ruta/privada/escuela-2026.csv --promover-2026 --dry-run --no-interaction
```

Revisar los conteos y las filas rechazadas. Ejecutar los comandos sin `--dry-run` para cargar las filas aptas. Después de cargar el padrón de Colonias, validar y cargar las asistencias.

```bash
php artisan colonias:importar-asistencias-2026 /ruta/privada/colonias-asistencias.csv --dry-run --no-interaction
php artisan colonias:importar-asistencias-2026 /ruta/privada/colonias-asistencias.csv --no-interaction
```

El modo `--promover-2026` toma las preinscripciones vigentes, avanza un grado o sala y conserva la división y la modalidad de continuidad cuando figuran. Sala de 5 pasa a primer grado, sexto grado pasa a primer año y séptimo año se contabiliza como egreso. Las divisiones ausentes quedan vacías. El importador también admite un CSV normalizado con asignaciones confirmadas, sin `--promover-2026`. Las fichas 2027 ya enviadas se conservan al repetir la carga.
