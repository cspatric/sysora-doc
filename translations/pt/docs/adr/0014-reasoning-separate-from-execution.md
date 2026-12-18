# 0014. O raciocínio é separado da execução, com um mecanismo de políticas independente {#0014-reasoning-is-separate-from-execution-with-an-independent-policy-engine}

- **Status:** Proposto
- **Data:** 2026-12-11
- **Decisores:** Dono do projeto

## Contexto {#context}

O [ADR 0010](0010-principles-for-autonomous-operation.md) diz que a remediação fica fora de escopo até ter um ADR próprio, e que um modelo nunca é uma fronteira de confiança. A nova direção pede agentes que transformem o raciocínio de um modelo em ações reais, autorizadas e verificáveis: mudanças de infraestrutura e mudanças de código. Ela também exige que o raciocínio seja separado da execução privilegiada, que as ferramentas imponham permissões independentemente das instruções do modelo e que não exista um shell root irrestrito.

O risco é concreto. Logs, nomes de processos, arquivos de repositório e resultados de ferramentas são todos texto influenciado por um atacante que acaba no contexto de um modelo. Um modelo que detém autoridade pode ser manipulado para usá-la. As mitigações comuns em outras ferramentas de agentes são listas de prefixos de comando permitidos e instruções no prompt. Uma lista de prefixos não controla o que um comando permitido faz, e uma instrução é um pedido que um texto pode anular.

## Decisão {#decision}

Vamos fazer da autoridade uma propriedade de código que não lê texto de modelo.

1. **Os modelos produzem propostas tipadas.** Um Reasoner ou um Coder devolve dados: um diagnóstico, um patch ou um plano de ação que nomeia uma entrada de um catálogo fechado, com parâmetros tipados. Uma proposta não concede nada.
2. **O mecanismo de políticas decide.** Ele recebe uma requisição tipada: o solicitante, a capacidade e o escopo pedidos, o nível de autonomia, a classe de risco e o contexto. Devolve uma negação, uma permissão com uma concessão ou uma exigência de aprovação. Não interpreta texto livre de um modelo e não incorpora nenhum crate de provedor ([módulos](../modules.md#layers-and-rules), R4).
3. **As concessões carregam a autoridade.** Uma concessão é emitida para uma tarefa, lista capacidades com escopos e limites, expira e só pode ser restringida quando o trabalho é delegado. As ferramentas recebem handles de capacidade para o que a concessão permite, e nenhuma autoridade ambiente.
4. **O executor realiza as ações.** É um programa separado, com um catálogo fechado e versionado. Ele verifica uma assinatura, as pré-condições e a expiração, faz um dry run, realiza a ação por meio de uma primitiva própria, executa os probes de verificação e faz rollback quando consegue. Não oferece shell, roda como um usuário dedicado, com apenas as capacidades de que o seu catálogo precisa, e tem uma lista de dependências sem código de modelo ([módulos](../modules.md#layers-and-rules), R3).
5. **O primeiro catálogo é vazio.** O sistema é somente leitura até que uma ação seja adicionada de propósito, com um teste, uma revisão e uma política.
6. **As aprovações são vinculadas.** No nível L3, uma aprovação nomeia o hash da ação exata, expira, traz um nonce de uso único e é assinada pela identidade do operador. O padrão na expiração é negar. As classes de risco mais altas nunca oferecem "aprovar para a sessão".
7. **Mudanças de código nunca tocam o código-fonte de produção.** O Coder trabalha em um workspace isolado, em um commit indicado, sem rede e sem credenciais, e o resultado é um patch e um relatório. Aplicar um patch fora do workspace, fazer push ou abrir um pull request são ferramentas separadas, com suas próprias concessões e aprovações. O Sysora não faz merge nem implanta.
8. **Tudo é auditado.** Requisições, decisões, aprovações, concessões e execuções são gravadas em um registro encadeado por hashes, cujos checkpoints são assinados por uma chave que o harness não pode usar.

## Alternativas consideradas {#alternatives-considered}

- **Um modelo com uma ferramenta de shell e uma lista de prefixos de comando permitidos.** Rejeitado. Um prefixo não limita o que o comando faz, os argumentos carregam o efeito e a verificação lê strings produzidas pelo modelo. É o padrão que a pesquisa sobre outros produtos mostra ser frágil ([trabalhos relacionados](../related-work.md#patterns-across-the-field)).
- **Autoridade declarada no prompt de sistema.** Rejeitada. É um pedido feito ao modelo, e o modelo é justamente o que está sendo manipulado.
- **Rodar o executor dentro do processo do Hub.** Rejeitado. Isso põe código privilegiado no mesmo domínio de falha do cliente de modelos e do servidor exposto à rede.
- **Deixar o modelo Verifier decidir se uma ação é segura.** Rejeitado como controle. Uma revisão feita por um modelo é registrada como uma opinião. O controle é a política e as verificações determinísticas.
- **Uma linguagem de políticas completa desde o início.** Adiada. A linguagem, seja um pequeno conjunto de regras tipadas, seja uma já existente como o Cedar, tem um ADR próprio, escrito antes do executor.

## Consequências {#consequences}

- **Positivo:** uma injeção de prompt bem-sucedida fica limitada ao que a concessão da tarefa permite, e a concessão é pequena. O caminho do texto de um modelo até uma mudança no sistema passa por código que pode ser testado, submetido a fuzzing e revisado isoladamente.
- **Negativo:** acrescentar capacidades é mais lento. Cada ação precisa de uma entrada de catálogo, uma política, uma verificação e um teste. Operadores que querem um agente de shell de uso geral não vão ter um.
- **Riscos:** uma política errada é uma vulnerabilidade, por isso as políticas são simuladas contra requisições gravadas antes de entrarem em vigor. A fadiga de aprovações é real, por isso os pedidos de aprovação são específicos, raros e têm limite de taxa, e o [modelo de ameaças](../threat-model.md) a lista (T32).
- **Desdobramentos:** ADRs para a linguagem de políticas, para os backends de sandbox e suas suítes de testes de escape, para a custódia da chave de assinatura da auditoria e para o lugar onde o mecanismo de políticas é aplicado (Hub, host ou ambos). O experimento E11 e os testes de segurança do [modelo de ameaças](../threat-model.md#security-tests) condicionam cada passo acima do somente leitura.
