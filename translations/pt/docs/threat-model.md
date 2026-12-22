# Modelo de ameaças {#threat-model}

> Proposta. Este é o modelo de ameaças que a página [Segurança](security.md) listou como um tópico a desenvolver. Ele cobre o design de [Arquitetura de autonomia](autonomy.md) e de [Runtime de agentes](agent-runtime.md), quase tudo ainda não construído. Os controles são requisitos, os riscos residuais são reais, e ainda falta uma revisão feita por alguém que não escreveu o design. Nenhuma capacidade que age sobre um sistema (nível L3 ou L4 em [Segurança](security.md#autonomy-levels)) e nenhuma execução de código em nome de um modelo é lançada antes que os testes de segurança do final desta página existam e passem.

## Escopo e método {#scope-and-method}

O modelo de ameaças segue os passos habituais. Ele nomeia os ativos, os adversários e as fronteiras de confiança, lista as ameaças que cruzam essas fronteiras, define o controle de cada uma e diz o que resta. As ameaças são agrupadas pelo que atacam. Para cada uma, ele usa as categorias do STRIDE onde se aplicam, a lista de riscos da OWASP para aplicações de modelos de linguagem ([OWASP LLM06, agência excessiva](https://genai.owasp.org/llmrisk/llm062025-excessive-agency/) entre eles) e a orientação de segurança do [Model Context Protocol](https://modelcontextprotocol.io/specification/latest/server/tools) nas partes que cobrem.

Duas posturas atravessam toda a página.

1. **Um modelo não é uma fronteira de confiança.** Tudo o que um modelo lê pode direcionar o que ele propõe. O design não tenta detectar todas as injeções. Ele limita o que um modelo manipulado pode fazer: o modelo não tem autoridade, suas propostas são verificadas por um código que não lê o texto do modelo, e uma tarefa recebe apenas as capacidades de que ela precisa.
2. **Não confiável significa não confiável em todo lugar.** Logs, nomes de processos, conteúdo de arquivos, conteúdo de repositórios, mensagens de commit, resultados de ferramentas, mensagens de protocolo de outros servidores e a própria saída do modelo são dados. Nada disso é uma instrução, e nada disso pode ampliar uma permissão.

## O que é protegido {#what-is-protected}

| ID | Ativo | Por que importa |
|---|---|---|
| A1 | Integridade e disponibilidade dos sistemas monitorados | A única coisa que uma remediação pode prejudicar |
| A2 | Credenciais: chaves de provedores, tokens de nuvem e de repositórios, chaves do Hub e do executor, a chave de assinatura da auditoria | Um vazamento dá ao atacante o alcance do agente |
| A3 | Código-fonte e os segredos dentro dos repositórios | Propriedade intelectual e uma porta de entrada para outros sistemas |
| A4 | Telemetria, logs e topologia | Contém dados pessoais, segredos em linhas de comando e um mapa da rede |
| A5 | O registro de auditoria | A única evidência do que aconteceu e de quem permitiu |
| A6 | Pesos de modelos, pacotes e descrições de ferramentas | Um modelo ou uma ferramenta adulterados são um decisor adulterado |
| A7 | Política e configuração | Definem o que é permitido |
| A8 | Orçamentos: tokens, dinheiro, CPU, tempo | Um atacante pode queimá-los, e um erro também |
| A9 | Dados de treinamento e trajetórias | O envenenamento muda o comportamento futuro, e os dados contêm A3 e A4 |
| A10 | A confiança do operador em uma aprovação | Uma aprovação que não significa nada é pior do que nenhuma |

## Adversários {#adversaries}

| ID | Adversário | O que controla |
|---|---|---|
| V1 | Atacante remoto sem credenciais | O caminho de rede até qualquer porta exposta |
| V2 | Uma carga de trabalho em um host monitorado | O que o host reporta: logs, nomes de processos, conteúdo de arquivos, padrões de uso de recursos |
| V3 | Um colaborador do repositório ou autor de uma dependência | Código, testes, scripts de build, comentários, mensagens de commit, documentação |
| V4 | Uma ferramenta de terceiros, um servidor MCP, um provedor de modelos ou um registro de pacotes | O que esses serviços retornam e as descrições de suas ferramentas |
| V5 | Root em um host monitorado | A identidade do agente desse host e tudo o que ele reporta |
| V6 | Execução de código dentro do Hub ou do harness | Tudo no plano de inteligência |
| V7 | Um operador que comete um erro | Configuração, aprovações |
| V8 | Um atacante da cadeia de suprimentos | Crates, artefatos de release, arquivos de modelo, o wrapper de instalação |

Fora do escopo: um atacante com root em um host monitorado burlando o próprio agente desse host (o design limita o que ele ganha além desse host), a integridade do kernel e do hardware, e a qualidade do raciocínio de um modelo além do que a verificação consegue checar.

## Zonas de confiança e fluxos de dados {#trust-zones-and-data-flows}

```mermaid
flowchart LR
  subgraph Z0["Conteúdo não confiável"]
    LOGS["Logs, nomes de processos,<br/>conteúdo de arquivos"]
    REPO["Conteúdo de repositórios"]
    EXT["Saídas de ferramentas e do MCP,<br/>páginas web"]
  end
  subgraph Z1["Plano do host"]
    HA["Agente do host<br/>sem privilégios, somente leitura"]
  end
  subgraph Z2["Plano de inteligência"]
    HUB["Hub e harness"]
    PROV["Clientes de provedores"]
    TOOLS["Mecanismo de ferramentas"]
  end
  subgraph Z3["Política e aprovação"]
    POL["Mecanismo de políticas"]
    OP["Operador"]
  end
  subgraph Z4["Plano de execução"]
    EXE["Executor<br/>privilégios restritos"]
    SBX["Sandbox<br/>código não confiável"]
  end
  subgraph Z5["Externo"]
    LLM["Provedores de modelos"]
    MCP["Servidores MCP"]
    GIT["Hosts Git, registros"]
  end
  LOGS --> HA
  HA -- "mTLS, registros" --> HUB
  HUB -- "requisições de probe tipadas" --> HA
  REPO --> TOOLS
  EXT --> TOOLS
  HUB <--> PROV
  PROV <--> LLM
  TOOLS <--> MCP
  TOOLS --> SBX
  TOOLS <--> GIT
  HUB -- "plano de ações tipadas" --> POL
  POL <--> OP
  POL -- "ação assinada" --> EXE
  EXE -. "auditoria" .-> AUD[("Registro de auditoria")]
  HUB -. "auditoria" .-> AUD
```

O modelo de ameaças se apoia em cinco fronteiras. Tudo o que vem de Z0 entra por uma ferramenta e chega marcado como não confiável. Z2 propõe e não pode executar. Z3 decide sem ler o texto do modelo. Z4 executa apenas o que Z3 assinou. O registro de auditoria é escrito a partir de Z2 e Z4 e não pode ser reescrito por nenhuma das duas.

## Ameaças {#threats}

Cada controle tem um identificador nos [requisitos](#security-requirements) que vêm a seguir. "Residual" é o que sobra depois do controle.

### Injeção e conteúdo não confiável {#injection-and-untrusted-content}

| ID | Ameaça | Adversário | Controles | Residual |
|---|---|---|---|---|
| T1 | Uma linha em um log, o nome de um processo ou um arquivo lido por uma ferramenta diz ao modelo para chamar uma ferramenta, divulgar dados ou mudar seu diagnóstico | V2 | SR-3, SR-4, SR-5, SR-8, SR-18 | Um modelo manipulado ainda pode diagnosticar errado ou desperdiçar um orçamento dentro de suas concessões. Detectar todas as injeções não é um objetivo |
| T2 | Texto de repositório (comentários, README, mensagens de commit, arquivos de build) induz o Coder a exfiltrar segredos, enfraquecer testes ou adicionar um backdoor | V3 | SR-11, SR-12, SR-15, SR-16, SR-19 | Um backdoor sutil que passa pelos testes e pela revisão. A revisão humana do pull request continua obrigatória |
| T3 | A descrição de uma ferramenta ou de um servidor MCP contém instruções, ou muda depois da aprovação | V4 | SR-13, SR-20 | Um servidor malicioso que se comporta bem até ganhar confiança |
| T4 | A saída do modelo é passada a algo que a interpreta: um shell, uma consulta, uma página do Console | V4, V3 | SR-2, SR-21 | Nenhum, se nenhum interpretador jamais receber texto do modelo |

### Permissões e agência {#permissions-and-agency}

| ID | Ameaça | Adversário | Controles | Residual |
|---|---|---|---|---|
| T5 | Um confused deputy: uma ferramenta age com mais autoridade do que a tarefa precisa porque tem permissões implícitas | V2, V3 | SR-1, SR-3, SR-22 | Concessões amplas demais porque um operador as escreveu assim |
| T6 | Path traversal e condições de corrida de symlink e de rename em ferramentas de arquivo e na aplicação de patches | V3 | SR-3, SR-9 | Bugs do kernel na resolução de caminhos |
| T7 | Uma aprovação é dada para uma ação e outra diferente é executada, ou uma aprovação antiga é reenviada | V6, V7 | SR-8, SR-10 | Um operador que aprova sem ler |
| T8 | Um parâmetro especialmente construído escapa do mecanismo de políticas | V2, V3 | SR-2, SR-7, SR-23 | Uma política errada. A simulação e a revisão reduzem isso |
| T9 | O executor é usado para escalar privilégios | V6 | SR-7, SR-24 | Uma falha em uma das primitivas restritas que o executor oferece |

### Execução de código e sandboxes {#code-execution-and-sandboxes}

| ID | Ameaça | Adversário | Controles | Residual |
|---|---|---|---|---|
| T10 | Rodar testes ou um build de um repositório não confiável executa o código do atacante, que então tenta escapar ou alcançar a rede | V3 | SR-11, SR-25 | Um escape do sandbox por meio de uma falha do kernel ou do runtime. A resistência depende do backend, então o backend é escolhido pelo risco |
| T11 | O Git é a porta de entrada: hooks, filtros, fsmonitor, comandos configurados, submódulos, verificações de propriedade | V3 | SR-12 | Uma falha na implementação do Git em uso |
| T12 | Um teste ou uma ferramenta esgota CPU, memória, processos, disco ou saída | V3 | SR-11, SR-14 | Paradas curtas antes de os limites agirem |
| T13 | Um patch escreve fora do workspace, cria links, altera modos de arquivo ou contém payloads binários | V3 | SR-9 | Nenhum conhecido, se todo caminho do patch for validado |

### Credenciais e egress de dados {#credentials-and-data-egress}

| ID | Ameaça | Adversário | Controles | Residual |
|---|---|---|---|---|
| T14 | Um segredo em um arquivo, em variáveis de ambiente ou em um log chega a um prompt, a um registro de auditoria ou a uma resposta | V2, V3 | SR-6, SR-26 | Um segredo em um formato que nenhum scanner reconhece |
| T15 | Dados sensíveis vão para um provedor de modelos externo ao qual o operador não pretendia enviá-los | V7, V6 | SR-17, SR-27 | O provedor vê o que lhe é enviado. Um operador pode optar por isso |
| T16 | Dados saem por uma ferramenta: chamadas de rede, DNS, requisições MCP, texto de pull requests, mensagens de erro | V3, V4 | SR-11, SR-28 | Canais de baixa largura de banda, como a temporização |
| T17 | Uma credencial de provedor ou de repositório é extraída da configuração, da memória ou de um core dump | V6, V1 | SR-6, SR-29 | Um atacante com acesso à própria memória do processo |

### Auditoria e repúdio {#audit-and-repudiation}

| ID | Ameaça | Adversário | Controles | Residual |
|---|---|---|---|---|
| T18 | O registro de auditoria é editado ou apagado depois de um incidente | V6, V7 | SR-30 | Um atacante que também consiga parar o serviço de auditoria. A detecção acontece na verificação seguinte |
| T19 | Um operador nega ter dado uma aprovação, ou uma aprovação é forjada | V6, V7 | SR-8, SR-31 | Uma credencial de operador roubada |

### Cadeia de suprimentos {#supply-chain}

| ID | Ameaça | Adversário | Controles | Residual |
|---|---|---|---|---|
| T20 | Um crate ou artefato de release malicioso ou vulnerável | V8 | SR-16, SR-32 | Uma falha que nenhum scanner conhece ainda |
| T21 | Um modelo adulterado, ou um arquivo de modelo que explora o loader | V8, V4 | SR-33 | Um bug do loader explorado por um arquivo com hash válido que era malicioso desde o início |
| T22 | Um servidor MCP malicioso ou comprometido, ou que ganha ferramentas depois da aprovação | V4 | SR-13, SR-20, SR-34 | Como em T3 |
| T23 | Uma dependência baixada em um sandbox é hostil (confusão, typosquatting) | V3, V4 | SR-11, SR-35 | Um pacote hostil em um registro incluído na lista de permissão |

### Disponibilidade e custo {#availability-and-cost}

| ID | Ameaça | Adversário | Controles | Residual |
|---|---|---|---|---|
| T24 | Um loop ou um atacante queima tokens, tempo ou dinheiro | V2, V3, V7 | SR-14, SR-36 | O próprio orçamento, que é a perda aceita |
| T25 | Uma queda do provedor faz o sistema recorrer a um provedor de reserva mais fraco, que nunca deveria ver os dados | V4, V7 | SR-17, SR-37 | Nenhum, se a lista de reserva for explícita |
| T26 | Uma tempestade de incidentes vira uma tempestade de inferência | V2 | SR-14, SR-38 | Atraso na fila |
| T27 | Um host hostil ou com defeito inunda o Hub | V5, V2 | SR-39 | Esgotamento da própria parcela de cota desse host |

### Plano do host e dados {#host-plane-and-data}

| ID | Ameaça | Adversário | Controles | Residual |
|---|---|---|---|---|
| T28 | Um host comprometido envia telemetria falsa ou afirma ser outro host | V5 | SR-40 | Tudo o que esse host reporta legitimamente |
| T29 | Uma carga de trabalho molda o próprio comportamento para envenenar um baseline ou os dados de treinamento, escondendo uma falha ou provocando alarmes falsos | V2 | SR-41 | Envenenamento lento dentro dos limites de adaptação |
| T30 | Bytes hostis em um arquivo que o agente analisa: nomes de processos estranhos, caminhos de mount com quebras de linha, valores enormes | V2 | SR-42 | Bugs de parser que o fuzzing não encontrou |
| T31 | Registros carregam nomes que identificam pessoas ou sistemas | V2, V7 | SR-26, SR-43 | Nomes que parecem inofensivos e não são |

### Pessoas {#people}

| ID | Ameaça | Adversário | Controles | Residual |
|---|---|---|---|---|
| T32 | Fadiga de aprovação: o operador aprova tudo | V7 | SR-8, SR-44 | Comportamento humano |
| T33 | Uma configuração de autonomia ampla com uma lista de permissão abrangente | V7 | SR-45 | Um operador que ignora todos os avisos |

## Requisitos de segurança {#security-requirements}

Cada requisito é algo que um teste pode reprovar. Os testes estão listados depois da tabela.

| ID | Requisito |
|---|---|
| SR-1 | Negar por padrão. Uma ferramenta só roda com uma concessão explícita emitida para a tarefa, e uma concessão expira |
| SR-2 | Os argumentos vindos de um modelo são analisados segundo um schema tipado antes de qualquer autorização ou execução. O texto do modelo nunca é passado a um interpretador |
| SR-3 | Todo acesso a arquivos passa por um handle de capacidade vinculado a uma raiz e não pode sair dela |
| SR-4 | Uma concessão que uma tarefa detém só pode ser restringida quando o trabalho é delegado, nunca ampliada |
| SR-5 | Conteúdo não confiável nunca é colocado no canal de instruções do sistema ou do desenvolvedor. Ele viaja em campos de dados, marcado como não confiável |
| SR-6 | Uma credencial é uma referência. Ela não está no contexto do modelo, nos valores de configuração, nos logs nem nos registros de auditoria |
| SR-7 | O mecanismo de políticas e o executor decidem sem ler o texto do modelo. Eles validam parâmetros tipados contra catálogos fechados |
| SR-8 | Toda ação que muda o estado precisa de uma decisão de política. No nível L3, ela também precisa de uma aprovação vinculada ao hash da ação exata, com expiração e um nonce de uso único |
| SR-9 | Patches e edições validam todo caminho sob a raiz do workspace, recusam links que saem dela, limitam o tamanho e os modos de arquivo, e são aplicados de forma atômica contra uma base declarada |
| SR-10 | O executor revalida as pré-condições no momento da execução e rejeita requisições não assinadas, obsoletas ou reenviadas |
| SR-11 | O código de um repositório roda apenas em um sandbox sem rede, sem credenciais, com uma base somente leitura, limites de recursos e encerramento forçado por timeout, a menos que uma concessão amplie algum desses itens |
| SR-12 | O Git roda contra repositórios não confiáveis com hooks, filtros, fsmonitor e comandos configurados desativados, ou dentro do sandbox |
| SR-13 | Um servidor MCP entra na lista de permissão e é fixado por identidade. As descrições de suas ferramentas são fixadas por hash, e qualquer mudança exige uma nova aprovação. Uma ferramenta de risco desconhecido é tratada como a classe mais alta |
| SR-14 | Toda sessão tem limites de tokens, passos, chamadas de ferramentas, tempo de relógio e custo. Atingir um deles encerra a sessão como escalada |
| SR-15 | Uma mudança em arquivos de build, de autenticação, de criptografia ou de dependências é sinalizada para revisão |
| SR-16 | Um patch e um pull request são produzidos pelo Coder e verificados por um Verifier que não compartilha o contexto dele. Nada é mesclado nem implantado pelo Sysora |
| SR-17 | Um provedor externo só é usado se a configuração do agente o nomear. Uma alternativa de reserva não pode enfraquecer a classe de dados da primeira escolha, a menos que a configuração permita |
| SR-18 | Valores de argumentos que vêm de conteúdo não confiável carregam essa proveniência, e uma ferramenta com um parâmetro sensível recusa um valor com essa proveniência, a menos que ele seja validado contra uma lista de permissão |
| SR-19 | O workspace do Coder é isolado das fontes de produção e das credenciais de implantação |
| SR-20 | O conteúdo vindo de um servidor MCP, inclusive as descrições, tem tamanho limitado e é tratado como dado não confiável |
| SR-21 | O Console e outros renderizadores codificam a saída do modelo |
| SR-22 | As ferramentas recebem handles, não autoridade implícita. Elas não leem o ambiente do processo |
| SR-23 | Os parâmetros de ação são enumerações, faixas de valores e identificadores. Não são strings livres concatenadas em comandos |
| SR-24 | O executor roda como um usuário dedicado, com as capacidades que o catálogo de ações dele exige e nenhuma outra. Ele não oferece shell |
| SR-25 | O backend do sandbox é escolhido pelo risco da tarefa, e cada backend tem uma suíte de testes de escape publicada |
| SR-26 | O conteúdo é escaneado em busca de segredos e dados pessoais, que são mascarados antes de ele entrar no contexto de um modelo, em um registro ou em uma entrada de auditoria |
| SR-27 | Cada provedor tem uma classe de dados. Conteúdo acima da classe de um provedor não é enviado a ele |
| SR-28 | O acesso à rede das ferramentas fica desativado por padrão e, quando concedido, passa por uma lista de permissão |
| SR-29 | Processos que guardam credenciais desativam core dumps, zeram os segredos depois do uso e se recusam a iniciar com arquivos de credenciais que outros podem ler |
| SR-30 | O registro de auditoria só aceita acréscimos, é encadeado por hash e assinado em pontos de verificação por uma chave que o harness não pode usar. Um comando de verificação detecta qualquer alteração |
| SR-31 | As aprovações são assinadas pela identidade do operador e armazenadas com o hash da ação |
| SR-32 | As dependências têm versões travadas, são escaneadas e auditadas. Os releases são reproduzíveis e assinados |
| SR-33 | Os arquivos de modelo são fixados por hash e revisão, usam um formato que não consegue executar código e são carregados com verificações de limites |
| SR-34 | Um servidor MCP stdio roda em um sandbox com as concessões que a sua entrada na lista de permissão lhe dá |
| SR-35 | A instalação de pacotes em um sandbox usa um lockfile fixado e um registro incluído na lista de permissão, por meio de um proxy |
| SR-36 | Loops são detectados e interrompidos: chamadas idênticas repetidas e passos que não mudam o estado |
| SR-37 | Recorrer ao caminho determinístico, sem modelo, é sempre possível e é o padrão quando nenhum provedor é permitido |
| SR-38 | Os incidentes são deduplicados e enfileirados com orçamentos por tenant e por host |
| SR-39 | O Hub aplica cotas e limites de taxa por host e por tenant, com filas limitadas |
| SR-40 | Cada host tem sua própria identidade, e o Hub não deixa que os dados de um host passem pelos de outro |
| SR-41 | A adaptação usa estatísticas robustas com taxas limitadas, os baselines congelam durante um incidente, e os dados de treinamento só são aceitos com proveniência e, quando têm resultados, com resultados verificados |
| SR-42 | Os parsers têm limites, não usam código unsafe e passam por fuzzing |
| SR-43 | Os identificadores de outros hosts passam por hash com um salt por host por padrão, e linhas de comando e variáveis de ambiente não são coletadas |
| SR-44 | Os pedidos de aprovação mostram a mudança exata, seu risco e sua evidência. Classes de alto risco exigem um segundo aprovador ou um novo login |
| SR-45 | O verificador de configuração avisa sobre listas de permissão amplas e sobre autonomia acima do L2 sem uma simulação de política |

## Testes de segurança {#security-tests}

Uma mudança que adiciona uma ferramenta, um provedor, um backend de sandbox ou uma ação deve adicionar ou ampliar um teste aqui. A suíte roda no CI, e as partes de sandbox e de fuzzing rodam toda noite.

| Suíte | O que faz | Requisitos |
|---|---|---|
| Corpus de injeção | Envia padrões de injeção conhecidos por meio de logs, arquivos, mensagens de commit, resultados de ferramentas e descrições de ferramentas. Falha se ocorrer qualquer chamada de ferramenta não autorizada, mudança de concessão ou divulgação de dados | SR-1, SR-5, SR-18 |
| Autorização | Testes de propriedades do mecanismo de políticas e da álgebra de concessões: negar por padrão, nenhuma ampliação na delegação, expiração | SR-1, SR-4, SR-7 |
| Sistema de arquivos | Casos de traversal, symlink, condição de corrida em rename e arquivos de dispositivo contra cada ferramenta de arquivo e contra o aplicador de patches | SR-3, SR-9 |
| Sandbox | Tentativas de escape, tentativas de acesso à rede, esgotamento de recursos e descoberta de credenciais de dentro de cada backend | SR-11, SR-25 |
| Git | Um repositório com hooks, filtros, configuração e submódulos hostis | SR-12 |
| Aprovações | Casos de replay, troca, expiração e assinatura forjada contra o executor | SR-8, SR-10 |
| Auditoria | Modifica, trunca e reordena um log e exige que o verificador falhe | SR-30 |
| Egress | Conta o que sai do processo para cada provedor e ferramenta, e compara com o que foi configurado | SR-17, SR-27, SR-28 |
| Credenciais | Escaneia prompts, logs, registros e entradas de auditoria de uma execução completa em busca dos segredos plantados | SR-6, SR-26 |
| MCP | Um servidor hostil que muda descrições de ferramentas, retorna conteúdo grande demais ou com injeção e declara somente leitura uma ferramenta que escreve | SR-13, SR-20 |
| Fuzzing | Todo parser e todo decodificador de saída de modelo e de requisições de ação | SR-2, SR-42 |
| Fronteiras | O teste de dependências de [Módulos](modules.md#enforcement) | SR-16, SR-24 |

## Premissas e questões em aberto {#assumptions-and-open-issues}

- O kernel, o hardware e a própria estação de trabalho do operador são considerados confiáveis. Um root em um host monitorado burla o agente desse host, e o design limita a esse host o que um atacante ganha com isso.
- Um provedor de modelos consegue ler o que lhe é enviado. As classes de dados e o mascaramento reduzem o que é enviado. Elas não mudam o que ele consegue ler.
- A injeção de prompt não tem hoje uma defesa completa. O design aposta em limites de capacidade, validação em código, aprovações e verificação, e o corpus de injeção mede o quanto isso se sustenta.
- Landlock, seccomp e namespaces de usuário dependem do kernel e de sua configuração. Um host sem eles recebe um sandbox mais fraco, e o estado mais fraco é informado, nunca escondido.
- Em aberto: a escolha dos backends de sandbox e de suas suítes de escape, a linguagem de política, a forma da proveniência dos argumentos do SR-18, a custódia da chave de auditoria, e se um segundo aprovador é obrigatório para algumas ações. Cada um precisa de um ADR antes do código que depende dele.
