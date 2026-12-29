// Modelos das entregas: o que preencher, com uma orientação curta em cada campo.
// O `id` de cada campo é a chave do que a pessoa escreveu: não muda depois de publicado.
// Os exemplos falam de situações genéricas, sem citar empresa nenhuma.

export const TEMPLATES = {
  'entrega-ficha': {
    when: 'Para quando alguém trouxer um número impressionante: um fornecedor, uma consultoria ou um colega animado. Leva uns quinze minutos e serve para a próxima reunião.',
    fields: [
      { id: 'numero', title: 'O número, como foi dito', help: 'Copie a frase e diga onde apareceu: apresentação, site, conversa.', example: '“Reduz em 77% o tempo de análise de notas”, na apresentação comercial.' },
      { id: 'quem', title: 'Quem mediu', help: 'O próprio fornecedor, o cliente ou alguém de fora? Quem mede ganha algo com o resultado?', example: 'O fornecedor, num cliente que ele escolheu. Sem relatório público.' },
      { id: 'amostra', title: 'Em quantos casos e por quanto tempo', help: 'Dez casos num dia não dizem o mesmo que dez mil em três meses.', example: 'Não informado. Perguntar.' },
      { id: 'base', title: 'Comparado com o quê', help: 'Como era antes, medido do mesmo jeito? Contra um processo ruim, qualquer coisa parece boa.', example: 'Contra a digitação manual, que nós já não fazemos.' },
      { id: 'processo', title: 'Em que tipo de processo', help: 'Parece com o seu? Volume, exceções e qualidade do cadastro mudam tudo.', example: 'Notas de serviço, de um só estado. As nossas são de produto, com regra diferente em cada estado.' },
      { id: 'erro', title: 'O que acontece quando erra', help: 'Quem percebe, quanto custa e como se desfaz?', example: 'Nota classificada errado vira imposto errado. Só se descobre no fechamento.' },
      { id: 'perguntas', title: 'Perguntas para levar', help: 'Cada lacuna acima vira uma pergunta. Três boas valem mais que dez.', example: 'Podemos falar com esse cliente? Quantas notas foram? Quantas ele errou?' },
      { id: 'decisao', title: 'Minha leitura e o próximo passo', help: 'Dá para acreditar, dá para duvidar ou não dá para saber? O que você faria, e quem faz?', example: 'Ainda não dá para saber. Propor um piloto de 30 dias com 500 notas nossas, medido por nós.' },
    ],
    ready: [
      'Todo campo tem uma resposta ou um “não informado” de propósito.',
      'Quem não estava na reunião entende o número e a dúvida.',
      'O próximo passo tem um verbo e um responsável.',
    ],
  },
};

/** Quantos campos já têm texto: { done, total }. */
export function docProgress(itemId, fields = {}) {
  const template = TEMPLATES[itemId];
  return { done: template.fields.filter((f) => fields[f.id]?.trim()).length, total: template.fields.length };
}

/** A entrega como documento, para guardar, colar num e-mail ou levar à reunião. */
export function docMarkdown(itemId, title, fields = {}) {
  const body = TEMPLATES[itemId].fields.map((f) => `## ${f.title}\n\n${fields[f.id]?.trim() || '_Não preenchido._'}`);
  return `# ${title}\n\n${body.join('\n\n')}\n`;
}
