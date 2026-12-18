# sysora-cloud {#sysora-cloud}

Detecção offline de onde um agente do Sysora roda: provedor de nuvem, orquestrador, runtime de contêiner e virtualização.

O detector lê arquivos locais e uma captura do ambiente do processo. Ele nunca abre um socket, nunca chama um serviço de metadados de nuvem e nunca inicia um subprocesso, então funciona em um host isolado da rede e custa microssegundos. Todo probe que falha é reportado como "desconhecido", nunca como um erro.

O resultado vira rótulos de recurso que são anexados aos achados e aos incidentes, então um alerta diz de qual nó, pod e nuvem ele veio sem adicionar um rótulo a cada amostra.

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

## O que ele examina {#what-it-looks-at}

| Pergunta | Evidência, em ordem |
| --- | --- |
| Orquestrador | `KUBERNETES_SERVICE_HOST`; `ECS_CONTAINER_METADATA_URI_V4`, `ECS_CONTAINER_METADATA_URI` ou um `AWS_EXECUTION_ENV` que nomeia o ECS; `K_SERVICE` com `K_REVISION`; `NOMAD_ALLOC_ID`. O Kubernetes vence quando vários coincidem. |
| Runtime de contêiner | a variável `container`; `/run/.containerenv`; `/.dockerenv`; nomes de runtime em `/proc/1/cgroup` e `/proc/self/cgroup`. A evidência explícita vale mais que o texto do cgroup. Um pod do Kubernetes sem nenhuma outra evidência é reportado como `containerd`. |
| Virtualização | o indicador `hypervisor` da primeira linha `flags` em `/proc/cpuinfo`. Arquiteturas sem uma linha `flags` (ARM) são reportadas como desconhecidas. |
| Provedor de nuvem | arquivos DMI em `/sys/class/dmi/id` (fabricante, produto, etiquetas de ativo) e `/sys/hypervisor/uuid`; só quando o DMI não identifica nada, indícios do ambiente como `AWS_EXECUTION_ENV`, `K_SERVICE` ou `CONTAINER_APP_NAME`. |
| Identidade no Kubernetes | `NODE_NAME`, `POD_NAME`, `POD_NAMESPACE`; o pod recorre ao hostname e o namespace ao arquivo da conta de serviço sob a raiz do host. |
| Hostname | `/proc/sys/kernel/hostname` e, depois, `HOSTNAME`. |

Os indícios do ambiente são mais fracos que o DMI: `AWS_REGION` ou `K_SERVICE` podem estar definidos em hosts que não estão naquela nuvem. O DMI sempre vence quando identifica um provedor.

Provedores suportados: AWS, Google Cloud, Azure, Oracle Cloud, Hetzner, Alibaba Cloud, Vultr, `DigitalOcean` e `OpenStack`.

## O que ele não faz {#what-it-does-not-do}

- Ele não chama o serviço de metadados de instância de nenhuma nuvem, então não consegue reportar a região, a zona nem o tipo de instância. O id da instância da AWS é lido da etiqueta de ativo da placa no DMI, quando a plataforma a expõe.
- Ele não conversa com a API do Kubernetes. O pod, o nó e o namespace vêm do ambiente, então exponha-os com a downward API:

```yaml
env:
  - name: NODE_NAME
    valueFrom: { fieldRef: { fieldPath: spec.nodeName } }
  - name: POD_NAME
    valueFrom: { fieldRef: { fieldPath: metadata.name } }
  - name: POD_NAMESPACE
    valueFrom: { fieldRef: { fieldPath: metadata.namespace } }
```

- Ele não inspeciona outros processos nem contêineres do nó.

## Rótulos de recurso {#resource-labels}

`Environment::labels` retorna apenas os rótulos cujo valor é conhecido.

| Rótulo | Valores | Presente quando |
| --- | --- | --- |
| `cloud.provider` | `aws`, `gcp`, `azure`, `oracle`, `digitalocean`, `hetzner`, `alibaba`, `vultr`, `openstack` | um provedor é identificado |
| `cloud.instance_id` | id da instância EC2 | a AWS o expõe no DMI |
| `orchestrator` | `kubernetes`, `ecs`, `cloud_run`, `nomad` | um orquestrador é detectado |
| `container.runtime` | `docker`, `podman`, `containerd`, `crio`, `lxc`, `other` | um runtime de contêiner é detectado |
| `host.name` | o nome do nó, senão o hostname | um dos dois é conhecido |
| `k8s.namespace` | namespace do pod | é Kubernetes e o namespace é conhecido |
| `k8s.pod` | nome do pod | é Kubernetes e o pod é conhecido |
| `virtualization` | `virtual`, `bare_metal` | ela pode ser determinada |

## Testes contra um host falso {#testing-against-a-fake-host}

`Sources` recebe explicitamente os caminhos e o ambiente, então testes e ferramentas podem descrever qualquer host sem tocar no real. `Sources::from_process` tira uma captura do ambiente real. A saída de `Debug` dele imprime apenas o número de variáveis, nunca os seus valores.
