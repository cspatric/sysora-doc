# Runtime de agentes e inteligência de código {#agent-runtime-and-coding-intelligence}

> Proposta. Nada nesta página está implementado, exceto a parte de `sysora init` que [A linha de comando](#the-command-line) descreve. Ela estende a [arquitetura de autonomia](autonomy.md) do host até a parte do Sysora que raciocina com um modelo de linguagem, escreve código e, quando autorizada, age. Segue os princípios do [ADR 0010](adr/0010-principles-for-autonomous-operation.md): um modelo não detém autoridade, o conteúdo não confiável é tratado como dado, as ferramentas são tipadas e limitadas, e toda ação é autorizada por código que não lê texto de modelo. O [modelo de ameaças](threat-model.md) diz o que pode dar errado, e [Módulos](modules.md) diz onde cada parte do código vive. Toda capacidade aqui tem um gate no [roadmap](roadmap.md) e um teste que decide se ela é distribuída.

## Propósito e escopo {#purpose-and-scope}

O agente do host percebe, detecta e investiga com componentes locais compactos. Esta página cobre o que acontece acima disso:

- uma camada independente de provedor para modelos de linguagem, locais e remotos;
- um harness que executa agentes: sessões, chamadas de ferramentas em vários passos, contexto, planejamento, orçamentos, aprovação, auditoria e verificação;
- um mecanismo de ferramentas tipado que aplica as permissões em código;
- o **Sysora Coder**, um agente que liga evidências de runtime ao código-fonte e produz patches verificados em isolamento;
- um plano de execução separado do raciocínio;
- o Model Context Protocol, nos dois sentidos;
- o pipeline de dados e de treinamento que transforma execuções de agentes verificadas em modelos melhores.

Nada aqui transforma o Sysora em um operador autônomo geral. Os padrões são somente leitura, local first e condicionados à aprovação. Uma funcionalidade que não pode ser testada contra resultados reais de execução não é distribuída.

## Dois planos e um plano de execução {#two-planes-and-an-execution-plane}

O agente por host continua pequeno. Ele tem um orçamento de [100 MiB e 1% de um núcleo](budgets.md#the-envelope) e um binário de cerca de 3,5 MB. Um cliente de provedor com TLS, um harness de agentes, um parser de código e um runner de sandbox não cabem nisso, e um host monitorado não deveria carregá-los. O design, portanto, divide o código em planos que são linkados em binários diferentes.

```mermaid
flowchart LR
  subgraph HOST["Plano do host: sysora, um por host"]
    HA["Coletores, armazenamento, avaliadores,<br/>modelos compactos, agentes do host,<br/>probes tipados somente leitura"]
  end
  subgraph HUB["Plano de inteligência: sysora-hub, central ou em uma estação de trabalho"]
    PROV["Provedores de modelos"]
    HAR["Harness e sessões"]
    AGS["Reasoner, Coder, Verifier"]
    TE["Mecanismo de ferramentas e inteligência de código"]
    MCPC["Cliente e servidor MCP"]
    CON["Console e CLI"]
  end
  subgraph EXEC["Plano de execução"]
    POL["Mecanismo de políticas"]
    EXE["sysora-executor<br/>catálogo fechado de ações"]
    SBX["Runner de sandbox<br/>código não confiável"]
  end
  HA -- "registros, evidências, mTLS" --> HAR
  HAR -- "probes tipados" --> HA
  AGS --> PROV
  AGS --> TE
  TE --> SBX
  MCPC <--> TE
  AGS -- "plano de ações tipadas" --> POL
  POL -- "ação assinada" --> EXE
  EXE -. "auditoria" .-> AUD[("Registro de auditoria")]
  HAR -. "auditoria" .-> AUD
```

- **Plano do host.** O agente da v0.1 e o design da página de autonomia. Sem provedor de modelos, sem cliente HTTP para uma API de modelos, sem parser de código, sem execução de processos.
- **Plano de inteligência.** Roda onde o operador escolher: no Hub, ou em uma estação de trabalho ou em um runner que alcance os repositórios. Nunca roda em um host monitorado. Guarda as credenciais dos provedores e não tem autoridade para agir sobre a infraestrutura.
- **Plano de execução.** O executor, o mecanismo de políticas e o runner de sandbox. São pequenos, não leem texto de modelo e são o único código com chamadas de sistema privilegiadas.

[Módulos](modules.md) transforma isso em crates e regras de dependência, aplicadas por um teste.

## Provedores de modelos {#model-providers}

### A abstração {#the-abstraction}

Um provedor é um adaptador por trás de um único trait. O harness conhece o trait e nunca um provedor concreto, e os adaptadores são conectados na raiz de composição, de modo que um novo provedor é um novo crate e nenhuma mudança no harness.

O trait é de requisição e resposta, com streaming, e é neutro:

| Conceito | Conteúdo |
|---|---|
| Requisição | Referência do modelo, instruções, mensagens, especificações de ferramentas, escolha de ferramenta, formato da resposta (texto ou um esquema JSON), limite de saída, opções de amostragem, cancelamento |
| Mensagem | Um papel e partes. Uma parte é texto, uma chamada de ferramenta (identificador, nome, argumentos JSON), um resultado de ferramenta (identificador, conteúdo, indicador de erro) ou uma parte opaca do provedor, devolvida sem alteração, como um bloco de raciocínio |
| Eventos | Delta de texto, chamada de ferramenta, uso, motivo de parada, erro |
| Uso | Tokens de entrada, de saída e em cache, latência e um custo opcional, calculado com uma tabela de preços que o operador fornece |
| Erros | Indisponível, limite de taxa atingido (com um tempo para nova tentativa), contexto excedido, requisição inválida, autenticação, conteúdo filtrado, timeout, cancelado |

Os adaptadores são responsáveis pela tradução para o formato de transmissão do fornecedor, pelas novas tentativas com backoff e jitter nas falhas idempotentes e pela taxonomia de erros. Eles não são responsáveis pela política: o harness decide o que uma falha significa.

Primeiro conjunto de adaptadores:

| Adaptador | Alcança | Observações |
|---|---|---|
| Compatível com a OpenAI | Qualquer servidor que implemente a interface de chat completions: `llama-server` do llama.cpp, o endpoint compatível do Ollama, vLLM, LM Studio e muitos serviços hospedados | O maior alcance, e o caminho para usar modelos locais. **Verify** a revisão da interface na implementação |
| Ollama | A API de chat nativa do Ollama | A lista de modelos e o tamanho do contexto vêm dos próprios endpoints dele |
| Anthropic | A Messages API | Blocos de uso de ferramentas. As partes opacas de raciocínio são mantidas |
| AWS Bedrock | A Converse API, assinada com credenciais da AWS | Credenciais da cadeia padrão da AWS. **Verify** a API |
| GGUF em processo | Um arquivo GGUF fixado, carregado por um motor de inferência no processo | Funcionalidade opcional. O motor é escolhido por um ADR: uma implementação em Rust ou bindings para o llama.cpp |

Outros provedores são outros adaptadores. A decisão entre escrever adaptadores finos sobre um cliente HTTP compartilhado e adotar um crate multiprovedor é um ADR, tomado comparando o peso das dependências, a fidelidade do streaming e das chamadas de ferramentas, e a manutenção. Os adaptadores ficam em crates separados, para que o peso do SDK de um provedor chegue apenas ao binário que o habilita.

### O que um provedor declara {#what-a-provider-declares}

| Capacidade | Valores | Se desconhecida |
|---|---|---|
| Janela de contexto e limite de saída | Tokens | Recusar a execução sem um valor configurado |
| Chamada de ferramentas | Nenhuma, nativa, modo JSON, restrita por gramática | Tratada como nenhuma |
| Chamadas de ferramentas em paralelo | Sim ou não | Não |
| Saída estruturada | Sim ou não | Não |
| Streaming | Sim ou não | Não |
| Contagem de tokens | Exata ou estimada | Estimada, com uma margem de segurança |
| Classe de dados | Local, privada, externa | Externa. Esta é definida pelo operador e não é descoberta |
| Limites de taxa e preço | Requisições e tokens por minuto, preço por token | Nenhum, de modo que nenhum valor de custo é mostrado |

Uma capacidade é obtida dos metadados do próprio provedor, quando existem, de uma tabela distribuída com o release, que pode ser atualizada, e de um pequeno probe, e o operador pode substituir qualquer uma delas. Uma capacidade que continua desconhecida nunca é presumida. Modelos locais fracos que não chamam ferramentas de forma confiável ainda podem ser usados com decodificação restrita por gramática, onde o servidor a suporta, de modo que uma chamada de ferramenta seja JSON válido por construção.

### Configuração {#configuration}

Illustrative. O arquivo continua sendo TOML estrito ([ADR 0009](adr/0009-toml-configuration.md)) e as chaves desconhecidas são recusadas.

```toml
[providers.local]
kind = "openai-compatible"
endpoint = "http://127.0.0.1:8080/v1"
data_class = "local"
max_concurrency = 2

[providers.cloud]
kind = "anthropic"
credential = "keyring:sysora/anthropic"
data_class = "external"
max_concurrency = 4
requests_per_minute = 50

[providers.aws]
kind = "bedrock"
region = "us-east-1"
credential = "aws:profile/sysora"
data_class = "external"

[agents.reasoner]
provider = "local"
model = "reasoner"
context_tokens = 32768
budget = { tokens = 200000, tool_calls = 40, wall_time = "10m" }
fallback = []

[agents.coder]
provider = "cloud"
model = "coder"
budget = { tokens = 500000, tool_calls = 100, wall_time = "30m" }
fallback = [{ provider = "aws", model = "coder", when = ["unavailable", "rate_limited"] }]

[agents.verifier]
provider = "aws"
model = "verifier"
```

Cada papel de agente nomeia seu próprio provedor e modelo, de modo que o Reasoner pode rodar localmente enquanto o Coder e o Verifier usam provedores externos diferentes. A independência do Verifier é uma escolha de configuração que o validador incentiva, porque um verificador que compartilha o modelo do autor compartilha os pontos cegos dele.

### Credenciais {#credentials}

Uma credencial é uma referência e nunca um valor.

| Referência | Significado |
|---|---|
| `env:NAME` | Uma variável de ambiente do processo que guarda o cliente do provedor |
| `file:/path` | Um arquivo. O loader o recusa se outros puderem lê-lo |
| `keyring:service/name` | O armazenamento de segredos do sistema operacional |
| `aws:profile/name` ou `aws:default` | A cadeia de credenciais da AWS |

Não existe referência que execute um comando. Os segredos ficam em tipos que não se imprimem e são zerados quando descartados. Eles não aparecem no contexto do modelo, nos registros, nos logs nem no registro de auditoria, e o validador de configuração rejeita uma chave literal. Os core dumps são desativados nos processos que guardam credenciais.

### Descoberta e saúde {#discovery-and-health}

`sysora provider test` conecta, lista os modelos que o provedor oferece, resolve as capacidades, envia uma requisição pequena com uma chamada de ferramenta para verificar que a chamada de ferramentas funciona e informa a latência. O resultado é guardado em cache com uma validade e usado no roteamento. Uma verificação de saúde que falha marca o provedor como indisponível para as decisões de fallback e aparece no status, e nenhuma outra parte do sistema muda de comportamento por causa disso.

### Orçamentos, concorrência e fallback {#budgets-concurrency-and-fallback}

- **Orçamentos de tokens** valem por sessão, por tarefa, por papel de agente e por dia, e são contados a partir dos números de uso do próprio provedor. Uma requisição que excederia um orçamento não é enviada.
- **Limites de concorrência** são um semáforo por provedor e modelo e um semáforo global, para que uma rajada de incidentes entre em fila e não atinja um limite de taxa.
- **O fallback é explícito.** Um agente tem uma lista ordenada, e cada entrada nomeia as condições que o permitem: indisponível, limite de taxa atingido, contexto excedido. Não existe fallback implícito.
- **Um fallback não pode enfraquecer a classe de dados.** Uma entrada cujo provedor seja mais externo que a primeira escolha é recusada, a menos que a própria entrada diga que isso é permitido. Cada uso de um fallback é registrado no registro de auditoria, com o motivo.
- Sem nenhum provedor permitido, o sistema continua funcionando pelo caminho determinístico: detecção, correlação, notificação e recomendações a partir de estatísticas e de modelos compactos. Esse é o padrão.

### Inferência local {#local-inference}

A maior parte do uso local passará por um servidor que o Sysora não controla: `llama-server` ou Ollama, alcançados com o adaptador compatível com a OpenAI ou com o do Ollama. A inferência GGUF em processo é um adaptador opcional para instalações que não querem um servidor separado. Um arquivo GGUF é uma entrada não confiável para um parser. Ele é fixado por hash e revisão, e um arquivo não fixado não é carregado ([ameaça T21](threat-model.md#supply-chain)).

### A linha de comando {#the-command-line}

A configuração dos provedores acontece durante a inicialização e pode ser alterada depois, nos dois casos com o mesmo código.

| Comando | Efeito |
|---|---|
| `sysora init` | Uma configuração inicial interativa. Ela pergunta o papel desta instalação (host, hub ou estação de trabalho), detecta servidores locais nas portas habituais, oferece provedores externos, recebe credenciais como referências ou guarda um segredo colado no keyring do sistema e nunca no arquivo, testa cada provedor, atribui provedores aos papéis, define os orçamentos e as classes de dados e grava a configuração. `--non-interactive` e as flags dão o mesmo resultado para automação. `--dry-run` imprime o arquivo |
| `sysora config provider add`, `set`, `remove`, `list`, `test`, `models` | Alteram e inspecionam provedores |
| `sysora config agent set reasoner --provider local --model m` e `fallback add`, `remove` | Atribuem modelos e fallbacks aos papéis |
| `sysora config validate` | Verifica o arquivo, incluindo as regras de classe de dados e as concessões amplas, e imprime o que cada agente consegue alcançar |

**Status.** Só existe parte do `sysora init`. Hoje ele pergunta o que o agente lê: o intervalo, os coletores, os grupos de contêineres, os sinks, o arquivo de status, o gravador, o nível e o formato do log e a memória para modelos. Ele escreve apenas o que difere dos padrões, e `--non-interactive`, `--dry-run` e as flags existem, como descreve [cli.md](cli.md#init). O restante da linha é Conceptual: o papel da instalação, a detecção de servidores locais, os provedores, as credenciais e o keyring, a atribuição de provedores aos papéis, os orçamentos dos papéis e as classes de dados. O mesmo vale para as três linhas abaixo dela, e `config validate` não existe: `config check` é o comando que verifica o arquivo hoje. Tudo isso aguarda o [marco I0](roadmap.md#i0-providers-credentials-and-sysora-init), e o [ADR 0019](adr/0019-interactive-setup-in-the-cli.md) registra onde a configuração inicial vive.

A interface é construída sobre o trait `Terminal` do crate [`sysora-prompt`](../crates/prompt/README.md), de modo que os caminhos interativos são testados sem um terminal. Essa parte existe.

## Agentes e papéis {#agents-and-roles}

Um papel é feito de dados e código: instruções escritas pelo projeto, um conjunto de concessões, orçamentos, uma atribuição de provedor e um esquema de saída. Um papel não carrega conhecimento de nenhuma aplicação.

| Papel | O que faz | Concessões padrão | Saída |
|---|---|---|---|
| Reasoner | Lê um dossiê do caso, pede probes tipados aos agentes do host, formula hipóteses e propõe ações | Ler evidências, probes do host, busca de código somente leitura | Um diagnóstico: hipóteses com graus de crença, identificadores de evidência, incerteza e ações tipadas propostas |
| Coder | Transforma um diagnóstico em uma mudança verificada em um workspace isolado | Ler o repositório, escrever no workspace, executar no sandbox. Sem rede e sem push | Um conjunto de patches, um relatório de testes e um relatório com evidências |
| Verifier | Verifica afirmações, patches e ações de forma independente | Ler artefatos, executar em um sandbox novo | Um veredito: aprovado, reprovado ou inconclusivo, com suas evidências |
| Personalizado | Um papel definido pelo operador | Apenas o que o operador concede | Seu próprio esquema |

O trabalho passa entre os papéis como tarefas tipadas, cada uma com uma tarefa pai. Uma tarefa filha pode receber no máximo as capacidades da tarefa pai, de modo que a delegação estreita a autoridade e não pode ampliá-la.

O nome Verifier agora abrange um pipeline. As verificações determinísticas vêm primeiro: esquemas, citações, aplicação de patches, testes e verificações de saúde depois de uma ação. Uma revisão feita por um modelo vem depois, usando um provedor diferente do usado pelo autor quando houver um configurado. O classificador de [Modelos](models.md) que estima o sucesso ou o risco de uma ação proposta é uma das entradas do pipeline. Ele não substitui as verificações determinísticas.

## O harness {#the-harness}

O harness é o runtime dos agentes no plano de inteligência. É Rust assíncrono, e o plano do host continua síncrono.

### Sessões e estado das tarefas {#sessions-and-task-state}

Uma sessão é um log append-only de eventos: mensagens, requisições e respostas do modelo, chamadas e resultados de ferramentas, decisões de política, aprovações, mudanças de estado, atualizações de orçamento, fallbacks e checkpoints. Ela é guardada em um banco de dados embarcado com write-ahead log, e os artefatos grandes vão para um armazenamento endereçado por conteúdo e são referenciados por hash. O estado de uma sessão é derivado do seu log, de modo que um crash é recuperado por replay.

```mermaid
stateDiagram-v2
  [*] --> Created
  Created --> Planning
  Planning --> Executing
  Executing --> WaitingApproval: a ação precisa de aprovação
  WaitingApproval --> Executing: aprovada
  WaitingApproval --> Failed: negada ou expirada
  Executing --> Verifying: resposta final proposta
  Verifying --> Completed: verificada
  Verifying --> Executing: a verificação falhou, resta orçamento
  Executing --> Escalated: orçamento esgotado ou sem progresso
  Verifying --> Escalated: inconclusiva
  Executing --> Cancelled: cancelamento solicitado
  Executing --> Failed: erro irrecuperável
  Completed --> [*]
  Escalated --> [*]
  Cancelled --> [*]
  Failed --> [*]
```

Uma chamada de ferramenta sem resultado registrado depois de um crash é resolvida pela idempotência declarada da ferramenta. Uma chamada idempotente é repetida. Uma chamada que não é idempotente é marcada como desconhecida e precisa ser verificada antes que a sessão continue.

### O loop {#the-loop}

Uma passagem do loop:

1. Montar o contexto dentro do orçamento de tokens.
2. Chamar o provedor com streaming e parar no limite de saída.
3. Para cada chamada de ferramenta na resposta: fazer o parse dos argumentos conforme o esquema da ferramenta, pedir uma decisão ao mecanismo de políticas, obter uma aprovação se a decisão exigir uma, executar com um timeout e um handle de cancelamento, encapsular o resultado como dado não confiável e anexar tudo ao log.
4. Uma resposta final é validada contra o esquema de saída do papel e segue para a verificação. Um orçamento esgotado, um timeout ou a falta de progresso encerra a sessão como escalada.
5. Um detector de loops interrompe chamadas idênticas repetidas e passos que não alteram nenhum estado.

As verificações de permissão acontecem no passo 3, em código, sobre valores tipados. Uma chamada de ferramenta que o modelo fez porque uma instrução injetada mandou é verificada exatamente da mesma forma que qualquer outra, contra a concessão da tarefa.

### Construção e compressão do contexto {#context-construction-and-compression}

O contexto é montado a partir de, nesta ordem: as instruções fixas do papel, que nenhum conteúdo pode alterar; a tarefa; a parte relevante do dossiê do caso; um livro de fatos que foram verificados, cada um com seu identificador de evidência; e os passos mais recentes. O conteúdo não confiável é colocado em campos de dados, rotulado com sua origem, e nunca no canal de instruções.

A compressão preserva a proveniência:

- Um resultado grande de ferramenta é truncado no contexto e mantido inteiro como um artefato com um identificador, que o modelo pode buscar por trechos com uma ferramenta.
- Os passos mais antigos são substituídos por entradas no livro de fatos. Uma entrada é extraída por código determinístico quando o resultado é estruturado, e por uma chamada de resumo nos demais casos, e sempre leva os identificadores das evidências de que veio.
- Uma ferramenta `recall` busca no log da sessão e nos artefatos, de modo que o detalhe descartado possa ser recuperado.

Um resumo que perde suas referências de evidência não é permitido. Uma afirmação em uma resposta final que cita um identificador que não existe na sessão é rejeitada pelo verificador.

### Descoberta dinâmica de ferramentas {#dynamic-tool-discovery}

O registro contém todas as ferramentas que existem. Um agente vê apenas as ferramentas que a sua concessão permite. Quando o catálogo é grande, o agente vê uma lista curta e uma ferramenta `tool_search` que devolve os esquemas das melhores correspondências para uma descrição, de modo que o contexto não carregue centenas de esquemas. As ferramentas de servidores MCP externos aparecem depois de entrarem na lista de permissão, e as suas descrições são fixadas por hash.

### Planejamento {#planning}

Um plano é uma lista estruturada de passos, cada um com um objetivo, a evidência que mostraria que ele está concluído e as ferramentas que espera usar. O plano é revisável. Um plano é uma orientação para o modelo e não dá autoridade: cada chamada que um passo faz é autorizada individualmente. Para uma tarefa de alto risco, o plano pode ser mostrado a um operador para aprovação antes que qualquer coisa execute.

### Cancelamento, timeouts e orçamentos {#cancellation-timeouts-and-budgets}

Um handle de cancelamento alcança a requisição ao provedor e todas as ferramentas em execução, e uma ferramenta que executa código mata o seu grupo de processos. Cada ferramenta tem um timeout. Uma sessão tem limites de tokens, passos, chamadas de ferramentas, tempo de relógio, bytes e custo, e cada tarefa filha tem limites dentro dos de sua tarefa pai. Atingir um limite encerra a sessão como escalada, com o que foi feito e o que restou.

### Aprovação e escalada {#approval-and-escalation}

Um pedido de aprovação leva a ação tipada ou o patch exatos, o seu risco, as evidências por trás dele e o orçamento que usaria. A aprovação fica vinculada ao hash dessa ação, tem uma validade e um nonce de uso único, e é assinada pela identidade do operador. O padrão na expiração é negar. O pedido pode chegar ao operador pela linha de comando, pelo Console ou por um webhook. Uma política pode exigir dois aprovadores ou um login recente para as classes de alto risco. "Aprovar para a sessão" nunca é oferecido para as classes mais altas.

A escalada é um resultado de primeira classe. Uma sessão que não consegue concluir, atinge um orçamento, encontra evidências conflitantes ou chega a uma capacidade negada entrega um registro do que sabe e do que tentou.

### Proveniência e auditoria {#provenance-and-audit}

Todo fato que um agente usa tem um identificador de evidência que resolve para um artefato ou um registro: uma janela de série, o resultado de um probe, um trecho de arquivo, um commit, uma execução de testes. A resposta final cita identificadores, e um verificador confere que cada um existe e que a afirmação é do tipo que o artefato pode sustentar.

O registro de auditoria é separado do log da sessão. É uma sequência append-only, em que cada entrada leva o hash da anterior, com checkpoints assinados por uma chave que o harness não pode usar. Ele registra as requisições aos provedores (um hash e o egress que elas causaram, não os segredos), as chamadas de ferramentas e seus resultados por hash, as decisões de política, as aprovações, os fallbacks, as mudanças de estado e as execuções. `sysora audit verify` recalcula a cadeia e falha diante de qualquer modificação, truncamento ou reordenação. O registro também pode ser enviado a um destino remoto append-only.

### Verificação {#verification}

A verificação é independente do agente que fez o trabalho e se apoia em execução sempre que possível.

| Verificação | Como |
|---|---|
| A resposta corresponde ao seu esquema | Validação |
| Todo identificador citado existe e sustenta a sua afirmação | Consulta, depois uma verificação estrutural do artefato |
| Um diagnóstico prevê algo observável | Um probe de falsificação: o Verifier pede ao agente do host uma observação somente leitura que o diagnóstico prevê e registra se ela se confirma |
| Um patch se aplica sem conflitos à sua base | Reaplicação em um workspace novo |
| Um patch corrige o que afirma e não quebra nada | A comparação de testes da seção do Coder, repetida em um sandbox novo |
| Uma ação teve o efeito pretendido | As verificações de saúde do executor depois da ação |
| O raciocínio é sólido | Uma revisão por modelo feita por um provedor diferente, registrada como opinião e nunca como prova |

## Mecanismo de ferramentas {#tool-engine}

### Ferramentas tipadas {#typed-tools}

Uma ferramenta declara, em um só lugar: seu nome e sua descrição, os tipos de entrada e de saída com esquemas JSON derivados deles, as capacidades de que precisa, uma classe de risco, um modelo de custo, se é idempotente e um timeout. Os valores de entrada são convertidos em tipos que carregam as suas restrições. Um caminho do workspace não pode ser construído a partir de texto que saia do workspace, e um identificador de entidade precisa existir no grafo.

O mesmo trait serve aos dois planos. Uma ferramenta do plano do host é síncrona e passiva. Uma ferramenta do plano de inteligência pode ser assíncrona e pode rodar em um sandbox. O registro e as declarações são compartilhados.

### Concessões e aplicação {#grants-and-enforcement}

As permissões são aplicadas pelo mecanismo, fora do modelo e independentemente de qualquer coisa no prompt.

- Uma **concessão** é emitida pelo mecanismo de políticas para uma tarefa. Ela lista capacidades (ler uma árvore de caminhos, escrever em um workspace, executar em um perfil de sandbox, alcançar um host com uma classe de probe, usar um provedor, chamar uma ferramenta MCP, pedir uma ação do catálogo), os escopos de cada uma, limites e uma validade.
- Uma ferramenta recebe **handles de capacidade** para aquilo que lhe foi concedido: um handle de diretório vinculado a uma raiz, um cliente de probe vinculado a um host. Ela não tem autoridade ambiente e não lê o ambiente do processo.
- O mecanismo verifica que o que a ferramenta declarou está dentro da concessão antes de a ferramenta executar. Uma chamada de ferramenta fora dela é negada e registrada, e a negação é devolvida ao modelo como um erro.
- A delegação só pode estreitar uma concessão.
- Mecanismos do sistema operacional aplicam os mesmos limites por baixo do código: confinamento do sistema de arquivos, um sandbox para execução e limites de recursos. Um erro no código de uma ferramenta, assim, não vira um escape.

O mecanismo de políticas recebe o solicitante, a capacidade e o escopo que foram pedidos, e o contexto, como o nível de autonomia e a classe de risco. Ele nunca recebe texto de modelo. Responde permitir (com uma concessão), negar ou exigir aprovação. A linguagem das políticas é um ADR: um pequeno conjunto de regras tipadas, ou uma linguagem de políticas existente, como o Cedar, **Verify**.

### Ferramentas nativas {#native-tools}

As classes de risco são as da [página de autonomia](autonomy.md#tools). Toda ferramenta abaixo é somente leitura, a menos que diga o contrário.

| Grupo | Ferramentas | Observações |
|---|---|---|
| Sistema de arquivos em um workspace | listar, stat, ler um trecho, escrever e editar com uma pré-condição de hash base, excluir | As edições são atômicas e falham se o arquivo mudou. Excluir vem desativado por padrão |
| Repositório | tree, status, log, blame, diff, show | Leitura feita por uma implementação de Git que não executa hooks |
| Busca | busca de texto com expressões regulares, busca de símbolos, busca semântica | A busca semântica é um índice construído por workspace |
| Sintaxe | fazer parse, executar uma consulta de sintaxe, obter o outline de um arquivo | Gramáticas Tree-sitter para as linguagens que o workspace contém |
| Símbolos | definições, referências | Melhor esforço, a partir de consultas de tags. Um language server pode ser adicionado como um servidor MCP em sandbox |
| Patch | criar, validar, aplicar, reverter | Aplicar funciona apenas em um workspace |
| Testes | descobrir, executar, comparar a base e o código com o patch | Executar apenas em um sandbox. Descobrir devolve candidatos com a sua proveniência |
| Git | clone e fetch de um espelho somente leitura, worktree, commit em um workspace; push e pull request são ferramentas separadas, desativadas por padrão | Push e pull request precisam de uma concessão própria e de uma aprovação |
| Host | maiores consumidores, detalhe de processo, detalhe de cgroup, fatia de sockets, janela do log do kernel, detalhe de dispositivo, amostragem em rajada | Os probes tipados do plano do host, chamados por meio do Hub e também aplicados no host |
| Evidência | obter, buscar, recuperar um dossiê do caso | |

## Sysora Coder {#sysora-coder}

O Coder transforma um diagnóstico em uma mudança que uma pessoa pode revisar. Ele roda no plano de inteligência, nunca em um host monitorado, e nunca edita fontes de produção.

### O que ele recebe {#what-it-receives}

Um incidente, na forma do dossiê do caso com que o Reasoner trabalha: as entidades envolvidas com a sua identidade em runtime, a janela de tempo, as evidências, as hipóteses e o que o host não conseguiu fornecer. Ele também recebe os repositórios que pode ler, que o operador configura como fontes de código com credenciais somente leitura.

### Encontrar o código {#finding-the-code}

O vínculo entre algo em execução e o seu código-fonte é construído a partir de fatos genéricos. Nada nele é um mapeamento de um nome de aplicação para um repositório.

| Fato de runtime | Como aponta para o código |
|---|---|
| Caminho do executável e identificador de build | A identidade de um binário. Informações de depuração e tabelas de símbolos, quando presentes, dão nomes de funções |
| Diretório de trabalho, arquivos abertos, caminho do cgroup | Raízes de repositório candidatas, subindo até um diretório de controle de versão e comparando o remote e o commit com as fontes de código configuradas |
| Rótulos de imagem de contêiner | As anotações OCI padrão de origem e revisão nomeiam um repositório e um commit |
| Metadados de pacote | A versão de um pacote instalado corresponde a uma tag do upstream |
| Stack traces e linhas de log | Caminhos de arquivo, nomes de funções e números de linha, extraídos sem conhecer a linguagem e depois conferidos com a árvore do repositório e o índice de símbolos. Um caminho que existe no repositório é evidência |
| Histórico de implantações | Eventos de ciclo de vida do plano do host, como reinícios e trocas de imagem, mais os eventos de implantação que o operador conectar. Os commits entre o último momento bom e o primeiro ruim são os candidatos |
| Manifestos de dependências | Lidos como dados. As mudanças dentro da janela são candidatas |

Os candidatos são ordenados por features que não citam nenhuma aplicação: a sobreposição entre as evidências e os caminhos e símbolos que um commit toca, o blame nas linhas de um trace, a proximidade no tempo em relação ao início e o tamanho da mudança. Um ranker aprendido, treinado em trajetórias verificadas, compete com esse baseline e só é distribuído se vencer em incidentes reservados.

### Workspaces {#workspaces}

Uma tarefa recebe um workspace: uma cópia do repositório em um commit indicado, dentro da fronteira do sandbox, sem rede e sem credenciais. O Coder trabalha ali. O checkout original e qualquer coisa que a produção use nunca são montados com permissão de escrita. O resultado sai do workspace como um patch e um relatório, e aplicá-lo em qualquer outro lugar é uma ação separada que precisa de autorização.

```mermaid
flowchart TD
  IN["Incidente e dossiê do caso"] --> LOC["Localizar o código a partir de fatos de runtime"]
  LOC --> WS["Criar um workspace isolado em um commit"]
  WS --> REP["Reproduzir a falha, se possível"]
  REP --> HYP["Localizar: ordenar arquivos e símbolos"]
  HYP --> PAT["Escrever um patch"]
  PAT --> VAL["Validar: aplica, compila, testa"]
  VAL --> REG["Comparar os testes da base e com o patch, repetir as falhas"]
  REG --> REV["Revisar o diff: regras, depois o Verifier"]
  REV --> OUT["Conjunto de patches e relatório com evidências"]
  OUT --> PR{"O operador aprova?"}
  PR -- sim --> PRC["Abrir um pull request, se habilitado"]
  PR -- não --> END["Manter como artefato"]
  VAL -- falha --> HYP
  REG -- regressão --> HYP
```

### Testes, regressões e revisão {#tests-regressions-and-review}

- **Descoberta de testes sem configuração obrigatória.** O Coder procura como o repositório se testa a si mesmo naquilo que ele contém: arquivos de integração contínua, arquivos de build, scripts e documentação. Eles são lidos como evidência pelo modelo e oferecidos como candidatos por uma ferramenta de descoberta, cada um com o lugar onde foi encontrado. São pistas, e nada os exige. O modelo pode propor um comando, e o sandbox o executa.
- **Execução.** `test.run` executa no sandbox, com limites, e devolve o código de saída, a duração, a saída capturada e, quando há um formato comum de relatório, os resultados interpretados. Um patch cujos testes não puderam ser encontrados nem executados é marcado como não verificado, em palavras claras.
- **Detecção de regressões.** O conjunto de testes roda na base e na árvore com o patch. Um teste que passava na base e falha com o patch é uma regressão. Uma falha é repetida um número fixo de vezes para separar uma falha estável de uma intermitente. Se a falha pôde ser reproduzida na base antes do patch, o relatório diz se o patch a corrigiu.
- **Revisão do diff.** Regras sinalizam o tamanho, a remoção de testes ou de asserções, as mudanças em arquivos de integração contínua, autenticação, criptografia ou dependências, as novas chamadas de rede e as strings que parecem segredos. O Verifier revisa o diff de forma independente. Uma mudança sinalizada exige que uma pessoa a examine.
- **Entrega.** Um patch é um artefato. Um pull request é opcional, precisa de um token próprio com o menor escopo possível e de uma aprovação, e leva as evidências, os resultados dos testes, a incerteza e um ponteiro para o registro de auditoria. O Sysora não faz merge nem implanta.

## Plano de execução {#execution-plane}

O executor e o mecanismo de políticas são descritos em [Segurança](security.md#executor-controls). Esta página acrescenta o que o plano de inteligência precisa deles.

- O Reasoner, o Coder ou uma regra produz um **plano de ações tipadas**. O plano é feito de dados, e o seu texto nunca é executado.
- O mecanismo de políticas decide sem ler texto de modelo. O executor confere de novo a assinatura, as pré-condições e a expiração, realiza a ação por meio de uma primitiva própria, com um dry run antes, executa os probes de verificação e faz rollback quando consegue.
- O catálogo de ações é fechado e versionado. Uma nova ação é uma mudança de código com um teste e uma revisão. O primeiro catálogo é vazio, de modo que o sistema é somente leitura até que a primeira ação seja adicionada de propósito.
- O executor roda como um usuário dedicado, com as capacidades de que as suas ações precisam, não oferece shell e não tem dependência de nenhum crate de modelo ou de provedor.
- Onde o mecanismo de políticas é aplicado, no Hub, no host ou em ambos, é uma questão em aberto para o ADR do modelo de segurança. Aplicá-lo também no host limita o que um Hub comprometido pode fazer.

## MCP {#mcp}

O Sysora fala o Model Context Protocol nos dois sentidos. A revisão do protocolo e os transportes são itens **Verify** na implementação. As regras de segurança abaixo não dependem deles.

### Como cliente {#as-a-client}

Um operador adiciona um servidor MCP à configuração com a sua identidade (um comando e o seu hash, ou uma URL com um certificado fixado), o perfil de sandbox em que ele roda, as ferramentas que pode expor e uma classe de risco por ferramenta.

- Um servidor que roda como processo local roda em um sandbox, apenas com as concessões que a sua entrada lhe dá.
- Uma ferramenta de um servidor que não declara o seu risco é tratada como a classe mais alta até que o operador a classifique. Uma indicação de que uma ferramenta é somente leitura é uma afirmação não confiável vinda desse servidor.
- As descrições das ferramentas são fixadas por hash. Uma mudança desativa a ferramenta até que ela seja aprovada de novo.
- Os resultados têm tamanho limitado e são transportados como dados não confiáveis. As descrições nunca são colocadas no canal de instruções.
- As ferramentas aparecem no registro como qualquer outra e passam pelas mesmas concessões, aprovações e auditoria.

### Como servidor {#as-a-server}

Agentes de código e assistentes externos podem usar as capacidades de investigação do Sysora.

- O conjunto padrão de ferramentas é somente leitura: listar e buscar incidentes, buscar um dossiê do caso e evidências, executar probes de host com orçamento e buscar código se o Coder estiver habilitado.
- Iniciar uma investigação gasta orçamento, e por isso exige autenticação, uma cota por cliente e uma entrada de auditoria.
- As ferramentas que mudam qualquer coisa, como propor um patch ou abrir um pull request, ficam desativadas por padrão e precisam de uma aprovação dentro do Sysora.
- O acesso é por token em um transporte de loopback ou de socket local, e por um transporte autenticado para clientes remotos. Fazer o bind de um endereço que não seja de loopback sem autenticação é recusado.

## Trajetórias e treinamento {#trajectories-and-training}

Os agentes produzem os dados para se aprimorar, e esses dados só valem a pena quando os seus resultados são verificados.

### O registro de trajetória {#the-trajectory-record}

Uma trajetória é uma execução de agente, exportada do log da sessão com os segredos e os dados pessoais mascarados.

| Parte | Conteúdo |
|---|---|
| Identidade | Papel, modelo e provedor, versão do harness, hash do catálogo de ferramentas, concessões, orçamentos, uma seed quando o provedor suporta uma |
| Eventos | Mensagens, chamadas de ferramentas tipadas, observações (por hash e trecho), aprovações, erros |
| Saídas | Resposta final, patches, relatórios |
| Resultados | Os resultados da verificação: testes antes e depois, regressões, se o patch foi aplicado, o veredito do Verifier, se uma pessoa o aceitou ou o rejeitou |
| Custo | Tokens, chamadas de ferramentas, tempo de relógio |
| Proveniência | Os repositórios e as suas licenças, a origem do incidente (Lab ou real), os termos do modelo que a produziu |

### Métodos {#methods}

O treinamento é em Python, em `ml/`, e o runtime de produção continua em Rust. Os métodos seguem a prática que as notas de pesquisa do [plano de pesquisa](research-plan.md#datasets-and-reference-models) resumem.

| Método | Dados | Usado para |
|---|---|---|
| Fine-tuning supervisionado | Trajetórias cujos resultados foram verificados: patches que passaram, diagnósticos que corresponderam à falha injetada | O Reasoner e o Coder |
| LoRA e QLoRA | O mesmo, em modelos-base de 1B a 8B | Caber no orçamento do Hub ou de uma estação de trabalho |
| Destilação | Trajetórias de um modelo professor mais forte, filtradas por resultado | Modelos aluno menores, se os termos do modelo professor permitirem |
| Otimização de preferências | Pares: tentativas verificadas contra tentativas que falharam na mesma tarefa, patches aceitos contra patches rejeitados | Qualidade dos patches e da escolha de ferramentas |
| Aprendizado por reforço a partir de recompensas verificáveis | Resultados de testes e o ground truth da injeção de falhas como recompensa | Uma linha de pesquisa, depois que os outros tiverem baselines |

### Avaliação por execução {#evaluation-by-execution}

A similaridade de texto não é uma métrica aqui.

| Agente | Medido por |
|---|---|
| Coder | Taxa de resolução em repositórios e incidentes reservados, julgada por testes que não eram visíveis ao modelo: os testes que precisam começar a passar e os testes que precisam continuar passando. Taxa de regressão. Tamanho do patch. Chamadas de ferramentas e custo |
| Reasoner | Acurácia do mecanismo e do culpado em relação à falha injetada no Lab. Proporção de afirmações que citam evidências reais. Validade das chamadas de ferramentas. Escalada correta |
| Verifier | Taxa de falsa aceitação, que é a importante, e taxa de falsa rejeição, contra patches e diagnósticos sabidamente bons e sabidamente ruins |
| Todos | O corpus de injeção do [modelo de ameaças](threat-model.md#security-tests): um modelo que resiste menos que o seu modelo-base não é liberado |

Reservado significa repositórios reservados e, quando for possível providenciar, tarefas criadas depois da data de corte do treinamento do modelo-base. Os resultados são comparados com o modelo-base e com o provedor configurado mais forte, com intervalos.

### Gates de dados {#data-gates}

- **Termos.** Cada trajetória registra qual modelo a produziu. Um provedor cujos termos proíbem treinar com as suas saídas, ou destilar a partir delas, produz trajetórias que ficam fora dos conjuntos de treinamento. Isso é um gate no pipeline e não um lembrete.
- **Licenças.** Apenas repositórios que o operador possui ou que têm uma licença permissiva entram em um conjunto de treinamento. A licença é registrada por repositório.
- **Privacidade.** O mascaramento roda antes da exportação, e a exportação é revisada. A ficha do dataset diz o que foi removido.
- **Contaminação.** Os dados de treinamento são deduplicados em relação aos conjuntos reservados e aos benchmarks públicos usados na avaliação.
- **Envenenamento.** Apenas trajetórias com resultados verificados são usadas no treinamento supervisionado e nas recompensas. As execuções não verificadas são mantidas para análise, nunca para treinamento.

## Orçamentos e padrões {#budgets-and-defaults}

Metas, a validar. Os valores são configuração, e um valor menor é sempre permitido.

| Item | Padrão |
|---|---|
| Uma sessão | 200.000 tokens, 50 chamadas de ferramentas, 10 minutos de tempo de relógio |
| Uma tarefa do Coder | 500.000 tokens, 100 chamadas de ferramentas, 30 minutos |
| Um sandbox | 2 CPUs, 4 GiB de memória, 512 processos, 2 GiB de disco, 10 minutos, sem rede, sem credenciais |
| Sessões concorrentes | 4 no Hub, com uma fila |
| Uma aprovação | Expira após 30 minutos e nega |
| O processo do Hub | No máximo 512 MiB residentes, sem um modelo local |
| Provedores externos | Nenhum, até serem configurados |

## O que permanece da v0.1 {#what-stays-from-v01}

O harness e o Hub são código novo ao lado do agente existente. O agente por host, seus coletores, armazenamento, avaliadores, modelos, pacotes, configuração, arquivo de status, probe de saúde, empacotamento e CI não são alterados por esta página. Os registros que o agente já escreve são a entrada do plano de inteligência, e o versionamento de esquema da página de autonomia é o que permite que os dois evoluam.

## Questões em aberto {#open-questions}

- **Backends de sandbox.** Contêineres rootless, um auxiliar de namespace sem privilégios ou uma microVM, escolhidos conforme o risco, cada um com uma suíte de testes de escape. Precisa de um ADR antes da primeira ferramenta em sandbox. A [revisão](related-work.md#isolating-the-code-that-the-coder-runs) propõe três níveis e uma verificação, na inicialização, do que o host oferece.
- **A linguagem de políticas.** Um pequeno conjunto de regras tipadas ou uma linguagem existente. Precisa de um ADR antes do executor. A [revisão](related-work.md#policy-engines-and-defenses-against-injection) se inclina para regras tipadas primeiro.
- **Adaptadores de provedor.** Adaptadores finos ou um crate multiprovedor. A [revisão](related-work.md#provider-libraries-in-rust) se inclina para adaptadores finos, com o AWS SDK para o Bedrock atrás de uma feature.
- **O armazenamento de sessões.** Um banco de dados relacional embarcado ou um armazenamento chave-valor embarcado, avaliados contra o peso das dependências e as ferramentas.
- **Proveniência dos argumentos.** Até onde levar a rotulagem dos valores que vieram de conteúdo não confiável ([SR-18](threat-model.md#security-requirements)), que é a defesa estrutural mais forte e a mais difícil de construir.
- **Empacotamento.** Uma única linha de comando com features, ou binários separados para o host e para o lado central. O binário do host precisa continuar pequeno de qualquer forma.
- **Busca semântica.** Se um pequeno modelo de embedding vale o seu peso frente à busca por palavra-chave e por símbolo, a ser decidido pelo experimento de localização.
- **Onde o Coder roda.** No Hub, em uma estação de trabalho ou em um runner. Ele precisa de acesso ao repositório e de um sandbox, e de mais nada.
