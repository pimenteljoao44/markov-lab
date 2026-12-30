// Usado só pelos testes: falha na primeira vez e funciona na segunda, como uma página que juntou módulos velhos com novos.
const KEY = 'teste:instavel';
if (!sessionStorage.getItem(KEY)) {
  sessionStorage.setItem(KEY, '1');
  throw new Error('falha proposital do teste, na primeira vez');
}
document.documentElement.dataset.ready = '1';
