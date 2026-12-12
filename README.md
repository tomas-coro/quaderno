# Quaderno 2.0

Web app mobile-first con schermata Oggi, attività, agenda, idee, movimenti, ricorrenze, report e obiettivi. I consuntivi iniziano il 1° gennaio 2027 e le date di oggi seguono il fuso Europe/Rome. Il progetto parte con un archivio vuoto. Obiettivi ha una sezione dedicata con traguardi economici e non economici, tappe facoltative e filtri per tipo e durata.

La barra mobile è flottante e mostra Oggi, Agenda, il pulsante Aggiungi, Finanze e Obiettivi. Il pulsante centrale apre i moduli rapidi. In Agenda trovi Calendario, Attività e Idee. Uno swipe orizzontale nel contenuto cambia sezione. La maniglia in alto chiude i pannelli con un gesto verso il basso.

Oggi e Agenda mostrano scadenze e promemoria in app. Le attività si possono cercare e filtrare per area, stato e scadenza. Le idee si possono raccogliere in cartelle rinominabili e trasformare in attività. In Finanze un versamento effettivo si può ripartire su più quote, anche parzialmente. Il trimestre attribuisce le quote ai rispettivi progetti. I dettagli degli obiettivi economici mostrano il percorso mensile e confrontano periodi equivalenti quando lo storico è disponibile.

In Idee puoi scegliere un colore per ogni cartella. Da un movimento puoi aggiornare il colore della sua categoria e ritrovarlo anche nel trimestre. Gli obiettivi hanno un colore per scheda. L’interfaccia rispetta la preferenza di sistema per la riduzione del movimento.

Apri **Profilo** dall’avatar in alto per impostare il nome, l’area proposta nei moduli, la vista iniziale di Finanze e il promemoria predefinito. Il profilo mostra anche i collegamenti a categorie, ricorrenze, obiettivi economici, backup e stato di Landing Sellers. In Finanze le categorie configurate vengono proposte nei moduli di movimenti e ricorrenze.

In **Finanze → Analisi** il trimestre si apre di base. Puoi scegliere mese, semestre, anno o date personalizzate. Le uscite sono raggruppate per categoria e le entrate per progetto o fonte, categoria o pagatore. Le righe mostrano il peso sul totale, l’importo precedente e la variazione quando lo storico lo permette. I totali, le righe del mese e le categorie aprono viste dedicate. Dal dettaglio di un mese puoi passare agli altri mesi del periodo e scegliere un mese di confronto. Ogni categoria apre i movimenti dei due periodi. Nel mese in corso il confronto si ferma alla data odierna.

## Avvio locale

Dalla cartella `Quaderno`, avvia `python3 -m http.server 8000 --directory docs` e apri `http://localhost:8000/`. Per impostazione iniziale Quaderno salva nel browser. In **Profilo → Backup e archivio** puoi esportare un backup JSON e unirlo a un altro archivio. Usa il backup per trasferire i dati fra browser o versioni del file HTML. In **Finanze** puoi esportare il mese in CSV.

## GitHub Pages

Pubblica il contenuto della cartella `docs` da un repository dedicato. In GitHub Pages scegli **Deploy from a branch**, il ramo principale e la directory `/docs`. I riferimenti sono relativi e funzionano anche sotto il percorso del repository. Su iPhone usa Safari e la funzione **Aggiungi alla schermata Home**. Su Mac usa **Aggiungi al Dock**. Quando aggiorni gli asset incrementa la versione della cache in `docs/sw.js`. Gli asset possono funzionare offline dopo il primo caricamento. In modalità cloud, la lettura e il salvataggio dei dati richiedono la connessione.

[Configurazione di GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) · [Web app su iPhone](https://support.apple.com/guide/iphone/turn-a-website-into-an-app-iph42ab2f3a7/ios) · [Web app su Mac](https://support.apple.com/guide/safari/turn-a-website-into-an-app-ibrw9e991864/mac)

## Archivio privato e sincronizzazione

1. Crea un progetto Supabase dedicato. Applica `supabase/migrations/20261211_quaderno.sql` al progetto di Quaderno.
2. In Authentication crea l’utente personale con email e password. Ammetti il suo UUID in `quaderno_private.members` con `insert into quaderno_private.members(owner) values ('UUID');`. La registrazione pubblica può restare disattivata.
3. Inserisci l’URL del progetto e la sola chiave publishable in `docs/config.js`. Pubblica questi file statici. Le password passano al servizio di autenticazione e non vengono salvate dall’app. La sessione resta salvata nel `localStorage` del dispositivo, così non serve rifare l’accesso a ogni apertura. Il frontend non richiede chiavi `service_role`.
4. Sul sito prova un account ammesso e un account non ammesso. Prova anche due dispositivi che salvano partendo dalla stessa versione. Il secondo salvataggio deve fermarsi con un errore di conflitto. Ricaricando puoi riprovare con la versione aggiornata. Per portare dati locali online usa il backup JSON.

## Collegamento a Landing Sellers

La bozza di integrazione è in `integrations/landing-sellers/owner-quotes.sql` e `supabase/functions/quaderno-sellers/index.ts`. La prima va verificata in staging sullo schema effettivo di **Landing Sellers**. La funzione server appartiene al progetto **Quaderno**. Prima di attivarla, verifica che l’account tecnico di Sellers non abbia ruoli commerciali, scritture o visibilità fuori dal profilo esplicitamente autorizzato. Inserisci l’UUID tecnico e l’UUID del profilo che deve leggere nella tabella privata `quaderno_read_private.access`. Prova lettura autorizzata, account estraneo, sessione assente, quota di rete, pagamento diretto, conferma al passaggio d’anno e snapshot incompleti.

Imposta i segreti della funzione `QUADERNO_WEB_ORIGIN`, `QUADERNO_PUBLISHABLE_KEY`, `QUADERNO_OWNER_ID`, `SELLERS_URL`, `SELLERS_PUBLISHABLE_KEY`, `SELLERS_READER_EMAIL` e `SELLERS_READER_PASSWORD` in Supabase. L’endpoint verifica l’identità Quaderno e restituisce solo le quote consentite. Dopo aver verificato il deploy di staging, imposta `sellersFunction: 'quaderno-sellers'` in `docs/config.js`. Il frontend aggiorna all’apertura, quando torni sulla schermata, alla riconnessione e circa ogni minuto con Oggi o Finanze aperti. Se una lettura fallisce conserva in memoria l’ultimo snapshot valido. L’abbinamento manuale di un singolo incasso allo stesso importo evita il doppio conteggio.

Per registrare più quote con un solo bonifico, apri **Finanze → Movimenti → Quote e versamenti**. Abbina le quote disponibili o lasciane una parte da abbinare in seguito. Gli importi di Sellers abbinati vengono sottratti dalla proiezione importata quando la fonte è attiva. Le quote manuali in attesa, lo stato dei documenti e i versamenti effettivi vengono salvati nell’archivio di Quaderno. L’importazione strutturata di Numbers e le notifiche push restano da implementare. L’attivazione degli ambienti e la verifica su dispositivi fisici sono passaggi di messa online.
