# Pacotes npm {#npm-packages}

O comando `sysora` no npm é um pequeno launcher em Node mais um pacote com o binário nativo para cada plataforma. Nenhum pacote executa um script de instalação e nenhum baixa nada: o binário viaja dentro do pacote de plataforma que o npm seleciona a partir de `os` e `cpu`.

| Pacote | Conteúdo |
| --- | --- |
| `sysora` | O launcher (`bin/sysora.js`), com os pacotes de plataforma como dependências opcionais fixadas na sua própria versão |
| `@sysora/cli-linux-x64` | O binário estático `x86_64-unknown-linux-musl` e o pacote de modelos, quando o build recebe um |
| `@sysora/cli-linux-arm64` | O binário estático `aarch64-unknown-linux-musl` e o pacote de modelos, quando o build recebe um |

## Estrutura {#layout}

| Caminho | Função |
| --- | --- |
| `sysora/` | Código-fonte do pacote do launcher. Ele está marcado como privado, então não pode ser publicado a partir daqui |
| `scripts/build.js` | Prepara os pacotes publicáveis a partir dos tarballs do release |
| `scripts/publish.js` | Publica os pacotes preparados, primeiro os pacotes de plataforma |
| `test/` | Suítes do `node:test`. Exigem Node 20 ou superior e nenhuma dependência |

## Comandos {#commands}

Execute os testes a partir da raiz do repositório:

```bash
node --test packages/npm/test/*.test.js
```

Prepare os pacotes a partir de um diretório que contém os tarballs do release e os seus arquivos `.sha256`, nomeados como o workflow de release os nomeia (`sysora-v<version>-<target>.tar.gz`):

```bash
node packages/npm/scripts/build.js --version 0.1.0-alpha.3 --artifacts dist --out dist/npm
```

O build lê cada tarball uma vez, confere o checksum sobre esses bytes e extrai apenas o membro `sysora`, sem proprietário nem permissões. Ele recusa um tarball que não corresponde ao seu checksum ou que chega ao binário por meio de um link, um binário que não é um executável ELF de 64 bits little-endian para a plataforma ou que pede um interpretador de programa, um artefato ausente, um diretório de saída que não está vazio e uma versão que não segue o versionamento semântico simples. A verificação do interpretador barra um build ligado dinamicamente, mas não prova que um binário seja totalmente estático: um objeto compartilhado sem interpretador passaria. O job de release compila para os alvos musl e executa o resultado. O build escreve `dist/npm/npm-manifest.json`, que lista os pacotes na ordem de publicação e registra o SHA-256 de cada binário.

`--models <directory>` adiciona um pacote de modelos a cada pacote de plataforma, em `share/sysora/models`, onde o binário procura um pacote quando a sua configuração deixa `models.dir` em um valor padrão que não existe ([ADR 0021](../../docs/adr/0021-model-pack-next-to-the-binary.md)). O diretório contém o `manifest.toml` que `sysora-ml train` escreve e os arquivos de pesos que ele lista, e pode conter um `NOTICE` com atribuições, que também é copiado. Nada mais é copiado. Antes de preparar qualquer coisa, o build recusa um manifesto que não lista nenhum modelo, um arquivo de pesos cujo nome não é um nome de arquivo simples, um arquivo de pesos ausente, um que é um link e um cujo SHA-256 difere do manifesto. Cada pacote de plataforma passa então a listar `share` no seu `files`, e `npm-manifest.json` registra o caminho e o SHA-256 de cada arquivo de modelo preparado, que `publish.js` confere de novo antes de publicar.

```bash
node packages/npm/scripts/build.js --version 0.1.0-alpha.3 --artifacts dist --out dist/npm --models models/sysora-trained
```

Ensaie a publicação sem tocar no registry:

```bash
node packages/npm/scripts/publish.js --manifest dist/npm/npm-manifest.json --dry-run --no-provenance
```

Antes de publicar qualquer coisa, inclusive em um dry run, `publish.js` confere a árvore preparada com o manifesto. O manifesto deve listar o launcher e os pacotes de plataforma deste projeto uma vez cada, com uma única versão e o launcher por último. Todo diretório deve resolver dentro do diretório do manifesto, mesmo por meio de links. Todo `package.json` deve trazer o nome e a versão listados, e todo binário de plataforma deve ser um arquivo regular com o SHA-256 que o build registrou. Depois de cada publicação, o script espera o registry servir o pacote, por 900 segundos por padrão (`--wait`), e tenta de novo os erros do registry dentro desse tempo.

A primeira versão é publicada à mão com o mesmo script, porque o npm só configura um trusted publisher para um pacote que já existe. A `0.1.0-alpha.1` foi publicada assim em 2026-12-14. As versões seguintes devem ser publicadas pelo workflow de release, depois de uma aprovação manual, e esse workflow ainda não rodou. [Distribuição](../../docs/distribution.md#publishing-to-npm) lista o que o mantenedor configura antes.

## Comportamento do launcher {#behavior-of-the-launcher}

- Ele repassa os seus argumentos ao binário sem um shell, e sai com o código de saída do binário, ou morre com o mesmo sinal. Um binário que termina com SIGUSR1 resulta no código de saída 138, sem enviar o sinal de novo, porque um SIGUSR1 sem tratamento iniciaria o inspetor do Node.
- Ele instala os seus handlers de sinais antes de iniciar o binário e repassa SIGHUP, SIGINT, SIGQUIT, SIGTERM, SIGUSR1, SIGUSR2 e SIGALRM. Um sinal que não pode ser entregue é reportado no stderr e não conta como uma falha ao iniciar.
- Ele para com uma mensagem quando o pacote de plataforma está ausente, quando a versão dele não é a do próprio launcher, quando o binário está ausente (código de saída 127) e quando o binário não pode ser executado (código de saída 126, com as causas usuais: as permissões, um mount `noexec`, SELinux ou AppArmor).
- É um processo Node que fica residente ao lado do binário, cerca de 44 MiB com o Node 22.22.2. Ele inicia o binário com as disposições de sinais padrão, então o `nohup` não protege o binário, e o Node decodifica os argumentos como UTF-8. Um serviço deve executar o binário nativo, porque o Node não inicia sob `MemoryDenyWriteExecute=yes`.
- O pacote de código-fonte tem `"os": ["linux"]`, então instalá-lo em outro sistema operacional falha com `EBADPLATFORM`.
