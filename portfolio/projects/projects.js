import {profile} from '../portfolio.js';
import {LANGUAGE_KEY,LANGUAGES,detectLanguage} from '../i18n.js';
import {mountCompanion,mountScenes} from './scene.js';

const copy={
  it:{
    title:'Chara · Software engineer',language:'Lingua',play:'Gioca al portfolio',
    lead:'Software engineer. Sviluppo app desktop e strumenti per chi programma, soprattutto in Rust, TypeScript e Python.',
    status:'Disponibile per lavoro da remoto, dall’Italia.',write:'Scrivimi',choices:'Scelte',seeProjects:'Vedi i progetti',
    projects:'Progetti',code:'Codice',screenshot:'Schermata di ',
    contributions:'Contributi open source',contributionsText:'Oltre a Synara, ho 30 pull request unite in progetti di altri. Alcuni esempi:',allPrs:'Tutte le pull request unite',
    contact:'Contatti',contactText:'Per lavoro o per parlare di un progetto, scrivimi via email.',
    footer:'UNDERTALE e DELTARUNE sono di Toby Fox e dei rispettivi autori. Portfolio fan indipendente.',
  },
  en:{
    title:'Chara · Software engineer',language:'Language',play:'Play the portfolio',
    lead:'Software engineer. I build desktop apps and developer tools, mostly in Rust, TypeScript and Python.',
    status:'Open to remote work, from Italy.',write:'Email me',choices:'Choices',seeProjects:'See the projects',
    projects:'Projects',code:'Code',screenshot:'Screenshot of ',
    contributions:'Open source contributions',contributionsText:'Besides Synara, I have 30 merged pull requests in other people’s projects. Some examples:',allPrs:'All merged pull requests',
    contact:'Contact',contactText:'For work, or to talk about a project, send me an email.',
    footer:'UNDERTALE and DELTARUNE belong to Toby Fox and their respective authors. Independent fan portfolio.',
  },
};
const contributions=[
  {name:'Zed',url:'https://github.com/zed-industries/zed/pull/63698',it:'finestre con i comandi space-w di Helix',en:'Helix space-w window commands'},
  {name:'OBS Studio Rust',url:'https://github.com/obs-rust/obs-studio/pull/277',it:'connessioni a host IPv6',en:'connections to IPv6 hosts'},
  {name:'Elaris',url:'https://github.com/obliqueco/elaris/pull/737',it:'ripristino delle sessioni del browser in blocco',en:'batched browser session restore'},
  {name:'TestSprite CLI',url:'https://github.com/TestSprite/testsprite-cli/pull/118',it:'input conservato fra una domanda e l’altra',en:'input preserved between prompts'},
];

const storage=fn=>{try{return fn(localStorage);}catch{return null;}};
const node=(tag,props={},...children)=>{const el=Object.assign(document.createElement(tag),props);el.append(...children);return el;};

function project(p,lang){
  const t=copy[lang];
  const images=p.images.map(({file,width,height})=>node('img',{src:`images/${file}`,width,height,loading:'lazy',alt:t.screenshot+p.name}));
  const links=[{label:t.code,url:p.url},...p.links.map(l=>({label:l[lang],url:l.url}))];
  return node('article',{className:p.name.toLowerCase()},
    node('div',{className:'shots'},...images),
    node('div',{className:'copy'},
      node('div',{},node('h3',{textContent:p.name}),node('p',{className:'role',textContent:p.role[lang]})),
      node('div',{},
        node('p',{textContent:p.page[lang]}),
        node('p',{className:'links'},...links.map(l=>node('a',{href:l.url,textContent:l.label,ariaLabel:`${l.label} · ${p.name}`}))))));
}

function render(lang){
  const t=copy[lang];
  document.documentElement.lang=lang;document.title=t.title;
  for(const el of document.querySelectorAll('[data-t]'))el.textContent=t[el.dataset.t];
  for(const el of document.querySelectorAll('[data-t-label]'))el.setAttribute('aria-label',t[el.dataset.tLabel]);
  for(const b of document.querySelectorAll('[data-lang]'))b.setAttribute('aria-pressed',String(b.dataset.lang===lang));
  document.getElementById('project-list').replaceChildren(...profile.projects.map(p=>project(p,lang)));
  document.getElementById('contributions').replaceChildren(...contributions.map(c=>node('li',{},node('a',{href:c.url,textContent:c.name}),node('span',{textContent:c[lang]}))));
}

document.getElementById('github').href=profile.github;
document.getElementById('email').href=`mailto:${profile.email}`;
Object.assign(document.getElementById('address'),{href:`mailto:${profile.email}`,textContent:profile.email});
for(const b of document.querySelectorAll('[data-lang]'))b.onclick=()=>{storage(s=>s.setItem(LANGUAGE_KEY,b.dataset.lang));render(b.dataset.lang);};
const requested=new URLSearchParams(location.search).get('lang');
render(LANGUAGES.includes(requested)?requested:detectLanguage(storage(s=>s.getItem(LANGUAGE_KEY)),navigator.languages));

const $=id=>document.getElementById(id);
mountCompanion($('companion'));
mountScenes({hero:$('hero'),play:[$('play'),$('scene-link')],statue:$('statue'),email:$('address')}).catch(console.error);
