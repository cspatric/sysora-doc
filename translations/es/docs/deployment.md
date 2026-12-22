# Despliegue {#deployment}

El agente de la v0.1 se ejecuta como un servicio de systemd en un host o VM, como un contenedor y como un DaemonSet de Kubernetes que observa su nodo. Los tres ejecutan el mismo `sysora run` con el mismo modelo de configuración. Esta página explica cómo instalar, comprobar, dimensionar, actualizar y eliminar cada uno de ellos.

> Estado. La preversión `v0.1.0-alpha.3` está publicada en GitHub, con un tarball para `x86_64-unknown-linux-musl` y otro para `aarch64-unknown-linux-musl`, cada uno con un archivo SHA-256, y en `ghcr.io/cspatric/sysora` como una imagen multiarquitectura. Nada está firmado. `crates/agent/tests/example_config.rs` comprueba que las dos configuraciones de ejemplo se leen y se validan, y que el ejemplo del host se queda dentro de los directorios que crea la unit de systemd. La imagen amd64 se ejecutó en Docker en un host con el comando de [Un contenedor que se observa a sí mismo](#a-container-that-watches-itself). La instalación de [Bare metal o VM con systemd](#bare-metal-or-vm-with-systemd), a partir de un tarball x86_64 de `0.1.0-alpha.3` empaquetado como lo empaqueta el workflow de release, se ejecutó en una máquina virtual Ubuntu 24.04: el servicio arrancó, cargó los tres modelos del paquete de modelos y pasó `sysora doctor`, y la actualización del paquete de [Actualización](#upgrading) reemplazó el paquete y conservó la copia de seguridad. Aparte de eso, los manifiestos y los comandos de contenedor de esta página no se han ejecutado. Trata como no confirmado lo que está marcado como **Verify**.

| Dónde | Archivos | El agente ve |
| --- | --- | --- |
| Un host o VM con systemd | `deploy/systemd/sysora.service`, `deploy/config/sysora.toml` | El host. |
| Un contenedor | `Dockerfile` | El contenedor, o el host si le das mounts del host. |
| Un nodo de Kubernetes | `deploy/kubernetes/` | El nodo, mediante mounts del host. |

El agente solo lee el host. Escribe su propio archivo de estado y, si los configuras, archivos de registros. No abre ningún puerto, no hace ninguna llamada de red y no necesita ninguna capacidad. Las razones están en el [ADR 0008](adr/0008-cloud-native-agent-contract.md). La única excepción opcional son los [Nombres de contenedores](#container-names): cuando los activas, el agente envía una solicitud de lectura al socket Unix del runtime de contenedores.

## Bare metal o VM con systemd {#bare-metal-or-vm-with-systemd}

Instala el binario, la unit, la configuración de ejemplo y el paquete de modelos desde un release. Un tarball de release `sysora-v<version>-<target>.tar.gz`, como los dos de `v0.1.0-alpha.3`, contiene el binario, `LICENSE`, `README.md`, `sysora.service` y `sysora.toml` en un solo directorio, para `x86_64-unknown-linux-musl` o `aarch64-unknown-linux-musl`. Desde `v0.1.0-alpha.3`, el directorio también contiene el paquete de modelos `sysora-trained` en `share/sysora/models`: su `manifest.toml`, tres archivos de pesos y su `NOTICE`. Descarga el tarball junto con el archivo `.sha256`, compruébalo e instala los archivos:

```console
$ VERSION=0.1.0-alpha.3
$ NAME=sysora-v$VERSION-$(uname -m)-unknown-linux-musl
$ BASE=https://github.com/cspatric/sysora/releases/download/v$VERSION
$ curl -fsSL -O $BASE/$NAME.tar.gz -O $BASE/$NAME.tar.gz.sha256
$ sha256sum --check $NAME.tar.gz.sha256
$ tar -xzf $NAME.tar.gz
$ cd $NAME
$ sudo install -m 0755 sysora /usr/bin/sysora
$ sudo install -D -m 0644 sysora.toml /etc/sysora/sysora.toml
$ sudo sysora models install --config /etc/sysora/sysora.toml share/sysora/models
$ sudo install -m 0644 sysora.service /etc/systemd/system/sysora.service
$ sudo systemctl daemon-reload
$ sudo systemctl enable --now sysora
```

`sysora models install` comprueba el digest de cada archivo de pesos, copia el paquete de modelos a `models.dir`, `/usr/share/sysora/models` en la configuración de ejemplo, e imprime los modelos que se cargan. Rechaza un directorio que ya contiene archivos; consulta [Actualización](#upgrading). Omite esa línea para ejecutar solo con los observadores estadísticos.

Si prefieres compilar desde el código fuente, instala los archivos del repositorio:

```console
$ cargo build --release --locked -p sysora-cli
$ sudo install -m 0755 target/release/sysora /usr/bin/sysora
$ sudo install -D -m 0644 deploy/config/sysora.toml /etc/sysora/sysora.toml
$ sudo sysora models install --config /etc/sysora/sysora.toml models/sysora-trained
$ sudo install -m 0644 deploy/systemd/sysora.service /etc/systemd/system/sysora.service
$ sudo systemctl daemon-reload
$ sudo systemctl enable --now sysora
```

El checksum detecta una descarga dañada. Nada está firmado, así que no muestra quién publicó el archivo.

La unit ejecuta `/usr/bin/sysora run --config /etc/sysora/sysora.toml`. Compruébalo:

```console
$ systemctl status sysora
$ sysora doctor
$ sysora status
$ sysora health
```

`sysora doctor`, `status` y `health` leen `/etc/sysora/sysora.toml` sin ninguna opción, porque existe, así que miran el mismo archivo de estado que el servicio. Cuando los ejecutas como un usuario normal que tiene un archivo en `~/.config/sysora/sysora.toml`, ese archivo se lee primero, así que pasa `--config /etc/sysora/sysora.toml` para mirar el servicio.

La configuración de ejemplo, `deploy/config/sysora.toml`, mantiene los valores por defecto de los recolectores y las reglas. Se ejecuta cada 10 segundos, escribe los registros en stdout y en un archivo rotativo, `/var/log/sysora/records.jsonl` (32 MiB por archivo, 5 conservados), y mantiene el archivo de estado en `/run/sysora/status.json`. Bajo systemd, stdout y stderr van al journal, así que `journalctl -u sysora -o cat` muestra registros y logs juntos, y el archivo contiene solo los registros.

La unit está reforzada:

| Ajuste | Efecto |
| --- | --- |
| `DynamicUser=yes` | Se ejecuta como un usuario transitorio sin privilegios. No hay que crear ninguna cuenta. |
| `RuntimeDirectory=sysora`, `LogsDirectory=sysora`, `StateDirectory=sysora` | Crea `/run/sysora` (archivo de estado), `/var/log/sysora` (sink de archivo) y `/var/lib/sysora` para el usuario. El agente escribe en los dos primeros, y en `/var/lib/sysora` solo cuando el grabador está activado, porque la ruta por defecto del trace es `/var/lib/sysora/trace.jsonl`. |
| `NoNewPrivileges=yes`, `CapabilityBoundingSet` y `AmbientCapabilities` vacíos | Ningún privilegio y ninguna capacidad. |
| `ProtectSystem=strict`, `ProtectHome=yes`, `PrivateTmp=yes`, `PrivateDevices=yes` | El sistema de archivos queda de solo lectura, salvo los directorios de arriba. |
| `ProtectKernelTunables`, `ProtectKernelModules`, `ProtectKernelLogs`, `ProtectControlGroups`, `ProtectClock`, `ProtectHostname` | Las interfaces del kernel quedan de solo lectura u ocultas. |
| `RestrictAddressFamilies=AF_UNIX`, `IPAddressDeny=any` | Sin red. El agente no hace ninguna llamada de red. `AF_UNIX` sigue permitido, lo que necesita la consulta opcional de nombres de contenedores. **Verify** esto con esta unit; consulta [Nombres de contenedores](#container-names). |
| `RestrictNamespaces`, `RestrictRealtime`, `RestrictSUIDSGID`, `LockPersonality`, `MemoryDenyWriteExecute` | Más restricciones sobre lo que puede hacer el proceso. |
| `SystemCallFilter=@system-service` sin `@privileged` ni `@resources` | Solo las llamadas que necesita un servicio normal. |
| `MemoryMax=256M`, `TasksMax=64` | Techos de recursos. Consulta [Dimensionamiento de recursos](#resource-sizing). |
| `Restart=on-failure`, `RestartSec=5s`, `TimeoutStopSec=15s` | Se reinicia tras un fallo, y se detiene en 15 segundos como máximo. |

La unit no usa un watchdog de systemd, así que systemd no reinicia un agente bloqueado. Ejecuta `sysora health` desde tu monitoreo si necesitas eso.

`ExecStart` debe apuntar al binario nativo, no al launcher de npm. El launcher es un proceso de Node, y bajo `MemoryDenyWriteExecute=yes` Node se detiene al arrancar con un error fatal de V8 (comprobado con Node 22.22.2 en una unit transitoria de `systemd-run` que define solo esa opción). Los tarballs del release y la imagen de contenedor llevan el binario sin Node, y el paquete de plataforma `@sysora/cli-linux-x64` o `@sysora/cli-linux-arm64` contiene el mismo archivo.

## Sin acceso root {#without-root-access}

Para probar el agente en un host donde no puedes, o no quieres, instalar un servicio, ejecútalo como un usuario normal desde tu directorio home. No cambia nada fuera de ese directorio, y el agente no abre ningún puerto.

```console
$ mkdir -p ~/sysora/bin ~/sysora/data
$ install -m 0755 sysora ~/sysora/bin/sysora
```

Escribe `~/sysora/sysora.toml` con rutas absolutas, porque el archivo no expande `~`. Desde `0.1.0-alpha.2`, `sysora init --output ~/sysora/sysora.toml` puede escribir por ti las rutas del archivo de estado, los registros y el trace, pero no pide los límites de tamaño de los archivos ni el directorio de modelos, así que este archivo los define a mano:

```toml
[agent]
interval = "10s"

[models]
enabled = true
dir = "/home/me/sysora/models"

[[sinks]]
kind = "file"
path = "/home/me/sysora/data/records.jsonl"
max_bytes = 8388608
keep = 3

[status]
path = "/home/me/sysora/data/status.json"

[recorder]
enabled = true
path = "/home/me/sysora/data/trace.jsonl"
max_bytes = 16777216
keep = 2
```

Pon el paquete de modelos del tarball donde apunta `models.dir`, o deja fuera la sección `[models]` para ejecutar solo con los observadores estadísticos:

```console
$ ~/sysora/bin/sysora --config ~/sysora/sysora.toml models install share/sysora/models
```

Inícialo con baja prioridad, desvinculado de tu sesión, con un techo en su espacio de direcciones, y pregúntale cómo va:

```console
$ (ulimit -v 1048576; setsid -f nohup nice -n 10 ionice -c3 \
    ~/sysora/bin/sysora --config ~/sysora/sysora.toml run \
    > ~/sysora/data/agent.out 2> ~/sysora/data/agent.log < /dev/null)
$ ~/sysora/bin/sysora --config ~/sysora/sysora.toml doctor
$ ~/sysora/bin/sysora --config ~/sysora/sysora.toml status
```

Para detenerlo, ejecuta `pkill -u "$USER" -x sysora`, y `rm -rf ~/sysora` elimina todo lo que escribió.

`sysora agent start` es la forma más corta de ejecutar el agente como el usuario actual sin un gestor de servicios. Inicia `sysora run` en segundo plano con la misma configuración, guarda su salida en `agent.log` en el directorio de estado y vuelve cuando el agente ha reportado su estado. El directorio de estado es `~/.local/state/sysora` salvo que `XDG_STATE_HOME` esté definido, así que `rm -rf ~/sysora` no elimina el log. `sysora status` muestra el agente, y `sysora stop` lo detiene. Ambos comandos encuentran el agente a través del archivo de estado, así que `[status] enabled` debe ser `true`, y `agent start` se niega a iniciar cuando no puede escribir ese archivo. El `status.path` integrado, `/run/sysora/status.json`, está en un directorio que un usuario normal no puede crear, así que conserva la sección `[status]` del archivo de arriba. `agent start` no fija prioridad ni límite, cosa que sí hace el comando de arriba. [`agent start`](cli.md#agent-start) y [`agent stop` y `stop`](cli.md#agent-stop-and-stop) tienen los detalles.

Bajo systemd, usa `systemctl` y no estos comandos. La unit define `DynamicUser=yes` y `Restart=on-failure`, así que el agente es un proceso del servicio y de otro usuario. Un usuario normal no puede detenerlo con `sysora stop`, que se niega con `not allowed to stop process <pid>: it belongs to another user, run this command as that user or as root`. Usa `sudo systemctl start sysora` y `sudo systemctl stop sysora`. **Verify.** `sysora agent start` y `sysora stop` no se ejecutaron contra la unit, y la negativa se deduce del usuario de la unit y del error que devuelve `kill`.

Para observar contenedores, lista sus cgroups en `[collectors.cgroup]`. Con Docker y el driver de cgroup de systemd, un contenedor es la ruta `system.slice/docker-<id>.scope` por debajo de la raíz del cgroup, y la etiqueta `cgroup` de sus series es esa ruta. Un contenedor recibe un identificador nuevo cada vez que se vuelve a crear, así que una ruta con el identificador antiguo se reporta como no encontrada en cada ronda. Usa `system.slice/docker-*.scope` en su lugar, que sigue a los contenedores que existen; consulta [Comodines en rutas de cgroup](configuration.md#wildcards-in-cgroup-paths). Por defecto el agente no traduce el identificador a un nombre de contenedor. [Nombres de contenedores](#container-names) lo activa, a cambio de dejar que el usuario del agente abra el socket de Docker. Los archivos de cgroup son legibles por cualquier usuario, así que medirlos no requiere ningún privilegio.

Lo que se pierde, en comparación con la unit de arriba:

- Nada del hardening. El agente se ejecuta con todo lo que puede hacer su usuario, y solo lee.
- Sin reinicio tras un fallo y sin inicio al arrancar el sistema.
- Ningún techo de cgroup. `ulimit` limita el espacio de direcciones y no la memoria residente, y `nice` e `ionice` solo bajan su prioridad.
- Solo lo que tu usuario puede leer. Un mount que el kernel se niega a medir se reporta como `denied` y no se adivina.

Se ejecutó así en una máquina virtual Ubuntu 24.04 en AWS con dos vCPU y 3,7 GB de memoria, junto a seis contenedores. Usó 5,9 MiB de memoria residente y unos 50 milisegundos de CPU en sus tres primeros minutos, y `sysora doctor` pasó todas las comprobaciones. Es una sola máquina y unos pocos minutos, y no dice nada sobre un host con mucha carga.

## Contenedores con Docker {#containers-with-docker}

El `Dockerfile` construye un binario estático musl y lo pone en una imagen distroless que se ejecuta como el usuario 65532. La imagen contiene `/usr/local/bin/sysora`, el paquete de modelos `sysora-trained` en `/usr/share/sysora/models` y un `/run/sysora` que pertenece a ese usuario. El build comprueba los digests del paquete de modelos con el binario que acaba de compilar, y falla cuando alguno no coincide. La imagen no contiene shell. Su entrypoint es `sysora` con el comando `run`, así que un `docker run` a secas usa los valores por defecto integrados. Su `HEALTHCHECK` ejecuta `sysora health`.

La imagen de la preversión está en `ghcr.io` para `linux/amd64` y `linux/arm64`. Descárgala, o construye una:

```console
$ docker pull ghcr.io/cspatric/sysora:0.1.0-alpha.3
$ make docker
```

`make docker` aplica el tag `ghcr.io/cspatric/sysora:dev`. `make docker TAG=<tag>` define otro tag, y `IMAGE=<name>` otro nombre. Usa `:dev` en los comandos de abajo para ejecutar tu propio build. El workflow de release publica `ghcr.io/cspatric/sysora` para `linux/amd64` y `linux/arm64` cuando se sube un tag `v*`.

### Un contenedor que se observa a sí mismo {#a-container-that-watches-itself}

```console
$ docker run -d --name sysora --restart unless-stopped \
    --read-only --tmpfs /run/sysora:size=16m,uid=65532,gid=65532 \
    --cap-drop ALL --security-opt no-new-privileges \
    ghcr.io/cspatric/sysora:0.1.0-alpha.3
```

El sistema de archivos raíz es de solo lectura. La única escritura del agente es el archivo de estado, en un pequeño volumen en memoria en `/run/sysora`. Los registros están en `docker logs sysora`, y los logs también.

El agente reporta `fs.read_only` como 1 para la raíz de este contenedor y para `/etc/hostname`, que Docker monta en él, y no genera ningún hallazgo para ellos: `storage.read_only` se dispara cuando un sistema de archivos pasa a solo lectura mientras el agente lo observa. `0.1.0-alpha.2` generó una advertencia y abrió un incidente de almacenamiento para ellos en el primer minuto.

`uid=65532,gid=65532` le da el volumen al usuario de la imagen. Sin esas dos opciones, en Docker 29.9.0 el agente no pudo escribir allí el archivo de estado: registró una advertencia, y la comprobación de salud nunca pasó. Con ellas, el contenedor estaba saludable 45 segundos después de iniciarse, y `sysora health` salió con 0.

Este contenedor se describe a sí mismo: su propio cgroup, su network namespace y los mounts que tiene. Sirve para probar el agente. Para describir un host, dale la vista del host.

### Un contenedor que observa su host {#a-container-that-watches-its-host}

Copia `deploy/kubernetes/sysora.toml` a `sysora.toml`. Define las tres rutas y el archivo de mounts para la observación del nodo, como se explica en [Observar un nodo desde un contenedor](configuration.md#observing-a-node-from-a-container). Después:

```console
$ docker run -d --name sysora --restart unless-stopped \
    --read-only --tmpfs /run/sysora:size=16m,uid=65532,gid=65532 \
    --cap-drop ALL --security-opt no-new-privileges \
    --pid host --network host \
    -v /:/host:ro,rslave -v /sys:/host/sys:ro \
    -v "$PWD/sysora.toml:/etc/sysora/sysora.toml:ro" \
    ghcr.io/cspatric/sysora:0.1.0-alpha.3 run --config /etc/sysora/sysora.toml
```

- `--pid host` hace que `/proc` liste los procesos del nodo, y hace que `1/mounts` sea la tabla de mounts del nodo. `--network host` hace que `/proc/net` sea el del nodo.
- Los dos mounts de solo lectura le dan al agente la raíz del nodo y `/sys`. `rslave` hace que los mounts creados después en el nodo aparezcan en el contenedor. Necesita que `/` en el nodo sea un mount compartido, que systemd configura por defecto. Si Docker rechaza la opción, quita `,rslave` y reinicia el contenedor después de montar nuevos sistemas de archivos en el nodo. **Verify** en tu distribución.
- La configuración se monta en `/etc/sysora/sysora.toml`, la ubicación por defecto, así que el `HEALTHCHECK` de la imagen la encuentra sin ninguna opción.

Los bind mounts de solo lectura de `/` son una exposición deliberada. Lee antes [Trade-offs de seguridad de los mounts del host](#security-trade-offs-of-host-mounts).

Míralo con `docker logs sysora`, `docker exec sysora /usr/local/bin/sysora doctor` y `docker inspect --format '{{.State.Health.Status}}' sysora`.

### Lo que un contenedor no puede ver {#what-a-container-cannot-see}

El agente describe lo que muestran sus namespaces y mounts. Sin los ajustes de arriba:

| Falta | Efecto |
| --- | --- |
| `--pid host` | `/proc/1/mounts` y `/proc/self/mounts` son los del contenedor. Las series del sistema de archivos describen los mounts propios del contenedor, sobre todo su raíz overlay. |
| `--network host` | Las series `net.*` describen las interfaces del contenedor, como `eth0`, y `net.tcp_*` describe el network namespace del contenedor, no el del nodo. |
| el `/` y el `/sys` del nodo | El recolector de sistemas de archivos solo puede medir los mounts a los que llega. El recolector de cgroup ve el cgroup del propio agente, con la etiqueta `self`, y no la jerarquía del nodo. Los archivos DMI, que detectan el proveedor de nube, se leen del `/sys` del contenedor. |
| un usuario que pueda entrar en los directorios por encima de un mount | `statvfs` necesita permiso de búsqueda en todos los directorios de la ruta. El agente se ejecuta como un usuario sin privilegios, así que un mount por debajo de un directorio en el que ese usuario no puede entrar, como un directorio `0700` propiedad de root, no se mide. Un mount de otro tipo marca el recolector como degradado; un mount `overlay` ilegible que no sea `/` no lo hace, porque el sistema de archivos que hay debajo se mide en su propio mount. **Verify** en tus nodos. |

Los archivos globales del sistema, como `meminfo`, `stat`, `loadavg`, `vmstat`, `diskstats` y los archivos de presión, no están aislados por namespace, así que normalmente describen el nodo incluso desde un contenedor normal. Un runtime que virtualiza `/proc`, por ejemplo con LXCFS, cambia eso. **Verify** en tu runtime.

Algunas cosas nunca son visibles, con ningún ajuste, en la v0.1. El agente no lee ningún otro proceso: el recolector de procesos lee solo el `/proc/self` del propio agente. No lee ningún log del kernel ni ningún journal, y no tiene eBPF. No puede ver dentro de otros contenedores, ni de otros nodos. El agente mide otros cgroups solo si los listas en `collectors.cgroup.paths`.

## Kubernetes {#kubernetes}

`deploy/kubernetes/` contiene los manifiestos, y `kustomization.yaml` los une:

| Archivo | Qué crea |
| --- | --- |
| `namespace.yaml` | El namespace `sysora`, con la etiqueta `pod-security.kubernetes.io/enforce: privileged`. |
| `serviceaccount.yaml` | La service account `sysora`, sin ningún token de API montado. |
| `daemonset.yaml` | El DaemonSet `sysora-agent`. |
| `sysora.toml` | La configuración del agente. Kustomize la convierte en el ConfigMap `sysora-config`. |
| `kustomization.yaml` | Construye los cuatro de arriba y define la imagen. |

Kustomize añade un hash del archivo al nombre del ConfigMap y escribe el mismo nombre en el DaemonSet. Por eso un cambio en `sysora.toml` cambia la plantilla del pod, y el siguiente `kubectl apply -k` hace un rolling update de los agentes, que es como entra en vigor una configuración nueva.

El namespace lleva la etiqueta `privileged` porque el pod usa namespaces del host y volúmenes `hostPath`, que los perfiles de Pod Security baseline y restricted no permiten. Mantén el namespace dedicado al agente.

```mermaid
flowchart LR
  subgraph NODE["Nodo"]
    NROOT["Raíz del nodo"]
    NSYS["Sys del nodo"]
    NPROC["Procesos y red del nodo"]
  end
  subgraph POD["Pod sysora-agent"]
    HOST["/host, solo lectura"]
    HSYS["/host/sys, solo lectura"]
    PROC["/proc del nodo"]
    CONF["/etc/sysora, desde el ConfigMap"]
    AG["sysora run"]
    RUN["/run/sysora, en memoria"]
  end
  NROOT -- "montado" --> HOST
  NSYS -- "montado" --> HSYS
  NPROC -- "hostPID y hostNetwork" --> PROC
  HOST --> AG
  HSYS --> AG
  PROC --> AG
  CONF --> AG
  AG -- "escribe el archivo de estado" --> RUN
```

### Instalación {#install}

El tag de la imagen en `deploy/kubernetes/kustomization.yaml` es `0.1.0-alpha.3`, la imagen de la preversión en `ghcr.io`, y el DaemonSet hace referencia a la imagen `ghcr.io/cspatric/sysora` sin tag. Para ejecutar tu propio build, súbelo a un registry desde el que tu clúster pueda descargarlo, y cambia la entrada `images` de `kustomization.yaml` por tu imagen:

```yaml
images:
  - name: ghcr.io/cspatric/sysora
    newName: registry.example.com/sysora
    newTag: 0.1.0
```

Los tags de imagen del workflow de release son la versión sin la `v` inicial. Para la preversión `v0.1.0-alpha.1`, el registry lista un tag, `0.1.0-alpha.1`, sin `latest` y sin `major.minor`. El workflow también pide `major.minor` y `latest=auto`, que un release que no sea una preversión debería producir. Eso no se ha ejecutado, así que **Verify** en el primer release estable. Aplícalo:

```console
$ kubectl apply -k deploy/kubernetes
$ kubectl -n sysora rollout status daemonset/sysora-agent
$ kubectl -n sysora logs daemonset/sysora-agent
$ kubectl -n sysora exec daemonset/sysora-agent -- /usr/local/bin/sysora doctor
```

`kubectl logs` muestra registros y logs juntos. La configuración de `deploy/kubernetes/sysora.toml` escribe los logs en JSON, así que cada línea es JSON: un registro tiene un campo `record`, y un log tiene `timestamp`, `level` y `fields`. El runtime de contenedores también marca cada línea con el stream, stdout para los registros y stderr para los logs, que un recolector de logs puede usar para enrutar.

### Lo que define el DaemonSet {#what-the-daemonset-sets}

| Ajuste | Valor |
| --- | --- |
| Dónde se ejecuta | Todos los nodos Linux. `tolerations` tolera cualquier taint. |
| Namespaces del host | `hostPID: true` y `hostNetwork: true`, con `dnsPolicy: ClusterFirstWithHostNet`. |
| Usuario | `runAsNonRoot`, uid y gid 65532. |
| Contenedor | `allowPrivilegeEscalation: false`, `readOnlyRootFilesystem: true`, todas las capacidades eliminadas, `seccompProfile: RuntimeDefault`. |
| Acceso a la API | `automountServiceAccountToken: false`. El agente nunca llama a la API. |
| Identidad | `NODE_NAME`, `POD_NAME` y `POD_NAMESPACE` de la downward API, así que los registros llevan el nodo, el pod y el namespace sin una llamada a la API. |
| Mounts | El ConfigMap en `/etc/sysora`, de solo lectura. Un `emptyDir` en memoria, de 16Mi, en `/run/sysora`. El `/` del nodo en `/host`, de solo lectura, con propagación `HostToContainer`. El `/sys` del nodo en `/host/sys`, de solo lectura. |
| Recursos | Requests de 20m de CPU y 64Mi de memoria. Un límite de memoria de 256Mi y ningún límite de CPU. Consulta [Dimensionamiento de recursos](#resource-sizing). |
| Probes | Probes de startup, liveness y readiness, y los tres ejecutan `sysora health`. Consulta [Probes de salud](#health-probes). |
| Actualizaciones | Rolling update, un nodo a la vez, y un periodo de gracia de 15 segundos. |

La configuración es `deploy/kubernetes/sysora.toml`: un intervalo de 10 segundos, `paths.root = "/host"`, `paths.proc = "/proc"`, `paths.sys = "/host/sys"`, `mounts_file = "1/mounts"`, registros solo en stdout, logs en JSON y el archivo de estado en el volumen en memoria.

El recolector de cgroup mide por defecto el cgroup del propio agente. Para medir otros cgroups del nodo, lista sus rutas en `collectors.cgroup.paths`, como máximo `max_cgroups` de ellas. Una ruta puede contener `*`; consulta [Comodines en rutas de cgroup](configuration.md#wildcards-in-cgroup-paths). Los scopes de los contenedores de un nodo conservan la ruta del cgroup como única etiqueta; consulta [Nombres de contenedores](#container-names).

## Nombres de contenedores {#container-names}

Por defecto, las series de un contenedor llevan solo la ruta del cgroup, que contiene el identificador del contenedor. Con `[collectors.cgroup.names]` activado, el agente también lee el nombre del contenedor desde el runtime y las series obtienen una etiqueta `container`. Los ajustes y las reglas están en [configuration.md](configuration.md#collectorscgroupnames).

### El acceso al socket equivale a root {#access-to-the-socket-is-equivalent-to-root}

El agente le pide al runtime la lista de contenedores a través de su socket Unix, `/var/run/docker.sock` por defecto, y esa es la única solicitud que envía. Pero quien pueda conectarse al socket de Docker puede pedirle cualquier cosa a Docker, incluido un contenedor nuevo que monte el sistema de archivos raíz del host. **El acceso al socket de Docker equivale a root en el host.** Por eso el ajuste está desactivado por defecto, y por eso deberías activarlo solo donde aceptes que el usuario del agente tenga ese permiso. También debilita el hardening de la unit de arriba: `NoNewPrivileges` y un conjunto de capacidades vacío limitan lo que hace el propio proceso del agente, y no limitan lo que hace en su nombre un runtime al que pueda llegar.

Donde esté disponible, prefiere un proxy de filtrado de solo lectura delante del socket: un servicio pequeño que expone `GET /containers/json` y rechaza cualquier otra solicitud. Da al agente acceso al socket del proxy y no al del runtime, y apunta `socket` hacia él. El agente no necesita nada más del runtime. Esta página no nombra ningún producto, y el agente no se probó con un proxy.

### Un servicio de systemd {#a-systemd-service}

El socket pertenece a un grupo, `docker` por defecto. Averigua cuál es y añade ese grupo al servicio con un drop-in, que deja intacta la unit instalada:

```console
$ stat -c '%G' /var/run/docker.sock
docker
$ sudo systemctl edit sysora
```

En el editor, escribe:

```ini
[Service]
SupplementaryGroups=docker
```

Activa el ajuste en `/etc/sysora/sysora.toml` y luego ejecuta `sudo systemctl restart sysora`:

```toml
[collectors.cgroup]
paths = ["system.slice/docker-*.scope"]

[collectors.cgroup.names]
enabled = true
```

`sysora status` muestra lo que vio el servicio: un socket ausente se reporta como `not_present` y una conexión rechazada como `permission_denied`, en la nota de la fuente `cgroup`. `sysora doctor` se ejecuta como el usuario que lo lanza, así que te dice si ese usuario puede abrir el socket y no si puede hacerlo el servicio.

La consulta se ejecutó en un host de desarrollo, como un usuario normal del grupo `docker`, contra Docker con el driver de cgroup de systemd. `SupplementaryGroups=` junto con `DynamicUser=yes`, y la conexión a través de la unit reforzada (`ProtectSystem=strict`, `RestrictAddressFamilies=AF_UNIX`), no se ejecutaron, porque necesitan root en un host de prueba. **Verify** ambos. Para quitar el ajuste, borra el drop-in y define `enabled = false`.

### Sin acceso root {#without-root-access-1}

La instalación como usuario normal también puede usar nombres. Tu usuario debe poder abrir el socket, lo que normalmente significa estar en el grupo `docker`, y ese es el mismo permiso equivalente a root. Un usuario que no está en el grupo ve `permission_denied` en la nota de la fuente `cgroup`, las series quedan sin nombre, y las demás series no se ven afectadas.

### Podman, contenedores y Kubernetes {#podman-containers-and-kubernetes}

- **Podman.** El servicio de API de Podman ofrece un socket compatible con Docker. Define `socket` con su ruta. El agente quita la `/` inicial de los nombres de Docker y acepta los de Podman sin ella, pero esto se probó contra un servidor falso y no contra Podman, rootful o rootless. **Verify**.
- **El agente en un contenedor.** El socket tiene que montarse en el contenedor, lo que le da al contenedor el mismo permiso equivalente a root, y `socket` es la ruta dentro del contenedor y no se reubica bajo `paths.root`. Los comandos y los manifiestos de esta página no hacen esto. **Verify** antes de usarlo.
- **Kubernetes.** Los nodos ejecutan runtimes CRI. Sus scopes se llaman como `cri-containerd-<id>.scope`, que el agente no consulta, y no habla el CRI. Las etiquetas siguen siendo la ruta del cgroup. Un comodín sigue seleccionando cgroups, pero la estructura bajo `kubepods.slice` depende de la versión de Kubernetes y del driver de cgroup, así que comprueba las rutas en tu nodo. **Verify**.

## Instalar un paquete de modelos {#installing-a-model-pack}

El release incluye un paquete de modelos, `sysora-trained`, con tres modelos Nano y solo evidencia del Lab ([la ficha del modelo](../models/sysora-trained/README.md)). La imagen de contenedor y una instalación con el tarball lo ponen en `/usr/share/sysora/models`, y una instalación con npm lo guarda junto al binario. Sin un paquete de modelos, el agente se ejecuta con sus observadores estadísticos. Un paquete de modelos es un directorio con `manifest.toml` y un archivo `.safetensors` por modelo. Consulta [El paquete de modelos](observers.md#the-model-pack).

1. Pon el directorio donde apunta `models.dir`, `/usr/share/sysora/models` por defecto. `sysora models install <dir>` lo hace: verifica el paquete de modelos, copia el manifiesto y los archivos que lista, y comprueba la copia. Necesita un `models.dir` en el que el usuario pueda escribir, así que un usuario normal define `models.dir` como un directorio propio. Con `--force` reemplaza un paquete que ya esté allí y conserva el directorio antiguo como `<models.dir>.bak-YYYYMMDD-HHMMSS`.
2. Compruébalo: `sysora models verify` compara todos los digests, y `sysora models list` muestra qué modelos se cargan dentro de `models.memory_budget_mb`. `models install` imprime la misma tabla.
3. Reinicia el agente. La configuración y el paquete de modelos se leen una vez al arrancar, y recargar es Conceptual. No envíes `SIGHUP` para pedir una recarga: el agente no lo maneja, y la señal termina el proceso.

`sysora doctor` y la línea `models` de `sysora status` muestran el resultado. Un paquete de modelos que falla una comprobación se rechaza y el agente sigue funcionando.

La imagen de contenedor lleva `sysora-trained` en `/usr/share/sysora/models`. Para ejecutar otro paquete de modelos en un contenedor, móntalo de solo lectura sobre ese directorio, lo que oculta el paquete de la imagen, o en el `models.dir` de tu configuración. Un ConfigMap admite como máximo 1 MiB, así que sirve para un manifiesto y no para pesos: entrega el paquete de modelos como un volumen que tu plataforma rellene. Nada descarga un paquete de modelos por ti. Un comando `sysora models pull` es Conceptual.

## Notas sobre la nube {#cloud-notes}

La detección del entorno funciona sin conexión. Lee archivos locales y variables de entorno, y nunca llama a un servicio de metadatos de la instancia ni a la API de Kubernetes. Usa los archivos DMI de `/sys/class/dmi/id`, el flag `hypervisor` de `/proc/cpuinfo`, el texto del cgroup del proceso 1 y del agente, archivos marcadores como `/.dockerenv` y algunas variables de entorno. Un probe que no encuentra nada dice desconocido, y eso no es un error.

| Nube | Qué la identifica, en orden | Etiqueta |
| --- | --- | --- |
| AWS | El `sys_vendor` o el `bios_vendor` del DMI es `Amazon EC2`; o `product_version` o `product_name` menciona `amazon`; o `/sys/hypervisor/uuid` empieza con `ec2` (instancias Xen antiguas). Indicios más débiles cuando el DMI no dice nada: `AWS_EXECUTION_ENV` o `AWS_REGION`. | `cloud.provider=aws`, y `cloud.instance_id` cuando la asset tag de la placa contiene un identificador `i-` |
| Google Cloud | El `product_name` del DMI es `Google Compute Engine`, o el `sys_vendor` es `Google`. Un indicio más débil: `K_SERVICE`. | `cloud.provider=gcp` |
| Azure | La asset tag fija del chasis de Azure en el DMI, o `sys_vendor` con `Microsoft Corporation` y `product_name` con `Virtual Machine`. Indicios más débiles: `CONTAINER_APP_NAME` o `WEBSITE_SITE_NAME`. | `cloud.provider=azure` |

Oracle Cloud, Hetzner, Alibaba Cloud, Vultr, DigitalOcean y OpenStack se reconocen a partir del DMI de la misma manera. El DMI siempre prevalece sobre un indicio de variable de entorno.

`sysora doctor` y `sysora status` imprimen el resultado en la línea `environment`. En una VM normal dice, por ejemplo, `aws virtual machine`, `gcp virtual machine` o `azure virtual machine`. En un pod añade la carga de trabajo: `aws virtual machine, kubernetes pod sysora-agent-x7k2p in namespace sysora on node ip-10-0-3-17 (containerd)`. Los mismos datos son las etiquetas `resource` de cada registro, cada una presente solo cuando se conoce: `cloud.provider`, `cloud.instance_id`, `orchestrator`, `container.runtime`, `virtualization`, `host.name`, `k8s.namespace` y `k8s.pod`.

Como no se obtiene nada de fuera, el agente no puede reportar la región, la zona, el tipo de instancia, los tags, ni la cuenta, el proyecto o la suscripción. El ID de instancia de AWS aparece solo cuando la plataforma lo pone en el DMI, y solo para AWS. Una VM cuyos datos de DMI están ocultos o son genéricos recibe el proveedor `unknown`. Aun así se reporta como máquina virtual cuando `/proc/cpuinfo` tiene el flag `hypervisor`. En ARM, donde `/proc/cpuinfo` no tiene una línea `flags`, la virtualización es `unknown`.

En Kubernetes administrado, los nodos son VM, así que la detección funciona a partir del DMI del nodo cuando el `/sys` del nodo está montado y `paths.sys` apunta a él, como en el DaemonSet. Sin ese mount, el pod lee el DMI de su propio `/sys`, que depende del runtime. **Verify** en nodos de EKS, GKE y AKS.

## Probes de salud {#health-probes}

`sysora health` lee el archivo de estado. No imprime nada y sale con 0 cuando el agente se está ejecutando y el archivo no tiene más de tres intervalos. En caso contrario imprime una línea por stderr y sale con 1. Consulta [cli.md](cli.md#health).

| Plataforma | Probe |
| --- | --- |
| systemd | Ninguno integrado. Ejecuta `sysora health` desde tu monitoreo. |
| Docker | El `HEALTHCHECK` de la imagen: `sysora health` cada 30 segundos, con un timeout de 5 segundos, un periodo de inicio de 30 segundos y 3 reintentos. |
| Kubernetes | Tres probes exec que ejecutan `/usr/local/bin/sysora health`. Startup: cada 5 segundos, 12 fallos permitidos. Liveness: cada 20 segundos, 3 fallos. Readiness: cada 10 segundos, 3 fallos. Cada uno tiene un timeout de 5 segundos. |

Con el intervalo por defecto, un archivo de estado con más de 30 segundos de antigüedad está desactualizado. Un agente cuyo bucle se ha bloqueado falla sus probes a partir de entonces, y el kubelet reinicia el contenedor cuando el liveness probe ha fallado tres veces seguidas. El límite sigue el intervalo que el agente escribió en el archivo, así que cambiar `agent.interval` lo mueve. El probe y el agente deben leer el mismo `status.path`: conserva la ubicación por defecto, o pasa el mismo `--config` o `SYSORA_CONFIG` a ambos.

El archivo de estado demuestra que el bucle gira. No demuestra que los sinks hayan entregado los registros. Los fallos de entrega aparecen como `sinks ... failing` en `sysora status`, como `agent.sink_errors_total` y como la regla por defecto `agent.sink_errors`.

## Dimensionamiento de recursos {#resource-sizing}

Las metas están en [Observabilidad](observability.md#initial-targets-to-validate-not-guarantees). Son metas que hay que validar, no mediciones:

- El agente sin modelos: como máximo 100 MB de memoria residente.
- Modelos: hasta otros 100 MB en total, como techo. El [ADR 0004](adr/0004-host-model-memory-budget.md) explica por qué.
- Como máximo el 1% de un núcleo en promedio.

Los archivos de despliegue usan estos puntos de partida. Salen de las metas y no son mediciones:

| Dónde | Ajuste |
| --- | --- |
| systemd | `MemoryMax=256M`, `TasksMax=64` |
| Kubernetes | requests de 20m de CPU y 64Mi de memoria, límite de 256Mi de memoria, sin límite de CPU |

La memoria está acotada por construcción. El almacén de series guarda como máximo `store.max_series` series de `store.capacity_per_series` puntos: con los valores por defecto, los puntos ocupan como máximo unos 22,5 MiB. Los modelos se cargan dentro de `models.memory_budget_mb`. El agente publica sus propios números como `agent.memory_rss_bytes`, `agent.cpu_percent`, `agent.open_files`, `agent.threads` y `agent.tick_duration_seconds`, y las reglas por defecto `agent.memory` (150 MiB y 250 MiB) y `agent.cpu` (5% y 25%) generan hallazgos cuando se sale de su presupuesto. Una primera medición rápida en una máquina, sin paquete de modelos, muestra unos 5 MiB residentes y un 0,02% de un núcleo con el intervalo por defecto ([Observabilidad](observability.md#first-measurement)), muy por debajo de estos puntos de partida. Mide en tus propios hosts y luego ajusta los límites.

Un límite de memoria del pod por debajo del baseline más el presupuesto de modelos permite que el kernel mate al agente cuando se carga un paquete de modelos grande. Dimensiona el límite después de medir con el paquete de modelos que distribuyes.

## Trade-offs de seguridad de los mounts del host {#security-trade-offs-of-host-mounts}

Observar un nodo desde un pod requiere mounts y namespaces que ninguna carga de trabajo normal tiene. Esta es una exposición deliberada, decidida en el [ADR 0008](adr/0008-cloud-native-agent-contract.md). Lo que significa:

| Añades | Lo que el agente puede ver | Si el agente estuviera comprometido |
| --- | --- | --- |
| `hostPID` | La lista de procesos del nodo a través de `/proc`. El agente lee solo `/proc/self` y archivos globales del sistema. | Podría leer lo que sea legible para el uid 65532 en `/proc/<pid>` de cualquier proceso, como las líneas de comandos. |
| `hostNetwork` | Los contadores de interfaz y las estadísticas de TCP del nodo. | Comparte el network namespace del nodo, así que podría llegar a servicios que escuchan solo en el loopback del nodo. El agente no abre ninguna conexión. |
| `/` en `/host`, de solo lectura | Los puntos de montaje del nodo, para `statvfs`. | Podría leer todos los archivos del nodo que el usuario 65532 pueda leer. Un mount de solo lectura impide las escrituras, no las lecturas. |
| `/sys` en `/host/sys`, de solo lectura | Dispositivos de bloque, estado de las interfaces, datos de DMI y los cgroups del nodo. | Podría leer sysfs. |

Lo que limita el daño: el agente se ejecuta como uid 65532, así que los permisos de archivo siguen aplicándose (`/var/lib/kubelet` normalmente no es legible por ese usuario, **Verify** en tus nodos). No tiene ninguna capacidad, ningún token de service account, ninguna forma de obtener privilegios, un sistema de archivos raíz de solo lectura y el perfil seccomp por defecto del runtime. El agente nunca escribe en los mounts, no abre ningún puerto y no hace ninguna llamada de red.

Cosas que comprobar o limitar:

- Kubernetes hace de solo lectura únicamente el mount superior, salvo que `recursiveReadOnly` esté definido en el volume mount, así que un sistema de archivos montado por debajo de `/host` puede seguir siendo escribible donde los permisos de archivo lo permitan. El manifiesto no lo define. **Verify** el campo, si tu versión de Kubernetes lo tiene y si se puede combinar con la propagación `HostToContainer` que usa el DaemonSet, antes de depender de él. Docker tiene una opción relacionada, `bind-recursive`, y el kernel debe ser 5.12 o posterior para los mounts recursivos de solo lectura. **Verify**.
- El namespace es `privileged` para Pod Security, así que cualquier otra carga de trabajo que se ponga en él tampoco tiene restricciones.
- Deja fuera lo que no necesites. Sin `hostNetwork`, el agente describe la red del pod. Sin el mount de `/`, no puede medir los sistemas de archivos del nodo. Sin `hostPID`, no puede leer la tabla de mounts del nodo. También puedes quitar recolectores con `collectors.enabled`. [Lo que un contenedor no puede ver](#what-a-container-cannot-see) enumera el efecto.
- Sysora todavía no incluye ningún perfil de AppArmor, SELinux ni seccomp personalizado. Eso es Conceptual.

[SECURITY.md](../SECURITY.md) explica cómo reportar una vulnerabilidad.

## Actualización {#upgrading}

El agente guarda su historial en memoria. Un reinicio lo pierde, y las condiciones en curso se generan de nuevo una vez que se han mantenido durante `raise_after` rondas. Las reglas que necesitan historial se quedan en silencio hasta que este se vuelve a acumular. Las reglas de previsión por defecto necesitan 60 puntos, diez minutos con el intervalo por defecto, y las reglas de anomalía por defecto necesitan 30 puntos, cinco minutos.

Las claves de la configuración son estrictas, así que una configuración escrita para una versión más reciente falla en un binario más antiguo. Actualiza primero el binario, luego la configuración, y comprueba el archivo nuevo con el binario nuevo antes de reiniciar:

```console
$ sysora config check --config /etc/sysora/sysora.toml
```

Lee el [historial de cambios](../CHANGELOG.md) antes de actualizar.

- **systemd.** Instala el binario nuevo sobre `/usr/bin/sysora`, reemplaza el paquete de modelos con `sudo sysora models install --force --config /etc/sysora/sysora.toml share/sysora/models` desde el tarball nuevo, y ejecuta `sudo systemctl restart sysora`. `--force` conserva el paquete que reemplaza como `/usr/share/sysora/models.bak-YYYYMMDD-HHMMSS`, que puedes eliminar cuando cargue el nuevo. Comprueba con `sysora doctor`.
- **Docker.** Construye o descarga la imagen nueva, luego `docker rm -f sysora` y vuelve a ejecutarla con las mismas opciones.
- **Kubernetes.** Define el tag nuevo en `deploy/kubernetes/kustomization.yaml` y ejecuta `kubectl apply -k deploy/kubernetes`. El DaemonSet hace el rolling update de un nodo a la vez. Síguelo con `kubectl -n sysora rollout status daemonset/sysora-agent`.

## Desinstalación {#uninstalling}

Sysora no instala ningún paquete, ningún módulo del kernel ni ninguna cuenta de usuario, y escribe solo en las rutas de su configuración. Hay tres excepciones. `sysora init` escribe el archivo de configuración que eliges, y una copia de seguridad del archivo que reemplaza. `sysora agent start` escribe `agent.log` en el directorio de estado, y lo mueve a `agent.log.1` cuando es grande. `sysora models install` conserva un paquete de modelos que reemplaza junto a `models.dir`, como `<models.dir>.bak-YYYYMMDD-HHMMSS`.

- **systemd.** Ejecuta `sudo systemctl disable --now sysora`. Elimina `/etc/systemd/system/sysora.service`, `/usr/bin/sysora`, `/etc/sysora` y `/usr/share/sysora`, y `/etc/systemd/system/sysora.service.d` si añadiste un drop-in, y luego `sudo systemctl daemon-reload`. systemd elimina `/run/sysora` cuando el servicio se detiene. Elimina `/var/log/sysora` si no necesitas los registros, y `/var/lib/sysora`, que contiene el trace solo si el grabador estaba activado. systemd conserva ambos directorios después de que el servicio se detiene. Con `DynamicUser` puede guardarlos en `/var/log/private/sysora` y `/var/lib/private/sysora`, con las rutas de arriba como enlaces a ellos. **Verify** en tu versión de systemd.
- **Docker.** `docker rm -f sysora`, luego `docker rmi` para la imagen.
- **Kubernetes.** `kubectl delete -k deploy/kubernetes` elimina el namespace y todo lo que hay en él, incluido el ConfigMap. El agente no deja nada en los nodos, porque su único volumen escribible está en memoria.
