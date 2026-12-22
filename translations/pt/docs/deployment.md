# Implantação {#deployment}

O agente da v0.1 roda como um serviço do systemd em um host ou VM, como um contêiner e como um DaemonSet do Kubernetes que observa o seu nó. Os três rodam o mesmo `sysora run` com o mesmo modelo de configuração. Esta página cobre como instalar, verificar, dimensionar, atualizar e remover cada um deles.

> Status. O pré-lançamento `v0.1.0-alpha.3` está publicado no GitHub, com um tarball para `x86_64-unknown-linux-musl` e outro para `aarch64-unknown-linux-musl`, cada um com um arquivo SHA-256, e no `ghcr.io/cspatric/sysora` como uma imagem multiarquitetura. Nada é assinado. O `crates/agent/tests/example_config.rs` verifica que as duas configurações de exemplo são lidas e validadas, e que o exemplo do host fica dentro dos diretórios que a unit do systemd cria. A imagem amd64 foi executada no Docker em um host com o comando de [Um contêiner que observa a si mesmo](#a-container-that-watches-itself). A instalação de [Bare metal ou VM com systemd](#bare-metal-or-vm-with-systemd), a partir de um tarball x86_64 da `0.1.0-alpha.3` empacotado do jeito que o workflow de release o empacota, foi executada em uma máquina virtual Ubuntu 24.04: o serviço iniciou, carregou os três modelos do pacote e passou no `sysora doctor`, e a atualização do pacote de [Atualização](#upgrading) substituiu o pacote e manteve o backup. Fora isso, os manifestos e os comandos de contêiner desta página não foram executados. Trate como não confirmado o que está marcado como **Verify**.

| Onde | Arquivos | O agente enxerga |
| --- | --- | --- |
| Um host ou VM sob o systemd | `deploy/systemd/sysora.service`, `deploy/config/sysora.toml` | O host. |
| Um contêiner | `Dockerfile` | O contêiner, ou o host se você der a ele mounts do host. |
| Um nó do Kubernetes | `deploy/kubernetes/` | O nó, por meio de mounts do host. |

O agente apenas lê o host. Ele escreve o seu próprio arquivo de status e, se você os configurar, arquivos de registros. Não abre nenhuma porta, não faz nenhuma chamada de rede e não precisa de nenhuma capacidade. As razões estão no [ADR 0008](adr/0008-cloud-native-agent-contract.md). A única exceção opcional são os [Nomes de contêineres](#container-names): quando você os ativa, o agente envia uma requisição de leitura ao socket Unix do runtime de contêineres.

## Bare metal ou VM com systemd {#bare-metal-or-vm-with-systemd}

Instale o binário, a unit, a configuração de exemplo e o pacote de modelos a partir de um release. Um tarball de release `sysora-v<version>-<target>.tar.gz`, como os dois da `v0.1.0-alpha.3`, contém o binário, `LICENSE`, `README.md`, `sysora.service` e `sysora.toml` em um único diretório, para `x86_64-unknown-linux-musl` ou `aarch64-unknown-linux-musl`. A partir da `v0.1.0-alpha.3`, o diretório também contém o pacote de modelos `sysora-trained` em `share/sysora/models`: o seu `manifest.toml`, três arquivos de pesos e o seu `NOTICE`. Baixe o tarball com o arquivo `.sha256` ao lado dele, confira-o e instale os arquivos:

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

O `sysora models install` confere o digest de cada arquivo de pesos, copia o pacote de modelos para `models.dir`, `/usr/share/sysora/models` na configuração de exemplo, e imprime os modelos que carregam. Ele recusa um diretório que já tenha arquivos, veja [Atualização](#upgrading). Pule essa linha para rodar só com os observadores estatísticos.

Se preferir compilar a partir do código-fonte, instale os arquivos do repositório:

```console
$ cargo build --release --locked -p sysora-cli
$ sudo install -m 0755 target/release/sysora /usr/bin/sysora
$ sudo install -D -m 0644 deploy/config/sysora.toml /etc/sysora/sysora.toml
$ sudo sysora models install --config /etc/sysora/sysora.toml models/sysora-trained
$ sudo install -m 0644 deploy/systemd/sysora.service /etc/systemd/system/sysora.service
$ sudo systemctl daemon-reload
$ sudo systemctl enable --now sysora
```

O checksum detecta um download danificado. Nada é assinado, então ele não mostra quem publicou o arquivo.

A unit executa `/usr/bin/sysora run --config /etc/sysora/sysora.toml`. Verifique:

```console
$ systemctl status sysora
$ sysora doctor
$ sysora status
$ sysora health
```

O `sysora doctor`, o `status` e o `health` leem `/etc/sysora/sysora.toml` sem nenhuma opção, porque ele existe, então olham o mesmo arquivo de status que o serviço. Quando você os roda como um usuário comum que tem um arquivo em `~/.config/sysora/sysora.toml`, esse arquivo é lido primeiro, então passe `--config /etc/sysora/sysora.toml` para olhar o serviço.

A configuração de exemplo, `deploy/config/sysora.toml`, mantém os padrões dos coletores e das regras. Ela roda a cada 10 segundos, escreve registros no stdout e em um arquivo rotativo, `/var/log/sysora/records.jsonl` (32 MiB por arquivo, 5 mantidos), e mantém o arquivo de status em `/run/sysora/status.json`. Sob o systemd, stdout e stderr vão para o journal, então `journalctl -u sysora -o cat` mostra registros e logs juntos, e o arquivo guarda só os registros.

A unit é reforçada:

| Configuração | Efeito |
| --- | --- |
| `DynamicUser=yes` | Roda como um usuário transitório sem privilégios. Não há conta para criar. |
| `RuntimeDirectory=sysora`, `LogsDirectory=sysora`, `StateDirectory=sysora` | Cria `/run/sysora` (arquivo de status), `/var/log/sysora` (sink de arquivo) e `/var/lib/sysora` para o usuário. O agente escreve nos dois primeiros, e em `/var/lib/sysora` só quando o gravador está ativado, porque o caminho padrão do trace é `/var/lib/sysora/trace.jsonl`. |
| `NoNewPrivileges=yes`, `CapabilityBoundingSet` e `AmbientCapabilities` vazios | Nenhum privilégio e nenhuma capacidade. |
| `ProtectSystem=strict`, `ProtectHome=yes`, `PrivateTmp=yes`, `PrivateDevices=yes` | O sistema de arquivos fica somente leitura, exceto nos diretórios acima. |
| `ProtectKernelTunables`, `ProtectKernelModules`, `ProtectKernelLogs`, `ProtectControlGroups`, `ProtectClock`, `ProtectHostname` | As interfaces do kernel ficam somente leitura ou ocultas. |
| `RestrictAddressFamilies=AF_UNIX`, `IPAddressDeny=any` | Sem rede. O agente não faz nenhuma chamada de rede. `AF_UNIX` continua permitido, o que a consulta opcional de nomes de contêineres exige. **Verify** isso com esta unit, veja [Nomes de contêineres](#container-names). |
| `RestrictNamespaces`, `RestrictRealtime`, `RestrictSUIDSGID`, `LockPersonality`, `MemoryDenyWriteExecute` | Outras restrições ao que o processo pode fazer. |
| `SystemCallFilter=@system-service` sem `@privileged` e `@resources` | Só as chamadas de que um serviço comum precisa. |
| `MemoryMax=256M`, `TasksMax=64` | Tetos de recursos. Veja [Dimensionamento de recursos](#resource-sizing). |
| `Restart=on-failure`, `RestartSec=5s`, `TimeoutStopSec=15s` | Reinicia após uma falha e para em até 15 segundos. |

A unit não usa o watchdog do systemd, então um agente travado não é reiniciado pelo systemd. Rode `sysora health` a partir do seu monitoramento se precisar disso.

O `ExecStart` precisa apontar para o binário nativo, não para o launcher do npm. O launcher é um processo Node, e sob `MemoryDenyWriteExecute=yes` o Node para na inicialização com um erro fatal do V8 (verificado com o Node 22.22.2 em uma unit transitória do `systemd-run` que define só essa opção). Os tarballs do release e a imagem de contêiner trazem o binário sem Node, e o pacote de plataforma `@sysora/cli-linux-x64` ou `@sysora/cli-linux-arm64` guarda o mesmo arquivo.

## Sem acesso root {#without-root-access}

Para testar o agente em um host onde você não pode, ou não quer, instalar um serviço, rode-o como um usuário comum a partir do seu diretório home. Nada fora desse diretório muda, e o agente não abre nenhuma porta.

```console
$ mkdir -p ~/sysora/bin ~/sysora/data
$ install -m 0755 sysora ~/sysora/bin/sysora
```

Escreva `~/sysora/sysora.toml` com caminhos absolutos, porque o arquivo não expande `~`. A partir da `0.1.0-alpha.2`, o `sysora init --output ~/sysora/sysora.toml` consegue escrever por você os caminhos do arquivo de status, dos registros e do trace, mas não pergunta os limites de tamanho dos arquivos nem o diretório de modelos, então este arquivo os define à mão:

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

Coloque o pacote de modelos do tarball onde o `models.dir` aponta, ou deixe de fora a seção `[models]` para rodar só com os observadores estatísticos:

```console
$ ~/sysora/bin/sysora --config ~/sysora/sysora.toml models install share/sysora/models
```

Inicie-o com baixa prioridade, desvinculado da sua sessão, com um teto no seu espaço de endereçamento, e pergunte a ele como está indo:

```console
$ (ulimit -v 1048576; setsid -f nohup nice -n 10 ionice -c3 \
    ~/sysora/bin/sysora --config ~/sysora/sysora.toml run \
    > ~/sysora/data/agent.out 2> ~/sysora/data/agent.log < /dev/null)
$ ~/sysora/bin/sysora --config ~/sysora/sysora.toml doctor
$ ~/sysora/bin/sysora --config ~/sysora/sysora.toml status
```

Para pará-lo, rode `pkill -u "$USER" -x sysora`, e `rm -rf ~/sysora` remove tudo o que ele escreveu.

O `sysora agent start` é a forma mais curta de rodar o agente como o usuário atual, sem um gerenciador de serviços. Ele inicia o `sysora run` em segundo plano com a mesma configuração, guarda a saída em `agent.log` no diretório de estado e retorna quando o agente reporta o seu status. O diretório de estado é `~/.local/state/sysora`, a menos que `XDG_STATE_HOME` esteja definido, então `rm -rf ~/sysora` não remove o log. O `sysora status` mostra o agente, e o `sysora stop` o para. Os dois comandos encontram o agente pelo arquivo de status, então `[status] enabled` precisa ser `true`, e o `agent start` se recusa a iniciar quando não consegue escrever esse arquivo. O `status.path` embutido, `/run/sysora/status.json`, fica em um diretório que um usuário comum não pode criar, então mantenha a seção `[status]` do arquivo acima. O `agent start` não define prioridade nem limite, o que o comando acima faz. [`agent start`](cli.md#agent-start) e [`agent stop` e `stop`](cli.md#agent-stop-and-stop) trazem os detalhes.

Sob o systemd, use `systemctl` e não estes comandos. A unit define `DynamicUser=yes` e `Restart=on-failure`, então o agente é um processo do serviço e de outro usuário. Um usuário comum não consegue pará-lo com o `sysora stop`, que se recusa com `not allowed to stop process <pid>: it belongs to another user, run this command as that user or as root`. Use `sudo systemctl start sysora` e `sudo systemctl stop sysora`. **Verify.** O `sysora agent start` e o `sysora stop` não foram executados contra a unit, e a recusa decorre do usuário da unit e do erro que o `kill` retorna.

Para observar contêineres, liste os cgroups deles em `[collectors.cgroup]`. Com o Docker e o driver de cgroup do systemd, um contêiner é o caminho `system.slice/docker-<id>.scope` abaixo da raiz do cgroup, e o rótulo `cgroup` das suas séries é esse caminho. Um contêiner recebe um novo identificador sempre que é recriado, então um caminho com o identificador antigo é reportado como não encontrado a cada rodada. Use `system.slice/docker-*.scope` em vez disso, que acompanha os contêineres que existem, veja [Curingas em caminhos de cgroup](configuration.md#wildcards-in-cgroup-paths). Por padrão, o agente não traduz o identificador para um nome de contêiner. Os [Nomes de contêineres](#container-names) ativam isso, ao preço de deixar o usuário do agente abrir o socket do Docker. Os arquivos do cgroup são legíveis por qualquer usuário, então medi-los não exige privilégio.

O que se perde, em comparação com a unit acima:

- Nenhum reforço de segurança. O agente roda com tudo o que o seu usuário pode fazer, e ele só lê.
- Nenhum reinício após uma falha e nenhuma inicialização no boot.
- Nenhum teto de cgroup. O `ulimit` limita o espaço de endereçamento e não a memória residente, e o `nice` e o `ionice` só reduzem a prioridade.
- Só o que o seu usuário pode ler. Um mount que o kernel se recusa a medir é reportado como `denied` e não adivinhado.

Ele foi executado assim em uma máquina virtual Ubuntu 24.04 na AWS com duas vCPUs e 3,7 GB de memória, ao lado de seis contêineres. Usou 5,9 MiB de memória residente e cerca de 50 milissegundos de CPU nos seus três primeiros minutos, e o `sysora doctor` passou em todas as verificações. É uma máquina e poucos minutos, e isso não diz nada sobre um host com muita carga.

## Contêineres com Docker {#containers-with-docker}

O `Dockerfile` constrói um binário estático musl e o coloca em uma imagem distroless que roda como o usuário 65532. A imagem contém `/usr/local/bin/sysora`, o pacote de modelos `sysora-trained` em `/usr/share/sysora/models` e um `/run/sysora` que pertence a esse usuário. O build confere os digests do pacote de modelos com o binário que acabou de compilar e falha quando algum não confere. A imagem não contém shell. O seu entrypoint é `sysora` com o comando `run`, então um `docker run` simples usa os padrões embutidos. O seu `HEALTHCHECK` roda `sysora health`.

A imagem do pré-lançamento está no `ghcr.io` para `linux/amd64` e `linux/arm64`. Baixe-a ou construa uma:

```console
$ docker pull ghcr.io/cspatric/sysora:0.1.0-alpha.3
$ make docker
```

O `make docker` aplica a tag `ghcr.io/cspatric/sysora:dev`. O `make docker TAG=<tag>` define outra tag, e `IMAGE=<name>` outro nome. Use `:dev` nos comandos abaixo para rodar o seu próprio build. O workflow de release publica `ghcr.io/cspatric/sysora` para `linux/amd64` e `linux/arm64` quando uma tag `v*` é enviada.

### Um contêiner que observa a si mesmo {#a-container-that-watches-itself}

```console
$ docker run -d --name sysora --restart unless-stopped \
    --read-only --tmpfs /run/sysora:size=16m,uid=65532,gid=65532 \
    --cap-drop ALL --security-opt no-new-privileges \
    ghcr.io/cspatric/sysora:0.1.0-alpha.3
```

O sistema de arquivos raiz é somente leitura. A única escrita do agente é o arquivo de status, em um pequeno volume em memória em `/run/sysora`. Os registros estão em `docker logs sysora`, e os logs também.

O agente reporta `fs.read_only` como 1 para a raiz deste contêiner e para `/etc/hostname`, que o Docker monta nele, e não gera nenhum achado para eles: `storage.read_only` dispara quando um sistema de arquivos passa a somente leitura enquanto o agente o observa. A `0.1.0-alpha.2` gerou um aviso e abriu um incidente de armazenamento para eles no primeiro minuto.

`uid=65532,gid=65532` entrega o volume ao usuário da imagem. Sem essas duas opções, no Docker 29.9.0 o agente não conseguiu escrever o arquivo de status ali: registrou um aviso, e a verificação de saúde nunca passou. Com elas, o contêiner ficou saudável 45 segundos depois de iniciar, e o `sysora health` saiu com 0.

Este contêiner descreve a si mesmo: o seu próprio cgroup, o seu network namespace e os mounts que tem. Ele serve para experimentar o agente. Para descrever um host, dê a ele a visão do host.

### Um contêiner que observa o seu host {#a-container-that-watches-its-host}

Copie `deploy/kubernetes/sysora.toml` para `sysora.toml`. Ele define os três caminhos e o arquivo de mounts para a observação do nó, como explica [Observando um nó a partir de um contêiner](configuration.md#observing-a-node-from-a-container). Depois:

```console
$ docker run -d --name sysora --restart unless-stopped \
    --read-only --tmpfs /run/sysora:size=16m,uid=65532,gid=65532 \
    --cap-drop ALL --security-opt no-new-privileges \
    --pid host --network host \
    -v /:/host:ro,rslave -v /sys:/host/sys:ro \
    -v "$PWD/sysora.toml:/etc/sysora/sysora.toml:ro" \
    ghcr.io/cspatric/sysora:0.1.0-alpha.3 run --config /etc/sysora/sysora.toml
```

- `--pid host` faz o `/proc` listar os processos do nó e faz de `1/mounts` a tabela de mounts do nó. `--network host` faz de `/proc/net` o do nó.
- Os dois mounts somente leitura dão ao agente a raiz do nó e o `/sys`. O `rslave` faz com que mounts criados depois no nó apareçam no contêiner. Ele exige que o `/` do nó seja um mount compartilhado, o que o systemd configura por padrão. Se o Docker recusar a opção, remova `,rslave` e reinicie o contêiner depois que novos sistemas de arquivos forem montados no nó. **Verify** na sua distribuição.
- A configuração é montada em `/etc/sysora/sysora.toml`, o local padrão, então o `HEALTHCHECK` da imagem a encontra sem nenhuma opção.

Bind mounts somente leitura de `/` são uma exposição deliberada. Leia antes [Trade-offs de segurança dos mounts do host](#security-trade-offs-of-host-mounts).

Observe-o com `docker logs sysora`, `docker exec sysora /usr/local/bin/sysora doctor` e `docker inspect --format '{{.State.Health.Status}}' sysora`.

### O que um contêiner não consegue ver {#what-a-container-cannot-see}

O agente descreve o que os seus namespaces e mounts mostram. Sem as opções acima:

| Falta | Efeito |
| --- | --- |
| `--pid host` | `/proc/1/mounts` e `/proc/self/mounts` são os do contêiner. As séries de sistema de arquivos descrevem os mounts do próprio contêiner, principalmente a sua raiz overlay. |
| `--network host` | As séries `net.*` descrevem as interfaces do contêiner, como `eth0`, e `net.tcp_*` descreve o network namespace do contêiner, não o do nó. |
| o `/` e o `/sys` do nó | O coletor de sistemas de arquivos só consegue medir mounts que alcança. O coletor de cgroup enxerga o cgroup do próprio agente, com o rótulo `self`, e não a hierarquia do nó. Os arquivos DMI, que detectam o provedor de nuvem, são lidos do `/sys` do contêiner. |
| um usuário que possa entrar nos diretórios acima de um mount | O `statvfs` precisa de permissão de busca em todo diretório do caminho. O agente roda como um usuário sem privilégios, então um mount abaixo de um diretório em que esse usuário não pode entrar, como um diretório `0700` do root, não é medido. Um mount de outro tipo marca o coletor como degradado; um mount `overlay` ilegível que não seja `/` não marca, porque o sistema de arquivos sob ele é medido no seu próprio mount. **Verify** nos seus nós. |

Arquivos globais do sistema, como `meminfo`, `stat`, `loadavg`, `vmstat`, `diskstats` e os arquivos de pressão, não têm namespace, então normalmente descrevem o nó mesmo a partir de um contêiner comum. Um runtime que virtualiza o `/proc`, por exemplo com o LXCFS, muda isso. **Verify** no seu runtime.

Algumas coisas nunca ficam visíveis, com nenhuma configuração, na v0.1. O agente não lê nenhum outro processo: o coletor de processos lê só o `/proc/self` do próprio agente. Ele não lê o log do kernel nem o journal, e não tem eBPF. Não consegue ver dentro de outros contêineres, nem de outros nós. O agente só mede outros cgroups se você os listar em `collectors.cgroup.paths`.

## Kubernetes {#kubernetes}

O `deploy/kubernetes/` guarda os manifestos, e o `kustomization.yaml` os reúne:

| Arquivo | O que cria |
| --- | --- |
| `namespace.yaml` | O namespace `sysora`, com o rótulo `pod-security.kubernetes.io/enforce: privileged`. |
| `serviceaccount.yaml` | A service account `sysora`, sem nenhum token de API montado. |
| `daemonset.yaml` | O DaemonSet `sysora-agent`. |
| `sysora.toml` | A configuração do agente. O Kustomize a transforma no ConfigMap `sysora-config`. |
| `kustomization.yaml` | Monta os quatro acima e define a imagem. |

O Kustomize adiciona um hash do arquivo ao nome do ConfigMap e escreve o mesmo nome no DaemonSet. Uma mudança em `sysora.toml` muda, portanto, o template do pod, e o próximo `kubectl apply -k` faz o rolling update dos agentes, que é como uma nova configuração passa a valer.

O namespace recebe o rótulo `privileged` porque o pod usa namespaces do host e volumes `hostPath`, que os perfis de Pod Security baseline e restricted não permitem. Mantenha o namespace dedicado ao agente.

```mermaid
flowchart LR
  subgraph NODE["Nó"]
    NROOT["Raiz do nó"]
    NSYS["Sys do nó"]
    NPROC["Processos e rede do nó"]
  end
  subgraph POD["Pod sysora-agent"]
    HOST["/host, somente leitura"]
    HSYS["/host/sys, somente leitura"]
    PROC["/proc do nó"]
    CONF["/etc/sysora, vindo do ConfigMap"]
    AG["sysora run"]
    RUN["/run/sysora, em memória"]
  end
  NROOT -- "montado" --> HOST
  NSYS -- "montado" --> HSYS
  NPROC -- "hostPID e hostNetwork" --> PROC
  HOST --> AG
  HSYS --> AG
  PROC --> AG
  CONF --> AG
  AG -- "escreve o arquivo de status" --> RUN
```

### Instalação {#install}

A tag da imagem em `deploy/kubernetes/kustomization.yaml` é `0.1.0-alpha.3`, a imagem do pré-lançamento no `ghcr.io`, e o DaemonSet nomeia a imagem `ghcr.io/cspatric/sysora` sem tag. Para rodar o seu próprio build, envie-o para um registry de onde o seu cluster possa baixar e troque a entrada `images` de `kustomization.yaml` pela sua imagem:

```yaml
images:
  - name: ghcr.io/cspatric/sysora
    newName: registry.example.com/sysora
    newTag: 0.1.0
```

As tags de imagem do workflow de release são a versão sem o `v` inicial. Para o pré-lançamento `v0.1.0-alpha.1`, o registry lista uma tag, `0.1.0-alpha.1`, sem `latest` e sem `major.minor`. O workflow também pede `major.minor` e `latest=auto`, que um release que não seja um pré-lançamento deve gerar. Isso ainda não rodou, então **Verify** no primeiro release estável. Aplique:

```console
$ kubectl apply -k deploy/kubernetes
$ kubectl -n sysora rollout status daemonset/sysora-agent
$ kubectl -n sysora logs daemonset/sysora-agent
$ kubectl -n sysora exec daemonset/sysora-agent -- /usr/local/bin/sysora doctor
```

O `kubectl logs` mostra registros e logs juntos. A configuração em `deploy/kubernetes/sysora.toml` escreve os logs em JSON, então toda linha é JSON: um registro tem um campo `record`, e um log tem `timestamp`, `level` e `fields`. O runtime de contêineres também marca cada linha com o stream, stdout para registros e stderr para logs, o que um coletor de logs pode usar para rotear.

### O que o DaemonSet define {#what-the-daemonset-sets}

| Configuração | Valor |
| --- | --- |
| Onde roda | Todo nó Linux. `tolerations` tolera todo taint. |
| Namespaces do host | `hostPID: true` e `hostNetwork: true`, com `dnsPolicy: ClusterFirstWithHostNet`. |
| Usuário | `runAsNonRoot`, uid e gid 65532. |
| Contêiner | `allowPrivilegeEscalation: false`, `readOnlyRootFilesystem: true`, todas as capacidades removidas, `seccompProfile: RuntimeDefault`. |
| Acesso à API | `automountServiceAccountToken: false`. O agente nunca chama a API. |
| Identidade | `NODE_NAME`, `POD_NAME` e `POD_NAMESPACE` vindos da downward API, então os registros levam o nó, o pod e o namespace sem uma chamada à API. |
| Mounts | O ConfigMap em `/etc/sysora`, somente leitura. Um `emptyDir` em memória, de 16Mi, em `/run/sysora`. O `/` do nó em `/host`, somente leitura, com propagação `HostToContainer`. O `/sys` do nó em `/host/sys`, somente leitura. |
| Recursos | Requests de 20m de CPU e 64Mi de memória. Um limite de memória de 256Mi e nenhum limite de CPU. Veja [Dimensionamento de recursos](#resource-sizing). |
| Probes | Probes de startup, liveness e readiness, todos executando `sysora health`. Veja [Probes de saúde](#health-probes). |
| Atualizações | Rolling update, um nó por vez, e um período de carência de 15 segundos. |

A configuração é `deploy/kubernetes/sysora.toml`: um intervalo de 10 segundos, `paths.root = "/host"`, `paths.proc = "/proc"`, `paths.sys = "/host/sys"`, `mounts_file = "1/mounts"`, registros só no stdout, logs em JSON e o arquivo de status no volume em memória.

O coletor de cgroup mede por padrão o cgroup do próprio agente. Para medir outros cgroups do nó, liste os caminhos deles em `collectors.cgroup.paths`, no máximo `max_cgroups` deles. Um caminho pode conter `*`, veja [Curingas em caminhos de cgroup](configuration.md#wildcards-in-cgroup-paths). Os scopes dos contêineres de um nó mantêm o caminho do cgroup como único rótulo, veja [Nomes de contêineres](#container-names).

## Nomes de contêineres {#container-names}

Por padrão, as séries de um contêiner carregam apenas o caminho do cgroup, que contém o identificador do contêiner. Com `[collectors.cgroup.names]` ativado, o agente também lê o nome do contêiner no runtime e as séries ganham um rótulo `container`. As opções e as regras estão em [configuration.md](configuration.md#collectorscgroupnames).

### O acesso ao socket equivale a root {#access-to-the-socket-is-equivalent-to-root}

O agente pede ao runtime a lista de contêineres pelo seu socket Unix, `/var/run/docker.sock` por padrão, e essa é a única requisição que ele envia. Mas quem consegue se conectar ao socket do Docker pode pedir qualquer coisa ao Docker, inclusive um novo contêiner que monte o sistema de arquivos raiz do host. **O acesso ao socket do Docker equivale a root no host.** É por isso que a opção vem desativada por padrão, e por isso você deve ativá-la só onde aceita que o usuário do agente tenha essa permissão. Ela também enfraquece o reforço de segurança da unit acima: `NoNewPrivileges` e um conjunto de capacidades vazio limitam o que o próprio processo do agente faz, e não limitam o que um runtime ao qual ele tenha acesso faz em seu nome.

Onde estiver disponível, prefira um proxy de filtragem somente leitura na frente do socket: um serviço pequeno que expõe `GET /containers/json` e recusa qualquer outra requisição. Dê ao agente acesso ao socket do proxy e não ao do runtime, e aponte `socket` para ele. O agente não precisa de mais nada do runtime. Esta página não cita nenhum produto, e o agente não foi testado com um proxy.

### Um serviço do systemd {#a-systemd-service}

O socket pertence a um grupo, `docker` por padrão. Descubra qual é e adicione esse grupo ao serviço com um drop-in, que deixa a unit instalada intacta:

```console
$ stat -c '%G' /var/run/docker.sock
docker
$ sudo systemctl edit sysora
```

No editor, escreva:

```ini
[Service]
SupplementaryGroups=docker
```

Ative a opção em `/etc/sysora/sysora.toml` e depois rode `sudo systemctl restart sysora`:

```toml
[collectors.cgroup]
paths = ["system.slice/docker-*.scope"]

[collectors.cgroup.names]
enabled = true
```

O `sysora status` mostra o que o serviço viu: um socket ausente é reportado como `not_present` e uma conexão recusada como `permission_denied`, na nota da fonte `cgroup`. O `sysora doctor` roda como o usuário que o digita, então ele diz se esse usuário consegue abrir o socket e não se o serviço consegue.

A consulta foi executada em um host de desenvolvimento, como um usuário comum do grupo `docker`, contra o Docker com o driver de cgroup do systemd. `SupplementaryGroups=` junto com `DynamicUser=yes`, e a conexão pela unit reforçada (`ProtectSystem=strict`, `RestrictAddressFamilies=AF_UNIX`), não foram executados, porque precisam de root em um host de teste. **Verify** os dois. Para remover a opção, apague o drop-in e defina `enabled = false`.

### Sem acesso root {#without-root-access-1}

A instalação em nível de usuário também pode usar nomes. O seu usuário precisa ter permissão para abrir o socket, o que normalmente significa estar no grupo `docker`, e essa é a mesma permissão equivalente a root. Um usuário que não está no grupo vê `permission_denied` na nota da fonte `cgroup`, as séries ficam sem nome, e as demais séries não são afetadas.

### Podman, contêineres e Kubernetes {#podman-containers-and-kubernetes}

- **Podman.** O serviço de API do Podman oferece um socket compatível com o Docker. Defina `socket` com o caminho dele. O agente remove a `/` inicial dos nomes do Docker e aceita os do Podman sem ela, mas isso foi testado contra um servidor falso e não contra o Podman, rootful ou rootless. **Verify**.
- **O agente em um contêiner.** O socket precisa ser montado no contêiner, o que dá ao contêiner a mesma permissão equivalente a root, e `socket` é o caminho dentro do contêiner e não é resolvido a partir de `paths.root`. Os comandos e os manifestos desta página não fazem isso. **Verify** antes de usar.
- **Kubernetes.** Os nós rodam runtimes CRI. Os scopes deles têm nomes como `cri-containerd-<id>.scope`, que o agente não consulta, e ele não fala o CRI. Os rótulos continuam sendo o caminho do cgroup. Um curinga ainda seleciona cgroups, mas a organização sob `kubepods.slice` depende da versão do Kubernetes e do driver de cgroup, então confira os caminhos no seu nó. **Verify**.

## Instalar um pacote de modelos {#installing-a-model-pack}

O release traz um pacote de modelos, `sysora-trained`, com três modelos Nano e apenas evidência do Lab ([a ficha do modelo](../models/sysora-trained/README.md)). A imagem de contêiner e uma instalação pelo tarball o colocam em `/usr/share/sysora/models`, e uma instalação pelo npm o mantém ao lado do binário. Sem um pacote de modelos, o agente roda com os seus observadores estatísticos. Um pacote de modelos é um diretório com `manifest.toml` e um arquivo `.safetensors` por modelo. Veja [O pacote de modelos](observers.md#the-model-pack).

1. Coloque o diretório onde o `models.dir` aponta, `/usr/share/sysora/models` por padrão. O `sysora models install <dir>` faz isso: verifica o pacote de modelos, copia o manifesto e os arquivos que ele lista, e confere a cópia. Ele precisa de um `models.dir` em que o usuário possa escrever, então um usuário comum define `models.dir` como um diretório próprio. Com `--force`, ele substitui um pacote que já esteja lá e mantém o diretório antigo como `<models.dir>.bak-YYYYMMDD-HHMMSS`.
2. Confira: o `sysora models verify` compara todos os digests, e o `sysora models list` mostra quais modelos carregam dentro de `models.memory_budget_mb`. O `models install` imprime a mesma tabela.
3. Reinicie o agente. A configuração e o pacote de modelos são lidos uma vez, na inicialização, e o reload é Conceptual. Não envie `SIGHUP` para pedir um reload: o agente não o trata, e o sinal encerra o processo.

O `sysora doctor` e a linha `models` do `sysora status` mostram o resultado. Um pacote de modelos que falha em uma verificação é rejeitado e o agente continua rodando.

A imagem de contêiner traz o `sysora-trained` em `/usr/share/sysora/models`. Para rodar outro pacote de modelos em um contêiner, monte-o somente leitura sobre esse diretório, o que esconde o pacote da imagem, ou no `models.dir` da sua configuração. Um ConfigMap guarda no máximo 1 MiB, então serve para um manifesto e não para pesos: entregue o pacote de modelos como um volume que a sua plataforma preenche. Nada baixa um pacote de modelos por você. Um comando `sysora models pull` é Conceptual.

## Notas sobre nuvem {#cloud-notes}

A detecção do ambiente é offline. Ela lê arquivos locais e variáveis de ambiente, e nunca chama um serviço de metadados da instância nem a API do Kubernetes. Usa os arquivos DMI em `/sys/class/dmi/id`, a flag `hypervisor` em `/proc/cpuinfo`, o texto do cgroup do processo 1 e do agente, arquivos marcadores como `/.dockerenv` e algumas variáveis de ambiente. Um probe que não encontra nada diz desconhecido, e isso não é um erro.

| Nuvem | O que a identifica, em ordem | Rótulo |
| --- | --- | --- |
| AWS | O `sys_vendor` ou o `bios_vendor` do DMI é `Amazon EC2`; ou `product_version` ou `product_name` menciona `amazon`; ou `/sys/hypervisor/uuid` começa com `ec2` (instâncias Xen mais antigas). Indícios mais fracos quando o DMI não diz nada: `AWS_EXECUTION_ENV` ou `AWS_REGION`. | `cloud.provider=aws`, e `cloud.instance_id` quando a asset tag da placa contém um identificador `i-` |
| Google Cloud | O `product_name` do DMI é `Google Compute Engine`, ou o `sys_vendor` é `Google`. Um indício mais fraco: `K_SERVICE`. | `cloud.provider=gcp` |
| Azure | A asset tag de chassi fixa do DMI do Azure, ou `sys_vendor` com `Microsoft Corporation` e `product_name` com `Virtual Machine`. Indícios mais fracos: `CONTAINER_APP_NAME` ou `WEBSITE_SITE_NAME`. | `cloud.provider=azure` |

Oracle Cloud, Hetzner, Alibaba Cloud, Vultr, DigitalOcean e OpenStack são reconhecidos pelo DMI da mesma forma. O DMI sempre prevalece sobre um indício de variável de ambiente.

O `sysora doctor` e o `sysora status` imprimem o resultado na linha `environment`. Em uma VM comum, ela mostra, por exemplo, `aws virtual machine`, `gcp virtual machine` ou `azure virtual machine`. Em um pod, ela acrescenta a carga de trabalho: `aws virtual machine, kubernetes pod sysora-agent-x7k2p in namespace sysora on node ip-10-0-3-17 (containerd)`. Os mesmos fatos são os rótulos `resource` de todo registro, cada um presente só quando conhecido: `cloud.provider`, `cloud.instance_id`, `orchestrator`, `container.runtime`, `virtualization`, `host.name`, `k8s.namespace` e `k8s.pod`.

Como nada é buscado, o agente não consegue reportar a região, a zona, o tipo da instância, as tags, nem a conta, o projeto ou a assinatura. O ID da instância da AWS aparece só quando a plataforma o coloca no DMI, e só para a AWS. Uma VM cujos dados de DMI estão ocultos ou são genéricos recebe o provedor `unknown`. Ela ainda é reportada como máquina virtual quando o `/proc/cpuinfo` tem a flag `hypervisor`. Em ARM, onde o `/proc/cpuinfo` não tem uma linha `flags`, a virtualização é `unknown`.

No Kubernetes gerenciado, os nós são VMs, então a detecção funciona a partir do DMI do nó quando o `/sys` do nó está montado e `paths.sys` aponta para ele, como no DaemonSet. Sem esse mount, o pod lê o DMI do seu próprio `/sys`, o que depende do runtime. **Verify** em nós de EKS, GKE e AKS.

## Probes de saúde {#health-probes}

O `sysora health` lê o arquivo de status. Não imprime nada e sai com 0 quando o agente está rodando e o arquivo não tem mais de três intervalos. Caso contrário, imprime uma linha no stderr e sai com 1. Veja [cli.md](cli.md#health).

| Plataforma | Probe |
| --- | --- |
| systemd | Nenhum embutido. Rode `sysora health` a partir do seu monitoramento. |
| Docker | O `HEALTHCHECK` da imagem: `sysora health` a cada 30 segundos, com timeout de 5 segundos, período de início de 30 segundos e 3 tentativas. |
| Kubernetes | Três probes exec que rodam `/usr/local/bin/sysora health`. Startup: a cada 5 segundos, 12 falhas permitidas. Liveness: a cada 20 segundos, 3 falhas. Readiness: a cada 10 segundos, 3 falhas. Cada um tem timeout de 5 segundos. |

Com o intervalo padrão, um arquivo de status com mais de 30 segundos está desatualizado. Um agente cujo loop travou falha nos probes a partir daí, e o kubelet reinicia o contêiner depois que o liveness probe falha três vezes seguidas. O limite acompanha o intervalo que o agente escreveu no arquivo, então mudar `agent.interval` o desloca. O probe e o agente precisam ler o mesmo `status.path`: mantenha o local padrão, ou passe o mesmo `--config` ou `SYSORA_CONFIG` para os dois.

O arquivo de status prova que o loop gira. Ele não prova que os sinks entregaram os registros. As falhas de entrega aparecem como `sinks ... failing` no `sysora status`, como `agent.sink_errors_total` e como a regra padrão `agent.sink_errors`.

## Dimensionamento de recursos {#resource-sizing}

As metas estão em [Observabilidade](observability.md#initial-targets-to-validate-not-guarantees). São metas a validar, não medições:

- O agente sem modelos: no máximo 100 MB de memória residente.
- Modelos: até mais 100 MB no total, como teto. O [ADR 0004](adr/0004-host-model-memory-budget.md) explica por quê.
- No máximo 1% de um núcleo, em média.

Os arquivos de implantação usam estes pontos de partida. Eles vêm das metas e não são medições:

| Onde | Configuração |
| --- | --- |
| systemd | `MemoryMax=256M`, `TasksMax=64` |
| Kubernetes | requests de 20m de CPU e 64Mi de memória, limite de 256Mi de memória, sem limite de CPU |

A memória é limitada por construção. O armazenamento de séries guarda no máximo `store.max_series` séries de `store.capacity_per_series` pontos: nos valores padrão, os pontos ocupam no máximo cerca de 22,5 MiB. Os modelos são carregados dentro de `models.memory_budget_mb`. O agente publica seus próprios números como `agent.memory_rss_bytes`, `agent.cpu_percent`, `agent.open_files`, `agent.threads` e `agent.tick_duration_seconds`, e as regras padrão `agent.memory` (150 MiB e 250 MiB) e `agent.cpu` (5% e 25%) geram achados quando ele ultrapassa o seu orçamento. Uma primeira medição rápida em uma máquina, sem pacote de modelos, mostra cerca de 5 MiB residentes e 0,02% de um núcleo no intervalo padrão ([Observabilidade](observability.md#first-measurement)), bem abaixo destes pontos de partida. Meça nos seus próprios hosts e depois ajuste os limites.

Um limite de memória do pod abaixo do baseline mais o orçamento de modelos permite que o kernel mate o agente quando um pacote de modelos grande é carregado. Dimensione o limite depois de medir com o pacote de modelos que você distribui.

## Trade-offs de segurança dos mounts do host {#security-trade-offs-of-host-mounts}

Observar um nó a partir de um pod exige mounts e namespaces que nenhuma carga de trabalho comum tem. Esta é uma exposição deliberada, decidida no [ADR 0008](adr/0008-cloud-native-agent-contract.md). O que isso significa:

| Você adiciona | O que o agente consegue ver | Se o agente fosse comprometido |
| --- | --- | --- |
| `hostPID` | A lista de processos do nó pelo `/proc`. O agente lê só `/proc/self` e arquivos globais do sistema. | Poderia ler o que é legível para o uid 65532 em `/proc/<pid>` de qualquer processo, como as linhas de comando. |
| `hostNetwork` | Os contadores de interface e as estatísticas de TCP do nó. | Compartilha o network namespace do nó, então poderia alcançar serviços que escutam só no loopback do nó. O agente não abre nenhuma conexão. |
| `/` em `/host`, somente leitura | Os pontos de montagem do nó, para o `statvfs`. | Poderia ler todo arquivo do nó que o usuário 65532 pode ler. Um mount somente leitura impede escritas, não leituras. |
| `/sys` em `/host/sys`, somente leitura | Dispositivos de bloco, estado das interfaces, dados de DMI e os cgroups do nó. | Poderia ler o sysfs. |

O que limita o dano: o agente roda como uid 65532, então as permissões de arquivo continuam valendo (`/var/lib/kubelet` normalmente não é legível por esse usuário, **Verify** nos seus nós). Ele não tem nenhuma capacidade, nenhum token de service account e nenhuma forma de obter privilégios, e tem um sistema de arquivos raiz somente leitura e o perfil seccomp padrão do runtime. O agente nunca escreve nos mounts, não abre nenhuma porta e não faz nenhuma chamada de rede.

Coisas a verificar ou limitar:

- O Kubernetes só torna somente leitura o mount do topo, a menos que `recursiveReadOnly` esteja definido no volume mount, então um sistema de arquivos montado abaixo de `/host` pode continuar gravável onde as permissões de arquivo permitirem. O manifesto não o define. **Verify** o campo, se a sua versão do Kubernetes o tem e se ele pode ser combinado com a propagação `HostToContainer` que o DaemonSet usa, antes de depender dele. O Docker tem uma opção relacionada, `bind-recursive`, e o kernel precisa ser 5.12 ou mais novo para mounts somente leitura recursivos. **Verify**.
- O namespace é `privileged` para o Pod Security, então qualquer outra carga de trabalho colocada nele também fica sem restrições.
- Deixe de fora aquilo de que você não precisa. Sem `hostNetwork`, o agente descreve a rede do pod. Sem o mount de `/`, ele não consegue medir os sistemas de arquivos do nó. Sem `hostPID`, ele não consegue ler a tabela de mounts do nó. Você também pode remover coletores com `collectors.enabled`. [O que um contêiner não consegue ver](#what-a-container-cannot-see) lista o efeito.
- Nenhum perfil de AppArmor, SELinux ou seccomp personalizado acompanha o Sysora ainda. Isso é Conceptual.

O [SECURITY.md](../SECURITY.md) diz como reportar uma vulnerabilidade.

## Atualização {#upgrading}

O agente guarda o seu histórico em memória. Uma reinicialização o perde, e as condições em andamento são geradas de novo depois de se manterem por `raise_after` rodadas. As regras que precisam de histórico ficam em silêncio até que ele se acumule de novo. As regras padrão de previsão precisam de 60 pontos, dez minutos no intervalo padrão, e as regras padrão de anomalia precisam de 30 pontos, cinco minutos.

As chaves da configuração são estritas, então uma configuração escrita para uma versão mais nova falha em um binário mais antigo. Atualize primeiro o binário, depois a configuração, e confira o arquivo novo com o binário novo antes de reiniciar:

```console
$ sysora config check --config /etc/sysora/sysora.toml
```

Leia o [histórico de mudanças](../CHANGELOG.md) antes de atualizar.

- **systemd.** Instale o binário novo sobre `/usr/bin/sysora`, substitua o pacote de modelos com `sudo sysora models install --force --config /etc/sysora/sysora.toml share/sysora/models` a partir do novo tarball e rode `sudo systemctl restart sysora`. O `--force` mantém o pacote que substitui como `/usr/share/sysora/models.bak-YYYYMMDD-HHMMSS`, que você pode remover quando o novo carregar. Confira com `sysora doctor`.
- **Docker.** Construa ou baixe a nova imagem, depois rode `docker rm -f sysora` e execute-a de novo com as mesmas opções.
- **Kubernetes.** Defina a nova tag em `deploy/kubernetes/kustomization.yaml` e rode `kubectl apply -k deploy/kubernetes`. O DaemonSet faz o rolling update de um nó por vez. Acompanhe com `kubectl -n sysora rollout status daemonset/sysora-agent`.

## Desinstalação {#uninstalling}

O Sysora não instala nenhum pacote, nenhum módulo do kernel e nenhuma conta de usuário, e escreve apenas nos caminhos da sua configuração. Há três exceções. O `sysora init` escreve o arquivo de configuração que você escolhe, e um backup do arquivo que ele substitui. O `sysora agent start` escreve o `agent.log` no diretório de estado, e o move para `agent.log.1` quando ele fica grande. O `sysora models install` mantém um pacote de modelos que ele substitui ao lado de `models.dir`, como `<models.dir>.bak-YYYYMMDD-HHMMSS`.

- **systemd.** Rode `sudo systemctl disable --now sysora`. Remova `/etc/systemd/system/sysora.service`, `/usr/bin/sysora`, `/etc/sysora` e `/usr/share/sysora`, e `/etc/systemd/system/sysora.service.d` se você adicionou um drop-in, depois rode `sudo systemctl daemon-reload`. O systemd remove `/run/sysora` quando o serviço para. Remova `/var/log/sysora` se você não precisa dos registros, e `/var/lib/sysora`, que só guarda o trace se o gravador estava ativado. O systemd mantém os dois diretórios depois que o serviço para. Com `DynamicUser`, ele pode guardá-los em `/var/log/private/sysora` e `/var/lib/private/sysora`, com os caminhos acima como links para eles. **Verify** na sua versão do systemd.
- **Docker.** `docker rm -f sysora`, depois `docker rmi` para a imagem.
- **Kubernetes.** `kubectl delete -k deploy/kubernetes` remove o namespace e tudo o que está nele, inclusive o ConfigMap. O agente não deixa nada nos nós, porque o seu único volume gravável é em memória.
