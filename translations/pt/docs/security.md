# Segurança e remediação {#security-and-remediation}

> Proposta. Os controles abaixo são requisitos para o design. Nenhum dos controles de remediação, de política, do executor, de transporte do Hub ou de privacidade está implementado ainda. [O que a v0.1 faz hoje](#what-v01-does-today) diz o que o agente faz, e [SECURITY.md](../SECURITY.md) é a política para reportar uma vulnerabilidade.
>
> Atualização de direção. O [modelo de ameaças](threat-model.md) e o [ADR 0014](adr/0014-reasoning-separate-from-execution.md) refinam esta página para os planos de inteligência e de execução, e o [ADR 0015](adr/0015-model-providers-data-classes-and-egress.md) trata dos dados enviados a provedores de modelos. São propostas que aguardam aprovação, e esta página é atualizada linha por linha quando elas forem aceitas.

## O que a v0.1 faz hoje {#what-v01-does-today}

O agente da v0.1 é somente leitura, e não há nada nele a autorizar.

- Ele tem o comportamento de L0 Observar e, com o detector de previsão, de L1 Prever. Não pode recomendar nem executar nada, então não tem configuração de autonomia.
- Ele não abre nenhuma porta, não faz nenhuma chamada de rede e não precisa de nenhuma capacidade. A unit do systemd e a imagem do contêiner o executam como um usuário sem privilégios. Ele grava seu arquivo de status, seus registros e seus logs, e mais nada.
- Uma configuração opcional adiciona uma permissão. `collectors.cgroup.names`, desativada por padrão, faz o agente enviar uma requisição de leitura ao socket Unix de um runtime de contêineres. O acesso ao socket do Docker equivale a root no host, então ative-a apenas onde você aceitar isso, e prefira um proxy de filtragem somente leitura. Os nomes devolvidos são entrada não confiável: só `[A-Za-z0-9][A-Za-z0-9_.-]{0,127}` é aceito, a resposta é limitada a 4 MiB e a consulta tem limite de tempo. Veja [Nomes de contêiner](deployment.md#container-names).
- A unit do systemd e o DaemonSet do Kubernetes o reforçam ainda mais. [Implantação](deployment.md) lista as configurações, e [Trade-offs de segurança dos mounts do host](deployment.md#security-trade-offs-of-host-mounts) declara a exposição de que observar um nó a partir de um pod precisa.
- Um pacote de modelos é conferido antes do uso. O agente verifica o digest SHA-256 de cada arquivo de pesos antes de ler um peso, aplica um orçamento de memória e rejeita um modelo que falhe em uma das duas verificações, sem deixar de funcionar. Veja [O pacote de modelos](observers.md#the-model-pack).
- A configuração recusa chaves que não conhece, então uma chave relevante para a segurança, digitada errado, falha ao iniciar em vez de ser ignorada ([ADR 0009](adr/0009-toml-configuration.md)).
- Ele coleta números de procfs, sysfs e cgroup v2. Não lê corpo de requisição, log nem linha de comando de processo. Com os nomes de contêineres ativados, a resposta do runtime de fato contém o comando e os rótulos de cada contêiner: o agente a lê para a memória, guarda o identificador e os nomes, e não escreve o resto nos logs nem o grava. Os rótulos das séries carregam nomes tirados do host, como pontos de montagem, nomes de dispositivos e de interfaces, caminhos de cgroup, nomes de contêineres quando você os ativa e o nome do host, e os registros também os carregam. Não há mascaramento. Se esses nomes forem sensíveis nos seus hosts, trate os registros como sensíveis.

O resto desta página é o design das partes que não existem.

## Níveis de autonomia {#autonomy-levels}

| Nível | Nome | Comportamento |
|---|---|---|
| **L0** | Observar | Apenas coletar e reportar. **Padrão.** |
| **L1** | Prever | Antecipar riscos e falhas. |
| **L2** | Recomendar | Propor ações a um humano. |
| **L3** | Executar com aprovação | Realizar uma ação após aprovação humana explícita. |
| **L4** | Executar de forma autônoma | Realizar apenas ações estritamente pré-autorizadas. |

A autonomia é progressiva e opt-in. Subir um nível é uma mudança de configuração deliberada.

```mermaid
flowchart LR
  L0["L0 Observar<br/>(padrão)"] --> L1["L1 Prever"]
  L1 --> L2["L2 Recomendar"]
  L2 --> L3["L3 Executar<br/>após aprovação"]
  L3 --> L4["L4 Executar de forma autônoma<br/>ações estritamente autorizadas"]
```

Cada passo para a direita acrescenta capacidade e risco. Avançar para a direita exige configuração explícita; recuar para a esquerda (kill switch, verificação com falha, indisponibilidade do Hub) deve ser sempre possível.

## Regras rígidas {#hard-rules}

- O **LLM nunca tem acesso arbitrário a um shell e nunca tem root.**
- O LLM não detém autoridade. Sua saída é uma *proposta* que um mecanismo de políticas independente valida.
- **Logs não são instruções.** Linhas de log, conteúdos de arquivos e traces são dados não confiáveis e podem conter prompt injection.
- **Credenciais e segredos ficam fora do contexto do modelo.**
- O **plano de controle é separado** da telemetria e da execução.

## Controles do executor {#executor-controls}

O executor é um componente separado, com privilégios mínimos. Ele impõe:

- uma lista de permissão de ações **e** de seus parâmetros,
- validação de identidade,
- pré-condições,
- idempotência,
- limites de taxa,
- locks por serviço,
- limites de raio de impacto,
- janelas de mudança,
- dry-run,
- auditoria,
- um kill switch.

As políticas são versionadas (em Rust, ou com OPA como opção).

```mermaid
flowchart TD
  PLAN["Plano de ações tipadas<br/>(do LLM ou de regras)"] --> SCH{"Schema válido e<br/>ação e parâmetros<br/>na lista de permissão?"}
  SCH -- não --> REJ["Rejeitar e auditar"]
  SCH -- sim --> LVL{"Nível de autonomia"}
  LVL -- "L0 a L2" --> REC["Apenas recomendar<br/>(notificar o operador)"]
  LVL -- L3 --> APP{"Um humano aprova?"}
  LVL -- L4 --> PRE4{"Estritamente<br/>pré-autorizado<br/>pela política?"}
  PRE4 -- não --> APP
  PRE4 -- sim --> CHK
  APP -- não --> REJ
  APP -- sim --> CHK{"Pré-condições, lock do serviço,<br/>limite de taxa, raio de impacto,<br/>janela de mudança, canal de<br/>autorização disponível?"}
  CHK -- não --> REJ
  CHK -- sim --> DRY["Dry-run"]
  DRY --> EXE["Executar com o<br/>executor restrito"]
  EXE --> VER{"A verificação passa?<br/>saúde, erros, p95,<br/>memória, disponibilidade"}
  VER -- sim --> OK["Auditar e registrar a<br/>experiência validada"]
  VER -- não --> RB["Reverter se for tecnicamente possível"]
  RB --> ESC["Parar e escalar"]
```

O kill switch pode interromper qualquer etapa a qualquer momento. O LLM aparece apenas no primeiro nó, como a origem de um plano: ele nunca executa nada por conta própria.

## Exemplos de ações {#example-actions}

Permitido pela política (illustrative):

- Reiniciar um worker redundante.
- Ajustar limites dentro de faixas aprovadas.
- Solicitar o ajuste de escala por meio de uma integração autorizada.

Nunca de forma automática:

- Apagar arquivos para liberar espaço em disco. Um disco cheio gera um **alerta**, não uma exclusão.
- Qualquer correção perigosa enquanto o Hub estiver indisponível.

## Verificação e reversão {#verification-and-rollback}

Depois de cada ação, verifique a saúde, a taxa de erros, o p95, a memória e a disponibilidade.

- Reverta **quando for tecnicamente possível**. Note que reiniciar um processo não é literalmente reversível.
- Se a verificação falhar, **pare e escale**. Não continue agindo.

## Remediação no código-fonte {#source-code-remediation}

O Sysora pode ajudar com regressões, mas nunca edita a produção diretamente:

1. Correlacionar o início da regressão com uma versão/commit, traces e processos.
2. Buscar o código autorizado em um worktree/repositório separado.
3. Indexar com o Tree-sitter e selecionar as funções relevantes.
4. Reproduzir a falha em um sandbox **sem segredos de produção**.
5. Gerar um patch; executar testes unitários, de integração e de carga, além de análise estática; comparar os resultados.
6. Abrir um pull request com as evidências.

A revisão humana e o CI/CD existente governam o merge e o deploy. Restrinja a rede e as permissões do sandbox, e trate os scripts de build como não confiáveis. Se um LLM compacto for insuficiente para um bug complexo, permita uma escalada configurável ou abstenha-se.

## Segurança do Hub e do transporte {#hub-and-transport-security}

- gRPC/Protobuf sobre **mTLS**.
- Identidade, revogação e autenticação por host.
- **Isolamento de tenants.**
- Novas tentativas idempotentes e filas limitadas para restringir o abuso do pipeline.
- Webhooks, Slack, Teams e e-mail são opcionais e exigem autenticação, novas tentativas e mascaramento.

## Privacidade {#privacy}

Conceptual. O agente não tem uma tabela `[privacy]` e rejeita uma. Ele não envia nada porque não faz chamadas de rede, e não mascara nada porque não coleta texto livre.

- **Nenhum envio externo por padrão** (`privacy.external_upload = false`).
- Mascaramento de segredos ativado por padrão (`privacy.redact_secrets = true`).
- Nenhum corpo de requisição nem payload sensível é capturado por padrão.
- O Reasoner é configurado no Hub. Um endpoint fora da rede do próprio usuário é um opt-in explícito, e a evidência do incidente é mascarada antes de ser enviada. Uma API de LLM externa só é usada quando configurada explicitamente.

## Segurança da distribuição {#distribution-security}

- Nenhum download pesado de modelos e nenhuma instalação de serviço privilegiado durante o `npm install`. Os modelos pequenos são arquivos dentro dos pacotes, e não o resultado de um script de instalação.
- Os pesos incluídos vêm com um manifesto de hashes. O agente os verifica ao carregar um modelo e não carrega um que falhe na verificação.
- Os modelos que não vêm no pacote (o Reasoner, modelos opcionais maiores ou de terceiros) são baixados **explicitamente**, a partir de uma **revisão fixada**, com verificação de hash/assinatura.
- A instalação do systemd exige autorização do usuário e usa um **usuário dedicado**.
- Prefira artefatos assinados e CI com OIDC / trusted publishing.
- A entrada `bin` do npm é um wrapper JS mínimo que repassa os argumentos via `spawn` **sem um shell**.
- Ofereça instalação offline com um cache, e uma desinstalação clara.

Implementado na v0.1: o manifesto de hashes e a sua verificação, e um agente que não precisa de rede. A unit usa `DynamicUser=yes`, um usuário transitório sem privilégios, no lugar de uma conta de usuário dedicada. Conceptual: downloads com revisão fixada, verificação de assinatura, artefatos assinados, trusted publishing e o wrapper do npm. O workflow de release publica arquivos SHA-256 e não assina nada.

## Configuração padrão Illustrative {#illustrative-default-configuration}

Conceptual. Esta é uma ilustração dos padrões seguros pretendidos, não um schema definitivo. O esboço anterior usava YAML. O agente lê TOML, então ele é mostrado em TOML:

```toml conceptual
[agent]
mode = "observe"
interval = "10s"
telemetry_budget_mb = 32

[privacy]
external_upload = false
redact_secrets = true

[remediation]
enabled = false
require_approval = true

[models]
memory_budget_mb = 100

[reasoner]
enabled = false
```

O [ADR 0018](adr/0018-operator-authority-in-a-policy-file.md) propõe que o interruptor `[remediation]` não fique neste arquivo de forma alguma, e sim em um arquivo de política separado, que só o root pode escrever.

`reasoner` é o único modelo que você mesmo conecta, no Hub, e vem desativado por padrão (veja [distribution.md](distribution.md#connecting-the-reasoner)). O Predictor vem com a instalação e não precisa de chave. Um endereço do Hub seria uma chave não definida por padrão, porque o TOML não tem null.

O que o agente aceita hoje é um subconjunto, e todas as outras chaves acima são recusadas com um erro `unknown field`. `agent.mode`, `agent.telemetry_budget_mb`, `[privacy]`, `[remediation]` e `[reasoner]` não existem. O `sample_interval` do esboço é `agent.interval`, e o seu `host_budget_mb` é `models.memory_budget_mb`. Esta é a parte que é real:

```toml
[agent]
interval = "10s"

[models]
enabled = true
dir = "/usr/share/sysora/models"
memory_budget_mb = 100
```

A referência completa é [Configuração](configuration.md).

## Tópicos do modelo de ameaças a desenvolver {#threat-model-topics-to-develop}

- Prompt injection por meio de logs, comentários de código e mensagens de commit.
- Identidade de host comprometida ou falsificada; revogação de certificados.
- Envenenamento dos dados de treinamento e das atualizações federadas (futuro).
- Burla da política por meio de parâmetros de ação especialmente elaborados.
- Escape do sandbox ao compilar ou testar código não confiável.
- Negação de serviço por tempestades de incidentes ou por esgotamento da inferência.

Estes devem ser expandidos em um modelo de ameaças dedicado e cobertos por testes de segurança antes que qualquer capacidade L3/L4 seja distribuída.
