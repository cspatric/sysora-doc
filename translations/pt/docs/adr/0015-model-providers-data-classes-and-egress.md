# 0015. Provedores de modelos, classes de dados e controle de egress {#0015-model-providers-data-classes-and-egress-control}

- **Status:** Proposto
- **Data:** 2026-12-11
- **Decisores:** Dono do projeto

## Contexto {#context}

O Reasoner, o Coder e o Verifier precisam de modelos de linguagem, e o operador deve poder escolhê-los livremente: um servidor local, uma API de nuvem, uma implantação privada na própria conta de nuvem do operador. Agentes diferentes podem usar provedores diferentes. O [ADR 0006](0006-ship-small-models-with-the-install.md) já diz que os modelos pequenos do host são entregues com a instalação e que apenas o modelo grande é conectado pelo usuário.

O que o operador envia a um provedor importa tanto quanto qual provedor é esse. A evidência do host e o código-fonte contêm nomes, endereços, caminhos, linhas de log e, às vezes, segredos. Um fallback que os envia sem avisar a um provedor mais externo, ou uma requisição que carrega um segredo tirado de uma linha de log, é um vazamento de dados que nenhuma qualidade de modelo pode justificar.

## Decisão {#decision}

Vamos construir os provedores como adaptadores por trás de uma única abstração neutra e impor o egress de dados em código, na fronteira do provedor.

1. **Um único trait neutro.** O `sysora-provider` define requisições, mensagens com partes (texto, chamada de ferramenta, resultado de ferramenta, parte opaca do provedor), eventos de streaming, uso e uma taxonomia fechada de erros. Ele não contém código de fornecedores. Os primeiros adaptadores são um adaptador compatível com a OpenAI, que também alcança o servidor do llama.cpp, o vLLM e muitos serviços hospedados, um adaptador do Ollama, um adaptador da Anthropic e um adaptador do AWS Bedrock. Um adaptador GGUF em processo é opcional. Cada adaptador é um crate, e uma raiz de composição o conecta por trás de uma feature.
2. **As capacidades são declaradas, nunca presumidas.** Cada modelo tem uma janela de contexto, um limite de saída, um modo de chamada de ferramentas, suporte a saída estruturada, um modo de contagem de tokens, limites de taxa e um preço, todos declarados. Os valores vêm dos metadados do provedor, de uma tabela entregue com um release, de um pequeno probe e de uma substituição feita pelo operador. Uma capacidade desconhecida é tratada como ausente.
3. **Os provedores têm uma classe de dados definida pelo operador.** `local` significa que o conteúdo fica na máquina ou na rede do operador, `private` significa uma implantação que o operador controla em uma conta de nuvem, e `external` significa um serviço de terceiros. A classe é configuração e nunca é descoberta.
4. **O conteúdo tem um rótulo de sensibilidade.** O conteúdo que entra em uma requisição traz um de quatro rótulos, definido por quem o produziu. O resultado de uma ferramenta traz o rótulo da sua fonte.

   | Rótulo | Exemplos |
   |---|---|
   | `aggregate` | Números, nomes de séries, estados, tipos de entidades |
   | `identifying` | Nomes de hosts, endereços, caminhos, linhas de comando, nomes de imagens, nomes de usuários |
   | `restricted` | Linhas de log, conteúdo de arquivos, código-fonte, patches |
   | `secret` | Tudo o que corresponde a um padrão de segredo e tudo o que uma ferramenta marca como secreto |

5. **O gate de egress.** Entre o harness e cada adaptador, um gate verifica cada parte de uma requisição contra o rótulo mais alto que a configuração do agente permite para aquele provedor. Um provedor `local` ou `private` pode receber até `restricted`, depois do mascaramento. Um provedor `external` recebe `aggregate` por padrão e `identifying` só depois de uma pseudonimização com um mapa reversível que fica do lado do operador. Permitir conteúdo `restricted` para um provedor externo é um opt-in por agente, com um motivo registrado. O conteúdo `secret` nunca é enviado a lugar nenhum e é substituído por um placeholder. O gate trabalha sobre partes tipadas. Ele não interpreta prompts. Tudo o que ele descarta, substitui ou permite é gravado no registro de auditoria.
6. **Os fallbacks são explícitos e não podem enfraquecer a classe.** Um agente lista os seus fallbacks com as condições que os permitem. Um fallback para um provedor de classe mais externa é recusado, a menos que a sua entrada diga que é permitido.
7. **As credenciais são referências.** `env:`, `file:`, `keyring:` e a cadeia de credenciais da AWS. Não existe referência que execute um comando. Os segredos são tipados de modo que não possam ser impressos, serializados nem registrados em log, e existem apenas no `sysora-secret` e no adaptador que precisa deles.
8. **Nenhum provedor por padrão.** Sem nenhum configurado, o caminho determinístico continua funcionando: detecção, correlação, notificação e recomendações a partir de estatísticas e de modelos compactos.
9. **O uso para treinamento é marcado.** Cada trajetória registra o modelo que a produziu e os termos do provedor. O pipeline de treinamento exclui as trajetórias cujos termos proíbem o treinamento ou a destilação.

## Alternativas consideradas {#alternatives-considered}

- **Adotar o SDK de um único fornecedor como abstração.** Rejeitado. Ele prende o harness ao modelo de mensagens de um fornecedor e relega os outros a segunda classe.
- **Exigir um gateway compatível com a OpenAI na frente de tudo.** Rejeitado como exigência. Um gateway é uma boa escolha para um operador e funciona por meio do adaptador compatível com a OpenAI, mas os adaptadores nativos preservam recursos como a assinatura do Bedrock e o formato de mensagens da Anthropic sem uma camada de tradução.
- **Confiar que o prompt diga o que não pode ser divulgado.** Rejeitado. O gate é código que age antes que a requisição exista.
- **Detectar segredos com um modelo.** Rejeitado como controle. A varredura por padrões e por entropia, mais os rótulos definidos pelos produtores, é determinística e testável, e o risco residual está descrito no [modelo de ameaças](../threat-model.md#credentials-and-data-egress).

## Consequências {#consequences}

- **Positivo:** um operador pode combinar um Reasoner local com um Coder externo e um Verifier privado, e os dados que cada um deles vê são limitados por uma configuração que o operador pode ler. Um novo fornecedor é um novo crate e nada mais.
- **Negativo:** os rótulos e o gate são infraestrutura de apoio que toda ferramenta precisa respeitar, e o mascaramento reduz o que um modelo pode aproveitar. O Reasoner pode ser menos eficaz em um provedor externo que receba apenas conteúdo `aggregate`, e os experimentos medem esse custo.
- **Riscos:** uma ferramenta que rotula errado a própria saída derrota o gate para aquela saída. Cada ferramenta declara um rótulo padrão e os testes o verificam. O gate não consegue proteger aquilo que um provedor infere a partir do que recebe legitimamente.
- **Desdobramentos:** um ADR sobre adaptadores finos em contraposição a um crate multiprovedor, um ADR sobre o motor GGUF em processo e o scanner de segredos e de dados pessoais como parte da suíte de testes de segurança. A superfície de configuração está descrita no [runtime do agente](../agent-runtime.md#configuration).
