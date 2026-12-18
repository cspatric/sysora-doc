# sysora-cloud {#sysora-cloud}

Detección sin conexión de dónde se ejecuta un agente de Sysora: proveedor de nube, orquestador, runtime de contenedores y virtualización.

El detector lee archivos locales y una instantánea del entorno del proceso. Nunca abre un socket, nunca llama a un servicio de metadatos de nube y nunca inicia un subproceso, así que funciona en un host aislado de la red y cuesta microsegundos. Todo probe que falla se reporta como "desconocido", nunca como un error.

El resultado se convierte en etiquetas de recurso que se adjuntan a los hallazgos y a los incidentes, así que una alerta dice de qué nodo, pod y nube viene sin añadir una etiqueta a cada muestra.

```rust
use sysora_cloud::{Environment, Orchestrator, Sources};
use sysora_host::HostPaths;

let variables = [
    ("KUBERNETES_SERVICE_HOST", "10.96.0.1"),
    ("NODE_NAME", "ip-10-0-0-5"),
    ("POD_NAME", "web-1"),
    ("POD_NAMESPACE", "shop"),
]
.map(|(key, value)| (key.to_owned(), value.to_owned()));

let sources = Sources::new(HostPaths::under("/nonexistent/sysora"), variables);
let environment = Environment::detect(&sources);

assert_eq!(environment.orchestrator, Orchestrator::Kubernetes);
assert_eq!(environment.pod.as_deref(), Some("web-1"));
assert_eq!(environment.labels().get("k8s.namespace"), Some("shop"));
assert!(environment.is_containerized());
```

## Qué examina {#what-it-looks-at}

| Pregunta | Evidencia, en orden |
| --- | --- |
| Orquestador | `KUBERNETES_SERVICE_HOST`; `ECS_CONTAINER_METADATA_URI_V4`, `ECS_CONTAINER_METADATA_URI` o un `AWS_EXECUTION_ENV` que nombre ECS; `K_SERVICE` con `K_REVISION`; `NOMAD_ALLOC_ID`. Kubernetes gana cuando coinciden varios. |
| Runtime de contenedores | la variable `container`; `/run/.containerenv`; `/.dockerenv`; nombres de runtime en `/proc/1/cgroup` y `/proc/self/cgroup`. La evidencia explícita prevalece sobre el texto del cgroup. Un pod de Kubernetes sin ninguna otra evidencia se reporta como `containerd`. |
| Virtualización | el indicador `hypervisor` de la primera línea `flags` de `/proc/cpuinfo`. Las arquitecturas sin una línea `flags` (ARM) se reportan como desconocidas. |
| Proveedor de nube | archivos DMI en `/sys/class/dmi/id` (fabricante, producto, etiquetas de activo) y `/sys/hypervisor/uuid`; solo cuando DMI no identifica nada, indicios del entorno como `AWS_EXECUTION_ENV`, `K_SERVICE` o `CONTAINER_APP_NAME`. |
| Identidad en Kubernetes | `NODE_NAME`, `POD_NAME`, `POD_NAMESPACE`; el pod recurre al hostname y el namespace al archivo de la cuenta de servicio bajo la raíz del host. |
| Hostname | `/proc/sys/kernel/hostname` y, después, `HOSTNAME`. |

Los indicios del entorno son más débiles que DMI: `AWS_REGION` o `K_SERVICE` pueden estar definidos en hosts que no están en esa nube. DMI siempre gana cuando identifica un proveedor.

Proveedores admitidos: AWS, Google Cloud, Azure, Oracle Cloud, Hetzner, Alibaba Cloud, Vultr, `DigitalOcean` y `OpenStack`.

## Qué no hace {#what-it-does-not-do}

- No llama al servicio de metadatos de instancia de ninguna nube, así que no puede reportar la región, la zona ni el tipo de instancia. El id de instancia de AWS se lee de la etiqueta de activo de la placa en DMI, cuando la plataforma la expone.
- No habla con la API de Kubernetes. El pod, el nodo y el namespace vienen del entorno, así que expónlos con la downward API:

```yaml
env:
  - name: NODE_NAME
    valueFrom: { fieldRef: { fieldPath: spec.nodeName } }
  - name: POD_NAME
    valueFrom: { fieldRef: { fieldPath: metadata.name } }
  - name: POD_NAMESPACE
    valueFrom: { fieldRef: { fieldPath: metadata.namespace } }
```

- No inspecciona otros procesos ni contenedores del nodo.

## Etiquetas de recurso {#resource-labels}

`Environment::labels` devuelve solo las etiquetas cuyo valor se conoce.

| Etiqueta | Valores | Presente cuando |
| --- | --- | --- |
| `cloud.provider` | `aws`, `gcp`, `azure`, `oracle`, `digitalocean`, `hetzner`, `alibaba`, `vultr`, `openstack` | se identifica un proveedor |
| `cloud.instance_id` | id de instancia EC2 | AWS lo expone en DMI |
| `orchestrator` | `kubernetes`, `ecs`, `cloud_run`, `nomad` | se detecta un orquestador |
| `container.runtime` | `docker`, `podman`, `containerd`, `crio`, `lxc`, `other` | se detecta un runtime de contenedores |
| `host.name` | el nombre del nodo o, si no, el hostname | se conoce alguno de los dos |
| `k8s.namespace` | namespace del pod | es Kubernetes y se conoce el namespace |
| `k8s.pod` | nombre del pod | es Kubernetes y se conoce el pod |
| `virtualization` | `virtual`, `bare_metal` | se puede determinar |

## Pruebas contra un host falso {#testing-against-a-fake-host}

`Sources` recibe explícitamente las rutas y el entorno, así que las pruebas y las herramientas pueden describir cualquier host sin tocar el real. `Sources::from_process` toma una instantánea del entorno real. Su salida `Debug` imprime solo el número de variables, nunca sus valores.
