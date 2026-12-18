# Publicação de versões {#releasing}

Como uma versão do Sysora chega do `main` ao GitHub, ao `ghcr.io` e ao npm. Segue o que o primeiro release, `v0.1.0-alpha.1`, fez, e diz quais partes ainda não rodaram.

Um release tem uma única versão. O `version` em `[workspace.package]` do `Cargo.toml` é também a versão dos tarballs, da tag da imagem e dos três pacotes npm. Uma versão com hífen, como `0.1.0-alpha.2`, é um pré-lançamento: o GitHub marca o release como pré-lançamento, e o npm a publica sob a dist-tag `next`.

## O que um release produz {#what-a-release-produces}

| Artefato | Onde | Feito por |
| --- | --- | --- |
| Um tarball e um arquivo `.sha256` para `x86_64-unknown-linux-musl` e para `aarch64-unknown-linux-musl` | O release do GitHub da tag | Os jobs `build` e `release` |
| A imagem `ghcr.io/cspatric/sysora:<version>` para `linux/amd64` e `linux/arm64` | `ghcr.io` | O job `image` |
| Os pacotes `sysora`, `@sysora/cli-linux-x64` e `@sysora/cli-linux-arm64` | npm | O job `npm`, ou um mantenedor à mão |

Na primeira execução, o `verify` levou 0,1 minuto, cada build nativo cerca de um minuto, o `release` 0,3 minuto e o `image` 14,5 minutos, porque a metade arm64 é compilada sob emulação. O workflow levou 15,5 minutos, e o job `npm` foi ignorado.

## Passos {#steps}

### 1. Preparar a versão em um pull request {#1-prepare-the-version-in-a-pull-request}

Crie o branch `chore/release-<version>` a partir de um `main` atualizado e faça estas mudanças, um commit para cada uma:

1. Defina `version` em `[workspace.package]` do `Cargo.toml` e rode `cargo update --workspace` para que o `Cargo.lock` acompanhe.
2. Feche a versão no `CHANGELOG.md`: renomeie `[Unreleased]` para `[<version>] - <date>`, ponha um `[Unreleased]` vazio acima dele e atualize as referências de links no fim do arquivo.
3. Atualize os lugares que descrevem a versão atual: o `newTag` da imagem em `deploy/kubernetes/kustomization.yaml`, a linha de status e os parágrafos de instalação do `README.md`, a tag nos exemplos de contêiner de `docs/deployment.md` e a versão em `docs/cli.md`. `grep -rn "<old version>" --exclude-dir=.git --exclude-dir=target .` lista os candidatos. Deixe os que descrevem um release passado, que estão em `docs/distribution.md`, no roadmap, na análise de lacunas, no changelog e nos literais dos testes.

O CI roda a formatação, o clippy, os testes, o build da documentação, a versão mínima do Rust, o `cargo-deny`, as verificações de Python e os testes do npm no pull request. Para ver o mesmo resultado antes de fazer o push, rode `make lint`, `make test`, `make doc` e `make deny` ([Targets do Make](../CONTRIBUTING.md#make-targets)). Faça o merge quando o CI estiver verde.

### 2. Criar a tag {#2-tag}

Espere o CI passar no commit de merge em `main`, depois crie a tag nesse commit e envie a tag:

```console
$ git switch main && git pull --ff-only
$ git tag -a v<version> -m "v<version>"
$ git push origin v<version>
```

O push inicia o workflow `release`. O primeiro job dele, `verify`, falha quando a tag difere da versão do `sysora-cli`, ou quando o `Cargo.lock` não concorda com os manifestos.

### 3. Acompanhar o workflow {#3-watch-the-workflow}

A ordem é `verify`, depois `build` para as duas arquiteturas, depois `image` e `release` em paralelo, depois `npm`. Cada binário roda `sysora version` uma vez em um runner da própria arquitetura antes de ser empacotado.

- Se `verify` ou `build` falhar, nada é publicado, porque todos os jobs seguintes esperam por eles. Corrija o `main`, apague a tag com `git push --delete origin v<version>` e `git tag -d v<version>`, e crie a tag de novo.
- O release não espera pela imagem. Se `image` falhar, o release do GitHub e seus tarballs existem, e o job que falhou pode ser executado de novo sozinho.
- Se `release` falhar, rode-o de novo. Ele cria o release a partir dos artefatos de `build`.

### 4. Publicar no npm {#4-publish-to-npm}

O job `npm` roda apenas quando a variável de repositório `NPM_PUBLISH` é `true`. Ele espera a aprovação do ambiente `npm`, prepara os pacotes a partir dos tarballs do release e os publica com uma declaração de proveniência. Isso exige a configuração única descrita em [Publicando no npm](distribution.md#publishing-to-npm). Este caminho ainda não rodou, então **Verify** cada tela com a documentação atual do npm.

Sem essa configuração, publique à mão a partir dos tarballs do release, como a primeira versão fez. Os comandos estão na mesma seção. O `publish.js` espera cada pacote ser servido antes de publicar o próximo. O primeiro pacote da `0.1.0-alpha.1` foi servido cerca de dois minutos depois do upload, e o npm pediu o segundo fator nesse upload. Enquanto um pacote é processado, o registry já responde pelo nome dele com uma versão provisória, `0.0.0-stage`, então uma resposta para o nome não mostra que a versão é servida: peça `<name>@<version>`.

### 5. Conferir o que foi publicado {#5-check-what-was-published}

```console
$ sha256sum --check sysora-v<version>-x86_64-unknown-linux-musl.tar.gz.sha256
$ docker run --rm ghcr.io/cspatric/sysora:<version> version
$ docker run --rm ghcr.io/cspatric/sysora:<version> models list
$ npm view sysora@<version> version
```

Depois, instale o launcher em um diretório vazio com `npm install sysora@next` e rode ali `./node_modules/.bin/sysora doctor` e `./node_modules/.bin/sysora models list`. A partir da `0.1.0-alpha.3`, os dois `models list` mostram os três modelos do `sysora-trained`, e uma lista que diga que não há pacote de modelos significa que o pacote ficou de fora da imagem ou dos pacotes de plataforma.

### 6. Registrar o release {#6-record-it}

Atualize os documentos que dizem o que está publicado: as linhas de status do `README.md` e de [Distribuição](distribution.md), e o item de release do [roadmap](roadmap.md).

## O que não pode ser desfeito {#what-cannot-be-undone}

- Um número de versão no npm nunca é reutilizado. Uma versão pode ser despublicada em até 72 horas se nada depender dela, e depois disso só pode ser declarada obsoleta.
- Os metadados que o registry serve para um pacote incluem o endereço de e-mail da conta que o publicou. Escolha o endereço que a conta mostra antes da primeira publicação de um pacote.
- Uma tag que iniciou um release tem arquivos publicados. Apagar a tag não remove a tag de imagem que o workflow enviou, e o release do GitHub exige o mesmo cuidado, então confira os dois e remova à mão o que estiver errado.
