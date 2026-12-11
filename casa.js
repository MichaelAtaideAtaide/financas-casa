/* Cálculos do plano de gastos, do caixa e dos gastos repetidos.
   Não grava nada: só lê listas que o app já tem. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.Casa = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  function planoGastos(o) {
    const realizada = +o.rendaRealizada || 0;
    const prevista = +o.rendaPrevista || 0;
    const usaPrevista = realizada <= 0 && prevista > 0;
    const renda = usaPrevista ? prevista : realizada;
    const despesas = +o.despesas || 0;
    const contasAbertas = +o.contasAbertas || 0;
    const livre = Math.round((renda - despesas - contasAbertas) * 100) / 100;
    let dias = null;
    const hoje = o.hoje || '';
    const mes = o.mes || '';
    if (hoje.slice(0, 7) === mes && /^\d{4}-\d{2}-\d{2}$/.test(hoje)) {
      const fim = new Date(+mes.slice(0, 4), +mes.slice(5, 7), 0).getDate();
      dias = fim - (+hoje.slice(8, 10)) + 1;
      if (dias < 1) dias = 1;
    }
    const porDia = dias ? Math.round(livre / dias * 100) / 100 : null;
    return { renda, prevista: usaPrevista, despesas, contasAbertas, livre, dias, porDia };
  }

  function projetarCaixa(saldoInicial, eventos) {
    let saldo = Math.round((+saldoInicial || 0) * 100) / 100;
    return (eventos || []).map(e => {
      saldo = Math.round((saldo + (+e.valor || 0)) * 100) / 100;
      return { data: e.data, nome: e.nome, valor: +e.valor || 0, depois: saldo };
    });
  }

  function detectarAssinaturas(movs, norm) {
    const normal = typeof norm === 'function' ? norm : s => String(s || '').toLowerCase().trim();
    const grupos = new Map();
    for (const m of movs || []) {
      const chave = normal(m.desc || '').replace(/\b(www|com|br|net|app|io)\b/g, ' ').replace(/[^a-z0-9\s]/g, ' ').replace(/\b\d{2,}\b/g, ' ').replace(/\s+/g, ' ').trim();
      if (chave.length < 4) continue;
      if (!grupos.has(chave)) grupos.set(chave, []);
      grupos.get(chave).push(m);
    }
    const out = [];
    for (const [chave, itens] of grupos) {
      const meses = new Set(itens.map(i => String(i.data || '').slice(0, 7)).filter(x => /^\d{4}-\d{2}$/.test(x)));
      if (meses.size < 2) continue;
      const vals = itens.map(i => Math.abs(+i.valor || 0)).filter(v => v > 0).sort((a, b) => a - b);
      if (vals.length < 2) continue;
      const med = vals[Math.floor((vals.length - 1) / 2)];
      const parecidos = vals.filter(v => Math.abs(v - med) <= Math.max(1, med * 0.2));
      if (parecidos.length < 2 || med <= 0) continue;
      const ordenados = itens.slice().sort((a, b) => String(b.data).localeCompare(String(a.data)));
      out.push({
        chave,
        nome: ordenados[0].desc || chave,
        tipico: Math.round(med * 100) / 100,
        vezes: parecidos.length,
        meses: meses.size,
        ultima: ordenados[0].data || '',
        anual: Math.round(med * 12 * 100) / 100
      });
    }
    out.sort((a, b) => b.tipico - a.tipico);
    return out;
  }

  return { planoGastos, projetarCaixa, detectarAssinaturas };
});
