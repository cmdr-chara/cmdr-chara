// Contenuti del portfolio, in italiano e in inglese. Modifica questo file per
// personalizzare testi e link: le due lingue devono dire le stesse cose.
// `summary` compare nel riquadro dello shop: massimo 4 righe da 13 caratteri.
// `description` compare nella conferma (circa 120 caratteri); `story` sono le
// pagine raccontate prima della conferma, un argomento per paragrafo.
// Fonti pubbliche e limiti delle affermazioni: docs/github-content-sources.md.
export const profile = {
  name: 'Chara',
  handle: 'cmdr-chara',
  github: 'https://github.com/cmdr-chara',
  // Personaggio giocabile. 'frisk': sprite originali del gioco, ombrello
  // compreso. 'chara': sprite della community (RynoTheGameGuy) e pose con
  // l'ombrello di tools/build-chara-umbrella.py, tenuti come riserva.
  character: 'frisk',
  about: {
    it: [
      'Mi chiamo Chara. Se mi cerchi su GitHub, il nome è cmdr-chara.',
      'Sviluppo app desktop e strumenti per chi programma. Qui si passa dalle mod dei giochi ai workspace per agenti.',
      'Oltre 200 pull request integrate in 18 repository esterni, tra cui 165 su Synara e 14 su Revin.',
      'In Synara ho corretto anche un problema di salvataggi concorrenti: due aggiornamenti delle credenziali potevano intralciarsi.',
      'Scegli pure qualcosa dallo scaffale. Ti racconto cosa fa, poi puoi aprire il repository e guardare il codice.',
    ],
    en: [
      'My name is Chara. If you look for me on GitHub, the handle is cmdr-chara.',
      'I build desktop apps and tools for developers. This shelf goes from game mods to workspaces for coding agents.',
      '200+ merged pull requests across 18 external repositories, including 165 in Synara and 14 in Revin.',
      'In Synara, I also fixed concurrent saves: two credential updates could interfere with each other.',
      'Pick something from the shelf. I will explain what it does, then you can open the repository and look at the code.',
    ],
  },
  stack: {
    it: [
      'Rust è il linguaggio di Speedtest-Cli e compare anche in Deltamod Community, che usa Tauri per l\'app desktop.',
      'Nel mio stack ci sono anche TypeScript, Flutter, Python e C#, come puoi vedere sul profilo GitHub.',
      'Con Speedtest-Cli il lavoro passa dall\'interfaccia alle misure di rete: risultati, storico locale e dati per gli script.',
      'Girabrani usa Rust anche per l\'interfaccia. BenchTale è in Python, con uno script C# che modifica il gioco.',
    ],
    en: [
      'Rust is the language of Speedtest-Cli and also appears in Deltamod Community, which uses Tauri for its desktop app.',
      'My stack also includes TypeScript, Flutter, Python and C#, as listed on my GitHub profile.',
      'With Speedtest-Cli, the work goes from the interface to network measurements: results, local history and data for scripts.',
      'Girabrani uses Rust for its interface too. BenchTale is in Python, with a C# script that patches the game.',
    ],
  },
  projects: [
    {
      name: 'Synara',
      url: 'https://github.com/Emanuele-web04/synara',
      description: {
        it: 'I miei contributi a Synara: correzioni e verifiche per il workspace desktop di agenti di programmazione.',
        en: 'My contributions to Synara: fixes and verification for the desktop workspace for coding agents.',
      },
      summary: {it: ['Contributi a', 'Synara:', 'correzioni e', 'verifiche.'], en: ['Contributions', 'to Synara:', 'fixes and', 'verification.']},
      story: {
        it: [
          'A Synara contribuisco sul progetto originale di Emanuele-web04. Il collegamento qui porta a quel repository.',
          'È un workspace per agenti di programmazione: conversazioni, file, terminale, browser, Git e revisione delle modifiche stanno insieme.',
          'Una mia correzione evita che due salvataggi delle credenziali usino lo stesso file temporaneo e si ostacolino a vicenda.',
          'Ho aggiunto un test che forza scritture contemporanee, controlla il risultato finale e cerca eventuali file temporanei rimasti.',
          'Ho curato anche integrazione e verifiche di una modifica alle schede browser: testo nei moduli e posizione della pagina restano durante il cambio scheda.',
          'Un\'altra continuazione su cui ho lavorato recupera errori di connessione senza reinviare automaticamente richieste dal risultato incerto.',
          'Ho corretto anche la ripetizione del lavoro nei passaggi fra provider dopo errori di scrittura SQL e la capacità MCP dopo il riavvio.',
          'Nelle relative pull request trovi i problemi di partenza, i test e i limiti delle verifiche. Puoi seguire il lavoro fino al codice integrato.',
        ],
        en: [
          'I contribute to the original Synara project by Emanuele-web04. The link here takes you to that repository.',
          'It is a workspace for coding agents: conversations, files, a terminal, a browser, Git and change review stay together.',
          'One of my fixes prevents two credential saves from using the same temporary file and interfering with each other.',
          'I added a test that forces concurrent writes, checks the final result and looks for temporary files left behind.',
          'I also handled integration and verification of a browser tab change: form input and page position survive ordinary tab switching.',
          'Another continuation I worked on recovers connection failures without automatically resending requests whose outcome is uncertain.',
          'I also fixed native work replay after provider handoff SQL write failures and MCP capacity after restart.',
          'The related pull requests show the original problems, tests and verification limits. You can follow the work through to the merged code.',
        ],
      },
    },
    {
      name: 'Revin',
      url: 'https://github.com/HaydernCenterpoint/Revin',
      description: {
        it: 'Client desktop in Rust per agenti di programmazione con supporto ACP v2.',
        en: 'Rust desktop client for coding agents with ACP v2 support.',
      },
      summary: {it: ['Client Rust', 'per agenti', 'con ACP v2.', ''], en: ['Rust client', 'for agents', 'with ACP v2.', '']},
      story: {
        it: [
          'Revin è un progetto sviluppato con Haydern. È un client desktop in Rust per agenti di programmazione.',
          'Supporta ACP v2 per collegarsi ad agenti diversi. Non è un prodotto ufficiale di Devin.',
          'Ho contribuito al recupero delle sessioni, alla gestione delle trascrizioni e delle attività in coda.',
          'La pull request 17 è integrata nel repository originale, dove trovi anche il resto del lavoro.',
        ],
        en: [
          'Revin is a project built with Haydern. It is a Rust desktop client for coding agents.',
          'It supports ACP v2 to connect different agents. It is not an official Devin product.',
          'I contributed to session recovery, transcript handling and queued work.',
          'Pull request 17 is merged in the original repository, where you can find the rest of the work.',
        ],
      },
    },
    {
      name: 'Blood Anything',
      url: 'https://github.com/cmdr-chara/blood-anything',
      description: {
        it: 'Strumenti in anteprima per sviluppare in Blood e migrare Rust, con test e bridge FFI.',
        en: 'Preview tooling for building in Blood and migrating Rust, with tests and FFI bridging.',
      },
      summary: {it: ['Tool Blood', 'e Rust:', 'anteprima.', ''], en: ['Blood / Rust', 'tooling:', 'preview.', '']},
      story: {
        it: [
          'Blood Anything fornisce strumenti per sviluppare in Blood e migrare codice Rust.',
          'Il progetto include traduzione assistita dal compilatore, un server MCP e bridge FFI.',
          'I test differenziali confrontano il comportamento del codice. Il progetto è in anteprima, non è un traduttore Rust universale.',
        ],
        en: [
          'Blood Anything provides tools for building in Blood and migrating Rust code.',
          'The project includes compiler-backed translation, an MCP server and FFI bridging.',
          'Differential tests compare code behavior. The project is in preview, not a universal Rust translator.',
        ],
      },
    },
    {
      name: 'Deltamod',
      url: 'https://github.com/cmdr-chara/deltamod-community',
      description: {
        it: 'Mod manager per giochi GameMaker come DELTARUNE e UNDERTALE, mantenuto dalla community.',
        en: 'A community mod manager for supported GameMaker games, including DELTARUNE and UNDERTALE.',
      },
      summary: {it: ['Mod manager', 'per GameMaker', 'curato dalla', 'community.'], en: ['Mod manager', 'for GameMaker', 'kept by the', 'community.']},
      story: {
        it: [
          'Deltamod era soggetto a censura, così ho deciso di farne un fork e migliorarlo.',
          'Deltamod Community è il mio fork indipendente di deltamodders/deltamod. Il lavoro degli autori originali resta riconosciuto.',
          'Gestisce mod per giochi GameMaker supportati, fra cui DELTARUNE e UNDERTALE. Si parte dalla propria installazione del gioco.',
          'Puoi cercare contenuti su GameBanana, ModDB e Nexus Mods, oppure importare un archivio che hai già scaricato.',
          'Profili e collezioni tengono separate le configurazioni. Non devi spostare ogni volta i file del gioco a mano.',
          'La vista delle mod installate mostra versioni, file, conflitti e cronologia delle operazioni: puoi capire cosa è cambiato.',
          'Le operazioni supportate preparano i file e verificano le modifiche. Se qualcosa va storto, sono previsti percorsi di ripristino.',
          'Ci sono pacchetti per Windows, Linux e macOS. Il supporto è stabile su Windows, sperimentale su Linux e macOS.',
        ],
        en: [
          'Deltamod was subject to censorship, so I decided to fork it and improve it.',
          'Deltamod Community is my independent fork of deltamodders/deltamod. The original authors keep credit for their work.',
          'It manages mods for supported GameMaker games, including DELTARUNE and UNDERTALE. You start with your own game installation.',
          'You can browse GameBanana, ModDB and Nexus Mods, or import an archive you have already downloaded.',
          'Profiles and collections keep setups separate. You do not have to keep moving game files by hand.',
          'The installed mods view shows versions, files, conflicts and operation history, so you can see what changed.',
          'Supported operations prepare files and verify changes. If something goes wrong, there are recovery paths.',
          'Packages are available for Windows, Linux and macOS. Support is stable on Windows, and experimental on Linux and macOS.',
        ],
      },
    },
    {
      name: 'BenchTale',
      url: 'https://github.com/cmdr-chara/BenchTale',
      description: {
        it: 'Benchmark: un modello AI deve finire UNDERTALE giocando alla versione reale.',
        en: 'A benchmark: an AI model has to finish UNDERTALE by playing the real game.',
      },
      summary: {it: ['Benchmark:', 'un\'AI deve', 'finire', 'UNDERTALE.'], en: ['Benchmark:', 'an AI has to', 'finish', 'UNDERTALE.']},
      story: {
        it: [
          'BenchTale mette un modello AI davanti a UNDERTALE. Deve finirlo, o almeno uscire dalle Rovine.',
          'Il gioco è quello vero. Una patch aggiunge un ponte che scrive stanza, posizione, dialoghi e battaglia, poi legge i tasti da premere.',
          'Fra una decisione e l\'altra il gioco può restare sospeso. Così anche un modello lento ha il tempo di pensare.',
          'Il punteggio segue le tappe della storia, dalle Rovine ai finali, e riconosce il percorso scelto.',
          'SWE-2.1 è arrivato al finale True Pacifist in 116 ore, con circa 30 suggerimenti dell\'operatore.',
          'Altri modelli si sono fermati alla seconda leva. Anche quello è un risultato, e nel repository trovi le analisi.',
        ],
        en: [
          'BenchTale puts an AI model in front of UNDERTALE. It has to finish it, or at least leave the Ruins.',
          'It is the real game. A patch adds a bridge that writes the room, position, dialogue and battle, then reads which keys to press.',
          'The game can stay suspended between decisions. That gives even a slow model time to think.',
          'The score follows story milestones, from the Ruins to the endings, and recognizes the route taken.',
          'SWE-2.1 reached the True Pacifist ending in 116 hours, with about 30 operator hints.',
          'Other models stopped at the second lever. That is a result too, and the repository has the analysis.',
        ],
      },
    },
    {
      name: 'Girabrani',
      url: 'https://github.com/cmdr-chara/Girabrani',
      description: {
        it: 'Lettore musicale locale in Rust, con testi sincronizzati e tre stili grafici.',
        en: 'A local music player in Rust, with synced lyrics and three visual styles.',
      },
      summary: {it: ['Lettore', 'musicale', 'locale', 'in Rust.'], en: ['Local', 'music player', 'in Rust.', '']},
      story: {
        it: [
          'Girabrani suona la musica che hai già. L\'ho scritto in Rust, con l\'interfaccia in Rune.',
          'Puoi collegare una cartella, importare playlist M3U e seguire i testi sincronizzati mentre il brano va avanti.',
          'Ci sono tre stili: Liquid Glass, Material Glass e Miuix. La canzone resta la stessa, cambia l\'interfaccia.',
          'C\'è anche un web player con una coda condivisa. Gli amici votano e il brano più votato è il prossimo.',
          'La demo usa artisti inventati e otto brani sintetizzati dal programma. La tua libreria resta sul dispositivo.',
        ],
        en: [
          'Girabrani plays the music you already have. I wrote it in Rust, with the interface in Rune.',
          'You can link a folder, import M3U playlists and follow synced lyrics as the track plays.',
          'There are three styles: Liquid Glass, Material Glass and Miuix. The song stays the same, the interface changes.',
          'There is also a web player with a shared queue. Friends vote, and the track with the most votes plays next.',
          'The demo uses fictional artists and eight tracks synthesized by the program. Your library stays on your device.',
        ],
      },
    },
    {
      name: 'Speedtest-Cli',
      url: 'https://github.com/cmdr-chara/speedtest-cli',
      description: {
        it: 'Laboratorio di rete da terminale in Rust: misura la connessione che usi davvero.',
        en: 'A terminal network lab in Rust: it measures the connection you actually use.',
      },
      summary: {it: ['Laboratorio', 'di rete da', 'terminale', 'in Rust.'], en: ['Terminal', 'network lab', 'in Rust.', '']},
      story: {
        it: [
          'Speedtest-Cli è un laboratorio di rete da terminale scritto in Rust. Il risultato non si ferma a download e upload.',
          'Misura anche latenza a riposo e sotto carico, jitter e bufferbloat: il comportamento della connessione mentre la usi.',
          'Puoi confrontare servizi di test Internet o misurare il collegamento fra due computer nella tua rete locale fidata.',
          'Ci sono strumenti per esaminare il Wi-Fi e confrontare i resolver DNS, anche con protocolli DNS cifrati.',
          'Lo storico resta sul computer. Puoi cercare vecchie misure, fissare un riferimento e confrontare due risultati anche offline.',
          'Per gli script esporta JSON, CSV o JSONL e controlla risultati già salvati rispetto alle soglie che scegli tu.',
          'Il codice è consultabile con una licenza source-available personalizzata. Non è un client ufficiale di Cloudflare o LibreSpeed.',
        ],
        en: [
          'Speedtest-Cli is a terminal network lab written in Rust. Its results go beyond download and upload.',
          'It also measures idle and loaded latency, jitter and bufferbloat: how the connection behaves while you use it.',
          'You can compare Internet test services or measure the link between two computers on your trusted local network.',
          'There are tools to inspect Wi-Fi and compare DNS resolvers, including encrypted DNS protocols.',
          'History stays on your computer. You can find old measurements, pin a baseline and compare two results offline.',
          'For scripts, it exports JSON, CSV or JSONL and checks saved results against thresholds you choose.',
          'The code is available under a custom source-available license. It is not an official Cloudflare or LibreSpeed client.',
        ],
      },
    },
  ],
};
