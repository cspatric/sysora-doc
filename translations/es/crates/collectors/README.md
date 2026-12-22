# sysora-collectors {#sysora-collectors}

Los recolectores leen interfaces del kernel de Linux y las convierten en muestras (`sysora_telemetry::Sample`).

No necesitan root, ni red, ni comandos externos, ni eBPF: solo archivos bajo `/proc`, `/sys` y el árbol de cgroup v2, más una llamada `statvfs` en cada punto de montaje que mide el recolector `filesystem`. La única excepción opcional es la consulta de nombres de contenedores del recolector `cgroup`, que está desactivada por defecto y lee del socket Unix de un runtime de contenedores; consulta [Nombres de contenedores](#container-names). El agente no abre ningún socket para `statvfs`, pero `nfs`, `nfs4` y `cifs` están en el `include_fstypes` por defecto, así que la llamada puede llegar a un sistema de archivos de red, y entonces el kernel puede contactar con el servidor de archivos para responderla. **Verify** en un host que tenga un mount así. Toda ruta pasa por `sysora_host::HostPaths`, así que el mismo código observa un host bare-metal, una máquina virtual, un contenedor o un nodo de Kubernetes entero desde un `DaemonSet`, y las pruebas se ejecutan contra árboles de directorios falsos.

```rust
use sysora_collectors::{CollectorKind, CollectorsSettings};
use sysora_host::HostPaths;
use sysora_telemetry::Timestamp;

let mut collectors = CollectorsSettings::default().build();
assert_eq!(collectors.len(), CollectorKind::ALL.len());

let paths = HostPaths::system();
let report = collectors.collect(&paths, Timestamp::now());

assert!(report.samples.iter().all(|sample| sample.value.is_finite()));
assert_eq!(collectors.status().len(), collectors.len());
```

## Recolectores {#collectors}

| Nombre | Fuente | Qué reporta |
| --- | --- | --- |
| `memory` | `/proc/meminfo` | memoria total, disponible y usada, uso de swap |
| `vmstat` | `/proc/vmstat` | OOM kills, fallos de página mayores, paginación de swap y paradas de reclaim por segundo |
| `pressure` | `/proc/pressure/*` | promedios PSI `some` y `full` de cpu, memoria e io |
| `load` | `/proc/loadavg` | promedios de carga y carga por núcleo en línea |
| `uptime` | `/proc/uptime` | segundos desde el arranque, para que se vean los reinicios |
| `cpu` | `/proc/stat` | uso, proporciones de user, system, iowait y steal, cambios de contexto, tareas ejecutables y bloqueadas |
| `filesystem` | tabla de mounts y `statvfs` | tamaño, espacio libre, porcentajes de uso y de inodos, estado de solo lectura por mount |
| `disk` | `/proc/diskstats` | throughput, operaciones, tiempo ocupado, profundidad de cola y latencia por disco |
| `network` | `/proc/net/dev` | throughput, paquetes, errores, descartes y estado del enlace por interfaz |
| `tcp` | `/proc/net/snmp`, `/proc/net/netstat` | conexiones establecidas, retransmisiones, resets y errores, y la proporción de segmentos de datos que se retransmitieron |
| `limits` | `/proc/sys` | niveles de ocupación de las tablas de file handles, de connection tracking y de tareas |
| `cgroup` | archivos de cgroup v2 | working set de memoria frente a su límite, OOM kills, uso de CPU y throttling, pids, presión |
| `process` | `/proc/self` | la memoria, la CPU, los archivos abiertos y los hilos del propio agente |

`sysora_collectors::catalog()` lista cada métrica con su nombre, su unidad y su tipo. Los nombres usan snake case en minúsculas con puntos, la unidad sigue al sufijo (`_bytes`, `_percent`, `_seconds`, `_per_second`), y solo los contadores terminan en `_total`.

Las tasas y los porcentajes que necesitan dos lecturas se producen a partir de la segunda ronda. El intervalo de una tasa se mide con un reloj monotónico que cada recolector lee en su turno, así que un salto del reloj de pared, hacia adelante o hacia atrás, no puede distorsionar una tasa. El reloj de pared solo marca la hora de las muestras.

Un contador que retrocede (un reinicio o un desbordamiento) no produce ningún valor en esa ronda y nunca se sustituye por un cero. El recolector registra la interrupción, y `CollectionReport::discontinuities` la lista para que la serie pueda empezar un nuevo segmento en lugar de salvar el hueco.

## Manejo de fallos y capacidades {#failure-handling-and-capabilities}

`CollectorSet` ejecuta los recolectores en orden y los aísla: un error, o incluso un pánico, en un recolector nunca afecta a los demás. Tras `n` fallos consecutivos, un recolector se omite durante `min(2^(n-1), 32)` rondas, después se reintenta, y un éxito reinicia el backoff.

El conjunto mantiene un registro de capacidades que dice por qué una fuente, o una señal de una fuente, no produce datos:

- `available`: la fuente funciona.
- `degraded`: funciona en parte, o funcionaba antes y ahora falla.
- `unsupported`: este kernel o host no la ofrece (sin PSI, cgroup v1, un contador que el kernel no imprime).
- `denied`: el agente no tiene permiso para leerla.
- `disabled`: la configuración la desactivó.
- `stuck`: una lectura no terminó a tiempo.

Cada estado lleva un código de motivo y desde cuándo se mantiene. `CollectorSet::capabilities` expone el registro, `CollectorSet::status` reporta el estado de cada recolector, y `CollectionReport::changes` lista las transiciones de una ronda, de modo que se avisa al operador una vez cuando algo cambia y no en cada ronda.

Un recolector reporta una señal que no puede proporcionar mediante `CollectContext::notes`, y el conjunto la mantiene registrada mientras el recolector siga anotándola. No se inventa nada en su lugar: la muestra está ausente y el registro dice por qué. Un archivo que el kernel rechaza se anota como `denied`, con su ruta. Un archivo que no existe no se anota donde el recolector lo trata como opcional, como `/sys/devices/system/cpu/online` para `load.per_core_1m`: la serie está ausente y el registro no tiene ninguna entrada para ella. Donde un recolector sabe qué alimenta el archivo, anota en cambio la ausencia: un `/proc/net/netstat` ausente es `unsupported` para `net.tcp_retransmit_percent`, y un archivo ausente en `/proc/pressure` es `unsupported` para las series de su recurso.

`CollectorHealth` se mantiene como un resumen del estado de capacidad: `Healthy` para `available`, `Degraded` para `degraded` y `stuck`, y `Unavailable` para `unsupported`, `denied` y `disabled`.

## Recolectores personalizados {#custom-collectors}

```rust
use sysora_collectors::{CollectContext, CollectError, Collector, CollectorSet};
use sysora_host::HostPaths;
use sysora_telemetry::{Metric, Sample, Timestamp, Unit};

const QUEUE_DEPTH: Metric = Metric::gauge("app.queue_depth", Unit::Count);

struct QueueCollector;

impl Collector for QueueCollector {
    fn name(&self) -> &'static str {
        "queue"
    }

    fn collect(&mut self, context: &CollectContext<'_>) -> Result<Vec<Sample>, CollectError> {
        Ok(vec![Sample::new(&QUEUE_DEPTH, 12.0, context.at)])
    }
}

let mut set = CollectorSet::new().with(QueueCollector);
let paths = HostPaths::system();
let report = set.collect(&paths, Timestamp::now());
assert_eq!(report.samples.len(), 1);
```

## Ajustes {#settings}

```toml
enabled = ["memory", "cpu", "pressure", "filesystem", "disk", "network", "cgroup"]

[filesystem]
mounts_file = "self/mounts"
include_fstypes = ["ext4", "xfs", "overlay"]
exclude_mount_prefixes = ["/proc", "/sys", "/dev", "/var/lib/kubelet/pods"]
max_mounts = 64
probe_deadline = "1s"

[disk]
include_partitions = false
exclude_prefixes = ["loop", "ram", "fd", "sr"]
max_devices = 32

[network]
exclude_names = ["lo"]
exclude_prefixes = ["veth", "docker", "br-", "cni", "cali", "cilium"]
max_interfaces = 32

[cgroup]
include_self = true
paths = ["system.slice/docker-*.scope"]
max_cgroups = 16

[cgroup.names]
enabled = false
socket = "/var/run/docker.sock"
timeout = "500ms"
retry = "30s"
```

Toda clave es opcional y las claves desconocidas se rechazan. El valor por defecto de `enabled` son todos los recolectores.

Los topes `max_*` mantienen acotado el número de series en nodos con mucha actividad. Cuando se alcanza un tope, se conservan las primeras entradas en un orden estable y nada falla. El tope del sistema de archivos cuenta los mounts medidos, así que los mounts que no se pueden leer no ocupan sus huecos, y un tope que deja mounts sin examinar marca el recolector como degradado. El tope de cgroup hace lo mismo y nombra los cgroups que dejó fuera, y una ruta configurada que no existe se reporta en la misma nota.

## Nombres de contenedores {#container-names}

Una ruta en `paths` puede contener `*`, que coincide con cualquier secuencia de caracteres dentro de un componente de la ruta, así que `system.slice/docker-*.scope` sigue a los contenedores que existen. Se expande contra el árbol actual en cada ronda, coincide solo con directorios, ordena las coincidencias por nombre y examina como máximo 4096 entradas por directorio. Un patrón que no coincide con nada no es un error.

Con `enabled = true` en `[cgroup.names]`, el recolector envía una petición `GET /containers/json` al socket Unix del runtime y añade `container=<name>` a toda serie de un scope cuyo último componente de ruta es un identificador de contenedor: 64 dígitos hexadecimales en minúscula, con un prefijo opcional `docker-` o `libpod-` y un sufijo opcional `.scope`. La etiqueta `cgroup` sigue siendo la ruta y la identidad del scope, así que una serie cambia de identidad una vez, cuando aparece su nombre por primera vez.

La consulta está desactivada por defecto, porque el acceso al socket de Docker equivale a root en el host. Se ejecuta en un hilo de corta vida, y una ronda espera por él como máximo `timeout`. Los nombres se guardan en caché, un contenedor sin nombre se vuelve a consultar como máximo una vez por `retry`, y un nombre solo se acepta si coincide con `[A-Za-z0-9][A-Za-z0-9_.-]{0,127}`. Un fallo deja la serie sin nombre y marca el recolector como degradado con `not_present`, `permission_denied`, `deadline_exceeded` o `malformed`. Nunca detiene el recolector. La consulta solo se ejecutó contra Docker, y la API compatible de Podman es **Verify**.

## Contenedores y Kubernetes {#containers-and-kubernetes}

Ejecuta el agente con `hostPID: true` y `hostNetwork: true` para que `/proc` y `/proc/net` describan el nodo, y monta el `/sys/fs/cgroup` y el sistema de archivos raíz del host en solo lectura. Después apunta `HostPaths` a los mounts y lee la tabla de mounts del proceso init del host:

```toml
[filesystem]
mounts_file = "1/mounts"
```

Los puntos de montaje se resuelven por debajo de la raíz del host, así que el recolector de sistema de archivos mide los discos del nodo y no el overlay del contenedor. Un namespace de cgroup privado hace que el cgroup `self` sea la raíz del árbol propio del contenedor. Cuando el agente lee en cambio el árbol de cgroup del host, `/proc/self/cgroup` puede reportar el cgroup raíz, que el kernel marca por la ausencia de `cgroup.events`. Ese scope se etiqueta como `root` y abarca todo el host, y nunca se presenta como el del propio agente.

## Límites {#limits}

- Solo se admite cgroup v2. En un host con cgroup v1, el recolector `cgroup` se reporta como `Unavailable`.
- Los nombres de contenedores necesitan un socket compatible con Docker o Podman. Los runtimes CRI como containerd y CRI-O no se admiten, y sus scopes conservan la ruta del cgroup como única etiqueta.
- Existe como máximo un hilo de consulta de nombres. Una conexión que ni siquiera se puede abrir puede mantenerlo bloqueado hasta que el kernel regrese, y cada ronda lo reporta como `deadline_exceeded`.
- `statvfs` en un sistema de archivos de red colgado se bloquea hasta que el kernel se rinde, así que cada mount se sondea en un hilo de un pool, bajo `probe_deadline`. El pool conserva sus hilos entre rondas y deja inactivos como máximo `max_mounts` de ellos. Un mount que no cumple el plazo se reporta como atascado y retiene un hilo bloqueado hasta que el kernel devuelve la llamada, y no se vuelve a sondear hasta entonces; como máximo puede haber un hilo bloqueado por mount.
- Cada archivo se lee hasta 8 MiB. Un archivo mayor marca el recolector como degradado con el motivo `limited`.
- Un valor que no puede ser una medición se rechaza o se omite, y nunca se recorta al rango: un promedio de carga que no es finito o es negativo, un promedio de presión fuera de 0 a 100, y un recuento de `statvfs` con su bit más alto activado.
- Las cuatro columnas de tiempo de `/proc/diskstats` son de 32 bits en la salida del kernel. Un desbordamiento solo se resuelve con una diferencia modular cuando el valor anterior estaba en la mitad superior del rango y el nuevo en la mitad inferior. Cualquier otra disminución, y cualquier disminución de un recuento de operaciones o de sectores, es un reinicio del contador.
- En un contenedor, la carga, los recuentos de tareas, `vmstat`, PSI y `meminfo` describen el host, a menos que el runtime los virtualice.
- Los nombres de disco, de red y de mount se toman tal como los reporta el kernel, así que los valores de sus etiquetas son tan estables como la nomenclatura del kernel.
