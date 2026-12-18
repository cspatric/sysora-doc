# 0010. Princípios para a operação autônoma {#0010-principles-for-autonomous-operation}

- **Status:** Aceito
- **Data:** 2026-12-11
- **Decisores:** Dono do projeto

## Contexto {#context}

A direção arquitetural do dono do projeto, de 2026-12-11, leva o Sysora do monitoramento baseado em limiares para a descoberta, a investigação e a predição autônomas em ambientes Linux que ele nunca viu. Essa direção fixa restrições que os ADRs anteriores deixaram implícitas: o que conta como um agente, o que o agente pode supor sobre um host, o que ele precisa dizer quando não sabe e o que ele nunca pode fazer.

Sem uma declaração vinculante, cada um desses pontos seria resolvido em um pull request de cada vez, e as respostas divergiriam. O código da v0.1 já segue a maioria deles por acaso, em razão do escopo. Ele apenas lê, não tem conhecimento de aplicações e é restringido por um limite fixo de séries. A direção os torna deliberados antes que o código cresça além do ponto em que é barato mantê-los.

## Decisão {#decision}

Adotamos dez princípios. Eles vinculam todo design posterior e toda mudança no código. A [arquitetura de autonomia](../autonomy.md#invariants) diz como cada um é aplicado e testado.

1. **Percepção genérica.** O núcleo lê apenas interfaces do kernel do Linux. Ele não tem nomes de aplicações, portas, convenções de frameworks nem parsers específicos de serviços. O conhecimento sobre uma aplicação nomeada é um enriquecimento opcional, que pode acrescentar rótulos e relações, e nada no núcleo pode exigi-lo.
2. **Mundo aberto.** A ausência de evidência não é evidência de ausência. Uma relação, identidade ou causa que não foi observada é representada como desconhecida, nunca como ausente e nunca como presumida.
3. **Proveniência.** Todo fato registra a interface de origem, o momento e o método. Toda afirmação de um achado remonta a uma evidência registrada.
4. **Qualidade de dados explícita.** Um valor é observado, derivado ou estimado. Um valor que falta está ausente, não suportado, negado, desatualizado ou insuficiente, e diz por quê. Um coletor, uma métrica ou um modelo que não pode funcionar é exibido como incapaz de funcionar e nunca é substituído por um padrão.
5. **Sensoriamento não é agência.** Coletores e avaliadores (limiares, previsões, detectores de anomalia, modelos) não são agentes. Um agente tem um objetivo, crenças, memória compartilhada, uma política de decisão, ações limitadas e um orçamento.
6. **Tudo limitado.** CPU, memória, disco, rede, cardinalidade, profundidade de fila e tempo por ação têm, cada um, um orçamento aplicado na fronteira do componente que o consome. Quando um orçamento é excedido, o agente degrada de forma visível e ordenada e não falha em silêncio.
7. **Privilégio mínimo, somente leitura por padrão.** O agente roda sem privilégios sempre que pode. As ações de investigação são ferramentas tipadas, com capacidades, custo e risco declarados. Não há execução livre de comandos. A remediação é uma capacidade separada, atrás de um mecanismo de políticas independente, e fica fora do escopo até ter o próprio ADR.
8. **Local primeiro, modelo de linguagem por último.** Componentes locais compactos percebem, detectam e investigam. O Reasoner central só é consultado quando a investigação local não consegue resolver um caso dentro do orçamento, e ele recebe um dossiê estruturado do caso.
9. **Nenhuma saída fabricada.** Nenhuma métrica sem uma fonte no kernel, nenhuma predição sem histórico suficiente e nenhuma probabilidade sem evidência de calibração. Uma pontuação não calibrada é rotulada como pontuação.
10. **Python apenas offline.** O Python serve para datasets, treinamento, experimentos e avaliação. A execução do agente em produção é Rust. O OpenTelemetry continua sendo uma integração opcional, nunca uma dependência ([ADR 0003](0003-self-contained-observability-stack.md)).

## Alternativas consideradas {#alternatives-considered}

- **Incluir no núcleo conhecimento específico de aplicações, como um caminho mais rápido para diagnósticos úteis.** Rejeitado. Isso não se generaliza para ambientes desconhecidos, que é o objetivo, e transforma um mapeamento escrito à mão em uma alegação de inteligência.
- **Deixar um modelo de linguagem central investigar desde o primeiro sinal.** Rejeitado como padrão. Custa latência, dinheiro e um caminho de rede a cada incidente, falha offline e descarta a evidência local barata que poderia resolver a maioria dos casos. Ele continua sendo o caminho de escalada.
- **Chamar todo observador de agente.** Rejeitado. Um limiar não tem objetivo e não toma nenhuma ação. Usar uma só palavra para os dois esconde quais componentes podem decidir o que examinar e quais não podem, e essa é a propriedade da qual este design depende.

## Consequências {#consequences}

- **Positivo:** as restrições são testáveis. Cada princípio corresponde a um teste, a uma regra de dependências ou a uma verificação na revisão, e uma mudança que viola um deles fica visível na revisão.
- **Negativo:** os termos dos documentos anteriores mudam. Os detectores treinados que [models.md](../models.md) chama de microagentes são modelos e avaliadores, e a palavra agente fica reservada aos componentes que atendem ao princípio 5. Parte do trabalho fica mais difícil: os estados não suportado e insuficiente precisam ser levados por APIs que hoje não retornam nada.
- **Desdobramentos:** o [ADR 0011](0011-explicit-data-quality-and-capability-registry.md) e o [ADR 0012](0012-agents-separate-from-sensing.md) propõem os mecanismos para os princípios 4 e 5. O [ADR 0007](0007-models-and-detectors-as-observers.md) e o [ADR 0004](0004-host-model-memory-budget.md) continuam em vigor. Os documentos que usam o termo antigo são atualizados quando o plano for aprovado.
