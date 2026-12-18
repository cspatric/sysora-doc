# Módulos e fronteiras {#modules-and-boundaries}

> Os dez crates da primeira tabela existem. Tudo o que vem depois dela é uma proposta, e um crate dela é criado quando o seu marco começa, não antes. As regras devem ser impostas por um teste, e o teste está descrito em [Imposição das regras](#enforcement) e ainda não existe.

A [arquitetura de autonomia](autonomy.md) e o [runtime de agentes](agent-runtime.md) acrescentam muita capacidade a um sistema cujo agente mede cerca de 6 MiB residentes e 3,5 MB em disco. A forma de manter isso é decidir, antes de o código existir, quais crates podem conhecer quais, e fazer o build falhar quando a resposta estiver errada.

## Princípios {#principles}

1. **Um crate existe por causa de uma fronteira.** Uma fronteira é uma dependência que não deve existir, um binário que deve continuar pequeno ou um privilégio que deve continuar separado. Um módulo que é apenas uma forma organizada de dividir código continua sendo um módulo.
2. **As dependências apontam para baixo.** Um crate depende de crates da sua própria camada ou de uma camada inferior. Um crate inferior nunca sabe o que está acima dele.
3. **O binário do host é um orçamento.** O que é vinculado ao agente por host é decidido por uma regra e verificado, porque toda dependência ali é paga em cada máquina monitorada.
4. **A autoridade é uma fronteira de crate.** O código que pode executar ações em um sistema tem uma lista fechada de dependências e nenhum código de modelo dentro dela.
5. **Python fica de fora.** Python e Rust se encontram apenas por meio de arquivos com formato versionado, nunca por uma chamada de biblioteca no runtime.
6. **Nenhum `unsafe` no código próprio do Sysora.** O workspace o proíbe hoje e continuará proibindo. Os recursos do sistema operacional que precisam dele, como o carregamento de eBPF, o sandboxing e as chamadas de sistema, entram por crates auditados, admitidos um a um por um ADR.

## O que existe {#what-exists}

| Crate | Papel | Depende de (Sysora) | Linhas de Rust, testes incluídos |
|---|---|---|---|
| `sysora-telemetry` | Tipos de métrica, rótulo, amostra, chave de série, timestamp, unidade e duração | nenhum | 1.399 |
| `sysora-host` | Os caminhos do host observado, para que um pod possa observar o seu nó | nenhum | 126 |
| `sysora-models` | Formato do pacote de modelos, manifesto, integridade, orçamento de memória, propagação direta de rede densa | nenhum | 1.733 |
| `sysora-event-engine` | Armazenamento de séries, buffers circulares e janelas | telemetry | 1.111 |
| `sysora-collectors` | Os 13 coletores, o rastreamento de taxas e o conjunto de coletores com saúde e backoff | host, telemetry | 9.335 |
| `sysora-cloud` | Detecção offline de provedor, orquestrador, runtime de contêiner e virtualização | host, telemetry | 1.513 |
| `sysora-observers` | Avaliadores de limiar, previsão, anomalia e mudança, o observador de modelos, histerese, achados e incidentes | event-engine, models, telemetry | 5.315 |
| `sysora-agent` | A raiz de composição: configuração, loop de ticks, sinks, arquivo de status, encerramento | cloud, collectors, event-engine, host, models, observers, telemetry | 5.165 |
| `sysora-prompt` | Prompts de terminal, um spinner e uma tela virtual para testes | nenhum | 3.704 |
| `sysora-cli` | O binário `sysora`: `init`, `agent`, `stop`, `run`, `snapshot`, `status`, `incidents`, `diagnose`, `health`, `doctor`, `config`, `models` com `list`, `verify` e `install`, `replay`, `trace`, `completions`, `version`, e o menu de boas-vindas | agent, cloud, collectors, event-engine, host, models, observers, prompt, telemetry | 10.936 |

As contagens de linhas são `wc -l` sobre cada arquivo `.rs` do diretório do crate, medidas em 2026-12-14. O `sysora-prompt` não depende de nenhum crate do Sysora, e apenas o `sysora-cli` depende dele. Ele é uma folha do binário do host e não acrescenta nenhum pacote externo: usa `rustix` e `thiserror`, que o workspace já tinha. Os números de cerca de 6 MiB residentes e 3,5 MB em disco neste documento foram medidos antes de existirem o `sysora-prompt` e os comandos `agent`, `stop`, `incidents`, `diagnose` e `models install`, e não foram medidos de novo. **Verify.**

As dependências externas são poucas: `clap`, `clap_complete`, `rustix`, `safetensors`, `serde`, `serde_json`, `sha2`, `signal-hook`, `thiserror`, `toml`, `tracing` e `tracing-subscriber`, todas declaradas uma única vez no workspace. Não há runtime assíncrono nem pilha de HTTP ou TLS. É por isso que o agente é pequeno, e é a propriedade que as regras abaixo defendem.

## O mapa-alvo {#the-target-map}

Os crates marcados como **novo** são propostas. "Requer" indica o marco do [roadmap](roadmap.md) que cria o crate.

### Compartilhado {#shared}

| Crate | Papel | Requer |
|---|---|---|
| `sysora-telemetry` (cresce) | Acrescenta os tipos de registro com versão de esquema dos [contratos de dados](autonomy.md#data-contracts), o vocabulário de qualidade de dados e de capacidades do [ADR 0011](adr/0011-explicit-data-quality-and-capability-registry.md) e os identificadores de evidência | M0 |
| `sysora-protocol` **novo** | Os tipos que trafegam entre o agente do host e o Hub. Apenas tipos e codec, sem transporte | M10 |
| `sysora-tool` **novo** | A trait de ferramenta, declarações, esquemas, classes de risco, concessões de capacidade e handles. Sem runtime assíncrono, sem rede, sem modelo | M9 |
| `sysora-audit` **novo** | O registro de auditoria encadeado por hash, checkpoints e verificação | I1 |
| `sysora-secret` **novo** | Referências a credenciais, os tipos de segredo que não se imprimem e os carregadores. O único crate que guarda bytes de segredo | I0 |

### Plano do host {#host-plane}

| Crate | Papel | Requer |
|---|---|---|
| `sysora-collectors`, `sysora-cloud` (crescem) | Mais fontes, fontes de eventos, prazos de leitura, o registro de capacidades | M0 a M5 |
| `sysora-event-engine` (cresce) | Níveis de multirresolução, cotas por proprietário, resultados de janela que carregam o seu estado | M0, M1 |
| `sysora-entities` **novo** | A tabela de entidades, a identidade e o grafo temporal | M2, M6 |
| `sysora-features` **novo** | A especificação da extração de features e a sua implementação em Rust, testada contra vetores produzidos pelo Python | M7 |
| `sysora-models` (cresce) | Mais arquiteturas e o runtime de inferência escolhido por um ADR | M7 |
| `sysora-observers` (cresce) | O mesmo contrato. Os avaliadores tratam todos os estados dos dados | M0 |
| `sysora-probes` **novo** | As ferramentas tipadas, somente leitura, do host, com o seu modelo de custo e os seus orçamentos | M9 |
| `sysora-cognition` **novo** | O blackboard, a trait de política, os agentes do host e o construtor do dossiê do caso | M9 |
| `sysora-agent` (cresce) | O governor, agendamentos independentes, filas limitadas, os sinks | M1 |
| `sysora-cli` | O binário `sysora`. O `init` existe para as opções de hoje. Ele ganha os comandos de configuração de provedores e de agentes, e o `init` passa a pedi-los quando existirem. Veja [empacotamento](#packaging) | I0 |

### Plano de inteligência {#intelligence-plane}

| Crate | Papel | Requer |
|---|---|---|
| `sysora-provider` | A trait de provedor e os tipos neutros de requisição, mensagem, evento e erro. Nenhum código de fornecedor | I0 |
| `sysora-provider-openai`, `-ollama`, `-anthropic`, `-bedrock`, `-gguf` | Um adaptador por crate, cada um atrás de uma feature da raiz de composição | I0, I3 |
| `sysora-harness` | Sessões, o loop, a construção e a compressão de contexto, orçamentos, aprovações, o armazenamento de sessões | I1 |
| `sysora-policy` | O mecanismo de políticas tipado. As entradas são requisições tipadas e as saídas são decisões. Ele não pode vincular um crate de provedor | I2 |
| `sysora-code` | Acesso a repositórios, busca, consultas de sintaxe, símbolos, patches. Nenhum modelo | I4 |
| `sysora-sandbox` | Backends de sandbox, workspaces, limites de recursos e as fixtures dos testes de escape | I5 |
| `sysora-coder` | O papel do Coder: localizar código, o loop de patches, a detecção de regressões, a revisão de diffs | I6 |
| `sysora-mcp` | Cliente e servidor MCP | I4, I7 |
| `sysora-hub` | Ingestão, armazenamento, frota, dossiês de caso, a API para o Console e a CLI | M10 |
| `sysora-console` | A interface web servida pelo Hub | depois do M10 |

### Plano de execução {#execution-plane}

| Crate | Papel | Requer |
|---|---|---|
| `sysora-executor` | O catálogo fechado de ações, verificações de assinatura e de pré-condições, execução simulada, verificação e reversão. Sem shell | I9 |

### Fora do runtime {#outside-the-runtime}

| Caminho | Papel |
|---|---|
| `ml/` | Python para datasets, treinamento e avaliação. Lê e escreve os formatos listados em [a fronteira com o Python](#the-boundary-with-python) |
| `lab/` | O harness de injeção de falhas e de carga de trabalho. Rust e shell, executado apenas em máquinas feitas para isso ([plano de pesquisa](research-plan.md#environments)). Seus primeiros scripts estão hoje em `scripts/` |
| `tools/` | Programas de build e de verificação, como a verificação de dependências. Não fazem parte de nenhum binário de release |

## Camadas e regras {#layers-and-rules}

```mermaid
flowchart TB
  subgraph L4["Camada 4: binários e raízes de composição"]
    CLI["sysora-cli"]
    AGT["sysora-agent"]
    HUB["sysora-hub"]
    EXE["sysora-executor"]
  end
  subgraph L3["Camada 3: cognição e orquestração"]
    COG["cognition"]
    HAR["harness"]
    COD["coder"]
    MCP["mcp"]
    PRB["probes"]
  end
  subgraph L2["Camada 2: sensoriamento, avaliação e capacidade"]
    COL["collectors, cloud"]
    OBS["observers"]
    ENT["entities"]
    COD2["code"]
    SBX["sandbox"]
    POL["policy"]
    PRV["provider e adaptadores"]
  end
  subgraph L1["Camada 1: motores"]
    EVE["event-engine"]
    MOD["models, features"]
    TOOL["tool"]
    AUD["audit"]
  end
  subgraph L0["Camada 0: tipos"]
    TEL["telemetry"]
    HST["host"]
    PRO["protocol"]
    SEC["secret"]
  end
  L4 --> L3 --> L2 --> L1 --> L0
```

Um crate pode depender de crates da sua própria camada ou de uma inferior. Dentro do diagrama, as regras específicas que importam mais do que a divisão em camadas são estas:

| Regra | Enunciado | Por quê |
|---|---|---|
| R1 | O fechamento de dependências do agente do host não contém nenhum crate de provedor, harness, coder, sandbox, MCP, Hub nem cliente HTTP | Mantém o host monitorado pequeno e sem a superfície de rede de um cliente de modelos |
| R2 | O plano do host e o plano de inteligência só se encontram por meio de `sysora-protocol` e `sysora-tool` | Uma única costura estreita e tipada, que pode ser revisada e submetida a fuzzing |
| R3 | O `sysora-executor` depende de uma lista de permissão de crates, e nenhum deles é um crate de modelo, provedor, harness, MCP ou Coder | O código de modelo não consegue alcançar o código que detém a autoridade |
| R4 | O `sysora-policy` não depende de nenhum crate de provedor e não faz parsing de texto de modelo | A decisão é independente daquilo que ela julga ([ADR 0014](adr/0014-reasoning-separate-from-execution.md)) |
| R5 | Os adaptadores de provedor são folhas. Nada depende de um adaptador, exceto uma raiz de composição, atrás de uma feature | Um novo fornecedor é um novo crate e nenhuma outra mudança |
| R6 | Só o `sysora-secret` lê bytes de segredo. Os outros crates guardam referências e segredos tipados que não podem ser formatados nem serializados | Um vazamento exige uma mudança de código em um único crate revisado |
| R7 | Nenhum Python em um artefato de release. O arquivo de lock não contém nenhum binding para um interpretador, e nenhuma imagem instala um | O Python fica na pesquisa |
| R8 | O `unsafe` é proibido nos crates do Sysora. Uma dependência que precisa dele é admitida por um ADR e listada em `deny.toml` | A segurança de memória do nosso próprio código é verificada pelo compilador |
| R9 | As dependências pesadas ficam atrás de features desligadas no build do host: pilhas TLS além do cliente do Hub, runtimes assíncronos, parsers de código-fonte, motores de inferência | Um build padrão enxuto |
| R10 | As ferramentas são o único meio pelo qual um agente age, e recebem handles de capacidade para aquilo que lhes foi concedido, nunca o ambiente do processo | [ADR 0012](adr/0012-agents-separate-from-sensing.md), SR-1 e SR-22 no [modelo de ameaças](threat-model.md#security-requirements) |

## Contratos de fronteira {#boundary-contracts}

O que atravessa cada fronteira, e em que tipo. Cada linha é um contrato que ganha um golden file e, nas quatro primeiras, um fuzz target.

| Fronteira | Transporta | Formato | Versionamento |
|---|---|---|---|
| Do agente do host para o Hub | Registros: amostras resumidas, achados, eventos de incidente, relatórios de capacidade, evidências | Mensagens do `sysora-protocol` | Versão explícita do esquema e identificador de boot em cada registro, com uma janela de compatibilidade documentada |
| Do Hub para o agente do host | Requisições de probe e orçamentos | Mensagens do `sysora-protocol`, validadas de novo no host | O mesmo |
| Do harness para a ferramenta | Uma chamada tipada e uma concessão | Tipos do `sysora-tool` | O hash do catálogo de ferramentas é registrado em cada sessão |
| Do harness para o provedor | Os tipos neutros de requisição, mensagem e evento | Tipos do `sysora-provider` | Os adaptadores convertem de e para o formato do fornecedor |
| Do harness para a política | Uma requisição tipada: quem, qual capacidade, qual escopo, qual contexto | Tipos do `sysora-policy` | Os arquivos de política são versionados e têm o hash gravado no registro de auditoria |
| Da política para o executor | Uma ação assinada: entrada do catálogo, argumentos, pré-condições, expiração, nonce | Envelope assinado | O catálogo é versionado e fechado |
| De qualquer coisa para a auditoria | Uma entrada que carrega o hash da anterior | Entradas do `sysora-audit` | Os checkpoints da cadeia são assinados |
| Do sandbox para qualquer coisa | Um resultado: código de saída, saída, artefatos, uso de recursos | Tipos do `sysora-sandbox` | Nenhum além da versão do crate |
| Do Python para o Rust | Pacotes de modelos, vetores de features, arquivos de calibração | Arquivos, abaixo | Uma versão de formato em cada arquivo |
| Do Rust para o Python | Séries gravadas, trajetórias, resultados de avaliação | Arquivos, abaixo | Uma versão de formato em cada arquivo |

## A fronteira com o Python {#the-boundary-with-python}

O runtime não importa Python e o Python não importa o runtime. Os dois lados compartilham especificações e arquivos.

| Artefato | Produtor | Consumidor | Garantia |
|---|---|---|---|
| Especificação de features | Um documento em `docs/` e um arquivo legível por máquina | Ambos | Uma implementação em Rust e outra em Python passam nos mesmos vetores golden, de modo que uma feature significa a mesma coisa no treinamento e na produção |
| Pacote de modelos | Exportação de `ml/` | `sysora-models` | As verificações de integridade e de orçamento de memória que existem hoje |
| Séries gravadas | O sink do gravador do agente | `ml/` | Versionadas, com o estado de capacidade de cada série, para que um dado ausente nunca seja lido como zero |
| Trajetórias | A exportação do harness, após a ocultação de dados sensíveis | `ml/` | Os resultados são anexados e verificados, e o modelo gerador e os seus termos são registrados |
| Relatórios de avaliação | `ml/` | O processo de release | Um relatório informa a divisão, os baselines e os intervalos |

## Empacotamento {#packaging}

O agente do host e o lado central têm necessidades diferentes, então são artefatos diferentes, mesmo que um único front end de linha de comando atenda aos dois.

| Artefato | Contém | Target |
|---|---|---|
| `sysora` (host) | Os crates da v0.1, os crates de entidades, features e cognição, o cliente do Hub e os probes tipados | Continua pequeno. 3,5 MB hoje. **Target, a validar:** no máximo 10 MB, sem símbolos, nas arquiteturas suportadas, e memória residente dentro do [orçamento](budgets.md#the-envelope) |
| `sysora-hub` | O Hub, o harness, provedores, ferramentas, inteligência de código, MCP e o Console | Informado, sem teto. Roda em um servidor ou estação de trabalho |
| `sysora-executor` | O executor e as suas dependências | Tão pequeno quanto o seu catálogo de ações permitir |

Se os dois primeiros compartilham uma única linha de comando com features ou são distribuídos como programas separados é uma questão em aberto em [runtime de agentes](agent-runtime.md#open-questions). De qualquer forma, o build do host precisa passar na regra R1.

## Imposição das regras {#enforcement}

As regras acima são propriedades do build, então um teste as verifica, e um checklist de revisão cobre o que o teste não consegue.

- **O teste de dependências.** Um programa em `tools/` lê o grafo do workspace com `cargo metadata`, atribui cada crate a uma camada e a um plano a partir de uma tabela versionada no repositório e falha em qualquer aresta que quebre uma regra. Ele calcula o fechamento de dependências de cada binário e o compara com uma lista de permissão, para R1 e R3. O CI o executa em todo pull request.
- **`cargo deny`.** A configuração atual proíbe por licença e por fonte. Ela passa a proibir também bindings de interpretadores (R7) e ganha uma lista de crates que só podem aparecer atrás de uma feature nomeada (R9).
- **O lint de `unsafe`.** O lint do workspace continua em `forbid` (R8).
- **Orçamentos de tamanho e de fechamento.** O CI registra o tamanho sem símbolos de cada binário e o número de crates no seu fechamento, e falha quando o agente do host passa do seu orçamento sem um ADR que o aumente.
- **Checklist de revisão para um novo crate ou dependência.** Qual fronteira o justifica, qual camada e plano, o que ele acrescenta a qual binário, a sua licença, a sua manutenção, se precisa de `unsafe` e qual teste impõe as suas regras.
- **Checklist de revisão para um novo provedor.** Um crate de adaptador, os testes de contrato nos quais todo adaptador deve passar, o mapeamento de erros, a entrada na tabela de capacidades e nenhuma mudança em nenhum outro lugar. Se for preciso mudar outro lugar, a abstração está errada, e é a abstração que se conserta.

## Adicionar uma capacidade: onde ela entra? {#adding-a-capability-where-does-it-go}

| Se ela | Vai para |
|---|---|
| Lê uma interface do kernel | `sysora-collectors`, com uma entrada de capacidade e uma classe de custo |
| Julga uma janela de séries | `sysora-observers` |
| Escolhe o que olhar a seguir | `sysora-cognition`, por meio do `sysora-probes` |
| Chama um modelo | `sysora-harness`, por meio do `sysora-provider` |
| Lê ou altera código-fonte | `sysora-code`, executado por meio do `sysora-sandbox` quando executa qualquer coisa |
| Altera um sistema | `sysora-executor`, com uma entrada de catálogo, uma política e um teste |
| Decide quem pode fazer qualquer uma das anteriores | `sysora-policy` |
