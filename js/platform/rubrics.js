// Autocorreção: o que uma boa resposta traz, para a própria pessoa conferir a dela.
// A lista só aparece depois de escrever, senão vira cola. Cada ponto aponta o cartão que o explica.
// O `id` do ponto fica salvo no que a pessoa marcou: não muda depois de publicado.
//
// Poucos módulos têm lista por enquanto, de propósito: o formato vai ser usado antes de ir para os outros.

const point = (id, text, card) => ({ id, text, card: `t-${card}` });

export const RUBRICS = {
  'explica-restos': [
    point('conta', 'Mostra a conta: três vezes 33,33 dá 99,99, e falta 1 centavo.', 'centavos'),
    point('regra', 'Diz que alguém precisa escolher onde o centavo fica, e dá um exemplo de regra.', 'centavos'),
    point('dois-lados', 'Explica que, com regras diferentes, os dois sistemas estão certos sozinhos e errados juntos.', 'ordem-arredondar'),
    point('ordem', 'Lembra que a ordem de arredondar e somar também muda o total.', 'ordem-arredondar'),
    point('evitar', 'Propõe como evitar a diferença: a mesma regra escrita nos dois sistemas, e alguém que confere.', 'centavos'),
  ],
  'explica-vetores': [
    point('direcao', 'Diz que o produto escalar cresce quando as setas apontam para o mesmo lado e dá zero quando são perpendiculares.', 'produto-escalar'),
    point('tamanho', 'Lembra que ele também cresce com o tamanho das setas, e que isso pode enganar.', 'produto-escalar'),
    point('texto-vetor', 'Conta que cada texto vira uma lista de números, e que textos de sentido parecido apontam para lados parecidos.', 'embedding'),
    point('cosseno', 'Diz como tirar o tamanho da conta: usar o cosseno ou normalizar os vetores antes.', 'normalizar'),
    point('limite', 'Avisa que parecido não quer dizer verdadeiro nem atual.', 'parecido-verdadeiro'),
  ],
  'explica-promessas': [
    point('medido', 'Diz o que um resultado medido tem: amostra, período, método e alguém que mediu.', 'perguntas-metrica'),
    point('base', 'Fala da comparação com o processo de antes. Sem ela, não se sabe nem se houve ganho.', 'linha-base'),
    point('interesse', 'Lembra que quem vende tem interesse no número e escolhe o caso que mostra.', 'perguntas-metrica'),
    point('erro', 'Pergunta o que acontece quando erra, e não só quanto acerta.', 'perguntas-metrica'),
    point('decisao', 'Mostra como isso muda a compra: pedir um piloto medido, ouvir um cliente ou não assinar ainda.', 'perguntas-metrica'),
  ],
};
