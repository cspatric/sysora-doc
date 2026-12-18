# 0013. Plano do host, plano de inteligência e plano de execução {#0013-host-plane-intelligence-plane-and-execution-plane}

- **Status:** Proposto
- **Data:** 2026-12-11
- **Decisores:** Dono do projeto

## Contexto {#context}

O agente v0.1 é pequeno por causa do que deixa de fora: não tem runtime assíncrono, stack de HTTP ou TLS, cliente de modelos nem parser de código-fonte. Ele ocupa cerca de 5 MiB residentes e 3,5 MB em disco, e o [ADR 0004](0004-host-model-memory-budget.md) e os [orçamentos](../budgets.md) foram escritos em torno disso.

A nova direção precisa de muita coisa que não cabe ali: provedores de modelos com TLS e streaming, um harness com armazenamento de sessões, um mecanismo de ferramentas, inteligência de código com parsers de sintaxe, um runner de sandbox para código não confiável, MCP nos dois sentidos e, mais adiante, um executor com privilégios. Ela também exige que esse código fique longe dos lugares onde a autoridade reside. Incorporar tudo isso ao agente de cada host faria cada máquina monitorada carregar um cliente de modelos, um parser de código e uma grande árvore de dependências, e poria credenciais de provedores de modelos ao lado de um processo que lê `/proc`.

## Decisão {#decision}

Vamos dividir o sistema em três planos, que são artefatos de build diferentes e não apenas módulos diferentes.

1. **O plano do host** é o agente de cada host: coletores, armazenamento, avaliadores, modelos compactos, o grafo de entidades, os agentes do host e seus probes tipados, somente leitura. Ele não tem provedor de modelos, harness, parser de código nem sandbox. Fala com o Hub por um protocolo tipado e estreito.
2. **O plano de inteligência** roda onde o operador escolher, no Hub, em uma estação de trabalho ou em um runner. Ele reúne provedores, credenciais, o harness, o mecanismo de ferramentas, a inteligência de código, o Coder e o MCP. Não tem autoridade sobre a infraestrutura. Não pode executar uma ação em um host.
3. **O plano de execução** é o mecanismo de políticas, o executor e o runner de sandbox. Ele é pequeno, não lê texto de modelo e sua lista de dependências é fechada.
4. Os planos só se encontram por meio de dois crates: `sysora-protocol`, para registros e probes, e `sysora-tool`, para o trait de ferramenta. [Módulos](../modules.md) transforma isso em crates, camadas e regras, e um teste no CI as aplica.
5. O binário do host tem um orçamento de dependências e de tamanho que o CI verifica. Uma mudança que faça o binário crescer exige um ADR.

## Alternativas consideradas {#alternatives-considered}

- **Um único binário com tudo atrás de feature flags, instalado em todo lugar.** Rejeitado como padrão. Uma flag remove código do build, mas o artefato que a maioria dos operadores instala continuaria sendo o grande, e a configuração segura dependeria de cada operador escolher as flags certas. As features continuam existindo dentro de cada plano, para adaptadores opcionais.
- **Colocar o harness no agente do host para que cada host raciocine por conta própria.** Rejeitado. Multiplica as credenciais de modelos e o custo por host, estoura o orçamento de consumo de recursos e transforma um host comprometido em detentor de acesso aos provedores.
- **Um repositório separado por plano.** Rejeitado pelo [ADR 0005](0005-single-monorepo-under-apache-2-0.md). As mudanças no protocolo e nas ferramentas atravessam os planos e pertencem a um único pull request.
- **Um microsserviço por componente.** Rejeitado por ser prematuro. Os planos só são processos onde a autoridade ou o consumo de recursos exige.

## Consequências {#consequences}

- **Positivo:** o agente do host mantém o seu orçamento e a sua pequena superfície de ataque. As credenciais de provedores e de repositórios vivem apenas no plano de inteligência. O código que pode agir sobre um sistema pode ser revisado isoladamente, com uma lista de dependências que um teste mantém fechada.
- **Negativo:** mais artefatos para compilar, assinar, versionar e documentar, e um protocolo a manter compatível entre versões. Uma funcionalidade que precisa dos dois planos exige antes uma mudança no protocolo.
- **Riscos:** os dois planos divergem no que acreditam sobre uma ferramenta ou um registro. Isso é mitigado pelos testes de golden file nos dois contratos e pela versão do esquema em todo registro.
- **Desdobramentos:** continua em aberto, no [runtime do agente](../agent-runtime.md#open-questions), se os artefatos do host e os artefatos centrais compartilham uma só linha de comando com features ou são entregues como programas separados. O protocolo de comunicação precisa de um ADR próprio antes do M10, como já previsto no [índice de ADRs](README.md#planned).
