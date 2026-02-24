# Propuneri UI/UX – Timeline Canvas

Document pentru idei propuse (neimplementate încă). Fiecare propunere are detalii și un separator clar la final.

## 1) Indicator „TN” la ajustarea unui slot activ (duration -/+)

- Scop

  - Clarifică de ce contractarea unui slot activ se oprește exact la un anumit minut, evitând impresia că butonul „-5” nu mai funcționează.

- Definiție „TN”

  - TN = următorul multiplu de 5 minute față de „acum”.
    - Exemple: 11:03 → TN=11:05; 11:27 → TN=11:30.

- Regula de business (existentă deja în UI)

  - Pentru sloturi active (adică end > „acum”), contractarea nu poate duce end sub TN.
  - Ajustarea este permisă chiar dacă start < „acum”, dar end trebuie să rămână ≥ TN.

- Comportament UI propus

  - În Adjust Mode, atunci când end-ul ghost a fost „clamp-uit” la TN, afișăm un mic badge „TN” lângă eticheta ghost cu intervalul orar.
  - Badge-ul apare doar când:
    - slotul este activ (end original > acum), și
    - durata cerută ar împinge end sub TN, iar UI a ridicat end la TN (clamp), și
    - ne aflăm în Adjust Mode (nu în Move Mode).
  - Scopul este informativ: utilizatorul înțelege limita minimă curentă.

- Design vizual

  - Badge tip „pill”, mic, contrastant, cu text „TN”.
  - Culori propuse: fundal portocaliu (#FD7E14) sau galben închis (#FFC107), text alb.
  - Poziție: imediat după textul ghost „HH:MM–HH:MM (X min) OK”, cu un mic spațiu.
  - Alternativă: o iconiță lock (🔒) + tooltip „Limită minimă: urmează pasul de 5 min după acum”.

- Accesibilitate

  - Contrast suficient (fundal închis/mediu + text alb).
  - Tooltip scurt pentru cititoare de ecran: „Limită TN activă”.

- Edge cases

  - Zi în trecut: indicatorul nu apare (nu e ajustare permisă).
  - Slot ne-activ (end ≤ acum): indicatorul nu apare.
  - TN la limita orei de închidere: clamp la end-of-business; badge poate indica „TN” sau nimic dacă business-end e limita reală.
  - Schimbarea minute-by-minute: TN se recalculă în timp real (ex: de la 11:29 la 11:30); badge rămâne corect.

- Implementare propusă (frontend – fără backend)

  - Logica TN există deja în `showAdjustControls() -> step(delta)` și `validateGhostSlot()`.
  - Adăugăm un flag intern, ex: `this.ghostTNClamped = boolean`.
    - În `step(delta)`: după calculul minimului permis, dacă durata rezultată e mărită pentru a respecta TN, setăm `ghostTNClamped = true`, altfel `false`.
    - În `drawGhostSlotVisual(...)`: dacă `ghostTNClamped === true`, desenăm badge-ul „TN” după textul central.
  - Pseudocod minimal:

    ```js
    // în step(delta)
    const TN = Math.ceil(nowMin / 5) * 5;
    const minEnd = Math.max(TN, startMin + 5);
    const minDur = Math.max(5, minEnd - startMin);
    const clampedDur = Math.max(minDur, requestedDur);
    this.ghostSlot.duration_minutes = round5(clampedDur);
    this.ghostTNClamped =
      this.ghostSlot.duration_minutes === round5(minDur) &&
      requestedDur < minDur;

    // în drawGhostSlotVisual(...)
    drawGhostText();
    if (this.ghostTNClamped) drawTinyBadgeTN(nextToTextPosition);
    ```

  - Desen badge: mic capsule cu colțuri rotunjite, 10–14 px înălțime, padding 4–6 px, „TN” bold 10–12 px.

- Telemetrie (opțional)

  - Contorizăm de câte ori a fost necesar clamp la TN pentru a evalua frecvența situației.

- Compatibilitate / Riscuri

  - Doar UI; nu atinge API sau salvarea.
  - Nu schimbă regulile existente, doar le explică vizual în timp real.

- Efort estimat
  - 30–45 min (UI mic + stare + testare manuală).

---

## 2) Auto-prelungire hibrid (Grație + CAP) + Notificări prag/throttle + ETA dinamic

- Scop

  - Să menținem planul “onest” fără a produce mutări excesive și mesaje inutile, păstrând clienții informați corect despre când le vine rândul.

- Terminologie ETA

  - ETA programat: ora de start din programarea inițială (calendarul “curat”, fără întârzieri).
  - ETA dinamic: ora estimată actuală, ținând cont de întârzieri/compensări/auto-prelungiri și de starea reală a timeline-ului (cu sau fără Gravity).
  - ETA anunțat: ultima valoare comunicată clientului; o folosim ca referință pentru a decide dacă mai trimitem o notificare (praguri și throttling).

- Stări slot și câmpuri auxiliare

  - State: planned → in_progress → overdue → resolved.
  - Câmpuri utile: overrun_minutes (întârziere curentă), drift_extins_cumulat (suma extinderilor), can_move (barieră), metadata pentru motiv/detalii.

- Grația (perioadă de toleranță)

  - Definiție: interval (ex. 5–10 min) după end-ul programat al slotului activ în care NU rulăm auto-prelungirea.
  - Comportament în grație:
    - Slotul poate fi “overdue”, dar nu împingem nimic; afișăm operatorului indicator “întârziere +X” și countdown până la expirarea grației.
    - Nu apelăm optimizerul, indiferent dacă Gravity este ON sau OFF.
  - După grație: intră în vigoare politica aleasă (pasiv sau auto-prelungire), ținând cont de CAP și bariere.

- CAP (plafon de auto-prelungire)

  - Limita maximă totală auto-extinsă pentru un slot (ex. +20 / +30 min). Peste CAP nu mai extindem automat; cerem decizia operatorului.
  - Complementar: dacă întâlnim o barieră (can_move=false) sau capătul zilei înainte de CAP, ne oprim oricum și solicităm acțiune.

- Flux operare (cu prompt operator în ultimele 2 minute)

  - La T_rem ≤ 2 min (până la end programat): UI arată banner cu acțiuni: Rezolvat, +5, +10, Snooze 2 min.
  - Dacă operatorul nu răspunde până la următorul TN (multiplu de 5 min): auto-prelungire +5 min.
  - Persistare: când auto-prelungim, dacă Gravity ON folosim unified optimizer POST /optimized-slots/{date}?mode=cascade-only&persist=1 cu operația de update durată (ex. { type:'update', id, data:{ duration_minutes: newDur } }).
  - Repetăm în pași de +5 până la CAP sau până când operatorul marchează Rezolvat.

- Sloturi lipite (back-to-back)

  - În grație: nu mutăm nimic; sloturile următoare rămân la orele lor programate, însă pentru afișarea către operator/ETA considerăm drift-ul.
  - După grație, cu Gravity ON: fiecare +5 min împinge în cascadă sloturile următoare (compact), până la bariere sau CAP.
  - După grație, cu Gravity OFF: evităm auto-prelungirea (ar crea suprapuneri). Recomandăm mod pasiv sau intervenție operator (move/split manual) dacă este necesar.

- Notificări: extinderi vs. contracții

  - Extinderi (întârzieri):

    - Menținem drift_extins_cumulat per slot.
    - Notificăm doar când depășim praguri configurabile (ex. 10, 20, 30 min), nu la fiecare +5.
    - Throttling per client (ex. min 15–20 min între mesaje) și coalescing (“ETA s-a mutat cu +15 min. Nou ETA: 14:25”).
    - Quiet hours (opțional): ferestre în care nu notificăm automat.

  - Contracții (devansări):
  - Operatorul poate contracta cu orice valoare; sistemul NU impune o limită hard.
  - Setare recomandată: `max_contraction_per_slot_minutes` funcționează ca limită soft. Dacă devansarea cerută depășește această valoare, UI afișează un dialog de confirmare: “Devansare -X min (limita Y). Confirmi?” cu opțiuni OK/Anulează.
  - Fără confirmare explicită (OK), NU persistăm contracția care depășește limita soft.
  - Notificări: trimitem doar dacă diferența față de `ETA anunțat` depășește `notify_contraction_threshold_minutes` (ex. 10 min). Aplicăm și throttling (ex. 15–20 min) pentru a evita spam-ul.
  - Considerații de sosire: dacă clientul este “în drum” sau prea aproape de ora nouă, putem suprima notificarea sau trimite un mesaj diferit (opțional, pe setare).
  - Persistare: cu Gravity ON folosim unified optimizer în `mode=compact-only` pentru a închide golurile și a compacta lanțul, respectând barierele; dacă întâlnim o barieră, cerem decizie operatorului. Cu Gravity OFF, doar actualizăm slotul (start/durată) și, opțional, oferim operatorului buton de “Compactează” manual.

- Gravity: ON vs OFF

  - Gravity ON:
    - În grație: nu rulăm optimizerul.
    - După grație: auto-prelungirile folosesc cascade-only cu persist=1; se păstrează timeline-ul onest și ETA dinamic ≈ vizual.
    - Bariere (can_move=false) sau capăt de zi: ne oprim și cerem decizie.
  - Gravity OFF:
    - În grație: doar marcăm “întârziere +X”, fără mutări.
    - După grație: recomandat mod pasiv + ETA dinamic și prompt operator; nu auto-prelungi ca să nu suprapui sloturi.

- ETA dinamic: ce este și cum diferă

  - ETA programat: ora inițială din calendar (fără întârzieri) – utilă ca referință istorică, NU pentru comunicare în timp real.
  - ETA dinamic: ora calculată din starea curentă a timeline-ului (inclusiv auto-prelungiri și cascade). Dacă Gravity ON și persistăm mutările, ETA dinamic corespunde cu ce se vede în timeline. Dacă Gravity OFF, ETA dinamic se calculează folosind drift-ul cumulat înaintea acelui slot (fără a muta efectiv sloturile).
  - ETA anunțat: ultima valoare pe care am trimis-o clientului; o folosim pentru a decide dacă diferența față de noul ETA dinamic depășește pragul de notificare.
  - Pseudocod (calcul ETA dinamic simplificat):

    ```js
    // slots ordonate temporal; pentru OFF gravity acumulăm drift “logic” fără mutări reale
    let drift = 0;
    for (const s of slotsInZi) {
      const scheduledStart = s.start_time;
      const scheduledEnd = s.start_time + s.duration;
      const isActive = now >= scheduledStart && now < scheduledEnd;
      if (isActive) {
        // drift poate veni din suprapuneri anterioare sau din auto-prelungirea activă
        drift = max(drift, now - scheduledStart);
      }
      s.eta_dynamic = scheduledStart + drift;
      // Dacă Gravity ON și persistăm, drift ≈ 0 pentru cele deja împinse; pentru OFF continuă să crească
      // Pentru contracții: scădem doar dacă există spațiu real și permisiune
    }
    ```

- UI/UX

  - Banner operator la T_rem ≤ 2 min cu acțiuni rapide (Rezolvat / +5 / +10 / Snooze 2 min) și countdown.
  - Indicator “întârziere +Xm” pe sloturile afectate; tooltip cu ETA programat vs ETA dinamic.
  - La CAP sau barieră: dialog cu opțiuni (Split, Reprogramează, Extindere manuală, Rezolvat).

- Setări recomandate (config)

  - operator_prompt_threshold_minutes: 2
  - auto_extend_enabled: true
  - auto_extend_step_minutes: 5
  - auto_extend_grace_minutes: 5–10
  - auto_extend_cap_minutes: 20–30
  - notify_drift_threshold_minutes: 10
  - notify_throttle_minutes: 15–20
  - notify_contraction_threshold_minutes: 10
  - max_contraction_per_slot_minutes: 10
  - quiet_hours: [opțional, ex. 21:00–08:00]

- Observabilitate & anti-spam

  - Logăm: câte auto-prelungiri, câte atingeri de CAP, câte mesaje trimise/blocate de throttling, bariere întâlnite.
  - Dashboard mic: “întârzieri active”, “clienți afectați”, “ETA mediu vs programat”.

- Efort & rollout
  - Faza 1: mod pasiv + ETA dinamic + banner operator (fără auto-prelungire).
  - Faza 2: hibrid (grație + auto-prelungire până la CAP) cu notificări pe praguri și throttling.
  - Faza 3: integrare canale notificare (SMS/Push) cu răspuns client și confirmări.

---
