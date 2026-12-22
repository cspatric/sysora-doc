# Visão {#vision}

## Propósito {#purpose}

Criar uma plataforma de código aberto, local-first e independente de nuvem, que transforma servidores Linux em uma rede de inteligência distribuída. O Sysora deve:

1. Observar hosts de forma contínua e barata.
2. Prever falhas antes que aconteçam.
3. Diagnosticar causas raiz prováveis com evidências verificáveis.
4. Propor e — somente onde explicitamente autorizado — executar remediações.
5. Verificar se uma remediação funcionou e, se não funcionou, reverter ou escalar.
6. Comunicar incidentes com clareza às pessoas responsáveis.
7. Conectar sinais de infraestrutura ao código-fonte, sem nunca modificar a produção de forma arbitrária.

O projeto também deve demonstrar engenharia de sistemas, ML aplicado, treinamento de modelos, tratamento de big data, inferência local, segurança, sistemas distribuídos e pesquisa reprodutível. Não pode ser apenas um wrapper em volta de um LLM.

## Princípios {#principles}

### Linguagem e stack {#language-and-stack}
- **Rust** para o daemon, a CLI, o runtime, a coleta, o processamento, o gateway, a orquestração e a segurança.
- **Python** apenas para preparação de dados, treinamento, avaliação e exportação de modelos.
- Uma camada mínima de **JS/TS** é aceitável para o SDK npm.

### Integração {#integration}
- OpenTelemetry é uma integração **opcional**, nunca um pré-requisito. A instalação deve gerar valor sem instrumentar aplicações.

### Modelos {#models}
- Nenhum LLM é exigido em todo host. Os formatos suportados são: um modelo central compartilhado (por exemplo, um modelo quantizado de ~4B), um endpoint próprio, uma API externa opcional, ou nenhum LLM.

### Consumo de recursos {#footprint}
- O agente local deve ser leve o bastante para um host Ubuntu com 4 GB de RAM.
- As aplicações nunca devem depender do agente para rodar.

### Privacidade {#privacy}
- Nenhum envio de dados para fora por padrão.
- Modelos e código são distribuídos publicamente conforme suas licenças. Monetização não é um objetivo.

### Segurança {#safety}
- Autonomia progressiva, ações tipadas, privilégio mínimo, auditoria e aprovação humana para ações de alto risco. Veja [security.md](security.md).

## Não objetivos {#non-goals}

- Implementar todo o roadmap de uma só vez.
- Afirmar que um modelo pequeno consegue resolver todo incidente. Abster-se e escalar são resultados de primeira classe.
- Visibilidade total da lógica de negócio sem instrumentação ou integração. Isso não é possível; o Sysora é explícito sobre os limites do que consegue observar.
- Injetar falhas em produção. A injeção de falhas acontece apenas no laboratório isolado.
- Pré-treinar um modelo de fundação do zero. O Reasoner é um derivado de um modelo existente e licenciado, e nunca deve ser descrito de outra forma.
- Exigir Kafka, Flink ou qualquer plataforma de dados pesada para o MVP.

## Pergunta central de pesquisa {#central-research-question}

> Modelos locais compactos e especializados, combinados com observabilidade adaptativa e raciocínio central sob demanda, conseguem prever e diagnosticar incidentes com menor custo e menos impacto operacional do que agentes baseados exclusivamente em LLMs — preservando segurança e eficácia?

Isto precisa ser **demonstrado, não presumido.** Isso implica baselines (regras, estatística), ablações, seeds fixas, divisões temporais e por host, intervalos de confiança e a publicação de resultados negativos. Veja [models.md](models.md) e a seção de benchmarking do [roadmap.md](roadmap.md).

## Limites honestos {#honest-limits}

- Todos os números destes documentos (RSS, CPU, overhead, contagem de parâmetros, taxas de tokens) são metas experimentais.
- Falhas sintéticas do laboratório não bastam, sozinhas, para justificar afirmações de generalização para a produção.
- Milhões de eventos não são milhões de incidentes independentes.
- Um LLM compacto pode ser insuficiente para bugs complexos; é preciso suportar a escalada para um modelo maior configurado, ou a abstenção.
