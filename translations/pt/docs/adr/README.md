# Registros de decisão de arquitetura {#architecture-decision-records}

Um ADR documenta uma decisão significativa: o contexto, a escolha e suas consequências. Os ADRs são a forma como o Sysora registra hipóteses, limitações e decisões em vez de deixá-las implícitas.

## Convenções {#conventions}

- Nome do arquivo: `NNNN-short-title.md`, numerado em sequência e nunca renumerado.
- Use o [template.md](template.md).
- O **Status** é um destes: `Proposed`, `Accepted`, `Rejected`, `Deprecated`, `Superseded by NNNN`.
- Não edite um ADR aceito para mudar a decisão dele. Escreva um novo ADR que o substitua.
- Prefira evidências medidas (benchmarks, testes) à opinião quando houver evidências disponíveis.

## Índice {#index}

| ADR | Título | Status |
|---|---|---|
| [0001](0001-record-architecture-decisions.md) | Registrar as decisões de arquitetura | Aceito |
| [0002](0002-rust-as-primary-runtime-language.md) | Rust para o runtime, Python para IA e modelos | Aceito |
| [0003](0003-self-contained-observability-stack.md) | Stack de observabilidade autocontida (sem Grafana, sem OpenTelemetry obrigatório) | Aceito |
| [0004](0004-host-model-memory-budget.md) | Orçamento de memória de 100 MB para os modelos no host | Aceito |
| [0005](0005-single-monorepo-under-apache-2-0.md) | Um monorepo, licenciado sob Apache-2.0 | Aceito |
| [0006](0006-ship-small-models-with-the-install.md) | Entregar os modelos pequenos com a instalação; conectar apenas o Reasoner | Aceito |
| [0007](0007-models-and-detectors-as-observers.md) | Modelos e detectores estatísticos são observadores | Aceito |
| [0008](0008-cloud-native-agent-contract.md) | Contrato do agente nativo de nuvem: stdout, arquivo de status, detecção offline, caminhos do host | Aceito |
| [0009](0009-toml-configuration.md) | Configuração em TOML com chaves estritas e padrões por chave | Aceito |
| [0010](0010-principles-for-autonomous-operation.md) | Princípios para a operação autônoma | Aceito |
| [0011](0011-explicit-data-quality-and-capability-registry.md) | Qualidade de dados explícita e o registro de capacidades | Aceito |
| [0012](0012-agents-separate-from-sensing.md) | Agentes são separados do sensoriamento e da avaliação | Proposto |
| [0013](0013-host-and-intelligence-planes.md) | Plano do host, plano de inteligência e plano de execução | Proposto |
| [0014](0014-reasoning-separate-from-execution.md) | O raciocínio é separado da execução, com um mecanismo de políticas independente | Proposto |
| [0015](0015-model-providers-data-classes-and-egress.md) | Provedores de modelos, classes de dados e controle de egress | Proposto |
| [0016](0016-traces-as-the-input-of-the-analysis.md) | Traces como entrada da análise | Aceito |
| [0017](0017-container-names-from-the-runtime-socket.md) | Nomes de contêineres a partir do socket do runtime, desativado por padrão (uma exceção ao ponto 5 do ADR 0008) | Proposto |
| [0018](0018-operator-authority-in-a-policy-file.md) | A autoridade do operador é escrita em um arquivo de política que o agente não pode escrever | Proposto |
| [0019](0019-interactive-setup-in-the-cli.md) | A configuração guiada é um comando do binário, não um script de instalação | Proposto |
| [0020](0020-process-control-through-the-status-file.md) | Controle do processo pelo arquivo de status | Proposto |
| [0021](0021-model-pack-next-to-the-binary.md) | O pacote de modelos é entregue como arquivos ao lado do binário | Proposto |

## Planejados {#planned}

O agente observador v0.1 existe (veja o [roadmap](../roadmap.md#v01--observer-agent)). Estas decisões ainda estão em aberto, e cada uma precisa de um ADR próprio antes de começar o trabalho que ela rege. O [roadmap](../roadmap.md#adrs) diz qual marco cada uma delas condiciona.

- Coleta além de procfs, sysfs e cgroup v2: eBPF, journald e netlink.
- Runtime de inferência e formatos de modelo além de redes densas (GRU, TCN, ONNX), e o que conta para o orçamento de memória. O [ADR 0002](0002-rust-as-primary-runtime-language.md), o [ADR 0004](0004-host-model-memory-budget.md) e o [ADR 0007](0007-models-and-detectors-as-observers.md) deixam isso em aberto.
- Protocolo de comunicação entre os agentes e o Hub: gRPC e Protobuf com TLS mútuo.
- Adaptadores de provedores, finos ou em um crate multiprovedor, e o motor GGUF em processo.
- O armazenamento de sessões e a custódia da chave de assinatura da auditoria.
- A linguagem de políticas e o lugar onde o mecanismo de políticas é aplicado. O [ADR 0018](0018-operator-authority-in-a-policy-file.md) propõe onde o operador escreve a política e como o arquivo é protegido.
- Backends de sandbox e suas suítes de testes de escape.
- MCP: transportes, autorização e pinning.
- Distribuição: assinatura de releases e o wrapper do npm. A imagem de contêiner, os binários estáticos e a unit do systemd já existem, e a entrega dos modelos está decidida no [ADR 0006](0006-ship-small-models-with-the-install.md), com o lugar do pacote de modelos proposto no [ADR 0021](0021-model-pack-next-to-the-binary.md). O [ADR 0019](0019-interactive-setup-in-the-cli.md) propõe onde fica a configuração da primeira execução.
