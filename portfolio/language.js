// Italian is written in the page; `data-en` and `data-en-alt` hold the English.
// The storage key is shared with the game, so the choice carries over.
{
  const KEY='chara-waterfall-lang',LANGUAGES=['it','en'];
  const storage=fn=>{try{return fn(localStorage);}catch{return null;}};
  const texts=[...document.querySelectorAll('[data-en]')].map(el=>({el,it:el.textContent,en:el.dataset.en}));
  const alts=[...document.querySelectorAll('[data-en-alt]')].map(el=>({el,it:el.alt,en:el.dataset.enAlt}));
  const show=lang=>{
    document.documentElement.lang=lang;
    for(const t of texts)t.el.textContent=t[lang];
    for(const t of alts)t.el.alt=t[lang];
    for(const b of document.querySelectorAll('[data-lang]'))b.setAttribute('aria-pressed',String(b.dataset.lang===lang));
  };
  for(const b of document.querySelectorAll('[data-lang]'))b.onclick=()=>{storage(s=>s.setItem(KEY,b.dataset.lang));show(b.dataset.lang);};
  const candidates=[new URLSearchParams(location.search).get('lang'),storage(s=>s.getItem(KEY)),...navigator.languages.map(l=>l.slice(0,2).toLowerCase())];
  show(candidates.find(l=>LANGUAGES.includes(l))??'it');
}
