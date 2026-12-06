/* =====================================================================
   THE RUNNERS PLAYGROUND — CLUB & ATHLETICS FIXTURES
   ---------------------------------------------------------------------
   Events from the Athletics Mpumalanga 2027 fixture list (draft of 10 Nov 2026)
   that are not open road races: cross country, track & field, championships
   and meetings. They show on the home page race calendar as rounded squares
   (road and trail races keep their round icons) and have no race pacer.
   No contact details on purpose.

   fx(date, type, name, where, note, prov)
     type   "xc" cross country · "track" track & field · "champs" championships · "meet" meeting
     where  venue or area ("TBA" is fine)
     note   optional extra line
     prov   MP GP WC KZN EC FS NW NC LP, or "" for national (ASA) events
   Sources: Athletics Mpumalanga 2027 fixture list (draft, 10 Nov 2026);
   AGN 2027 fixtures, version 2 (Nov 2026); KZNA 2027 track & field (v4),
   cross country (final draft) and road running lists (Nov 2026).
   ===================================================================== */
(function () {
  const fx = (date, type, name, where, note, prov) => ({ date, type, name, where, note: note || '', prov: prov == null ? 'MP' : prov });
  const XC = d => fx(d, "xc", "AMPU Cross Country League", "Venue TBA · all 3 districts");
  const AGN = (date, type, name, where, note) => fx(date, type, name, where, note, "GP");
  const KZN = (date, type, name, where, note) => fx(date, type, name, where, note, "KZN");
  const KZNXC = (date, where) => KZN(date, "xc", "KZNA Cross Country League", where);
  window.FIXTURES = [
    fx("2027-02-20", "champs", "ASA Road Running Championships (21 km, 5 km & 1 mile)", "Gqeberha", "At the Nelson Mandela Bay Half Marathon. For selected provincial athletes.", ""),
    fx("2027-02-27", "track", "Great East Development Meeting", "Bushbuckridge", "Track & field."),
    fx("2027-03-06", "track", "AMPU Age Groups & Seniors Track & Field (14+)", "Rob Ferreira, White River"),
    XC("2027-03-13"), XC("2027-03-20"), XC("2027-04-10"), XC("2027-04-24"),
    fx("2027-05-02", "champs", "ASA Marathon Championships (42 km)", "Durban", "For selected provincial athletes.", ""),
    XC("2027-05-08"), XC("2027-05-15"), XC("2027-05-22"), XC("2027-05-29"), XC("2027-06-05"),
    XC("2027-06-26"), XC("2027-07-17"), XC("2027-07-24"), XC("2027-07-31"),
    fx("2027-08-14", "xc", "AMPU Cross Country Champs & Team Selection", "Venue TBA"),
    fx("2027-09-04", "champs", "SA Cross Country Championships", "Pretoria (hosted by AGN)", "For selected provincial athletes.", ""),
    fx("2027-10-16", "champs", "ASA 10 km Championships", "Cape Town", "For selected provincial athletes.", ""),
    fx("2027-10-30", "meet", "Athletics Mpumalanga AGM (elections)", "Venue TBA", "For club representatives."),

    /* national (ASA) track & field */
    fx("2027-03-18", "champs", "ASA Age Group Championships, U23, Relays & Multi Events (18–20 Mar)", "Venue TBA", "For selected provincial athletes.", ""),
    fx("2027-04-08", "champs", "ASA Senior Championships, Relays & Multi Events (8–10 Apr)", "Venue TBA", "For selected provincial athletes.", ""),

    /* Gauteng North (AGN), Pretoria: AGN 2027 fixtures, version 2 (Nov 2026). School meets left out. */
    AGN("2027-01-16", "track", "AGN Track & Field League 1 (U16, U18, U20 & seniors)", "Pilditch Stadium, Pretoria"),
    AGN("2027-01-30", "track", "AGN Track & Field League 2 (U16, U18, U20 & seniors)", "Pilditch Stadium, Pretoria"),
    AGN("2027-02-01", "track", "Eldo Elite Relay Meeting", "Pilditch Stadium, Pretoria"),
    AGN("2027-02-06", "track", "AGN Track & Field League 3 (U16, U18, U20 & seniors)", "Pilditch Stadium, Pretoria"),
    AGN("2027-02-20", "track", "AGN Track & Field League 4 & District Championships", "Pilditch Stadium, Pretoria"),
    AGN("2027-02-20", "track", "AGN Race Walking GP 1 incl. AGN 21.1 km walk champs", "Venue TBA"),
    AGN("2027-03-05", "champs", "AGN Provincial T&F Championships: seniors, U23, U20, U18, U16 (5–6 Mar)", "Pilditch Stadium, Pretoria"),
    AGN("2027-03-12", "champs", "AGN Masters Track & Field Championships (12–13 Mar)", "Pilditch Stadium, Pretoria"),
    fx("2027-03-13", "track", "Hezekiel Sepeng Invitational (Continental Tour Bronze)", "NWU McArthur Stadium, Potchefstroom", "Invitation meeting.", "NW"),
    fx("2027-04-02", "track", "Cape Miler (Continental Tour Challenger)", "Stellenbosch High School", "Invitation meeting.", "WC"),
    AGN("2027-04-17", "track", "Simbine Classic Athletics Meeting", "Pilditch Stadium, Pretoria", "Invitation meeting."),
    AGN("2027-05-08", "xc", "AGN Cross Country League 1 (all ages)", "Venue TBA"),
    AGN("2027-05-15", "track", "AGN Track & Field League 5 (U20 & seniors)", "Pilditch Stadium, Pretoria"),
    AGN("2027-05-22", "xc", "AGN Cross Country League 2 (all ages)", "Venue TBA"),
    AGN("2027-05-22", "track", "AGN Race Walking GP 2", "Venue TBA"),
    AGN("2027-05-29", "xc", "AGN Cross Country League 3 (all ages)", "Venue TBA"),
    AGN("2027-06-05", "xc", "AGN Cross Country League 4 (all ages)", "Venue TBA"),
    AGN("2027-08-07", "xc", "AGN Cross Country League 9: Women's Day Pink Race", "Venue TBA"),
    AGN("2027-08-14", "xc", "AGN Cross Country Championships", "Venue TBA", "Compulsory for AGN team selection."),
    AGN("2027-08-21", "track", "AGN Race Walking GP 3 incl. AGN 10 km walk champs", "Venue TBA"),
    AGN("2027-09-25", "track", "AGN Primary Sub-Youth T&F League 1", "Pilditch Stadium, Pretoria", "For primary school ages."),
    AGN("2027-10-09", "track", "AGN Primary Sub-Youth T&F League 2", "Pilditch Stadium, Pretoria", "For primary school ages."),
    AGN("2027-10-16", "track", "AGN Race Walking GP 4", "Venue TBA"),
    AGN("2027-11-06", "track", "AGN Primary Sub-Youth T&F League 4", "Pilditch Stadium, Pretoria", "For primary school ages."),
    AGN("2027-11-19", "champs", "AGN Primary Sub-Youth T&F Championships (19–20 Nov)", "Pilditch Stadium, Pretoria", "For primary school ages."),
    fx("2027-12-03", "champs", "ASA Primary Sub-Youth National Championships (3–4 Dec)", "Gqeberha", "For selected provincial athletes.", ""),

    /* KwaZulu-Natal (KZNA): 2027 track & field (v4, Nov 2026), cross country (final draft) and road running lists */
    KZN("2027-01-23", "track", "KZNA Track & Field League 1 (14+ & multi-events day 1)", "Kings Park Athletics Stadium, Durban"),
    KZN("2027-01-24", "champs", "KZNA Road Championships (21.1 km, 5 km & 1 mile)", "Kings Park Athletics Stadium, Durban"),
    KZN("2027-01-30", "track", "KZNA Track & Field League 2 (14+ & multi-events day 2)", "Kings Park Athletics Stadium, Durban"),
    KZN("2027-02-06", "track", "KZNA Track & Field League 3 (14+)", "Richards Bay"),
    KZN("2027-02-13", "track", "KZNA Track & Field League 4 (14+ & multi-events day 1)", "Kings Park Athletics Stadium, Durban"),
    KZN("2027-02-20", "track", "KZNA Track & Field Leagues 5 & 6 (14+)", "Newcastle and Kings Park, Durban"),
    KZN("2027-02-27", "track", "KZNA Track & Field Leagues 7 & 8 (14+)", "Kings Park, Durban and Eshowe"),
    KZN("2027-03-06", "champs", "KZNA Age Group Championships, 14–19 years (6–7 Mar)", "Kings Park Athletics Stadium, Durban"),
    KZN("2027-03-12", "champs", "KZNA Senior & Masters Track & Field Championships (12–13 Mar)", "Kings Park Athletics Stadium, Durban"),
    KZN("2027-03-05", "xc", "KZNA Cross Country League: opening meeting", "Westville AC, 123 Mayville Rd, Westville", "Afternoon start (about 17:00)."),
    KZNXC("2027-03-20", "Kwa-Zuma, Manguzi"),
    KZNXC("2027-03-21", "Riverview (East Griqualand AC)"),
    KZNXC("2027-03-27", "Osuthu Stadium"),
    KZNXC("2027-03-28", "Ezibukweni High, Jozini"),
    KZNXC("2027-04-10", "Howick West Sport Stadium"),
    KZNXC("2027-04-17", "Hluhluwe Primary"),
    KZNXC("2027-04-24", "Ladsworth Pre-Primary, Hilton"),
    KZNXC("2027-05-01", "Mpumalanga TVET College"),
    KZNXC("2027-05-05", "Eshowe Sports Club"),
    KZNXC("2027-05-12", "Denge Sports Ground, Nongoma"),
    KZNXC("2027-05-15", "Umgai Sport Ground (Umzumbe), Matshamhlophe Sports Ground (Nongoma) and Northwood Crusaders (Durban)"),
    KZNXC("2027-05-16", "Swartberg Polo Ground"),
    KZNXC("2027-05-22", "Clydesdale, Chief Ngonyama, Dannhauser (Nellie Valley) and Mandleni Primary"),
    KZN("2027-05-29", "meet", "KZNA Annual General Meeting", "Venue TBA", "For club representatives."),
    KZNXC("2027-05-29", "Harding Sport Precinct, St Patrick's (Kokstad) and Mick Kelly Park (Empangeni)"),
    KZNXC("2027-05-30", "Prince Mangosuthu Buthelezi Stadium and Hluhluwe Privaatskool"),
    KZNXC("2027-06-03", "The Oval (East Griqualand AC)"),
    KZNXC("2027-06-05", "Ixopo Golf Course and LIV Durban"),
    KZNXC("2027-06-06", "Ndumo Stadium"),
    KZN("2027-06-12", "champs", "KZN Youth Run (10 km & 5 km)", "Kings Park Athletics Stadium, Durban"),
    KZNXC("2027-06-19", "eMondlo Stadium and Ashtonvale Guest Farm"),
    KZNXC("2027-06-26", "Riverview (Kokstad AC) and Dannhauser Ward 9"),
    KZNXC("2027-07-03", "eDumbe Dam and Fulcen School"),
    KZNXC("2027-07-10", "Northwood Crusaders, Durban"),
    KZNXC("2027-07-17", "Hutchison Park, Amanzimtoti"),
    KZNXC("2027-07-24", "Pomeroy Sports Complex"),
    KZN("2027-07-24", "xc", "KZNA District Cross Country Championships", "Venues per district (e.g. Nongoma, Howick, Pomeroy)", "Check your district's venue with your club."),
    KZN("2027-08-07", "champs", "KZN Provincial Cross Country Championships", "Amajuba area (Newcastle), venue TBC", "Date and venue from the draft list: confirm closer to the time."),
    KZN("2027-09-11", "track", "KZNA Sub-Primary Youth League 1 (7–13 years)", "Kings Park Athletics Stadium, Durban", "For primary school ages."),
    KZN("2027-09-18", "track", "KZNA Odd Events League (14+)", "Kings Park Athletics Stadium, Durban"),
    KZN("2027-09-25", "track", "KZNA All Ages North Coast Special League", "Richards Bay"),
    KZN("2027-10-02", "track", "KZNA All Ages North KZN Special League", "Amajuba"),
    KZN("2027-10-09", "track", "KZNA All Ages North KZN Special League", "Ladysmith"),
    KZN("2027-10-16", "track", "KZNA Sub-Primary Youth League 2 (7–13 years)", "Kings Park Athletics Stadium, Durban", "For primary school ages."),
    KZN("2027-10-23", "track", "KZNA All Ages Special Leagues (South & North Coast)", "Port Shepstone and Eshowe"),
    KZN("2027-10-23", "meet", "KZNA Council Meeting", "Venue TBA", "For club representatives."),
    KZN("2027-11-06", "track", "KZNA Sub-Primary Youth League 3 (7–13 years)", "Kings Park Athletics Stadium, Durban", "For primary school ages."),
    KZN("2027-11-13", "track", "KZNA Odd Events League (14+)", "Kings Park Athletics Stadium, Durban"),
    KZN("2027-11-20", "champs", "KZN Sub-Primary Youth Championships (7–13 years)", "Kings Park Athletics Stadium, Durban", "For primary school ages."),
    KZN("2027-11-28", "champs", "KZNA Race Walking Championships (14+)", "NMR Avenue, Durban")
  ];
})();
