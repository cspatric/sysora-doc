# Modelos de terceros: análisis de licencias {#third-party-models-license-review}

Esta página registra lo que dicen las **fuentes oficiales** sobre la licencia de cada modelo de terceros que Sysora podría usar, qué revisión exacta se comprobó y qué significa eso para una biblioteca de código abierto.

> Este es un análisis de ingeniería, **no asesoría legal**. Pide a alguien calificado que lo revise antes del primer release público.

- **Comprobado el:** 2026-12-11.
- **Fuentes leídas:** los repositorios oficiales de Hugging Face: la ficha del modelo (el front matter YAML y el cuerpo), el archivo `LICENSE` cuando existe y los metadatos de la API de Hugging Face (`sha`, `lastModified`, etiquetas de licencia, número de parámetros).
- **Alcance:** cada veredicto vale **solo para la revisión que se lista abajo**. Las licencias pueden cambiar entre revisiones, así que fija la revisión y vuelve a comprobar antes de cada release.

## En resumen {#bottom-line}

Sí, los modelos preseleccionados pueden usarse en una biblioteca de código abierto Apache-2.0, con estas condiciones:

1. Todo modelo preseleccionado declara **Apache-2.0** (el único modelo con licencia MIT es una base de origen, no un candidato).
2. **Nunca uses** `ibm-research/ttm-research-r2`. Es `cc-by-nc-sa-4.0`, "solo para uso en investigación". Usa `ibm-granite/granite-timeseries-ttm-r2` en su lugar. Las [adiciones del 2026-12-11](#additions-of-2026-12-11) nombran más modelos que no deben usarse, entre ellos TimesFM 3.0.
3. **Descarga bajo demanda por defecto e incluye en el paquete solo lo que se haya ganado su lugar.** Si Sysora descarga los pesos del repositorio original, en una revisión fijada y a petición del usuario, no los redistribuye y asume muchas menos obligaciones. El [ADR 0006](adr/0006-ship-small-models-with-the-install.md) permite incluir un modelo pequeño de terceros en la instalación cuando ha superado los baselines y se cumplen las obligaciones de abajo. Consulta [Patrones de uso](#usage-patterns).
4. Una salvedad abierta: la ficha de `allenai/OLMo-2-0425-1B-Instruct` dice que el modelo está "destinado a la investigación y al uso educativo", junto a su declaración Apache-2.0. No distribuyas derivados de esa variante hasta que esto se aclare.

## Resultados del análisis {#review-results}

| Modelo | Licencia declarada | Archivo `LICENSE` en el repositorio | Base de origen (licencia) | Parámetros | Veredicto |
|---|---|---|---|---|---|
| [sentence-transformers/all-MiniLM-L6-v2](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2) | Apache-2.0 | No encontrado | nreimers/MiniLM-L6-H384-uncased (MIT) | 22.713.728 | OK. Los datos de entrenamiento (unos mil millones de pares de oraciones) se listan sin términos de licencia. |
| [amazon/chronos-bolt-tiny](https://huggingface.co/amazon/chronos-bolt-tiny) | Apache-2.0 | No encontrado | google/t5-efficient-tiny (Apache-2.0) | 8.652.672 | OK para los pesos. La ficha dice que el paquete complementario de GitHub está "destinado a fines de investigación": lee la licencia propia de ese paquete antes de depender de él. |
| [ibm-granite/granite-timeseries-ttm-r2](https://huggingface.co/ibm-granite/granite-timeseries-ttm-r2) | Apache-2.0 | No encontrado | No indicada | 805.280 (la ficha dice "a partir de 1M de parámetros") | OK. **No** lo confundas con `ibm-research/ttm-research-r2` (CC-BY-NC-SA-4.0). |
| [Qwen/Qwen3-4B](https://huggingface.co/Qwen/Qwen3-4B) | Apache-2.0 | Sí, texto estándar de Apache-2.0 ("Copyright 2024 Alibaba Cloud") | Qwen/Qwen3-4B-Base (Apache-2.0) | 4.022.468.096 | OK. |
| [Qwen/Qwen3-1.7B](https://huggingface.co/Qwen/Qwen3-1.7B) | Apache-2.0 | Sí, el mismo texto | Qwen/Qwen3-1.7B-Base (Apache-2.0) | 2.031.739.904 | OK. |
| [Qwen/Qwen3-0.6B](https://huggingface.co/Qwen/Qwen3-0.6B) | Apache-2.0 | Sí, el mismo texto | Qwen/Qwen3-0.6B-Base (no comprobado) | 751.632.384 | OK para el modelo en sí. Solo de referencia, no preseleccionado. |
| [Qwen/Qwen2.5-Coder-1.5B-Instruct](https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct) | Apache-2.0 | Sí, el mismo texto | Qwen/Qwen2.5-Coder-1.5B (Apache-2.0), que a su vez se basa en Qwen/Qwen2.5-1.5B (no comprobado) | 1.543.714.304 | OK. |
| [HuggingFaceTB/SmolLM2-135M-Instruct](https://huggingface.co/HuggingFaceTB/SmolLM2-135M-Instruct) | Apache-2.0 | No encontrado | HuggingFaceTB/SmolLM2-135M (Apache-2.0) | 134.515.008 | OK. El posentrenamiento usó datasets públicos y UltraFeedback (DPO), sin términos de licencia en la ficha. |
| [HuggingFaceTB/SmolLM3-3B](https://huggingface.co/HuggingFaceTB/SmolLM3-3B) | Apache-2.0 | No encontrado | HuggingFaceTB/SmolLM3-3B-Base (Apache-2.0) | 3.075.098.624 | OK. |
| [allenai/OLMo-2-0425-1B](https://huggingface.co/allenai/OLMo-2-0425-1B) | Apache-2.0 | No encontrado | n/a (esta es la base) | 1.484.916.736 | OK. "El código y el modelo se publican bajo Apache 2.0." |
| [allenai/OLMo-2-0425-1B-Instruct](https://huggingface.co/allenai/OLMo-2-0425-1B-Instruct) | Apache-2.0 | No encontrado | allenai/OLMo-2-0425-1B-RLVR1 (un checkpoint intermedio que cita la ficha, no comprobado) | 1.484.916.736 | **Precaución.** La ficha agrega "destinado a la investigación y al uso educativo". Usa el modelo base para nuestro propio ajuste fino y aclara antes de distribuir pesos derivados de Instruct. |
| [ibm-research/ttm-research-r2](https://huggingface.co/ibm-research/ttm-research-r2) | CC-BY-NC-SA-4.0 | No comprobado | n/a | n/a | **No lo uses.** Solo para investigación, no comercial. |

Notas sobre la tabla:

- "No encontrado" para el archivo `LICENSE` significa que no hay ningún archivo con ese nombre exacto en la raíz del repositorio. En los repositorios de SmolLM y OLMo, el listado de archivos de la API lo confirma; en MiniLM, Chronos y TTM solo se probó esa ruta. En esos repositorios, los metadatos de la ficha son la única declaración de licencia.
- Los números de parámetros son los valores exactos de `safetensors.total` de la API de Hugging Face. Las fichas indican cifras redondeadas (por ejemplo "135M", "4,0B").
- "No comprobado" significa que el repositorio de origen no se leyó en este análisis.

## Revisiones fijadas {#pinned-revisions}

El análisis se aplica a estos commits exactos (obtenidos de la API de Hugging Face el 2026-12-11):

| Repositorio | Revisión (`sha`) | Última modificación |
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

Bases de origen que se comprobaron:

| Repositorio | Licencia | Revisión (`sha`) |
|---|---|---|
| nreimers/MiniLM-L6-H384-uncased | MIT | `3276f0fac9d818781d7a1327b3ff818fc4e643c0` |
| google/t5-efficient-tiny | Apache-2.0 | `3441d7e8bf3f89841f366d39452b95200416e4a9` |
| Qwen/Qwen3-4B-Base | Apache-2.0 | `906bfd4b4dc7f14ee4320094d8b41684abff8539` |
| Qwen/Qwen3-1.7B-Base | Apache-2.0 | `ea980cb0a6c2ae4b936e82123acc929f1cec04c1` |
| Qwen/Qwen2.5-Coder-1.5B | Apache-2.0 | `df3ce67c0e24480f20468b6ef2894622d69eb73b` |
| HuggingFaceTB/SmolLM2-135M | Apache-2.0 | `93efa2f097d58c2a74874c7e644dbc9b0cee75a2` |
| HuggingFaceTB/SmolLM3-3B-Base | Apache-2.0 | `d78a42f79198603e614095753484a04c10c2b940` |

## Adiciones del 2026-12-11 {#additions-of-2026-12-11}

Una segunda pasada examinó los modelos de fundación de series temporales para el plano del host y los modelos de lenguaje para el Reasoner y el Coder, para el [plan de investigación](research-plan.md#datasets-and-reference-models). Leyó los **metadatos** de cada repositorio desde la API de Hugging Face, que da la etiqueta de licencia, el número exacto de parámetros, la revisión y la fecha. **No** repitió el análisis completo de la tabla anterior: el texto de la ficha, la base de origen y las declaraciones sobre los datos de entrenamiento aún deben leerse antes de usar cualquiera de estos modelos, incluirlo en el paquete o publicarlo en un derivado.

### Candidatos, metadatos comprobados {#candidates-metadata-checked}

| Repositorio | Licencia declarada | Archivo de licencia en el repositorio | Parámetros | Revisión (`sha`) | Última modificación |
|---|---|---|---|---|---|
| Datadog/Toto-2.0-4m | Apache-2.0 | No encontrado. El repositorio de GitHub `DataDog/toto` es Apache-2.0 | 4.144.448 | `8306a9801cf98c0f5ffe4b2dcc8f496e616d84d9` | 2026-06-04 |
| Datadog/Toto-2.0-22m | Apache-2.0 | No encontrado, como arriba | 21.915.584 | `685e4ae3e2be8d8998025e53dd98e7fdcb296a89` | 2026-06-04 |
| amazon/chronos-3-tiny | Apache-2.0 | No encontrado | 24.742.254 | `2e83f1493447bff4ff28c9e810298afca3d52273` | 2026-12-04 |
| amazon/chronos-2 | Apache-2.0 | No encontrado | 119.477.664 | `29ec3766d36d6f73f0696f85560a422f50e8498c` | 2026-06-05 |
| ibm-granite/granite-timeseries-ttm-r3 | Apache-2.0 | No encontrado | 1.414.514 | `ea17cfd2e3edcaea21eb8dcecd18bf88971482fa` | 2026-07-02 |
| ibm-granite/granite-timeseries-tspulse-r1 | Apache-2.0 | No encontrado | 1.084.330 | `2e64fcdc2a06d3565dfadaf0065c0ab5055f80f2` | 2026-03-07 |
| google/timesfm-2.5-200m-pytorch | Apache-2.0 | No encontrado | 231.289.280 | `1d952420fba87f3c6dee4f240de0f1a0fbc790e3` | 2025-10-02 |
| openbmb/MiniCPM5-2B | Apache-2.0 | No encontrado | 2.516.756.480 | `42433e90dad95123ab87729fd7011e7110629556` | 2026-11-09 |
| ibm-granite/granite-4.2-3b | Apache-2.0 | No encontrado | 3.659.737.600 | `4e9c275e232f10211ec88644d106a1f6a1b60e06` | 2026-10-20 |
| Qwen/Qwen3.5-4B | Apache-2.0 | Sí | 4.659.865.088 | `851bf6e806efd8d0a36b00ddf55e13ccb7b8cd0a` | 2026-03-02 |
| Qwen/Qwen3.5-2B | Apache-2.0 | Sí | 2.274.069.824 | `15852e8c16360a2fea060d615a32b45270f8a8fc` | 2026-03-02 |
| Nanbeige/Nanbeige4.3-3B | Apache-2.0 | No encontrado | 4.169.800.704 | `2840e39d4ab71e0b7fc34c9ee2b3acfcae134a12` | 2026-12-11. Cambió el mismo día en que se leyó, así que fíjalo de nuevo antes de usarlo |
| google/gemma-4-E4B-it | Apache-2.0 | No encontrado | 7.996.156.490 | `4ecc2ba63bcac23ba4a767fc87025b1450f84c9c` | 2026-11-03. Los releases anteriores de Gemma usaban sus propios términos de uso, así que lee esta ficha y su página de licencia completas |
| Qwen/Qwen2.5-Coder-7B-Instruct | Apache-2.0 | Sí | 7.615.616.512 | `c03e6d358207e414f1eca0bb1891e29f1db0e242` | 2025-01-12 |
| SWE-bench/SWE-agent-LM-7B | Apache-2.0 | Sí | 7.615.616.512 | `a44fce0216647696a7437126e82fc1eaa34008d7` | 2025-07-13. Obtenido por ajuste fino de Qwen2.5-Coder-7B-Instruct, según sus metadatos |
| ByteDance-Seed/Seed-Coder-8B-Instruct | MIT | No encontrado | 8.250.462.208 | `1c5af72afa21c22c9272a0b60a3a404195e88fcd` | 2025-06-06 |

Se vieron otros dos repositorios con una etiqueta Apache-2.0 y se les contaron los parámetros: `amazon/chronos-bolt-mini` (21.236.096 parámetros) y `amazon/chronos-3-mini` (46.430.990 parámetros). Necesitan el mismo análisis completo que el de la tabla.

### No usar, comprobados {#do-not-use-checked}

| Repositorio | Licencia declarada | Por qué |
|---|---|---|
| google/timesfm-3.0-pytorch | `timesfm-non-commercial-license-v1.0` | El texto de la licencia limita el uso a fines no comerciales y que no sean de producción, y dice que usar el modelo para entrenar, hacer ajuste fino o destilar otros modelos para uso comercial no es un fin no comercial. Eso lo descarta incluso como teacher |
| Salesforce/moirai-2.0-R-small | CC-BY-NC-4.0 | No comercial |
| NX-AI/TiRex | `nx-ai-community-license` (marcada como "other") | Una licencia comunitaria con condiciones para las organizaciones más grandes. Léela antes de cualquier consideración |
| ibm-research/ttm-research-r2 | CC-BY-NC-SA-4.0 | Ya listado arriba |

Los repositorios de GitHub de varios de estos proyectos son Apache-2.0, mientras que los pesos llevan otra licencia, como muestra el repositorio de TimesFM: `google-research/timesfm` es Apache-2.0 y los pesos de la 3.0 no lo son. La licencia del código no dice nada sobre la licencia de los pesos.

## Usado en el entrenamiento {#used-for-training}

`sysora-ml teach` ([destilación](training.md#distillation-from-a-forecasting-model)) descarga `amazon/chronos-bolt-tiny` en la revisión fijada arriba y puntúa con él las ejecuciones grabadas en la máquina que entrena. Los pesos no se redistribuyen, y ningún modelo de `sysora-trained` se entrenó con un teacher. Las dependencias directas de los extras `train` y `teacher` de `ml/`, que nunca se distribuyen, declaran estas licencias en PyPI, tal como se leyeron el 2026-12-16 para las versiones de `ml/uv.lock`:

| Paquete | Versión | Licencia |
|---|---|---|
| `chronos-forecasting` | 3.0.0 | Apache-2.0, con el texto de Apache-2.0 como `LICENSE` en su repositorio de GitHub |
| `torch` | 2.15.0 | Apache-2.0 AND Apache-2.0 WITH LLVM-exception AND BSD-2-Clause AND BSD-3-Clause AND BSL-1.0 AND ISC AND MIT AND Zlib |
| `numpy` | 2.5.5 | BSD-3-Clause AND 0BSD AND MIT AND Zlib AND CC0-1.0 |

Sus propias dependencias no se revisaron.

## Patrones de uso {#usage-patterns}

### Descargar bajo demanda (la opción por defecto) {#pull-on-demand-the-default}

Conceptual: `sysora models pull` todavía no existe. `sysora models pull <name>` debe descargar los pesos del **repositorio original**, en una **revisión fijada**, y verificar su hash (consulta [distribution.md](distribution.md)). El repositorio propio de Sysora contiene entonces solo el identificador del modelo, la revisión, los hashes esperados y los metadatos de licencia, y nunca los pesos.

- Sysora no redistribuye los pesos, así que las obligaciones del §4 de Apache-2.0 quedan con quien los redistribuya.
- `sysora models list` debería mostrar la licencia y el origen de cada modelo para que los usuarios sepan qué están ejecutando.
- Descarga desde el **publicador original** o desde el repositorio propio de Sysora. Los archivos GGUF de reempaquetadores de terceros (las cifras de tamaño de [models.md](models.md) salen de repositorios así) son repositorios aparte, con sus propios metadatos de licencia y sin garantía sobre cómo se produjeron. Revísalos por separado, o genera el GGUF en el pipeline propio de Sysora a partir del original fijado.

### Redistribuir (incluir en el paquete o publicar nuestros propios derivados) {#redistribute-bundle-or-publish-our-own-derivatives}

El [ADR 0006](adr/0006-ship-small-models-with-the-install.md) permite incluir un modelo pequeño de terceros en la instalación, pero solo cuando su licencia permite la redistribución, este análisis está al día para la revisión fijada y el modelo ha superado un baseline de Sysora o estadístico. El pipeline de release, y no el usuario, descarga los pesos del publicador original en la revisión fijada, los verifica y agrega los avisos que siguen.

Esto se aplica cuando los pesos se distribuyen dentro de un paquete, o cuando publicamos adaptadores de ajuste fino, pesos fusionados o cuantizaciones GGUF de un modelo de terceros. El §4 de Apache-2.0 exige entonces, como mínimo:

- entregar a los destinatarios una copia de la licencia Apache-2.0;
- conservar los avisos de copyright, de patente, de marca y de atribución, y cualquier contenido de `NOTICE`;
- marcar los archivos modificados con avisos destacados de que se cambiaron.

Además:

- La licencia **no concede derechos de marca** (§6). No nombres un derivado como si fuera un release oficial (por ejemplo, como un modelo Qwen oficial). En su lugar, indica en la ficha del modelo el modelo base y la revisión, como linaje.
- Publica una ficha del modelo con el modelo base, la revisión exacta, lo que se cambió, los datos de entrenamiento y sus licencias, y la licencia del resultado. Nunca afirmes un preentrenamiento desde cero para un modelo derivado.
- Incluye en el paquete un archivo `THIRD_PARTY_LICENSES` (o `NOTICE`). El texto de Apache-2.0 se puede copiar de <https://www.apache.org/licenses/LICENSE-2.0>.

## Riesgos residuales e incógnitas {#residual-risks-and-unknowns}

1. **Procedencia de los datos de entrenamiento.** La licencia del modelo cubre los pesos. Por lo general, las fichas no indican las licencias de los datos con los que se entrenaron los modelos (por ejemplo, los pares de oraciones de MiniLM, los datos de DPO de SmolLM2, las mezclas de datos de OLMo). Es un riesgo que el ecosistema acepta de forma general, pero no es una garantía.
2. **Sin archivo `LICENSE` en la mayoría de los repositorios que no son de Qwen.** Los metadatos y el texto de la ficha son las únicas declaraciones. Al redistribuir, copia el texto de la licencia y cualquier atribución de la ficha.
3. **Las fichas no dicen nada sobre los derivados.** Ninguna ficha trata de forma explícita el ajuste fino, la cuantización ni el uso comercial. Bajo Apache-2.0 esto suele estar permitido, sujeto al §4, pero los autores no lo declaran.
4. **Las revisiones cambian.** El análisis cubre solo las revisiones de arriba.
5. **Orígenes sin comprobar.** No se leyeron Qwen3-0.6B-Base ni Qwen2.5-1.5B.
6. **Nuestros propios datos de entrenamiento.** Si los datos sintéticos de entrenamiento se generan con la API de un LLM propietario, comprueba los términos de ese proveedor: muchos restringen el uso de las salidas para desarrollar modelos competidores. El ground truth del Lab, obtenido mediante inyección controlada de fallos, evita la cuestión y debería ser la fuente principal.
7. Los **datasets y benchmarks** listados en [models.md](models.md#datasets-and-references-verify-license-availability-and-fit) no han pasado por un análisis de licencias completo. Las licencias que se leyeron el 2026-12-11 están registradas en el [plan de investigación](research-plan.md#data-for-the-host-plane), cada una marcada como comprobada o como informada.

## Checklist: agregar un modelo {#checklist-adding-a-model}

1. Lee la ficha oficial del modelo y el `LICENSE`. Registra la licencia declarada, la revisión (`sha`) y la fecha.
2. Comprueba la licencia del modelo base de origen. Sube por la cadena hasta donde las fichas la declaren.
3. Busca variantes del mismo modelo que sean solo para investigación o no comerciales, y nunca las uses.
4. Fija la revisión y los hashes de los archivos en el registro de modelos.
5. Decide entre descargar bajo demanda e incluir en el paquete (incluir en el paquete exige las condiciones del [ADR 0006](adr/0006-ship-small-models-with-the-install.md)). Si vas a redistribuir, agrega los avisos descritos arriba.
6. Documenta el linaje y las modificaciones en nuestra propia ficha del modelo.
7. Vuelve a verificar antes de cada release.
