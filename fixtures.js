/* =====================================================================
   THE RUNNERS PLAYGROUND — CLUB & ATHLETICS FIXTURES
   ---------------------------------------------------------------------
   Events from the Athletics Mpumalanga 2027 fixture list (draft of 10 Nov 2026)
   that are not open road races: cross country, track & field, championships
   and meetings. They show on the home page race calendar as rounded squares
   (road and trail races keep their round icons) and have no race pacer.
   No contact details on purpose.

   fx(date, type, name, where, note)
     type   "xc" cross country · "track" track & field · "champs" championships · "meet" meeting
     where  venue or area ("TBA" is fine)
     note   optional extra line
   To add another province's fixtures, add lines with that province's events.
   ===================================================================== */
(function () {
  const fx = (date, type, name, where, note) => ({ date, type, name, where, note: note || '' });
  const XC = d => fx(d, "xc", "AMPU Cross Country League", "Venue TBA · all 3 districts");
  window.FIXTURES = [
    fx("2027-02-20", "champs", "ASA Road Running Championships (21 km, 5 km & 1 mile)", "Gqeberha", "At the Nelson Mandela Bay Half Marathon. For selected provincial athletes."),
    fx("2027-02-27", "track", "Great East Development Meeting", "Bushbuckridge", "Track & field."),
    fx("2027-03-06", "track", "AMPU Age Groups & Seniors Track & Field (14+)", "Rob Ferreira, White River"),
    XC("2027-03-13"), XC("2027-03-20"), XC("2027-04-10"), XC("2027-04-24"),
    fx("2027-05-02", "champs", "ASA Marathon Championships (42 km)", "Durban", "For selected provincial athletes."),
    XC("2027-05-08"), XC("2027-05-15"), XC("2027-05-22"), XC("2027-05-29"), XC("2027-06-05"),
    fx("2027-06-19", "xc", "Cross Country Inter-Provincial", "Venue TBA"),
    XC("2027-06-26"), XC("2027-07-17"), XC("2027-07-24"), XC("2027-07-31"),
    fx("2027-08-14", "xc", "AMPU Cross Country Champs & Team Selection", "Venue TBA"),
    fx("2027-09-04", "champs", "SA Cross Country Championships", "Pretoria (hosted by AGN)", "For selected provincial athletes."),
    fx("2027-10-16", "champs", "ASA 10 km Championships", "Cape Town", "For selected provincial athletes."),
    fx("2027-10-30", "meet", "Athletics Mpumalanga AGM (elections)", "Venue TBA", "For club representatives.")
  ];
})();
