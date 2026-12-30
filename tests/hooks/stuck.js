// Servidor que aceita o pedido e nunca responde. O prazo da página é longo demais para um teste: aqui ele encurta.
window.fetch = () => new Promise(() => {});
const wait = window.setTimeout.bind(window);
window.setTimeout = (fn, ms, ...args) => wait(fn, ms >= 10000 ? 60 : ms, ...args);
