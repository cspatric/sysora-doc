# sysora-collectors {#sysora-collectors}

Os coletores leem interfaces do kernel do Linux e as transformam em amostras (`sysora_telemetry::Sample`).

Eles não precisam de root, rede, comandos externos nem eBPF: apenas arquivos em `/proc`, `/sys` e na árvore do cgroup v2, mais uma chamada `statvfs` em cada ponto de montagem que o coletor `filesystem` mede. A única exceção opcional é a consulta de nomes de contêiner do coletor `cgroup`, que vem desligada por padrão e lê do socket Unix de um runtime de contêiner, veja [Nomes de contêiner](#container-names). O agente não abre nenhum socket para o `statvfs`, mas `nfs`, `nfs4` e `cifs` estão no `include_fstypes` padrão, então a chamada pode alcançar um sistema de arquivos de rede, e o kernel pode então contatar o servidor de arquivos para respondê-la. **Verify** em um host que tenha um mount assim. Todo caminho passa por `sysora_host::HostPaths`, então o mesmo código observa um host bare-metal, uma máquina virtual, um contêiner ou um nó inteiro do Kubernetes a partir de um `DaemonSet`, e os testes rodam contra árvores de diretórios falsas.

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

## Coletores {#collectors}

| Nome | Fonte | O que reporta |
| --- | --- | --- |
| `memory` | `/proc/meminfo` | memória total, disponível e usada, uso de swap |
| `vmstat` | `/proc/vmstat` | OOM kills, falhas de página maiores, paginação de swap e paralisações de reclaim por segundo |
| `pressure` | `/proc/pressure/*` | médias PSI `some` e `full` de cpu, memória e io |
| `load` | `/proc/loadavg` | médias de carga e carga por núcleo online |
| `uptime` | `/proc/uptime` | segundos desde o boot, para que os reinícios fiquem visíveis |
| `cpu` | `/proc/stat` | uso, proporções de user, system, iowait e steal, trocas de contexto, tarefas executáveis e bloqueadas |
| `filesystem` | tabela de mounts e `statvfs` | tamanho, espaço livre, percentuais de uso e de inodes, estado somente leitura por mount |
| `disk` | `/proc/diskstats` | throughput, operações, tempo ocupado, profundidade da fila e latência por disco |
| `network` | `/proc/net/dev` | throughput, pacotes, erros, descartes e estado do link por interface |
| `tcp` | `/proc/net/snmp`, `/proc/net/netstat` | conexões estabelecidas, retransmissões, resets e erros, e a proporção de segmentos de dados que foram retransmitidos |
| `limits` | `/proc/sys` | níveis de ocupação das tabelas de file handles, de connection tracking e de tarefas |
| `cgroup` | arquivos do cgroup v2 | working set de memória em relação ao limite, OOM kills, uso de CPU e throttling, pids, pressão |
| `process` | `/proc/self` | a memória, a CPU, os arquivos abertos e as threads do próprio agente |

`sysora_collectors::catalog()` lista cada métrica com o seu nome, a sua unidade e o seu tipo. Os nomes usam snake case minúsculo com pontos, a unidade segue o sufixo (`_bytes`, `_percent`, `_seconds`, `_per_second`), e só os contadores terminam em `_total`.

As taxas e os percentuais que precisam de duas leituras são produzidos a partir da segunda rodada. O intervalo de uma taxa é medido com um relógio monotônico que cada coletor lê na sua vez, então um salto do relógio de parede, para a frente ou para trás, não consegue distorcer uma taxa. O relógio de parede apenas carimba as amostras.

Um contador que recua (um reset ou um estouro) não produz nenhum valor naquela rodada e nunca é substituído por um zero. O coletor registra a interrupção, e `CollectionReport::discontinuities` a lista para que a série possa começar um novo segmento em vez de emendar a lacuna.

## Tratamento de falhas e capacidades {#failure-handling-and-capabilities}

`CollectorSet` executa os coletores em ordem e os isola: um erro, ou até um pânico, em um coletor nunca afeta os outros. Depois de `n` falhas consecutivas, um coletor é pulado por `min(2^(n-1), 32)` rodadas, depois é tentado de novo, e um sucesso zera o backoff.

O conjunto mantém um registro de capacidades que diz por que uma fonte, ou um sinal de uma fonte, não produz dados:

- `available`: a fonte funciona.
- `degraded`: funciona em parte, ou funcionava antes e agora falha.
- `unsupported`: este kernel ou host não a oferece (sem PSI, cgroup v1, um contador que o kernel não imprime).
- `denied`: o agente não tem permissão para lê-la.
- `disabled`: a configuração a desligou.
- `stuck`: uma leitura não terminou a tempo.

Todo estado carrega um código de motivo e há quanto tempo ele se mantém. `CollectorSet::capabilities` expõe o registro, `CollectorSet::status` reporta o estado de cada coletor, e `CollectionReport::changes` lista as transições de uma rodada, para que um operador seja avisado uma vez quando algo muda, e não a cada rodada.

Um coletor reporta um sinal que não consegue fornecer por meio de `CollectContext::notes`, e o conjunto o mantém registrado enquanto o coletor continuar a anotá-lo. Nada é inventado no lugar dele: a amostra fica ausente e o registro diz por quê. Um arquivo que o kernel recusa é anotado como `denied`, com o seu caminho. Um arquivo que não existe não é anotado onde o coletor o trata como opcional, como `/sys/devices/system/cpu/online` para `load.per_core_1m`: a série fica ausente e o registro não tem nenhuma entrada para ela. Onde um coletor sabe o que o arquivo alimenta, ele anota a ausência em vez disso: um `/proc/net/netstat` ausente é `unsupported` para `net.tcp_retransmit_percent`, e um arquivo ausente em `/proc/pressure` é `unsupported` para as séries do seu recurso.

`CollectorHealth` continua existindo como um resumo do estado de capacidade: `Healthy` para `available`, `Degraded` para `degraded` e `stuck`, e `Unavailable` para `unsupported`, `denied` e `disabled`.

## Coletores personalizados {#custom-collectors}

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

## Opções {#settings}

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

Toda chave é opcional e chaves desconhecidas são rejeitadas. Por padrão, `enabled` contém todos os coletores.

Os tetos `max_*` mantêm o número de séries limitado em nós com muita atividade. Quando um teto é atingido, as primeiras entradas em uma ordem estável são mantidas e nada falha. O teto do sistema de arquivos conta os mounts medidos, então mounts que não podem ser lidos não ocupam as suas vagas, e um teto que deixa mounts sem examinar marca o coletor como degradado. O teto do cgroup faz o mesmo e nomeia os cgroups que deixou de fora, e um caminho configurado que não existe é reportado na mesma nota.

## Nomes de contêiner {#container-names}

Um caminho em `paths` pode conter `*`, que casa com qualquer sequência de caracteres dentro de um componente do caminho, então `system.slice/docker-*.scope` acompanha os contêineres que existem. Ele é expandido contra a árvore atual a cada rodada, casa apenas com diretórios, ordena os resultados por nome e varre no máximo 4096 entradas por diretório. Um padrão que não casa com nada não é um erro.

Com `enabled = true` em `[cgroup.names]`, o coletor envia uma requisição `GET /containers/json` ao socket Unix do runtime e adiciona `container=<name>` a toda série de um scope cujo último componente do caminho é um identificador de contêiner: 64 dígitos hexadecimais minúsculos, com um prefixo opcional `docker-` ou `libpod-` e um sufixo opcional `.scope`. O rótulo `cgroup` continua sendo o caminho e a identidade do scope, então uma série muda de identidade uma vez, quando o seu nome aparece pela primeira vez.

A consulta vem desligada por padrão, porque o acesso ao socket do Docker equivale a root no host. Ela roda em uma thread de vida curta, e uma rodada espera por ela no máximo `timeout`. Os nomes ficam em cache, um contêiner sem nome é consultado de novo no máximo uma vez por `retry`, e um nome só é aceito se casar com `[A-Za-z0-9][A-Za-z0-9_.-]{0,127}`. Uma falha deixa a série sem nome e marca o coletor como degradado com `not_present`, `permission_denied`, `deadline_exceeded` ou `malformed`. Ela nunca para o coletor. A consulta foi executada apenas contra o Docker, e a API compatível do Podman é **Verify**.

## Contêineres e Kubernetes {#containers-and-kubernetes}

Execute o agente com `hostPID: true` e `hostNetwork: true` para que `/proc` e `/proc/net` descrevam o nó, e monte o `/sys/fs/cgroup` e o sistema de arquivos raiz do host somente para leitura. Depois aponte `HostPaths` para os mounts e leia a tabela de mounts do processo init do host:

```toml
[filesystem]
mounts_file = "1/mounts"
```

Os pontos de montagem são resolvidos abaixo da raiz do host, então o coletor de sistema de arquivos mede os discos do nó e não o overlay do contêiner. Um namespace de cgroup privado faz do cgroup `self` a raiz da árvore do próprio contêiner. Quando o agente lê a árvore de cgroup do host, `/proc/self/cgroup` pode reportar o cgroup raiz, que o kernel marca pela ausência de `cgroup.events`. Esse scope é rotulado como `root` e cobre o host inteiro, e nunca é apresentado como o do próprio agente.

## Limites {#limits}

- Apenas o cgroup v2 é suportado. Em um host com cgroup v1, o coletor `cgroup` se reporta como `Unavailable`.
- Os nomes de contêiner precisam de um socket compatível com Docker ou Podman. Runtimes CRI como containerd e CRI-O não são suportados, e os seus scopes mantêm o caminho do cgroup como único rótulo.
- Existe no máximo uma thread de consulta de nomes. Uma conexão que nem sequer consegue ser aberta pode mantê-la bloqueada até o kernel retornar, e toda rodada reporta isso como `deadline_exceeded`.
- `statvfs` em um sistema de arquivos de rede travado bloqueia até o kernel desistir, então cada mount é sondado em uma thread de um pool, sob `probe_deadline`. O pool mantém as suas threads entre as rodadas, com no máximo `max_mounts` delas ociosas. Um mount que perde o prazo é reportado como travado e prende uma thread bloqueada até o kernel devolver a chamada, e não é sondado de novo até lá; no máximo uma thread por mount pode ficar bloqueada.
- Cada arquivo é lido até 8 MiB. Um arquivo maior marca o coletor como degradado com o motivo `limited`.
- Um valor que não pode ser uma medição é rejeitado ou omitido, e nunca é forçado para dentro da faixa: uma média de carga que não é finita ou é negativa, uma média de pressão fora de 0 a 100 e uma contagem do `statvfs` com o bit mais alto ligado.
- As quatro colunas de tempo de `/proc/diskstats` têm 32 bits na saída do kernel. Um estouro só é tratado com uma diferença modular quando o valor anterior estava na metade superior da faixa e o novo na metade inferior. Qualquer outra diminuição, e qualquer diminuição de uma contagem de operações ou de setores, é um reset do contador.
- Em um contêiner, a carga, as contagens de tarefas, `vmstat`, PSI e `meminfo` descrevem o host, a menos que o runtime os virtualize.
- Os nomes de disco, de rede e de mount são usados como o kernel os reporta, então os valores dos seus rótulos são tão estáveis quanto a nomenclatura do kernel.
