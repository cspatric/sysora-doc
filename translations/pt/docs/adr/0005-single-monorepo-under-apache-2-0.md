# 0005. Um monorepo, licenciado sob Apache-2.0 {#0005-one-monorepo-licensed-under-apache-20}

- **Status:** Aceito
- **Data:** 2026-12-11
- **Decisores:** Dono do projeto

## Contexto {#context}

O Sysora tem vários componentes: o núcleo em Rust (agente, CLI, Hub), os microagentes e os modelos, um Lab e benchmarks, uma CLI e um SDK em npm, a documentação e, mais tarde, um Console. A questão era se cada um precisa do próprio repositório e qual licença se aplica.

Os componentes dependem uns dos outros. Mudar o formato de saída de um modelo afeta o agente, o código de inferência, os testes, os benchmarks e a documentação, e essas mudanças devem ser feitas e revisadas em conjunto.

O dono do projeto criou [github.com/cspatric/sysora](https://github.com/cspatric/sysora) com a licença Apache-2.0 e pediu para começar por lá.

## Decisão {#decision}

Vamos manter **um único repositório**, `cspatric/sysora`, para todos os componentes, e licenciar o trabalho do próprio Sysora sob a licença **Apache-2.0**.

- **Monorepo.** A ideia é que cada componente possa continuar sendo compilado, testado e publicado de forma independente (um workspace do Cargo para o Rust, um projeto Python separado para o trabalho de IA e, mais tarde, um pacote npm), enquanto todos compartilham um só histórico, um só CI e um só rastreador de issues.
- **Artefatos grandes ficam fora do git.** Os pesos dos modelos e os datasets são publicados em um registro de modelos, como o Hugging Face, ou no armazenamento de releases, e são referenciados por revisão e hash. O repositório guarda apenas código, documentação, testes e fixtures pequenas.
- **Licença do trabalho do próprio Sysora.** O código e a documentação são Apache-2.0, com o texto padrão em [LICENSE](../../LICENSE), na raiz do repositório. As contribuições são aceitas sob a mesma licença, como prevê a seção 5 da Apache-2.0, a menos que quem contribui declare o contrário.
- **Modelos e datasets.** A intenção é que os pesos treinados do zero pelo Sysora também sejam publicados sob a Apache-2.0, cada um com uma ficha do modelo que informa sua licença. Um derivado de um modelo de terceiros mantém os termos originais e as obrigações de redistribuição descritas em [third-party-models.md](../third-party-models.md). As licenças dos datasets precisam de revisão própria e não são decididas aqui.

## Alternativas consideradas {#alternatives-considered}

- **Um repositório por componente** (núcleo, modelos, Lab, Bench, site, Console) — útil quando equipes, cadências de release ou permissões divergirem. Nada disso se aplica ainda, e uma mudança que cruza componentes exigiria pull requests coordenados em vários repositórios. Separar depois continua possível, por exemplo em uma organização do GitHub.
- **Outra licença** — a licença MIT é mais simples, mas não tem concessão explícita de patentes. Licenças copyleft podem desestimular a adoção pelas equipes de infraestrutura a que o Sysora se destina. Todos os modelos pré-selecionados até agora também declaram Apache-2.0, o que mantém a redistribuição simples. Esta comparação é o raciocínio do autor, não algo tirado da especificação.

## Consequências {#consequences}

- **Positivo:** um só CI, mudanças atômicas entre componentes, versionamento simples e toda a arquitetura em um só lugar para contribuidores e ferramentas. Os usuários recebem uma concessão explícita de patentes.
- **Negativo:** uma única tag precisa disparar vários tipos de release (crates, npm, registro de modelos, imagens de contêiner), o que exige cuidado. O repositório precisa continuar pequeno, então o pipeline de release tem de buscar os pesos fora do git.
- **Desdobramentos:**
  - Definir `license = "Apache-2.0"` e a URL do repositório em todo manifesto do Cargo e do Python.
  - Decidir se um arquivo `NOTICE` ou cabeçalhos em cada arquivo são desejados e em nome de quem. O apêndice da Apache-2.0 deixa em branco o titular dos direitos autorais, e este ADR não escolhe um.
  - Os nomes dos pacotes no npm, no crates.io, no Hugging Face e nos registros de contêineres **não foram verificados**.
  - As ferramentas sugeridas durante a discussão (workspaces do pnpm, uv, um SDK em TypeScript, nomes de crates `sysora-*`, um diretório `packages/`) **ainda não foram adotadas**. Decidir quando esses pacotes existirem.
  - Providenciar a revisão das licenças das dependências, dos modelos e dos datasets antes do primeiro release.
