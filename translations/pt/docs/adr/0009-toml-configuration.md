# 0009. Configuração em TOML com chaves estritas e padrões por chave {#0009-toml-configuration-with-strict-keys-and-per-key-defaults}

- **Status:** Aceito
- **Data:** 2026-12-11
- **Decisores:** Dono do projeto

## Contexto {#context}

A especificação original (`Sysora.md`) esboça a configuração do agente em YAML e diz que o esboço é ilustrativo. O agente observador precisa de um formato de verdade. O que ele tem de atender:

- Um erro de digitação não pode mudar o comportamento em silêncio. Em um agente de monitoramento, uma chave escrita errada pode significar uma regra que nunca dispara, e ninguém percebe até o incidente.
- Um arquivo vazio ou ausente precisa funcionar. Um contêiner tem de iniciar sem configuração, e toda chave precisa de um padrão seguro.
- O arquivo é escrito por pessoas e por templates (um ConfigMap, uma ferramenta de gerenciamento de configuração), então precisa ser legível, tipado e difícil de errar por causa da indentação.
- As regras são listas de registros com muitos campos, como uma métrica, dois limites e uma duração. O formato precisa expressá-las sem ruído.
- O agente, o `sysora config check` e o `sysora config show` precisam concordar em um único esquema, e esse esquema deve ser definido uma só vez.
- Ler o arquivo não pode executar nada.

## Decisão {#decision}

A configuração é um documento **TOML**, desserializado em tipos Rust pelo `serde`.

- **Seleção do arquivo.** `--config <PATH>` ou `SYSORA_CONFIG` indica o arquivo. Sem nenhum dos dois, usa-se `/etc/sysora/sysora.toml` quando ele existe e, caso contrário, os padrões embutidos. Um caminho explícito que não pode ser lido nem interpretado é um erro. Alterado em 2026-12-14: a busca ganhou um arquivo de usuário, veja [Alteração posterior](#later-change).
- **Padrões por chave.** Toda chave tem um padrão, e um documento vazio equivale à configuração padrão. Um arquivo lista apenas o que muda.
- **Chaves estritas.** Uma chave desconhecida é um erro em todos os níveis: tabelas, entradas de sink e entradas de regra. O erro nomeia a chave e sua posição. O manifesto de modelos é a única exceção, porque é escrito por outra ferramenta e precisa continuar legível por agentes mais antigos (veja [observers.md](../observers.md#the-model-pack)).
- **Valores simples.** As durações são strings como `"10s"` ou `"2m"`. As enumerações são strings em minúsculas. As listas são arrays TOML e arrays de tabelas.
- **Listas substituem, regras acrescentam.** Uma lista definida, como `collectors.enabled` ou `include_fstypes`, substitui a lista embutida. As regras personalizadas são acrescentadas às regras padrão, `defaults = false` descarta o conjunto padrão de um detector e `disable` remove regras padrão pelo id.
- **Validação antes de iniciar.** O agente valida o documento inteiro antes de iniciar. Ele rejeita um intervalo menor que 1 segundo, um `stale_after` menor que três intervalos, um armazenamento sem nenhuma série, um caminho de sink vazio, um tamanho de rotação igual a zero, um caminho de status vazio, um orçamento de modelos igual a zero com os modelos habilitados, um nível de log desconhecido e qualquer regra de observador inválida. O `sysora config check` executa a mesma validação e termina com 1 quando há um problema.
- **Sem templates.** O arquivo não tem includes, nem interpolação de variáveis de ambiente, nem condicionais. Gere o arquivo fora do agente quando uma implantação precisar de variação.
- **Reiniciar para aplicar.** Mudar o arquivo exige uma reinicialização. A recarga com SIGHUP é Conceptual.

[configuration.md](../configuration.md) é a referência de todas as chaves.

## Alternativas consideradas {#alternatives-considered}

- **YAML**, como no esboço. É familiar por causa do Kubernetes. Contra ele: a tipagem implícita transforma `no`, `on` e alguns números de versão em outros tipos, erros de indentação são fáceis de cometer em um ConfigMap e muitas vezes ainda são interpretados, e o formato traz recursos (âncoras, chaves de mesclagem, tags) de que um parser crítico para a segurança não precisa. O TOML não tem nenhum desses problemas, e seus arrays de tabelas se encaixam bem em listas de regras.
- **JSON**. Estrito e universal. Não tem comentários, nem vírgulas finais, nem tipo de duração, e é cansativo de editar à mão. O JSON continua sendo usado para o que as máquinas leem: os registros no stdout e o arquivo de status.
- **Apenas flags e variáveis de ambiente.** Servem para alguns escalares (o caminho da configuração já tem uma variável de ambiente), mas uma lista de regras não cabe.
- **Uma linguagem de script para a configuração** (Lua, Starlark). Poderosa, mas ler o arquivo executaria código, e o esquema não poderia ser verificado antes de iniciar.
- **Ignorar chaves desconhecidas em silêncio**, que é o padrão do serde. Isso tolera um arquivo escrito para uma versão mais nova, e também esconde todo erro de digitação. Escolhemos a proteção contra erros de digitação.

## Consequências {#consequences}

- **Positivo:**
  - Uma tabela ou chave escrita errada impede o agente de iniciar, com um erro, em vez de deixar uma regra sem configuração.
  - O esquema são os tipos Rust. Há uma única definição de cada chave e de cada padrão, o `sysora config show` imprime a configuração efetiva como TOML, e um teste verifica que a configuração padrão sobrevive a uma ida e volta.
  - O TOML não tem tipagem implícita, e a indentação não tem significado.
- **Negativo:**
  - O TOML é menos comum que o YAML no Kubernetes. Um ConfigMap o carrega como uma string, por exemplo `sysora.toml: |` seguido do documento.
  - Chaves estritas fazem um arquivo escrito para uma versão mais nova falhar em um binário mais antigo. Atualize o binário antes do arquivo e mantenha os dois em sincronia.
  - Não há uma chave de versão do esquema na v0.1. Uma mudança que remove ou renomeia uma chave é uma mudança incompatível e tem de dizê-lo no changelog.
  - Sem includes nem interpolação, uma lista longa de regras fica em um único arquivo.
- **Desdobramentos:**
  - **O YAML dos documentos mais antigos foi substituído.** O esboço em `Sysora.md` é mantido como registro da proposta original. Nos documentos que esta mudança abrange, os dois exemplos em YAML foram substituídos: `docs/security.md` ("Configuração padrão Illustrative") e `docs/distribution.md` (as configurações do Reasoner). Ambos agora usam TOML e estão marcados como Conceptual, porque as chaves que mostram pertencem ao Hub, ao Reasoner, aos controles de privacidade e ao executor de remediação, e nenhum deles existe ainda.
  - **Nomes de chaves que diferem do esboço e dos ADRs mais antigos.** `sample_interval` é `agent.interval`. `telemetry_budget_mb` não tem chave, porque a memória limitada vem de `store.capacity_per_series` e `store.max_series`. O orçamento de modelos é `models.memory_budget_mb`, enquanto o [ADR 0004](0004-host-model-memory-budget.md) o chama de `models.host_budget_mb`. Esse ADR está aceito e não é editado. O nome implementado é o de [configuration.md](../configuration.md#models).
  - Decidir se se acrescenta uma chave `schema` quando as chaves se estabilizarem.
  - Considerar gerar um JSON Schema a partir dos tipos Rust, para validação no editor (Conceptual).
  - A recarga com SIGHUP (Conceptual) precisa de uma decisão própria sobre quais chaves podem mudar enquanto o agente roda.

## Alteração posterior {#later-change}

**2026-12-14.** A seleção do arquivo acima ganhou um arquivo de usuário, que o [ADR 0019](0019-interactive-setup-in-the-cli.md) propõe e a linha de comando implementa. Sem `--config` nem `SYSORA_CONFIG`, usa-se o primeiro arquivo que existir entre estes: `$XDG_CONFIG_HOME/sysora/sysora.toml` ou `~/.config/sysora/sysora.toml`, que o root nunca lê, e depois `/etc/sysora/sysora.toml`. Se nenhum deles existir, valem os padrões embutidos. Um arquivo que existe e não pode ser lido nem interpretado é um erro, e a busca não segue para o próximo arquivo. O restante desta decisão continua valendo, e o texto acima é mantido como foi escrito, exceto pela indicação que remete a esta nota.
