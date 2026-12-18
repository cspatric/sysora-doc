# sysora-cli {#sysora-cli}

La línea de comandos `sysora`. Es una capa fina sobre [`sysora-agent`](../agent): la mayoría de los comandos cargan una configuración, llaman a la biblioteca e imprimen el resultado, así que todo lo que hacen también se puede hacer desde Rust. La configuración guiada, `init`, dibuja sus preguntas con [`sysora-prompt`](../prompt).

```rust
use sysora_cli::{Cli, Command, ConfigCommand};
use clap::Parser;

let cli = Cli::try_parse_from(["sysora", "--config", "/etc/sysora/sysora.toml", "config", "check"])?;
assert!(matches!(cli.command, Command::Config { command: ConfigCommand::Check }));
# Ok::<(), clap::Error>(())
```

| Comando | Qué hace |
| --- | --- |
| `init` | Crea un archivo de configuración con una configuración guiada o, con `--non-interactive`, a partir de los valores por defecto y de las opciones. Pregunta solo por los ajustes que el agente lee hoy y no carga la configuración actual. |
| `agent start` | Inicia el agente en segundo plano, con su salida en un archivo de log en el directorio de estado, y espera hasta que reporte su estado. Necesita `[status] enabled = true`. |
| `agent stop`, `stop` | Pide al agente que se detenga con SIGTERM y espera hasta que lo haga. El agente se encuentra por el id del proceso que hay en el archivo de estado, y a un proceso que no es el agente nunca se le envía una señal. `stop` es el nombre corto de `agent stop`. Necesita `[status] enabled = true`. |
| `run` | Ejecuta el agente hasta SIGINT o SIGTERM. Los registros van a los sinks configurados, los logs van a stderr. |
| `snapshot` | Recolecta dos veces e imprime lo que ven los recolectores en este momento, como texto o líneas JSON. |
| `status` | Imprime el archivo de estado que mantiene al día un agente en ejecución. |
| `incidents` | Lista los incidentes que abrió el agente, a partir de los archivos de registros de sus sinks de archivo y del archivo de estado, o muestra uno en detalle, con sus miembros, su línea de tiempo y sus evidencias. |
| `diagnose` | Ejecuta una comprobación corta, acotada y de solo lectura: un agente en memoria ejecuta unas pocas rondas y el comando imprime lo que encontraron los observadores. No escribe nada. |
| `health` | Sale con 0 cuando el agente está en ejecución y su estado está al día. Pensado para probes de contenedor y de Kubernetes, no abre ningún puerto. |
| `doctor` | Comprueba la configuración, el entorno, cada recolector, el paquete de modelos y el archivo de estado. Sin archivo de configuración, dice que se aplican los valores por defecto integrados y remite a `init`. |
| `config check`, `config show` | Valida la configuración, o imprime la configuración efectiva como TOML. |
| `models list`, `models verify` | Inspecciona el paquete de modelos instalado y verifica el digest de cada archivo de modelo. |
| `models install` | Verifica un paquete de modelos en un directorio y lo copia al directorio de modelos, conservando una copia de seguridad del paquete que reemplaza. |
| `replay` | Ejecuta de nuevo el análisis sobre un trace que escribió el grabador, e imprime los hallazgos y los eventos de incidente que produce. |
| `trace` | Resume un trace: su cabecera y el número de rondas, series, valores e interrupciones. |
| `completions` | Imprime el script de autocompletado de un shell. |
| `version` | Imprime la versión y la plataforma. |

`--config <PATH>`, o la variable de entorno `SYSORA_CONFIG`, selecciona el archivo de configuración. Sin ninguna de las dos, se usa el primero que exista de estos archivos: el archivo del usuario, `$XDG_CONFIG_HOME/sysora/sysora.toml` o `~/.config/sysora/sysora.toml` (root nunca lo lee), y después `/etc/sysora/sysora.toml`. Si no existe ninguno, se aplican los valores por defecto integrados. Cuando `models.dir` se deja en su valor por defecto y ese directorio no existe, todos los comandos usan `share/sysora/models` bajo el prefijo de su propio ejecutable si ese directorio contiene un `manifest.toml`, que es donde un paquete de npm pone su paquete de modelos ([ADR 0021](../../docs/adr/0021-model-pack-next-to-the-binary.md)). Una ruta que se indica pero no se puede leer ni interpretar es un error, nunca se sustituye en silencio por los valores por defecto, y un archivo que la búsqueda encuentra y que no es válido también es un error: la búsqueda no sigue con el siguiente archivo.

`sysora` sin argumentos imprime la ayuda y sale con 2, salvo en una primera ejecución: con la entrada y la salida estándar en terminales, `SYSORA_CONFIG` sin definir y ningún archivo de configuración en ninguno de los lugares de la búsqueda, abre un menú que ofrece la configuración, una comprobación del host y la lista de comandos. Esc o Ctrl-C salen de él.

Los códigos de salida son `0` para éxito, `1` para una comprobación fallida, un agente en mal estado o un error, `2` para un error de uso y `130` cuando se cancelaron la configuración de `init` o el menú, con Esc, Ctrl-C, SIGINT, SIGTERM o SIGHUP, sin que se escriba nada. `diagnose` también sale con `130` cuando SIGINT o SIGTERM lo detienen antes de tiempo, después de haber impreso el informe de las rondas que se ejecutaron. Una tubería cerrada, como en `sysora incidents --format json | head`, no es un error y sale con 0.

La [referencia de comandos](../../docs/cli.md) describe cada comando, sus opciones y su salida. [`init`](../../docs/cli.md#init) cubre además el archivo que escribe, y [`agent stop` y `stop`](../../docs/cli.md#agent-stop-and-stop) cubre cómo se encuentra el agente.

## Salida {#output}

- Los resultados de los comandos van a stdout. Los diagnósticos y los errores van a stderr, con el prefijo `error:`.
- `snapshot`, `status`, `incidents`, `diagnose`, `replay` y `trace` aceptan `--format json` e imprimen una salida legible por máquina. `snapshot` imprime un objeto por muestra y `replay` los registros de un sink como líneas JSON, con su resumen en stderr. `status`, `diagnose` y `trace` imprimen un objeto, e `incidents` imprime un array de incidentes, o un objeto cuando se le da un id.
- `run` escribe registros como líneas JSON en los sinks configurados y logs en stderr, en el formato elegido por `[logging]`.
