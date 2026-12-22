# Análise de lacunas {#gap-analysis}

Esta página compara o agente v0.1, como ele existe, com as duas direções que o projeto tomou: uma camada de percepção nativa do Linux que entende ambientes desconhecidos e um runtime de agentes com um Coder, provedores e ferramentas. Ela termina em uma lista priorizada que o [roadmap](roadmap.md) transforma em marcos, com experimentos, critérios de aceitação e orçamentos.

- **Base:** o repositório no commit `83915d6`, lido em 2026-12-11, com seus 619 testes, seus 13 coletores, seus 130 commits e os documentos existentes.
- **Medições:** feitas em um único host de desenvolvimento, Linux 7.0.0-44 com 8 CPUs lógicas. Elas mostram ordens de grandeza, e não garantias. A página de [orçamentos](budgets.md) diz como elas serão medidas de forma adequada.
- **Nada aqui está implementado.** Esta é a análise que vem antes do trabalho, e o plano aguarda aprovação.

## Resumo {#summary}

**O que a v0.1 acerta.** Ela é pequena e honesta sobre ser pequena: cerca de 4,9 MiB de memória residente, 0,02% de um núcleo com intervalo de 10 segundos, 0,25% com intervalo de um segundo e um binário de 3,0 MB. Suas camadas são bem separadas, com sensoriamento, armazenamento, avaliação, modelos e o agente em crates distintos que dependem para baixo. Ela tem configuração estrita, isolamento de panics em torno de cada observador, histerese, incidentes agrupados por domínio, um formato de pacote de modelos com verificações de integridade e de memória, detecção de nuvem offline e `HostPaths` para observar um nó a partir de um pod. A maioria das suas fórmulas de métricas confere com a documentação do kernel e com medições pareadas ([Correção das métricas](#metric-correctness)).

**Onde ela fica aquém do objetivo.**

1. **Ela não sabe dizer "não sei".** Uma amostra é apenas um número. Ausente, não suportado, negado, desatualizado e insuficiente não são estados, então um consumidor não consegue distinguir um host ocioso de um agente cego, e a regra contra dados fabricados não pode ser imposta pelos tipos.
2. **Uma leitura lenta paralisa tudo.** O loop tem uma única thread, sem prazo de leitura e com sinks síncronos. Um sistema de arquivos de rede travado bloqueia a coleta, a avaliação, a escrita do status e o encerramento.
3. **Ela enxerga pouco do host.** Apenas o próprio processo, no máximo 16 cgroups listados e nenhuma atribuição por processo, por socket ou por unit. Tudo é lido por polling, e nada reage a eventos.
4. **Ela não tem como decidir o que observar.** Os avaliadores julgam o que os coletores já reuniram. Não há grafo de entidades, nem hipóteses, nem ferramentas de investigação tipadas, nem caminho de escalada.
5. **Nada foi treinado, e nada pode ser avaliado ainda.** Não há gravador, replay, Lab, injeção de falhas nem comparação que mostre que os detectores superam um limiar. É uma lacuna de pesquisa antes de ser uma lacuna de engenharia.
6. **Todo o plano de inteligência e de execução está ausente.** Não há provedores, harness, ferramentas, permissões, sandbox, auditoria, Coder nem MCP. Isso é esperado na v0.1, e é a maior parte do trabalho novo.
7. **Alguns coletores têm defeitos verificados.** Dois deles importam na prática: um agente em contêiner pode relatar a CPU de todo o host como se fosse a sua, e uma taxa de retransmissão pode atingir o limiar crítico com um tráfego insignificante.

```mermaid
flowchart LR
  subgraph PER["Percepção"]
    P1["13 coletores<br/>existem"]
    P2["Processos, árvore de cgroups,<br/>sockets, log do kernel<br/>ausentes"]
    P3["Eventos e agendamento<br/>adaptativo<br/>ausentes"]
  end
  subgraph REP["Representação"]
    R1["Armazenamento de séries<br/>existe, sem estados de qualidade"]
    R2["Entidades e grafo<br/>ausentes"]
    R3["Especificação de features<br/>e modelos treinados<br/>ausentes"]
  end
  subgraph COG["Cognição"]
    C1["Avaliadores e incidentes<br/>existem"]
    C2["Agentes do host, probes,<br/>dossiês de casos<br/>ausentes"]
  end
  subgraph INT["Plano de inteligência"]
    I1["Provedores, harness,<br/>ferramentas, Coder, MCP<br/>ausentes"]
  end
  subgraph EXE["Plano de execução"]
    E1["Política, executor,<br/>sandbox, auditoria<br/>ausentes"]
  end
  PER --> REP --> COG --> INT --> EXE
  classDef have fill:#e6f4ea,stroke:#2f7d32
  classDef gap fill:#fdecea,stroke:#c62828
  class P1,R1,C1 have
  class P2,P3,R2,R3,C2,I1,E1 gap
```

## Método {#method}

Cada achado nomeia o tipo de evidência que o sustenta.

| Tag | Significado |
|---|---|
| code | Lido no repositório, no commit acima |
| run | Medido no host de desenvolvimento |
| doc | Declarado pela documentação do kernel ou por uma página de manual, indicada onde é usada |
| audit | Encontrado por uma auditoria independente, linha a linha, dos coletores contra o código-fonte do kernel e uma medição pareada, e depois conferido de novo lendo o código e, quando era barato, executando-o |
| design | Decorre dos requisitos e do [modelo de ameaças](threat-model.md), sem nenhuma medição por trás |

Prioridades:

| Prioridade | Significado |
|---|---|
| P0 | Correção, segurança ou honestidade do que já existe, ou um pré-requisito sobre o qual todos os itens seguintes se apoiam. Feito primeiro |
| P1 | Necessário para o objetivo central: inteligência de diagnóstico por unidade de overhead |
| P2 | Necessário para completude, escala ou operação |
| P3 | Opcional, ou pesquisa que pode não compensar |

O trabalho de auditoria tem um limite que vale para toda tag `audit`: ele cobriu um kernel em um host. Hot-plug, namespaces de cgroup e alguns caminhos de erro foram verificados a partir do código-fonte ou simulados, e os testes propostos foram conferidos por raciocínio, e não compilados.

## O que existe {#what-exists}

Esta tabela é o baseline da auditoria, o estado do commit `83915d6`. Ela não é atualizada conforme o trabalho avança: o [roadmap](roadmap.md) e o [histórico de mudanças](../CHANGELOG.md) registram o que mudou desde então. Uma linha que agora está claramente desatualizada mantém o seu número do baseline e acrescenta o estado atual depois de `Now:`.

| Área | Estado |
|---|---|
| Coletores | 13: CPU, memória, carga, uptime, disco, sistema de arquivos, rede, TCP, vmstat, pressão, cgroup, processo, limites. Cerca de 76 nomes de métricas e de 123 a 130 séries por snapshot. Now: 82 métricas no catálogo, quatro delas as métricas `agent.*` do coletor de processo |
| Armazenamento | Buffer circular de 360 pontos por série, no máximo 4.096 séries, por ordem de chegada, séries desatualizadas removidas |
| Avaliadores | 47 regras padrão distribuídas entre avaliadores de limiar, de previsão, de anomalia e de mudança, com histerese, e incidentes agrupados por domínio |
| Modelos | Um formato de pacote com verificações de integridade e um orçamento de memória, uma propagação direta de rede densa (somente `mlp`) e um observador de modelos. Não existe nenhum modelo treinado. Now: o `sysora-ml train` cria um pacote a partir de execuções gravadas, e o seu primeiro pacote, o `sysora-trained`, traz três modelos Nano apenas com evidência do Lab |
| Registros | Achados e eventos de incidente como linhas JSON no stdout e em um arquivo com rotação |
| Operação | Arquivo de status, probe `sysora health`, `doctor`, configuração TOML estrita, Dockerfile, unit do systemd reforçada e um DaemonSet. Now: também `sysora init`, um assistente interativo que grava o arquivo de configuração para as configurações que existem, um arquivo de configuração no diretório do usuário, `sysora agent start` e `sysora stop` para iniciar e parar um agente em segundo plano por meio do arquivo de status, `sysora incidents` para ler os incidentes que um agente gravou, `sysora diagnose` para uma verificação rápida do host e `sysora models install` para instalar um pacote de modelos verificado |
| Testes | 619, com hosts simulados e fixtures. Sem fuzzing, sem testes de propriedades, sem benchmarks no CI. Now: 1323 pela mesma contagem, sendo 1308 atributos `#[test]` e 15 exemplos do README, contra 605 e 14 no baseline. Na última execução completa, 1320 deles passaram e 3 foram ignorados. Entre eles há um teste de arquivos danificados dos coletores, `crates/collectors/tests/robustness.rs`, que executa cada coletor sobre arquivos danificados aleatoriamente de um host simulado. O CI o executa com 400 seeds, e o `.github/workflows/nightly.yml` o executa todos os dias com 150.000 seeds. A primeira execução desse workflow no GitHub, em 2026-12-16, passou em 47,5 minutos. É dano aleatório gerado a partir de seeds, e não fuzzing guiado por cobertura |

## Achados {#findings}

### Modelo de dados e honestidade {#data-model-and-honesty}

| ID | Lacuna | Evidência | Prioridade | Plano |
|---|---|---|---|---|
| DM-1 | Uma `Sample` é uma métrica, rótulos, um `f64` e um instante. Não há representação para ausente, não suportado, negado, desatualizado ou insuficiente, então ausência e zero parecem iguais para todo consumidor | code (`telemetry/sample.rs`) | P0 | [ADR 0011](adr/0011-explicit-data-quality-and-capability-registry.md), M0 |
| DM-2 | Os avaliadores não emitem nada quando o histórico é curto demais, e nada avisa isso. Uma regra de previsão espera 60 pontos, e o operador vê silêncio | code (`observers/forecast.rs`) | P0 | M0 |
| DM-3 | A saúde existe por coletor e não por fonte. Uma leitura negada e um kernel não suportado parecem iguais, e uma subfonte que desaparece deixa o coletor marcado como saudável | code, audit (`collectors/error.rs`, `set.rs`) | P0 | M0, registro de capacidades |
| DM-4 | Os registros não têm versão de esquema, identificador de boot nem número de sequência, então um consumidor não consegue detectar um reinício, uma lacuna ou um replay | code (`agent/sink.rs`, `observers/finding.rs`) | P0 | M0 |
| DM-5 | Um achado carrega evidência numérica em um mapa e nada mais. Não há referência à janela da série de onde ele veio, nem versão do modelo, nem predição com a sua incerteza, nem vínculo com uma investigação, nem linha do tempo ao longo de um incidente | code | P1 | M0 para o esquema, M9 para o conteúdo |
| DM-6 | O limite de séries é global e por ordem de chegada. Uma fonte que cria muitas séries, como cgroups ou mounts, pode privar as outras de espaço, e o agente não sabe dizer qual proprietário foi recusado | code (`event-engine/store.rs`) | P1 | Cotas por proprietário, M0 e M1 |
| DM-7 | O histórico é de uma hora com intervalo de 10 segundos e de seis minutos com um segundo. Não há um nível mais grosseiro, então nada consegue ver um padrão diário, e os baselines se perdem a cada reinício | code | P1 | Níveis de múltiplas resoluções e baselines persistidos, M1 |

### Agendamento e controle de recursos {#scheduling-and-resource-control}

| ID | Lacuna | Evidência | Prioridade | Plano |
|---|---|---|---|---|
| SC-1 | Nenhum prazo por coletor. A rodada executa cada coletor em sequência em uma única thread, então um `statvfs` em um mount de rede travado, ou uma leitura de sysfs presa, bloqueia a coleta, a avaliação, a escrita do status e o encerramento, que só é verificado entre as rodadas. A lista padrão de sistemas de arquivos inclui `nfs` e `cifs`. Agentes comparáveis já tiveram exatamente essa indisponibilidade | code, [trabalhos relacionados](related-work.md#what-they-teach) | P0 | Watchdog de leitura que pula a fonte com backoff, M0 |
| SC-2 | Um único intervalo global. Toda fonte roda na mesma cadência, qualquer que seja o seu custo e por mais rápido que o seu sinal mude | code (`agent/schedule.rs`) | P1 | Agendamentos adaptativos por fonte, M1, experimento E3 |
| SC-3 | Os sinks são síncronos e não têm fila nem política de descarte. Um pipe de stdout bloqueado trava a rodada | code (`agent/sink.rs`, `tick.rs`) | P0 | Fila limitada por sink com uma política de descarte com contagem, M1 |
| SC-4 | O agente mede a sua própria memória residente e a sua CPU como séries, mas não age com base nelas. Não há governor nem degradação controlada | code (`agent.rs`, `vitals`) | P1 | [Governor](budgets.md#the-governor), M1 |
| SC-5 | Os limites são silenciosos. Discos, interfaces, cgroups e mounts são truncados em 32, 32, 16 e 64, sem contador e sem linha de status | audit | P1 | Informar todo limite que foi atingido, M1 |
| SC-6 | Sem recarga de configuração. O agente lê a sua configuração na inicialização | code, roadmap | P2 | Recarga que mantém a última configuração válida, M1 |
| SC-7 | A observabilidade interna é parcial. O agente informa os seus recursos e a saúde dos coletores, e não a profundidade das filas, os eventos descartados, a latência por etapa nem a latência de inferência, porque essas coisas ainda não existem | code | P1 | M1, ampliado por cada marco |

### Cobertura da percepção {#perception-coverage}

Os custos abaixo vêm da página de [orçamentos](budgets.md#cost-classes-of-a-source), medidos no host de desenvolvimento.

| ID | Lacuna | Evidência | Prioridade | Plano |
|---|---|---|---|---|
| PC-1 | Processos: apenas o próprio agente. Sem maiores consumidores, sem atribuição de CPU, memória, I/O ou descritores a processos, sem taxas de crescimento. Uma leitura de `stat` custa cerca de 10 microssegundos por processo, e uma leitura de `smaps_rollup` cerca de 2,2 milissegundos, então a varredura precisa ser organizada em níveis de custo | code, run | P1 | M2, experimentos E1 e E2 |
| PC-2 | Cgroups: o cgroup do próprio agente mais no máximo 16 caminhos listados. Sem descoberta, sem `io.stat`, `memory.high`, `pids.events` ou `cgroup.events`, sem totais de PSI por cgroup | code | P1 | Percurso de descoberta limitado, M2 |
| PC-3 | Pressão: apenas médias. Sem contadores `total`, que permitem taxas exatas em qualquer intervalo, e sem gatilhos de poll para picos menores que o intervalo | code, doc ([PSI](https://docs.kernel.org/accounting/psi.html)) | P1 | M2 para os totais, M5 para os gatilhos |
| PC-4 | Memória: sem contabilização de commit, slab e slab não recuperável, dirty e writeback, tabelas de páginas, hugepages, nem contadores de reclaim e de thrashing. A vítima do OOM nunca é nomeada | code, [trabalhos relacionados](related-work.md#what-sysora-lacks-against-them) | P1 | M3 e M4 |
| PC-5 | Rede: apenas as linhas `Tcp:` de `snmp`. Sem `TcpExt` (estouros e descartes de listen, timeouts, retransmissões de SYN, descartes da fila de recepção), erros de buffer UDP, descartes de softnet, estados de socket nem estatísticas de conntrack | code | P1 | M4 |
| PC-6 | Armazenamento: capacidade, inodes, throughput, IOPS e latência existem. Faltam: detecção de somente leitura além da opção `ro` (incluindo `emergency_ro`), campos de discard e de flush, estado de RAID, saúde de SMART e de NVMe | code, audit | P2 | M3, M4 |
| PC-7 | Sem log do kernel nem journal. As vítimas do OOM, os erros de I/O de bloco e os erros de sistema de arquivos só são visíveis ali. A coleta do journald é um item em aberto da v0.1 | code, roadmap | P1 | M4 para a fonte, M5 para os eventos |
| PC-8 | Sem estado de units. As units do systemd podem ser derivadas dos caminhos de cgroup sem o bus, e as units com falha precisam do bus | design | P2 | M4 |
| PC-9 | Nenhuma fonte orientada a eventos. Os gatilhos de pressão, o `memory.events` e as mudanças de mount podem ser acompanhados pelos próprios mecanismos de poll do kernel, e os eventos de processo, de rota e de dispositivo vêm do netlink | design | P1 | M5, experimento E4 |
| PC-10 | Sem probes sob demanda. As investigações caras não têm ponto de entrada | design | P1 | M9 |
| PC-11 | A CPU é apenas agregada. Sem visão por núcleo, e system, IRQ e soft IRQ são fundidos em uma só série | code | P3 | M3 |
| PC-12 | Sem saúde do hardware: temperaturas, throttling térmico, ECC | design | P3 | M4 |
| PC-13 | Sem eBPF. O que ele acrescenta sobre o procfs é de baixa frequência: rastreamento de retransmissões com o peer, a vítima do OOM no momento do evento, a rotatividade de exec e exit, histogramas de latência de bloco. Projetos comparáveis se afastaram dele por motivos de privilégio e de estabilidade | [trabalhos relacionados](related-work.md#ebpf-and-kubernetes-native-tools) | P3 | Pacote opcional depois do M9, condicionado ao experimento E2 |

### Entidades e relacionamentos {#entities-and-relationships}

| ID | Lacuna | Evidência | Prioridade | Plano |
|---|---|---|---|---|
| EN-1 | Não há identidade de entidade. Uma série é uma métrica com rótulos de texto. Nada sobrevive à reutilização de um identificador de processo, à reconstrução de um contêiner ou ao reinício de uma unit | code | P1 | Tabela de entidades com identidade estável, M2 |
| EN-2 | Sem relações entre processos, cgroups, units, contêineres, sockets, mounts e dispositivos | code | P1 | Grafo temporal, M6, experimento E8 |
| EN-3 | Sem descoberta de dependências. Qual processo fala com qual peer está disponível pelos diagnósticos de socket e pelo mapeamento de inodes para donos, sem privilégios para os processos do próprio agente | design | P2 | M4 e M6 |
| EN-4 | Sem ciclo de vida: primeira vez visto, última vez visto, reinícios | design | P1 | M6 |

### Interfaces de inteligência {#intelligence-interfaces}

| ID | Lacuna | Evidência | Prioridade | Plano |
|---|---|---|---|---|
| IN-1 | Não há especificação de features. Um modelo lê uma janela simples de uma série com uma média e um desvio. Sem taxas de variação, resumos em várias escalas, features de calendário nem máscaras para dados ausentes | code (`models/input.rs`) | P1 | Especificação compartilhada com testes de paridade entre Python e Rust, M7 |
| IN-2 | Uma arquitetura, `mlp`, e uma saída sigmoide. Sem modelos de sequência, sem várias saídas nomeadas, sem metadados de calibração, sem ONNX | code | P1 | Decidir o runtime por medição, M7 |
| IN-3 | Sem modelo treinado, sem gravador, sem dataset, sem código de treinamento. `ml/` é um esqueleto. Now: existem um gravador, o replay, um pipeline de treinamento e um primeiro pacote treinado com 80 execuções do Lab, e nenhum dataset é publicado | code | P0 para pesquisa | Gravador e replay, M8, experimento E0 |
| IN-4 | Um modelo dá uma pontuação e nenhuma incerteza. Não há calibração nem como dizer "não tenho certeza" | design | P2 | M7 |
| IN-5 | Sem modo sombra para um modelo novo, que publicaria a sua pontuação sem emitir achados | design | P1 | M7 |
| IN-6 | Os baselines adaptativos existem só em memória. Um reinício os esquece, e não há sazonalidade | code | P2 | Baselines compactos persistidos, M1 e M7 |
| IN-7 | Sem codificador comportamental autossupervisionado e sem evidência sobre a generalização para cargas de trabalho não vistas nem sobre personalização | design | P1, pesquisa | M7 e M8, experimentos E6 e E7 |

### Cognição {#cognition}

| ID | Lacuna | Evidência | Prioridade | Plano |
|---|---|---|---|---|
| CG-1 | Não há agente. Este é o estado pretendido da v0.1, em que os observadores avaliam e nada escolhe evidências | code | P1 | M9, [ADR 0012](adr/0012-agents-separate-from-sensing.md) |
| CG-2 | Sem memória compartilhada, sem hipóteses nem dossiê do caso. O pacote de contexto existe só no papel | docs | P1 | M9 |
| CG-3 | Sem ferramentas tipadas com custo, risco e capacidades declarados | code | P1 | M9 |
| CG-4 | Sem percepção ativa: seleção da próxima observação pelo ganho de informação esperado por custo | design | P1 | M9, experimento E9 |
| CG-5 | Sem escalada. Não há para onde escalar | code | P1 | M10, experimento E10 |

### Provedores, harness e ferramentas {#providers-harness-and-tools}

| ID | Lacuna | Evidência | Prioridade | Plano |
|---|---|---|---|---|
| AR-1 | Sem abstração de provedor, sem cliente HTTP ou TLS e sem runtime assíncrono. Isso é proposital no host e precisa ser construído no plano de inteligência | code | P1 | I0, [ADR 0013](adr/0013-host-and-intelligence-planes.md) e [ADR 0015](adr/0015-model-providers-data-classes-and-egress.md) |
| AR-2 | Sem sessões, estado de tarefas, loop, construção ou compressão de contexto, orçamentos nem cancelamento | code | P1 | I1 |
| AR-3 | Sem tratamento de credenciais e sem configuração de provedores. O arquivo TOML é editado à mão, o `sysora config` apenas o verifica e o mostra, e não há um fluxo de `init`. Now: o `sysora init` existe para as configurações que o agente lê. Ele não oferece nenhuma configuração de provedor nem de credencial, porque nada lê um, então a lacuna continua aberta | code | P1 | I0 |
| AR-4 | Sem aprovações, sem fluxo de escalada e sem registro de auditoria com evidência de adulteração | code | P0 antes de existir qualquer ferramenta | I1, I2 |
| AR-5 | Sem cliente nem servidor MCP | code | P2 | I4, I7 |
| AR-6 | Sem verificação independente dos resultados | design | P1 | I1, I6 |

### Execução e segurança {#execution-and-safety}

| ID | Lacuna | Evidência | Prioridade | Plano |
|---|---|---|---|---|
| TL-1 | Sem trait de ferramenta, registro, esquemas, concessões nem mecanismo de políticas. As permissões não podem ser impostas porque não existe nada sobre o que impô-las | code | P0 antes de qualquer ferramenta | I2, [ADR 0014](adr/0014-reasoning-separate-from-execution.md) |
| TL-2 | Sem sandbox, sem workspace isolado e sem execução com recursos limitados | code | P0 antes de executar qualquer código de repositório | I5 |
| TL-3 | Sem executor e sem catálogo de ações. O primeiro catálogo é vazio de propósito | design | P1 | I9 |
| TL-4 | Sem suíte de testes de segurança: sem corpus de injeção, testes de escape de sandbox, testes de contorno de políticas nem testes de adulteração da auditoria | design | P0 junto com TL-1 | Junto com I2, I5 e I9, experimento E11 |
| TL-5 | O que já é bom e deve ser mantido: `unsafe` é proibido no workspace, o agente roda sem privilégios e a unit do systemd é reforçada | code | Manter | [Módulos](modules.md#principles) |

### Inteligência de código e o Coder {#code-intelligence-and-the-coder}

| ID | Lacuna | Evidência | Prioridade | Plano |
|---|---|---|---|---|
| CD-1 | Sem acesso a repositório, busca, consultas de sintaxe, descoberta de símbolos nem ferramentas de patch. O Git deve rodar com hooks e comandos configurados desativados | design | P1 | I4 |
| CD-2 | Sem vínculo entre a evidência de runtime e o código: identificadores de executável e de build, diretório de trabalho e rótulos de imagem, análise de stack traces, histórico de implantações | design | P1 | I6, experimento E13 |
| CD-3 | Sem descoberta nem execução de testes em isolamento, sem comparação entre a base e a versão com patch, sem detecção de regressões, sem revisão de diffs, sem ferramentas de pull request | design | P1 | I5 e I6, experimento E14 |
| CD-4 | Sem formato de trajetórias, sem pipeline de dataset, sem código de treinamento para o Reasoner e o Coder, e sem avaliação por execução | design | P1, pesquisa | I8, experimento E15 |

### Hub, transporte e armazenamento {#hub-transport-and-storage}

| ID | Lacuna | Evidência | Prioridade | Plano |
|---|---|---|---|---|
| HB-1 | Sem Hub, sem transporte, sem TLS mútuo, sem spool nem store-and-forward, sem identidade por host. Os registros saem apenas para o stdout e para um arquivo local | code | P1 | M10, ADR do protocolo de rede |
| HB-2 | Sem Console nem API | code | P2 | Depois do M10 |
| HB-3 | A exportação para OpenTelemetry não existe e, quando existir, deve continuar opcional | [ADR 0003](adr/0003-self-contained-observability-stack.md) | P3 | Um sink opcional, depois do M10 |

### Testes e avaliação {#testing-and-evaluation}

| ID | Lacuna | Evidência | Prioridade | Plano |
|---|---|---|---|---|
| TE-1 | Sem fuzzing nem testes de propriedades para parsers que leem bytes controlados por outros processos: nomes de processo estranhos, caminhos de mount com quebras de linha, valores enormes. A auditoria constatou que um arquivo malformado aborta a leitura dos demais e que as leituras não têm limite de tamanho | audit | P0 | Alvos de fuzz por parser, M0 |
| TE-2 | As fixtures são sintéticas. Não há golden files capturados em kernels reais, nem conferência contra ferramentas de referência como `iostat`, `free`, `vmstat` e `df` | audit | P1 | Golden fixtures e um script de conferência cruzada, M0 |
| TE-3 | Sem benchmarks e sem teste de regressão de overhead no CI. O benchmark em um host de 4 GB com e sem o agente não foi executado | code, roadmap | P0 | M1, experimento E1 |
| TE-4 | Sem Lab, sem injeção de falhas, sem ground truth, sem comparação com baselines. Nada mostra que as 47 regras superam um limiar simples. Now: dois scripts do Lab injetam quatro falhas e gravam as linhas do tempo de falhas, o `sysora-ml evaluate` pontua alertas contra elas com o baseline B1, o agente foi pontuado contra o B1 em duas campanhas, e as regras foram confrontadas com o primeiro pacote de modelos em máquinas virtuais. Ainda não há um Lab isolado, nem B2, nem campanha sobre o catálogo de falhas | code | P0 para pesquisa | M8, experimentos E0 e E2 |
| TE-5 | O DaemonSet não rodou em um cluster real, e a imagem rodou apenas no Docker em um host | roadmap | P2 | Fechamento da v0.1 |
| TE-6 | O workflow de release rodou para `v0.1.0-alpha.1` e `v0.1.0-alpha.2`. A assinatura e a proveniência nunca rodaram, os três pacotes npm foram publicados à mão, e o job `npm` do workflow não rodou | roadmap | P2 | M10 |

### Correção das métricas {#metric-correctness}

Duas auditorias independentes leram cada coletor contra a documentação do kernel, o código-fonte do kernel e as páginas de manual, e fizeram uma medição pareada de cinco e de dez segundos contra `iostat`, `free`, `vmstat`, `mpstat`, `df` e o polling dos arquivos do kernel. Esta seção relata o que elas encontraram depois que cada defeito foi conferido contra o código daqui.

**Resultado.** Dos 39 nomes de métricas em memória, vmstat, pressão, carga, uptime, CPU, processo e limites, 12 estão corretos, 14 estão corretos com ressalva, um é questionável e um está incorreto, sem nenhum defeito de severidade alta. Em sistema de arquivos, disco, rede, TCP e cgroup, toda fórmula confere com a sua referência e com os valores medidos, exceto uma atribuição errada e uma métrica questionável. A concordância medida foi próxima: bytes e operações de disco dentro de 0,1% do `iostat`, percentuais de CPU dentro de 0,05% do `mpstat`, tamanhos de sistemas de arquivos iguais aos do `df`, major faults dentro de 2,6% em 36 eventos e contadores TCP iguais aos do `snmp`.

As fórmulas que foram conferidas e estão certas incluem: memória usada como total menos disponível, como o `free` faz; swap; carga; uptime; percentuais de CPU como a variação de cada coluna sobre a variação da soma, o que cancela a taxa de ticks e ignora corretamente as colunas guest, que o kernel já conta dentro de user e nice; trocas de contexto; swap-in e swap-out em páginas; percentual usado do sistema de arquivos como o `df` o calcula (usado sobre usado mais disponível, de modo que os blocos reservados ficam de fora); percentual de inodes; throughput de disco com setores de 512 bytes; latência de disco a partir dos campos de tempo de leitura e de escrita; profundidade da fila a partir do tempo ponderado; médias de PSI; contadores TCP de conexões estabelecidas, retransmissões, resets e erros; razões de `memory.current`, `memory.events`, `cpu.stat` e `cpu.max` do cgroup.

| ID | Achado | Por que importa | Severidade | Evidência | Correção |
|---|---|---|---|---|---|
| MC-1 | As taxas dividem pela diferença de timestamps de relógio de parede, e um timestamp é obtido por rodada e compartilhado por todos os coletores. Um salto do relógio corrompe as taxas dessa rodada. Um salto para trás faz o armazenamento rejeitar todas as séries como fora de ordem até que o relógio alcance o ponto anterior | Valores errados em silêncio e um período cego depois de uma correção de NTP ou da retomada de uma VM | Média | audit, code (`rate.rs`, `telemetry/time.rs`, `event-engine/series.rs`) | Carregar um instante monotônico obtido a cada leitura para o intervalo e manter o relógio de parede apenas para o timestamp do registro. Testar com um salto de uma hora |
| MC-2 | O rótulo `cgroup="self"` é construído a partir do caminho depois de `0::` em `/proc/self/cgroup`. Em um namespace de cgroup privado, esse caminho é `/`, então `self` resolve para a raiz do host e informa a CPU de todo o host como se fosse a do agente. As séries de memória e de pids estão ausentes na raiz, e o `full` do PSI é um zero do kernel. Os documentos prometem o cgroup do próprio agente | Uma atribuição errada justamente nas implantações em contêiner que o projeto tem como alvo | Alta para contêineres | audit, code (`cgroup.rs`), doc ([namespaces de cgroup](https://man7.org/linux/man-pages/man7/cgroup_namespaces.7.html)) | Quando o caminho relativo estiver vazio, rotulá-lo como `root` ou ignorá-lo, dizer isso no status e documentar `paths` |
| MC-3 | O coletor de sistema de arquivos aplica `max_mounts` antes de medir e ignora, sem deixar rastro, um mount cujo `statvfs` falha. Mounts ilegíveis consomem o limite, e mounts overlay repetem o seu sistema de arquivos superior | Sistemas de arquivos reais podem ficar sem a sua vaga por causa de mounts que não podem ser lidos | Média | audit, code (`filesystem.rs`) | Limitar o número de mounts medidos, contar os ignorados e informá-los |
| MC-4 | `net.tcp_retransmit_percent` divide os segmentos retransmitidos por todos os segmentos enviados, que incluem os acknowledgements puros, e não tem piso de volume. Uma retransmissão em dez segmentos resulta em 10%, o nível crítico da regra padrão, então um host quase ocioso pode gerar um achado crítico | Um falso positivo que as regras padrão podem produzir | Média | audit, code (`tcp.rs`, `observers/defaults.rs`), doc ([RFC 2012](https://www.rfc-editor.org/rfc/rfc2012.txt)) | Usar como denominador o contador de segmentos de dados enviados pela primeira vez, do `TcpExt`, e emitir somente acima de um número mínimo de segmentos por intervalo |
| MC-5 | Os campos de tempo de disco têm 32 bits na saída do kernel e dão a volta depois de cerca de 50 dias de tempo acumulado. Uma volta faz o dispositivo inteiro pular um intervalo, porque qualquer diminuição descarta todas as suas métricas | Uma lacuna, não um valor errado | Baixa a média | audit, doc (`diskstats_show` do kernel), code (`disk.rs`) | Usar diferenças modulares para os quatro campos de tempo e tratar um reinício somente quando as contagens de operações diminuem |
| MC-6 | `pressure.full_*{resource="cpu"}` é emitido como um zero constante. O kernel documenta o `full` de CPU como indefinido no nível do sistema e imprime zeros apenas por compatibilidade | Uma medição fabricada, justamente o que o projeto diz que nunca faz | Baixa a média | run, doc ([PSI](https://docs.kernel.org/accounting/psi.html)), code (`pressure.rs`) | Não emitir. Faz parte do [ADR 0011](adr/0011-explicit-data-quality-and-capability-registry.md) |
| MC-7 | As regras padrão de esgotamento, como a do sistema de arquivos, emitem um aviso com até 24 horas de antecedência e um achado crítico em até 4 horas, a partir de uma regressão sobre uma janela de 180 pontos, que são 30 minutos no intervalo padrão de 10 segundos. Elas exigem um R ao quadrado de 0,9 sobre essa janela | Um horizonte de 8 a 48 vezes mais longo que a evidência. A saída é um número sem habilidade demonstrada | Média | code (`observers/forecast.rs`, `defaults.rs`) | Adicionar níveis de histórico para o horizonte longo (DM-7) e medir a antecedência e os alarmes falsos no experimento E5 antes de manter os horizontes |
| MC-8 | Uma rodada de CPU é descartada quando qualquer coluna de `/proc/stat` diminui. O kernel documenta que idle e iowait podem andar para trás. Nenhum caso foi visto em 794 leituras | Uma rodada perdida, e raramente | Baixa | audit, code (`cpu.rs`) | Saturar as diferenças de idle e de iowait por coluna |
| MC-9 | O working set do cgroup usa zero quando `inactive_file` está ausente, o que o transforma em `memory.current`. Esse valor alimenta as regras de proximidade do limite | Um exagero de até o tamanho do cache de páginas | Baixa | audit, code (`cgroup.rs`) | Omitir o working set e o seu percentual |
| MC-10 | `kernel.file_handles_percent` fica em cerca de zero quando `file-max` é ilimitado, então a sua regra nunca pode disparar. `agent.open_files` conta o seu próprio descritor de diretório, então fica um acima do correto. Quando falta a taxa de ticks, o código assume o valor um, o que deixa `agent.cpu_percent` 100 vezes maior do que deveria | Três valores pequenos errados | Baixa | audit, code (`limits.rs`, `process.rs`) | Omitir quando o máximo é ilimitado, subtrair um, omitir quando a taxa de ticks é zero |
| MC-11 | `CurrEstab` é impresso sem sinal a partir de somas por CPU, então uma soma negativa transitória pode ser lida como um número enorme | Um valor absurdo e raro | Baixa | audit, doc (`tcp4_seq_show` do kernel), code (`tcp.rs`) | Rejeitar valores acima da faixa com sinal |
| MC-12 | `MemAvailable` é obrigatório, então kernels que não o têm perdem também o total e o swap | Apenas kernels antigos | Baixa | audit, code (`memory.rs`) | Torná-lo opcional, com um estado de capacidade explícito |
| MC-13 | O escopo não é declarado. Em um contêiner, carga, contagens de tarefas, vmstat, PSI e meminfo valem para o host inteiro, a menos que sejam virtualizados, o rastreamento de conexões é por namespace de rede, e `cpu.cores` e `load.per_core_1m` contam as CPUs do host e não a cota do cgroup | Um leitor pode atribuir um número do host a uma carga de trabalho | Informativa | audit | Dizer isso no catálogo de métricas e acrescentar variantes que levem a cota em conta onde fizer diferença |
| MC-14 | Higiene da entrada: os valores de pressão não têm a faixa verificada, um arquivo malformado aborta a leitura dos demais em dois coletores, as leituras não têm limite de tamanho e um valor de `statvfs` com o bit mais alto ligado satura onde o `df` o trata como negativo | Robustez | Informativa | audit | Coberto pelos alvos de fuzz de TE-1 |

**Resolução no branch M0.** O MC-1 está corrigido: as taxas usam um intervalo monotônico, e o armazenamento aceita um salto para trás de mais de um segundo como uma interrupção. O MC-2 está corrigido de forma diferente da proposta: o marcador do próprio kernel, a ausência de `cgroup.events` na raiz, separa a raiz do host, rotulada como `root`, da árvore própria de um contêiner, que continua `self`. O MC-3 e o SC-1 estão corrigidos para o coletor de sistema de arquivos, com um prazo por mount, um limite de mounts medidos e omissões contadas; as outras leituras não têm prazo. O MC-4, o MC-5, o MC-6 e do MC-8 ao MC-12 estão corrigidos, cada um com um teste de regressão. O MC-14 está corrigido quanto ao tamanho de leitura, às faixas de percentuais, ao isolamento entre arquivos e ao sinal do `statvfs`, e um teste de arquivos danificados gerado com seeds encontrou mais um defeito, uma carga média não finita. O MC-13 está documentado em [Observabilidade](observability.md#what-the-values-mean). O MC-7 continua aberto até o experimento E5.

**Como os dados ausentes são representados hoje.** Uma fonte ausente, negada ou não suportada não produz amostras e marca o coletor como indisponível ou degradado. Uma subfonte opcional é omitida em silêncio e o coletor continua saudável. Um conteúdo malformado faz falhar a rodada inteira daquele coletor. Histórico insuficiente, o reinício de um contador e um intervalo zero omitem a métrica, e nenhum estado diz qual dessas coisas aconteceu. Os valores que poderiam ser confundidos com medições são o MC-2, o MC-6, o MC-9, o MC-10 e o MC-11. O vocabulário honesto de estados do ADR 0011 substitui tudo isso.

## Lista priorizada {#prioritized-list}

**P0: fazer antes de construir por cima.**

1. DM-1 a DM-4: estados de qualidade dos dados, o registro de capacidades, o registro versionado.
2. SC-1 e SC-3: prazos de leitura e sinks limitados, para que uma coisa lenta não consiga parar o agente.
3. MC-1, MC-2, MC-3, MC-4 e MC-6: os defeitos que produzem valores errados ou fabricados em implantações reais.
4. TE-1, TE-3 e TE-4: fuzzing dos parsers, um benchmark de overhead no CI e o gravador, o replay e os baselines, sem os quais nenhuma afirmação posterior pode ser testada.
5. AR-4, TL-1, TL-2 e TL-4: nenhuma ferramenta, sandbox ou ação existe até que existam o mecanismo de políticas, o registro de auditoria e a suíte de testes de segurança.

**P1: o núcleo do objetivo.** Atribuição por processo e por cgroup (PC-1, PC-2), totais de pressão (PC-3), contadores de memória e de rede (PC-4, PC-5), o log do kernel (PC-7), eventos (PC-9), agendamentos adaptativos, o governor e os níveis (SC-2, SC-4, DM-6, DM-7), entidades e o grafo (EN-1, EN-2, EN-4), a especificação de features e os primeiros modelos treinados (IN-1 a IN-3, IN-5, IN-7), probes e agentes do host (CG-1 a CG-4, PC-10), o Hub e a escalada (HB-1, CG-5), a camada de provedores, o harness e o Coder (AR-1 a AR-3, AR-6, CD-1 a CD-4).

**P2 e P3.** Saúde do hardware, o bus de units, RAID, CPU por núcleo, MCP, o Console, um sink de OpenTelemetry e um pacote eBPF opcional. Eles esperam evidência dos experimentos E2 e E8 de que compensam o seu custo.

## O que permanece {#what-stays}

O plano preserva o que funciona e só o altera onde uma lacuna exige.

| Componente | Mantido como está | Ampliado | Substituído |
|---|---|---|---|
| `telemetry` | Os tipos de métrica, rótulo, chave de série, tempo, unidade e duração | Estados de qualidade, registro versionado, identificadores de evidência | |
| `event-engine` | Buffers circulares e janelas | Níveis, cotas, resultados de janela que carregam o seu estado | O limite global por ordem de chegada |
| `collectors` | Os 13 parsers, o rastreador de taxas e o conjunto com saúde e backoff | Prazos, um registro de capacidades, mais fontes, fontes de eventos | O timestamp compartilhado por rodada e as correções da seção Correção das métricas |
| `observers` | Avaliadores, histerese, rastreamento de incidentes, o observador de modelos | Tratamento de todos os estados de dados, achados mais ricos | |
| `models` | O formato do pacote, as verificações de integridade, o orçamento de memória e a rede densa | Mais arquiteturas, a especificação de features, várias saídas | |
| `agent` | Composição, arquivo de status, configuração | Governor, agendamentos por fonte, filas limitadas | A rodada síncrona única |
| `cli` | Todos os comandos existentes | `init`, que existe para as configurações de hoje e cresce com os provedores, depois configuração de provedores e do agente, probes, auditoria | |
| `cloud` | Tudo | | |
| Documentação | Tudo | Os termos abaixo | |

**Terminologia.** Os documentos anteriores usam "microagente" para o que neste plano são modelos, então os documentos os chamam de modelos Nano e reservam "agente" para componentes com objetivos, memória e ações limitadas ([ADR 0010](adr/0010-principles-for-autonomous-operation.md)). O pacote de contexto da [arquitetura](architecture.md#example-context-packet) é o dossiê do caso do [design de autonomia](autonomy.md#escalation-to-the-reasoner). O Verifier de [Modelos](models.md), que classifica o risco de uma ação, passa a ser uma das entradas do pipeline de Verifier do [runtime de agentes](agent-runtime.md#agents-and-roles).

## Riscos do plano {#risks-of-the-plan}

| Risco | Como ele se manifestaria | Mitigação |
|---|---|---|
| Escopo | A camada de percepção cresce mais rápido que a sua evidência | Todo grupo de sinais precisa passar no experimento E2 quanto ao valor marginal, e os orçamentos são impostos a partir do M1 |
| Crescimento gradual do overhead | O envelope de 100 MiB e 1% é excedido por pequenas adições | O governor, classes de custo por fonte e um gate de overhead no CI |
| Modelos que não superam os baselines | Os modelos Nano acrescentam custo e nenhum valor | Os critérios de aceitação são escritos primeiro e um modelo que não tem sucesso não é distribuído ([plano de pesquisa](research-plan.md#principles)) |
| Avaliação somente no Lab | Resultados que não se transferem | Uma divisão lacrada, um ambiente reservado e uma ameaça à validade declarada |
| Termos dos provedores | Trajetórias de um modelo comercial não podem ser usadas no treinamento | Cada trajetória é marcada com os seus termos e o pipeline exclui as proibidas |
| Escape do sandbox | Código de um repositório não confiável chega ao host | Backend escolhido conforme o risco, suítes de testes de escape, sem rede e sem credenciais por padrão |
| Prompt injection | A evidência conduz um modelo | Limites de capacidade e validação em código, como argumenta o [modelo de ameaças](threat-model.md). Não se confia na detecção |
| Carga de manutenção | Dois planos e um executor são muito para uma equipe pequena | Os crates só aparecem quando o seu marco começa, e o primeiro catálogo de ações é vazio |

## Das lacunas ao plano {#from-gaps-to-the-plan}

O [roadmap](roadmap.md) agrupa essas lacunas em duas trilhas. M0 a M10 constroem o plano do host e a sua evidência de pesquisa, e I0 a I9 constroem os planos de inteligência e de execução. [Módulos](modules.md) diz onde o código novo fica e o que pode depender de quê, e o [plano de pesquisa](research-plan.md) reúne os experimentos que decidem o que é distribuído. Nada desse plano é iniciado até que o plano seja aprovado.
