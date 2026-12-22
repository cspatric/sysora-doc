# Configuração {#configuration}

O agente lê um único arquivo TOML, `sysora.toml`. Toda chave desta página é lida pelo agente na v0.1, e todo padrão e todo limite vêm do código. Os motivos do formato estão no [ADR 0009](adr/0009-toml-configuration.md).

## Como o arquivo é carregado {#how-the-file-is-loaded}

- `sysora --config <PATH>` ou a variável de ambiente `SYSORA_CONFIG` indica o arquivo. Sem nenhuma das duas, usa-se o primeiro que existir entre estes arquivos: o arquivo do usuário, `$XDG_CONFIG_HOME/sysora/sysora.toml` ou, quando essa variável não está definida com um caminho absoluto, `~/.config/sysora/sysora.toml`, e depois `/etc/sysora/sysora.toml`. O root nunca lê o arquivo do usuário. Quando nenhum existe, valem os padrões embutidos. Um caminho explícito que não pode ser lido nem interpretado é um erro. O mesmo vale para um arquivo inválido que a busca encontra, e a busca não passa para o arquivo seguinte. O arquivo do usuário não faz parte da `0.1.0-alpha.1`, em que só se procura `/etc/sysora/sysora.toml`. O [`sysora init`](cli.md#init) escreve o arquivo.
- Toda chave tem um padrão, exceto as que as tabelas marcam como obrigatórias: o `kind` de um sink, o `path` de um sink de arquivo e as chaves de identidade e de condição de uma regra personalizada, listadas em [Escrevendo regras personalizadas](#writing-custom-rules). Um arquivo vazio, ou a ausência de arquivo, resulta na configuração padrão. Escreva apenas o que você mudar.
- Uma chave desconhecida é um erro em todos os níveis. Uma tabela ou chave com erro de grafia faz o agente parar com uma mensagem que nomeia a chave, a sua posição e as opções válidas:

```text
error: invalid configuration: TOML parse error at line 1, column 2
  |
1 | [agnet]
  |  ^^^^^
unknown field `agnet`, expected one of `agent`, `paths`, `store`, `collectors`, `observers`, `models`, `sinks`, `status`, `recorder`, `logging`
```

- O agente valida toda a configuração antes de iniciar: são recusados um intervalo abaixo de 1 segundo, um `store.stale_after` abaixo de três intervalos, `store.max_series = 0`, um sink de arquivo com caminho vazio ou `max_bytes` igual a zero, um caminho de status vazio enquanto o arquivo de status está ativado, um caminho do gravador vazio ou um `max_bytes` do gravador igual a zero enquanto o gravador está ligado, um orçamento de memória igual a zero enquanto os modelos estão ativados, um nível de log desconhecido e qualquer regra de observador inválida.
- As durações são strings como `"500ms"`, `"10s"`, `"1m 30s"` ou `"2h"`. As unidades são `ns`, `us`, `ms`, `s`, `m`, `h`, `d` e `w`, os números são inteiros, e um número sem unidade é rejeitado. A mesma forma é usada por `--wait` na linha de comando.
- Uma lista que você define substitui a lista embutida. Isso vale para `collectors.enabled`, para as listas de filtros de cada coletor e para `sinks`. As regras são a exceção: as regras personalizadas são somadas às regras padrão, como descrito em [Escrevendo regras personalizadas](#writing-custom-rules).
- O arquivo é lido uma única vez, na inicialização. Altere o arquivo e reinicie o agente. Recarregar com SIGHUP é Conceptual: o agente trata apenas SIGINT e SIGTERM, então o SIGHUP o encerra na hora, como qualquer sinal sem handler, e o arquivo de status continua com `running` definido como true. A unit do systemd não tem `ExecReload`.

O `sysora config check` valida um arquivo e encerra com código de saída 1 quando ele é inválido. O `sysora config show` imprime a configuração efetiva, o arquivo mesclado com os padrões, como TOML. Os dois são descritos em [cli.md](cli.md).

| Tabela | O que controla |
| --- | --- |
| [`agent`](#agent) | o intervalo entre rodadas |
| [`paths`](#paths) | onde ficam `/proc`, `/sys` e a raiz do host, para contêineres que observam o seu nó |
| [`store`](#store) | o histórico mantido por série, o limite de séries e quando as séries inativas são descartadas |
| [`collectors`](#collectors) | quais coletores rodam e os seus filtros |
| [`observers`](#observers) | seções de detectores, regras padrão, regras personalizadas e agrupamento de incidentes |
| [`models`](#models) | se o pacote de modelos instalado deve ser carregado, onde ele está e o orçamento de memória |
| [`sinks`](#sinks) | para onde vão os registros |
| [`status`](#status) | o arquivo de status que `sysora status`, `sysora health`, `sysora agent start` e `sysora stop` usam |
| [`recorder`](#recorder) | o trace da entrada de cada rodada, para replay |
| [`logging`](#logging) | o nível e o formato dos logs do próprio agente |

## O que o arquivo não controla {#what-the-file-does-not-control}

O agente da v0.1 lê interfaces do kernel e escreve os seus próprios arquivos. A única exceção opcional são os [nomes de contêineres](#collectorscgroupnames), que enviam uma requisição de leitura ao socket do runtime de contêineres. O agente não executa nenhum comando, não reinicia nenhum serviço e não altera nada no host, então o arquivo não tem nenhum ajuste para privilégios, autonomia ou remediação. `agent.mode`, `[remediation]`, `[privacy]` e `[reasoner]` são recusados como chaves desconhecidas, porque nada agiria sobre elas. Não existe nenhuma opção `sudo`, e o agente não precisa de um usuário privilegiado para fazer o que faz hoje.

O design para agir sobre o host é uma proposta que mantém as permissões fora deste arquivo. [Segurança](security.md#executor-controls) descreve um executor separado, com privilégio mínimo e uma política que não depende de nenhum modelo. O [ADR 0014](adr/0014-reasoning-separate-from-execution.md) começa com o catálogo de ações vazio, e uma ação só entra nele com um teste, uma revisão e uma política. O [ADR 0018](adr/0018-operator-authority-in-a-policy-file.md) propõe onde um operador escreveria essa política: um arquivo separado em que só o root pode escrever, sem nenhuma opção `sudo` nele. Nada disso existe ainda. Os níveis de L0 observar a L4 executar são definidos em [Segurança](security.md#autonomy-levels), e o agente fica em L0 e L1.

A configuração padrão completa, como o `sysora config show` a imprime, é:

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

| Chave | Tipo | Padrão | Significado |
| --- | --- | --- | --- |
| `interval` | duração | `"10s"` | Tempo entre rodadas. No mínimo `"1s"`. A histerese conta rodadas, então um intervalo maior retarda a geração e o encerramento em tempo de relógio. `store.stale_after` precisa ser pelo menos três vezes este valor, e o `sysora health` considera o arquivo de status desatualizado após três intervalos. |

## `paths` {#paths}

Os coletores e a detecção de ambiente leem cada arquivo por estes três caminhos, e nunca por um caminho fixo no código. Em um host comum, não mexa neles. Um contêiner que observa o seu nó aponta esses caminhos para os mounts do nó, como em [Observando um nó a partir de um contêiner](#observing-a-node-from-a-container).

| Chave | Tipo | Padrão | Significado |
| --- | --- | --- | --- |
| `root` | caminho | `"/"` | Prefixo dos caminhos absolutos do host: os pontos de montagem que o coletor de sistema de arquivos mede com `statvfs` e os arquivos marcadores, como `/.dockerenv`, que a detecção de ambiente procura. |
| `proc` | caminho | `"/proc"` | Onde fica o procfs. Os coletores leem aqui `meminfo`, `stat`, `diskstats`, `net/dev` e os demais arquivos. A detecção de ambiente lê aqui `cpuinfo`, o texto do cgroup e o nome do host. |
| `sys` | caminho | `"/sys"` | Onde fica o sysfs. Os coletores leem aqui `block`, `class/net` e a hierarquia do cgroup v2 em `fs/cgroup`. A detecção de ambiente lê aqui os arquivos DMI em `class/dmi/id`. |

## `store` {#store}

O armazenamento guarda os pontos recentes de cada série em buffers circulares limitados. Os observadores leem dele as suas janelas.

| Chave | Tipo | Padrão | Significado |
| --- | --- | --- | --- |
| `capacity_per_series` | inteiro, no mínimo 1 | `360` | Pontos mantidos por série. No intervalo padrão de 10 segundos, 360 pontos equivalem a uma hora. Uma regra de mudança precisa de `baseline + recent` pontos, e um modelo precisa de `window` pontos por feature, então essas regras ficam em silêncio se este valor for menor. |
| `max_series` | inteiro, acima de 0 | `4096` | Séries mantidas. Uma amostra de uma série nova acima do limite é rejeitada e contada em `agent.samples_rejected_total`. |
| `stale_after` | duração | `"10m"` | Uma série sem nenhum ponto novo por este tempo é descartada. Um achado em uma série que para de reportar é encerrado com o resumo "stopped reporting" quando a série sai do armazenamento. No mínimo três vezes `agent.interval`. |

Com os padrões, os pontos de todas as séries ocupam no máximo 360 × 4096 × 16 bytes, cerca de 22,5 MiB, porque um ponto tem 16 bytes. Esse é um limite superior calculado a partir do tipo, e não uma medição da memória residente do agente.

## `collectors` {#collectors}

`enabled` lista os coletores que rodam. Cada coletor isola as suas próprias falhas: um que falha é ignorado por algumas rodadas, com uma espera crescente de até 32 rodadas, e os demais continuam rodando. Um coletor cuja fonte de dados não existe no host ou não pode ser lida, e que nunca funcionou, se declara indisponível em vez de falhar. Um coletor que não está na lista não roda e é declarado `disabled` no registro de capacidades, com o motivo `disabled_by_configuration`.

| Chave | Tipo | Padrão | Significado |
| --- | --- | --- | --- |
| `enabled` | array de strings | todos os 13 coletores | Os coletores a executar. A ordem no arquivo não importa. Um nome desconhecido é um erro. |

| Coletor | Lê | Métricas |
| --- | --- | --- |
| `memory` | `<proc>/meminfo` | `mem.*`, `swap.*` |
| `vmstat` | `<proc>/vmstat` | `vm.*` |
| `pressure` | `<proc>/pressure/cpu`, `memory`, `io` | `pressure.*` |
| `load` | `<proc>/loadavg`, `<sys>/devices/system/cpu/online` | `load.*` |
| `uptime` | `<proc>/uptime` | `host.uptime_seconds` |
| `cpu` | `<proc>/stat` | `cpu.*` |
| `filesystem` | o arquivo de mounts em `<proc>`, depois `statvfs` em `<root>` | `fs.*` |
| `disk` | `<proc>/diskstats`, `<sys>/block` | `disk.*` |
| `network` | `<proc>/net/dev`, `<sys>/class/net/<name>/operstate` | `net.*` por interface |
| `tcp` | `<proc>/net/snmp`, `<proc>/net/netstat` | `net.tcp_*` |
| `limits` | `<proc>/sys/fs/file-nr`, `<proc>/sys/net/netfilter/nf_conntrack_*`, `<proc>/loadavg`, `<proc>/sys/kernel/pid_max`, `threads-max` | `kernel.*` |
| `cgroup` | `<proc>/self/cgroup` quando `include_self` é true, arquivos do cgroup v2 em `<sys>/fs/cgroup` e o socket do runtime de contêineres quando `names` está ativado | `cgroup.*` |
| `process` | `<proc>/self/statm`, `stat`, `status`, `fd` | `agent.memory_rss_bytes`, `agent.cpu_percent`, `agent.open_files`, `agent.threads` |

As taxas e as porcentagens que dependem da rodada anterior, como `cpu.usage_percent` e toda métrica `*_per_second`, aparecem a partir da segunda rodada. A lista completa de métricas, com as suas unidades e rótulos, está em [Observabilidade](observability.md#what-the-v01-agent-collects).

### `collectors.filesystem` {#collectorsfilesystem}

| Chave | Tipo | Padrão | Significado |
| --- | --- | --- | --- |
| `mounts_file` | string | `"self/mounts"` | A tabela de mounts a ler, relativa a `paths.proc`. Use `"1/mounts"` em um pod com `hostPID`, para que sejam lidos os mounts do nó e não os do pod. |
| `include_fstypes` | array de strings | `ext2`, `ext3`, `ext4`, `xfs`, `btrfs`, `zfs`, `f2fs`, `vfat`, `exfat`, `ntfs`, `ntfs3`, `nfs`, `nfs4`, `cifs`, `fuseblk`, `virtiofs`, `overlay` | Apenas os mounts destes tipos de sistema de arquivos são medidos. |
| `exclude_mount_prefixes` | array de strings | `/proc`, `/sys`, `/dev`, `/run/containerd`, `/run/docker`, `/var/lib/docker`, `/var/lib/containerd`, `/var/lib/kubelet/pods`, `/var/lib/kubelet/plugins`, `/tmp/containerd-mount*` | Os pontos de montagem iguais a um destes caminhos, ou abaixo deles, são ignorados. Uma entrada que termina em `*` corresponde a todo ponto de montagem que começa com o texto antes do asterisco, então `/tmp/containerd-mount*` cobre os mounts temporários que o containerd nomeia com um número aleatório. |
| `max_mounts` | inteiro | `64` | No máximo este número de mounts é medido. Os mounts que não podem ser lidos não consomem estas vagas, e um limite que deixa mounts sem examinar marca o coletor como degradado, com as contagens. |
| `probe_deadline` | duração | `"1s"` | Quanto tempo uma rodada espera por um lote de chamadas `statvfs`, todas juntas. O primeiro lote tem até `max_mounts` mounts. Quando alguns deles são ignorados, o lote seguinte leva tantos mounts quantos ainda faltam e inicia um novo prazo, de modo que uma rodada pode esperar por vários prazos. Um mount que não responde a tempo é reportado como travado, não é sondado de novo enquanto a chamada anterior continua bloqueada e volta a ser medido assim que essa chamada retorna. |

Um dispositivo de bloco montado em vários lugares é medido uma vez, no seu primeiro mount.

Os mounts temporários que o containerd cria enquanto trabalha com imagens são ignorados por padrão. Em um host Docker observado por um dia, quatro deles ficaram montados como somente leitura por cerca de dez minutos, e a regra `storage.read_only` gerou um aviso para cada um. Um sistema de arquivos que é somente leitura por design e não é coberto por uma exclusão, como uma raiz somente leitura de um contêiner, ainda gera esse aviso, porque a regra olha para o estado do mount e não para uma mudança de estado.

Um mount `overlay` diferente de `/` que o agente não pode ler é anotado como `denied` na sua própria série, e o coletor não é marcado como degradado. Um overlay responde ao `statvfs` com os números do sistema de arquivos sob o seu diretório superior (verificado em um kernel Linux 7.0, montando um overlay em um namespace de usuário sem privilégios e comparando os dois resultados de `statfs`), e esse sistema de arquivos tem o seu próprio mount. Um agente que não é root encontra isso nos sistemas de arquivos raiz de contêineres quando o runtime guarda o seu armazenamento fora do `/var/lib/docker` padrão, que o `exclude_mount_prefixes` padrão não cobre. Qualquer outra falha, e um `/` negado, ainda degrada o coletor.

### `collectors.disk` {#collectorsdisk}

| Chave | Tipo | Padrão | Significado |
| --- | --- | --- | --- |
| `include_partitions` | booleano | `false` | Com `false`, só são medidos os dispositivos de bloco inteiros, os listados em `<sys>/block`, e não as suas partições. Se `<sys>/block` não existe, não é possível distinguir as partições e todos os dispositivos são mantidos. |
| `exclude_prefixes` | array de strings | `loop`, `ram`, `fd`, `sr` | Os dispositivos cujo nome começa com um destes são ignorados. |
| `max_devices` | inteiro | `32` | No máximo este número de dispositivos é medido. |

### `collectors.network` {#collectorsnetwork}

| Chave | Tipo | Padrão | Significado |
| --- | --- | --- | --- |
| `exclude_names` | array de strings | `lo` | As interfaces com exatamente um destes nomes são ignoradas. |
| `exclude_prefixes` | array de strings | `veth`, `docker`, `br-`, `cni`, `flannel`, `cali`, `cilium`, `lxc`, `virbr`, `tunl`, `kube-`, `weave`, `vxlan`, `nodelocaldns` | As interfaces cujo nome começa com um destes são ignoradas. Os padrões escondem as interfaces virtuais de contêineres e de redes overlay. |
| `max_interfaces` | inteiro | `32` | No máximo este número de interfaces é medido. |

### `collectors.cgroup` {#collectorscgroup}

O coletor precisa do cgroup v2. Se `<sys>/fs/cgroup/cgroup.controllers` não existe, ele se declara indisponível e os outros coletores continuam.

| Chave | Tipo | Padrão | Significado |
| --- | --- | --- | --- |
| `include_self` | booleano | `true` | Medir o cgroup em que o agente roda. As suas séries trazem `cgroup="self"`. |
| `paths` | array de strings | `[]` | Mais cgroups a medir, como caminhos abaixo da raiz do cgroup v2, por exemplo `"system.slice/docker.service"`. Cada série traz o caminho no rótulo `cgroup`. Um `*` dentro de um componente corresponde a qualquer sequência de caracteres, veja [Curingas em caminhos de cgroup](#wildcards-in-cgroup-paths). Um caminho com `..` é ignorado. Um caminho sem `*` que não existe, ou que não é um diretório, marca o coletor como degradado, veja [O que o coletor de cgroup reporta](#what-the-cgroup-collector-reports). |
| `max_cgroups` | inteiro | `16` | No máximo este número de cgroups é medido, incluindo o do próprio agente. Quando mais são selecionados, os primeiros são mantidos, na ordem de `paths` e por nome dentro de um mesmo curinga, e a rodada diz quantos ficaram de fora. |
| `names` | tabela | veja [`collectors.cgroup.names`](#collectorscgroupnames) | Nomes de contêineres, desativados por padrão. |

#### Curingas em caminhos de cgroup {#wildcards-in-cgroup-paths}

Um `*` em um caminho representa qualquer sequência de caracteres, inclusive nenhuma, dentro de um componente do caminho. Ele nunca corresponde a uma barra `/`. Não existe `**`, nem `?`, nem classe de caracteres, e um `?` ou um `[` é um caractere comum. `system.slice/docker-*.scope` seleciona todo scope de contêiner que o Docker cria com o driver de cgroup do systemd.

- O padrão é expandido com base na árvore de cgroups atual a cada rodada. Um contêiner que inicia passa a ser medido a partir da primeira rodada que vê o seu diretório, e um que desaparece deixa de ser medido, sem reiniciar.
- Só diretórios correspondem, e um link simbólico não é seguido.
- As correspondências de um padrão são ordenadas por nome, então a seleção continua a mesma de uma rodada para outra enquanto nada muda.
- De um diretório são examinadas no máximo 4096 entradas. O limite é fixo no código. Um padrão que o atinge marca o coletor como degradado, veja abaixo.
- Um cgroup que vários caminhos selecionam é medido uma vez.
- O rótulo `cgroup` de um scope expandido é o seu caminho correspondente abaixo da raiz do cgroup, por exemplo `system.slice/docker-<id>.scope`.
- Um padrão que não corresponde a nada não é um erro e não gera nota, porque um host sem contêineres é um estado normal.
- Um padrão com `..` é ignorado, como um caminho literal.

#### O que o coletor de cgroup reporta {#what-the-cgroup-collector-reports}

Uma rodada é marcada como degradada, com uma nota, nos casos abaixo. As séries de todo cgroup que pode ser lido continuam sendo reportadas.

| Caso | Código | Exemplo da nota |
| --- | --- | --- |
| Um arquivo de um cgroup não pode ser lido | o código do erro | `cgroup <path>: <error>` |
| O agente não pode listar um diretório que um curinga percorre | `permission_denied`, ou `faulted` para outro erro | `cannot list system.slice: permission denied` |
| Um caminho sem `*` não existe, ou não é um diretório | `not_present` | `1 configured cgroup directory not found: system.slice/docker-gone.scope` |
| São selecionados mais cgroups do que `max_cgroups` | `limited` | `max_cgroups is 3: 2 cgroups not measured: <path>, <path>` |
| Um curinga encontrou um diretório com mais de 4096 entradas | `limited` | `1 wildcard path reached the scan limit of 4096 entries per directory, so cgroups may be missing: pods/*` |
| A consulta dos nomes de contêineres falhou | veja [`collectors.cgroup.names`](#collectorscgroupnames) | `container names on <socket>: <error>` |

O conjunto de coletores mantém uma degradação por fonte e por rodada, então todos os achados de uma rodada são reunidos em uma só nota, separados por `; `, e a nota leva o código do seu primeiro achado, na ordem da tabela. Uma nota nomeia no máximo três caminhos por achado e conta o resto, como em `5 configured cgroup directories not found: a, b, c and 2 more`, de modo que continua curta, por mais caminhos que estejam configurados. Um caminho com `..` é ignorado sem nota.

O `sysora status` imprime a nota na coluna `REASON` da sua tabela de capacidades, e o `sysora doctor` a imprime como um aviso. A fonte volta a ficar disponível na primeira rodada sem nenhum achado. Um contêiner recriado tem um novo identificador, então um caminho literal com o identificador antigo é reportado em toda rodada até você mudá-lo, e um curinga acompanha o novo contêiner sem nenhuma mudança.

### `collectors.cgroup.names` {#collectorscgroupnames}

Os nomes de contêineres vêm desativados por padrão. Quando estão ativados, o coletor pede ao runtime de contêineres a sua lista de contêineres e adiciona o nome de cada contêiner às séries do seu scope.

| Chave | Tipo | Padrão | Significado |
| --- | --- | --- | --- |
| `enabled` | booleano | `false` | Consultar os nomes dos contêineres. Com `false`, o agente não abre nenhum socket e as séries trazem apenas o rótulo `cgroup`. |
| `socket` | caminho | `"/var/run/docker.sock"` | O socket Unix da API HTTP do runtime. É usado como foi escrito e não é colocado dentro de `paths.root`. Não pode ficar vazio quando `enabled` é `true`. |
| `timeout` | duração | `"500ms"` | O máximo que uma consulta pode levar, da conexão até o último byte. Uma rodada nunca espera mais do que isso por ela. Precisa ser maior que zero quando `enabled` é `true`. |
| `retry` | duração | `"30s"` | O menor tempo entre duas consultas enquanto um contêiner não tem nome. |

O `sysora config check` recusa uma tabela ativada com `socket` vazio ou `timeout` igual a zero. Uma tabela desativada não é validada.

O agente precisa de permissão para se conectar ao socket, e essa permissão é poderosa. Leia a seção Nomes de contêineres de [Implantação](deployment.md) antes de ativar isto.

- **O que é consultado.** Só o último componente de um rótulo `cgroup` é considerado. Ele precisa ter exatamente 64 caracteres hexadecimais minúsculos, com um prefixo opcional `docker-` ou `libpod-` e um sufixo opcional `.scope`: `system.slice/docker-<id>.scope` para o Docker com o driver de cgroup do systemd, `machine.slice/libpod-<id>.scope` para o Podman, ou `docker/<id>` para o driver cgroupfs. Todo o resto fica sem consulta e sem nome, entre eles `cri-containerd-<id>.scope`, `self` e `root`.
- **A requisição.** Um único `GET /containers/json`, enviado como HTTP/1.0 com `Connection: close`. A resposta é lida até o fim da conexão, e uma resposta maior que 4 MiB ou com um status diferente de 200 é recusada. Só o `Id` e os `Names` de cada entrada são usados. O agente não envia mais nada e não altera nada no runtime.
- **Nomes.** Um nome só é usado se corresponder a `[A-Za-z0-9][A-Za-z0-9_.-]{0,127}`, porque os nomes vêm de fora do agente. Uma barra inicial `/` é removida antes, já que o Docker lista os nomes com ela, e um nome que ainda contém uma barra `/` é ignorado, de modo que um alias de link como `/db/alias` nunca é escolhido. Um contêiner cujos nomes são todos recusados, ou que o runtime não lista, continua sem nome e não gera nota.
- **O rótulo.** O nome vira um segundo rótulo, `container=<name>`, em todas as séries desse scope. O rótulo `cgroup` continua sendo o caminho e continua sendo a identidade. Os nomes são resolvidos antes de os scopes serem lidos, então a primeira rodada já os traz quando a consulta tem êxito.
- **Identidade.** Uma série é identificada pela sua métrica e por todos os seus rótulos. Quando uma consulta falha e uma posterior tem êxito, as séries desse scope mudam de identidade uma vez: a série sem `container` termina e a que o tem começa, sem histórico. As taxas não se perdem, porque são acompanhadas pelo caminho do cgroup.
- **Cache e nova tentativa.** Os nomes ficam em cache por identificador de contêiner, e a entrada de um contêiner que deixou de ser selecionado é descartada. Um scope que parece um contêiner e não tem nome causa uma consulta no máximo uma vez por `retry`, e quando todo scope tem nome o agente não faz nenhuma conexão. Um contêiner renomeado enquanto roda mantém o primeiro nome até ser recriado.
- **Falhas.** Uma consulta que falha nunca para o coletor. Os scopes são lidos sem nomes, e a rodada carrega uma degradação: `not_present` quando o socket não existe ou ninguém escuta nele, `permission_denied` quando o agente não pode abri-lo, `deadline_exceeded` quando a consulta não terminou dentro de `timeout` ou uma consulta anterior ainda está em andamento, `malformed` quando a resposta tem um status diferente de 200, não é um JSON válido ou é grande demais, e `faulted` para qualquer outro erro. A nota se repete em toda rodada enquanto um contêiner continua sem nome depois de uma falha, e para quando uma consulta tem êxito.
- **Tempo.** A consulta roda em uma thread própria, de vida curta, chamada `sysora-container-names`, então um socket que aceita uma conexão e nunca responde atrasa uma rodada em no máximo `timeout`. Só existe uma dessas threads por vez: enquanto ela não retornou, nenhuma segunda é iniciada e a rodada reporta `deadline_exceeded`. Uma conexão que nem consegue ser aberta, porque a fila do socket está cheia, pode manter essa thread esperando, e isso é reportado em toda rodada até ela retornar.
- **Runtimes.** O agente fala a API do Docker Engine. Espera-se que a API compatível do Podman responda à mesma requisição, o que é **Verify**, veja abaixo. Os runtimes CRI não são suportados: o agente não conversa com o containerd, o CRI-O nem o kubelet, então os scopes de um nó do Kubernetes mantêm o caminho do cgroup como único rótulo.

A consulta foi executada contra a API do Docker Engine em um host com o driver de cgroup do systemd e o cgroup v2. A API compatível do Podman, o Podman rootless e o driver cgroupfs são cobertos apenas por testes contra um servidor simulado. Confira-os (**Verify**) antes de depender deles.

## `observers` {#observers}

Quatro seções de detectores e uma seção de incidentes. Os detectores são descritos em [observers.md](observers.md).

Cada uma de `observers.threshold`, `observers.forecast`, `observers.anomaly` e `observers.shift` aceita as mesmas quatro chaves.

| Chave | Tipo | Padrão | Significado |
| --- | --- | --- | --- |
| `enabled` | booleano | `true` | Executar este detector. Uma seção desativada não é validada. |
| `defaults` | booleano | `true` | Usar as regras embutidas deste detector. O detector de mudança não tem nenhuma. |
| `disable` | array de strings | `[]` | Ids das regras embutidas a remover. Um id que não corresponde a nenhuma regra é ignorado. |
| `rules` | array de tabelas | `[]` | Regras personalizadas. Veja [Escrevendo regras personalizadas](#writing-custom-rules). |

Um detector sem nenhuma regra restante não é iniciado, então não aparece no arquivo de status. Com os padrões, rodam três detectores: `threshold`, `forecast` e `anomaly`.

### `observers.incidents` {#observersincidents}

Os achados do mesmo domínio são agrupados em um incidente. Veja [Incidentes](observers.md#incidents-and-cooldown).

| Chave | Tipo | Padrão | Significado |
| --- | --- | --- | --- |
| `cooldown` | duração | `"2m"` | Um incidente é resolvido quando todos os seus achados são encerrados e nenhum achado novo do seu domínio foi gerado durante este tempo. Uma condição que volta com uma periodicidade maior que este valor abre um novo incidente a cada vez, então defina um valor acima do período para manter um único incidente e contar os retornos ([incidentes](observers.md#incidents-and-cooldown)). |
| `min_severity` | string | `"warning"` | A menor severidade que entra em um incidente: `"info"`, `"warning"` ou `"critical"`. Os achados abaixo dela ainda são escritos como registros. |
| `max_members` | inteiro | `64` | Achados mantidos por um incidente. Quando ele está cheio, os achados encerrados são descartados para abrir espaço. Se todos os membros ainda estão ativos, um novo achado não é adicionado, mas continua sendo escrito como registro. |

## `models` {#models}

| Chave | Tipo | Padrão | Significado |
| --- | --- | --- | --- |
| `enabled` | booleano | `true` | Carregar o pacote de modelos na inicialização. Com `false` o carregamento é pulado, e o status reporta `disabled`. |
| `dir` | caminho | `"/usr/share/sysora/models"` | O diretório com o `manifest.toml` e os arquivos de pesos `.safetensors`. Quando esta chave fica no padrão e esse diretório não existe, a linha de comando usa `share/sysora/models` sob o prefixo do seu próprio executável, como o diretório de um pacote de plataforma do npm, se ele contém um `manifest.toml` ([ADR 0021](adr/0021-model-pack-next-to-the-binary.md)). O `sysora config show` e o `sysora doctor` imprimem o diretório em uso. Um diretório ausente não é um erro: o agente roda com os seus observadores estatísticos e o `sysora doctor` reporta isso como informação. Um pacote presente mas inválido é reportado no arquivo de status, e o agente continua rodando. |
| `memory_budget_mb` | inteiro, acima de 0 | `100` | Memória que os modelos carregados podem usar em conjunto, em MiB (1 MiB são 1.048.576 bytes). Os modelos são carregados na ordem do manifesto até o orçamento se esgotar, e um que não cabe é rejeitado por inteiro. Precisa ser maior que 0 enquanto os modelos estão ativados. |

Os pacotes npm, os tarballs de release e a imagem de contêiner trazem o pacote `sysora-trained` a partir da `0.1.0-alpha.3` ([a ficha do modelo](../models/sysora-trained/README.md)). O formato e o loader são descritos em [observers.md](observers.md#the-model-pack).

O [ADR 0004](adr/0004-host-model-memory-budget.md) chama esta chave de `models.host_budget_mb`. O nome implementado é `memory_budget_mb`.

## `sinks` {#sinks}

`sinks` é um array de tabelas, uma por destino. Todo registro vai para todo sink. Um sink que falha descarta os registros daquela rodada e é tentado de novo na rodada seguinte, e `agent.sink_errors_total` conta a perda.

O padrão é um sink `stdout`. Uma entrada `[[sinks]]` no seu arquivo substitui esse padrão, então liste `stdout` de novo se você ainda o quiser. `sinks = []`, escrito antes de qualquer cabeçalho de tabela, descarta os registros. O `sysora doctor` avisa sobre isso.

| Chave | Tipo | Padrão | Significado |
| --- | --- | --- | --- |
| `kind` | string | obrigatório | `"stdout"` ou `"file"`. |

Para `kind = "file"`:

| Chave | Tipo | Padrão | Significado |
| --- | --- | --- | --- |
| `path` | caminho | obrigatório | O arquivo JSON lines. O diretório é criado se não existir. |
| `max_bytes` | inteiro, acima de 0 | `67108864` (64 MiB) | Quando uma escrita levaria o arquivo além deste tamanho, o arquivo é rotacionado antes. |
| `keep` | inteiro | `3` | Arquivos rotacionados mantidos, chamados de `<path>.1` (o mais novo) a `<path>.<keep>`. O mais antigo é apagado. Com `0`, o arquivo é apagado na rotação e nenhum histórico é mantido. |

`kind = "stdout"` não tem outras chaves.

## `status` {#status}

O agente reescreve o arquivo de status depois de cada rodada, e mais uma vez quando para, com `running` definido como false. A escrita é atômica: um arquivo temporário, depois uma renomeação. O `sysora status` o imprime, e o `sysora health` o lê. O relatório indica em `pid` o processo do agente, e o `sysora agent start` e o `sysora stop` encontram o agente por meio dele, veja [`agent stop` e `stop`](cli.md#agent-stop-and-stop).

| Chave | Tipo | Padrão | Significado |
| --- | --- | --- | --- |
| `enabled` | booleano | `true` | Escrever o arquivo de status. Com `false`, o `sysora status` não tem nada para ler, o `sysora health` sempre falha, e o `sysora agent start` e o `sysora stop` se recusam a rodar, porque não conseguem encontrar o agente. |
| `path` | caminho | `"/run/sysora/status.json"` | Onde escrevê-lo. O diretório é criado se o agente tiver permissão. Em um contêiner com sistema de arquivos raiz somente leitura, monte ali um volume gravável. O `sysora agent start` cria o diretório e um arquivo de probe nele antes de iniciar o agente, e recusa quando isso falha. |

## `recorder` {#recorder}

O gravador escreve as amostras e as interrupções de série de cada rodada em um trace, para que o `sysora replay` possa rodar a análise sobre elas de novo. Ele vem desativado por padrão. O formato do trace, o que ele custa e o que um replay pode e não pode testar estão em [Gravação e replay](recording.md).

| Chave | Tipo | Padrão | Significado |
| --- | --- | --- | --- |
| `enabled` | booleano | `false` | Gravar cada rodada. |
| `path` | caminho | `"/var/lib/sysora/trace.jsonl"` | O arquivo de trace. O diretório é criado se não existir. Cada execução começa um arquivo novo, e o arquivo da execução anterior vira `<path>.1`. |
| `max_bytes` | inteiro, acima de 0 | `67108864` (64 MiB) | Quando uma rodada levaria o arquivo além deste tamanho, o arquivo é rotacionado antes, e o novo arquivo começa com o seu próprio cabeçalho, para que possa passar por replay sozinho. |
| `keep` | inteiro | `3` | Arquivos rotacionados mantidos, chamados de `<path>.1` (o mais novo) a `<path>.<keep>`. Com `0`, o arquivo é apagado na rotação. |

Um trace guarda valores de rótulos, como pontos de montagem, nomes de dispositivos e o nome do host, então proteja-o como um log. No intervalo padrão, um trace cresce cerca de 19 MB por dia, e os padrões mantêm entre 10 e 14 dias, dependendo de quão cheio estiver o arquivo atual.

Um gravador que não consegue escrever é contado no status, registrado uma vez no log e tentado de novo na rodada seguinte. Ele não para o agente. Um caminho que não pode ser aberto na inicialização é um erro, como no caso de um sink de arquivo.

## `logging` {#logging}

Os logs do próprio agente vão para o stderr e nunca para o stdout, onde ficam os registros.

| Chave | Tipo | Padrão | Significado |
| --- | --- | --- | --- |
| `level` | string | `"info"` | Um entre `"error"`, `"warn"`, `"info"`, `"debug"`, `"trace"`. Qualquer outro valor é recusado. |
| `format` | string | `"text"` | `"text"` ou `"json"`. |

## Escrevendo regras personalizadas {#writing-custom-rules}

Uma regra acompanha uma métrica. Se ela não nomeia nenhum rótulo, aplica-se a todas as séries dessa métrica e mantém um estado separado para cada uma, então uma regra sobre `fs.used_percent` produz um achado por mount. As métricas que existem estão listadas em [Observabilidade](observability.md#what-the-v01-agent-collects). Um modelo carregado acrescenta `model.score`.

Estas chaves são as mesmas para todo tipo de regra.

| Chave | Tipo | Padrão | Significado |
| --- | --- | --- | --- |
| `id` | string | obrigatório em regras de limiar, senão vazio (e recusado) | Dá nome à regra. Único dentro do seu detector. Uma regra personalizada com o id de uma regra padrão a substitui. |
| `description` | string | obrigatório em regras de limiar, senão vazio | O início do resumo do achado. Defina sempre. |
| `metric` | string | obrigatório em regras de limiar, senão vazio (e recusado) | O nome exato da métrica. |
| `labels` | tabela de strings | `{}` | Só são acompanhadas as séries que trazem todos estes rótulos, com estes valores. |
| `domain` | string | obrigatório em regras de limiar, senão `"other"` | `"memory"`, `"cpu"`, `"storage"`, `"network"`, `"kernel"`, `"container"`, `"agent"` ou `"other"`. Os incidentes agrupam os achados por domínio. |
| `raise_after` | inteiro, no mínimo 1 | `3` | Rodadas consecutivas em que a condição precisa se manter antes de o achado ser gerado. |
| `clear_after` | inteiro, no mínimo 1 | `3` | Rodadas silenciosas consecutivas antes de o achado ser encerrado, e antes de uma severidade menor substituir uma maior. |

A histerese conta rodadas, e não segundos. No intervalo padrão, `raise_after = 3` significa trinta segundos. Um aumento de severidade é reportado de imediato.

Uma regra inválida impede o agente de iniciar, e a mensagem nomeia a regra:

```text
error: threshold rule "custom.broken" is invalid: neither a warning nor a critical threshold is set
```

### Regras de limiar {#threshold-rules}

Uma regra de limiar compara o valor mais recente com um limite.

| Chave | Tipo | Padrão | Significado |
| --- | --- | --- | --- |
| `comparison` | string | obrigatório | `"above"` viola o limite quando o valor é maior que ele. `"below"` viola quando é menor. |
| `warning` | número | nenhum | O limite de aviso. |
| `critical` | número | nenhum | O limite crítico. |
| `signal` | string | `"latest"` | `"latest"` compara o valor mais novo. `"delta"` compara a variação desde a rodada anterior, o que serve para contadores como `vm.oom_kills_total`. Um achado de delta diz `rose by 1 (above 0)`, e a sua evidência guarda a variação como `value` e o próprio contador como `latest`. `"onset"` só gera um achado quando uma leitura está em uma faixa pior que a anterior, e depois dura enquanto a leitura mais nova continua além do limite, o que serve para uma flag como `fs.read_only`. |

Defina `warning`, `critical` ou os dois. Com os dois, eles precisam estar em ordem para a comparação: para `"above"`, `warning` não fica acima de `critical`, e para `"below"`, `warning` não fica abaixo de `critical`.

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

Use `"below"` para acompanhar um valor que cai. `net.link_up` vale 1 quando uma interface está ativa.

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

Uma regra `"onset"` serve para um estado que faz parte de como o host é configurado quando o agente o vê pela primeira vez, e que só é uma falha quando aparece depois. Uma leitura é um início quando a sua severidade é maior que a da leitura anterior. Uma série que está além de um limite desde a sua primeira leitura não gera nada, e o mesmo vale para uma que volta a ficar além dele depois de uma lacuna. Depois de gerado, o achado dura, e pode escalar, enquanto a leitura mais nova continua além do limite, e é encerrado depois de `clear_after` rodadas de volta aos limites. Um cruzamento do limite acontece em uma única rodada, então `raise_after` precisa ser 1, e qualquer outro valor é uma regra inválida.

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

A regra padrão `storage.read_only` é uma regra onset, porque a raiz de um contêiner executado com `--read-only` é somente leitura desde o começo, e o mesmo vale para `/etc/hostname`, que o Docker monta nele. Para voltar à regra baseada em nível da `0.1.0-alpha.2`, na qual todo sistema de arquivos somente leitura gera um aviso, substitua a regra padrão pelo seu id com uma regra que deixe `signal` em `"latest"` ([Substituindo uma regra padrão](#replacing-a-default-rule)).

### Regras de previsão {#forecast-rules}

Uma regra de previsão ajusta uma reta pelos `window` pontos mais novos e estima quando a série alcança `limit`. Ela gera um achado quando esse tempo está dentro do horizonte.

| Chave | Tipo | Padrão | Significado |
| --- | --- | --- | --- |
| `limit` | número | `0.0` | O valor para o qual a série está caminhando. Defina sempre. |
| `window` | inteiro | `120` | Pontos usados no ajuste. No mínimo `min_points`. |
| `min_points` | inteiro, no mínimo 3 | `30` | Com menos pontos que isto, a regra fica em silêncio. |
| `min_r_squared` | número, de 0 a 1 | `0.8` | Quão bem a reta precisa se ajustar. Uma série ruidosa com tendência fraca fica em silêncio. |
| `warning_within` | duração | `"24h"` | Aviso quando se espera que o limite seja atingido dentro deste tempo. |
| `critical_within` | duração, acima de 0 | `"1h"` | Crítico quando se espera que o limite seja atingido dentro deste tempo. Não pode ser maior que `warning_within`. |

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

### Regras de anomalia {#anomaly-rules}

Uma regra de anomalia compara o valor mais novo com a mediana dos `window` pontos anteriores, medida em desvios robustos (o desvio absoluto mediano, escalado). Alguns valores atípicos no histórico não escondem o próximo.

| Chave | Tipo | Padrão | Significado |
| --- | --- | --- | --- |
| `window` | inteiro | `60` | Pontos de histórico por trás do baseline. No mínimo `min_points`. |
| `min_points` | inteiro, no mínimo 3 | `30` | Com menos histórico que isto, a regra fica em silêncio. |
| `warning_z` | número, acima de 0 | `6.0` | Desvios para um aviso. |
| `critical_z` | número, acima de 0 | `12.0` | Desvios para um achado crítico. Não pode ser menor que `warning_z`. |
| `direction` | string | `"up"` | `"up"`, `"down"` ou `"both"`: qual lado do baseline conta. |
| `min_scale` | número, acima de 0 | `1.0` | O menor desvio que vale a pena medir, na unidade da própria métrica. Sem isso, uma série plana transformaria ruído em alarme. |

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

### Regras de mudança {#shift-rules}

Uma regra de mudança encontra um nível que se deslocou e continua deslocado, usando um CUSUM. Ela calcula a mediana dos `baseline` pontos mais antigos e depois soma quanto cada um dos `recent` pontos mais novos se afasta dela, menos `drift`, sem nunca ficar abaixo de zero. Ela precisa de `baseline + recent` pontos de histórico, então essa soma não pode exceder `store.capacity_per_series`. Não há regras de mudança padrão.

| Chave | Tipo | Padrão | Significado |
| --- | --- | --- | --- |
| `baseline` | inteiro, no mínimo 10 | `60` | Pontos mais antigos que definem o nível normal. |
| `recent` | inteiro, no mínimo 2 | `12` | Pontos mais novos que são testados contra ele. |
| `drift` | número, no mínimo 0 | `0.5` | Desvio tolerado a cada passo antes de contar. |
| `warning_h` | número, acima de 0 | `8.0` | Soma para um aviso. |
| `critical_h` | número, acima de 0 | `16.0` | Soma para um achado crítico. Não pode ser menor que `warning_h`. |
| `direction` | string | `"up"` | `"up"`, `"down"` ou `"both"`. |
| `min_scale` | número, acima de 0 | `1.0` | Como nas regras de anomalia. |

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

Os valores destes exemplos mostram a forma de cada regra. Não são recomendações calibradas: calibre os limites com os seus próprios hosts.

Toda regra avalia uma série enquanto o seu ponto mais novo não for mais antigo que um intervalo e meio, de modo que uma série que perde uma rodada é avaliada de novo no seu ponto mais novo. Além desse limite a série fica indisponível, e o seu achado é mantido, sem ser gerado nem encerrado.

### Acompanhando a pontuação de um modelo {#watching-a-model-score}

Um modelo carregado publica a sua pontuação como a série `model.score`, rotulada com o id do modelo, assim que cada feature do modelo tem uma janela completa de pontos. Os limiares do próprio modelo já geram achados a partir da pontuação. Uma regra sobre `model.score` é uma visão extra dela, por exemplo uma que reage apenas a uma pontuação que se mantém alta:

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

A regra fica em silêncio quando nenhum modelo com esse id está carregado. A série `model.score` é descrita em [observers.md](observers.md#the-modelscore-series).

### Desativando regras padrão {#disabling-default-rules}

Remova regras padrão individuais pelo id com `disable`. Os ids estão em [Regras padrão](#default-rules).

```toml
[observers.threshold]
disable = ["cpu.iowait", "cpu.steal"]
```

Desligue um detector inteiro, ou mantenha um detector apenas com as suas próprias regras:

```toml
[observers.anomaly]
enabled = false

[observers.forecast]
defaults = false
```

### Substituindo uma regra padrão {#replacing-a-default-rule}

Uma regra personalizada com o id de uma regra padrão substitui a regra padrão por inteiro. As chaves que você omite assumem os padrões de regra das tabelas acima, e não os valores da regra que você substitui, então repita os `labels` dela e os seus `raise_after` e `clear_after` quando fizerem diferença.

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

Duas regras personalizadas do mesmo detector com o mesmo id são um erro.

## Regras padrão {#default-rules}

O agente inicia com 47 regras: 39 regras de limiar, 4 regras de previsão e 4 regras de anomalia. As tabelas vêm de `crates/observers/src/defaults.rs`. Os limites estão na unidade da métrica. `Notes` mostra os rótulos, `increase per round` nas regras que acompanham a variação desde a última rodada, `at onset` nas regras que só geram um achado quando uma leitura passa para uma faixa pior que a anterior, e a histerese quando ela não é o padrão de 3 e 3.

O `crates/agent/tests/catalog.rs` falha quando uma regra padrão acompanha uma métrica que nenhum coletor e nenhum sinal vital do agente produz, então estes nomes continuam válidos.

### Regras de limiar padrão {#default-threshold-rules}

| Id da regra | Métrica | Domínio | Aviso | Crítico | Notes |
| --- | --- | --- | --- | --- | --- |
| `memory.high_usage` | `mem.used_percent` | memory | 90 | 97 |  |
| `memory.swap_usage` | `swap.used_percent` | memory | 50 | 80 |  |
| `memory.oom_kill` | `vm.oom_kills_total` | memory | nenhum | 0 | increase per round; raise 1, clear 6 |
| `memory.reclaim_stalls` | `vm.reclaim_stalls_per_second` | memory | 5 | 50 |  |
| `memory.pressure` | `pressure.some_avg10` | memory | 10 | 40 | labels `resource=memory` |
| `memory.pressure_full` | `pressure.full_avg10` | memory | 5 | 20 | labels `resource=memory` |
| `cpu.pressure` | `pressure.some_stall_percent` | cpu | 50 | 80 | labels `resource=cpu`; raise 6, clear 3 |
| `cpu.load` | `load.per_core_1m` | cpu | 2 | 4 | raise 6, clear 3 |
| `cpu.steal` | `cpu.steal_percent` | cpu | 10 | 25 | raise 6, clear 3 |
| `cpu.iowait` | `cpu.iowait_percent` | cpu | 30 | 60 | raise 6, clear 3 |
| `storage.filesystem_full` | `fs.used_percent` | storage | 85 | 95 |  |
| `storage.inodes_full` | `fs.inodes_used_percent` | storage | 85 | 95 |  |
| `storage.read_only` | `fs.read_only` | storage | 0 | nenhum | at onset; raise 1, clear 3 |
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
| `container.oom_kill` | `cgroup.memory_oom_kills_total` | container | nenhum | 0 | increase per round; raise 1, clear 6 |
| `container.cpu_throttled` | `cgroup.cpu_throttled_percent` | container | 25 | 60 | raise 6, clear 3 |
| `container.pids_near_limit` | `cgroup.pids_used_percent` | container | 80 | 95 |  |
| `container.memory_pressure` | `cgroup.pressure_some_avg10` | container | 10 | 40 | labels `resource=memory` |
| `agent.memory` | `agent.memory_rss_bytes` | agent | 150 MiB | 250 MiB |  |
| `agent.cpu` | `agent.cpu_percent` | agent | 5 | 25 | raise 6, clear 3 |
| `agent.slow_rounds` | `agent.tick_duration_seconds` | agent | 2 | 5 |  |
| `agent.collector_errors` | `agent.collector_errors` | agent | 0 | nenhum |  |
| `agent.dropped_samples` | `agent.samples_rejected_total` | agent | 0 | nenhum | increase per round; raise 2, clear 6 |
| `agent.sink_errors` | `agent.sink_errors_total` | agent | 0 | nenhum | increase per round; raise 1, clear 3 |
| `agent.observer_faults` | `agent.observer_faults_total` | agent | 0 | nenhum | increase per round; raise 1, clear 6 |
| `agent.observers_disabled` | `agent.observers_disabled` | agent | 0 | nenhum | raise 1, clear 1 |
| `agent.models_rejected` | `agent.models_rejected` | agent | 0 | nenhum | raise 1, clear 1 |

O `cpu.pressure` lê a fração do intervalo em que as tarefas ficaram paralisadas, porque a [primeira medição](evaluation.md#first-measurement) mostrou que a média de dez segundos do kernel demora a subir. As outras regras de pressão ainda leem a média do kernel e não foram medidas.

### Regras de previsão padrão {#default-forecast-rules}

| Id da regra | Métrica | Domínio | Limite | Aviso dentro de | Crítico dentro de |
| --- | --- | --- | --- | --- | --- |
| `storage.filesystem_forecast` | `fs.avail_bytes` | storage | 0 | 24h | 4h |
| `storage.inodes_forecast` | `fs.inodes_used_percent` | storage | 100 | 24h | 4h |
| `memory.exhaustion_forecast` | `mem.available_bytes` | memory | 0 | 1h | 15m |
| `container.memory_forecast` | `cgroup.memory_used_percent` | container | 100 | 1h | 15m |

As regras de previsão padrão definem os seus próprios valores e não usam os padrões de uma regra personalizada: uma `window` de 180 pontos, `min_points` de 60, `min_r_squared` de 0,9, e `raise_after` e `clear_after` de 6. No intervalo padrão de 10 segundos, uma regra precisa de dez minutos de leituras depois de cada inicialização antes de poder fazer previsões.

### Regras de anomalia padrão {#default-anomaly-rules}

| Id da regra | Métrica | Domínio | `min_scale` |
| --- | --- | --- | --- |
| `storage.read_latency_anomaly` | `disk.read_latency_seconds` | storage | 0,005 |
| `storage.write_latency_anomaly` | `disk.write_latency_seconds` | storage | 0,005 |
| `network.retransmit_anomaly` | `net.tcp_retransmit_percent` | network | 0,5 |
| `cpu.load_anomaly` | `load.per_core_1m` | cpu | 0,25 |

As regras de anomalia padrão mantêm uma `window` de 60 pontos, um `min_points` de 30 e a direção `"up"`, e definem `warning_z` como 8, `critical_z` como 16, e `raise_after` e `clear_after` como 3. Os padrões de uma regra personalizada são 6 e 12.

## Observando um nó a partir de um contêiner {#observing-a-node-from-a-container}

Um contêiner enxerga os seus próprios namespaces. Para observar o nó em que ele roda, dê a ele a visão do `/proc` do nó, o `/sys` e o sistema de arquivos raiz, e aponte `paths` para eles.

```toml
[paths]
root = "/host"
proc = "/proc"
sys = "/host/sys"

[collectors.filesystem]
mounts_file = "1/mounts"
```

O que cada linha representa:

- `proc = "/proc"` fica como está. Com `hostPID: true` (`--pid=host` no Docker), o `/proc` do contêiner lista os processos do nó, e os seus arquivos que abrangem o sistema todo, como `meminfo`, `stat` e `loadavg`, descrevem o nó. Com `hostNetwork: true` (`--network=host`), o `/proc/net` é o do nó.
- `sys = "/host/sys"` é o `/sys` do nó, montado como somente leitura. Ele fornece os dispositivos de bloco, o estado das interfaces, a hierarquia de cgroups do nó e os arquivos DMI que a detecção de ambiente lê.
- `root = "/host"` é o `/` do nó, montado como somente leitura. O coletor de sistema de arquivos chama `statvfs` em cada ponto de montagem do nó abaixo deste prefixo.
- `mounts_file = "1/mounts"` lista os mounts do processo 1. O padrão `self/mounts` lista os mounts do próprio contêiner. Com `hostPID`, o processo 1 é o init do nó.

Os dois mounts são somente leitura, e o agente nunca escreve neles. Mesmo assim, eles deixam qualquer coisa que rode no contêiner ler os arquivos do nó, o que é uma exposição deliberada. [deployment.md](deployment.md#security-trade-offs-of-host-mounts) a lista, e o DaemonSet de exemplo em `deploy/kubernetes/daemonset.yaml` aplica esta receita com a configuração de `deploy/kubernetes/sysora.toml`.

Sem estes ajustes e mounts, o agente ainda roda, mas descreve o contêiner e não o nó. [O que um contêiner não consegue ver](deployment.md#what-a-container-cannot-see) lista as diferenças.

## Checando uma configuração {#checking-a-configuration}

```console
$ sysora config check --config sysora.toml
configuration is valid (sysora.toml)
$ sysora config show --config sysora.toml
```

O `sysora doctor` executa a mesma validação, e também reporta os coletores, o pacote de modelos e o caminho do status do host em que roda. A sua primeira linha diz de onde veio a configuração: um arquivo carregado é uma verificação aprovada que nomeia o caminho, e os padrões embutidos são uma informação que aponta para o `sysora init`.
