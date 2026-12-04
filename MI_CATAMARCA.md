# Mi Catamarca en el Portal de Trámites

El portal reúne Colonias de Verano y la inscripción de la Escuela Municipal 2027. El acceso provincial abre la misma sesión ciudadana para ambos trámites. Escuela Municipal cruza el DNI del tutor con el padrón escolar. Colonias usa ese DNI para identificar al tutor y recuperar sus reinscripciones.

Una cuenta municipal activa puede usar el mismo DNI en los dos accesos. Desde **Portal de Trámites** abre una sesión ciudadana y ve los vínculos de tutor de su DNI. Para abrir el panel interno debe volver a identificarse desde el acceso municipal.

## Configuración para el desarrollador a cargo

1. Instalar las dependencias fijadas en `composer.lock`. La identidad de despliegue necesita acceso de lectura al repositorio de `chmereles/laravel-mi-catamarca`. El paquete gestiona el intercambio de código, el estado, PKCE S256, el nonce y la validación del token de identidad. El portal usa el DNI validado en `documento_identidad`.
2. Cargar `MI_CATAMARCA_CLIENT_ID` y `MI_CATAMARCA_CLIENT_SECRET` en el gestor de secretos. Para producción, `MI_CATAMARCA_BASE_URL` usa `https://api-mi.catamarca.gob.ar/openid`. La aplicación solicita `openid`, `profile` y `email`.
3. Mantener `MI_CATAMARCA_REDIRECT_URI=https://auth.fraymunicipalidad.gob.ar/callback`, tal como está registrado en Mi Catamarca. En producción, `MI_CATAMARCA_PORTAL_URL=https://educacion.fraymunicipalidad.gob.ar` identifica el host que inicia el ingreso y recibe el reenvío de `/callback` con los parámetros originales. Mantener HTTPS y el almacenamiento compartido de sesión entre réplicas. Usar `SESSION_SECURE_COOKIE=true` y `SESSION_SAME_SITE=lax`, con `SESSION_DOMAIN` sin definir para limitar la cookie al host.
4. Compilar con `npm run build` y actualizar la caché de configuración antes de publicar. Probar con una cuenta autorizada el regreso desde Mi Catamarca, el acceso a ambos trámites con la misma sesión y la recuperación de un vínculo de tutor de cada padrón.

El canje del código y la llamada a UserInfo se realizan en el servidor. El alta municipal se hace por DNI, con una cuenta ciudadana sin permisos internos. Se conserva la cuenta ciudadana existente si ya tiene ese DNI. Para altas nuevas se genera un correo interno no entregable y una contraseña aleatoria. El portal guarda el token de identidad en la sesión del usuario. El correo provincial, el CUIL y la fecha de nacimiento quedan fuera del padrón municipal. Si los tokens del ejemplo corresponden a una sesión real, revocarlos con el proveedor antes de compartir el material de prueba.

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

## Puesta en producción

Incorporar en la versión a desplegar el parche de Laravel 13.44.1 de `main` (`6baa76a`), conservando el paquete de Mi Catamarca. Verificar la instalación con el archivo de dependencias resultante antes de actualizar el servidor.

1. Verificar en el servidor si las migraciones de esquema están aplicadas y contar los registros por ciclo. Usar como referencia de la carga validada en pruebas 565 registros de Escuela 2027, 278 inscripciones de Colonias 2026 y 1.016 asistencias históricas. Los 33 casos escolares pendientes de conciliación quedaron fuera del archivo de prueba.
2. Si faltan datos, respaldar las bases afectadas, ejecutar las migraciones pendientes con `php artisan migrate --force --no-interaction` y cargar los CSV validados por un canal privado con los comandos anteriores. Si una exportación tiene conteos distintos o filas omitidas, revisar su origen antes de cargarla. Usar el `APP_KEY` del entorno de destino para generar los índices de DNI y cifrar los datos. Guardar los CSV y respaldos fuera del repositorio y del directorio público.
3. Una vez verificados los padrones y el ingreso, activar la temporada 2027 desde **Administrar Colonias → Temporada**. La inscripción abre el 4 de diciembre de 2026 y el campo de cierre queda vacío. Configurar la temporada del 20 de enero al 10 de febrero de 2027, con 190 cupos en Polideportivo Evita y 40 en Club de Campo Municipal. El control de habilitación permite cerrar la inscripción cuando corresponda.
4. Confirmar que Escuela anuncia la apertura del 14 de diciembre de 2026 y que el padrón corresponde al ciclo 2027.
