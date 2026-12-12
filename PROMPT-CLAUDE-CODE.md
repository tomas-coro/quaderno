# Quaderno · Dalla v2.0 all’app personale

Trasforma il progetto che hai aperto in **Quaderno**, la mia app personale per organizzare lavoro, vita privata e finanze. La userò soprattutto su **iPhone 17 Pro Max**, anche dalla schermata Home, e su **MacBook Air M1**. Voglio predisporla ora e cominciare il registro finanziario dal **1° gennaio 2027**, con valuta EUR e fuso Europe/Rome. Il nome Quaderno è provvisorio.

## Parti dai file allegati

- Leggi `README.md`, poi esegui l’app partendo da `docs/`. Questa è la base funzionante. `docs/model.js` contiene le regole del modello, `docs/app.js` l’interfaccia, `docs/store.js` l’archivio locale e cloud. Esegui `node tests/model.cjs` per fissare il comportamento di partenza.
- Apri `riferimenti/Quaderno-v2.0-Anteprima.html` e guarda le tre immagini nella stessa cartella. L’anteprima ha dati fittizi. Usa schermate, flussi e dettagli grafici come riferimento per l’app vera. Mantieni i riferimenti fuori da `docs/`.
- Ispeziona `supabase/migrations/`, `supabase/functions/quaderno-sellers/`, `integrations/landing-sellers/` e la repo [tomas-coro/landing-sellers](https://github.com/tomas-coro/landing-sellers) in sola lettura. Il codice di collegamento incluso è una bozza. Conferma tabelle, ruoli e significato dei dati sulla repo effettiva prima di configurarlo.
- Fammi un breve resoconto di cosa funziona, cosa manca e quali decisioni tecniche proponi. Poi procedi subito con le modifiche locali e le verifiche che puoi eseguire. Se manca un accesso esterno, porta avanti tutto il resto e indicami il passaggio esatto che richiede il mio intervento.

## Interfaccia e navigazione

Mantieni lo stile della v2.0. Beige caldo, verde salvia e accenti tenui, Montserrat per il testo e serif per i titoli. Voglio un’app moderna, compatta, con bordi morbidi, animazioni brevi e controlli facili da raggiungere con il pollice. Conserva la barra flottante **Oggi · Agenda · + · Finanze · Obiettivi**. Il **+** apre la creazione rapida. L’avatar in alto apre **Profilo**. In Agenda ci sono **Calendario, Attività e Idee**. Su desktop usa lo spazio disponibile.

Mantieni icone a contorno con riempimento per lo stato attivo, feedback al tocco, gesture di navigazione e chiusura dei pannelli, caricamenti con skeleton e stati vuoti o di errore chiari. Controlla che scorrimento verticale, gesture, tastiera, campi di testo e bordi di iOS convivano. Impedisci selezioni accidentali sugli elementi dell’interfaccia e conserva selezione, copia e modifica nei campi. Gestisci lo zoom involontario dei campi su iOS e rispetta le preferenze di accessibilità, incluso il movimento ridotto. Usa safe area e modalità standalone. Verifica che la barra lasci leggibili e raggiungibili gli ultimi controlli della pagina.

## Flussi che voglio usare ogni giorno

| Sezione | Esperienza richiesta |
|---|---|
| Oggi | Attività e impegni del giorno, promemoria, scadenze in arrivo, riepilogo finanziario e obiettivo vicino. Ogni blocco pertinente apre la vista corrispondente. |
| Calendario | Mese, settimana e prossimi 30 giorni. Giorni, eventi, attività e scadenze finanziarie apribili. Filtri per area e tipo e scorciatoia per tornare a oggi. |
| Attività | Creazione, modifica e completamento. Lavoro e Personale, categorie, progetto o cliente, date, ricerca e filtri. |
| Idee | Lavoro e Personale, cartelle rinominabili con colore personalizzabile, ricerca e filtri per cliente o progetto. Una singola idea può diventare un’attività. |
| Obiettivi | Economici e non economici, a breve, medio e lungo termine. Mostra periodo, progresso, scadenza, eventuali tappe e note. I risultati economici si aggiornano a partire dagli incassi pertinenti. Metti insieme risultato, traguardo e storico disponibile. Ad esempio «8.000 € su 10.000 € · +3.000 € rispetto al trimestre precedente». Consenti di annotare cosa è successo nel periodo. |
| Profilo | Preferenze, area predefinita, promemoria, accesso, backup e ripristino, stato di Landing Sellers, scorciatoie per categorie e ricorrenze. |

## Finanze e collaborazione

- Voglio registrare entrate e uscite manuali con data, importo, categoria, area, fonte, cliente o progetto e note. Distingui **previsto, effettivamente ricevuto o pagato** e relativa scadenza. Contabilizza i consuntivi per data effettiva, con importi in centesimi. Posso predisporre attività, obiettivi e ricorrenze prima dell'inizio del registro.
- Supporta entrate ricorrenti e uscite a rate, ad esempio un compenso mensile o l’INPS. Imposto data iniziale, frequenza, termine o numero di rate e promemoria. Mostra prossima scadenza, ultima rata e fine del pagamento. Quando registro il pagamento effettivo, collega la scadenza corrispondente.
- Per gli incassi del collaboratore separa la quota che mi spetta, quello che ho già ricevuto e il residuo. Un versamento può coprire più quote o coprirle in parte. Mantieni l’importo non ancora abbinato e traccia stato e riferimento del documento tramite campi distinti dal movimento di cassa. La fatturazione resta una gestione documentale da annotare e verificare.
- La vista iniziale è **Trimestre**. Prevedi anche **Mese, Semestre, Anno e date personalizzate**. Entrate, uscite e differenza aprono dettagli. Toccando un mese voglio entrare direttamente nelle sue voci e potermi spostare agli altri mesi con il contesto intatto. Le uscite sono per categoria. Le entrate si possono leggere per fonte o progetto, categoria o pagatore. Ogni riga apre i movimenti e il confronto con un altro periodo. Tornando indietro ritrovo la vista, i filtri e la posizione che avevo.
- In un confronto mostra i due importi e la variazione per categoria o fonte. Distingui assenza di storico, dati parziali e importi a zero. Per periodi in corso usa intervalli confrontabili e rendi visibili le date. Esempio verificabile nella demo, **Birra 50 € contro 150 €**, con la possibilità di toccare Dicembre, vedere i suoi movimenti e confrontarlo con un altro mese.

## Archivio reale e Landing Sellers

L’architettura di partenza è frontend PWA statico su **GitHub Pages** in una repo dedicata e archivio privato su un progetto **Supabase separato da Landing Sellers**. Riusa la base e motiva eventuali cambiamenti di stack o schema. Prepara autenticazione per il mio account, accesso per proprietario, TLS, migrazioni ripetibili, gestione della sessione e logout. Verifica rifiuto di accessi anonimi o di utenti estranei e salvataggi concorrenti da telefono e Mac. Mantieni compatibilità con i backup esistenti, esportazione JSON e CSV e una procedura verificabile di ripristino. In modalità senza connessione mostra lo stato reale delle letture e delle scritture. La cache dei file della PWA resta distinta dai dati personali.

Per Landing Sellers usa un collegamento **server-side in sola lettura**, limitato al mio profilo e ai campi necessari. Nel frontend usa la sola configurazione pubblicabile. Le credenziali tecniche stanno nei segreti del backend. Valida prima su staging e decidi, verificando la fonte, tra aggiornamento periodico e un evento supportato dalla repo. Aggiorna almeno all’apertura, al ritorno in app e su richiesta. Mostra ultimo aggiornamento riuscito, errori e stato di disconnessione. Durante un errore temporaneo conserva l’ultimo dato valido con l’indicazione che è datato.

Per ogni record servono un identificativo stabile della fonte, riferimento a sito o progetto, quota spettante, stato e data di cassa verificata. Un incasso del cliente in Sellers diventa entrata consuntiva per me quando l’ho ricevuto io. Altrimenti resta una quota in attesa. Gestisci incasso diretto, incasso tramite collaboratore, rettifiche e passaggio d’anno. Se lo stesso incasso è già stato registrato a mano o coperto da un bonifico abbinato, il totale deve contarlo una sola volta. Se manca l’accesso alla repo o allo staging lascia Landing Sellers esplicitamente «Da collegare», verifica il contratto con fixture sintetiche e indicami l’accesso necessario. I movimenti manuali devono essere utilizzabili anche in questo caso.

## Quando il lavoro è pronto

1. App avviabile in locale con un comando documentato, archivio iniziale vuoto, configurazioni di test distinte dai dati personali. I riferimenti demo restano disponibili a parte.
2. Verifiche ripetibili per periodo iniziale 2027, confronto fra periodi, importi e quote senza doppioni, rate e ricorrenze con fine, backup e ripristino, isolamento dei dati e conflitti di salvataggio.
3. Prove dei percorsi mobile e desktop, anche a 320 px. In particolare **Finanze → Trimestre → Dicembre → Categoria → Confronto → Movimento**, cambio colore di una cartella, creazione tramite **+** e flusso di accesso. Indica quali prove hai eseguito e quali restano da fare su Safari iPhone fisico e sulla PWA installata.
4. README aggiornato con avvio, configurazione Supabase, variabili pubbliche e segrete, comandi di verifica e pubblicazione su GitHub Pages. Specifica limiti reali, incluso ciò che richiede un account o staging. Promemoria in app per questa versione. Push e import da Numbers possono seguire quando i flussi principali sono stabili.
5. Prepara pubblicazione e migrazioni. Prima di applicarle in produzione, collegare archivi reali o pubblicare, fammi vedere cosa cambierà e chiedimi conferma. Consegna il codice funzionante con l’elenco delle modifiche, dei test e di eventuali passaggi esterni ancora aperti.
