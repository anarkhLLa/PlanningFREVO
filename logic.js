/* Logique partagée entre la page et le service worker (notifications). */
(function (g) {
  const RANK = { red: 0, orange: 1, yellow: 2, white: 3 };

  // Ancien format (t.date) -> nouveau (t.slots = jours de travail, t.needs = besoins)
  function migrate(st) {
    st.tasks = st.tasks || []; st.waits = st.waits || [];
    for (const t of st.tasks) {
      if (!Array.isArray(t.slots)) {
        t.slots = [{ d: t.date || null, ok: t.status === 'done', o: t.order || 0 }];
        delete t.date; delete t.order;
      }
      if (!t.slots.length) t.slots.push({ d: null, ok: false, o: 0 });
      if (!Array.isArray(t.needs)) t.needs = [];
    }
    return st;
  }

  function summary(st, today) {
    migrate(st);
    const act = st.tasks.filter(x => x.status === 'todo' || x.status === 'blocked');
    const sort = (a, b) => RANK[a.prio] - RANK[b.prio];
    const past = x => x.slots.some(s => s.d && s.d < today && !s.ok);
    const late = act.filter(x => x.hard && past(x)).sort(sort);
    const carry = act.filter(x => !x.hard && past(x));
    const tod = act.filter(x => x.slots.some(s => s.d === today && !s.ok)).sort(sort);
    const arr = st.waits.filter(w => w.date && w.date <= today);
    const rdv = (st.rdvs || []).filter(r => r.date === today).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
    const needT = act.filter(x => x.needs.some(n => !n.ok)).sort(sort);
    const nNeeds = needT.reduce((k, x) => k + x.needs.filter(n => !n.ok).length, 0);
    const name = x => x.title + (x.status === 'blocked' ? ' (bloquée)' : x.prio === 'red' ? ' (urgent)' : '');
    const inToday = new Set(tod);
    const carryOnly = carry.filter(x => !inToday.has(x));
    const blocks = [], parts = [];
    const list = (head, items, max = 6) => {
      if (!items.length) return;
      const shown = items.slice(0, max).map(x => '– ' + x);
      if (items.length > max) shown.push(`  et ${items.length - max} autre${items.length - max > 1 ? 's' : ''}`);
      blocks.push(head + '\n' + shown.join('\n'));
    };
    list('RENDEZ-VOUS', rdv.map(r => (r.time ? r.time + '  ' : '') + r.title + (r.place ? ' · ' + r.place : '')));
    list('ÉCHÉANCE DÉPASSÉE', late.map(name));
    list("AUJOURD'HUI", tod.map(name));
    list('COLIS ATTENDUS', arr.map(w => w.title));
    list('À ACHETER', needT.flatMap(x => x.needs.filter(n => !n.ok).map(n => n.text)));
    if (carryOnly.length) blocks.push('À REPRENDRE, SANS PRESSION\n– ' + carryOnly.slice(0, 4).map(x => x.title).join(', ') + (carryOnly.length > 4 ? ` + ${carryOnly.length - 4}` : ''));
    if (rdv.length) parts.push(`${rdv.length} RDV`);
    if (tod.length) parts.push(`${tod.length} tâche${tod.length > 1 ? 's' : ''}`);
    if (late.length) parts.push(`${late.length} en retard`);
    if (arr.length) parts.push(`${arr.length} colis`);
    if (nNeeds) parts.push(`${nNeeds} à acheter`);
    return {
      count: rdv.length + late.length + tod.length + arr.length + needT.length,
      title: parts.length ? "Aujourd'hui · " + parts.join(', ') : 'Planning',
      body: blocks.join('\n\n')
    };
  }

  g.PlanningLogic = { migrate, summary, RANK };
})(self);
