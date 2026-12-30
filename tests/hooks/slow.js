// Rede tão lenta que cada passo leva três minutos, e a busca ainda falha no fim.
const clock = Date.now.bind(Date);
let late = 0;
Date.now = () => clock() + (late += 180000);
window.fetch = () => new Promise((_, fail) => setTimeout(() => fail(new Error('sem rede')), 40));
