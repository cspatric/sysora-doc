# Configuración {#configuration}

El agente lee un único archivo TOML, `sysora.toml`. Cada clave de esta página la lee el agente en la v0.1, y cada valor por defecto y cada límite proceden del código. Los motivos del formato están en el [ADR 0009](adr/0009-toml-configuration.md).

## Cómo se carga el archivo {#how-the-file-is-loaded}

- `sysora --config <PATH>` o la variable de entorno `SYSORA_CONFIG` indica el archivo. Si no hay ninguna de las dos, se usa el primero que exista de estos archivos: el archivo de usuario, `$XDG_CONFIG_HOME/sysora/sysora.toml` o, cuando esa variable no está definida con una ruta absoluta, `~/.config/sysora/sysora.toml`, y después `/etc/sysora/sysora.toml`. Root nunca lee el archivo de usuario. Cuando no existe ninguno, se aplican los valores por defecto integrados. Una ruta explícita que no se puede leer o interpretar es un error. Lo mismo ocurre con un archivo no válido que encuentra la búsqueda, y la búsqueda no pasa al archivo siguiente. El archivo de usuario no forma parte de `0.1.0-alpha.1`, donde solo se busca `/etc/sysora/sysora.toml`. [`sysora init`](cli.md#init) escribe el archivo.
- Cada clave tiene un valor por defecto, salvo las que las tablas marcan como obligatorias: el `kind` de un sink, el `path` de un sink de archivo y las claves de identidad y de condición de una regla personalizada, que se enumeran en [Escribir reglas personalizadas](#writing-custom-rules). Un archivo vacío, o la ausencia de archivo, da la configuración por defecto. Escribe solo lo que cambies.
- Una clave desconocida es un error en todos los niveles. Una tabla o clave mal escrita hace que el agente se detenga con un mensaje que nombra la clave, su posición y las opciones válidas:

```text
error: invalid configuration: TOML parse error at line 1, column 2
  |
1 | [agnet]
  |  ^^^^^
unknown field `agnet`, expected one of `agent`, `paths`, `store`, `collectors`, `observers`, `models`, `sinks`, `status`, `recorder`, `logging`
```

- El agente valida toda la configuración antes de iniciar: se rechazan un intervalo inferior a 1 segundo, un `store.stale_after` inferior a tres intervalos, `store.max_series = 0`, un sink de archivo con la ruta vacía o con `max_bytes` en cero, una ruta de estado vacía mientras el archivo de estado está activado, una ruta del grabador vacía o un `max_bytes` del grabador en cero mientras el grabador está activado, un presupuesto de memoria en cero mientras los modelos están activados, un nivel de log desconocido y cualquier regla de observador no válida.
- Las duraciones son cadenas como `"500ms"`, `"10s"`, `"1m 30s"` o `"2h"`. Las unidades son `ns`, `us`, `ms`, `s`, `m`, `h`, `d` y `w`, los números son enteros y un número suelto se rechaza. La misma forma la usa `--wait` en la línea de comandos.
- Una lista que defines reemplaza la lista integrada. Esto vale para `collectors.enabled`, para las listas de filtros de cada recolector y para `sinks`. Las reglas son la excepción: las reglas personalizadas se suman a las reglas por defecto, como se describe en [Escribir reglas personalizadas](#writing-custom-rules).
- El archivo se lee una sola vez, al iniciar. Cámbialo y reinicia el agente. Recargar con SIGHUP es Conceptual: el agente solo maneja SIGINT y SIGTERM, así que SIGHUP lo termina de inmediato, como cualquier señal sin manejador, y el archivo de estado sigue con `running` en true. La unit de systemd no tiene `ExecReload`.

`sysora config check` valida un archivo y termina con el código de salida 1 cuando no es válido. `sysora config show` imprime la configuración efectiva, el archivo combinado sobre los valores por defecto, como TOML. Ambos se describen en [cli.md](cli.md).

| Tabla | Qué controla |
| --- | --- |
| [`agent`](#agent) | el intervalo entre rondas |
| [`paths`](#paths) | dónde están `/proc`, `/sys` y la raíz del host, para los contenedores que observan su nodo |
| [`store`](#store) | el historial que se guarda por serie, el límite de series y cuándo se descartan las series inactivas |
| [`collectors`](#collectors) | qué recolectores se ejecutan y sus filtros |
| [`observers`](#observers) | secciones de detectores, reglas por defecto, reglas personalizadas y agrupación de incidentes |
| [`models`](#models) | si se carga el paquete de modelos instalado, dónde está y el presupuesto de memoria |
| [`sinks`](#sinks) | adónde van los registros |
| [`status`](#status) | el archivo de estado que usan `sysora status`, `sysora health`, `sysora agent start` y `sysora stop` |
| [`recorder`](#recorder) | el trace de la entrada de cada ronda, para el replay |
| [`logging`](#logging) | el nivel y el formato de los logs del propio agente |

## Lo que el archivo no controla {#what-the-file-does-not-control}

El agente de la v0.1 lee interfaces del kernel y escribe sus propios archivos. La única excepción opcional son los [nombres de contenedores](#collectorscgroupnames), que envían una petición de lectura al socket del runtime de contenedores. El agente no ejecuta ningún comando, no reinicia ningún servicio y no cambia nada en el host, así que el archivo no tiene ningún ajuste de privilegios, autonomía ni remediación. `agent.mode`, `[remediation]`, `[privacy]` y `[reasoner]` se rechazan como claves desconocidas, porque nada actuaría sobre ellas. No existe ninguna opción `sudo`, y el agente no necesita un usuario con privilegios para hacer lo que hace hoy.

El diseño para actuar sobre el host es una propuesta que mantiene los permisos fuera de este archivo. [Seguridad](security.md#executor-controls) describe un ejecutor separado, con mínimo privilegio y una política que no depende de ningún modelo. El [ADR 0014](adr/0014-reasoning-separate-from-execution.md) empieza con el catálogo de acciones vacío, y una acción solo entra en él con una prueba, una revisión y una política. El [ADR 0018](adr/0018-operator-authority-in-a-policy-file.md) propone dónde escribiría un operador esa política: un archivo separado que solo root puede escribir, sin ninguna opción `sudo` en él. Nada de esto existe todavía. Los niveles de L0 observar a L4 ejecutar se definen en [Seguridad](security.md#autonomy-levels), y el agente se queda en L0 y L1.

La configuración por defecto completa, tal como la imprime `sysora config show`, es:

```toml
[agent]
interval = "10s"

[paths]
root = "/"
proc = "/proc"
sys = "/sys"

[store]
capacity_per_series = 360
max_series = 4096
stale_after = "10m"

[collectors]
enabled = [
    "memory",
    "vmstat",
    "pressure",
    "load",
    "uptime",
    "cpu",
    "filesystem",
    "disk",
    "network",
    "tcp",
    "limits",
    "cgroup",
    "process",
]

[collectors.filesystem]
mounts_file = "self/mounts"
include_fstypes = [
    "ext2",
    "ext3",
    "ext4",
    "xfs",
    "btrfs",
    "zfs",
    "f2fs",
    "vfat",
    "exfat",
    "ntfs",
    "ntfs3",
    "nfs",
    "nfs4",
    "cifs",
    "fuseblk",
    "virtiofs",
    "overlay",
]
exclude_mount_prefixes = [
    "/proc",
    "/sys",
    "/dev",
    "/run/containerd",
    "/run/docker",
    "/var/lib/docker",
    "/var/lib/containerd",
    "/var/lib/kubelet/pods",
    "/var/lib/kubelet/plugins",
    "/tmp/containerd-mount*",
]
max_mounts = 64
probe_deadline = "1s"

[collectors.disk]
include_partitions = false
exclude_prefixes = [
    "loop",
    "ram",
    "fd",
    "sr",
]
max_devices = 32

[collectors.network]
exclude_names = ["lo"]
exclude_prefixes = [
    "veth",
    "docker",
    "br-",
    "cni",
    "flannel",
    "cali",
    "cilium",
    "lxc",
    "virbr",
    "tunl",
    "kube-",
    "weave",
    "vxlan",
    "nodelocaldns",
]
max_interfaces = 32

[collectors.cgroup]
include_self = true
paths = []
max_cgroups = 16

[collectors.cgroup.names]
enabled = false
socket = "/var/run/docker.sock"
timeout = "500ms"
retry = "30s"

[observers.threshold]
enabled = true
defaults = true
disable = []
rules = []

[observers.forecast]
enabled = true
defaults = true
disable = []
rules = []

[observers.anomaly]
enabled = true
defaults = true
disable = []
rules = []

[observers.shift]
enabled = true
defaults = true
disable = []
rules = []

[observers.incidents]
cooldown = "2m"
min_severity = "warning"
max_members = 64

[models]
enabled = true
dir = "/usr/share/sysora/models"
memory_budget_mb = 100

[[sinks]]
kind = "stdout"

[status]
enabled = true
path = "/run/sysora/status.json"

[recorder]
enabled = false
path = "/var/lib/sysora/trace.jsonl"
max_bytes = 67108864
keep = 3

[logging]
level = "info"
format = "text"
```

## `agent` {#agent}

| Clave | Tipo | Por defecto | Significado |
| --- | --- | --- | --- |
| `interval` | duración | `"10s"` | Tiempo entre rondas. Como mínimo `"1s"`. La histéresis cuenta rondas, así que un intervalo mayor retrasa la generación y el cierre en tiempo de reloj. `store.stale_after` debe ser al menos tres veces este valor, y `sysora health` considera desactualizado el archivo de estado tras tres intervalos. |

## `paths` {#paths}

Los recolectores y la detección de entorno leen cada archivo a través de estas tres rutas, y nunca a través de una ruta fija en el código. En un host normal, déjalas como están. Un contenedor que observa su nodo apunta estas rutas a los mounts del nodo, como en [Observar un nodo desde un contenedor](#observing-a-node-from-a-container).

| Clave | Tipo | Por defecto | Significado |
| --- | --- | --- | --- |
| `root` | ruta | `"/"` | Prefijo de las rutas absolutas del host: los puntos de montaje que el recolector de sistema de archivos mide con `statvfs` y los archivos marcadores, como `/.dockerenv`, que busca la detección de entorno. |
| `proc` | ruta | `"/proc"` | Dónde está procfs. Los recolectores leen aquí `meminfo`, `stat`, `diskstats`, `net/dev` y los demás archivos. La detección de entorno lee aquí `cpuinfo`, el texto del cgroup y el nombre del host. |
| `sys` | ruta | `"/sys"` | Dónde está sysfs. Los recolectores leen aquí `block`, `class/net` y la jerarquía de cgroup v2 en `fs/cgroup`. La detección de entorno lee aquí los archivos DMI en `class/dmi/id`. |

## `store` {#store}

El almacén guarda los puntos recientes de cada serie en buffers circulares acotados. Los observadores leen de él sus ventanas.

| Clave | Tipo | Por defecto | Significado |
| --- | --- | --- | --- |
| `capacity_per_series` | entero, al menos 1 | `360` | Puntos que se guardan por serie. Con el intervalo por defecto de 10 segundos, 360 puntos equivalen a una hora. Una regla de cambio necesita `baseline + recent` puntos, y un modelo necesita `window` puntos por feature, así que esas reglas se quedan en silencio si este valor es menor. |
| `max_series` | entero, mayor que 0 | `4096` | Series que se guardan. Una muestra de una serie nueva por encima del límite se rechaza y se cuenta en `agent.samples_rejected_total`. |
| `stale_after` | duración | `"10m"` | Una serie sin ningún punto nuevo durante este tiempo se descarta. Un hallazgo sobre una serie que deja de reportar se cierra con el resumen "stopped reporting" cuando la serie sale del almacén. Al menos tres veces `agent.interval`. |

Con los valores por defecto, los puntos de todas las series ocupan como máximo 360 × 4096 × 16 bytes, unos 22,5 MiB, porque un punto ocupa 16 bytes. Es un límite superior calculado a partir del tipo, no una medición de la memoria residente del agente.

## `collectors` {#collectors}

`enabled` enumera los recolectores que se ejecutan. Cada recolector aísla sus propios fallos: uno que falla se omite durante algunas rondas con una espera creciente, de hasta 32 rondas, y los demás siguen funcionando. Un recolector cuya fuente de datos no existe en el host o no se puede leer, y que nunca ha funcionado, se declara no disponible en lugar de fallar. Un recolector que no está en la lista no se ejecuta y se declara `disabled` en el registro de capacidades, con el motivo `disabled_by_configuration`.

| Clave | Tipo | Por defecto | Significado |
| --- | --- | --- | --- |
| `enabled` | array de cadenas | los 13 recolectores | Los recolectores que se ejecutan. El orden en el archivo no importa. Un nombre desconocido es un error. |

| Recolector | Lee | Métricas |
| --- | --- | --- |
| `memory` | `<proc>/meminfo` | `mem.*`, `swap.*` |
| `vmstat` | `<proc>/vmstat` | `vm.*` |
| `pressure` | `<proc>/pressure/cpu`, `memory`, `io` | `pressure.*` |
| `load` | `<proc>/loadavg`, `<sys>/devices/system/cpu/online` | `load.*` |
| `uptime` | `<proc>/uptime` | `host.uptime_seconds` |
| `cpu` | `<proc>/stat` | `cpu.*` |
| `filesystem` | el archivo de mounts en `<proc>`, luego `statvfs` en `<root>` | `fs.*` |
| `disk` | `<proc>/diskstats`, `<sys>/block` | `disk.*` |
| `network` | `<proc>/net/dev`, `<sys>/class/net/<name>/operstate` | `net.*` por interfaz |
| `tcp` | `<proc>/net/snmp`, `<proc>/net/netstat` | `net.tcp_*` |
| `limits` | `<proc>/sys/fs/file-nr`, `<proc>/sys/net/netfilter/nf_conntrack_*`, `<proc>/loadavg`, `<proc>/sys/kernel/pid_max`, `threads-max` | `kernel.*` |
| `cgroup` | `<proc>/self/cgroup` cuando `include_self` es true, archivos de cgroup v2 en `<sys>/fs/cgroup` y el socket del runtime de contenedores cuando `names` está activado | `cgroup.*` |
| `process` | `<proc>/self/statm`, `stat`, `status`, `fd` | `agent.memory_rss_bytes`, `agent.cpu_percent`, `agent.open_files`, `agent.threads` |

Las tasas y los porcentajes que dependen de la ronda anterior, como `cpu.usage_percent` y toda métrica `*_per_second`, aparecen a partir de la segunda ronda. La lista completa de métricas, con sus unidades y etiquetas, está en [Observabilidad](observability.md#what-the-v01-agent-collects).

### `collectors.filesystem` {#collectorsfilesystem}

| Clave | Tipo | Por defecto | Significado |
| --- | --- | --- | --- |
| `mounts_file` | cadena | `"self/mounts"` | La tabla de mounts que se lee, relativa a `paths.proc`. Usa `"1/mounts"` en un pod con `hostPID`, para que se lean los mounts del nodo y no los del pod. |
| `include_fstypes` | array de cadenas | `ext2`, `ext3`, `ext4`, `xfs`, `btrfs`, `zfs`, `f2fs`, `vfat`, `exfat`, `ntfs`, `ntfs3`, `nfs`, `nfs4`, `cifs`, `fuseblk`, `virtiofs`, `overlay` | Solo se miden los mounts de estos tipos de sistema de archivos. |
| `exclude_mount_prefixes` | array de cadenas | `/proc`, `/sys`, `/dev`, `/run/containerd`, `/run/docker`, `/var/lib/docker`, `/var/lib/containerd`, `/var/lib/kubelet/pods`, `/var/lib/kubelet/plugins`, `/tmp/containerd-mount*` | Se omiten los puntos de montaje iguales a una de estas rutas, o situados por debajo de ellas. Una entrada que termina en `*` coincide con todo punto de montaje que empieza con el texto anterior al asterisco, así que `/tmp/containerd-mount*` cubre los mounts temporales que containerd nombra con un número aleatorio. |
| `max_mounts` | entero | `64` | Se miden como máximo este número de mounts. Los mounts que no se pueden leer no consumen estos cupos, y un tope que deja mounts sin examinar marca el recolector como degradado, con los recuentos. |
| `probe_deadline` | duración | `"1s"` | Cuánto espera una ronda por un lote de llamadas `statvfs`, todas juntas. El primer lote contiene hasta `max_mounts` mounts. Cuando se omiten algunos, el lote siguiente toma tantos mounts como aún faltan e inicia un nuevo plazo, de modo que una ronda puede esperar varios plazos. Un mount que no responde a tiempo se reporta como atascado, no se vuelve a sondear mientras su llamada anterior siga bloqueada y se vuelve a medir en cuanto esa llamada regresa. |

Un dispositivo de bloque montado en varios lugares se mide una vez, en su primer mount.

Los mounts temporales que containerd crea mientras trabaja con imágenes se omiten por defecto. En un host Docker observado durante un día, cuatro de ellos estuvieron montados como solo lectura durante unos diez minutos, y la regla `storage.read_only` generó un aviso por cada uno. Un sistema de archivos que es de solo lectura por diseño y no está cubierto por una exclusión, como una raíz de solo lectura de un contenedor, sigue generando ese aviso, porque la regla mira el estado del mount y no un cambio de estado.

Un mount `overlay` distinto de `/` que el agente no puede leer se anota como `denied` en su propia serie, y el recolector no se marca como degradado. Un overlay responde a `statvfs` con las cifras del sistema de archivos que hay bajo su directorio superior (comprobado en un kernel Linux 7.0, montando un overlay en un namespace de usuario sin privilegios y comparando los dos resultados de `statfs`), y ese sistema de archivos tiene su propio mount. Un agente que no es root se encuentra con esto en los sistemas de archivos raíz de los contenedores cuando el runtime guarda su almacenamiento fuera del `/var/lib/docker` por defecto, una ubicación que el `exclude_mount_prefixes` por defecto no cubre. Cualquier otro fallo, y un `/` denegado, siguen degradando el recolector.

### `collectors.disk` {#collectorsdisk}

| Clave | Tipo | Por defecto | Significado |
| --- | --- | --- | --- |
| `include_partitions` | booleano | `false` | Con `false`, solo se miden los dispositivos de bloque completos, los que aparecen en `<sys>/block`, y no sus particiones. Si `<sys>/block` no existe, no se pueden distinguir las particiones y se conservan todos los dispositivos. |
| `exclude_prefixes` | array de cadenas | `loop`, `ram`, `fd`, `sr` | Se omiten los dispositivos cuyo nombre empieza con alguno de estos. |
| `max_devices` | entero | `32` | Se miden como máximo este número de dispositivos. |

### `collectors.network` {#collectorsnetwork}

| Clave | Tipo | Por defecto | Significado |
| --- | --- | --- | --- |
| `exclude_names` | array de cadenas | `lo` | Se omiten las interfaces con exactamente uno de estos nombres. |
| `exclude_prefixes` | array de cadenas | `veth`, `docker`, `br-`, `cni`, `flannel`, `cali`, `cilium`, `lxc`, `virbr`, `tunl`, `kube-`, `weave`, `vxlan`, `nodelocaldns` | Se omiten las interfaces cuyo nombre empieza con alguno de estos. Los valores por defecto ocultan las interfaces virtuales de los contenedores y de las redes overlay. |
| `max_interfaces` | entero | `32` | Se miden como máximo este número de interfaces. |

### `collectors.cgroup` {#collectorscgroup}

El recolector necesita cgroup v2. Si `<sys>/fs/cgroup/cgroup.controllers` no existe, se declara no disponible y los demás recolectores continúan.

| Clave | Tipo | Por defecto | Significado |
| --- | --- | --- | --- |
| `include_self` | booleano | `true` | Medir el cgroup en el que corre el agente. Sus series llevan `cgroup="self"`. |
| `paths` | array de cadenas | `[]` | Más cgroups que medir, como rutas por debajo de la raíz de cgroup v2, por ejemplo `"system.slice/docker.service"`. Cada serie lleva la ruta en la etiqueta `cgroup`. Un `*` dentro de un componente coincide con cualquier secuencia de caracteres (consulta [Comodines en rutas de cgroup](#wildcards-in-cgroup-paths)). Una ruta con `..` se ignora. Una ruta sin `*` que no existe, o que no es un directorio, marca el recolector como degradado (consulta [Qué reporta el recolector de cgroup](#what-the-cgroup-collector-reports)). |
| `max_cgroups` | entero | `16` | Se miden como máximo este número de cgroups, incluido el del propio agente. Cuando se seleccionan más, se conservan los primeros, en el orden de `paths` y por nombre dentro de un mismo comodín, y la ronda indica cuántos quedaron fuera. |
| `names` | tabla | consulta [`collectors.cgroup.names`](#collectorscgroupnames) | Nombres de contenedores, desactivados por defecto. |

#### Comodines en rutas de cgroup {#wildcards-in-cgroup-paths}

Un `*` en una ruta representa cualquier secuencia de caracteres, incluida ninguna, dentro de un componente de la ruta. Nunca coincide con una barra `/`. No existe `**`, ni `?`, ni clase de caracteres, y un `?` o un `[` es un carácter normal. `system.slice/docker-*.scope` selecciona todo scope de contenedor que Docker crea con el driver de cgroup de systemd.

- El patrón se expande en cada ronda sobre el árbol de cgroups actual. Un contenedor que arranca se mide desde la primera ronda que ve su directorio, y uno que desaparece deja de medirse, sin reiniciar.
- Solo coinciden los directorios, y un enlace simbólico no se sigue.
- Las coincidencias de un patrón se ordenan por nombre, así que la selección sigue siendo la misma de una ronda a otra mientras nada cambie.
- De un directorio se examinan como máximo 4096 entradas. El límite es fijo en el código. Un patrón que lo alcanza marca el recolector como degradado, consulta más abajo.
- Un cgroup que seleccionan varias rutas se mide una vez.
- La etiqueta `cgroup` de un scope expandido es su ruta coincidente por debajo de la raíz de cgroup, por ejemplo `system.slice/docker-<id>.scope`.
- Un patrón que no coincide con nada no es un error y no genera nota, porque un host sin contenedores es un estado normal.
- Un patrón con `..` se ignora, como una ruta literal.

#### Qué reporta el recolector de cgroup {#what-the-cgroup-collector-reports}

Una ronda se marca como degradada, con una nota, en los casos siguientes. Las series de todo cgroup que se puede leer se siguen reportando.

| Caso | Código | Ejemplo de la nota |
| --- | --- | --- |
| No se puede leer un archivo de un cgroup | el código del error | `cgroup <path>: <error>` |
| El agente no puede listar un directorio que recorre un comodín | `permission_denied`, o `faulted` para otro error | `cannot list system.slice: permission denied` |
| Una ruta sin `*` no existe, o no es un directorio | `not_present` | `1 configured cgroup directory not found: system.slice/docker-gone.scope` |
| Se seleccionan más cgroups que `max_cgroups` | `limited` | `max_cgroups is 3: 2 cgroups not measured: <path>, <path>` |
| Un comodín encontró un directorio con más de 4096 entradas | `limited` | `1 wildcard path reached the scan limit of 4096 entries per directory, so cgroups may be missing: pods/*` |
| Falló la consulta de los nombres de contenedores | consulta [`collectors.cgroup.names`](#collectorscgroupnames) | `container names on <socket>: <error>` |

El conjunto de recolectores mantiene una degradación por fuente y por ronda, así que todos los hallazgos de una ronda se unen en una sola nota, separados por `; `, y la nota lleva el código de su primer hallazgo, en el orden de la tabla. Una nota nombra como máximo tres rutas por hallazgo y cuenta el resto, como en `5 configured cgroup directories not found: a, b, c and 2 more`, de modo que se mantiene corta sin importar cuántas rutas estén configuradas. Una ruta con `..` se ignora sin nota.

`sysora status` imprime la nota en la columna `REASON` de su tabla de capacidades, y `sysora doctor` la imprime como un aviso. La fuente vuelve a estar disponible en la primera ronda sin ningún hallazgo. Un contenedor que se recrea tiene un identificador nuevo, así que una ruta literal con el identificador antiguo se reporta en cada ronda hasta que la cambies, y un comodín sigue al contenedor nuevo sin ningún cambio.

### `collectors.cgroup.names` {#collectorscgroupnames}

Los nombres de contenedores están desactivados por defecto. Cuando están activados, el recolector pide al runtime de contenedores su lista de contenedores y agrega el nombre de cada contenedor a las series de su scope.

| Clave | Tipo | Por defecto | Significado |
| --- | --- | --- | --- |
| `enabled` | booleano | `false` | Consultar los nombres de los contenedores. Con `false`, el agente no abre ningún socket y las series llevan solo la etiqueta `cgroup`. |
| `socket` | ruta | `"/var/run/docker.sock"` | El socket Unix de la API HTTP del runtime. Se usa tal como está escrito y no se coloca dentro de `paths.root`. No debe estar vacío cuando `enabled` es `true`. |
| `timeout` | duración | `"500ms"` | Lo máximo que puede tardar una consulta, desde la conexión hasta el último byte. Una ronda nunca espera más que eso por ella. Debe ser mayor que cero cuando `enabled` es `true`. |
| `retry` | duración | `"30s"` | El menor tiempo entre dos consultas mientras un contenedor no tiene nombre. |

`sysora config check` rechaza una tabla activada con `socket` vacío o `timeout` en cero. Una tabla desactivada no se valida.

El agente necesita permiso para conectarse al socket, y ese permiso es poderoso. Lee la sección Nombres de contenedores de [Despliegue](deployment.md) antes de activar esto.

- **Qué se consulta.** Solo se considera el último componente de una etiqueta `cgroup`. Debe tener exactamente 64 caracteres hexadecimales en minúsculas, con un prefijo opcional `docker-` o `libpod-` y un sufijo opcional `.scope`: `system.slice/docker-<id>.scope` para Docker con el driver de cgroup de systemd, `machine.slice/libpod-<id>.scope` para Podman, o `docker/<id>` para el driver cgroupfs. Todo lo demás se queda sin consulta y sin nombre, incluidos `cri-containerd-<id>.scope`, `self` y `root`.
- **La petición.** Un único `GET /containers/json`, enviado como HTTP/1.0 con `Connection: close`. La respuesta se lee hasta el final de la conexión, y se rechaza una respuesta mayor de 4 MiB o con un estado distinto de 200. Solo se usan el `Id` y los `Names` de cada entrada. El agente no envía nada más y no cambia nada en el runtime.
- **Nombres.** Un nombre solo se usa si coincide con `[A-Za-z0-9][A-Za-z0-9_.-]{0,127}`, porque los nombres vienen de fuera del agente. Primero se quita una barra inicial `/`, ya que Docker lista los nombres con ella, y se omite un nombre que aún contiene una barra `/`, de modo que nunca se elige un alias de link como `/db/alias`. Un contenedor cuyos nombres se rechazan todos, o que el runtime no lista, se queda sin nombre y no genera nota.
- **La etiqueta.** El nombre se convierte en una segunda etiqueta, `container=<name>`, en todas las series de ese scope. La etiqueta `cgroup` sigue siendo la ruta y sigue siendo la identidad. Los nombres se resuelven antes de leer los scopes, así que la primera ronda ya los lleva cuando la consulta tiene éxito.
- **Identidad.** Una serie se identifica por su métrica y todas sus etiquetas. Cuando una consulta falla y una posterior tiene éxito, las series de ese scope cambian de identidad una vez: la serie sin `container` termina y la que lo tiene empieza, sin historial. Las tasas no se pierden, porque se siguen por la ruta del cgroup.
- **Caché y reintento.** Los nombres se guardan en caché por identificador de contenedor, y la entrada de un contenedor que ya no está seleccionado se descarta. Un scope que parece un contenedor y no tiene nombre provoca una consulta como máximo una vez por `retry`, y cuando todo scope tiene nombre el agente no hace ninguna conexión. Un contenedor al que se le cambia el nombre mientras corre conserva su primer nombre hasta que se recrea.
- **Fallos.** Una consulta fallida nunca detiene el recolector. Los scopes se leen sin nombres, y la ronda lleva una degradación: `not_present` cuando el socket no existe o nadie escucha en él, `permission_denied` cuando el agente no puede abrirlo, `deadline_exceeded` cuando la consulta no terminó dentro de `timeout` o una consulta anterior sigue ejecutándose, `malformed` cuando la respuesta tiene un estado distinto de 200, no es JSON válido o es demasiado grande, y `faulted` para cualquier otro error. La nota se repite en cada ronda mientras un contenedor sigue sin nombre tras un fallo, y deja de aparecer cuando una consulta tiene éxito.
- **Tiempo.** La consulta corre en un hilo propio, de vida corta, llamado `sysora-container-names`, así que un socket que acepta una conexión y nunca responde retrasa una ronda como máximo `timeout`. Solo existe uno de esos hilos a la vez: mientras no ha terminado, no se inicia un segundo y la ronda reporta `deadline_exceeded`. Una conexión que ni siquiera se puede abrir, porque la cola del socket está llena, puede mantener a ese hilo esperando, y se reporta en cada ronda hasta que termina.
- **Runtimes.** El agente habla la API de Docker Engine. Se espera que la API compatible de Podman responda a la misma petición, lo que es **Verify** (consulta más abajo). Los runtimes CRI no se admiten: el agente no habla con containerd, CRI-O ni el kubelet, así que los scopes de un nodo de Kubernetes conservan la ruta del cgroup como única etiqueta.

La consulta se ejecutó contra la API de Docker Engine en un host con el driver de cgroup de systemd y cgroup v2. La API compatible de Podman, Podman rootless y el driver cgroupfs solo están cubiertos por pruebas contra un servidor simulado. Compruébalos (**Verify**) antes de depender de ellos.

## `observers` {#observers}

Cuatro secciones de detectores y una sección de incidentes. Los detectores se describen en [observers.md](observers.md).

Cada una de `observers.threshold`, `observers.forecast`, `observers.anomaly` y `observers.shift` admite las mismas cuatro claves.

| Clave | Tipo | Por defecto | Significado |
| --- | --- | --- | --- |
| `enabled` | booleano | `true` | Ejecutar este detector. Una sección desactivada no se valida. |
| `defaults` | booleano | `true` | Usar las reglas integradas de este detector. El detector de cambio no tiene ninguna. |
| `disable` | array de cadenas | `[]` | Ids de las reglas integradas que se eliminan. Un id que no coincide con ninguna regla se ignora. |
| `rules` | array de tablas | `[]` | Reglas personalizadas. Consulta [Escribir reglas personalizadas](#writing-custom-rules). |

Un detector sin reglas restantes no se inicia, así que no aparece en el archivo de estado. Con los valores por defecto, se ejecutan tres detectores: `threshold`, `forecast` y `anomaly`.

### `observers.incidents` {#observersincidents}

Los hallazgos del mismo dominio se agrupan en un incidente. Consulta [Incidentes](observers.md#incidents-and-cooldown).

| Clave | Tipo | Por defecto | Significado |
| --- | --- | --- | --- |
| `cooldown` | duración | `"2m"` | Un incidente se resuelve cuando todos sus hallazgos están cerrados y no se ha generado ningún hallazgo nuevo de su dominio durante este tiempo. Una condición que vuelve con una periodicidad mayor que esta abre un incidente nuevo cada vez, así que define un valor por encima del período para mantener un solo incidente y contar los retornos ([incidentes](observers.md#incidents-and-cooldown)). |
| `min_severity` | cadena | `"warning"` | La severidad más baja que entra en un incidente: `"info"`, `"warning"` o `"critical"`. Los hallazgos por debajo de ella se siguen escribiendo como registros. |
| `max_members` | entero | `64` | Hallazgos que contiene un incidente. Cuando está lleno, los hallazgos cerrados se descartan para hacer espacio. Si todos los miembros siguen activos, un hallazgo nuevo no se agrega, pero se escribe igualmente como registro. |

## `models` {#models}

| Clave | Tipo | Por defecto | Significado |
| --- | --- | --- | --- |
| `enabled` | booleano | `true` | Cargar el paquete de modelos al iniciar. Con `false` se omite la carga, y el estado reporta `disabled`. |
| `dir` | ruta | `"/usr/share/sysora/models"` | El directorio con `manifest.toml` y los archivos de pesos `.safetensors`. Cuando esta clave se deja en su valor por defecto y ese directorio no existe, la línea de comandos usa `share/sysora/models` bajo el prefijo de su propio ejecutable, como el directorio de un paquete de plataforma de npm, si contiene un `manifest.toml` ([ADR 0021](adr/0021-model-pack-next-to-the-binary.md)). `sysora config show` y `sysora doctor` imprimen el directorio en uso. Un directorio ausente no es un error: el agente corre con sus observadores estadísticos y `sysora doctor` lo reporta como información. Un paquete presente pero no válido se reporta en el archivo de estado, y el agente sigue corriendo. |
| `memory_budget_mb` | entero, mayor que 0 | `100` | Memoria que pueden usar en conjunto los modelos cargados, en MiB (1 MiB son 1.048.576 bytes). Los modelos se cargan en el orden del manifiesto hasta agotar el presupuesto, y uno que no cabe se rechaza entero. Debe ser mayor que 0 mientras los modelos están activados. |

Los paquetes npm, los tarballs de release y la imagen de contenedor llevan el paquete `sysora-trained` desde `0.1.0-alpha.3` ([la ficha del modelo](../models/sysora-trained/README.md)). El formato y el cargador se describen en [observers.md](observers.md#the-model-pack).

El [ADR 0004](adr/0004-host-model-memory-budget.md) llama a esta clave `models.host_budget_mb`. El nombre implementado es `memory_budget_mb`.

## `sinks` {#sinks}

`sinks` es un array de tablas, una por destino. Cada registro va a cada sink. Un sink que falla descarta los registros de esa ronda y se reintenta en la ronda siguiente, y `agent.sink_errors_total` cuenta la pérdida.

El valor por defecto es un sink `stdout`. Una entrada `[[sinks]]` en tu archivo reemplaza ese valor por defecto, así que vuelve a listar `stdout` si todavía lo quieres. `sinks = []`, escrito antes de cualquier encabezado de tabla, descarta los registros. `sysora doctor` avisa de ello.

| Clave | Tipo | Por defecto | Significado |
| --- | --- | --- | --- |
| `kind` | cadena | obligatorio | `"stdout"` o `"file"`. |

Para `kind = "file"`:

| Clave | Tipo | Por defecto | Significado |
| --- | --- | --- | --- |
| `path` | ruta | obligatorio | El archivo JSON lines. El directorio se crea si no existe. |
| `max_bytes` | entero, mayor que 0 | `67108864` (64 MiB) | Cuando una escritura llevaría el archivo más allá de este tamaño, el archivo se rota antes. |
| `keep` | entero | `3` | Archivos rotados que se conservan, llamados `<path>.1` (el más nuevo) a `<path>.<keep>`. El más antiguo se borra. Con `0`, el archivo se borra en la rotación y no se conserva ningún historial. |

`kind = "stdout"` no tiene otras claves.

## `status` {#status}

El agente reescribe el archivo de estado después de cada ronda, y una vez más cuando se detiene, con `running` en false. La escritura es atómica: un archivo temporal y luego un renombrado. `sysora status` lo imprime y `sysora health` lo lee. El informe nombra el proceso del agente en `pid`, y `sysora agent start` y `sysora stop` encuentran al agente a través de él (consulta [`agent stop` y `stop`](cli.md#agent-stop-and-stop)).

| Clave | Tipo | Por defecto | Significado |
| --- | --- | --- | --- |
| `enabled` | booleano | `true` | Escribir el archivo de estado. Con `false`, `sysora status` no tiene nada que leer, `sysora health` siempre falla, y `sysora agent start` y `sysora stop` se niegan a ejecutarse, porque no pueden encontrar al agente. |
| `path` | ruta | `"/run/sysora/status.json"` | Dónde escribirlo. El directorio se crea si el agente tiene permiso. En un contenedor con el sistema de archivos raíz de solo lectura, monta ahí un volumen escribible. `sysora agent start` crea el directorio y un archivo de probe en él antes de iniciar el agente, y se niega cuando eso falla. |

## `recorder` {#recorder}

El grabador escribe las muestras y las interrupciones de serie de cada ronda en un trace, para que `sysora replay` pueda volver a ejecutar el análisis sobre ellas. Está desactivado por defecto. El formato del trace, lo que cuesta y lo que un replay puede y no puede probar están en [Grabación y replay](recording.md).

| Clave | Tipo | Por defecto | Significado |
| --- | --- | --- | --- |
| `enabled` | booleano | `false` | Grabar cada ronda. |
| `path` | ruta | `"/var/lib/sysora/trace.jsonl"` | El archivo de trace. El directorio se crea si no existe. Cada ejecución empieza un archivo nuevo, y el archivo de la ejecución anterior pasa a ser `<path>.1`. |
| `max_bytes` | entero, mayor que 0 | `67108864` (64 MiB) | Cuando una ronda llevaría el archivo más allá de este tamaño, el archivo se rota antes, y el archivo nuevo empieza con su propio encabezado para que se pueda reproducir solo. |
| `keep` | entero | `3` | Archivos rotados que se conservan, llamados `<path>.1` (el más nuevo) a `<path>.<keep>`. Con `0`, el archivo se borra en la rotación. |

Un trace contiene valores de etiquetas, como puntos de montaje, nombres de dispositivos y el nombre del host, así que protégelo como un log. Con el intervalo por defecto, un trace crece unos 19 MB al día, y los valores por defecto conservan entre 10 y 14 días, según qué tan lleno esté el archivo actual.

Un grabador que no puede escribir se cuenta en el estado, se registra una vez en el log y se reintenta en la ronda siguiente. No detiene al agente. Una ruta que no se puede abrir al iniciar es un error, igual que en un sink de archivo.

## `logging` {#logging}

Los logs del propio agente van a stderr y nunca a stdout, donde están los registros.

| Clave | Tipo | Por defecto | Significado |
| --- | --- | --- | --- |
| `level` | cadena | `"info"` | Uno de `"error"`, `"warn"`, `"info"`, `"debug"`, `"trace"`. Cualquier otro valor se rechaza. |
| `format` | cadena | `"text"` | `"text"` o `"json"`. |

## Escribir reglas personalizadas {#writing-custom-rules}

Una regla vigila una métrica. Si no nombra ninguna etiqueta, se aplica a todas las series de esa métrica y mantiene un estado separado para cada una, así que una regla sobre `fs.used_percent` produce un hallazgo por mount. Las métricas que existen se enumeran en [Observabilidad](observability.md#what-the-v01-agent-collects). Un modelo cargado agrega `model.score`.

Estas claves son las mismas para todos los tipos de regla.

| Clave | Tipo | Por defecto | Significado |
| --- | --- | --- | --- |
| `id` | cadena | obligatorio en reglas de umbral; en las demás, vacío (y rechazado) | Da nombre a la regla. Único dentro de su detector. Una regla personalizada con el id de una regla por defecto la reemplaza. |
| `description` | cadena | obligatorio en reglas de umbral; en las demás, vacío | El comienzo del resumen del hallazgo. Defínelo siempre. |
| `metric` | cadena | obligatorio en reglas de umbral; en las demás, vacío (y rechazado) | El nombre exacto de la métrica. |
| `labels` | tabla de cadenas | `{}` | Solo se vigilan las series que llevan todas estas etiquetas, con estos valores. |
| `domain` | cadena | obligatorio en reglas de umbral; en las demás, `"other"` | `"memory"`, `"cpu"`, `"storage"`, `"network"`, `"kernel"`, `"container"`, `"agent"` o `"other"`. Los incidentes agrupan los hallazgos por dominio. |
| `raise_after` | entero, al menos 1 | `3` | Rondas consecutivas que debe mantenerse la condición antes de que se genere el hallazgo. |
| `clear_after` | entero, al menos 1 | `3` | Rondas silenciosas consecutivas antes de que se cierre el hallazgo, y antes de que una severidad menor reemplace a una mayor. |

La histéresis cuenta rondas, no segundos. Con el intervalo por defecto, `raise_after = 3` significa treinta segundos. Un aumento de severidad se reporta de inmediato.

Una regla no válida impide que el agente inicie, y el mensaje nombra la regla:

```text
error: threshold rule "custom.broken" is invalid: neither a warning nor a critical threshold is set
```

### Reglas de umbral {#threshold-rules}

Una regla de umbral compara el último valor con un límite.

| Clave | Tipo | Por defecto | Significado |
| --- | --- | --- | --- |
| `comparison` | cadena | obligatorio | `"above"` incumple el límite cuando el valor es mayor que él. `"below"` lo incumple cuando es menor. |
| `warning` | número | ninguno | El límite de aviso. |
| `critical` | número | ninguno | El límite crítico. |
| `signal` | cadena | `"latest"` | `"latest"` compara el valor más reciente. `"delta"` compara la variación desde la ronda anterior, lo que sirve para contadores como `vm.oom_kills_total`. Un hallazgo de delta dice `rose by 1 (above 0)`, y su evidencia guarda la variación como `value` y el propio contador como `latest`. `"onset"` genera un hallazgo solo cuando una lectura está en una banda peor que la anterior, y luego dura mientras la lectura más reciente sigue más allá del límite, lo que sirve para un indicador como `fs.read_only`. |

Define `warning`, `critical` o ambos. Con ambos, deben estar ordenados para la comparación: para `"above"`, `warning` no está por encima de `critical`, y para `"below"`, `warning` no está por debajo de `critical`.

```toml
[[observers.threshold.rules]]
id = "custom.data_volume_full"
description = "The data volume is nearly full"
metric = "fs.used_percent"
labels = { mount = "/var/lib/data" }
domain = "storage"
comparison = "above"
warning = 80.0
critical = 92.0
raise_after = 2
clear_after = 5
```

Usa `"below"` para vigilar un valor que baja. `net.link_up` vale 1 cuando una interfaz está activa.

```toml
[[observers.threshold.rules]]
id = "custom.uplink_down"
description = "The uplink interface is down"
metric = "net.link_up"
labels = { interface = "eth0" }
domain = "network"
comparison = "below"
critical = 1.0
raise_after = 2
clear_after = 2
```

Una regla `"onset"` sirve para un estado que forma parte de cómo está configurado un host cuando el agente lo ve por primera vez, y que solo es un fallo cuando aparece después. Una lectura es un inicio cuando su severidad es mayor que la de la lectura anterior. Una serie que está más allá de un límite desde su primera lectura no genera nada, y tampoco una que vuelve a estar más allá de él tras un hueco. Una vez generado, el hallazgo dura, y puede escalar, mientras la lectura más reciente siga más allá del límite, y se cierra después de `clear_after` rondas de vuelta dentro de los límites. Un cruce ocurre en una sola ronda, así que `raise_after` debe ser 1, y cualquier otro valor es una regla no válida.

```toml
[[observers.threshold.rules]]
id = "custom.uplink_dropped"
description = "The uplink interface went down"
metric = "net.link_up"
labels = { interface = "eth0" }
domain = "network"
comparison = "below"
critical = 1.0
signal = "onset"
raise_after = 1
clear_after = 2
```

La regla por defecto `storage.read_only` es una regla de inicio, porque la raíz de un contenedor ejecutado con `--read-only` es de solo lectura desde el principio, y lo mismo ocurre con `/etc/hostname`, que Docker monta en él. Para recuperar la regla basada en el nivel de `0.1.0-alpha.2`, en la que todo sistema de archivos de solo lectura genera un aviso, reemplaza la regla por defecto por su id con una regla que deje `signal` en `"latest"` ([Reemplazar una regla por defecto](#replacing-a-default-rule)).

### Reglas de previsión {#forecast-rules}

Una regla de previsión ajusta una recta a los `window` puntos más recientes y estima cuándo la serie alcanza `limit`. Genera un hallazgo cuando ese tiempo está dentro del horizonte.

| Clave | Tipo | Por defecto | Significado |
| --- | --- | --- | --- |
| `limit` | número | `0.0` | El valor hacia el que se dirige la serie. Defínelo siempre. |
| `window` | entero | `120` | Puntos que se usan para el ajuste. Al menos `min_points`. |
| `min_points` | entero, al menos 3 | `30` | Con menos puntos que esto, la regla se queda en silencio. |
| `min_r_squared` | número, de 0 a 1 | `0.8` | Qué tan bien debe ajustarse la recta. Una serie ruidosa con una tendencia débil se queda en silencio. |
| `warning_within` | duración | `"24h"` | Aviso cuando se espera alcanzar el límite dentro de este tiempo. |
| `critical_within` | duración, mayor que 0 | `"1h"` | Crítico cuando se espera alcanzar el límite dentro de este tiempo. No mayor que `warning_within`. |

```toml
[[observers.forecast.rules]]
id = "custom.data_volume_forecast"
description = "The data volume is filling up"
metric = "fs.avail_bytes"
labels = { mount = "/var/lib/data" }
domain = "storage"
limit = 0.0
window = 180
min_points = 60
min_r_squared = 0.9
warning_within = "12h"
critical_within = "2h"
```

### Reglas de anomalía {#anomaly-rules}

Una regla de anomalía compara el valor más reciente con la mediana de los `window` puntos anteriores, medida en desviaciones robustas (la desviación absoluta mediana, escalada). Unos pocos valores atípicos en el historial no ocultan el siguiente.

| Clave | Tipo | Por defecto | Significado |
| --- | --- | --- | --- |
| `window` | entero | `60` | Puntos de historial detrás del baseline. Al menos `min_points`. |
| `min_points` | entero, al menos 3 | `30` | Con menos historial que esto, la regla se queda en silencio. |
| `warning_z` | número, mayor que 0 | `6.0` | Desviaciones para un aviso. |
| `critical_z` | número, mayor que 0 | `12.0` | Desviaciones para un hallazgo crítico. No menor que `warning_z`. |
| `direction` | cadena | `"up"` | `"up"`, `"down"` o `"both"`: qué lado del baseline cuenta. |
| `min_scale` | número, mayor que 0 | `1.0` | La desviación más pequeña que vale la pena medir, en la unidad propia de la métrica. Sin esto, una serie plana convertiría el ruido en una alarma. |

```toml
[[observers.anomaly.rules]]
id = "custom.context_switch_spike"
description = "Context switches jumped far above normal"
metric = "cpu.context_switches_per_second"
domain = "cpu"
window = 90
min_points = 45
warning_z = 8.0
critical_z = 16.0
direction = "up"
min_scale = 1000.0
```

### Reglas de cambio {#shift-rules}

Una regla de cambio encuentra un nivel que se ha desplazado y sigue desplazado, usando un CUSUM. Toma la mediana de los `baseline` puntos más antiguos y luego suma cuánto se aleja de ella cada uno de los `recent` puntos más recientes, menos `drift`, sin bajar nunca de cero. Necesita `baseline + recent` puntos de historial, así que esa suma no puede superar `store.capacity_per_series`. No hay reglas de cambio por defecto.

| Clave | Tipo | Por defecto | Significado |
| --- | --- | --- | --- |
| `baseline` | entero, al menos 10 | `60` | Puntos más antiguos que definen el nivel normal. |
| `recent` | entero, al menos 2 | `12` | Puntos más recientes que se comparan con él. |
| `drift` | número, al menos 0 | `0.5` | Desviación que se tolera en cada paso antes de que cuente. |
| `warning_h` | número, mayor que 0 | `8.0` | Suma para un aviso. |
| `critical_h` | número, mayor que 0 | `16.0` | Suma para un hallazgo crítico. No menor que `warning_h`. |
| `direction` | cadena | `"up"` | `"up"`, `"down"` o `"both"`. |
| `min_scale` | número, mayor que 0 | `1.0` | Igual que en las reglas de anomalía. |

```toml
[[observers.shift.rules]]
id = "custom.load_shift"
description = "The load per core moved to a new level"
metric = "load.per_core_1m"
domain = "cpu"
baseline = 120
recent = 18
drift = 0.5
warning_h = 8.0
critical_h = 16.0
direction = "up"
min_scale = 0.25
```

Los valores de estos ejemplos muestran la forma de cada regla. No son recomendaciones calibradas: calibra los límites con tus propios hosts.

Toda regla evalúa una serie mientras su punto más reciente no tenga más de un intervalo y medio de antigüedad, de modo que una serie que se pierde una ronda se evalúa de nuevo en su punto más reciente. Pasado ese límite la serie no está disponible, y su hallazgo se mantiene, sin generarse ni cerrarse.

### Vigilar la puntuación de un modelo {#watching-a-model-score}

Un modelo cargado publica su puntuación como la serie `model.score`, etiquetada con el id del modelo, en cuanto cada feature del modelo tiene una ventana completa de puntos. Los umbrales propios del modelo ya generan hallazgos a partir de la puntuación. Una regla sobre `model.score` es una vista adicional de ella, por ejemplo una que reacciona solo a una puntuación que se mantiene alta:

```toml
[[observers.threshold.rules]]
id = "custom.nano_memory_score_high"
description = "The memory model score stayed high"
metric = "model.score"
labels = { model = "nano-memory" }
domain = "memory"
comparison = "above"
warning = 0.8
raise_after = 6
clear_after = 6
```

La regla se queda en silencio cuando no hay cargado ningún modelo con ese id. La serie `model.score` se describe en [observers.md](observers.md#the-modelscore-series).

### Desactivar reglas por defecto {#disabling-default-rules}

Elimina reglas por defecto individuales por su id con `disable`. Los ids están en [Reglas por defecto](#default-rules).

```toml
[observers.threshold]
disable = ["cpu.iowait", "cpu.steal"]
```

Apaga un detector entero, o conserva un detector pero solo con tus propias reglas:

```toml
[observers.anomaly]
enabled = false

[observers.forecast]
defaults = false
```

### Reemplazar una regla por defecto {#replacing-a-default-rule}

Una regla personalizada con el id de una regla por defecto reemplaza la regla por defecto entera. Las claves que omites toman los valores por defecto de regla de las tablas anteriores, no los de la regla que reemplazas, así que repite sus `labels` y sus `raise_after` y `clear_after` cuando importen.

```toml
[[observers.threshold.rules]]
id = "memory.high_usage"
description = "Memory usage is high"
metric = "mem.used_percent"
domain = "memory"
comparison = "above"
warning = 80.0
critical = 95.0
```

Dos reglas personalizadas del mismo detector con el mismo id son un error.

## Reglas por defecto {#default-rules}

El agente inicia con 47 reglas: 39 reglas de umbral, 4 reglas de previsión y 4 reglas de anomalía. Las tablas se toman de `crates/observers/src/defaults.rs`. Los límites están en la unidad de la métrica. `Notes` muestra las etiquetas, `increase per round` en las reglas que vigilan la variación desde la última ronda, `at onset` en las reglas que solo generan un hallazgo cuando una lectura pasa a una banda peor que la anterior, y la histéresis cuando no es la que viene por defecto, de 3 y 3.

`crates/agent/tests/catalog.rs` falla cuando una regla por defecto vigila una métrica que ningún recolector ni ningún signo vital del agente produce, así que estos nombres siguen siendo válidos.

### Reglas de umbral por defecto {#default-threshold-rules}

| Id de la regla | Métrica | Dominio | Aviso | Crítico | Notes |
| --- | --- | --- | --- | --- | --- |
| `memory.high_usage` | `mem.used_percent` | memory | 90 | 97 |  |
| `memory.swap_usage` | `swap.used_percent` | memory | 50 | 80 |  |
| `memory.oom_kill` | `vm.oom_kills_total` | memory | ninguno | 0 | increase per round; raise 1, clear 6 |
| `memory.reclaim_stalls` | `vm.reclaim_stalls_per_second` | memory | 5 | 50 |  |
| `memory.pressure` | `pressure.some_avg10` | memory | 10 | 40 | labels `resource=memory` |
| `memory.pressure_full` | `pressure.full_avg10` | memory | 5 | 20 | labels `resource=memory` |
| `cpu.pressure` | `pressure.some_stall_percent` | cpu | 50 | 80 | labels `resource=cpu`; raise 6, clear 3 |
| `cpu.load` | `load.per_core_1m` | cpu | 2 | 4 | raise 6, clear 3 |
| `cpu.steal` | `cpu.steal_percent` | cpu | 10 | 25 | raise 6, clear 3 |
| `cpu.iowait` | `cpu.iowait_percent` | cpu | 30 | 60 | raise 6, clear 3 |
| `storage.filesystem_full` | `fs.used_percent` | storage | 85 | 95 |  |
| `storage.inodes_full` | `fs.inodes_used_percent` | storage | 85 | 95 |  |
| `storage.read_only` | `fs.read_only` | storage | 0 | ninguno | at onset; raise 1, clear 3 |
| `storage.disk_busy` | `disk.busy_percent` | storage | 90 | 99 | raise 6, clear 3 |
| `storage.read_latency` | `disk.read_latency_seconds` | storage | 0,1 | 0,5 |  |
| `storage.write_latency` | `disk.write_latency_seconds` | storage | 0,1 | 0,5 |  |
| `storage.pressure` | `pressure.some_avg10` | storage | 20 | 60 | labels `resource=io` |
| `network.tcp_retransmits` | `net.tcp_retransmit_percent` | network | 2 | 10 |  |
| `network.receive_errors` | `net.rx_errors_per_second` | network | 1 | 100 |  |
| `network.transmit_errors` | `net.tx_errors_per_second` | network | 1 | 100 |  |
| `network.receive_drops` | `net.rx_dropped_per_second` | network | 10 | 1000 |  |
| `network.transmit_drops` | `net.tx_dropped_per_second` | network | 10 | 1000 |  |
| `kernel.file_handles` | `kernel.file_handles_percent` | kernel | 80 | 95 |  |
| `kernel.conntrack` | `kernel.conntrack_percent` | kernel | 80 | 95 |  |
| `kernel.tasks` | `kernel.tasks_percent` | kernel | 80 | 95 |  |
| `container.memory_near_limit` | `cgroup.memory_used_percent` | container | 85 | 95 |  |
| `container.oom_kill` | `cgroup.memory_oom_kills_total` | container | ninguno | 0 | increase per round; raise 1, clear 6 |
| `container.cpu_throttled` | `cgroup.cpu_throttled_percent` | container | 25 | 60 | raise 6, clear 3 |
| `container.pids_near_limit` | `cgroup.pids_used_percent` | container | 80 | 95 |  |
| `container.memory_pressure` | `cgroup.pressure_some_avg10` | container | 10 | 40 | labels `resource=memory` |
| `agent.memory` | `agent.memory_rss_bytes` | agent | 150 MiB | 250 MiB |  |
| `agent.cpu` | `agent.cpu_percent` | agent | 5 | 25 | raise 6, clear 3 |
| `agent.slow_rounds` | `agent.tick_duration_seconds` | agent | 2 | 5 |  |
| `agent.collector_errors` | `agent.collector_errors` | agent | 0 | ninguno |  |
| `agent.dropped_samples` | `agent.samples_rejected_total` | agent | 0 | ninguno | increase per round; raise 2, clear 6 |
| `agent.sink_errors` | `agent.sink_errors_total` | agent | 0 | ninguno | increase per round; raise 1, clear 3 |
| `agent.observer_faults` | `agent.observer_faults_total` | agent | 0 | ninguno | increase per round; raise 1, clear 6 |
| `agent.observers_disabled` | `agent.observers_disabled` | agent | 0 | ninguno | raise 1, clear 1 |
| `agent.models_rejected` | `agent.models_rejected` | agent | 0 | ninguno | raise 1, clear 1 |

`cpu.pressure` lee la fracción del intervalo en la que las tareas estuvieron detenidas, porque la [primera medición](evaluation.md#first-measurement) mostró que el promedio de diez segundos del kernel tarda en subir. Las demás reglas de presión siguen leyendo el promedio del kernel y no se han medido.

### Reglas de previsión por defecto {#default-forecast-rules}

| Id de la regla | Métrica | Dominio | Límite | Aviso dentro de | Crítico dentro de |
| --- | --- | --- | --- | --- | --- |
| `storage.filesystem_forecast` | `fs.avail_bytes` | storage | 0 | 24h | 4h |
| `storage.inodes_forecast` | `fs.inodes_used_percent` | storage | 100 | 24h | 4h |
| `memory.exhaustion_forecast` | `mem.available_bytes` | memory | 0 | 1h | 15m |
| `container.memory_forecast` | `cgroup.memory_used_percent` | container | 100 | 1h | 15m |

Las reglas de previsión por defecto fijan sus propios valores y no usan los valores por defecto de una regla personalizada: una `window` de 180 puntos, `min_points` de 60, `min_r_squared` de 0,9, y `raise_after` y `clear_after` de 6. Con el intervalo por defecto de 10 segundos, una regla necesita diez minutos de lecturas después de cada inicio antes de poder hacer previsiones.

### Reglas de anomalía por defecto {#default-anomaly-rules}

| Id de la regla | Métrica | Dominio | `min_scale` |
| --- | --- | --- | --- |
| `storage.read_latency_anomaly` | `disk.read_latency_seconds` | storage | 0,005 |
| `storage.write_latency_anomaly` | `disk.write_latency_seconds` | storage | 0,005 |
| `network.retransmit_anomaly` | `net.tcp_retransmit_percent` | network | 0,5 |
| `cpu.load_anomaly` | `load.per_core_1m` | cpu | 0,25 |

Las reglas de anomalía por defecto mantienen una `window` de 60 puntos, un `min_points` de 30 y la dirección `"up"`, y fijan `warning_z` en 8, `critical_z` en 16, y `raise_after` y `clear_after` en 3. Los valores por defecto de una regla personalizada son 6 y 12.

## Observar un nodo desde un contenedor {#observing-a-node-from-a-container}

Un contenedor ve sus propios namespaces. Para observar el nodo en el que corre, dale la vista del `/proc` del nodo, el `/sys` y el sistema de archivos raíz, y apunta `paths` a ellos.

```toml
[paths]
root = "/host"
proc = "/proc"
sys = "/host/sys"

[collectors.filesystem]
mounts_file = "1/mounts"
```

Qué significa cada línea:

- `proc = "/proc"` se queda como está. Con `hostPID: true` (`--pid=host` en Docker), el `/proc` del contenedor lista los procesos del nodo, y sus archivos de alcance global, como `meminfo`, `stat` y `loadavg`, describen el nodo. Con `hostNetwork: true` (`--network=host`), `/proc/net` es el del nodo.
- `sys = "/host/sys"` es el `/sys` del nodo, montado como solo lectura. Aporta los dispositivos de bloque, el estado de las interfaces, la jerarquía de cgroup del nodo y los archivos DMI que lee la detección de entorno.
- `root = "/host"` es el `/` del nodo, montado como solo lectura. El recolector de sistema de archivos llama a `statvfs` en cada punto de montaje del nodo por debajo de este prefijo.
- `mounts_file = "1/mounts"` lista los mounts del proceso 1. El `self/mounts` por defecto lista los mounts del propio contenedor. Con `hostPID`, el proceso 1 es el init del nodo.

Los dos mounts son de solo lectura, y el agente nunca escribe en ellos. Aun así, permiten que cualquier cosa que corra en el contenedor lea los archivos del nodo, lo cual es una exposición deliberada. [deployment.md](deployment.md#security-trade-offs-of-host-mounts) la enumera, y el DaemonSet de ejemplo en `deploy/kubernetes/daemonset.yaml` aplica esta receta con la configuración de `deploy/kubernetes/sysora.toml`.

Sin estos ajustes y mounts, el agente sigue funcionando, pero describe el contenedor y no el nodo. [Lo que un contenedor no puede ver](deployment.md#what-a-container-cannot-see) enumera las diferencias.

## Comprobar una configuración {#checking-a-configuration}

```console
$ sysora config check --config sysora.toml
configuration is valid (sysora.toml)
$ sysora config show --config sysora.toml
```

`sysora doctor` ejecuta la misma validación, y además reporta los recolectores, el paquete de modelos y la ruta de estado del host en el que corre. Su primera línea dice de dónde vino la configuración: un archivo cargado es una comprobación superada que nombra la ruta, y los valores por defecto integrados son información que apunta a `sysora init`.
