# Paquetes de npm {#npm-packages}

El comando `sysora` en npm es un pequeño launcher de Node más un paquete con el binario nativo para cada plataforma. Ningún paquete ejecuta un script de instalación y ninguno descarga nada: el binario viaja dentro del paquete de plataforma que npm selecciona a partir de `os` y `cpu`.

| Paquete | Contenido |
| --- | --- |
| `sysora` | El launcher (`bin/sysora.js`), con los paquetes de plataforma como dependencias opcionales fijadas a su propia versión |
| `@sysora/cli-linux-x64` | El binario estático `x86_64-unknown-linux-musl` y el paquete de modelos, cuando se le da uno al build |
| `@sysora/cli-linux-arm64` | El binario estático `aarch64-unknown-linux-musl` y el paquete de modelos, cuando se le da uno al build |

## Estructura {#layout}

| Ruta | Función |
| --- | --- |
| `sysora/` | Código fuente del paquete del launcher. Está marcado como privado, así que no se puede publicar desde aquí |
| `scripts/build.js` | Prepara los paquetes publicables a partir de los tarballs del release |
| `scripts/publish.js` | Publica los paquetes preparados, primero los paquetes de plataforma |
| `test/` | Suites de `node:test`. Requieren Node 20 o superior y ninguna dependencia |

## Comandos {#commands}

Ejecuta las pruebas desde la raíz del repositorio:

```bash
node --test packages/npm/test/*.test.js
```

Prepara los paquetes desde un directorio que contiene los tarballs del release y sus archivos `.sha256`, con los nombres que les da el workflow de release (`sysora-v<version>-<target>.tar.gz`):

```bash
node packages/npm/scripts/build.js --version 0.1.0-alpha.3 --artifacts dist --out dist/npm
```

El build lee cada tarball una vez, comprueba el checksum sobre esos bytes y extrae solo el miembro `sysora`, sin propietario ni permisos. Rechaza un tarball que no coincide con su checksum o que llega al binario a través de un enlace, un binario que no es un ejecutable ELF de 64 bits little-endian para la plataforma o que pide un intérprete de programa, un artefacto ausente, un directorio de salida que no está vacío y una versión que no sigue el versionado semántico simple. La comprobación del intérprete detiene un build enlazado dinámicamente, pero no demuestra que un binario sea totalmente estático: un objeto compartido sin intérprete pasaría. El job de release compila para los destinos musl y ejecuta el resultado. El build escribe `dist/npm/npm-manifest.json`, que lista los paquetes en el orden de publicación y registra el SHA-256 de cada binario.

`--models <directory>` añade un paquete de modelos a cada paquete de plataforma, en `share/sysora/models`, donde el binario busca un paquete cuando su configuración deja `models.dir` en un valor por defecto que no existe ([ADR 0021](../../docs/adr/0021-model-pack-next-to-the-binary.md)). El directorio contiene el `manifest.toml` que escribe `sysora-ml train` y los archivos de pesos que lista, y puede contener un `NOTICE` con atribuciones, que también se copia. No se copia nada más. Antes de preparar nada, el build rechaza un manifiesto que no lista ningún modelo, un archivo de pesos cuyo nombre no es un nombre de archivo simple, un archivo de pesos ausente, uno que es un enlace y uno cuyo SHA-256 difiere del manifiesto. Cada paquete de plataforma pasa entonces a listar `share` en su `files`, y `npm-manifest.json` registra la ruta y el SHA-256 de cada archivo de modelo preparado, que `publish.js` vuelve a comprobar antes de publicar.

```bash
node packages/npm/scripts/build.js --version 0.1.0-alpha.3 --artifacts dist --out dist/npm --models models/sysora-trained
```

Ensaya la publicación sin tocar el registry:

```bash
node packages/npm/scripts/publish.js --manifest dist/npm/npm-manifest.json --dry-run --no-provenance
```

Antes de publicar nada, incluso en un dry run, `publish.js` comprueba el árbol preparado contra el manifiesto. El manifiesto debe listar el launcher y los paquetes de plataforma de este proyecto una vez cada uno, con una sola versión y el launcher al final. Todo directorio debe resolverse dentro del directorio del manifiesto, incluso a través de enlaces. Todo `package.json` debe llevar el nombre y la versión indicados, y todo binario de plataforma debe ser un archivo regular con el SHA-256 que registró el build. Tras cada publicación, el script espera a que el registry sirva el paquete, durante 900 segundos por defecto (`--wait`), y reintenta los errores del registry dentro de ese tiempo.

La primera versión se publica a mano con el mismo script, porque npm solo configura un trusted publisher para un paquete que ya existe. La `0.1.0-alpha.1` se publicó así el 2026-12-14. Las versiones posteriores están pensadas para publicarse mediante el workflow de release, tras una aprobación manual, y ese workflow todavía no se ha ejecutado. [Distribución](../../docs/distribution.md#publishing-to-npm) lista lo que el mantenedor configura antes.

## Comportamiento del launcher {#behavior-of-the-launcher}

- Pasa sus argumentos al binario sin un shell, y sale con el código de salida del binario, o muere con la misma señal. Un binario que termina con SIGUSR1 da el código de salida 138 sin volver a emitir la señal, porque un SIGUSR1 sin manejador iniciaría el inspector de Node.
- Instala sus manejadores de señales antes de iniciar el binario y reenvía SIGHUP, SIGINT, SIGQUIT, SIGTERM, SIGUSR1, SIGUSR2 y SIGALRM. Una señal que no se puede entregar se reporta en stderr y no cuenta como un fallo de arranque.
- Se detiene con un mensaje cuando falta el paquete de plataforma, cuando su versión no es la del propio launcher, cuando falta el binario (código de salida 127) y cuando el binario no se puede ejecutar (código de salida 126, con las causas habituales: los permisos, un mount `noexec`, SELinux o AppArmor).
- Es un proceso de Node que permanece residente junto al binario, unos 44 MiB con Node 22.22.2. Inicia el binario con las disposiciones de señales por defecto, así que `nohup` no protege el binario, y Node decodifica los argumentos como UTF-8. Un servicio debe ejecutar el binario nativo, porque Node no arranca bajo `MemoryDenyWriteExecute=yes`.
- El paquete de código fuente tiene `"os": ["linux"]`, así que instalarlo en otro sistema operativo falla con `EBADPLATFORM`.
