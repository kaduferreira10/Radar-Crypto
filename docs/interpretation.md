# Interpretação em linguagem simples

O pacote `packages/interpretation` transforma uma análise do motor em um resumo
em português simples. Hoje existe só o **intérprete por regras** (`kind: 'rules'`),
que é gratuito, determinístico e não usa IA: a mesma análise sempre gera o mesmo
texto.

## O que o resumo contém

- `summary`: uma ou duas frases com a direção, o alinhamento (score 0–100) e a
  contagem de fatores a favor, contra e neutros.
- `supporting`, `opposing`, `neutral`: uma frase por fator, com o valor usado.
- `limitations`: cobertura de dados, fatores indisponíveis, ausência de
  derivativos e alertas da análise.

O texto descreve o que os dados mostram. Ele não recomenda compra ou venda, não
fala em probabilidade e não promete resultado. Um filtro (`findForbiddenTerm`)
bloqueia termos proibidos; se algum aparecer, a API devolve `summary: null` em vez
do texto.

## Versionamento

`RULES_VERSION` (hoje `1.1.0`; a 1.1.0 trocou "alta/baixa" por leitura positiva/negativa) acompanha cada resumo. Mudou uma frase ou uma
regra, a versão sobe. Os limiares vêm de `ENGINE_CONFIG`, então o texto usa os
mesmos cortes do motor.

## IA no futuro

A interface `Interpreter` é a mesma para regras e para IA. Um provedor de IA
(proposta 0004, ainda não aprovada) devolveria o mesmo formato com `kind: 'ai'`,
e o frontend já mostra um aviso diferente nesse caso. Nada de IA está instalado.
