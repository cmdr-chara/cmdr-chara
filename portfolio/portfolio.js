// `role`, `page`, `images` e `links` compaiono solo in projects/.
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
  email: 'chara.fifth918@passinbox.com',
  // Personaggio giocabile. 'frisk': sprite originali del gioco, ombrello
  // compreso. 'chara': sprite della community (RynoTheGameGuy) e pose con
  // l'ombrello di tools/build-chara-umbrella.py, tenuti come riserva.
  character: 'frisk',
  about: {
    it: [
      'Mi chiamo Chara. Se mi cerchi su GitHub, il nome è cmdr-chara.',
      'Sviluppo app desktop e strumenti per chi programma. Qui si passa dalle mod dei giochi ai workspace per agenti.',
      'Lavoro anche su progetti altrui: sul mio profilo trovi contributi a Synara, Zed e TestSprite CLI.',
      'In Synara ho corretto anche un problema di salvataggi concorrenti: due aggiornamenti delle credenziali potevano intralciarsi.',
      'Scegli pure qualcosa dallo scaffale. Ti racconto cosa fa, poi puoi aprire il repository e guardare il codice.',
    ],
    en: [
      'My name is Chara. If you look for me on GitHub, the handle is cmdr-chara.',
      'I build desktop apps and tools for developers. This shelf goes from game mods to workspaces for coding agents.',
      'I also contribute to other projects: my profile links to work on Synara, Zed and TestSprite CLI.',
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
      images: [{file: 'synara.webp', width: 2000, height: 1278}],
      links: [{it: 'Porting in Rust', en: 'Rust port', url: 'https://github.com/cmdr-chara/Rust-Synara'}],
      role: {it: 'Core maintainer. TypeScript e Rust', en: 'Core maintainer. TypeScript and Rust'},
      page: {
        it: 'Un workspace desktop per agenti di programmazione. Ho 164 pull request unite nel progetto e lavoro al porting in Rust. Fra le correzioni: salvataggi concorrenti delle credenziali e ripresa dopo gli errori di connessione.',
        en: 'A desktop workspace for coding agents. I have 164 merged pull requests in the project and work on its Rust port. My fixes include concurrent credential saves and recovery from connection errors.',
      },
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
          'Nelle relative pull request trovi i problemi di partenza, i test e i limiti delle verifiche. Puoi seguire il lavoro fino al codice integrato.',
        ],
        en: [
          'I contribute to the original Synara project by Emanuele-web04. The link here takes you to that repository.',
          'It is a workspace for coding agents: conversations, files, a terminal, a browser, Git and change review stay together.',
          'One of my fixes prevents two credential saves from using the same temporary file and interfering with each other.',
          'I added a test that forces concurrent writes, checks the final result and looks for temporary files left behind.',
          'I also handled integration and verification of a browser tab change: form input and page position survive ordinary tab switching.',
          'Another continuation I worked on recovers connection failures without automatically resending requests whose outcome is uncertain.',
          'The related pull requests show the original problems, tests and verification limits. You can follow the work through to the merged code.',
        ],
      },
    },
    {
      name: 'Deltamod',
      url: 'https://github.com/cmdr-chara/deltamod-community',
      images: [{file: 'deltamod.webp', width: 960, height: 600}],
      links: [{it: 'Scarica', en: 'Download', url: 'https://github.com/cmdr-chara/deltamod-community/releases/latest'}],
      role: {it: 'Autore del fork. Rust, Tauri e JavaScript', en: 'Fork author. Rust, Tauri and JavaScript'},
      page: {
        it: 'Installa e organizza mod per DELTARUNE, UNDERTALE e altri giochi GameMaker. Prepara e verifica i file prima di modificare il gioco, con un ripristino se qualcosa va storto. Stabile su Windows, sperimentale su Linux e macOS.',
        en: 'Installs and organizes mods for DELTARUNE, UNDERTALE and other GameMaker games. It stages and checks files before changing the game, with recovery if something goes wrong. Stable on Windows, experimental on Linux and macOS.',
      },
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
      images: [{file: 'benchtale.webp', width: 280, height: 240}],
      links: [],
      role: {it: 'Autore. Python e C#', en: 'Author. Python and C#'},
      page: {
        it: 'Un benchmark in cui un modello AI deve finire UNDERTALE giocando alla versione reale. Un ponte dentro il gioco trasmette lo stato e riceve i tasti. SWE‑2.1 ha completato il finale True Pacifist in 116 ore, con circa 30 suggerimenti dell’operatore.',
        en: 'A benchmark where an AI model has to finish UNDERTALE by playing the real game. A bridge inside the game sends its state and receives key presses. SWE‑2.1 reached the True Pacifist ending in 116 hours, with about 30 operator hints.',
      },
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
      images: [{file: 'girabrani-home.webp', width: 860, height: 1680}, {file: 'girabrani-player.webp', width: 860, height: 1680}],
      links: [{it: 'Prova il web player', en: 'Try the web player', url: 'https://cautious-jay-922.convex.site'}],
      role: {it: 'Autore. Rust e Rune', en: 'Author. Rust and Rune'},
      page: {
        it: 'Un lettore per la musica che hai già, su desktop e Android, con testi sincronizzati e tre stili grafici. Nel web player puoi invitare amici e votare il brano successivo. La demo usa artisti inventati e copertine generate con l’AI.',
        en: 'A player for music you already own, on desktop and Android, with synced lyrics and three visual styles. In the web player you can invite friends and vote for the next track. The demo uses fictional artists and AI-generated covers.',
      },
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
      images: [{file: 'speedtest.webp', width: 1248, height: 408}],
      links: [{it: 'Scarica', en: 'Download', url: 'https://github.com/cmdr-chara/speedtest-cli/releases/latest'}],
      role: {it: 'Autore. Rust', en: 'Author. Rust'},
      page: {
        it: 'Misura velocità, latenza sotto carico, jitter, bufferbloat e DNS dal terminale. Tiene lo storico sul computer ed esporta JSON, CSV e JSONL per gli script. L’immagine mostra dati di esempio.',
        en: 'Measures speed, latency under load, jitter, bufferbloat and DNS from the terminal. It keeps history on your computer and exports JSON, CSV and JSONL for scripts. The image shows sample data.',
      },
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
