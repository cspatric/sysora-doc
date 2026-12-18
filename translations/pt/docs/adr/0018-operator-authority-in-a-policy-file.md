# 0018. A autoridade do operador é escrita em um arquivo de política que o agente não pode escrever {#0018-the-operators-authority-is-written-in-a-policy-file-that-the-agent-cannot-write}

- **Status:** Proposto
- **Data:** 2026-12-14
- **Decisores:** Dono do projeto

## Contexto {#context}

Os operadores perguntam onde permitir o `sudo` e as mudanças automáticas. Hoje não existe esse lugar, de propósito: o `sysora.toml` recusa `[remediation]`, `agent.mode` e qualquer outra chave que concederia autoridade, porque nada no agente age com base nelas ([Configuração](../configuration.md#what-the-file-does-not-control)). O [ADR 0014](0014-reasoning-separate-from-execution.md) diz que a autoridade deve pertencer a código que não lê texto de modelo e deixa a linguagem de políticas para um ADR posterior. Ele não diz onde o operador escreve a política nem como esse arquivo é protegido.

A pergunta importa porque o `sysora.toml` é o lugar errado. O agente o lê, e o agente interpreta arquivos do kernel, nomes de contêineres e, mais tarde, a saída de modelos. O gerenciamento de configuração costuma escrevê-lo, um orquestrador o monta a partir de um ConfigMap e o `sysora config show` o imprime. Um interruptor de autoridade em um arquivo com essa exposição pode ser alcançado por aquilo que está sendo manipulado, ou acionado por um conjunto amplo de pessoas.

## Decisão {#decision}

Vamos manter a autoridade em um arquivo separado, o `policy.toml`, que só o mecanismo de políticas e o executor leem, e que o agente observador não pode receber como opção de configuração nem escrever.

1. **Um arquivo separado, com a sua própria localização.** O caminho padrão é `/etc/sysora/policy.toml`. O caminho é uma opção do executor e do mecanismo de políticas, nunca do `sysora.toml`, de uma variável de ambiente ou de um processo exposto a um modelo. O `sysora.toml` continua recusando chaves de autoridade.
2. **Ausente significa que nada é permitido.** Sem arquivo, com um arquivo vazio ou com um arquivo que falha na validação, o mecanismo de políticas nega toda requisição e o agente fica em L0 e L1. Uma recarga que falha mantém a última política válida e informa isso. Uma inicialização sem política válida nega tudo.
3. **O arquivo é protegido como o `sudo` protege a sua configuração.** O leitor recusa um arquivo de política, ou um diretório acima dele, que o root não possua ou que um grupo ou outro usuário possa escrever. Recusa um link simbólico no caminho. O usuário que executa o agente observador não pode escrever no arquivo.
4. **Tipado, fechado e estrito.** O arquivo é TOML, com chaves desconhecidas recusadas, como no [ADR 0009](0009-toml-configuration.md). Ele nomeia ações apenas pelo identificador do catálogo do executor, que começa vazio ([ADR 0014](0014-reasoning-separate-from-execution.md), ponto 5). Cada entrada tem os parâmetros tipados que o catálogo define. Nenhuma entrada contém uma linha de comando, uma string de shell ou um padrão que um modelo possa preencher.
5. **As concessões são restritas e expiram.** Uma entrada nomeia uma ação, o escopo ao qual se aplica, o nível de autonomia mais alto que pode alcançar, se é necessária aprovação, as janelas de mudança, um limite de taxa e uma data de expiração. Uma política sem expiração é recusada, para que uma concessão esquecida em um host termine por conta própria. Uma entrada `deny` vence qualquer `allow`.
6. **Não existe um interruptor de `sudo`.** O que o executor pode fazer é definido pelo sistema operacional, e não pelo Sysora: as capacidades da sua unit, uma regra do polkit limitada a units nomeadas ou uma entrada de `sudoers` para um vetor de argumentos exato. A política decide se e quando o executor pode usar o que lhe foi dado, e o sistema operacional decide o que ele pode dar. Os dois precisam permitir uma ação, e o Sysora nunca pede root geral.
7. **A aprovação é o padrão.** Uma entrada que permite uma ação sem aprovação só é válida no L4, só para uma ação reversível do catálogo e só dentro de uma janela de mudança. Todo o resto, no L3, precisa de uma aprovação vinculada, como no ADR 0014.
8. **O operador pode testar uma política antes de ela valer.** `sysora policy check FILE` a valida e diz em palavras simples o que ela permite. `sysora policy simulate FILE --trace TRACE` reproduz requisições gravadas e diz o que teria sido permitido, negado ou enviado para aprovação ([ADR 0016](0016-traces-as-the-input-of-the-analysis.md)). Nenhum dos dois comandos age.
9. **Toda decisão é auditada**, com o hash do arquivo de política que a tomou.

## Alternativas consideradas {#alternatives-considered}

- **Uma tabela `[remediation]` no `sysora.toml`, como esboça a [configuração Illustrative](../security.md#illustrative-default-configuration).** Não escolhida. Ela põe a autoridade no arquivo com o maior público e o maior número de escritores, e em um arquivo que o agente observador carrega.
- **Variáveis de ambiente ou flags de linha de comando.** Não escolhidas. Todo usuário pode ver uma linha de comando na listagem de processos, todo processo filho herda o ambiente, e um manifesto de orquestrador costuma definir os dois para muitos hosts de uma vez.
- **Uma política apenas no Hub.** Não escolhida como único lugar. Um Hub comprometido ou inacessível passaria então a decidir por todos os hosts, e um host sem Hub não poderia ser limitado de forma alguma. Onde o mecanismo de políticas é aplicado continua em aberto no ADR 0014. Este ADR diz apenas como uma política do lado do host é escrita e protegida.
- **Uma linguagem de políticas de uso geral desde o início, como Cedar ou Rego.** Adiada. Este ADR fixa a localização, a proteção e o formato das entradas. Uma linguagem pode substituir o corpo do arquivo mais tarde sem mudar as regras acima.
- **Regras de `sudo` escritas pelo Sysora.** Rejeitadas. Uma ferramenta que edita as regras do `sudo` detém a autoridade que essas regras existem para limitar.

## Consequências {#consequences}

- **Positivo:** o arquivo que concede autoridade é pequeno, lido por poucos programas, gravável apenas pelo root e recusado quando as suas permissões estão erradas. O operador vê toda a autoridade de um host em um só lugar e a remove apagando o arquivo.
- **Negativo:** mais um arquivo para implantar, com um segundo dono. Um contêiner ou um pod do Kubernetes precisa tê-lo montado somente leitura, a partir de uma fonte que pertença ao root, o que um ConfigMap não oferece por si só. Um operador que quer um único interruptor para tudo não o terá.
- **Riscos:** uma entrada errada é uma vulnerabilidade, e é por isso que uma política pode ser simulada antes. As datas de expiração acrescentam trabalho operacional e podem deixar um host sem uma concessão em um mau momento, e a falha sempre resulta em negar.
- **Desdobramentos:** o ADR da linguagem de políticas e o do lugar onde o mecanismo de políticas roda, ambos citados no ADR 0014. As regras de permissão para um contêiner, onde o dono de um arquivo nem sempre é o root. O formato do catálogo do executor. Nada disto está implementado: não há mecanismo de políticas, nem executor, nem comando `sysora policy`.
