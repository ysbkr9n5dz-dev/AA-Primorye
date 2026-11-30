/* Новости и события теперь хранятся в content/news.json (собираются в content/content.js). */
window.AA_NEWS = ((window.AA_CONTENT || {}).news || []);
window.AA_NEWS.forEach((e, i) => { if (!e.id) e.id = 'n' + (e.sourceId || i); });
