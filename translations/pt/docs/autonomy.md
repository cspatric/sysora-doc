# Arquitetura de autonomia {#autonomy-architecture}

> Proposta. Nada nesta página está implementado, e toda capacidade descrita aqui está sujeita aos experimentos do [plano de pesquisa](research-plan.md). Uma capacidade que falha nos seus critérios de aceitação é descartada ou mantida desativada por padrão, e não distribuída. O agente da v0.1 é a base de sensoriamento e avaliação sobre a qual este design se apoia. A [análise de lacunas](gap-analysis.md) lista o que falta a essa base e o [roadmap](roadmap.md) ordena o trabalho.

## Por que a arquitetura muda {#why-the-architecture-changes}

O agente da v0.1 percebe bem para o seu tamanho e depois para em um limiar. Os coletores alimentam um armazenamento limitado, os avaliadores geram achados e os achados se agrupam em incidentes. Tudo o que fica acima dessa linha foi projetado em torno de um modelo de linguagem central que faz o raciocínio. Disso decorrem dois limites.

1. O agente consegue dizer que um número cruzou uma linha. Ele não consegue decidir o que mais examinar, então todo incidente chega ao Reasoner com as evidências que os coletores fixos acabaram reunindo.
2. O conhecimento sobre o que está em execução precisa ser escrito por uma pessoa. Isso não funciona em um ambiente que o agente nunca viu.

A direção é um agente que percebe o host de forma genérica, constrói a sua própria imagem do host, decide quais evidências adicionais valem o seu custo e só consulta o modelo central quando não consegue resolver um caso localmente. A medida do sucesso é o quanto ele entende e investiga um ambiente desconhecido, pelo pouco que gasta, e não quantas métricas coleta.

## Invariantes {#invariants}

Estes dez princípios são o [ADR 0010](adr/0010-principles-for-autonomous-operation.md). Cada um deve ter um mecanismo que o imponha e um teste que falhe quando ele for violado. Os mecanismos abaixo são o design, e a maioria deles ainda não existe.

| # | Princípio | Como é imposto |
|---|---|---|
| 1 | **Percepção genérica.** O núcleo lê apenas interfaces do kernel. O conhecimento de aplicações pelo nome é um enriquecimento opcional | Os crates do núcleo não podem depender de nenhum crate de enriquecimento, o que um teste de dependências verifica. Um item do checklist de revisão rejeita nomes de aplicações, portas e convenções de frameworks no núcleo. O benchmark reservado esconde do agente os nomes das cargas de trabalho |
| 2 | **Mundo aberto.** Não observado não é ausente | As arestas do grafo e os atributos das entidades têm um estado `unknown` explícito. Uma investigação sempre mantém uma crença diferente de zero em "indeterminado" |
| 3 | **Proveniência.** Todo fato tem uma fonte, um instante e um método | Os fatos são criados por construtores que exigem um valor de proveniência. Os achados citam identificadores de evidências, e um verificador rejeita um registro cuja citação não resolve |
| 4 | **Qualidade de dados explícita.** Ausente, sem suporte, negado, desatualizado e insuficiente são estados, nunca valores padrão | O registro de capacidades e os estados de série do [ADR 0011](adr/0011-explicit-data-quality-and-capability-registry.md). Um teste por avaliador e por estado |
| 5 | **Sensoriamento não é agência.** Coletores e avaliadores não são agentes | A fronteira de crates do [ADR 0012](adr/0012-agents-separate-from-sensing.md). Os agentes dependem do armazenamento, do grafo e das ferramentas, nunca dos coletores |
| 6 | **Tudo limitado.** Cada orçamento é imposto onde é gasto | Estruturas limitadas com capacidades declaradas, o governor dos [orçamentos](budgets.md#the-governor) e um teste de consumo de recursos no CI. Nem o governor nem o teste do CI existem ainda |
| 7 | **Privilégio mínimo, somente leitura por padrão.** Apenas ferramentas tipadas | Uma ferramenta declara capacidades, custo e risco. Não há execução de processos no agente, o que é verificado por um teste que rastreia chamadas de sistema |
| 8 | **Local primeiro, modelo de linguagem por último.** Escalar com um dossiê do caso | Um contador de escaladas e um orçamento para chamadas ao Reasoner. O dossiê do caso é uma estrutura tipada, não texto livre |
| 9 | **Nenhuma saída inventada.** Nenhuma métrica, previsão ou probabilidade sem lastro | A saída de um modelo só é uma probabilidade se o manifesto dele traz evidência de calibração. Previsões abaixo do histórico mínimo retornam `Insufficient` |
| 10 | **Python somente offline.** OpenTelemetry opcional | O Python fica em `ml/`, `lab/` e `benchmarks/`. O agente não tem dependência de Python nem de OpenTelemetry |

## O que é um agente {#what-is-an-agent}

Os documentos da v0.1 chamam os detectores treinados de microagentes. Nessa direção eles não são agentes, e a palavra fica reservada.

| Termo | O que é | Exemplos | Agente? |
|---|---|---|---|
| Fonte | Lê uma interface do sistema operacional e emite observações. Passiva | Os coletores da v0.1, fontes de eventos | Não |
| Avaliador | Mapeia observações em achados com lógica fixa ou um modelo fixo. Sem objetivo, sem ação | Observadores de limiar, previsão, anomalia e mudança, o observador de modelo | Não |
| Modelo | Uma função treinada sobre uma janela de features | Os modelos Nano | Não |
| Ferramenta | Uma ação tipada, limitada e somente leitura | Ler o detalhe de um cgroup | Não |
| Agente | Tem um objetivo, crenças, memória compartilhada, uma política de decisão, ações limitadas e um orçamento | Sentinela, investigador, cartógrafo | Sim |
| Reasoner | O modelo de linguagem central, consultado na escalada | | Não, ele não é local |

## Camadas {#layers}

```mermaid
flowchart TB
  subgraph PERCEPTION["Percepção"]
    SRC["Fontes por polling<br/>procfs, sysfs, cgroup v2"]
    EVT["Fontes de eventos<br/>gatilhos de PSI, inotify, netlink, kmsg"]
    CAP["Registro de capacidades"]
  end
  subgraph REPRESENTATION["Representação"]
    STORE["Armazenamento de séries multirresolução"]
    GRAPH["Registro de entidades e<br/>grafo de conhecimento temporal"]
    FEAT["Extração de features"]
  end
  subgraph COGNITION["Cognição"]
    EVAL["Avaliadores<br/>limiar, previsão, anomalia, mudança"]
    MODELS["Modelos compactos<br/>codificador, anomalia, preditor"]
    AGENTS["Agentes<br/>sentinela, investigador, cartógrafo"]
  end
  subgraph AGENCY["Agência"]
    TOOLS["Ferramentas tipadas e probes"]
    CASE["Construtor do dossiê do caso"]
  end
  SRC --> STORE
  EVT --> STORE
  SRC --> GRAPH
  EVT --> GRAPH
  CAP -.-> SRC
  CAP -.-> EVT
  STORE --> FEAT
  GRAPH --> FEAT
  FEAT --> MODELS
  STORE --> EVAL
  EVAL --> AGENTS
  MODELS --> AGENTS
  GRAPH --> AGENTS
  AGENTS --> TOOLS
  TOOLS -. mais evidências .-> SRC
  AGENTS --> CASE
  CASE --> REASONER["Reasoner (central, na escalada)"]
  GOV["Governor de recursos e orçamentos"] -.-> PERCEPTION
  GOV -.-> REPRESENTATION
  GOV -.-> COGNITION
  GOV -.-> AGENCY
```

As setas contínuas carregam dados. As setas pontilhadas carregam controle: o registro de capacidades diz o que uma fonte pode fazer, o governor limita o que cada camada pode gastar, e uma chamada de ferramenta pede mais evidências à percepção.

## Percepção {#perception}

### Fontes e o registro de capacidades {#sources-and-the-capability-registry}

Uma fonte é um coletor por polling ou uma fonte de eventos. Cada uma declara, antes de rodar:

- as métricas, os eventos e os tipos de entidade que ela pode produzir;
- os privilégios e os recursos do kernel de que ela precisa;
- uma classe de custo, de C0 a C3, definida nos [orçamentos](budgets.md#cost-classes-of-a-source);
- a menor e a maior cadência que ela aceita;
- seus modos de falha, por exemplo uma leitura que pode travar;
- seu limite de cardinalidade.

O registro de capacidades guarda um estado para cada capacidade declarada.

| Estado | Significado | Exemplo |
|---|---|---|
| Disponível | Funcionando | |
| Degradado | Funcionando com um limite conhecido | `/proc` montado com `hidepid=2`, então só alguns processos ficam visíveis |
| Sem suporte | O host não consegue fornecê-la | Um kernel sem pressure stall information. Uma máquina virtual sem sensores de hardware |
| Negado | O host poderia fornecê-la e o agente não tem permissão | O `/proc/<pid>/io` de um processo de outro usuário. Um log do kernel restrito por `kernel.dmesg_restrict` |
| Desativado | Desligada pela configuração ou pelo governor | |
| Travado | Estourou o prazo e está em quarentena | Uma consulta de capacidade em um mount de rede que não responde |

Sem suporte e Negado são estados normais e esperados em muitos hosts. Eles são informados uma vez, com o motivo, e todo consumidor pode lê-los. Um modelo treinado com um sinal que o host não consegue fornecer declara que precisa dele, e o carregador se recusa a executá-lo às cegas.

### Fontes candidatas {#candidate-sources}

Os privilégios e as interfaces abaixo vêm da documentação do kernel quando há um link. As entradas marcadas com **Verify** foram escritas de memória e precisam ser conferidas em um kernel de destino antes de o marco começar. As classes de custo são provisórias até que o experimento E1 as meça.

| Fonte | Interface | Privilégio | Modo | Marco |
|---|---|---|---|---|
| Tabela de processos | `/proc/<pid>/stat`, `statm`, `status`. A visibilidade depende da opção de mount `hidepid` ([proc](https://docs.kernel.org/filesystems/proc.html)) | Nenhum | Polling, C1 por processo | M2 |
| Detalhe de processo | O `/proc/<pid>/io` é regido pelo acesso de leitura do ptrace ([proc_pid_io(5)](https://man7.org/linux/man-pages/man5/proc_pid_io.5.html)). Contagens de `fd`, `limits`, `smaps_rollup` | Os próprios processos, sem privilégio. Os demais exigem a capacidade de ptrace | Sob demanda, C1 a C3 | M2, M9 |
| Árvore de cgroups | Arquivos do cgroup v2: `cpu.stat`, `memory.current`, `memory.stat`, `memory.events`, `io.stat`, `pids.*`, `cgroup.events` ([cgroup v2](https://docs.kernel.org/admin-guide/cgroup-v2.html)) | Normalmente nenhum. **Verify** em hosts reforçados | Polling, C2 por cgroup | M2 |
| Pressão | `/proc/pressure/*` com os contadores `total`, e os `*.pressure` por cgroup ([PSI](https://docs.kernel.org/accounting/psi.html)) | Nenhum | Polling C0 e gatilhos | M2, M5 |
| Dispositivos de bloco | `/proc/diskstats`, incluindo os campos de discard ([iostats](https://docs.kernel.org/admin-guide/iostats.html)), `/sys/block/*/queue` | Nenhum | Polling, C0 | M3 |
| Sistemas de arquivos | `statvfs` com um prazo. O `/proc/self/mounts` aceita poll ([proc_pid_mounts(5)](https://man7.org/linux/man-pages/man5/proc_pid_mounts.5.html)) | Nenhum | Polling, mais eventos de mount | M0, M3 |
| Sockets | `NETLINK_SOCK_DIAG` ([sock_diag(7)](https://man7.org/linux/man-pages/man7/sock_diag.7.html)): estados, tamanhos de fila, temporizadores, inode do dono | **Verify** o que um chamador sem privilégios enxerga | Polling, C1 a C2 | M4 |
| Contadores de rede | `/proc/net/dev`, `snmp`, `netstat`, `softnet_stat` ([contadores snmp](https://docs.kernel.org/networking/snmp_counter.html)), `/sys/class/net` | Nenhum | Polling, C0 | M4 |
| Mudanças de link e de endereço | Grupos multicast do `NETLINK_ROUTE` ([netlink](https://man7.org/linux/man-pages/man7/netlink.7.html)) | **Verify** | Evento | M5 |
| Log do kernel | `/dev/kmsg` ([ABI](https://www.kernel.org/doc/Documentation/ABI/testing/dev-kmsg)). Restrito por `kernel.dmesg_restrict` ([sysctl](https://docs.kernel.org/admin-guide/sysctl/kernel.html)) no caso do `dmesg`. **Verify** para o `/dev/kmsg` | Pode precisar de uma capacidade | Evento | M4 |
| Ciclo de vida de processos | Conector de eventos de processo ([conector](https://docs.kernel.org/driver-api/connector.html)) | **Verify**. Historicamente uma capacidade de administração de rede | Evento, com fallback por polling | M5 |
| Mudanças de dispositivo | `NETLINK_KOBJECT_UEVENT` | **Verify** | Evento | M5 |
| Journal | O journal do systemd, como fonte opcional | Ser membro de um grupo do journal, em geral | Evento | M4, opcional |
| Units do systemd | Derivadas primeiro dos caminhos de cgroup, então nenhum barramento é necessário. O estado e as contagens de reinício precisam do barramento do sistema | Nenhum para a derivação. **Verify** para o barramento | Polling | M4, barramento opcional |
| Saúde do hardware | `/sys/class/hwmon` ([hwmon](https://docs.kernel.org/hwmon/sysfs-interface.html)), `/sys/class/thermal`, EDAC ([edac](https://docs.kernel.org/driver-api/edac.html)), `/sys/class/power_supply` | Nenhum | Polling, lento. Em sua maior parte Sem suporte em máquinas virtuais | M4 |
| Rastreamento do kernel (pacote opcional) | Programas eBPF compilados uma vez contra o BTF ([BPF](https://docs.kernel.org/bpf/)): latência da fila de execução, histogramas de latência de bloco, rastreamento de retransmissões | Capacidades para BPF e para eventos de perf. **Verify** por versão do kernel | Evento | Depois do M9, atrás de uma feature flag |

Três notas sobre a tabela.

- **Processos ocultos.** Um host montado com `hidepid=1` ou `2` esconde os processos de outros usuários de um agente sem privilégios. Isso é Degradado, com o motivo, e não uma tabela de processos vazia.
- **eBPF.** O agente é um binário estático que roda sem privilégios. O eBPF precisa de privilégios e de um kernel com BTF. Por isso ele é distribuído como um pacote opcional, atrás de uma feature do Cargo e de uma verificação de capacidade em runtime. Ele vem desativado por padrão e tem o seu próprio orçamento de memória.
- **O barramento do sistema.** Um cliente de barramento em Rust puro adiciona dependências e tamanho ao binário. O custo é medido antes de a fonte ser aceita, e a derivação a partir dos caminhos de cgroup vem primeiro porque não precisa de nada.

### Coleta orientada a eventos {#event-driven-collection}

O polling em cadência fixa desperdiça despertares quando nada acontece e reage tarde quando algo acontece. O kernel oferece notificações para os eventos que mais importam.

- Gatilhos de pressão: escreva `some 150000 1000000` em um arquivo de pressão e use poll no descritor. As janelas vão de 500 ms a 10 s, e um chamador sem privilégios precisa usar um múltiplo de 2 s. As notificações são limitadas a uma por janela, e cada gatilho precisa do seu próprio descritor ([PSI](https://docs.kernel.org/accounting/psi.html)).
- Eventos de cgroup: `memory.events`, `pids.events` e `cgroup.events` geram um evento de arquivo modificado quando mudam, então podem ser observados com poll ou inotify ([cgroup v2](https://docs.kernel.org/admin-guide/cgroup-v2.html)). `memory.events` é hierárquico, e `memory.events.local` é local ao cgroup.
- Mudanças de mount: o `/proc/self/mounts` aceita poll.
- Log do kernel, ciclo de vida de processos e mudanças de link e de dispositivo, por netlink e `/dev/kmsg`. Veja a tabela acima.

Um evento faz duas coisas. Ele registra o evento, com a hora, como uma observação e uma entrada da linha do tempo. Também pede ao agendador uma rajada curta de amostragem em cadência mais alta em torno do recurso afetado, para que a causa seja capturada enquanto ainda está acontecendo. O polling continua sendo o baseline e a reconciliação, porque uma fonte de eventos pode perder eventos, e o valor obtido por polling é o que a corrige.

### Agendamento adaptativo {#adaptive-scheduling}

Um intervalo global é substituído por um intervalo por fonte, com quatro políticas candidatas que os experimentos E3 e E4 comparam com cadências fixas, com a mesma CPU.

1. **Fixa por classe.** Fontes essenciais baratas na cadência base, as caras mais devagar. Este é o baseline.
2. **Guiada pela surpresa.** A cadência encurta, até o seu mínimo, quando uma série se afasta do seu baseline ou a pressão sobe, e relaxa com backoff quando ela está estável.
3. **Rajadas disparadas por eventos.** Um evento aumenta a cadência das fontes relacionadas por um tempo fixo.
4. **Atenta ao orçamento.** O governor ajusta cada cadência para que o custo medido caiba no orçamento.

Cada fonte roda sob um prazo, em um worker que a thread de agendamento nunca aguarda. Uma fonte que excede o prazo é marcada como Travada e posta em quarentena, e a rodada segue sem ela. O número de workers é limitado pelo número de fontes, porque uma thread presa no kernel não pode ser morta.

## Representação {#representation}

### Armazenamento de séries {#series-store}

O nível bruto continua como está: um buffer circular limitado por série, a 16 bytes por ponto. Duas mudanças decorrem da análise de lacunas.

- **Níveis de longo horizonte para algumas séries.** Prever que um disco enche em um dia exige mais do que a meia hora de histórico que a regra padrão usa. Um pequeno conjunto de séries, como o espaço livre por mount, a memória disponível e o uso de inodes, mantém agregações de um minuto e de cinco minutos por 24 horas e por 14 dias, com mínimo, máximo, média e contagem. Cerca de 64 séries cabem em 6 MiB.
- **Cotas.** Cada métrica e cada fonte tem um teto, para que um número crescente de cgroups ou de interfaces não deixe sem espaço as séries registradas primeiro.

### Entidades e identidade {#entities-and-identity}

Uma entidade é algo que o host contém e que persiste entre amostras. A identidade vem do kernel, e não de um nome, e é escolhida para que um identificador reciclado nunca seja confundido com o objeto antigo.

| Tipo | Identidade | Por quê |
|---|---|---|
| Processo | O id do processo com a sua hora de início e o id de boot | Os ids de processo são reciclados |
| Cgroup | O cgroup id do diretório, com o caminho como atributo | Um caminho pode ser reutilizado por um cgroup novo. **Verify** que o id é estável após a recriação |
| Socket | O inode com o namespace de rede | O par é único em um host |
| Listener | Namespace, protocolo, endereço e porta | |
| Dispositivo de bloco | Números major e minor | |
| Mount | O id do mount com o número do dispositivo | |
| Interface de rede | O índice da interface com o namespace | |
| Endpoint remoto | Um hash com salt do endereço, com porta e protocolo | Os endereços de outros hosts são dados pessoais por padrão. O salt fica no host |
| Arquivo | Dispositivo e inode, apenas para arquivos mantidos por uma entidade sob investigação | Nunca enumerados em massa |

Os atributos são um conjunto aberto de pares de chave e valor, cada um com proveniência. O agente guarda o nome do processo e o caminho do executável. Por padrão, ele não guarda linhas de comando nem variáveis de ambiente, porque elas podem conter segredos.

### Grafo de conhecimento temporal {#temporal-knowledge-graph}

O grafo liga entidades. Cada nó e cada aresta tem um intervalo de validade (visto pela primeira vez, visto pela última vez), uma fonte, uma confiança e referências às evidências em que se baseia.

| Aresta | Fonte | Como se sabe |
|---|---|---|
| Pai de | Observado | A tabela de processos |
| Membro de | Observado | Um processo pertence a um cgroup, segundo o `/proc/<pid>/cgroup` |
| Escuta em | Observado | Um inode de socket casado com os descritores de um processo e com a tabela de sockets |
| Conecta-se a | Observado | Os dois endpoints de uma conexão no host resolvem para entidades. Um endpoint remoto continua opaco |
| Monta | Observado | A tabela de mounts |
| Usa o dispositivo | Observado | As linhas por dispositivo do `io.stat` de um cgroup |
| Compartilha recurso | Observado | Irmãos em um cgroup que tem um limite. Processos que compartilham um dispositivo |
| Covaria com | Inferido | Uma relação estatística entre as séries de duas entidades, com uma significância e uma defasagem |

Regras que mantêm o grafo honesto:

- **O observado e o inferido nunca se misturam.** Uma aresta inferida carrega a sua confiança e o teste que a produziu, e nunca é promovida a aresta observada. Tudo o que renderiza o grafo mostra a diferença.
- **Mundo aberto.** Uma aresta ausente significa desconhecido. Um consumidor consulta `neighbors(entity, kinds, depth)` e recebe de volta o que foi visto, mais quais fontes não conseguiram ver.
- **Limitado.** No máximo 20.000 nós e 100.000 arestas por padrão, com tetos por tipo. Os vistos há mais tempo saem primeiro, e as entidades a que um incidente ou uma investigação aberta se refere ficam protegidas. Processos de vida curta são consolidados em um nó de resumo sob o processo pai, para que uma tempestade de forks não inunde o grafo.

### Extração de features {#feature-extraction}

Os modelos precisam dos mesmos números no treinamento e no host. Uma especificação de features é declarada no manifesto do modelo e executada duas vezes, uma em Python para o treinamento e outra em Rust para a inferência.

| Parte | Conteúdo |
|---|---|
| Entradas | Seletores de séries, por métrica e por filtros de rótulos ou relativos a uma entidade, como a entidade com o maior crescimento de memória |
| Janela | Número de pontos, em uma dada resolução |
| Transformações | Identidade, logaritmo, diferença, taxa, razão entre duas séries, padronização robusta sobre uma janela |
| Lacunas | Lacuna máxima e uma regra de preenchimento: nenhuma, último valor ou interpolação até um limite |
| Qualidade | Cobertura mínima da janela |

O extrator devolve a janela com um valor de cobertura, ou `Insufficient` quando a cobertura fica abaixo do mínimo. Um teste de paridade roda as duas implementações sobre os mesmos traces gravados e exige saída igual dentro de 1e-5. A especificação é versionada e entra no digest do pacote, então um modelo não pode rodar sobre features com as quais não foi treinado.

## Aprendizado {#learning}

Todo o treinamento acontece offline, em Python, e o agente nunca treina pesos online. O que o agente adapta em um host é estatístico: baselines, constantes de normalização e limiares, estimados de forma robusta a partir dos dados recentes daquele host, sem precisar de rótulos.

| Modelo | Finalidade | Entrada | Saída | Baseline que ele precisa superar |
|---|---|---|---|---|
| Codificador comportamental | Representar o comportamento normal de uma classe de entidades | Uma janela de features por entidade | Um embedding de 16 a 64 números, e um erro de reconstrução ou de previsão | O z-score robusto e a detecção de mudança de nível da v0.1 |
| Pontuação de anomalia | Transformar a saída do codificador em uma pontuação por entidade | Embedding e erro | Uma pontuação, com um limiar por host vindo de dados recentes | O mesmo |
| Preditor temporal | Prever esgotamentos e trajetórias | Uma janela longa | Quantis do tempo até um limite | O ajuste linear da v0.1 |
| Inferência de relações | Propor arestas de covariação | Janelas de duas entidades | Uma aresta com uma confiança | Correlação cruzada defasada com controle de testes múltiplos |
| Seletor de ação | Escolher a próxima ferramenta | O estado de crença | Uma ferramenta e seus argumentos | O ganho esperado de informação por custo |

Os três primeiros são treinados com objetivos autossupervisionados, então não são necessários incidentes rotulados para aprender como o normal se parece: reconstrução mascarada, previsão da próxima janela e contraste entre janelas da mesma entidade e de entidades diferentes. Os modelos de relações e de ação são linhas de pesquisa, e o que é distribuído são os baselines, a menos que os modelos vençam.

Runtimes. A propagação direta nativa de rede densa da v0.1 continua para os perceptrons multicamadas pequenos. Outras arquiteturas precisam de um runtime ONNX para Rust, e a escolha entre os candidatos é feita medindo tamanho do binário, memória residente, cobertura de operadores e latência, e registrada em um ADR próprio. O [pacote de modelos](observers.md#the-model-pack) ganha um schema com a especificação de features, várias saídas nomeadas e metadados de calibração.

Saídas e honestidade. Uma saída tem um tipo: uma pontuação, um quantil, um embedding ou uma distribuição de classes. Ela só é uma probabilidade se o manifesto declara um método de calibração e o erro medido em dados reservados. Caso contrário é uma pontuação e é rotulada como tal em todo lugar. Um modelo novo roda primeiro em modo sombra, em que publica a sua pontuação e não gera nenhum achado, para que o comportamento dele possa ser comparado com o dos avaliadores antes de poder acordar alguém.

## Agentes {#agents}

### Anatomia {#anatomy}

| Parte | Conteúdo |
|---|---|
| Objetivo | O que o agente tenta alcançar, em termos que ele consegue medir |
| Crenças | Uma distribuição de probabilidade sobre as hipóteses, com incerteza |
| Memória | O blackboard compartilhado, mais estado privado |
| Observações | Fatos que ele assina: achados, surpresas, mudanças no grafo, resultados de ferramentas |
| Política | Uma função das crenças e do orçamento para uma decisão |
| Ações | Ferramentas tipadas e pedidos ao governor |
| Orçamento | CPU, tempo de relógio, chamadas de ferramentas e bytes, com um prazo |
| Ciclo de vida | Iniciado por um gatilho, termina em uma conclusão, no fim do orçamento ou em um timeout |

O blackboard guarda fatos tipados, cada um com proveniência e um tempo de vida: observações, crenças, hipóteses, evidências e resultados de ferramentas. Ele é limitado, e os fatos antigos expiram. Uma decisão é uma destas: agir com uma ferramenta, concluir, esperar ou escalar.

### Papéis {#roles}

Os papéis são genéricos e não dizem nada sobre aplicações.

- **Sentinela.** Uma por domínio de recurso. Ela mantém o que é normal para cada classe de entidade, usando o codificador e estatísticas robustas, e publica uma surpresa com a sua incerteza. Pode pedir amostragem extra barata do seu próprio conjunto de observação, e nada além disso.
- **Investigador.** Iniciado por um incidente ou por uma surpresa forte. Seu objetivo é reduzir a incerteza sobre a causa. Ele formula hipóteses, escolhe ferramentas por valor e custo, atualiza suas crenças e termina com uma conclusão.
- **Cartógrafo.** Mantém o grafo preciso para as entidades que importam. Ele reconcilia eventos com o estado obtido por polling e propõe um probe para uma entidade que é importante e pouco conhecida.

### Hipóteses {#hypotheses}

Uma hipótese é um mecanismo, expresso em termos de recursos do kernel e de eventos de ciclo de vida. Ela nunca cita uma aplicação. O conjunto é um conhecimento prévio sobre como os hosts Linux falham, e é avaliado e ampliado no experimento E9, apenas com entradas desse nível.

| Mecanismo | Assinatura genérica | Ferramentas discriminantes |
|---|---|---|
| Saturação de recurso | Pressão crescente em um recurso, utilização próxima da capacidade, uma fila de execução crescente | Maiores consumidores do recurso, detalhe dos cgroups deles |
| Crescimento de recurso | Uma alta constante na memória, nos descritores, nas threads ou no uso de disco de uma entidade | Histórico da entidade, resumo de descritores, detalhe de memória |
| Contenção | O uso de uma entidade sobe enquanto o throttling, a pressão ou a latência de outra sobe, com um recurso compartilhado | Detalhe de ambas, I/O por dispositivo, limites compartilhados |
| Limite atingido | Uso no limite de um cgroup ou de um recurso, com o contador correspondente se movendo | Detalhe do cgroup, limites |
| Degradação de dependência | Erros, resets, retransmissões ou latência subindo nas arestas para um peer, ou o estado do peer mudando | Subconjunto de sockets da entidade, detalhe do peer |
| Falha de hardware ou do kernel | Eventos do log do kernel, erros de dispositivo, oscilações de link, leituras de sensores | Janela do log do kernel, detalhe do dispositivo |
| Mudança de ambiente | Eventos de ciclo de vida, como entidades novas ou reiniciadas antes de uma mudança de comportamento | Linha do tempo do grafo |
| Indeterminado | Sempre presente, nunca zero | |

A tabela é Illustrative. Ela mostra o nível de abstração, e o conjunto real é um resultado.

### Percepção ativa {#active-perception}

O investigador escolhe a próxima ferramenta pelo que se espera que ela ensine, dividido pelo que ela custa.

```mermaid
flowchart LR
  F["Achado ou surpresa"] --> H["Formar hipóteses<br/>a partir do grafo e das evidências"]
  H --> B["Estado de crença<br/>e sua entropia"]
  B --> S["Calcular a pontuação de cada ferramenta:<br/>ganho de informação por custo,<br/>condicionado pelo risco"]
  S --> T["Executar a melhor ferramenta<br/>dentro do orçamento"]
  T --> U["Atualizar as crenças,<br/>registrar as evidências"]
  U --> D{"Entropia baixa o bastante?"}
  D -- sim --> R["Concluir, com<br/>incerteza e evidências"]
  D -- não, resta orçamento --> S
  D -- não, orçamento esgotado --> E["Escalar com um dossiê do caso"]
```

Para crenças `b` sobre as hipóteses e uma ferramenta `a` com resultados possíveis `o`:

```
gain(a)  = H(b) - sum over o of P(o | a) * H(b | o, a)
score(a) = gain(a) / (cost(a) + lambda * risk(a))
```

O agente executa a ferramenta de maior pontuação acima de um ganho mínimo, e para quando a entropia está baixa o bastante, quando o orçamento se esgota ou quando nenhuma ferramenta vale o seu custo. `H` é a entropia. Os resultados são discretizados em poucos níveis, então, com no máximo oito hipóteses, doze ferramentas e quatro níveis de resultado, o cálculo é desprezível perto do custo das ferramentas.

O que a fórmula precisa é de `P(o | h, a)`, ou seja, quão provável é cada resultado de uma ferramenta sob cada hipótese. Essas são premissas de modelagem, e não fatos. A primeira versão as deriva da semântica do kernel e as calibra com execuções de injeção de falhas no Lab. Elas são versionadas, são avaliadas no experimento E9, e uma crença é informada como não calibrada até que a sua confiabilidade tenha sido medida. Esta é a parte mais difícil do design. Se as tabelas não puderem ser tornadas precisas sem conhecimento por aplicação, então esta parte não cumpre os seus critérios de aceitação e sai da configuração padrão.

### Ferramentas {#tools}

Uma ferramenta tem entradas e saídas tipadas, capacidades declaradas, um modelo de custo, uma classe de risco e um timeout. Os argumentos são identificadores de entidades validados contra o grafo, nunca caminhos, ids de processo ou linhas de comando fornecidos por um chamador. Uma ferramenta roda dentro do agente e não inicia um processo.

| Classe de risco | Significado | Padrão |
|---|---|---|
| Passiva | Efeito desprezível sobre o host. Ler um arquivo pequeno | Permitida |
| Perturbadora | Pode custar algo ao host: pega um lock do kernel, lê muitos arquivos ou demora a executar | Permitida dentro do orçamento, e descartada primeiro pelo governor |
| Privilegiada | Precisa de uma capacidade que o agente pode não ter | Permitida só se concedida, e indisponível caso contrário |
| Intrusiva | Se acopla ao kernel ou altera estado | Desativada por padrão. Precisa de um ADR próprio |

Primeiro conjunto Illustrative. Todas são somente leitura.

| Ferramenta | Lê | Classe |
|---|---|---|
| Maiores consumidores | A tabela de processos e a árvore de cgroups que já estão em memória | Passiva |
| Detalhe de processo | `status`, `stat`, `limits`, `cgroup` de um processo | Passiva |
| Resumo de descritores | Uma contagem de descritores por tipo, de um processo, com um teto | Perturbadora |
| Detalhamento de memória | `smaps_rollup` de um processo | Perturbadora |
| Detalhe de cgroup | `cpu.stat`, `memory.stat`, `memory.events`, `io.stat`, `pids.*` | Passiva |
| Subconjunto de sockets | A tabela de sockets filtrada por entidade | Perturbadora |
| Janela do log do kernel | Um intervalo de tempo do log do kernel | Passiva, ou Negada |
| Detalhe de dispositivo | Estatísticas e configurações de fila de um dispositivo de bloco | Passiva |
| Amostragem em rajada | Uma amostra curta, de taxa mais alta, de um conjunto escolhido de séries | Perturbadora |

O detalhamento de memória é da classe Perturbadora por um motivo medido: na máquina de desenvolvimento ele custou cerca de 2,2 ms por processo, duzentas vezes uma leitura de `stat`, e é o tipo de leitura que os orçamentos restringem a poucos processos.

### Resultados {#outcomes}

Uma investigação termina em um de três resultados: uma conclusão com as suas evidências e a incerteza restante, uma escalada com um dossiê do caso, ou "indeterminado". Indeterminado é um resultado válido e contado, e é melhor do que um palpite feito com segurança. Uma conclusão nunca afirma mais do que as suas evidências sustentam.

## Escalada para o Reasoner {#escalation-to-the-reasoner}

O Reasoner é acionado quando uma investigação termina sem uma conclusão confiante, quando as crenças entram em conflito ou quando uma pessoa pede. Ele recebe um dossiê do caso, que é uma estrutura tipada. O dossiê do caso é o pacote de contexto da [arquitetura](architecture.md#example-context-packet), ampliado com crenças, proveniência das evidências e a lista do que o host não conseguiu fornecer.

- o incidente e a sua linha do tempo correlacionada;
- as principais hipóteses, com as suas crenças e as evidências a favor e contra cada uma;
- as entidades envolvidas e a vizinhança delas no grafo, com tamanho limitado;
- o que é desconhecido e o que o host não conseguiu fornecer, segundo o registro de capacidades;
- as ferramentas que foram executadas, os resultados delas em resumo e o custo;
- o orçamento gasto.

O Reasoner pode propor chamadas de ferramenta adicionais. A política local decide se elas serão executadas. A resposta dele precisa citar identificadores de evidências, e um verificador rejeita uma resposta que cita um fato que não está no dossiê do caso. O Reasoner nunca executa nada. O dossiê do caso substitui um dump de métricas brutas, que é o que o experimento E10 testa.

## Segurança {#safety}

- **Somente leitura.** O agente lê interfaces do kernel e escreve apenas os seus próprios arquivos. Um teste rastreia chamadas de sistema e falha diante de qualquer execução de processo ou de qualquer escrita fora dos diretórios do agente.
- **Imposição.** Landlock e seccomp são candidatos para impor a propriedade de somente leitura no kernel, e não apenas no código. Um ADR separado decide isso, antes de existir qualquer ferramenta acima da classe Passiva. O Landlock precisa de um kernel que o suporte, então é aplicado quando está disponível, e a sua ausência é informada como um estado de capacidade ([Landlock](https://docs.kernel.org/userspace-api/landlock.html)).
- **Sem execução livre.** Não há shell, nem linha de comando, nem caminho vindo de um chamador em nenhuma ferramenta.
- **Privacidade.** Nenhuma linha de comando, variável de ambiente ou endereço remoto em texto claro por padrão. O salt do hash do endereço nunca sai do host.
- **A remediação é separada.** Ela fica atrás do seu próprio mecanismo de políticas e do seu próprio ADR. Os níveis de autonomia em [Segurança](security.md) continuam valendo, e este plano para na observação e na investigação.

## Contratos de dados {#data-contracts}

Os registros recebem uma versão de schema e contexto suficiente para que um consumidor detecte lacunas. O esboço é Illustrative.

```json
{
  "schema": 2,
  "record": "finding",
  "agent": { "id": "a1", "boot_id": "b7", "version": "0.2.0" },
  "seq": 1204,
  "at": 1797011046688,
  "observer": { "kind": "model", "id": "memory-nano", "version": "0.1.0", "digest": "sha256:0f3a" },
  "rule": "memory.exhaustion_forecast",
  "domain": "memory",
  "severity": "warning",
  "phase": "opened",
  "subject": { "metric": "mem.available_bytes", "entity": "host" },
  "summary": "Available memory will run out",
  "evidence": [
    { "id": "e1", "kind": "series_window", "series": "mem.available_bytes",
      "from": 1797009246688, "to": 1797011046688, "points": 180,
      "min": 412000000, "max": 903000000, "last": 421000000,
      "source": "procfs:/proc/meminfo", "quality": "observed" }
  ],
  "prediction": {
    "kind": "time_to_limit", "status": "estimated",
    "point_seconds": 5400, "low_seconds": 3600, "high_seconds": 9000,
    "level": 0.8, "method": "least_squares", "calibrated": false
  },
  "data_quality": [
    { "input": "pressure.some_avg10{resource=memory}", "state": "unsupported",
      "reason": "pressure stall information is off" }
  ],
  "investigation": null
}
```

Um registro de incidente ganha uma linha do tempo correlacionada de achados, eventos de entidades, resultados de ferramentas e atualizações de crenças, as entidades envolvidas, referências a investigações e a qualidade das entradas. Um incidente deixa de ser um por domínio. Ele agrupa por entidade e por tempo, e o domínio continua sendo um rótulo. Um registro de investigação guarda o gatilho, as hipóteses com as suas crenças ao longo do tempo, cada passo com a ferramenta, os seus argumentos, o seu custo e a sua evidência, a conclusão e o orçamento gasto.

O agente também informa sobre si mesmo, como séries: CPU e memória por componente, latência de coleta por fonte, profundidade de fila, registros descartados por motivo, latência de inferência por modelo e o nível do governor.

## O que continua da v0.1 {#what-stays-from-v01}

O design reaproveita as partes que funcionam e não as reescreve.

- O trait `Collector` e os treze coletores. Eles ganham uma declaração de capacidades e de custo.
- O `SeriesStore` e os seus buffers circulares, com cotas e os níveis adicionados.
- O trait `Observer`, o pipeline com o seu isolamento de falhas, a histerese e os avaliadores de limiar, previsão, anomalia e mudança.
- O rastreador de incidentes, ampliado e não substituído.
- O formato do pacote de modelos, o carregador e as suas verificações de integridade, e o orçamento de memória do [ADR 0004](adr/0004-host-model-memory-budget.md).
- A configuração em TOML, o arquivo de status, o probe de saúde, o empacotamento e o CI.

## Questões em aberto {#open-questions}

- **Modelos de resultado sem conhecimento de aplicações.** O `P(o | h, a)` consegue chegar a uma acurácia útil só com a semântica do kernel e a calibração do Lab? O experimento E9 responde.
- **Aprendizado de grafos neste tamanho.** Um modelo aprendido de relações cabe nos orçamentos de CPU e de memória e supera a correlação defasada? É uma linha de pesquisa, e o baseline é distribuído primeiro.
- **Comportamento zero-shot.** Um codificador treinado em algumas cargas de trabalho separa o normal do anormal em cargas que nunca viu? O experimento E6 responde, e um resultado negativo também é um resultado.
- **O barramento do sistema e o eBPF.** O custo deles em tamanho, memória e privilégios diante do seu valor. Os dois são medidos antes de serem aceitos.
- **Privacidade do grafo.** O que é guardado sobre endpoints remotos e o que sai do host quando existir um Hub.
- **Escopo de frota.** Este design é por host. Um grafo entre hosts pertence ao Hub e está fora do escopo aqui.
