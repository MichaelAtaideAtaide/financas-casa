/* Finanças da Casa — combinação de documentos antes de gravar.
   A nuvem continua com uma linha por bloco (config, lançamentos, cartões…).
   Antes de substituir a linha, o app junta as versões pelo id de cada item. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.FinSync = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const stable = v => {
    if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
    return JSON.stringify(v);
  };
  const same = (a, b) => stable(a) === stable(b);
  const clone = v => v == null ? v : JSON.parse(JSON.stringify(v));
  const rotulo = x => (x && (x.desc || x.nome || x.id)) || 'item';

  function idBanco(b) {
    if (!b) return 'conta-principal';
    if (b.id) return b.id;
    const n = norm(b.conta || '');
    const a = norm(b.agencia || '');
    if (n || a) return 'conta-' + a + '-' + n;
    return 'conta-principal';
  }

  function bancosDe(cfg) {
    if (!cfg) return [];
    if (Array.isArray(cfg.bancos) && cfg.bancos.length) return cfg.bancos.map(b => ({ ...b, id: b.id || idBanco(b) }));
    const b = cfg.banco;
    if (b && (b.conta || b.agencia || b.data || b.nome || b.saldo != null || b.limite)) {
      return [{ id: b.id || idBanco(b), nome: b.nome || 'Conta corrente', saldo: +b.saldo || 0, data: b.data || '', limite: +b.limite || 0, conta: b.conta || '', agencia: b.agencia || '' }];
    }
    return [];
  }

  function index(arr, keyFn) {
    const m = new Map();
    (arr || []).forEach(x => { if (x) m.set(keyFn(x), x); });
    return m;
  }

  function mergeFields(base, local, server) {
    base = base || {}; local = local || {}; server = server || {};
    const keys = new Set([...Object.keys(base), ...Object.keys(local), ...Object.keys(server)]);
    const out = {}; const fields = [];
    keys.forEach(k => {
      const b = base[k], l = local[k], s = server[k];
      if (same(l, s)) { if (l !== undefined) out[k] = clone(l); return; }
      if (same(l, b)) { if (s !== undefined) out[k] = clone(s); return; }
      if (same(s, b)) { if (l !== undefined) out[k] = clone(l); return; }
      fields.push(k);
      if (l !== undefined) out[k] = clone(l);
    });
    return { value: out, fields };
  }

  /* Listas com identidade estável: inclusão nos dois aparelhos convive;
     o mesmo item editado em campos diferentes é juntado; o mesmo campo, não. */
  function mergeEntities(baseArr, localArr, serverArr, keyFn) {
    const b = index(baseArr, keyFn), l = index(localArr, keyFn), s = index(serverArr, keyFn);
    const keys = [], seen = new Set();
    const add = k => { if (k && !seen.has(k)) { seen.add(k); keys.push(k); } };
    (localArr || []).forEach(x => add(keyFn(x)));
    (serverArr || []).forEach(x => add(keyFn(x)));
    (baseArr || []).forEach(x => add(keyFn(x)));
    const items = [], conflicts = [];
    for (const k of keys) {
      const bv = b.get(k), lv = l.get(k), sv = s.get(k);
      if (lv && sv && same(lv, sv)) { items.push(clone(lv)); continue; }
      if (!lv && !sv) continue;
      if (lv && !sv) {
        if (!bv) { items.push(clone(lv)); continue; }
        if (same(lv, bv)) continue;
        conflicts.push({ id: String(k), msg: rotulo(lv) + ': alterado neste aparelho e apagado no outro' });
        items.push(clone(lv));
        continue;
      }
      if (!lv && sv) {
        if (!bv) { items.push(clone(sv)); continue; }
        if (same(sv, bv)) continue;
        conflicts.push({ id: String(k), msg: rotulo(sv) + ': alterado no outro aparelho e apagado neste' });
        items.push(clone(sv));
        continue;
      }
      if (bv && same(lv, bv)) { items.push(clone(sv)); continue; }
      if (bv && same(sv, bv)) { items.push(clone(lv)); continue; }
      const mf = mergeFields(bv || {}, lv, sv);
      if (mf.fields.length) conflicts.push({ id: String(k), msg: rotulo(lv) + ': ' + mf.fields.join(', ') });
      items.push(mf.value);
    }
    return { items, conflicts };
  }

  function mergeMap(base, local, server) {
    base = base || {}; local = local || {}; server = server || {};
    const keys = new Set([...Object.keys(base), ...Object.keys(local), ...Object.keys(server)]);
    const out = {}; const fields = [];
    keys.forEach(k => {
      const b = base[k], l = local[k], s = server[k];
      if (same(l, s)) { if (l !== undefined) out[k] = clone(l); return; }
      if (same(l, b)) { if (s !== undefined) out[k] = clone(s); return; }
      if (same(s, b)) { if (l !== undefined) out[k] = clone(l); return; }
      fields.push(k);
      if (l !== undefined) out[k] = clone(l);
    });
    return { value: out, fields };
  }

  function mergeCats(baseA, localA, serverA) {
    const key = c => norm(c && c.nome);
    const strip = c => { const o = Object.assign({}, c); delete o.subs; return o; };
    const m = mergeEntities((baseA || []).map(strip), (localA || []).map(strip), (serverA || []).map(strip), key);
    const b = index(baseA, key), l = index(localA, key), s = index(serverA, key);
    m.items.forEach(cat => {
      const k = key(cat);
      const sm = mergeEntities((b.get(k) || {}).subs || [], (l.get(k) || {}).subs || [], (s.get(k) || {}).subs || [], sub => norm(sub && sub.nome));
      if (sm.items.length) cat.subs = sm.items;
      sm.conflicts.forEach(c => m.conflicts.push({ id: k + '›' + c.id, msg: (cat.nome || k) + ' › ' + c.msg }));
    });
    return m;
  }

  function mergeOrc(base, local, server, conflicts) {
    base = base || {}; local = local || {}; server = server || {};
    const months = new Set([...Object.keys(base), ...Object.keys(local), ...Object.keys(server)]);
    const out = {};
    months.forEach(m => {
      const mm = mergeMap(base[m], local[m], server[m]);
      if (Object.keys(mm.value).length) out[m] = mm.value;
      mm.fields.forEach(k => conflicts.push({ id: 'orc:' + m + ':' + k, msg: 'Orçamento de ' + m + ' · ' + k + ' alterado nos dois aparelhos' }));
    });
    return out;
  }

  function escalar(base, local, server, campo, conflicts, out) {
    const b = base ? base[campo] : undefined, l = local ? local[campo] : undefined, s = server ? server[campo] : undefined;
    if (same(l, s)) { if (l !== undefined) out[campo] = clone(l); return; }
    if (same(l, b)) { if (s !== undefined) out[campo] = clone(s); return; }
    if (same(s, b)) { if (l !== undefined) out[campo] = clone(l); return; }
    conflicts.push({ id: campo, msg: 'Campo “' + campo + '” alterado nos dois aparelhos' });
    if (l !== undefined) out[campo] = clone(l);
  }

  function mergeConfig(base, local, server) {
    base = base || {}; local = local || {}; server = server || {};
    const conflicts = [];
    const out = {};
    ['reservaMeses', 'chequeMeses', 'regime', 'tema', 'exemplo'].forEach(c => escalar(base, local, server, c, conflicts, out));
    out.migr = Object.assign({}, base.migr, server.migr, local.migr);
    const rg = mergeMap(base.regras, local.regras, server.regras);
    out.regras = rg.value;
    rg.fields.forEach(k => conflicts.push({ id: 'regra:' + k, msg: 'Classificação de “' + k + '” alterada nos dois aparelhos' }));
    const asg = mergeMap(base.assinaturas, local.assinaturas, server.assinaturas);
    out.assinaturas = asg.value;
    asg.fields.forEach(k => conflicts.push({ id: 'assinatura:' + k, msg: 'Gasto repetido “' + k + '” marcado nos dois aparelhos' }));
    out.orcHist = mergeOrc(base.orcHist, local.orcHist, server.orcHist, conflicts);
    const bb = mergeEntities(bancosDe(base), bancosDe(local), bancosDe(server), idBanco);
    out.bancos = bb.items;
    bb.conflicts.forEach(c => conflicts.push(c));
    if (out.bancos[0]) {
      const b = out.bancos[0];
      out.banco = { saldo: +b.saldo || 0, data: b.data || '', limite: +b.limite || 0, conta: b.conta || '', agencia: b.agencia || '', nome: b.nome || 'Conta corrente', id: b.id };
    } else out.banco = null;
    const cats = mergeCats(base.categorias, local.categorias, server.categorias);
    out.categorias = cats.items;
    cats.conflicts.forEach(c => conflicts.push(c));
    const known = new Set(['categorias', 'bancos', 'banco', 'regras', 'assinaturas', 'orcHist', 'migr', 'reservaMeses', 'chequeMeses', 'regime', 'tema', 'exemplo']);
    new Set([...Object.keys(base), ...Object.keys(local), ...Object.keys(server)]).forEach(k => {
      if (!known.has(k)) escalar(base, local, server, k, conflicts, out);
    });
    return { data: out, conflicts };
  }

  function mergeCartoes(base, local, server) {
    base = base || {}; local = local || {}; server = server || {};
    const itens = mergeEntities(base.itens, local.itens, server.itens, x => x.id);
    const compras = mergeEntities(base.compras, local.compras, server.compras, x => x.id);
    const pagas = mergeMap(base.pagas, local.pagas, server.pagas);
    const conflicts = [...itens.conflicts, ...compras.conflicts];
    pagas.fields.forEach(k => conflicts.push({ id: 'paga:' + k, msg: 'Fatura ' + k + ' marcada nos dois aparelhos de jeitos diferentes' }));
    return { data: { itens: itens.items, compras: compras.items, pagas: pagas.value }, conflicts };
  }

  function mergeContas(base, local, server) {
    base = base || {}; local = local || {}; server = server || {};
    const itens = mergeEntities(base.itens, local.itens, server.itens, x => x.id);
    const pags = mergeMap(base.pagamentos, local.pagamentos, server.pagamentos);
    const conflicts = [...itens.conflicts];
    pags.fields.forEach(k => conflicts.push({ id: 'pag:' + k, msg: 'Pagamento ' + k + ' alterado nos dois aparelhos' }));
    return { data: { itens: itens.items, pagamentos: pags.value }, conflicts };
  }

  function lista(base, local, server) {
    const m = mergeEntities((base && base.itens) || [], (local && local.itens) || [], (server && server.itens) || [], x => x && x.id);
    return { data: { itens: m.items }, conflicts: m.conflicts };
  }

  function mergeDoc(kind, base, local, server) {
    if (kind === 'config') return mergeConfig(base, local, server);
    if (kind === 'cartoes') return mergeCartoes(base, local, server);
    if (kind === 'contas') return mergeContas(base, local, server);
    return lista(base, local, server);
  }

  return { mergeDoc, idBanco, bancosDe, stable };
});
