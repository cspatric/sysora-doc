# Modelos de terceiros: análise de licenças {#third-party-models-license-review}

Esta página registra o que as **fontes oficiais** dizem sobre a licença de cada modelo de terceiros que o Sysora pode usar, qual revisão exata foi verificada e o que isso significa para uma biblioteca de código aberto.

> Esta é uma análise de engenharia, **não aconselhamento jurídico**. Peça a alguém qualificado que a revise antes do primeiro release público.

- **Verificado em:** 2026-12-11.
- **Fontes lidas:** os repositórios oficiais do Hugging Face: a ficha do modelo (o front matter YAML e o corpo), o arquivo `LICENSE` quando existe e os metadados da API do Hugging Face (`sha`, `lastModified`, tags de licença, contagem de parâmetros).
- **Escopo:** cada veredito vale **apenas para a revisão listada abaixo**. As licenças podem mudar entre revisões, então fixe a revisão e verifique de novo antes de cada release.

## Em resumo {#bottom-line}

Sim, os modelos pré-selecionados podem ser usados em uma biblioteca de código aberto Apache-2.0, com estas condições:

1. Todo modelo pré-selecionado declara **Apache-2.0** (o único modelo com licença MIT é uma base de origem, e não um candidato).
2. **Nunca use** `ibm-research/ttm-research-r2`. Ele é `cc-by-nc-sa-4.0`, "apenas para uso em pesquisa". Use `ibm-granite/granite-timeseries-ttm-r2` no lugar. As [adições de 2026-12-11](#additions-of-2026-12-11) citam mais modelos que não podem ser usados, entre eles o TimesFM 3.0.
3. **Baixe sob demanda por padrão e inclua no pacote apenas o que mereceu seu lugar.** Se o Sysora baixa os pesos do repositório original, em uma revisão fixada e a pedido do usuário, ele não os redistribui e assume muito menos obrigações. O [ADR 0006](adr/0006-ship-small-models-with-the-install.md) permite incluir um modelo pequeno de terceiros na instalação quando ele superou os baselines e as obrigações abaixo são cumpridas. Veja [Padrões de uso](#usage-patterns).
4. Uma ressalva em aberto: a ficha de `allenai/OLMo-2-0425-1B-Instruct` diz que o modelo é "destinado a pesquisa e uso educacional", ao lado de sua declaração Apache-2.0. Não distribua derivados dessa variante até que isso seja esclarecido.

## Resultados da análise {#review-results}

| Modelo | Licença declarada | Arquivo `LICENSE` no repositório | Base de origem (licença) | Parâmetros | Veredito |
|---|---|---|---|---|---|
| [sentence-transformers/all-MiniLM-L6-v2](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2) | Apache-2.0 | Não encontrado | nreimers/MiniLM-L6-H384-uncased (MIT) | 22.713.728 | OK. Os dados de treinamento (cerca de 1 bilhão de pares de frases) são listados sem termos de licença. |
| [amazon/chronos-bolt-tiny](https://huggingface.co/amazon/chronos-bolt-tiny) | Apache-2.0 | Não encontrado | google/t5-efficient-tiny (Apache-2.0) | 8.652.672 | OK para os pesos. A ficha diz que o pacote complementar do GitHub é "destinado a fins de pesquisa": leia a licença própria desse pacote antes de depender dele. |
| [ibm-granite/granite-timeseries-ttm-r2](https://huggingface.co/ibm-granite/granite-timeseries-ttm-r2) | Apache-2.0 | Não encontrado | Não informada | 805.280 (a ficha diz "a partir de 1M de parâmetros") | OK. **Não** confunda com `ibm-research/ttm-research-r2` (CC-BY-NC-SA-4.0). |
| [Qwen/Qwen3-4B](https://huggingface.co/Qwen/Qwen3-4B) | Apache-2.0 | Sim, texto padrão da Apache-2.0 ("Copyright 2024 Alibaba Cloud") | Qwen/Qwen3-4B-Base (Apache-2.0) | 4.022.468.096 | OK. |
| [Qwen/Qwen3-1.7B](https://huggingface.co/Qwen/Qwen3-1.7B) | Apache-2.0 | Sim, o mesmo texto | Qwen/Qwen3-1.7B-Base (Apache-2.0) | 2.031.739.904 | OK. |
| [Qwen/Qwen3-0.6B](https://huggingface.co/Qwen/Qwen3-0.6B) | Apache-2.0 | Sim, o mesmo texto | Qwen/Qwen3-0.6B-Base (não verificado) | 751.632.384 | OK para o modelo em si. Apenas referência, não pré-selecionado. |
| [Qwen/Qwen2.5-Coder-1.5B-Instruct](https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct) | Apache-2.0 | Sim, o mesmo texto | Qwen/Qwen2.5-Coder-1.5B (Apache-2.0), que por sua vez se baseia em Qwen/Qwen2.5-1.5B (não verificado) | 1.543.714.304 | OK. |
| [HuggingFaceTB/SmolLM2-135M-Instruct](https://huggingface.co/HuggingFaceTB/SmolLM2-135M-Instruct) | Apache-2.0 | Não encontrado | HuggingFaceTB/SmolLM2-135M (Apache-2.0) | 134.515.008 | OK. O pós-treinamento usou datasets públicos e o UltraFeedback (DPO), sem termos de licença na ficha. |
| [HuggingFaceTB/SmolLM3-3B](https://huggingface.co/HuggingFaceTB/SmolLM3-3B) | Apache-2.0 | Não encontrado | HuggingFaceTB/SmolLM3-3B-Base (Apache-2.0) | 3.075.098.624 | OK. |
| [allenai/OLMo-2-0425-1B](https://huggingface.co/allenai/OLMo-2-0425-1B) | Apache-2.0 | Não encontrado | n/a (esta é a base) | 1.484.916.736 | OK. "O código e o modelo são publicados sob a Apache 2.0." |
| [allenai/OLMo-2-0425-1B-Instruct](https://huggingface.co/allenai/OLMo-2-0425-1B-Instruct) | Apache-2.0 | Não encontrado | allenai/OLMo-2-0425-1B-RLVR1 (um checkpoint intermediário citado pela ficha, não verificado) | 1.484.916.736 | **Cautela.** A ficha acrescenta "destinado a pesquisa e uso educacional". Use o modelo-base para o nosso próprio ajuste fino e esclareça antes de distribuir pesos derivados do Instruct. |
| [ibm-research/ttm-research-r2](https://huggingface.co/ibm-research/ttm-research-r2) | CC-BY-NC-SA-4.0 | Não verificado | n/a | n/a | **Não use.** Apenas para pesquisa, não comercial. |

Notas sobre a tabela:

- "Não encontrado" para o arquivo `LICENSE` significa que não há nenhum arquivo com esse nome exato na raiz do repositório. Nos repositórios do SmolLM e do OLMo, a listagem de arquivos da API confirma isso; no MiniLM, no Chronos e no TTM, só esse caminho foi tentado. Nesses repositórios, os metadados da ficha são a única declaração de licença.
- As contagens de parâmetros são os valores exatos de `safetensors.total` da API do Hugging Face. As fichas informam números arredondados (por exemplo "135M", "4,0B").
- "Não verificado" significa que o repositório de origem não foi lido nesta análise.

## Revisões fixadas {#pinned-revisions}

A análise vale para estes commits exatos (obtidos da API do Hugging Face em 2026-12-11):

| Repositório | Revisão (`sha`) | Última modificação |
|---|---|---|
| sentence-transformers/all-MiniLM-L6-v2 | `1110a243fdf4706b3f48f1d95db1a4f5529b4d41` | 2026-06-01 |
| amazon/chronos-bolt-tiny | `a0e552de83495b5c28c14c71c374f3e33280b340` | 2025-11-21 |
| ibm-granite/granite-timeseries-ttm-r2 | `d6a79570cac0f33d526601cd3a0fc7c80a8f9a2f` | 2025-02-26 |
| Qwen/Qwen3-4B | `1cfa9a7208912126459214e8b04321603b3df60c` | 2025-07-26 |
| Qwen/Qwen3-1.7B | `70d244cc86ccca08cf5af4e1e306ecf908b1ad5e` | 2025-07-26 |
| Qwen/Qwen3-0.6B | `c1899de289a04d12100db370d81485cdf75e47ca` | 2025-07-26 |
| Qwen/Qwen2.5-Coder-1.5B-Instruct | `2e1fd397ee46e1388853d2af2c993145b0f1098a` | 2025-01-12 |
| HuggingFaceTB/SmolLM2-135M-Instruct | `12fd25f77366fa6b3b4b768ec3050bf629380bac` | 2025-09-22 |
| HuggingFaceTB/SmolLM3-3B | `a07cc9a04f16550a088caea529712d1d335b0ac1` | 2025-09-10 |
| allenai/OLMo-2-0425-1B | `a1847dff35000b4271fa70afc5db10fd29fedbdf` | 2025-05-28 |
| allenai/OLMo-2-0425-1B-Instruct | `48d788eca847d4d7548f375ad03d3c9312f6139e` | 2025-04-30 |

Bases de origem que foram verificadas:

| Repositório | Licença | Revisão (`sha`) |
|---|---|---|
| nreimers/MiniLM-L6-H384-uncased | MIT | `3276f0fac9d818781d7a1327b3ff818fc4e643c0` |
| google/t5-efficient-tiny | Apache-2.0 | `3441d7e8bf3f89841f366d39452b95200416e4a9` |
| Qwen/Qwen3-4B-Base | Apache-2.0 | `906bfd4b4dc7f14ee4320094d8b41684abff8539` |
| Qwen/Qwen3-1.7B-Base | Apache-2.0 | `ea980cb0a6c2ae4b936e82123acc929f1cec04c1` |
| Qwen/Qwen2.5-Coder-1.5B | Apache-2.0 | `df3ce67c0e24480f20468b6ef2894622d69eb73b` |
| HuggingFaceTB/SmolLM2-135M | Apache-2.0 | `93efa2f097d58c2a74874c7e644dbc9b0cee75a2` |
| HuggingFaceTB/SmolLM3-3B-Base | Apache-2.0 | `d78a42f79198603e614095753484a04c10c2b940` |

## Adições de 2026-12-11 {#additions-of-2026-12-11}

Uma segunda passada examinou modelos de fundação de séries temporais para o plano do host e modelos de linguagem para o Reasoner e o Coder, para o [plano de pesquisa](research-plan.md#datasets-and-reference-models). Ela leu os **metadados** de cada repositório pela API do Hugging Face, que informa a tag de licença, a contagem exata de parâmetros, a revisão e a data. Ela **não** repetiu a análise completa da tabela acima: o texto da ficha, a base de origem e as declarações sobre os dados de treinamento ainda precisam ser lidos antes que qualquer um desses modelos seja usado, incluído no pacote ou publicado em um derivado.

### Candidatos, metadados verificados {#candidates-metadata-checked}

| Repositório | Licença declarada | Arquivo de licença no repositório | Parâmetros | Revisão (`sha`) | Última modificação |
|---|---|---|---|---|---|
| Datadog/Toto-2.0-4m | Apache-2.0 | Não encontrado. O repositório do GitHub `DataDog/toto` é Apache-2.0 | 4.144.448 | `8306a9801cf98c0f5ffe4b2dcc8f496e616d84d9` | 2026-06-04 |
| Datadog/Toto-2.0-22m | Apache-2.0 | Não encontrado, como acima | 21.915.584 | `685e4ae3e2be8d8998025e53dd98e7fdcb296a89` | 2026-06-04 |
| amazon/chronos-3-tiny | Apache-2.0 | Não encontrado | 24.742.254 | `2e83f1493447bff4ff28c9e810298afca3d52273` | 2026-12-04 |
| amazon/chronos-2 | Apache-2.0 | Não encontrado | 119.477.664 | `29ec3766d36d6f73f0696f85560a422f50e8498c` | 2026-06-05 |
| ibm-granite/granite-timeseries-ttm-r3 | Apache-2.0 | Não encontrado | 1.414.514 | `ea17cfd2e3edcaea21eb8dcecd18bf88971482fa` | 2026-07-02 |
| ibm-granite/granite-timeseries-tspulse-r1 | Apache-2.0 | Não encontrado | 1.084.330 | `2e64fcdc2a06d3565dfadaf0065c0ab5055f80f2` | 2026-03-07 |
| google/timesfm-2.5-200m-pytorch | Apache-2.0 | Não encontrado | 231.289.280 | `1d952420fba87f3c6dee4f240de0f1a0fbc790e3` | 2025-10-02 |
| openbmb/MiniCPM5-2B | Apache-2.0 | Não encontrado | 2.516.756.480 | `42433e90dad95123ab87729fd7011e7110629556` | 2026-11-09 |
| ibm-granite/granite-4.2-3b | Apache-2.0 | Não encontrado | 3.659.737.600 | `4e9c275e232f10211ec88644d106a1f6a1b60e06` | 2026-10-20 |
| Qwen/Qwen3.5-4B | Apache-2.0 | Sim | 4.659.865.088 | `851bf6e806efd8d0a36b00ddf55e13ccb7b8cd0a` | 2026-03-02 |
| Qwen/Qwen3.5-2B | Apache-2.0 | Sim | 2.274.069.824 | `15852e8c16360a2fea060d615a32b45270f8a8fc` | 2026-03-02 |
| Nanbeige/Nanbeige4.3-3B | Apache-2.0 | Não encontrado | 4.169.800.704 | `2840e39d4ab71e0b7fc34c9ee2b3acfcae134a12` | 2026-12-11. Mudou no mesmo dia em que foi lido, então fixe-o de novo antes de usar |
| google/gemma-4-E4B-it | Apache-2.0 | Não encontrado | 7.996.156.490 | `4ecc2ba63bcac23ba4a767fc87025b1450f84c9c` | 2026-11-03. Os releases anteriores do Gemma usavam termos de uso próprios, então leia esta ficha e a página de licença dela por inteiro |
| Qwen/Qwen2.5-Coder-7B-Instruct | Apache-2.0 | Sim | 7.615.616.512 | `c03e6d358207e414f1eca0bb1891e29f1db0e242` | 2025-01-12 |
| SWE-bench/SWE-agent-LM-7B | Apache-2.0 | Sim | 7.615.616.512 | `a44fce0216647696a7437126e82fc1eaa34008d7` | 2025-07-13. Obtido por ajuste fino do Qwen2.5-Coder-7B-Instruct, segundo seus metadados |
| ByteDance-Seed/Seed-Coder-8B-Instruct | MIT | Não encontrado | 8.250.462.208 | `1c5af72afa21c22c9272a0b60a3a404195e88fcd` | 2025-06-06 |

Outros dois repositórios apareceram com uma tag Apache-2.0 e tiveram os parâmetros contados: `amazon/chronos-bolt-mini` (21.236.096 parâmetros) e `amazon/chronos-3-mini` (46.430.990 parâmetros). Eles precisam da mesma análise completa que a da tabela.

### Não usar, verificados {#do-not-use-checked}

| Repositório | Licença declarada | Por quê |
|---|---|---|
| google/timesfm-3.0-pytorch | `timesfm-non-commercial-license-v1.0` | O texto da licença limita o uso a fins não comerciais e fora de produção, e diz que usar o modelo para treinar, fazer ajuste fino ou destilar outros modelos para uso comercial não é um fim não comercial. Isso o descarta até como teacher |
| Salesforce/moirai-2.0-R-small | CC-BY-NC-4.0 | Não comercial |
| NX-AI/TiRex | `nx-ai-community-license` (marcada como "other") | Uma licença comunitária com condições para organizações maiores. Leia-a antes de qualquer consideração |
| ibm-research/ttm-research-r2 | CC-BY-NC-SA-4.0 | Já listado acima |

Os repositórios do GitHub de vários desses projetos são Apache-2.0, enquanto os pesos têm outra licença, como mostra o repositório do TimesFM: `google-research/timesfm` é Apache-2.0 e os pesos da 3.0 não são. A licença do código não diz nada sobre a licença dos pesos.

## Usado no treinamento {#used-for-training}

`sysora-ml teach` ([destilação](training.md#distillation-from-a-forecasting-model)) baixa `amazon/chronos-bolt-tiny` na revisão fixada acima e pontua as execuções gravadas com ele na máquina que treina. Os pesos não são redistribuídos, e nenhum modelo de `sysora-trained` foi treinado com um teacher. As dependências diretas dos extras `train` e `teacher` de `ml/`, que nunca são distribuídos, declaram estas licenças no PyPI, conforme lidas em 2026-12-16 para as versões de `ml/uv.lock`:

| Pacote | Versão | Licença |
|---|---|---|
| `chronos-forecasting` | 3.0.0 | Apache-2.0, com o texto da Apache-2.0 como `LICENSE` no seu repositório do GitHub |
| `torch` | 2.15.0 | Apache-2.0 AND Apache-2.0 WITH LLVM-exception AND BSD-2-Clause AND BSD-3-Clause AND BSL-1.0 AND ISC AND MIT AND Zlib |
| `numpy` | 2.5.5 | BSD-3-Clause AND 0BSD AND MIT AND Zlib AND CC0-1.0 |

As dependências delas não foram revisadas.

## Padrões de uso {#usage-patterns}

### Baixar sob demanda (o padrão) {#pull-on-demand-the-default}

Conceptual: `sysora models pull` ainda não existe. `sysora models pull <name>` deve baixar os pesos do **repositório original**, em uma **revisão fixada**, e verificar o hash deles (veja [distribution.md](distribution.md)). O repositório do próprio Sysora passa então a conter apenas o identificador do modelo, a revisão, os hashes esperados e os metadados de licença, e nunca os pesos.

- O Sysora não redistribui os pesos, então as obrigações do §4 da Apache-2.0 ficam com quem os redistribui.
- `sysora models list` deve mostrar a licença e a origem de cada modelo, para que os usuários saibam o que estão executando.
- Baixe do **publicador original** ou do repositório do próprio Sysora. Arquivos GGUF de reempacotadores de terceiros (os valores de tamanho em [models.md](models.md) vêm de repositórios assim) são repositórios separados, com metadados de licença próprios e sem garantia sobre como foram produzidos. Revise-os separadamente ou gere o GGUF no pipeline do próprio Sysora a partir do original fixado.

### Redistribuir (incluir no pacote ou publicar nossos próprios derivados) {#redistribute-bundle-or-publish-our-own-derivatives}

O [ADR 0006](adr/0006-ship-small-models-with-the-install.md) permite incluir um modelo pequeno de terceiros na instalação, mas só quando a licença dele permite a redistribuição, esta análise está atualizada para a revisão fixada e o modelo superou um baseline do Sysora ou estatístico. O pipeline de release, e não o usuário, baixa os pesos do publicador original na revisão fixada, os verifica e acrescenta os avisos abaixo.

Isso vale quando os pesos são distribuídos dentro de um pacote, ou quando publicamos adaptadores de ajuste fino, pesos mesclados ou quantizações GGUF de um modelo de terceiros. O §4 da Apache-2.0 exige então, no mínimo:

- entregar aos destinatários uma cópia da licença Apache-2.0;
- manter os avisos de copyright, de patente, de marca e de atribuição, e qualquer conteúdo de `NOTICE`;
- marcar os arquivos modificados com avisos em destaque de que foram alterados.

Além disso:

- A licença **não concede direitos de marca** (§6). Não nomeie um derivado como se fosse um release oficial (por exemplo, como um modelo Qwen oficial). Em vez disso, cite na ficha do modelo o modelo-base e a revisão, como linhagem.
- Publique uma ficha do modelo com o modelo-base, a revisão exata, o que foi alterado, os dados de treinamento e suas licenças, e a licença do resultado. Nunca afirme pré-treinamento do zero para um modelo derivado.
- Inclua no pacote um arquivo `THIRD_PARTY_LICENSES` (ou `NOTICE`). O texto da Apache-2.0 pode ser copiado de <https://www.apache.org/licenses/LICENSE-2.0>.

## Riscos residuais e incógnitas {#residual-risks-and-unknowns}

1. **Procedência dos dados de treinamento.** A licença do modelo cobre os pesos. As fichas em geral não informam as licenças dos dados com que os modelos foram treinados (por exemplo, os pares de frases do MiniLM, os dados de DPO do SmolLM2, as misturas de dados do OLMo). É um risco que o ecossistema aceita de modo geral, mas isso não é uma garantia.
2. **Sem arquivo `LICENSE` na maioria dos repositórios que não são do Qwen.** Os metadados e o texto da ficha são as únicas declarações. Ao redistribuir, copie o texto da licença e qualquer atribuição da ficha.
3. **As fichas não dizem nada sobre derivados.** Nenhuma ficha trata explicitamente de ajuste fino, quantização ou uso comercial. Pela Apache-2.0 isso costuma ser permitido, sujeito ao §4, mas os autores não o declaram.
4. **As revisões mudam.** A análise cobre apenas as revisões acima.
5. **Origens não verificadas.** Qwen3-0.6B-Base e Qwen2.5-1.5B não foram lidos.
6. **Nossos próprios dados de treinamento.** Se dados sintéticos de treinamento forem gerados com a API de um LLM proprietário, verifique os termos desse provedor: muitos restringem o uso das saídas para desenvolver modelos concorrentes. O ground truth do Lab, obtido por injeção controlada de falhas, evita a questão e deve ser a fonte principal.
7. Os **datasets e benchmarks** listados em [models.md](models.md#datasets-and-references-verify-license-availability-and-fit) não passaram por uma análise de licença completa. As licenças que foram lidas em 2026-12-11 estão registradas no [plano de pesquisa](research-plan.md#data-for-the-host-plane), cada uma marcada como verificada ou como relatada.

## Checklist: adicionar um modelo {#checklist-adding-a-model}

1. Leia a ficha oficial do modelo e o `LICENSE`. Registre a licença declarada, a revisão (`sha`) e a data.
2. Verifique a licença do modelo-base de origem. Suba a cadeia até onde as fichas a declararem.
3. Procure variantes do mesmo modelo que sejam só para pesquisa ou não comerciais, e nunca as use.
4. Fixe a revisão e os hashes dos arquivos no registro de modelos.
5. Decida entre baixar sob demanda e incluir no pacote (incluir no pacote exige as condições do [ADR 0006](adr/0006-ship-small-models-with-the-install.md)). Se for redistribuir, acrescente os avisos descritos acima.
6. Documente a linhagem e as modificações na nossa própria ficha do modelo.
7. Verifique de novo antes de cada release.
