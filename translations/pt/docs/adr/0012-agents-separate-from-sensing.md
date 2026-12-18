# 0012. Agentes são separados do sensoriamento e da avaliação {#0012-agents-are-separate-from-sensing-and-evaluation}

- **Status:** Proposto
- **Data:** 2026-12-11
- **Decisores:** Dono do projeto

## Contexto {#context}

O [ADR 0010](0010-principles-for-autonomous-operation.md) reserva a palavra agente para componentes com objetivos, crenças, memória compartilhada, uma política de decisão, ações limitadas e um orçamento. O [ADR 0007](0007-models-and-detectors-as-observers.md) fez de modelos e detectores estatísticos observadores: eles leem uma janela de séries e emitem achados. Essa decisão se mantém. Um observador avalia o que os coletores já reuniram e não pode decidir olhar para mais nada.

A direção pede componentes capazes disso. Quando um incidente é aberto, algo precisa decidir qual processo inspecionar, qual arquivo de cgroup ler e se um probe vale o seu custo, usando apenas o que o host expõe e sem um mapeamento de nomes de aplicações para diagnósticos. É um trabalho diferente de avaliar uma série, com entradas, saídas e modos de falha diferentes.

## Decisão {#decision}

Vamos adicionar uma camada cognitiva como novos crates e deixar as camadas existentes como estão.

1. **Fronteiras.** Coletores e fontes de eventos produzem observações. Avaliadores e modelos transformam observações em achados. Agentes consomem achados, o grafo de entidades e a incerteza, e agem apenas por meio de ferramentas tipadas. Coletores e avaliadores nunca chamam agentes. Agentes nunca leem diretamente uma interface do sistema operacional.
2. **Ferramentas são as únicas ações.** Uma ferramenta tem entradas tipadas, saídas tipadas, capacidades declaradas, um modelo de custo, uma classe de risco e um timeout. Seus argumentos são identificadores de entidades validados contra o grafo, não caminhos nem linhas de comando. O primeiro conjunto de ferramentas é somente leitura.
3. **A memória compartilhada é um blackboard.** Observações, crenças, hipóteses, evidências e resultados de ferramentas são fatos tipados, com proveniência e tempo de vida, mantidos dentro de um orçamento fixo.
4. **A política é plugável.** Um agente decide por meio de um trait de política que devolve uma destas opções: agir com uma ferramenta, concluir, esperar, escalar. As primeiras políticas são escritas à mão e genéricas. Elas escolhem pelo ganho de informação esperado por custo. Uma política aprendida compete com elas nos experimentos e só é entregue se vencer.
5. **Agendamento cooperativo dentro do orçamento.** Os agentes rodam com o orçamento do governor, sem um runtime assíncrono, e no máximo um número pequeno e fixo de investigações roda ao mesmo tempo.
6. **Os resultados incluem "indeterminado".** Uma conclusão traz suas evidências, sua incerteza e o que continuou desconhecido. Não resolver um caso é um resultado válido e dispara a escalada.

## Alternativas consideradas {#alternatives-considered}

- **Estender o trait `Observer` com ações.** Rejeitado. Mistura a avaliação, que é barata, pura e limitada, com a ação, que é cara e pode perturbar o host. O contrato do observador e seus testes continuam simples.
- **Um runtime assíncrono para agentes.** Rejeitado pelo consumo de recursos que acrescenta em um host de 2 GB. As investigações são curtas e limitadas, então o agendamento cooperativo basta. Reavaliar se a medição mostrar o contrário.
- **Um modelo de linguagem como o loop do agente.** Rejeitado como padrão, pelas razões do ADR 0010. O Reasoner recebe um dossiê do caso quando o loop local não consegue concluir.

## Consequências {#consequences}

- **Positivo:** a propriedade que importa, a capacidade de escolher evidências por valor e custo, vive em um só lugar e é medida contra baselines explícitos. O código de sensoriamento e de avaliação mantém sua forma atual.
- **Negativo:** uma nova camada significa uma nova superfície para proteger e manter dentro do orçamento. Uma política ruim pode desperdiçar o orçamento ou sondar um host que já está com problemas, então o governor precisa poder parar todos os agentes.
- **Desdobramentos:** a camada depende do grafo de entidades, do conjunto de ferramentas e da interface de features, que são os marcos M6, M7 e M9 do [roadmap](../roadmap.md). Os experimentos E8 a E10 do [plano de pesquisa](../research-plan.md) decidem se a camada vem ativada por padrão. Um ADR separado precisa definir o sandbox das ferramentas, com Landlock e seccomp como candidatos, antes que exista qualquer ferramenta acima da classe de risco mais baixa.
