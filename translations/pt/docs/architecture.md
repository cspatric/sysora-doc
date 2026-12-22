# Arquitetura {#architecture}

> Proposta. Os nomes e os limites dos componentes são um ponto de partida, a ser refinado por meio de [ADRs](adr/README.md). Apenas o agente por host foi construído. O [status da implementação](#implementation-status) diz quais partes existem, e o restante desta página descreve a intenção de design, que é Conceptual, a menos que diga o contrário.
>
> Atualização de direção. A [arquitetura de autonomia](autonomy.md), o [runtime de agentes](agent-runtime.md) e [Módulos](modules.md) ampliam esta página com uma camada de percepção, um grafo de entidades, agentes de host, provedores de modelos, um Coder e um plano de execução, como propostas que aguardam aprovação. Onde diferem do que vem a seguir, elas são a proposta mais recente, e esta página é atualizada quando elas forem aceitas. Os "microagentes" desta página são os modelos Nano desses documentos.

## Visão geral {#overview}

```mermaid
flowchart TD
  A[Linux / aplicações / contêineres] --> B[Sysora Agent - Rust]
  B --> C[Normalização, agregação, buffer circular]
  C --> D[Microagentes: ML e estatística]
  D --> E[Incidente estruturado]
  E --> F[Sysora Hub: gateway e correlação]
  F --> G[Orquestrador de investigação]
  G --> H[LLM local central ou API opcional]
  H --> I[Plano de ação tipado]
  I --> J[Mecanismo de políticas independente]
  J --> K[Executor restrito ou sandbox de código]
  K --> L[Verificação, auditoria, notificação]
  L --> M[Dataset de experiências validadas]
```

O design divide o trabalho por custo e por confiança:

- **Por host (barato, sempre ativo):** a coleta, a agregação e os detectores compactos rodam dentro de um único daemon Rust.
- **De forma central (caro, sob demanda):** a correlação e o raciocínio do LLM rodam apenas sobre *incidentes*, nunca sobre o fluxo bruto de eventos.
- **Em separado (privilegiado, restrito):** a execução é isolada do raciocínio e condicionada a um mecanismo de políticas independente.

## Status da implementação {#implementation-status}

A linha de releases v0.1 constrói a parte por host do primeiro diagrama, até o incidente estruturado. O incidente sai do agente como um registro JSON de uma linha, no stdout ou em um arquivo rotativo, porque não existe um Hub para enviá-lo.

| Parte do design | Na v0.1 | Onde |
|---|---|---|
| Coleta de procfs, sysfs, cgroups v2 e PSI | Implementada: 13 coletores | `crates/collectors` |
| Normalização, janelas limitadas, tendências | Implementadas | `crates/telemetry`, `crates/event-engine` |
| Detectores no host | Implementados como observadores: limiar, previsão, anomalia e mudança, com 47 regras padrão | `crates/observers` |
| Modelos compactos no host | O formato do pacote de modelos, o carregador, as verificações e a inferência estão implementados e testados com pesos sintéticos. Um primeiro pacote de três modelos Nano, `sysora-trained`, é distribuído, apenas com evidências do Lab | `crates/models`, `ml/`, `models/` |
| Incidente estruturado | Implementado como registros | `crates/observers`, `crates/agent` |
| Detecção offline do ambiente | Implementada | `crates/cloud`, `crates/host` |
| A linha de comando `sysora` | `init`, `agent`, `stop`, `run`, `snapshot`, `status`, `incidents`, `diagnose`, `health`, `doctor`, `config`, `models`, `replay`, `trace`, `completions` e `version`, e um menu na primeira execução. `init` pergunta apenas sobre as configurações que o agente lê hoje. `agent start` e `stop` iniciam e param um agente em segundo plano, que eles encontram pelo arquivo de status. `incidents` lê o que o agente escreveu, e `diagnose` executa uma verificação rápida do host | `crates/cli`, `crates/prompt` |
| Coletores de eBPF, journald, systemd e runtime | Conceptual | |
| Mascaramento, fingerprints de logs, amostragem adaptativa | Conceptual | |
| Hub, gRPC sobre mTLS, spool limitado, armazenamento embutido | Conceptual | |
| Orquestrador de investigação, Reasoner, Verifier | Conceptual | |
| Mecanismo de políticas, executor restrito, remediação | Conceptual | |
| Console, SDK, notificações | Conceptual | |
| Lab | Dois scripts injetam quatro falhas na máquina em que rodam, gravam a execução e escrevem sua linha do tempo de falhas. O ambiente isolado e o restante do catálogo de falhas são Conceptual | `scripts` |
| Bench, modelos treinados além do primeiro pacote | Conceptual | |

O [roadmap](roadmap.md) acompanha cada item em relação a um marco.

## A rodada do agente {#the-agent-round}

O agente é um loop. Uma passagem pelo loop é uma rodada, e o código é `Agent::tick` em `crates/agent/src/agent.rs`. Isto é o que o agente v0.1 faz, em ordem, a cada `agent.interval`.

```mermaid
flowchart TD
  WAKE["A rodada começa em um prazo fixo,<br/>a cada agent.interval"] --> COLLECT["Executa os coletores sobre<br/>procfs, sysfs e cgroup v2"]
  COLLECT --> VITALS["Adiciona os sinais vitais<br/>do agente da rodada anterior"]
  VITALS --> INGEST["Ingere as amostras no<br/>armazenamento de séries limitado"]

  subgraph PIPE["Pipeline: cada observador isolado dos demais"]
    TH["Limiar"] --> FO["Previsão"] --> AN["Anomalia"] --> SH["Mudança"] --> MO["Modelos, na ordem do manifesto"] --> CU["Observadores personalizados"]
  end

  INGEST --> TH
  CU --> OUTS["Ingere as amostras que os<br/>observadores produziram, como model.score"]
  OUTS --> INC["Rastreador de incidentes:<br/>um incidente aberto por domínio"]
  INC --> REC["Monta os registros de achados e de incidentes<br/>com os rótulos de recurso"]
  REC --> PUB["Publica em todos os sinks"]
  PUB --> EVICT["Remove as séries que pararam de reportar"]
  EVICT --> STAT["Escreve o arquivo de status de forma atômica"]
  STAT --> NEXT{"Aguarda o próximo prazo.<br/>Houve pedido de parada nesse meio-tempo?"}
  NEXT -- não --> WAKE
  NEXT -- sim --> STOP["Faz o flush dos sinks e escreve o status final<br/>com running igual a false"]
```

1. **Coletar.** Os coletores rodam em uma ordem fixa sobre os caminhos de `[paths]`. A falha de um coletor é registrada no log em `warn` e contada em `agent.collector_errors`, e os outros continuam rodando. Depois de uma falha, ele é pulado por 1 rodada, depois por 2, depois por 4, até 32. Um coletor cuja fonte de dados não existe ou não pode ser lida, e que nunca funcionou, fica `unavailable` e não é contado como erro.
2. **Adicionar os sinais vitais.** O agente adiciona séries sobre si mesmo, como `agent.tick_duration_seconds` e `agent.open_incidents`. Elas guardam os valores da rodada anterior. Veja [os sinais vitais do agente](observability.md#agent-vitals).
3. **Ingerir.** Todas as amostras vão para o armazenamento de séries. O armazenamento recusa e conta uma amostra que não seja finita, cujo timestamp seja mais antigo que o último ponto de sua série ou que adicione uma série além de `store.max_series`.
4. **Observar.** O pipeline entrega a cada observador um `Update`: as amostras desta rodada e uma visão somente leitura do armazenamento. A ordem é limiar, previsão, anomalia e mudança, cada um apenas quando tem regras, depois os modelos na ordem do manifesto, depois qualquer observador que um programa que incorpora o agente tenha adicionado. Um pânico em um observador é capturado. Depois de três seguidos, o observador é desativado e seus achados são encerrados. Veja [observers.md](observers.md#fault-isolation).
5. **Ingerir o que os observadores produziram.** As amostras publicadas pelos observadores, como `model.score`, entram no armazenamento. As regras as veem na rodada seguinte.
6. **Acompanhar os incidentes.** Os achados que são gerados, atualizados ou encerrados são agrupados em incidentes, um incidente aberto por domínio. Veja [incidentes e cooldown](observers.md#incidents-and-cooldown).
7. **Publicar.** Os achados e os eventos de incidente viram registros com os rótulos de recurso do host. Cada sink os recebe. Um sink que falha é contado em `agent.sink_errors_total` e não interrompe os outros.
8. **Remover.** Uma série que não reporta há `store.stale_after` é descartada. Um achado sobre ela é encerrado na rodada seguinte, com o resumo "stopped reporting".
9. **Escrever o arquivo de status.** O arquivo é escrito de forma atômica e nomeia o processo do agente em `pid`. `sysora status` e `sysora health` o leem, e `sysora agent start` e `sysora stop` encontram o agente por meio dele, veja [`agent stop` e `stop`](cli.md#agent-stop-and-stop).

O próximo prazo é o prazo anterior mais `agent.interval`, então uma rodada lenta não desloca o cronograma. Uma rodada que estoura o intervalo registra um aviso no log, e as rodadas que ela perdeu são puladas, não executadas em rajada. Com SIGINT ou SIGTERM, o agente faz o flush dos sinks, escreve um status final com `running` igual a false e encerra com código de saída 0.

Nada na rodada toca a rede. A rodada não envia nada a um Hub, não mascara dados, não altera sua taxa de amostragem nem age sobre um achado. Essas partes do design são Conceptual. O mesmo `Agent` pode rodar dentro de outro programa, com observadores extras: veja [Adicionar um detector](observers.md#adding-a-detector).

## Autocontido por design {#self-contained-by-design}

O Sysora deve funcionar de ponta a ponta **sem Grafana, Prometheus, um OpenTelemetry Collector, Loki, Tempo, Elasticsearch, Kafka nem qualquer serviço de nuvem.** Nada no caminho de instalação padrão pode exigi-los. A decisão está registrada no [ADR 0003](adr/0003-self-contained-observability-stack.md).

| Necessidade | Stack externa típica | Resposta embutida do Sysora |
|---|---|---|
| Coletar sinais do host | node_exporter, OTel Collector, Fluent Bit | Os coletores do agente leem procfs, sysfs, cgroups v2, PSI, journald e systemd diretamente, além de eBPF quando disponível |
| Transporte | OTLP, remote_write, Kafka | Protocolo gRPC/Protobuf próprio do Sysora sobre mTLS, com um spool em disco limitado |
| Armazenamento | Prometheus TSDB, Loki, Elasticsearch | Agente: buffer circular em memória + spool limitado. Hub: armazenamento embutido (SQLite para incidentes e metadados, Parquet para evidências e rollups) |
| Detecção e alertas | Regras do Alertmanager, alertas do Grafana | Microagentes e detectores estatísticos no host; deduplicação e correlação no Hub |
| Painéis | Grafana | O **Sysora Console**, servido pelo Hub, e a CLI (`sysora status`, `sysora incidents`) |
| Notificações | Alertmanager | Webhooks, Slack, Teams, e-mail (todos opcionais) |
| Diagnóstico | Uma pessoa lendo painéis | Orquestrador de investigação com ferramentas tipadas somente leitura, mais um LLM opcional |

Notas:

- O Hub recebe **resumos e evidências de incidentes, não o fluxo bruto**, então um armazenamento embutido é um ponto de partida razoável. Isso precisa ser validado por medição; o ClickHouse continua sendo uma evolução opcional para grande escala.
- Propõe-se que o Console seja servido pelo próprio binário do Hub (com os assets estáticos embutidos), de modo que não haja nada extra para implantar. Isso é uma intenção de design, ainda não uma decisão.
- Uma API de leitura no Hub permite que terceiros construam suas próprias visualizações, se quiserem. Isso é uma opção, nunca uma dependência.

Integrações opcionais, nunca obrigatórias e fora do MVP: ingestão de OTLP de traces e exceções, SDKs, webhooks, ClickHouse / Arrow / Kafka em grande escala.

Status: a v0.1 tem a coluna do agente desta tabela, a partir de procfs, sysfs, cgroups v2 e PSI. Ela não lê journald nem systemd, não tem eBPF, transporte, spool nem Hub, e suas visões na linha de comando são `sysora status`, `incidents`, `diagnose`, `snapshot` e `doctor`. Os registros vão para o stdout ou para um arquivo rotativo, e o restante da tabela é Conceptual.

## Visão de implantação {#deployment-view}

Conceptual. O diagrama é o design completo. A v0.1 distribui apenas o agente, como um processo por host que escreve registros no stdout ou em um arquivo. [Implantação](deployment.md) descreve o que existe: systemd, contêineres e um DaemonSet do Kubernetes.

```mermaid
flowchart LR
  subgraph HOST1["Host 1"]
    APP1["Aplicações<br/>(nunca dependem do agente)"]
    AG1["Sysora Agent<br/>coletores + Nano + buffer circular"]
    SP1[("Spool local<br/>limitado")]
    EX1["Executor restrito<br/>(separado, privilégio mínimo)"]
    APP1 -. observado por .-> AG1
    AG1 --- SP1
  end

  subgraph HOSTN["Host N"]
    AGN["Sysora Agent"]
    EXN["Executor restrito"]
  end

  subgraph HUB["Sysora Hub (serviço Rust único)"]
    GW["Gateway gRPC<br/>mTLS, identidade do host"]
    COR["Correlação e<br/>deduplicação"]
    ORC["Orquestrador de<br/>investigação"]
    POL["Mecanismo de políticas"]
    ST[("Armazenamento embutido<br/>SQLite + Parquet")]
    CON["Console + API"]
  end

  LLM["Endpoint central de LLM<br/>llama.cpp (opcional)"]
  EXT["API externa de LLM<br/>(opcional, desativada por padrão)"]
  OP["Operador<br/>CLI / Console"]

  AG1 -- "resumos, incidentes" --> GW
  AGN -- "resumos, incidentes" --> GW
  GW --> COR --> ORC
  COR --> ST
  ORC --> ST
  ORC --> LLM
  ORC -. "somente se configurada" .-> EXT
  ORC --> POL
  POL -- "ação aprovada" --> EX1
  POL -- "ação aprovada" --> EXN
  CON --> ST
  OP --> CON
```

O local em que o mecanismo de políticas é aplicado (somente no Hub, somente no host ou nos dois) é uma **questão em aberto** para o ADR de segurança. Aplicá-lo também no host limitaria o dano de um Hub comprometido.

## Componentes {#components}

| Componente | Papel | Na v0.1 |
|---|---|---|
| **Sysora Core (Agent)** | Daemon por host: coleta, normalização, mascaramento, janelas, detecção local, empacotamento de evidências. | Implementado como `sysora-agent` e o binário `sysora`, sem mascaramento e sem eBPF. |
| **Sysora Nano** | Microagentes compactos (memória, armazenamento, rede, processo, aplicação) que rodam dentro do agente. | O runtime existe. Um modelo Nano é um observador carregado de um pacote de modelos. Três modelos Nano treinados, para memória, CPU e armazenamento, são distribuídos em `sysora-trained`, apenas com evidências do Lab. |
| **Sysora Predictor** | Modelo temporal para previsão de falhas e de tempo até o evento. | Conceptual como modelo. O detector de previsão fornece hoje uma estimativa estatística do tempo até o limite. |
| **Sysora Reasoner / Cortex** | LLM especializado (1,5B–4B) para diagnóstico e chamada de ferramentas. Não tem autoridade própria. | Conceptual. |
| **Sysora Verifier** | Classificador que estima a chance de sucesso ou o risco de uma ação proposta. Não substitui a política determinística, os testes nem a aprovação. | Conceptual. |
| **Sysora Hub** | Gateway, correlação entre hosts, orquestração de investigações. | Conceptual. |
| **Sysora Lab** | Ambiente isolado e reproduzível de injeção de falhas que produz dados rotulados. | Parcialmente construído: dois scripts injetam quatro falhas e gravam execuções rotuladas na máquina em que rodam. O ambiente isolado é Conceptual. |
| **Sysora Bench** | Suíte de benchmark e metodologia. | Conceptual. |
| **Sysora SDK / Console** | Assinar previsões e incidentes; inspecionar evidências, risco, ação e o histórico de antes e depois. | Conceptual. |

Os modelos, e quais deles rodam nos hosts e quais de forma central, estão descritos em [models.md](models.md). Como um modelo roda como observador está em [observers.md](observers.md) e no [ADR 0007](adr/0007-models-and-detectors-as-observers.md).

## Por dentro do agente {#inside-the-agent}

Este é o design pretendido do agente. [A rodada do agente](#the-agent-round) é o que a v0.1 executa. As diferenças: a v0.1 não tem coletor de eBPF, journald, systemd, Docker, health HTTP nem OTLP, não tem mascaramento, fingerprints de logs, spool nem Hub, e seu buffer circular guarda uma hora por série por padrão, não 15 minutos.

```mermaid
flowchart TD
  INIT["Início do agente"] --> CAP{"eBPF suportado<br/>e permitido?"}
  CAP -- sim --> EBPF["Probes eBPF selecionadas (Aya)"]
  CAP -- não --> FALL["Alternativa: procfs, cgroups, PSI, journald"]

  subgraph SRC["Coletores"]
    PROC["procfs / sysfs / cgroups v2 / PSI"]
    LOGS["journald e arquivos de log"]
    SYSD["systemd, Docker / containerd"]
    HEALTH["Health checks HTTP"]
    OTLP["Receptor OTLP (opcional)"]
  end

  EBPF --> NORM
  FALL --> NORM
  SRC --> NORM["Normalizar"]
  NORM --> RED["Mascarar segredos"]
  RED --> WIN["Agregação por janela"]
  WIN --> FP["Fingerprints de logs e deduplicação"]
  FP --> FEAT["Features"]
  FEAT --> RB[("Buffer circular<br/>~15 min, limitado")]
  FEAT --> NANO["Microagentes Nano<br/>estatística + ML"]
  NANO --> EVID["Pacote de evidências"]
  EVID --> INC["Incidente estruturado"]
  INC --> OUT["Spool e envio ao Hub"]
  RB -. referências de evidência .-> EVID
```

Todas as etapas são limitadas: canais, buffers e o spool têm limites fixos, e os dados descartados são **contados**, nunca perdidos em silêncio. Na v0.1, o armazenamento de séries e o sink de arquivo são limitados e suas perdas são contadas. Não há canais nem spool.

## Fluxo do incidente {#incident-flow}

Conceptual a partir do passo 3. O agente v0.1 implementa os passos 1 e 2 e escreve o incidente como um registro. O Hub, o orquestrador, o mecanismo de políticas e o executor ainda não existem.

1. O agente coleta sinais e os normaliza (veja [observability.md](observability.md)).
2. Os microagentes detectam uma anomalia ou um risco previsto e emitem um **incidente estruturado** com um pacote de evidências.
3. O Hub deduplica e correlaciona incidentes entre hosts, deploys e dependências, agrupando alertas que têm uma causa em comum.
4. O orquestrador monta um **pacote de contexto pequeno** e pede ao LLM que investigue usando ferramentas tipadas e somente leitura.
5. O LLM devolve hipóteses com evidências verificáveis, incerteza e próximos passos — e, se for o caso, um **plano de ação tipado**.
6. O **mecanismo de políticas** (independente do LLM) valida o plano segundo o nível de autonomia configurado.
7. Um **executor restrito** realiza a ação aprovada com privilégio mínimo.
8. O sistema **verifica** o resultado (saúde, taxa de erros, p95, memória, disponibilidade), o audita, notifica e armazena o episódio para datasets futuros.

```mermaid
sequenceDiagram
  autonumber
  participant AG as Agente (host)
  participant HUB as Hub (gateway + correlação)
  participant ORC as Orquestrador
  participant LLM as LLM (opcional)
  participant POL as Mecanismo de políticas
  participant EX as Executor restrito
  participant OP as Operador

  AG->>HUB: Incidente estruturado + referências de evidências
  HUB->>HUB: Deduplicar e correlacionar
  HUB->>ORC: Grupo de incidentes
  ORC->>LLM: Pacote de contexto pequeno
  loop Investigação somente leitura
    LLM->>ORC: Chamar ferramenta tipada (get_process_metrics ...)
    ORC->>HUB: Buscar evidências limitadas
    HUB-->>ORC: Dados limitados
    ORC-->>LLM: Resultado da ferramenta
  end
  LLM-->>ORC: Hipóteses, evidências, plano de ação tipado
  ORC->>POL: Validar o plano
  alt Não permitido neste nível
    POL-->>OP: Apenas recomendação
  else Precisa de aprovação (L3)
    POL->>OP: Solicitar aprovação
    OP-->>POL: Aprovar ou rejeitar
  else Pré-autorizado (L4)
    POL->>EX: Ação tipada aprovada
  end
  EX->>AG: Executar a ação e depois verificar
  AG-->>HUB: Verificação antes/depois
  HUB-->>OP: Notificar com evidências, ação, resultado
```

Se nenhum LLM estiver configurado, os passos 4–5 são pulados: o sistema ainda detecta, correlaciona, notifica e recomenda apenas com estatística e ML.

### Exemplo de pacote de contexto {#example-context-packet}

Illustrative. O LLM recebe um resumo compacto, não a telemetria bruta:

```json
{
  "host": "prod-api-03",
  "service": "queue-worker",
  "incident": "suspected_memory_leak",
  "observations": {
    "rss_start_mb": 320,
    "rss_now_mb": 1850,
    "growth_mb_min": 51,
    "traffic_stable": true,
    "recent_deploy": true
  },
  "evidence_refs": ["metrics:123", "logs:456", "deploy:789"]
}
```

### Ferramentas tipadas somente leitura (conjunto candidato) {#typed-read-only-tools-candidate-set}

`get_process_metrics`, `get_log_samples`, `get_traces` (quando disponível), `get_recent_commits`, `get_file_content` (sandbox autorizado), `get_dependencies`.

Toda ferramenta limita o escopo, a janela de tempo, o volume de dados e os tokens. Os logs e o conteúdo de arquivos são tratados como **dados não confiáveis** e podem conter prompt injection.

## O Hub {#the-hub}

Conceptual. Nada nesta seção está implementado.

- **Transporte:** gRPC/Protobuf sobre mTLS.
- **Identidade:** identidade por host, revogação, autenticação e isolamento de tenants.
- **Resiliência:** lotes comprimidos, spool em disco limitado, novas tentativas idempotentes, filas limitadas.
- **Correlação:** janelas, deploys e dependências entre máquinas; agrupar alertas com a mesma causa.
- **Reaproveitamento:** consultar investigações passadas parecidas sem presumir que a causa seja idêntica.
- **Opções de LLM:** um endpoint central local (llama.cpp), um endpoint que você mesmo roda, uma API externa configurada explicitamente, ou nenhum LLM. O Reasoner é configurado apenas no Hub; os agentes nunca o contatam ([ADR 0006](adr/0006-ship-small-models-with-the-install.md)).

## Escala {#scaling}

Conceptual, porque depende do Hub. Exemplo: 20 servidores Ubuntu, cada um com um daemon Rust que contém microagentes compactos, e um Hub. Um único LLM compartilhado atende **incidentes**, não o fluxo bruto.

A escala depende da taxa de incidentes, do tamanho do contexto, dos tokens/s e da concorrência — não apenas do número de servidores. Para evitar tempestades de inferência, o Hub usa:

- filas de prioridade,
- cotas por host,
- deduplicação global,
- prazos,
- limites no número de chamadas ao LLM.

## Comportamento em falhas {#failure-behavior}

| Falha | Comportamento esperado |
|---|---|
| Hub inacessível | A coleta local e os alertas locais continuam. As ações que precisam de autorização remota **falham de forma segura** (não são executadas). Correções perigosas não são tentadas. |
| O agente cai ou é parado | As aplicações não são afetadas; elas nunca devem depender do agente. |
| Spool ou fila cheios | Descartar com contabilização; a perda de dados é contada e reportada. |
| Estouro do buffer circular do eBPF | Eventos podem ser perdidos; as perdas são medidas. |
| LLM indisponível | Recorrer à detecção estatística/de ML e a recomendações sem raciocínio do LLM. |
| A verificação falha depois de uma ação | Parar e escalar; não continuar agindo. |

A tabela acima é o design. O que o agente v0.1 faz hoje:

| Falha | Comportamento |
|---|---|
| Um coletor falha | Os outros coletores rodam. O que falhou entra em backoff, e `agent.collector_errors` o conta. |
| Uma fonte de dados não existe ou não pode ser lida | Se o coletor nunca funcionou, ele fica `unavailable` e não é contado como erro. Se já funcionou antes, fica `degraded`. |
| Um observador entra em pânico | O pânico é capturado. Depois de três seguidos, o observador é desativado e seus achados são encerrados. |
| Um modelo está ausente, foi adulterado, não é suportado ou excede o orçamento | O modelo é rejeitado e contado em `agent.models_rejected`. O agente continua rodando. |
| Um sink falha | Os registros dessa rodada são descartados para esse sink e contados em `agent.sink_errors_total`. A entrega é tentada de novo na rodada seguinte. |
| O armazenamento atinge `store.max_series` | Novas séries são rejeitadas e contadas em `agent.samples_rejected_total`. |
| Uma rodada demora mais que o intervalo | Um aviso é registrado no log e as rodadas perdidas são puladas. |
| O agente cai ou é parado | As aplicações não são afetadas. O agente apenas lê, e nada depende dele. O systemd o reinicia em caso de falha, e o Kubernetes reinicia o contêiner quando sua liveness probe falha. |
| O loop trava | Não há isolamento. O arquivo de status deixa de ser atualizado e `sysora health` falha. |

```mermaid
flowchart TD
  S["Agente rodando no host"] --> H{"Hub acessível?"}
  H -- sim --> N["Caminho normal:<br/>enviar incidentes, receber autorizações"]
  H -- não --> L["Continuar coletando e detectando localmente"]
  L --> SP["Guardar incidentes em spool no disco<br/>(limitado, descartar e contar quando cheio)"]
  L --> A{"A ação precisa de<br/>autorização remota?"}
  A -- sim --> F["Falha segura:<br/>não executar"]
  A -- não --> LO["Apenas ações estritamente locais<br/>e pré-autorizadas"]
  SP --> R{"Hub voltou?"}
  R -- sim --> FL["Esvaziar o spool com novas tentativas idempotentes"]
  R -- não --> SP
```

## Tecnologias candidatas {#technology-candidates}

Rust/Tokio, Aya (eBPF), tonic/prost (gRPC), serde, rustls, tracing, ONNX Runtime ou tract/Candle (inferência), llama.cpp (LLM central), Arrow/Parquet, SQLite; Python/PyTorch/Transformers/PEFT para treinamento; Wasmtime para plugins isolados (futuro).

Na v0.1, o agente é um loop síncrono, então o Tokio ainda não é uma dependência. Ele usa clap, clap_complete, serde, TOML, tracing, thiserror, sha2, safetensors, signal-hook e rustix. A inferência é um pequeno perceptron multicamadas escrito em Rust, e não o ONNX Runtime, o tract ou o Candle: veja o [ADR 0007](adr/0007-models-and-detectors-as-observers.md) e [O pacote de modelos](observers.md#the-model-pack). Aya, tonic e prost, rustls, Arrow, Parquet, SQLite, llama.cpp e Wasmtime não são usados.

As dependências e o consumo de recursos devem ser avaliados antes de serem fixados. Um runtime de tensores não deve ser reimplementado do zero sem uma hipótese de pesquisa.

Sem Kafka nem Flink no MVP: SQLite ou um spool local mais gRPC bastam no início. ClickHouse, Arrow/Parquet, Kafka/Redpanda/Flink e armazenamento de objetos são opcionais para grande escala.

## Estrutura do repositório {#repository-layout}

O que existe hoje:

```text
sysora/
  Cargo.toml
  crates/
    telemetry/ event-engine/ host/ cloud/ collectors/
    models/ observers/ agent/ prompt/ cli/
  ml/
  models/
    sysora-trained/
  deploy/
    config/ kubernetes/ systemd/
  packages/
    npm/
  scripts/
  docs/
  .github/workflows/
  Dockerfile
  Makefile
```

| Caminho | Conteúdo |
|---|---|
| `crates/telemetry` | Amostras, métricas, rótulos, chaves de série e timestamps. |
| `crates/event-engine` | O armazenamento de séries limitado, as janelas e as tendências. |
| `crates/host` | `HostPaths`, para que o agente possa observar um nó a partir de um contêiner. |
| `crates/cloud` | Detecção offline de provedor, orquestrador, runtime de contêineres e virtualização. |
| `crates/collectors` | Os 13 coletores e o catálogo de métricas. |
| `crates/models` | O formato do pacote de modelos, as verificações de integridade e a inferência. |
| `crates/observers` | O trait `Observer`, o pipeline, os detectores, o observador de modelos, a histerese, os incidentes e as regras padrão. |
| `crates/agent` | O loop, a configuração, os sinks e o arquivo de status. |
| `crates/prompt` | Prompts de terminal, um spinner e uma tela virtual para testes. |
| `crates/cli` | O binário `sysora`. |
| `ml/` | Ferramentas em Python que montam e verificam pacotes de modelos, avaliam detectores em execuções gravadas e treinam pequenos perceptrons. |
| `models/` | O pacote de modelos `sysora-trained`, sua ficha e seu `NOTICE`. |
| `deploy/` | A unit do systemd, as configurações de exemplo e os manifestos do Kubernetes. |
| `packages/npm` | O launcher do npm, os scripts que preparam e publicam os pacotes npm, e seus testes. |
| `scripts/` | Os scripts do Lab, que injetam falhas e gravam execuções, e os scripts que medem o consumo de recursos e fazem a verificação cruzada do agente. |

Ainda propostos e não criados:

```text
sysora/
  crates/
    ebpf/ nano/ inference/ adaptive-sampling/ protocol/ gateway/
    hub/ correlation/ context-builder/ llm-orchestrator/
    policy-engine/ remediation/ security/ sdk/
  packages/
    npm-sdk/
  ml/
    datasets/ preprocessing/ predictor/ nano/ reasoner/
    verifier/ fine-tuning/ quantization/ evaluation/
  lab/
  benchmarks/
  tests/
```

Os modelos e a inferência estão hoje em `crates/models` e `crates/observers`, então ainda está em aberto se `nano/` e `inference/` viram crates separados. Os scripts do Lab ficam em `scripts/` até que `lab/` exista. O restante desta lista é uma proposta.
