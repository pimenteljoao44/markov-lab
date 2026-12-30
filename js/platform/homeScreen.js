// O caderno aberto pelo ícone da Tela de Início do iPhone e do iPad. Lá ele é outro lugar: guarda o progresso separado
// do navegador, não tem botão de voltar nem de recarregar, e baixar um arquivo pode deixar a pessoa numa tela sem saída.
import { toast } from '../components/Toast.js';

/**
 * O caderno abriu pelo ícone, na Tela de Início ou na Dock do Mac, e por isso guarda tudo separado do navegador? Só a Apple
 * tem `standalone`: no Android e no Chrome instalado, o armazenamento é o mesmo do navegador, e não há o que explicar.
 */
export const apart = () => navigator.standalone === true;
const touch = () => navigator.maxTouchPoints > 1;
export const inAppleBrowser = () => navigator.standalone === false && touch();

const REOPEN = 2000; // tempo de a folha cobrir a tela: antes disso, outro toque é o resto de um toque duplo
let opened = -REOPEN; // no relógio da página, que não anda para trás quando a hora do aparelho muda

/**
 * Entrega um arquivo de texto à pessoa, sem passar por servidor: pela pasta de downloads ou, no ícone, pela folha de
 * compartilhar, onde ela escolhe "Salvar em Arquivos". `done` recebe onde o arquivo ficou. Na folha, só é chamado se ele
 * saiu: quem desiste no meio não pode ler que a cópia está guardada. No download o navegador não conta o que houve, então
 * `done` não é prova: nada se apaga por causa dele sem a pessoa dizer que tem o arquivo.
 */
export function saveFile(name, text, type, done = () => {}) {
  if (apart() && touch()) {
    const files = [new File([text], name, { type })];
    if (navigator.canShare?.({ files })) {
      if (performance.now() - opened < REOPEN) return;
      opened = performance.now();
      navigator.share({ files }).then(
        () => {
          opened = -REOPEN;
          done('no lugar que você escolheu');
        },
        (e) => {
          opened = -REOPEN;
          if (e.name === 'AbortError') return; // fechou a folha sem escolher nada
          toast('O arquivo não saiu', { type: 'warn', sub: 'Toque de novo. Se a folha de compartilhar não abrir, recomece o caderno: feche e abra outra vez pelo ícone.', timeout: 10000 });
        }
      );
      return;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000); // o Safari só busca o arquivo depois de a pessoa permitir o download
  done('na pasta de downloads');
}
