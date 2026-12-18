# 0003. Stack de observabilidade autocontida {#0003-self-contained-observability-stack}

- **Status:** Aceito
- **Data:** 2026-12-11
- **Decisores:** Dono do projeto

## Contexto {#context}

A maior parte do monitoramento de infraestrutura pressupõe uma stack externa: node_exporter ou um OpenTelemetry Collector para a coleta, Prometheus ou Loki para o armazenamento, Grafana para dashboards e alertas e, muitas vezes, Kafka para o transporte. Exigir essa stack contradiria os objetivos do Sysora: ele precisa ser instalado e gerar valor em um único host Ubuntu com 4 GB de RAM, funcionar local-first e independente de nuvem, e nunca obrigar os usuários a instrumentar suas aplicações.

A especificação já diz que o OpenTelemetry é uma integração opcional, nunca um pré-requisito. O dono do projeto exige, além disso, que o Sysora não dependa do Grafana.

## Decisão {#decision}

O Sysora será **autocontido**. Nenhum componente da instalação padrão ou do caminho de execução pode exigir Grafana, Prometheus, um OpenTelemetry Collector, Loki, Tempo, Elasticsearch, Kafka ou qualquer serviço em nuvem.

Na prática:

- O agente coleta sinais diretamente do kernel e dos serviços do sistema (procfs, sysfs, cgroups v2, PSI, journald, systemd e, quando disponível, eBPF).
- O transporte é o protocolo próprio do Sysora, em gRPC/Protobuf sobre mTLS, com um spool em disco limitado.
- O armazenamento é embutido: um buffer circular em memória e um spool limitado nos hosts; um armazenamento embutido (SQLite e Parquet) no Hub.
- A visualização e os alertas ficam a cargo do Console do Sysora (servido pelo Hub) e da CLI.
- Podem existir integrações opcionais (ingestão OTLP, SDKs, webhooks, ClickHouse e similares em grande escala), mas cada uma precisa ser opt-in, não pode ter efeito no caminho padrão e não pode ser exigida por nenhuma funcionalidade central.

## Alternativas consideradas {#alternatives-considered}

- **Construir sobre o Prometheus e o Grafana** — maduros e familiares, mas tornam obrigatórios dois serviços externos e prendem o modelo de dados a uma visão restrita a métricas.
- **Construir sobre um pipeline do OpenTelemetry Collector** — neutro em relação a fornecedores, mas exige instrumentar as aplicações para dar uma visão em nível de aplicação, e acrescenta um componente obrigatório.
- **Exportadores de compatibilidade opcionais no MVP** — não rejeitados em princípio, mas adiados; ampliam o escopo sem ajudar nos primeiros marcos.

## Consequências {#consequences}

- **Positivo:** uma única instalação já gera valor; uma superfície de ataque e um consumo de recursos menores; controle total do modelo de dados, inclusive da estrutura das evidências e dos incidentes.
- **Negativo:** o Sysora precisa construir o próprio Console mínimo, a própria organização do armazenamento e os próprios alertas, o que dá mais trabalho do que reutilizar ferramentas existentes, e os usuários perdem o ecossistema de dashboards prontos do Grafana, a menos que uma integração opcional seja adicionada depois.
- **Desdobramentos:** validar por medição que o armazenamento embutido do Hub é suficiente na escala pretendida (cerca de 20 hosts); decidir a tecnologia do Console e o formato da API de leitura; definir quais integrações opcionais vale a pena suportar depois da v0.4.
