# Línea de comandos {#command-line}

El binario `sysora` viene del crate `sysora-cli`. Es una capa fina sobre la biblioteca `sysora-agent`: la mayoría de los comandos cargan la configuración, llaman a la biblioteca e imprimen el resultado. Esta página es la referencia de los comandos. Las claves de configuración están en [configuration.md](configuration.md).

La versión es `0.1.0-alpha.3`, una preversión. Instálala con `npm install -g sysora@next`, o descarga un binario estático del [release](https://github.com/cspatric/sysora/releases/tag/v0.1.0-alpha.3), o compila uno desde el código fuente con `cargo build --release -p sysora-cli`, o ejecútala con `cargo run -p sysora-cli -- <command>`. [Despliegue](deployment.md) cubre las otras formas de instalarla.

Esta página describe el repositorio. Estos llegaron en `0.1.0-alpha.2`, y los binarios de `0.1.0-alpha.1` no los tienen: los comandos `init`, `agent start`, `agent stop`, `stop`, `incidents`, `diagnose`, `models install` y `completions`, el menú de la primera ejecución, el archivo de configuración del usuario, el código de salida 130, el campo `pid` del archivo de estado y la línea `[info]` que `doctor` imprime cuando no existe ningún archivo de configuración.

## Convenciones {#conventions}

```text
sysora [--config <PATH>] <COMMAND>
```

- `--config <PATH>` es global, así que también puede ir después del comando. La variable de entorno `SYSORA_CONFIG` hace lo mismo. Sin ninguna de las dos, se usa el primer archivo que exista en este orden: el archivo del usuario, `$XDG_CONFIG_HOME/sysora/sysora.toml` o `~/.config/sysora/sysora.toml` (root nunca lo lee), después `/etc/sysora/sysora.toml`. Cuando no existe ninguno, se aplican los valores por defecto integrados. Una ruta explícita que no se puede leer o analizar es un error. También lo es un archivo que la búsqueda encuentra y que es inválido: la búsqueda no pasa al siguiente archivo.
- El agente escribe **registros** (hallazgos y cambios de incidentes) en stdout como líneas JSON, y sus propios **logs** en stderr. El nivel y el formato de los logs, `text` o `json`, vienen de `[logging]`. Solo `run` produce logs.
- Un comando que falla imprime `error: <message>` en stderr.
- Un comando cuya salida se corta por un pipe cerrado, como `sysora snapshot | head` o `sysora incidents --format json | head`, sale con 0.
- `sysora` sin ningún comando imprime la ayuda y sale con 2. La excepción es una primera ejecución en una terminal, donde en su lugar abre [un menú](#the-welcome-menu).

| Código de salida | Significado |
| --- | --- |
| `0` | Éxito. |
| `1` | Fallo: una comprobación fallida, un agente en mal estado, una configuración inválida, un archivo de estado ilegible, un asistente que no pudo escribir su archivo, un agente que no se pudo iniciar o detener, un incidente que no existe, un paquete de modelos que no se pudo instalar. |
| `2` | Error de uso: una opción desconocida, un valor incorrecto o ningún comando. |
| `130` | Interrumpido: el asistente de `init`, o el menú de bienvenida, se canceló con Esc o Ctrl-C o terminó por SIGINT, SIGTERM o SIGHUP. No se escribió nada. [`diagnose`](#diagnose) también sale con 130 cuando SIGINT o SIGTERM lo detienen antes de tiempo, después de imprimir el informe de las rondas que se ejecutaron. |

## Comandos {#commands}

| Comando | Qué hace |
| --- | --- |
| [`init`](#init) | Crea un archivo de configuración con un asistente guiado. |
| [`agent start`](#agent-start) | Inicia el agente en segundo plano y espera hasta que reporte. |
| [`agent stop`](#agent-stop-and-stop) | Pide al agente que se detenga y espera hasta que lo haga. |
| [`stop`](#agent-stop-and-stop) | Igual que `agent stop`. |
| [`incidents`](#incidents) | Lista los incidentes que abrió el agente, o muestra uno en detalle. |
| [`diagnose`](#diagnose) | Ejecuta una comprobación corta de este host e imprime lo que encuentran los observadores. |
| [`run`](#run) | Ejecuta el agente hasta recibir SIGINT o SIGTERM. |
| [`snapshot`](#snapshot) | Recolecta dos veces e imprime lo que ven los recolectores. |
| [`status`](#status) | Imprime el archivo de estado de un agente en ejecución. |
| [`health`](#health) | Probe para contenedores y Kubernetes. |
| [`doctor`](#doctor) | Comprueba la configuración, el host y el paquete de modelos. |
| [`config check`](#config-check-and-config-show) | Valida la configuración. |
| [`config show`](#config-check-and-config-show) | Imprime la configuración efectiva como TOML. |
| [`models list`](#models-list-models-verify-and-models-install) | Lista los modelos del paquete instalado. |
| [`models verify`](#models-list-models-verify-and-models-install) | Verifica el digest SHA-256 de cada archivo de modelo. |
| [`models install`](#models-install) | Verifica un paquete y lo copia al directorio de modelos. |
| [`replay`](#replay-and-trace) | Ejecuta de nuevo el análisis sobre un trace grabado. |
| [`trace`](#replay-and-trace) | Resume un trace grabado. |
| [`completions`](#completions) | Imprime el script de autocompletado de un shell. |
| [`version`](#version) | Imprime la versión y el destino de compilación. |

## `init` {#init}

```console
$ sysora init [--output <PATH>] [--dry-run] [--force] [--no-animation]
$ sysora init --non-interactive [--output <PATH>] [--dry-run] [--force] [<answer options>]
```

Crea un archivo de configuración con un asistente guiado. En una terminal muestra un banner, inspecciona el host mientras gira un spinner, hace algunas preguntas con listas para elegir, muestra el archivo que está a punto de escribir y lo escribe solo tras una confirmación. Con `--non-interactive` no pregunta nada y construye el archivo a partir de los valores por defecto y las opciones de respuesta, de modo que un script pueda ejecutarlo.

Solo pregunta sobre los ajustes que el agente lee hoy: el intervalo, los recolectores, los grupos de contenedores, los sinks, el archivo de estado, el grabador, los logs y la memoria para modelos. No ofrece proveedores, credenciales, un modelo de lenguaje, remediación ni autoridad del operador, porque nada los lee todavía. Son Conceptual y esperan el [hito I0](roadmap.md#i0-providers-credentials-and-sysora-init) y el [ADR 0018](adr/0018-operator-authority-in-a-policy-file.md). El [ADR 0019](adr/0019-interactive-setup-in-the-cli.md) registra por qué el asistente es un comando del binario y no un script de instalación.

`init` no carga la configuración actual, así que funciona aunque el archivo existente esté roto. Para inspeccionar el host ejecuta cada recolector una vez, detecta el entorno, busca el paquete de modelos y comprueba que exista el socket de Docker, todo con las rutas integradas. Como los demás comandos, usa el paquete de modelos que está junto a su propio ejecutable cuando no existe el directorio de modelos integrado ([ADR 0021](adr/0021-model-pack-next-to-the-binary.md)). No hace ninguna llamada de red y nunca abre el socket.

### Opciones {#options}

| Opción | Significado |
| --- | --- |
| `--output <PATH>` | Dónde escribir el archivo. Sin ella, decide el `--config` global o `SYSORA_CONFIG`, y después el [lugar por defecto](#where-it-writes). |
| `--non-interactive` | No pregunta nada: usa los valores por defecto y las opciones de respuesta. |
| `--dry-run` | No escribe nada. Con `--non-interactive`, imprime el archivo. En el asistente interactivo, pregunta todo, muestra el archivo y termina sin guardar. |
| `--force` | Reemplaza un archivo existente, conservando una copia de seguridad. En el asistente interactivo, omite la pregunta sobre reemplazar el archivo. |
| `--no-animation` | Desactiva las animaciones. También están desactivadas cuando `CI` o `SYSORA_NO_ANIMATION` está definida o `TERM` es `dumb`. Consulta [lo que la terminal puede mostrar](../crates/prompt/README.md#what-the-terminal-can-show). |

Las opciones de respuesta requieren `--non-interactive`. Sin él, son un error de uso, porque el asistente interactivo hace todas las preguntas por sí mismo y, de otro modo, las ignoraría:

| Opción | Por defecto | Significado |
| --- | --- | --- |
| `--interval <DURATION>` | `10s` | Tiempo entre dos rondas de recolección. |
| `--collectors <LIST>` | todos | Recolectores que se activan, separados por comas. Un nombre desconocido es un error de uso que lista los válidos. |
| `--sink <SINK>` | `stdout` | Adónde van los registros: `stdout`, `file` o `both`. |
| `--sink-path <PATH>` | el archivo de registros | Archivo para `--sink file` y `--sink both`. Es un error con `stdout`. |
| `--status-path <PATH>` | el archivo de estado | Dónde escribe el agente su estado. |
| `--no-status` | desactivado | No escribe un archivo de estado. Entra en conflicto con `--status-path`. |
| `--record` | desactivado | Graba cada ronda en un archivo de trace. |
| `--record-path <PATH>` | el archivo de trace | Archivo de trace para `--record`. Requiere `--record`. |
| `--log-level <LEVEL>` | `info` | `error`, `warn`, `info`, `debug` o `trace`. |
| `--log-format <FORMAT>` | `text` | `text` o `json`. |

El archivo de registros, el archivo de estado y el archivo de trace dependen de quién ejecute el comando, consulta [Dónde escribe](#where-it-writes). Una ruta que se pasa a una opción debe ser absoluta, y una ruta relativa es un error que nombra la opción. Los grupos de contenedores, los nombres de los contenedores y la memoria para modelos solo se preguntan en el asistente interactivo, y conservan sus valores por defecto con `--non-interactive`.

### Qué pregunta {#what-it-asks}

Las preguntas se hacen en este orden, y se omite la que no corresponde.

1. **Este host.** Una nota con lo que encontró la inspección: el entorno, cuántos recolectores pueden ejecutarse aquí y cuáles no, el estado del paquete de modelos y si la configuración es para root o para tu usuario. No pregunta nada.
2. **Intervalo.** Cada 2 segundos, cada 10 segundos (recomendado y valor por defecto), cada 30 segundos, cada minuto, u otro valor de al menos 1 segundo, escrito como `45s`, `5m` o `1h`.
3. **Recolectores.** Una lista de todos los recolectores. Los que pueden ejecutarse aquí aparecen marcados, y el que no puede aparece desmarcado, con el motivo. Al menos uno debe seguir marcado.
4. **Contenedores.** Solo cuando el recolector `cgroup` está marcado y la inspección encontró grupos de contenedores: Docker con cgroups de systemd, Docker con cgroupfs o Podman. Cada grupo que se deja marcado se convierte en un patrón en `collectors.cgroup.paths`. Cuando coinciden más contenedores de los que permite `max_cgroups`, lo indica. Cuando se elige un grupo de Docker y el socket de Docker existe, advierte que el acceso al socket equivale al de root y pregunta si se deben mostrar los nombres de los contenedores en lugar de los ids, con no como respuesta por defecto.
5. **Registros.** La pantalla, un archivo o ambos, y la ruta del archivo.
6. **Archivo de estado.** El lugar recomendado para este usuario, otro lugar, o ningún archivo de estado, lo que impide que `sysora status`, `sysora health`, `sysora agent start` y `sysora stop` funcionen.
7. **Grabador.** Si se debe grabar cada ronda en un [trace](recording.md), con una estimación del disco que ocupa por día con el intervalo elegido, a partir de unos 2,2 kilobytes por ronda medidos en un host real, y la ruta del trace. Por defecto es no.
8. **Ajustes avanzados.** Si se deben cambiar el nivel de log, el formato del log y la memoria para modelos en megabytes. Por defecto es no.
9. **Dónde guardar.** Solo cuando no lo indican `--output`, `--config` ni `SYSORA_CONFIG`, y nunca con `--dry-run`: el lugar por defecto para este usuario, o una ruta escrita a mano. Una ruta escrita puede empezar con `~/`, en caso contrario debe ser absoluta, y no puede ser un directorio. Cuando el archivo existe, pregunta `Replace it? A backup of the old file is kept.` y pide otra ruta cuando la respuesta es no. `--force` omite la pregunta.
10. **Revisión.** Se muestra el archivo que escribiría. Las opciones son guardarlo, empezar de nuevo o cancelar. Con `--dry-run`, la primera opción es terminar sin guardar.

Después de guardar, imprime la ruta, la copia de seguridad cuando la hay y los siguientes pasos: [`sysora doctor`](#doctor), [`sysora diagnose`](#diagnose), [`sysora agent start`](#agent-start), `sysora status` y `sysora stop`. Advierte cuando el archivo queda en un lugar donde los comandos no buscan, porque entonces hace falta `--config` o `SYSORA_CONFIG` para usarlo. También avisa cuando existe un archivo para todo el sistema y el archivo del usuario tiene prioridad sobre él.

Las flechas hacia arriba y hacia abajo mueven la selección, Enter elige, Espacio marca o desmarca un elemento en una lista con varias opciones, y Esc cancela. [El crate prompt](../crates/prompt/README.md#keys) lista todas las teclas.

### Qué escribe {#what-it-writes}

El archivo lista solo los ajustes que difieren de los valores por defecto integrados. Primero viene un encabezado de tres líneas de comentario: dice que `sysora init` escribió el archivo, que solo se listan los ajustes que difieren de los valores por defecto y que `sysora config show` los imprime todos. Las secciones siguen en un orden fijo, y las claves de cada sección están ordenadas por nombre. Como root, `--non-interactive` sin opciones de respuesta escribe solo el encabezado, que es una configuración válida.

Este es el archivo de un usuario normal que ejecuta `sysora init --non-interactive --interval 5m --collectors memory,load,cpu --log-level debug --log-format json`, sin su encabezado:

```toml
[agent]
interval = "5m"

[store]
stale_after = "30m"

[collectors]
enabled = [
    "memory",
    "load",
    "cpu",
]

[status]
path = "/run/user/1000/sysora/status.json"

[logging]
format = "json"
level = "debug"
```

`store.stale_after` está en el archivo porque el intervalo lo necesita: debe valer al menos tres intervalos, y el asistente lo sube a seis intervalos cuando eso es más que su valor por defecto de 10 minutos. `status.path` está en el archivo porque el valor por defecto, `/run/sysora/status.json`, es una ruta del sistema que un usuario normal no suele poder crear, así que un archivo escrito para un usuario normal lo define, salvo que el archivo de estado esté desactivado.

Antes de tocar el disco, `init` analiza el texto que produjo con el lector que usa el agente y compara el resultado con la configuración elegida. Si difieren, se detiene con `the configuration did not read back as intended, so nothing was written`. También se detiene cuando el agente rechazaría la configuración. La escritura es atómica: el texto va a un archivo temporal en el mismo directorio, que se sincroniza y se renombra sobre el destino, y los directorios que faltan se crean. Un archivo existente solo se reemplaza con `--force`, o después de la pregunta en el asistente interactivo, y antes se conserva una copia como `<file>.bak-YYYYMMDD-HHMMSS`, en UTC.

### Dónde escribe {#where-it-writes}

El archivo va a `--output`. Sin él, va a la ruta del `--config` global o de `SYSORA_CONFIG`. Sin esos, va al valor por defecto de quien ejecuta el comando. Una variable de entorno solo cuenta cuando contiene una ruta absoluta.

| | Usuario normal | Root |
| --- | --- | --- |
| Configuración | `$XDG_CONFIG_HOME/sysora/sysora.toml`, o `~/.config/sysora/sysora.toml` | `/etc/sysora/sysora.toml` |
| Archivo de estado | `$XDG_RUNTIME_DIR/sysora/status.json`, o `status.json` en el directorio de estado | `/run/sysora/status.json` |
| Archivo de registros y trace | `records.jsonl` y `trace.jsonl` en el directorio de estado, que es `$XDG_STATE_HOME/sysora` o `~/.local/state/sysora` | `records.jsonl` y `trace.jsonl` en `/var/lib/sysora` |

Un archivo guardado fuera de los lugares de la [búsqueda](#conventions) no lo encuentran los demás comandos, a menos que `--config` o `SYSORA_CONFIG` apunte a él, y el asistente lo avisa.

### Cancelación {#cancelling}

Esc y Ctrl-C en cualquier pregunta cancelan el asistente, y también lo hacen SIGINT, SIGTERM y SIGHUP. No se escribe nada, se restaura la terminal, el asistente imprime `Cancelled. Nothing was written.` y el código de salida es 130. Una entrada estándar que termina antes de que se respondan las preguntas es un fallo con salida 1, no una cancelación.

Las señales se manejan solo mientras las preguntas están en pantalla. Cuando el asistente o el menú termina, vuelven a su efecto por defecto, así que Ctrl-C termina la comprobación del host que inicia el menú.

### No interactivo {#non-interactive}

Sin una terminal y sin `--non-interactive`, `init` se niega a adivinar:

```console
$ sysora init < /dev/null
error: sysora init asks questions and needs a terminal, pass --non-interactive to use the defaults and the options instead
```

Con `--non-interactive` construye el archivo a partir de los valores por defecto y las opciones de respuesta, vuelve a analizar el texto y lo compara antes de escribir, igual que el asistente interactivo, e imprime `Wrote <path>`. El primer comando de abajo escribe el archivo que aparece después de ellos. El segundo lo lee de vuelta, el tercero muestra que un archivo existente no se reemplaza sin `--force`, y el cuarto lo reemplaza y conserva una copia de seguridad:

```console
$ sysora init --non-interactive --output /home/me/sysora.toml --interval 30s --sink file --sink-path /home/me/records.jsonl --no-status
Wrote /home/me/sysora.toml
$ sysora config check --config /home/me/sysora.toml
configuration is valid (/home/me/sysora.toml)
$ sysora init --non-interactive --output /home/me/sysora.toml
error: /home/me/sysora.toml already exists, pass --force to replace it (a backup is kept)
$ sysora init --non-interactive --output /home/me/sysora.toml --force
Wrote /home/me/sysora.toml
Kept the previous file as /home/me/sysora.toml.bak-20261214-165000
```

```toml
[agent]
interval = "30s"

[[sinks]]
keep = 3
kind = "file"
max_bytes = 67108864
path = "/home/me/records.jsonl"

[status]
enabled = false
```

`--dry-run` imprime el archivo en stdout y no escribe nada. Un valor incorrecto de una opción de respuesta se rechaza antes de escribir nada. Un recolector desconocido, un nivel o formato de log que no está en la lista, `--no-status` con `--status-path` y `--record-path` sin `--record` son errores de uso con salida 2. `--sink-path` sin un sink de archivo, una ruta relativa y un intervalo menor de 1 segundo salen con 1 y un mensaje que nombra la causa.

`init` sale con 0 cuando escribió el archivo o terminó una simulación, y con 1 cuando no pudo: un archivo existente sin `--force`, la falta de una terminal, un valor rechazado, una ruta en la que no puede escribir o una entrada que terminó antes de tiempo. Sale con 2 por un error de uso y con 130 cuando se canceló.

### El menú de bienvenida {#the-welcome-menu}

`sysora` sin argumentos abre un menú en lugar de imprimir la ayuda cuando se cumple todo lo siguiente: la entrada estándar y la salida estándar son terminales, `SYSORA_CONFIG` no está definida y no existe ningún archivo de configuración en ningún lugar de la [búsqueda](#conventions). Eso es una primera ejecución. Es lo que hace `sysora` la primera vez después de `npm install -g sysora@next`, porque npm no ejecuta ningún script al instalar el paquete. El menú ofrece:

| Opción | Qué hace |
| --- | --- |
| Configurar Sysora | El asistente descrito arriba, que también pregunta dónde guardar el archivo. |
| Comprobar este host | Ejecuta [`sysora doctor`](#doctor) y sale con su código. |
| Mostrar los comandos | Imprime la ayuda que imprime `sysora --help` y sale con 0. |
| Salir | Imprime `Run sysora again whenever you want to set it up` y sale con 0. |

Esc y Ctrl-C salen del menú con 130. El menú solo se abre para `sysora` a secas, así que cualquier argumento lo omite. En un script o en un pipe, con `SYSORA_CONFIG` definida, o una vez que existe un archivo de configuración, `sysora` sin comando imprime la ayuda y sale con 2.

**Verify.** El asistente interactivo y el menú se prueban con terminales controladas por script y con una pseudoterminal real, en la que el binario se ejecuta con `TERM` definido como `xterm-256color` o como `dumb`. Esas pruebas envían SIGTERM, SIGINT y SIGHUP al asistente y SIGINT al menú. El asistente y el menú no se han verificado en otras terminales, en tmux o screen, ni en ningún sistema que no sea Linux.

## `agent start` {#agent-start}

```console
$ sysora agent start
```

Inicia el agente en segundo plano y vuelve cuando el agente ha reportado su estado. Ejecuta de nuevo este binario como [`sysora run`](#run), con el mismo archivo de configuración. Úsalo para ejecutar el agente como el usuario actual, sin un gestor de servicios. [Despliegue](deployment.md#without-root-access) muestra cómo hacer lo mismo a mano, y [la unit](deployment.md#bare-metal-or-vm-with-systemd) muestra el caso de systemd.

El comando no tiene opciones propias. `--config` y `SYSORA_CONFIG` eligen la configuración, como en todos los comandos. Funciona en este orden, y un paso que falla lo termina con salida 1:

1. **El archivo de estado está activado.** `[status] enabled` debe ser `true`, que es el valor por defecto. Sysora vuelve a encontrar el agente a través del archivo de estado, así que un agente iniciado sin él se ejecutaría donde `sysora stop`, `sysora status` y `sysora health` no pueden verlo. En ese caso no se crea nada.
2. **Todavía no hay ningún agente en ejecución.** Lee el archivo de estado en `status.path` y busca el proceso que lo escribió, igual que [`stop`](#how-the-agent-is-found). No inicia un segundo agente junto a uno que ya está en ejecución, y no inicia cuando no puede saber si hay uno en ejecución.
3. **Se puede escribir el archivo de estado.** Crea el directorio de `status.path` cuando falta, como hace el agente, crea en él un archivo de probe llamado `.sysora-probe-<pid>`, con el pid del comando, y luego borra el archivo. Si algo de eso falla, termina aquí: no imprime nada en stdout, no crea ningún log y no inicia ningún agente. El agente escribe su archivo de estado en ese directorio en cada ronda, así que un agente que no pudiera hacerlo se ejecutaría donde nada puede encontrarlo.
4. **El log.** Abre el archivo de log, consulta [El log](#the-log).
5. **El proceso.** Inicia `sysora run`, con `--config <file>` cuando la configuración vino de un archivo. El nuevo proceso no lee nada de la terminal, porque su entrada estándar es `/dev/null`, y escribe su salida en el log. Está en su propio grupo de procesos, así que un Ctrl-C en la terminal no se le envía.
6. **La espera.** Espera hasta 10 segundos a que el archivo de estado diga `running` y nombre el nuevo proceso en `pid`, comprobando cada 100 milisegundos.

Sale con 0 cuando inició el agente, y con 1 cuando no lo hizo. Los casos de salida 1 incluyen una configuración inválida, un archivo de estado que no se puede leer, un directorio de estado en el que no se puede escribir y un log que no se puede abrir.

### Qué imprime {#what-it-prints}

Cuando el agente reporta, el comando imprime el id del proceso y tres líneas:

```console
$ sysora agent start --config /home/me/sysora.toml
Started the agent (pid 1520644).
  config  /home/me/sysora.toml
  log     /home/me/.local/state/sysora/agent.log
  next    sysora status, then sysora stop when you are done
```

`config` es el archivo que se cargó, tal como se indicó, o `built-in defaults` cuando no se encontró ningún archivo. `log` es el archivo en el que escribe este inicio. Un segundo inicio junto a un agente en ejecución se rechaza:

```console
$ sysora agent start --config /home/me/sysora.toml
error: an agent is already running (pid 1520644), stop it first with `sysora stop`
```

También se rechaza un archivo de estado en el que el usuario no puede escribir, antes de abrir el log. El mensaje nombra la ruta, el error del sistema operativo y la solución:

```console
$ sysora agent start --config /home/me/sysora.toml
error: cannot write the status file /home/me/ro/status.json: Permission denied (os error 13). `sysora agent start` finds the agent again through that file, so it has to be somewhere you can write: `sysora init` sets that up for your user, or change `path` in [status]
```

Cuando el agente termina antes de reportar, el comando muestra el final del log: como máximo las últimas 8 líneas que escribió este inicio. Un sink de archivo en un directorio en el que el usuario no puede escribir es una de las causas:

```console
$ sysora agent start --config /home/me/sysora.toml
error: the agent exited right after it started (exit status: 1)
the end of /home/me/.local/state/sysora/agent.log:
  2026-12-14T21:35:29.854896Z  INFO no model pack found, running with the statistical observers only dir=/usr/share/sysora/models
  error: cannot write to /home/me/ro/records.jsonl: Permission denied (os error 13)
```

Cuando el agente se ejecuta pero no ha reportado tras 10 segundos, el comando igualmente sale con 0. Su primera línea lo indica, y las tres líneas que siguen son las mismas de arriba:

```text
Started the agent (pid 1538249), but it has not reported its status after 10s.
```

El directorio del archivo de estado se puede escribir en ese punto, porque el paso 3 lo comprobó, y el agente escribe su primer estado antes de su primera ronda. Así que esto es un inicio lento y no un ajuste equivocado. El agente sigue en ejecución. Ejecuta [`sysora status`](#status) un poco después: una vez que el agente haya reportado, `stop` también lo encuentra. Hasta entonces nada puede encontrarlo a través del archivo de estado, así que `sysora stop` dice que no hay ningún agente que detener, y otro `agent start` inicia un segundo agente. Si nunca reporta, deténlo con `kill <pid>`, usando el pid que se imprimió, y lee el log.

El valor por defecto integrado de `status.path`, `/run/sysora/status.json`, está en un directorio que un usuario normal no puede crear, porque `/run` pertenece a root. Un usuario normal sin archivo de configuración recibe el rechazo de arriba. Ejecuta [`sysora init`](#init) antes del primer inicio, que escribe una ruta que el usuario puede usar, o define `path` en `[status]`.

**Verify.** Sin archivo de configuración, `agent start` se ejecutó una vez a mano como usuario normal, en un directorio home vacío, con una compilación que tiene la comprobación del directorio de estado. Salió con 1 y mostró el rechazo de arriba, no escribió nada en stdout y no creó nada en el directorio home. Las pruebas cubren el rechazo con un directorio de estado que no se puede crear, tanto para la comprobación como para el binario. Ninguna prueba ni ejecución de esta compilación llegó al caso de los 10 segundos, que necesita un agente que tarde más que eso en reportar. La línea de ejemplo viene de una compilación anterior, en el caso que ahora se rechaza.

### El log {#the-log}

La salida del agente va a `agent.log` en el directorio de estado. Para un usuario normal, el directorio de estado es `$XDG_STATE_HOME/sysora` o `~/.local/state/sysora`, y para root, y cuando no hay directorio home, es `/var/lib/sysora`. El directorio se crea cuando falta. El archivo se crea con el modo 0600 y se le añaden líneas al final, así que las líneas de ejecuciones anteriores permanecen.

Contiene lo que `run` escribe en stderr, que son los logs, con el nivel y el formato de `[logging]`. También contiene lo que `run` escribe en stdout, que son los registros de un sink `stdout`. Ese sink es el valor por defecto, así que, sin `[[sinks]]`, cada registro de hallazgo y de incidente es una línea JSON en este archivo. Añade un sink de archivo para mantener los registros aparte y para que [`incidents`](#incidents) pueda leer los incidentes que están resueltos.

Un inicio que encuentra el log mayor de 16 MiB primero lo mueve a `agent.log.1` y reemplaza un `agent.log.1` anterior. Nada rota el log mientras el agente se ejecuta.

### Lo que no hace {#what-it-does-not-do}

- No escribe ningún archivo de pid ni se convierte en daemon con un doble fork. El agente es un proceso normal del mismo binario, y el archivo de estado es lo que lo nombra.
- No reinicia el agente después de un fallo, un logout o un reinicio. Eso lo hace un gestor de servicios, consulta [Despliegue](deployment.md#bare-metal-or-vm-with-systemd).
- No fija ninguna prioridad ni ningún límite. Los comandos de [Sin acceso root](deployment.md#without-root-access) inician el agente con `nice`, `ionice` y `ulimit`.
- No detiene ni reemplaza un agente que está en ejecución. Ejecuta antes `sysora stop`.

**Verify.** Una comprobación a mano, en un host, mostró que cerrar la terminal no detiene el agente. Un shell interactivo en una pseudoterminal ejecutó `sysora agent start` y se cerró. El agente siguió en ejecución, `sysora status` aún lo mostraba y `sysora stop` lo detuvo. Ninguna prueba cubre esto y no es una garantía. No se comprobó en un host donde systemd-logind tenga `KillUserProcesses=yes`, lo que puede terminar el agente cuando el usuario cierra la sesión, ni cuando un gestor de servicios inicia `sysora agent start`. Tampoco se ejecutó el comando a través del launcher de npm: el launcher inicia el binario de la plataforma, y ese binario inicia `run` desde su propia ruta.

## `agent stop` y `stop` {#agent-stop-and-stop}

```console
$ sysora agent stop [--timeout <DURATION>]
$ sysora stop [--timeout <DURATION>]
```

Pide al agente que se detenga y espera hasta que lo haya hecho. `stop` es un nombre más corto para `agent stop`: los dos son el mismo comando y aceptan la misma opción. Detiene el agente que inició [`agent start`](#agent-start), y cualquier otro agente que escriba el archivo de estado de la configuración, como uno que `run` inició en otra terminal, siempre que el proceso pertenezca a tu usuario o seas root.

| Opción | Por defecto | Significado |
| --- | --- | --- |
| `--timeout <DURATION>` | `10s` | Cuánto esperar a que el proceso termine tras la señal, como `500ms`, `5s` o `1m`. Un valor que no es una duración es un error de uso. |

### Cómo se encuentra el agente {#how-the-agent-is-found}

No hay archivo de pid. El agente registra su id de proceso en el archivo de estado, en `pid`, y `stop` lo lee allí, desde `status.path`. Por eso necesita `[status] enabled = true` y la misma configuración que el agente. Estos son los primeros campos del archivo:

```console
$ sysora status --format json --config /home/me/sysora.toml | head -8
{
  "version": "0.1.0-alpha.3",
  "running": true,
  "pid": 1550857,
  "started_at": 1797285069164,
  "updated_at": 1797285069165,
  "interval": "2s",
  "ticks": 1,
```

`stop` lee `running`, `pid`, `started_at`, `updated_at` e `interval`. Solo confía en el pid después de examinar el proceso:

- `/proc/<pid>/stat` debe existir, y el proceso no debe ser un zombi.
- `/proc/<pid>/comm` debe decir `sysora`.
- El proceso debe haber iniciado dentro de los 60 segundos de `started_at` en el archivo de estado. La hora de inicio del proceso sale de su `stat` y de la hora de arranque del sistema en `/proc/stat`. Un proceso que recibió el número de un agente que ya no existe falla esta comprobación.

Lo que hace `stop` depende del archivo de estado y de estas comprobaciones. Un archivo de estado está actualizado cuando no es más antiguo que tres intervalos, el límite que usa [`health`](#health).

| El archivo de estado | El proceso | Lo que imprime `stop` | Salida |
| --- | --- | --- | --- |
| no existe | | `There is no status file at <path>, so there is no agent to stop here.` | `0` |
| dice que el agente se detuvo | | `The agent is not running, it stopped <age> ago.` | `0` |
| dice que está en ejecución | es el agente | Envía SIGTERM, espera y luego imprime `Stopped the agent (pid <pid>).` | `0` |
| dice que está en ejecución | terminó antes de que llegara la señal | `The agent (pid <pid>) had already exited.` | `0` |
| dice que está en ejecución y no está actualizado | no existe, o no es el agente | `The agent is not running: process <pid> is gone and the status file is stale.` | `0` |
| dice que está en ejecución y está actualizado | no existe | `error: cannot tell whether the agent that updates <path> is running here: no process <pid> exists here, but the status was updated <age> ago, so the agent may run in another pid namespace such as a container` | `1` |
| dice que está en ejecución y está actualizado | no es el agente | `error: cannot tell whether the agent that updates <path> is running here: process <pid> cannot be the agent: <reason>` | `1` |
| dice que está en ejecución y no tiene `pid` | | `error: cannot tell whether the agent that updates <path> is running here: the status file does not name the process, it was written by an older version` | `1` |
| no se puede leer, o no es válido | | `error: cannot read <path>: <cause>`, o `error: <path> is not a valid status file: <cause>` | `1` |

El motivo de un proceso que no es el agente es ``the process is `sleep`, not `sysora` ``, con el nombre del otro programa, o `the process started at <time>, but the agent that wrote the status started at <time>`. Cuando el archivo de estado está actualizado y el proceso no coincide, `stop` se niega a adivinar: el agente puede estar vivo donde este comando no puede verlo. Nunca envía una señal a un proceso que no es el agente. Un proceso que pasa las comprobaciones se detiene sea cual sea la antigüedad del archivo, así que también se puede detener un agente colgado que dejó de actualizarlo.

### Qué envía {#what-it-sends}

Envía SIGTERM a ese único proceso, no a su grupo, y nunca SIGKILL. El agente se detiene como describe [`run`](#run): hace flush de los sinks, escribe un estado final con `running` en false y sale con 0. El archivo de estado permanece, así que un `stop` posterior lo encuentra y dice que el agente no está en ejecución.

Después `stop` espera a que el proceso desaparezca, comprobando cada 100 milisegundos. Un proceso ha desaparecido cuando su entrada en `/proc` ya no existe o es un zombi, o cuando su número pertenece a un proceso que inició después. Esta es una detención que funcionó, y una segunda justo después:

```console
$ sysora stop --config /home/me/sysora.toml
Stopped the agent (pid 1520644).
$ sysora stop --config /home/me/sysora.toml
The agent is not running, it stopped 11s ago.
```

Cuando el proceso sigue ahí después de `--timeout`, el comando sale con 1 y deja el agente en ejecución:

```console
$ sysora stop --timeout 2s --config /home/me/sysora.toml
error: the agent (pid 1521173) was asked to stop and still runs after 2s, it was not killed
```

### Casos límite {#edge-cases}

- **Repetirlo es seguro.** Sin agente, `stop` lo indica y sale con 0, así que un script puede ejecutarlo sin una comprobación previa.
- **Proceso de otro usuario.** Cuando se rechaza la señal porque el proceso pertenece a otro usuario, `stop` sale con 1 y el mensaje `error: not allowed to stop process <pid>: it belongs to another user, run this command as that user or as root`. **Verify.** El rechazo se deriva del error que devuelve `kill`. Ninguna prueba ni ejecución a mano envió una señal a un proceso de otro usuario.
- **El archivo de estado está desactivado.** Con `[status] enabled = false`, `stop` sale con 1 y el mensaje `error: the status file is turned off in the configuration, so a running agent cannot be found: stop it with its service manager or with kill`.
- **Un gestor de servicios.** La unit de [Despliegue](deployment.md#bare-metal-or-vm-with-systemd) ejecuta el agente con `DynamicUser=yes`, así que el proceso pertenece a un usuario distinto del tuyo, y un usuario normal no puede enviarle señales. Detén ese agente con `systemctl stop sysora`. **Verify.** `stop` no se ejecutó contra un servicio de systemd.
- **Otra ruta de estado.** `stop` lee `status.path` de su propia configuración. Pasa el mismo `--config` que el agente, o mirará otro archivo.

### Lo que no hace {#what-it-does-not-do-1}

- No mata un agente que no termina, y no envía ninguna señal que no sea SIGTERM.
- No busca procesos llamados `sysora`, como haría `pkill`. El agente que nombra el archivo de estado es el único que puede detener.
- No borra el archivo de estado ni el log.

## `incidents` {#incidents}

```console
$ sysora incidents [ID] [--all] [--since <DURATION>] [--records <PATH>]... [--limit <COUNT>] [--format text|json]
```

Lista los incidentes que ha abierto el agente o, cuando se le da un id, muestra ese incidente con sus miembros, su línea de tiempo y los hallazgos que hay detrás. Un [incidente](observers.md#incidents-and-cooldown) agrupa los hallazgos de un dominio. El comando no recolecta nada ni inicia ningún agente. Lee lo que escribió el agente.

Lee dos tipos de fuente:

- **Archivos de registros.** Los archivos de los sinks de archivo en `[[sinks]]`, o los archivos que nombra `--records`, que los reemplazan. Cada archivo se lee junto con los archivos rotados a partir de él, `<path>.1`, `<path>.2` y así sucesivamente, del más antiguo al más reciente, hasta que falta un número, con un límite de 64. Solo se usan los registros `incident` y `finding`. Una línea que no se puede leer, que supera los 4 MiB o que tiene un esquema más nuevo del que lee esta compilación se omite y se cuenta.
- **El archivo de estado.** Cuando `[status] enabled` es `true` y el archivo existe, se añaden los incidentes abiertos que contiene. Sin sink de archivo, es la única fuente.

Un incidente tiene el estado de su evento más reciente, así que uno que se abrió en un archivo de registros y se resolvió después es `resolved`. Cuando el mismo id está en las dos fuentes, gana la actualización más reciente.

| Opción | Por defecto | Significado |
| --- | --- | --- |
| `ID` | ninguno | Muestra este incidente en detalle. Entra en conflicto con `--all`, `--since` y `--limit`. |
| `--all` | desactivado | Lista también los incidentes resueltos. Entra en conflicto con `ID` y `--since`. |
| `--since <DURATION>` | ninguno | Lista también los incidentes que se resolvieron dentro de este tiempo, como `30m` o `2h`. Entra en conflicto con `ID`. |
| `--records <PATH>` | los sinks de archivo | Un archivo de registros que se lee. Se puede indicar más de una vez. |
| `--limit <COUNT>` | `50` | El máximo de incidentes que se listan, al menos 1. Entra en conflicto con `ID`. |
| `--format <FORMAT>` | `text` | `text` o `json`. |

Un conflicto entre dos opciones es un error de uso con salida 2. Los valores de aquí son ejemplos.

### La lista {#the-list}

Sin opciones, lista los incidentes abiertos, del más reciente al más antiguo. Cada línea tiene las columnas de abajo. Con `--all`, o con `--since` para los resueltos hace poco, los incidentes resueltos se suman a la lista:

```console
$ sysora incidents --config /home/me/sysora.toml
ID                    DOMAIN  SEVERITY  PEAK     STATE  OPENED                LASTED  ACTIVE
memory-1797281689574  memory  warning   warning  open   2026-12-14 20:54:49Z  4s      1
$ sysora incidents --all --config /home/me/sysora.toml
ID                    DOMAIN  SEVERITY  PEAK     STATE     OPENED                LASTED  ACTIVE
memory-1797281689574  memory  warning   warning  resolved  2026-12-14 20:54:49Z  23s     0
```

- **ID.** El dominio y la hora de apertura en milisegundos Unix.
- **SEVERITY y PEAK.** La severidad actual y la más alta que alcanzó el incidente.
- **STATE.** `open` o `resolved`.
- **OPENED.** La hora de apertura en UTC.
- **LASTED.** Desde la apertura hasta la resolución, o hasta ahora en un incidente abierto.
- **ACTIVE.** Los miembros que aún no se han normalizado.

Sin nada que listar, imprime `No open incidents.`, o `No incidents.` cuando se indica `--all` o `--since`, y sale con 0. `--limit` recorta la lista y dice `note: <N> more not shown, raise --limit to see them` en stderr.

Con `--format json`, la lista es un único array de objetos de incidente, escrito con sangría. Las horas están en milisegundos Unix, y `resolved_at` es `null` mientras el incidente está abierto:

```json
[
  {
    "id": "memory-1797281689574",
    "domain": "memory",
    "severity": "warning",
    "peak_severity": "warning",
    "opened_at": 1797281689574,
    "updated_at": 1797281689574,
    "resolved_at": null,
    "members": [
      {
        "finding": "threshold/memory.high_usage/mem.used_percent",
        "rule": "memory.high_usage",
        "metric": "mem.used_percent",
        "labels": {},
        "severity": "warning",
        "summary": "Memory usage is high: mem.used_percent is 95 (above 90)",
        "since": 1797281689574,
        "cleared_at": null,
        "occurrences": 1,
        "last_raised_at": 1797281689574
      }
    ]
  }
]
```

### Un incidente {#one-incident}

Con un id, imprime el incidente en cuatro partes:

```console
$ sysora incidents memory-1797281689574 --config /home/me/sysora.toml
incident memory-1797281689574
  domain    memory
  state     resolved at 2026-12-14 20:55:12Z after 23s
  severity  warning now, warning at its worst
  members   1 seen, 0 active

members
  SEVERITY  SINCE                 CLEARED               TIMES  FINDING                                       SUMMARY
  warning   2026-12-14 20:54:49Z  2026-12-14 20:55:02Z  1      threshold/memory.high_usage/mem.used_percent  Memory usage is high: mem.used_percent is 95 (above 90)

timeline
  AT                    EVENT     SEVERITY  ACTIVE
  2026-12-14 20:54:49Z  opened    warning   1
  2026-12-14 20:55:02Z  updated   warning   0
  2026-12-14 20:55:12Z  resolved  warning   0

evidence
  2026-12-14 20:54:49Z  raised   warning   threshold/memory.high_usage/mem.used_percent
      threshold=90, value=95
      window of mem.used_percent from 2026-12-14 20:54:49Z to 2026-12-14 20:54:49Z, 1 points
  2026-12-14 20:55:02Z  cleared  warning   threshold/memory.high_usage/mem.used_percent
      value=40
      window of mem.used_percent from 2026-12-14 20:55:02Z to 2026-12-14 20:55:02Z, 1 points
```

- **El encabezado.** El dominio, si el incidente está abierto o resuelto y desde cuándo, la severidad actual y la peor que tuvo, y cuántos miembros ha visto y cuántos siguen activos.
- **miembros.** Cada hallazgo que se unió al incidente, con la hora en que se unió, la hora en que se normalizó por última vez (`-` mientras está activo), cuántas veces se generó (`TIMES`), su id y su resumen. Un hallazgo que se normaliza y vuelve dentro del `cooldown` sigue siendo un solo miembro, y `TIMES` cuenta los regresos.
- **línea de tiempo.** Cada evento `opened`, `updated` y `resolved` que contienen los registros, con la severidad y el número de miembros activos después de él. Muestra 1000 eventos como máximo y luego dice `<N> later events are not listed`.
- **evidencias.** Los hallazgos de los miembros desde la apertura hasta la resolución, con los valores que llevan y las ventanas de datos en las que se basaron. Muestra 1000 hallazgos como máximo y luego dice `<N> more findings are not listed`.

La línea de tiempo y las evidencias salen de los archivos de registros. Sin ellos, el comando imprime el encabezado y los miembros, que el propio incidente lleva consigo, y dice `note: no records of this incident were found, so only its current state is shown`.

Con `--format json`, la salida es un único objeto con `incident`, `timeline`, `timeline_dropped`, `findings` y `findings_dropped`. Los dos campos `dropped` cuentan lo que recortaron los límites.

### Notas, errores y códigos de salida {#notes-errors-and-exit-codes}

El comando sale con 0 siempre que la lectura funcionó, con o sin incidentes, y haya alguno abierto o no. No usa el código de salida para indicar que un incidente está abierto. Las notas van a stderr y empiezan con `note:`:

| Nota | Cuándo |
| --- | --- |
| `<N> lines of the records could not be read and were skipped` | Un archivo de registros tiene líneas que no se pudieron usar. |
| `there is nothing to read incidents from: no status file at <path> and no records file` | No existe ningún archivo de registros, y el archivo de estado está desactivado o falta. |
| `resolved incidents are only kept in a records file, and there is none: add a file sink to the configuration or pass --records PATH` | Se indicó `--all` o `--since`, y no hay ningún sink de archivo configurado. |
| `resolved incidents are only kept in a records file, and there is none: the configured file sink has not been written yet` | Se indicó `--all` o `--since`, y el archivo del sink todavía no existe. |
| `the agent is not reporting, so the open incidents are the last ones it wrote` | El archivo de estado contiene incidentes abiertos, pero su agente se detuvo o está desactualizado. |
| `the status file was not used: <error>` | El archivo de estado existe y no se puede leer. |

Dos casos son errores con salida 1:

- Un id que ninguna fuente conoce: ``error: no incident has the id <id>, `sysora incidents --all` lists the ones that are known``. La búsqueda incluye los incidentes resueltos.
- Un archivo de `--records` que no existe: `error: cannot read <path>: no such file, or not a regular file`. Un sink de archivo de la configuración que todavía no se ha escrito no es un error.

### Lo que no hace {#what-it-does-not-do-2}

- No sabe que un agente se detuvo mientras había un incidente abierto. Ningún evento cierra ese incidente, y el siguiente agente abre sus propios incidentes con ids nuevos, así que el antiguo sigue `open` en los registros y su `LASTED` sigue creciendo. El archivo de estado es la mejor fuente para los incidentes del agente que se ejecuta ahora, y [`sysora status`](#status) los lista.
- Lista incidentes y los hallazgos de sus miembros. Un hallazgo que no se unió a ningún incidente no se muestra.
- No cierra, no reconoce ni cambia nada. Nunca escribe en los archivos que lee.

## `diagnose` {#diagnose}

```console
$ sysora diagnose [--rounds <COUNT>] [--interval <DURATION>] [--format text|json]
```

Ejecuta una comprobación corta, acotada y de solo lectura de este host e imprime lo que encontraron los observadores. Ejecuta un agente en memoria durante unas rondas, imprime el informe y sale. No necesita un agente en ejecución, no inicia ningún proceso y no escribe nada: los sinks, el archivo de estado y el grabador de la configuración están desactivados durante la ejecución, así que un sink que no se puede abrir no la detiene. Todo lo demás de la configuración se aplica: `[paths]`, `[collectors]`, `[observers]` y `[models]`.

| Opción | Por defecto | Significado |
| --- | --- | --- |
| `--rounds <COUNT>` | `6` | Rondas que se ejecutan, de 2 a 3600. El mínimo es 2 porque las tasas necesitan dos lecturas. |
| `--interval <DURATION>` | `1s` | Tiempo entre dos rondas, de al menos `1s`. |
| `--format <FORMAT>` | `text` | `text` o `json`. |

Un valor fuera de rango es un error de uso con salida 2, como en `invalid value '1' for '--rounds <COUNT>': 1 is not in 2..=3600`.

La ejecución tarda `(rounds - 1) × interval`, así que los valores por defecto tardan 5 segundos. `store.stale_after` se sube a tres intervalos cuando es menor, porque la configuración exige al menos eso.

### Cómo leer el informe {#reading-the-report}

Los valores de aquí son ejemplos, de un host cuyo sistema de archivos raíz está casi lleno.

```text
sysora diagnose: 6 rounds, 1s apart, 5s in all
environment  bare metal host
collectors   13 healthy, 0 degraded, 0 unavailable
models       no pack at /usr/share/sysora/models

findings active at the end (2)
  SEVERITY  DOMAIN   RULE                     SUMMARY                                                                                                          EVIDENCE
  critical  storage  storage.filesystem_full  Filesystem is nearly full: fs.used_percent{device="/dev/nvme0n1p1",fstype="ext4",mount="/"} is 98.57 (above 95)  threshold=95, value=98.566
  warning   memory   memory.swap_usage        Swap usage is high: swap.used_percent is 50.44 (above 50)                                                        threshold=50, value=50.443

open incidents
  ID                     DOMAIN   SEVERITY  PEAK      OPEN FOR  ACTIVE
  memory-1797281513711   memory   warning   warning   3s        1
  storage-1797281513711  storage  critical  critical  3s        1

where the load is, as of the last round
  memory by cgroup (working set)
       2.4 GiB  self
  cpu by cgroup
    0.06 cores  self
  filesystems by use
       98.567%  /
        0.576%  /boot/efi
  disks by busy time
          0.3%  nvme0n1
            0%  sda
            0%  zram0
  pressure (some, avg10)
         3.29%  cpu
         0.39%  memory
         0.19%  io

not assessed
  SOURCE    STATE        SIGNALS  REASON
  limits    unsupported  1        not_present: fs.file-max is unlimited, so the file table has no fill level
  pressure  unsupported  4        undefined_by_kernel: the kernel documents full cpu pressure as undefined at the system level and prints zeros only for compatibility

observers
  NAME       RUNS  FINDINGS  FAULTS  EVALUATED  INSUFFICIENT  UNAVAILABLE  LAST    STATE
  threshold  6     2         0       241        5             5            226 us  active
  forecast   6     0         0       0          24            0            10 us   active
  anomaly    6     0         0       0          24            5            10 us   active

limits
  This is a bounded run of 6 rounds. Detectors that need a longer history report as insufficient, so a quiet report does not show that the host is healthy.
  It lists what the observers saw and where load sits. It is not a root-cause analysis: no model reasons over the findings yet.
```

- **Encabezado.** Las rondas, el intervalo y el tiempo desde la primera ronda hasta la última. Ese tiempo se redondea al segundo más cercano cuando es de un segundo o más, así que seis rondas separadas por un segundo muestran `5s`. La salida JSON tiene el tiempo exacto en `elapsed_millis`.
- **entorno, recolectores y modelos.** Lo que encontró la detección, cuántos recolectores están `healthy`, `degraded` y `unavailable`, con una línea por cada uno de los que no están sanos, y el paquete de modelos, como en [`status`](#status).
- **hallazgos activos al final.** Los hallazgos que se generaron y no se normalizaron cuando terminó la última ronda, los más severos primero, con los valores que llevan. No se lista un hallazgo que se generó y se normalizó durante la ejecución. Si no hay ninguno, dice `none`.
- **incidentes abiertos.** Los incidentes que están abiertos al final, con cuánto tiempo lleva abierto cada uno, como en `status`.
- **dónde está la carga.** Cinco rankings con hasta cinco entradas cada uno: memoria por cgroup (el working set), CPU por cgroup, sistemas de archivos por uso, discos por tiempo de ocupación y presión (`some`, `avg10`). Solo cuentan las series que actualizó la última ronda. Un ranking sin ninguna dice `none measured`, que es lo que da un recolector deshabilitado. Los cgroups son los que mide [`collectors.cgroup`](configuration.md#collectorscgroup). Por defecto eso es solo el cgroup del propio proceso, `self`, así que los dos rankings por cgroup tienen una entrada hasta que `paths` liste más.
- **no evaluados.** Las fuentes y señales que no están `available`, agrupadas por fuente, estado y motivo, con cuántas señales tiene cada grupo. Dice `every source is available` cuando no hay ninguna.
- **observadores.** La misma tabla que en `status`.
- **límites.** Lo que el informe no puede decir. Añade `The run was interrupted after <N> of <M> rounds.` en una parada anticipada, y `Rates need two rounds, so CPU, disk and network rates are missing.` cuando se ejecutaron menos de dos rondas.

Con `--format json`, la salida es un único objeto con `run`, `status`, `findings`, `hotspots` y `limits`. `run` tiene `requested_rounds`, `completed_rounds`, `interval`, `elapsed_millis` e `interrupted`. `status` es el informe de estado que escribiría el agente en memoria, con los campos de `sysora status --format json`. `findings` tiene los hallazgos activos al final, con los campos de un hallazgo en los [registros](observers.md#records), sin el encabezado ni el `resource`. `hotspots` tiene los cinco rankings, cada uno una lista de `subject`, `value` y `quantity`, que es `bytes`, `cores` o `percent`. `limits` tiene las frases del informe de texto.

```json
{"requested_rounds":6,"completed_rounds":6,"interval":"1s","elapsed_millis":4999,"interrupted":false}
```

### Parada anticipada {#stopping-early}

SIGINT y SIGTERM terminan la espera entre dos rondas. `diagnose` entonces imprime el informe de las rondas que se ejecutaron, con `interrupted after <N> of <M> rounds` en el encabezado y `"interrupted": true` en el JSON, y sale con 130. Siempre se ejecuta al menos una ronda.

### Códigos de salida {#exit-codes}

`diagnose` sale con 0 cuando la ejecución se completa, sea lo que sea que encuentre: los hallazgos no cambian el código de salida. Sale con 130 cuando se detuvo antes de tiempo, con 1 cuando la configuración es inválida o no se puede construir el agente a partir de ella, y con 2 por un error de uso.

### Lo que no hace {#what-it-does-not-do-3}

- No encuentra una causa raíz. Ningún modelo razona todavía sobre los hallazgos, y el informe lo dice.
- No demuestra que un host esté sano. Unas pocas rondas son demasiado cortas para los detectores que necesitan historial, que reportan `INSUFFICIENT`, y un informe silencioso solo dice que los observadores no vieron nada en ese tiempo.
- No escribe registros, ni archivo de estado ni trace, y no lee el archivo de estado de un agente en ejecución.

## `run` {#run}

```console
$ sysora run --config /etc/sysora/sysora.toml
```

Ejecuta el agente: recolecta, observa, publica, escribe el archivo de estado y espera la siguiente ronda. Se detiene con SIGINT o SIGTERM. Al salir, hace flush de los sinks, escribe un estado final con `running` en false y sale con 0. Una configuración inválida, o un sink que no se puede abrir, lo detiene antes de la primera ronda con salida 1.

Los registros van a stdout, o a los sinks de `[[sinks]]`. Los logs van a stderr. Un inicio se ve así en el formato `text`:

```text
2026-12-11T16:07:40.073266Z  INFO no model pack found, running with the statistical observers only dir=/usr/share/sysora/models
2026-12-11T16:07:40.073520Z  INFO the agent started version="0.1.0-dev" interval=10s environment=bare metal host observers=3 sinks=1
```

Con `format = "json"`, cada log es un objeto con `timestamp`, `level` y `fields`, y el mensaje está en `fields.message`. `observers` cuenta los observadores del pipeline: 3 con las reglas por defecto y ningún modelo cargado, que son umbral, previsión y anomalía. El detector de cambio, una vez que tiene una regla, cada modelo cargado y cada observador que añade un programa que incorpora el agente también cuentan, y un detector deshabilitado o sin reglas no cuenta. Una ronda que tarda más que el intervalo se registra en el log, y las rondas perdidas se omiten en lugar de ejecutarse en ráfaga.

## `snapshot` {#snapshot}

```console
$ sysora snapshot [--wait <DURATION>] [--format text|json] [--match <PREFIX>]
```

Recolecta las métricas dos veces, separadas por `--wait`, e imprime la segunda ronda. La primera ronda solo inicializa los contadores, así que la segunda tiene las tasas y los porcentajes que necesitan dos lecturas. No inicia un agente ni escribe un archivo de estado. Usa los `[paths]` y `[collectors]` de la configuración, así que también muestra lo que un contenedor o un host restringido le daría al agente.

| Opción | Por defecto | Significado |
| --- | --- | --- |
| `--wait <DURATION>` | `1s` | Tiempo entre las dos rondas, como `500ms` o `5s`. |
| `--format <FORMAT>` | `text` | `text` o `json`. |
| `--match <PREFIX>` | ninguno | Conserva solo las métricas cuyo nombre empieza con el prefijo. Un prefijo que no coincide con nada no imprime nada y sale con 0. |

El formato de texto imprime una serie por línea, ordenada por nombre y etiquetas, con el valor y su unidad. Los valores de aquí son ejemplos.

```console
$ sysora snapshot --match mem
mem.available_bytes  9.2 GiB
mem.total_bytes      15.6 GiB
mem.used_percent     41.026 %
$ sysora snapshot --match fs.
fs.avail_bytes{device="/dev/vda1",fstype="ext4",mount="/"}   41.3 GiB
fs.size_bytes{device="/dev/vda1",fstype="ext4",mount="/"}    78.7 GiB
fs.used_percent{device="/dev/vda1",fstype="ext4",mount="/"}  47.5 %
```

El formato json imprime un objeto por línea, con el nombre de la métrica, su unidad y tipo, las etiquetas, el valor y la hora en milisegundos Unix:

```json
{"metric":"load.1m","unit":"count","kind":"gauge","labels":{},"value":0.42,"at":1760000000000}
```

Un recolector que falla se reporta en stderr como `collector <name> failed: <reason>`. Un recolector cuya fuente de datos no existe queda en silencio aquí, y `sysora doctor` lo lista. Los nombres de las métricas están en [Observabilidad](observability.md#what-the-v01-agent-collects).

## `status` {#status}

```console
$ sysora status [--format text|json]
```

Lee el archivo de estado escrito por un agente en ejecución, en `status.path`, y lo imprime. Un agente escribe el archivo solo cuando `[status] enabled` es `true`, que es el valor por defecto. Con `--format json`, imprime el informe completo como JSON, que incluye `pid`, el id de proceso del agente que escribió el archivo. [`stop`](#agent-stop-and-stop) lo usa para encontrar el agente. El formato de texto no lo muestra, y un archivo escrito por una versión anterior no lo tiene. El comando sale con 1 cuando el archivo falta o no se puede leer, con un mensaje como `error: cannot read /run/sysora/status.json: No such file or directory (os error 2)`, y cuando no es un archivo de estado válido, con `error: <path> is not a valid status file: <cause>`.

### Cómo leer el estado {#reading-the-status}

Los valores de aquí son ejemplos.

```text
sysora 0.1.0-dev, running, updated 4s ago
rounds       412 every 10s (last: 134 samples, 6.358 ms, 0 findings)
environment  aws virtual machine, kubernetes pod sysora-agent-x7k2p in namespace sysora on node ip-10-0-3-17 (containerd)
models       no pack at /usr/share/sysora/models
sinks        stdout ok
recorder     412 rounds, 904.5 KiB written to /var/lib/sysora/trace.jsonl
store        134 series, 0 samples rejected

collectors
  NAME        STATE    RUNS  FAILURES  SAMPLES  LAST      ERROR
  memory      healthy  412   0         6        234 us
  vmstat      healthy  412   0         5        462 us
  pressure    healthy  412   0         18       129 us
  load        healthy  412   0         4        50 us
  uptime      healthy  412   0         1        16 us
  cpu         healthy  412   0         9        148 us
  filesystem  healthy  412   0         14       1.775 ms
  disk        healthy  412   0         22       810 us
  network     healthy  412   0         18       590 us
  tcp         healthy  412   0         5        125 us
  limits      healthy  412   0         4        84 us
  cgroup      healthy  412   0         14       386 us
  process     healthy  412   0         4        178 us

capabilities
  SOURCE    SIGNAL                                   STATE        FOR  REASON
  pressure  pressure.full_avg10{resource="cpu"}     unsupported  1h   undefined_by_kernel: the kernel documents full cpu pressure as undefined at the system level and prints zeros only for compatibility

observers
  NAME       RUNS  FINDINGS  FAULTS  EVALUATED  INSUFFICIENT  UNAVAILABLE  LAST    STATE
  threshold  412   0         0       19364      0             0            587 us  active
  forecast   412   0         0       1236       2472          0            46 us   active
  anomaly    412   0         0       9888       2472          0            43 us   active

open incidents
  none
```

- **Encabezado.** La versión y el estado. `running` significa que el archivo tiene menos de tres intervalos de antigüedad. `stale` significa que el agente no escribe desde hace más tiempo, y `stopped` significa que escribió un estado final al salir.
- **rondas.** Cuántas rondas se han ejecutado, el intervalo y lo que produjo la última ronda: muestras, cuánto tardó y hallazgos.
- **entorno.** Lo que encontró la detección, sin conexión. Consulta [deployment.md](deployment.md#cloud-notes).
- **modelos.** `disabled`, `no pack at <dir>`, `invalid pack at <dir>: <error>` o `N loaded, M rejected, X of Y in use`, seguido de una línea `rejected <id>: <reason>` por cada modelo rechazado.
- **sinks.** Cada sink y si su última entrega funcionó, `ok` o `failing`.
- **grabador.** Solo cuando `recorder.enabled` es true: las rondas escritas, los bytes y la ruta del trace, con `failing` y el número de errores cuando no puede escribir. Consulta [Grabación y replay](recording.md).
- **store.** Las series que se conservan y las muestras rechazadas por el límite de series, un valor no finito o una marca de tiempo fuera de orden.
- **recolectores.** `healthy`, `degraded` (falla y se omite durante un número creciente de rondas, hasta 32) o `unavailable` (la fuente de datos falta o no se puede leer, y el recolector nunca ha funcionado), con el número de ejecuciones y de fallos, las muestras de la última ejecución, cuánto tardó y el último error.
- **capacidades.** Cada fuente o señal que no está `available`, con su estado (`degraded`, `unsupported`, `denied`, `disabled` o `stuck`), cuánto tiempo lleva así y el código del motivo con su detalle. Dice `every source is available` cuando no hay nada que listar. Un recolector que la configuración deja fuera está `disabled`. El informe JSON tiene el registro de capacidades completo.
- **observadores.** Las rondas ejecutadas y los hallazgos producidos por observador, y si está `active` o `disabled` tras fallos repetidos. `EVALUATED`, `INSUFFICIENT` y `UNAVAILABLE` cuentan las evaluaciones de series de cada resultado: una serie con muy poco historial, o con datos desactualizados, se cuenta y su hallazgo se mantiene, no se normaliza. Un modelo aparece como `model:<id>`.
- **incidentes abiertos.** Cada incidente abierto con su dominio, su severidad actual y la máxima, cuánto tiempo lleva abierto y cuántos de sus hallazgos siguen activos.

## `health` {#health}

```console
$ sysora health
```

Un probe para contenedores y Kubernetes. Cuando el archivo de estado tiene menos de tres intervalos de antigüedad y el agente está en ejecución, no imprime nada y sale con 0. En caso contrario, imprime una línea en stderr y sale con 1. No abre ningún puerto ni hace ninguna llamada de red.

```text
unhealthy: the status file was last updated 2m ago
```

| Motivo | Mensaje |
| --- | --- |
| no se puede leer el archivo | `unhealthy: cannot read <path>: <cause>` |
| el archivo no es un archivo de estado válido | `unhealthy: <path> is not a valid status file: <cause>` |
| el archivo está desactualizado | `unhealthy: the status file was last updated <age> ago` |
| el agente se ha detenido | `unhealthy: the agent has stopped` |
| el archivo de estado está deshabilitado | `unhealthy: the status file is disabled in the configuration, so health cannot be known` |

El probe tiene que leer el mismo `status.path` y la misma configuración que el agente. [deployment.md](deployment.md#health-probes) lo muestra en un host con systemd, en Docker y en Kubernetes.

## `doctor` {#doctor}

```console
$ sysora doctor
```

Comprueba la configuración, detecta el entorno, ejecuta cada recolector una vez y examina el paquete de modelos, el archivo de estado y los sinks. Sale con 1 cuando falla una comprobación, y con 0 en caso contrario, así que los avisos no lo hacen fallar. No hace ninguna llamada de red.

### Cómo leer el informe {#reading-the-report-1}

Los valores de aquí son ejemplos.

```text
[info] configuration         built-in defaults, no file found, `sysora init` creates one
[ ok ] environment           aws virtual machine
[ ok ] collector memory      6 samples
[ ok ] collector vmstat      1 samples
[ ok ] collector pressure    18 samples
[ ok ] collector load        4 samples
[ ok ] collector uptime      1 samples
[ ok ] collector cpu         3 samples
[ ok ] collector filesystem  14 samples
[ ok ] collector disk        ready, rates start on the second round
[ ok ] collector network     2 samples
[ ok ] collector tcp         1 samples
[ ok ] collector limits      4 samples
[ ok ] collector cgroup      13 samples
[ ok ] collector process     3 samples
[info] models                no pack at /usr/share/sysora/models, the agent runs on its statistical observers only
[info] status                no status file at /run/sysora/status.json, the agent is not running
[info] sinks                 stdout

14 passed, 4 informational, 0 warnings, 0 failures
```

| Marcador | Significado |
| --- | --- |
| `[ ok ]` | La comprobación pasó. |
| `[info]` | Un dato, no un problema. Por ejemplo, un recolector cuya fuente de datos no existe aquí, como `cgroup` en un host sin cgroup v2, muestra su motivo como `info`. Lo mismo ocurre con un paquete de modelos ausente, como en una compilación desde el código fuente antes de `models install`: el agente pasa entonces a ejecutarse solo con sus observadores estadísticos. Lo mismo ocurre con la línea `configuration` cuando no existe ningún archivo de configuración: el agente pasa entonces a ejecutarse con sus valores por defecto integrados, y la línea apunta a [`sysora init`](#init). |
| `[warn]` | Algo que revisar: un recolector degradado, un modelo que rechazó el loader, un archivo de estado desactualizado o ilegible, ningún sink configurado. |
| `[FAIL]` | El agente no puede hacer su trabajo: ningún recolector tiene fuente de datos (normalmente `/proc` no está montado donde apunta `paths.proc`), o el paquete de modelos está presente, pero su manifiesto es inválido. |

Cuando se encontró un archivo de configuración, la primera línea es `[ ok ]` y lo nombra, como en `valid (/home/me/.config/sysora/sysora.toml)`. Un archivo que existe y es inválido hace fallar el comando antes del informe. Los recolectores se ejecutan una vez, así que las métricas de tasa todavía no tienen valor y `disk` lo dice. La línea `environment` es lo que encontró la detección. [deployment.md](deployment.md#cloud-notes) la explica para AWS, GCP y Azure.

## `config check` y `config show` {#config-check-and-config-show}

```console
$ sysora config check
configuration is valid (/etc/sysora/sysora.toml)
$ sysora config show
```

`config check` valida la configuración e indica de dónde viene: un archivo, o `built-in defaults`. Sale con 1 y el motivo cuando la configuración es inválida. `config show` imprime la configuración efectiva, el archivo combinado sobre los valores por defecto, como TOML. Pasa la salida de vuelta a `config check` y es válida. Consulta [Cómo se carga el archivo](configuration.md#how-the-file-is-loaded).

## `models list`, `models verify` y `models install` {#models-list-models-verify-and-models-install}

```console
$ sysora models list
$ sysora models verify
```

Estos dos leen el paquete de `models.dir`. [`models install`](#models-install) coloca un paquete allí.

`models list` carga el paquete dentro de `models.memory_budget_mb`, con `agent.interval`, como lo hace el agente, y muestra cada modelo con su nivel, dominio, número de parámetros, memoria y estado, `loaded` o `rejected: <reason>`, y después cuánto del presupuesto está en uso. Sale con 0 cuando falta el paquete, diciendo `no model pack at <dir>`, y cuando hay modelos rechazados. Sale con 1 cuando el propio manifiesto no se puede leer o es inválido.

Un modelo cuyo `interval_ms` no es `agent.interval` aparece como `rejected: it was trained on readings 1000 ms apart but the agent samples every 10000 ms`. `sysora doctor` y la tabla que imprime `models install` cargan el paquete de la misma manera.

`models verify` comprueba el digest SHA-256 de cada archivo de modelo contra el manifiesto, e imprime `ok <id>` o `rejected <id>: <reason>` para cada uno. No juzga el intervalo. Sale con 1 cuando se rechaza algún modelo, y cuando falta el paquete.

Los valores de aquí son los del paquete de [`models/sysora-trained`](../models/sysora-trained/README.md), tal como lo coloca `models install` en `/usr/share/sysora/models`.

```text
sysora-trained 0.1.0 (/usr/share/sysora/models)
ID           TIER  DOMAIN   PARAMETERS  MEMORY    STATE
nano-memory  nano  memory   9985        39.2 KiB  loaded
nano-cpu     nano  cpu      5377        21.2 KiB  loaded
nano-io      nano  storage  2113        8.5 KiB   loaded
69.0 KiB of 100.0 MiB in use
```

Una instalación desde npm o desde la imagen de contenedor incluye el paquete `sysora-trained` desde `0.1.0-alpha.3`, y los dos comandos muestran sus tres modelos. Un tarball de release lo incluye en `share/sysora/models` y un checkout del repositorio en `models/sysora-trained`, y hasta que [`models install`](#models-install) lo copie al directorio de modelos, los dos comandos informan de que no hay paquete. [observers.md](observers.md#the-model-pack) describe el formato y los motivos por los que se rechaza un modelo.

### `models install` {#models-install}

```console
$ sysora models install <DIR> [--force]
```

Verifica el paquete de modelos de `<DIR>` y lo copia a `models.dir`. Un paquete es un directorio con `manifest.toml` y los archivos de pesos que lista el manifiesto, consulta [el paquete de modelos](observers.md#the-model-pack).

| Opción | Significado |
| --- | --- |
| `<DIR>` | El directorio del paquete. Es obligatorio, y su ausencia es un error de uso. |
| `--force` | Reemplaza un `models.dir` que ya contiene archivos. El directorio antiguo se conserva como copia de seguridad. |

El comando funciona en este orden, y un paso que falla lo termina con salida 1 antes de que cambie `models.dir`:

1. **Verificar el paquete.** Comprueba el digest SHA-256 de cada archivo de modelo contra el manifiesto. Un paquete que no pasa la verificación no se instala. Un directorio sin `manifest.toml` no es un paquete.
2. **Comprobar el destino.** Se niega cuando `<DIR>` es el propio `models.dir`, cuando `models.dir` es un archivo y cuando `models.dir` contiene archivos y no se indicó `--force`. Un directorio vacío se rellena sin `--force`.
3. **Copiar.** Copia `manifest.toml` y los archivos que lista el manifiesto, y nada más de `<DIR>`, a un directorio de staging junto a `models.dir`, llamado `.<name>.installing-<pid>`. Crea el directorio padre cuando falta. Los archivos reciben el modo 0644 y el directorio 0755, sea cual sea el modo del origen, y cada archivo se sincroniza.
4. **Verificar la copia.** Vuelve a comprobar los digests, en la copia.
5. **Colocarlo en su lugar.** Renombra el directorio de staging a `models.dir`. Con `--force` sobre un directorio que contiene archivos, primero renombra el directorio antiguo a `<models.dir>.bak-YYYYMMDD-HHMMSS`, en UTC, como hace `init` con un archivo.

Después imprime el paquete y los modelos con el formato de `models list`. El paquete de este ejemplo es el paquete de prueba del repositorio, `ml/tests/fixtures/pack`, que tiene pesos sintéticos:

```console
$ sysora models install /home/me/pack --config /home/me/sysora.toml
Installed contract-fixture 0.0.1 (1 model) in /home/me/models
ID             TIER  DOMAIN  PARAMETERS  MEMORY  STATE
nano-contract  nano  memory  78          624 B   loaded
624 B of 100.0 MiB in use
$ sysora models verify --config /home/me/sysora.toml
ok       nano-contract
```

Cuando `--force` reemplazó un directorio, una línea `Kept the previous pack as /home/me/models.bak-20261214-212615` sigue a la primera línea. Cuando `models.enabled` es `false`, la línea `models.enabled is false, so the agent does not load this pack` viene después.

Los errores nombran la causa:

```console
$ sysora models install /home/me/pack --config /home/me/sysora.toml
error: /home/me/models already holds files, pass --force to replace them (a backup is kept)
$ sysora models install /home/me/damaged --config /home/me/sysora.toml
error: the pack does not verify, so nothing was installed: nano-contract: the digest does not match: expected b661cba2a3413a4b530420f16e0f633efccea231df939a0c97ea01366273cf66, found 7dc60f0dd26b8aa2db2698277d8ec2d2e7dee5675ad9429498a016d1054e0a1f
```

**Casos límite.**

- La instalación verifica el paquete y no lo carga. Un modelo que rechaza el loader, por ejemplo porque no cabe en `models.memory_budget_mb`, se instala igualmente, y la tabla muestra `rejected: <reason>` para él.
- Un directorio en el que el usuario no puede escribir termina con `error: cannot write in <dir>, run the command as a user who can or set models.dir to a directory you own: <cause>`.
- Un origen sin manifiesto termina con `error: cannot open the model pack: cannot read <DIR>/manifest.toml: No such file or directory (os error 2)`.
- El agente lee el paquete una vez, cuando arranca. Reinícialo para usar el nuevo paquete, consulta [Instalar un paquete de modelos](deployment.md#installing-a-model-pack).

**Lo que no hace.** No muestra quién creó un paquete. Los digests están en el manifiesto del propio paquete, así que un paquete cuyos archivos y manifiesto se cambiaron ambos aún pasa la verificación. La comprobación encuentra una copia dañada, y nada está firmado. No descarga nada: un paquete viene de un directorio que tú proporcionas, y `models pull` no existe. No reinicia el agente.

## `replay` y `trace` {#replay-and-trace}

```console
$ sysora replay TRACE [--format text|json]
$ sysora trace TRACE [--format text|json]
```

`replay` ejecuta los observadores configurados sobre un trace escrito por el [grabador](recording.md) e imprime los hallazgos y los eventos de incidente que producen. Con `--format json`, los registros van a stdout como las líneas JSON que escribe un sink, y el resumen de rondas, hallazgos, eventos de incidente e interrupciones de series va a stderr, de modo que la salida se pueda canalizar y comparar. El replay usa el intervalo, el recurso y el identificador de arranque almacenados en el trace. No ejecuta ningún recolector ni lee ningún archivo de métricas. Aun así detecta el entorno a partir de unos pocos archivos locales y variables de entorno, lo que no cambia su salida, y carga el paquete de modelos de `models.dir` cuando los modelos están habilitados. No escribe en los sinks configurados, en el archivo de estado ni en un trace. Usa `--config` para reproducir el mismo trace con otras reglas u otro paquete de modelos.

`trace` imprime el encabezado de un trace y cuenta sus rondas, series, valores e interrupciones. Con `--format json`, imprime lo mismo como un único objeto JSON.

Ambos salen con 1 y `error: <message>`. El mensaje nombra el archivo solo cuando no se puede leer, como en `cannot read <path>: <cause>`. Un registro dañado, un segundo encabezado y una referencia a una serie que el trace nunca declaró se reportan con su número de línea, como en `line 3 is not a valid trace line: <cause>`. Un trace vacío, una primera línea que no es un encabezado y un esquema que esta compilación no lee se reportan sin el nombre del archivo ni la línea. Una última línea cortada, que es lo que deja un crash, no es un error: se usan las rondas anteriores y la salida lo dice.

## `completions` {#completions}

```console
$ sysora completions SHELL
```

Imprime en stdout el script de autocompletado de un shell. `SHELL` es `bash`, `elvish`, `fish`, `powershell` o `zsh`. El script se genera a partir del mismo árbol de comandos que `--help`, así que ofrece todos los comandos, subcomandos y opciones que tiene el binario, los valores de las opciones que toman un conjunto fijo (`--format`, `--sink`, `--log-level`), los shells del propio `completions`, y nombres de archivos o directorios donde un argumento es una ruta. No lee la configuración y no escribe nada.

Coloca la salida donde el shell busca los autocompletados y luego abre un nuevo shell:

| Shell | Dónde buscan las configuraciones habituales |
| --- | --- |
| `bash` | `~/.local/share/bash-completion/completions/sysora`, o `source <(sysora completions bash)` en `~/.bashrc` |
| `zsh` | un archivo llamado `_sysora` en un directorio de `$fpath`, antes de que se ejecute `compinit` |
| `fish` | `~/.config/fish/completions/sysora.fish` |

```console
$ mkdir -p ~/.local/share/bash-completion/completions
$ sysora completions bash > ~/.local/share/bash-completion/completions/sysora
```

Un `SHELL` desconocido o ausente es un error de uso y sale con 2, con la lista de shells en stderr en el caso de uno desconocido. Un pipe cerrado, como en `sysora completions bash | head`, sale con 0.

**Verify.** El script de bash se cargó con source en bash 5.2 y su función completó nombres de comandos, subcomandos (`agent s` da `start` y `stop`) y los valores de `--format` y `--sink`. Las pruebas repiten eso en cada ejecución cuando `bash` está instalado. No se ejecutó ningún otro shell: zsh, fish, elvish y PowerShell no estaban disponibles, así que esos cuatro scripts son salida de `clap_complete` que nadie comprobó aquí, y las ubicaciones de la tabla son las habituales, tampoco comprobadas.

## `version` {#version}

```console
$ sysora version
sysora 0.1.0-alpha.3 (x86_64-linux)
```

Imprime la versión y el destino de compilación. `sysora --version` imprime solo la versión. `version` no lee la configuración.
