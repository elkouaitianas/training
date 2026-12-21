// Il piano è la fonte delle dipendenze. Non modificare la cronologia in caso di variazioni.
export function plan(markdown) {
  const tasks = [];
  for (const line of markdown.split('\n').filter((l) => /^\| T-\d+ /.test(l))) {
    const [, id, role, title, , requires] = line.split('|').map((s) => s.trim());
    if (!/^T-\d{3}$/.test(id) || tasks.some((t) => t.id === id))
      throw Error('ID non valido o duplicato ' + id);
    const deps = [];
    if (['tutte', 'tutti'].includes(requires)) deps.push(...tasks.map((t) => t.id));
    else if (requires !== '—') {
      for (const part of requires.split(/,\s*/)) {
        const m = part.match(/^T-(\d{3})(?:…T-(\d{3}))?$/);
        if (!m || Number(m[2] ?? m[1]) < Number(m[1])) throw Error('Dipendenza non valida ' + part);
        for (let n = +m[1]; n <= Number(m[2] ?? m[1]); n++)
          deps.push('T-' + String(n).padStart(3, '0'));
      }
    }
    tasks.push({ id, title, role, milestone: 'M' + id[2], deps });
  }
  if (!tasks.length) throw Error('Piano vuoto');
  const seen = new Set();
  function visit(id, stack) {
    if (seen.has(id)) return;
    const t = tasks.find((x) => x.id === id);
    if (!t || stack.includes(id)) throw Error('Dipendenza assente o ciclica ' + id);
    for (const d of t.deps) visit(d, [...stack, id]);
    seen.add(id);
  }
  for (const t of tasks) visit(t.id, []);
  return tasks;
}
