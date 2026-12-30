// O manual inventado e as perguntas. Cada frase é um pedaço que pode ser cortado; o assunto diz onde o corte faz sentido.
// As perguntas em dobro são a lição: `ask` foi escrita por quem conhece o manual, `client` por quem nunca o viu.
const SECTIONS = {
  'Devolução': ['A devolução de mercadoria começa com um pedido do cliente por escrito.', 'O prazo é de sete dias corridos, contados da entrega.', 'Passado esse tempo, só a gerência comercial pode autorizar.', 'O frete de volta é pago por quem errou.'],
  'Avaria no transporte': ['Produto danificado no transporte se anota no canhoto, na frente do motorista.', 'Sem a anotação, a transportadora não paga o prejuízo.', 'Tire três fotos e mande no mesmo dia.', 'A troca sai em até dois dias úteis.'],
  'Cancelamento': ['O pedido pode ser cancelado sem custo até a separação.', 'Depois disso, cobra-se dez por cento do valor.', 'Carga que já saiu não se cancela: vira devolução.'],
  'Boleto': ['Boleto vencido há menos de trinta dias é reemitido pelo atendimento.', 'Acima disso, quem decide é o financeiro.', 'A multa é de dois por cento, mais juros de um por cento ao mês.', 'Nunca passe o código de barras por telefone.'],
  'Desconto': ['Desconto de até cinco por cento é dado pelo vendedor.', 'Entre cinco e dez, precisa do supervisor.', 'Mais que isso, só a diretoria.'],
  'Entrega': ['A entrega na capital leva dois dias úteis.', 'No interior, são cinco.', 'Se ninguém receber, o motorista volta uma vez, sem cobrar.', 'A terceira tentativa é paga pelo cliente.'],
  'Crédito': ['O limite de crédito é revisto a cada seis meses.', 'Cliente com título atrasado fica bloqueado para novos pedidos.', 'O desbloqueio sai no dia seguinte ao pagamento.'],
  'Garantia': ['A garantia é de um ano para defeito de fabricação.', 'Mau uso não entra.', 'O cliente leva o produto à assistência com a nota fiscal.'],
};
export const MANUAL = {
  sentences: Object.values(SECTIONS).flat(),
  sections: Object.entries(SECTIONS).flatMap(([name, list]) => list.map(() => name)),
};
const at = (start) => MANUAL.sentences.findIndex((s) => s.startsWith(start));

/** Doze perguntas com resposta no manual: a frase certa, a pergunta de quem o escreveu e a de um cliente. */
export const QUESTIONS = [
  ['O prazo é de sete', 'Qual é o prazo para devolução de mercadoria?', 'Até quando posso mandar de volta?'],
  ['Passado esse tempo', 'Quem autoriza uma devolução fora do prazo?', 'Já passou de uma semana, ainda posso devolver?'],
  ['Sem a anotação', 'O que acontece se o dano não for anotado no canhoto?', 'Esqueci de escrever no canhoto que veio batido. E agora?'],
  ['Depois disso, cobra', 'Quanto custa cancelar o pedido depois da separação?', 'Desisti da compra e já separaram. Pago alguma coisa?'],
  ['Carga que já saiu', 'Dá para cancelar carga que já saiu?', 'O caminhão já foi. Dá para desistir?'],
  ['Acima disso', 'Quem decide sobre boleto vencido há mais de trinta dias?', 'Meu boleto venceu faz dois meses. Com quem eu falo?'],
  ['A multa é', 'Qual é a multa do boleto vencido?', 'Quanto pago a mais se atrasar o boleto?'],
  ['Entre cinco', 'Quem aprova desconto de oito por cento?', 'Quero 8% de abatimento. Quem libera?'],
  ['No interior', 'Quantos dias leva a entrega no interior?', 'Moro longe da capital. Quando chega?'],
  ['O desbloqueio', 'Quando sai o desbloqueio do cliente com título atrasado?', 'Já paguei. Quando volto a comprar?'],
  ['Mau uso', 'A garantia cobre mau uso?', 'Quebrou porque eu usei errado. Vocês consertam?'],
  ['Produto danificado', 'A mercadoria chegou quebrada. O que eu faço?', 'A mercadoria chegou quebrada. O que eu faço?'],
].map(([start, ask, client]) => ({ answer: at(start), ask, client }));

/** Perguntas que o manual não responde e que mesmo assim trazem um trecho parecido. São as que enganam. */
export const NO_ANSWER = ['Aceitam cartão de crédito?', 'Quanto custa a entrega na capital?', 'Qual é o limite de crédito de um cliente novo?', 'Posso estender a garantia por mais um ano?'];
