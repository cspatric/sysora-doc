# Nomes e disponibilidade {#naming-and-availability}

Esta página registra se o nome Sysora, e os nomes que derivam dele, podem ser usados para pacotes, uma organização e um domínio, e o que mais já leva esse nome. Ela responde a uma questão em aberto do [roadmap](roadmap.md#open-questions).

> Estas são consultas feitas em 2026-12-11 em registros e sites públicos. A disponibilidade muda a cada hora. Uma consulta a um registro não diz nada sobre marcas, e esta página não é aconselhamento jurídico.
>
> Desde as consultas, em 2026-12-14, o projeto publicou o pré-lançamento `0.1.0-alpha.1`: os pacotes npm `sysora`, `@sysora/cli-linux-x64` e `@sysora/cli-linux-arm64`, a imagem `ghcr.io/cspatric/sysora` e um release no GitHub. Esses nomes do npm agora estão em uso pelo projeto. Os demais resultados abaixo não mudaram, e a busca de marcas não foi feita.

## Resumo {#summary}

| Onde | Resultado |
|---|---|
| crates.io | O nome `sysora` e dez nomes `sysora-*`, entre eles nove dos dez crates do workspace, estavam livres em 2026-12-11. `sysora-prompt`, o décimo crate, foi adicionado depois e não foi verificado |
| npm | `sysora`, `sysora-cli`, `@sysora/sdk` e `@sysora/cli` estavam livres em 2026-12-11. Não foi possível determinar se o escopo `@sysora` existia. Desde 2026-12-14 o projeto publica `sysora` e dois pacotes no escopo `@sysora` |
| PyPI | `sysora` e `sysora-ml` estão livres |
| Hugging Face | Nenhuma conta ou organização chamada `sysora`, e nenhum modelo sob esse autor |
| Docker Hub | Nenhuma organização, usuário ou repositório `sysora/hub` |
| GitHub | `github.com/sysora` está em uso, por uma conta pessoal criada em 2020 que tem um repositório público |
| Domínios | `sysora.com`, `.dev`, `.org`, `.ai`, `.app`, `.net`, `.com.br` e `.io` estão todos registrados |
| Outros produtos | Pelo menos três produtos ou negócios não relacionados usam o nome Sysora, um deles para um software que roda no Linux |
| Marcas | Não pesquisadas |

Os nomes livres são uma janela de oportunidade, e não um direito. Ninguém os guarda para o projeto até que ele os publique ou reserve.

## Registros de pacotes {#package-registries}

Como foi verificado: a API pública de cada registro, em que um 404 significa que não existe tal pacote, usuário ou organização, e uma busca pelo nome.

| Registro | Nomes verificados | Resultado |
|---|---|---|
| crates.io | `sysora`, `sysora-core`, `sysora-agent`, `sysora-cli`, `sysora-telemetry`, `sysora-event-engine`, `sysora-collectors`, `sysora-cloud`, `sysora-host`, `sysora-models`, `sysora-observers` | Todos livres. Uma busca por `sysora` não retorna nada. `sysora-prompt` não está nesta lista: o crate foi adicionado depois das consultas, e o nome dele não foi verificado |
| npm | `sysora`, `sysora-cli`, `@sysora/sdk`, `@sysora/cli` | Livres em 2026-12-11. Uma busca por `sysora` não retornou nada. A página da organização está bloqueada para requisições automatizadas, então um escopo `@sysora` poderia existir sem nenhum pacote nele. O projeto publicou `sysora`, `@sysora/cli-linux-x64` e `@sysora/cli-linux-arm64` em 2026-12-14 |
| PyPI | `sysora`, `sysora-ml` | Livres |
| Hugging Face | `sysora` como usuário ou organização | Livre |
| Docker Hub | Organização `sysora`, usuário `sysora`, repositório `sysora/hub` | Livre |

As publicações planejadas que dependem desses nomes são os crates Rust, o pacote npm `sysora` e o SDK dele, os modelos e datasets no Hugging Face e a imagem do Hub. O workspace tem hoje dez crates, e cada um vira um nome no crates.io se for publicado. Nove deles foram verificados, e `sysora-prompt` não. Os nomes de crate que ainda não são necessários, como `sysora-hub` e `sysora-harness`, não foram verificados.

Publicar um placeholder para reservar um nome é uma ação pública que alguém precisa decidir tomar. Isso não é feito aqui.

## GitHub {#github}

O repositório fica em `github.com/cspatric/sysora`, que não é afetado. O nome de conta `sysora` é de uma conta pessoal que já existe, então uma organização com esse nome não está disponível. Nomes candidatos para a organização que estavam livres em 2026-12-11: `sysora-project`, `sysora-oss`, `sysoraproject`, `sysora-io` e `sysora-labs`. `sysora-dev` está em uso. Migrar para uma organização é opcional e não é necessário enquanto houver um único repositório ([ADR 0005](adr/0005-single-monorepo-under-apache-2-0.md)).

## Domínios {#domains}

Todos os domínios comuns estão registrados. Uma página de cada um foi baixada para ver para que o nome é usado.

| Domínio | O que exibe |
|---|---|
| sysora.io | Uma consultoria de soluções empresariais, em espanhol. O serviço comum de consulta de registro informou por engano que ele não estava registrado, e o sistema de nomes de domínio e o serviço do próprio registro mostram que ele está registrado |
| sysora.app | Um produto chamado Sysora Office Kit, anunciado para Windows, Ubuntu e Linux, e macOS |
| sysora.com.br | Um produto brasileiro de clientes, agendamento e mensagens |
| sysora.dev | Um site não relacionado |
| sysora.org | Uma página intitulada "Home" |
| sysora.com, sysora.ai, sysora.net | Registrados, sem título de página |

O projeto não precisa de um domínio para funcionar. Se um for desejado, uma variante como `sysora-project.org` precisa ser verificada separadamente, e nada sobre ela foi consultado.

## Outros produtos com o nome {#other-products-with-the-name}

A mesma palavra é usada por um produto de software para Windows, Linux e macOS, por uma ferramenta empresarial brasileira e por uma consultoria. Nenhum deles é software de observabilidade, e o do Linux é o que tem mais chance de causar confusão em gerenciadores de pacotes e em resultados de busca. Saber se isso é um problema é uma questão jurídica e de marketing, e não de engenharia.

## Marcas {#trademarks}

Nenhuma busca de marcas foi feita. Uma busca adequada cobre as classes de software e de software como serviço (9 e 42), as jurisdições em que o projeto será distribuído, e nomes e grafias semelhantes, em pelo menos estas bases:

- o registro brasileiro (INPI), se o projeto for distribuído no Brasil;
- o registro dos Estados Unidos (USPTO);
- o registro da União Europeia (EUIPO);
- a base global de marcas da OMPI.

Peça a uma pessoa qualificada que a faça antes do primeiro release público, junto com a revisão de licenças dos [modelos de terceiros](third-party-models.md).

## Opções {#options}

| Opção | A favor | Contra |
|---|---|---|
| Manter o Sysora e reservar os nomes restantes nos registros | Sem custo de renomeação, e os nomes do npm já estão em uso pelo projeto | O nome de conta do GitHub e todos os domínios comuns estão em uso, três produtos não relacionados compartilham o nome, e a situação da marca é desconhecida |
| Manter o nome do repositório e distribuir sob um nome qualificado, como `sysora-agent`, nos registros | Evita confusão na busca de pacotes | Ainda compartilha a palavra |
| Escolher outro nome | Renomear custa menos quanto menos pessoas usam o pré-lançamento | Os pacotes npm e a imagem do pré-lançamento precisam ser marcados como obsoletos e substituídos, o trabalho já feito com o nome se perde, e um nome novo exige as mesmas verificações |

**Recomendação.** O primeiro pré-lançamento saiu em 2026-12-14, antes da busca de marcas, então renomear agora custa mais do que custava há alguns dias. Faça a busca agora e decida entre manter ou mudar o nome com base no resultado. Se o nome ficar, reserve os nomes do crates.io e do Hugging Face quando o projeto estiver pronto para mantê-los, e não antes.
