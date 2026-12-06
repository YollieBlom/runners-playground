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
   AGN 2027 fixtures, version 2 (Nov 2026). AGN's list prints days without
   months, so only events whose weekday fits one date for sure are here.
   ===================================================================== */
(function () {
  const fx = (date, type, name, where, note, prov) => ({ date, type, name, where, note: note || '', prov: prov == null ? 'MP' : prov });
  const XC = d => fx(d, "xc", "AMPU Cross Country League", "Venue TBA · all 3 districts");
  const AGN = (date, type, name, where, note) => fx(date, type, name, where, note, "GP");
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

    /* Gauteng North (AGN), Pretoria */
    AGN("2027-01-16", "track", "AGN Track & Field League 1", "Pilditch Stadium, Pretoria"),
    AGN("2027-01-30", "track", "AGN Track & Field League 2", "Pilditch Stadium, Pretoria"),
    AGN("2027-02-06", "track", "AGN Track & Field League 3", "Pilditch Stadium, Pretoria"),
    AGN("2027-02-20", "track", "AGN Track & Field League 4 & District Championships", "Pilditch Stadium, Pretoria"),
    AGN("2027-03-05", "champs", "AGN Provincial Track & Field Championships: Seniors, U23, U20, U18, U16 (5–6 Mar)", "Pilditch Stadium, Pretoria"),
    AGN("2027-05-08", "xc", "AGN Cross Country League 1 (all ages)", "Venue TBA"),
    AGN("2027-05-15", "track", "AGN Track & Field League 5", "Pilditch Stadium, Pretoria"),
    AGN("2027-05-22", "xc", "AGN Cross Country League 2 (all ages)", "Venue TBA"),
    AGN("2027-05-29", "xc", "AGN Cross Country League 3 (all ages)", "Venue TBA"),
    AGN("2027-06-05", "xc", "AGN Cross Country League 4 (all ages)", "Venue TBA"),
    fx("2027-06-19", "xc", "Cross Country Inter-Provincial", "Limpopo", "Provincial teams. Also counts as AGN League 5.", ""),
    AGN("2027-08-07", "xc", "AGN Cross Country League 9: Women's Day Pink Race", "Venue TBA"),
    AGN("2027-08-14", "xc", "AGN Cross Country Championships", "Venue TBA", "Compulsory for AGN team selection.")
  ];
})();
