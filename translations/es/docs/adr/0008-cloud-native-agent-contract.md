# 0008. Contrato del agente nativo de la nube: stdout, archivo de estado, detección sin conexión, rutas del host {#0008-cloud-native-agent-contract-stdout-status-file-offline-detection-host-paths}

- **Estado:** Aceptado
- **Fecha:** 2026-12-11
- **Responsables:** Propietario del proyecto

## Contexto {#context}

El agente tiene que ejecutarse en tres lugares con el mismo binario y el mismo modelo de configuración: un host bare metal o una VM bajo systemd, un contenedor y un DaemonSet de Kubernetes que observa el nodo en el que se ejecuta. Cada lugar tiene sus propias convenciones:

- los contenedores escriben sus logs en stdout y stderr y dejan que la plataforma los recolecte;
- los orquestadores deciden si un contenedor está vivo mediante probes, y un probe no puede necesitar un puerto que alguien tenga que abrir y proteger;
- los clústeres reforzados ejecutan los contenedores como un usuario no root, con un sistema de archivos raíz de solo lectura y sin capacidades, y a menudo bloquean la dirección de metadatos de la nube y el egress de los pods de monitoreo;
- un pod ve sus propios namespaces, así que observar el nodo requiere mounts explícitos.

El [ADR 0003](0003-self-contained-observability-stack.md) ya descarta un stack externo obligatorio, y el [ADR 0006](0006-ship-small-models-with-the-install.md) exige que el agente funcione sin conexión desde el primer arranque. Esos dos ponen la base. Este ADR fija el resto del contrato entre el agente y la plataforma en la que se ejecuta.

## Decisión {#decision}

El agente sigue este contrato. Cada punto está implementado en la v0.1 y probado.

1. **Registros en stdout, logs en stderr.** Los hallazgos y los cambios de los incidentes se escriben como líneas JSON en stdout mediante el sink `stdout`, que es el que se usa por defecto. Los logs del propio agente van a stderr, como texto o JSON, y nunca se mezclan con los registros. Existe un sink de archivo con rotación para los hosts que prefieren archivos.
2. **Salud mediante un archivo de estado y un probe exec, no un puerto.** En cada ronda el agente escribe `status.path` de forma atómica (un archivo temporal y, después, un renombrado). `sysora health` lo lee. No imprime nada y termina con 0 cuando el agente está en ejecución y el archivo tiene menos de tres intervalos de antigüedad. En caso contrario, imprime una línea en stderr y termina con 1. El agente no abre ningún puerto de escucha.
3. **Detección del entorno sin conexión.** `sysora-cloud` identifica el proveedor, el orquestador, el runtime de contenedores y la virtualización solo a partir de evidencias locales: archivos DMI, el indicador `hypervisor` de `/proc/cpuinfo`, el texto de los cgroups, archivos marcadores y variables de entorno. No hace ninguna llamada a un servicio de metadatos de la instancia ni a la API de Kubernetes y no inicia ningún subproceso. Un probe que falla se informa como desconocido, nunca como error. Los nombres del pod, del namespace y del nodo provienen de variables de entorno que el operador define con la downward API.
4. **`HostPaths` para la observación del nodo.** Todos los recolectores leen a través de `paths.root`, `paths.proc` y `paths.sys` y nunca a través de una ruta fija en el código. Un pod que tiene montados el `/` y el `/sys` del nodo, además de `hostPID` y `hostNetwork`, observa su nodo solo con configuración. La misma indirección permite que las pruebas ejecuten el agente contra una raíz simulada.
5. **Solo acceso de lectura.** El agente se ejecuta como un usuario sin privilegios y sin ninguna capacidad de Linux. Lee archivos y llama a `statvfs`. Escribe solo el archivo de estado y los sinks que configura el operador. No hace ninguna llamada de red y no abre ningún puerto.
6. **Memoria acotada.** El almacén de series tiene límites fijos (`capacity_per_series` puntos por serie y `max_series` series, con 360 y 4096 como valores por defecto). Los modelos se cargan dentro de un presupuesto de memoria ([ADR 0004](0004-host-model-memory-budget.md)). Una muestra o un modelo rechazado se cuenta y se informa, no se almacena.

[configuration.md](../configuration.md) enumera todas las claves involucradas. [deployment.md](../deployment.md) aplica el contrato a systemd, Docker y Kubernetes.

## Alternativas consideradas {#alternatives-considered}

- **Un endpoint HTTP de salud (`/healthz`, `/readyz`)** — la convención más común, y barata de invocar para el kubelet. Exige un socket de escucha y un servidor HTTP en un agente que tiene un único bucle síncrono y ningún runtime asíncrono. Con `hostNetwork`, el puerto pertenece al nodo y puede chocar con otros servicios. Además, el puerto hay que protegerlo con un firewall y auditarlo. Un probe exec no necesita nada de esto y funciona en una imagen distroless, porque el probe es el propio binario del agente. El costo es iniciar un proceso por cada probe.
- **Llamar a los servicios de metadatos de la instancia** — AWS, GCP y Azure exponen ahí la región, la zona, el tipo de instancia y las tags, lo que daría mejores etiquetas. Las direcciones cambian según la nube, AWS tiene dos versiones del protocolo, los clústeres reforzados suelen bloquearlas desde los pods, y la llamada es una dependencia de red que contradice el arranque sin conexión. Una falsificación de solicitudes del lado del servidor en cualquier componente que llegue a esa dirección expone credenciales. Preferimos no cargar con ese riesgo en un agente de monitoreo.
- **Un exportador sidecar** — un segundo contenedor por pod que lee el estado del agente y lo sirve por HTTP. Añade un contenedor, un puerto y sus propios modos de fallo para resolver un problema que un archivo y stdout ya resuelven. Los registros son líneas JSON simples, así que un operador que quiera un sidecar todavía puede añadirlo.
- **Detectar la nube con un subproceso como `dmidecode`** — requiere root y un binario en la imagen. Leer `/sys/class/dmi/id` no requiere ninguno de los dos.
- **Ejecutar el agente como root, o con `CAP_SYS_PTRACE` o `CAP_DAC_READ_SEARCH`, para ver más** — el agente lee archivos de todo el sistema que los usuarios sin privilegios pueden leer. Un privilegio extra solo ampliaría el daño de un bug.

## Consecuencias {#consequences}

- **Positivo:**
  - Un solo binario y un solo modelo de configuración para systemd, Docker y Kubernetes.
  - Nada que exponer ni proteger en la red. El agente no hace ninguna conexión saliente, así que funciona en un host air-gapped y con una política de egress restrictiva.
  - Funcionan un sistema de archivos raíz de solo lectura, un usuario no root, capacidades eliminadas y una imagen distroless. La única ruta con permiso de escritura es el directorio de estado, que puede ser un volumen en memoria.
  - Todo comportamiento se puede probar sin privilegios sobre un directorio temporal usado como raíz.
- **Negativo:**
  - **Observar un nodo requiere mounts del host, y son una exposición deliberada.** El `/` del nodo se monta como solo lectura para que el agente pueda llamar a `statvfs` en los puntos de montaje del nodo, el `/sys` del nodo se monta para los cgroups y los dispositivos de bloque, y `hostPID` y `hostNetwork` le dan al pod las vistas de procesos y de red del nodo. El agente lee solo los archivos que nombran sus recolectores, pero un agente comprometido podría leer todos los archivos del nodo que el usuario 65532 puede leer, y podría listar los procesos del nodo. Un mount de solo lectura impide las escrituras, no las lecturas. [deployment.md](../deployment.md#security-trade-offs-of-host-mounts) enumera qué limitar, y [SECURITY.md](../../SECURITY.md) describe cómo reportar un problema.
  - Sin esos mounts el agente sigue funcionando, pero ve menos. [deployment.md](../deployment.md#what-a-container-cannot-see) da la lista.
  - La detección se limita a lo que el sistema invitado puede leer. No puede informar una región, una zona ni un tipo de instancia. El id de instancia de AWS solo aparece cuando la plataforma lo expone en DMI. Un hypervisor que oculta el DMI se informa como desconocido. Las arquitecturas que no tienen una línea `flags` en `/proc/cpuinfo` (ARM) no dan ninguna respuesta sobre virtualización.
  - El probe exec inicia un proceso en cada periodo de probe. El archivo de estado demuestra que el bucle se ejecutó hace poco, no que los sinks entregaron los registros. Los fallos de entrega se informan en el archivo de estado y como `agent.sink_errors_total`, así que crea alertas también para esos.
  - El directorio de estado debe poder escribirse. Un contenedor totalmente de solo lectura necesita ahí un volumen en memoria.
  - La recolección es solo para Linux y lee cgroup v2. En un host que usa cgroup v1, el recolector de cgroup se declara no disponible y los demás recolectores continúan.
- **Seguimiento:**
  - Proporcionar perfiles de seccomp y AppArmor para el agente (Conceptual).
  - Decidir si se aceptan etiquetas de recurso opt-in desde la configuración, para valores que la detección no puede conocer, como la región y la zona.
  - Un transporte remoto (gRPC con mTLS hacia el Hub) será la primera conexión saliente y necesita su propio ADR. Hasta entonces, lo dicho arriba sobre la ausencia de conexiones salientes sigue vigente.
  - Reconsiderar un endpoint de loopback acotado solo si aparece una plataforma en la que los probes exec no estén disponibles.
