/**
 * cities.js
 * Fallback for people who do not want to share GPS. Coordinates are city
 * centres (a few km of error changes prayer times by well under a minute).
 * `country` drives the automatic calculation method.
 */
const MnarahCities = (() => {
  const L = (id, country, lat, lon, ar, en, fr) => ({ id, country, lat, lon, name: { ar, en, fr } });
  const LIST = [
    L('algiers','DZ',36.7538,3.0588,'الجزائر العاصمة','Algiers','Alger'),
    L('oran','DZ',35.6911,-0.6417,'وهران','Oran','Oran'),
    L('constantine','DZ',36.365,6.6147,'قسنطينة','Constantine','Constantine'),
    L('tizi-ouzou','DZ',36.7118,4.0459,'تيزي وزو','Tizi Ouzou','Tizi Ouzou'),
    L('annaba','DZ',36.9,7.7667,'عنابة','Annaba','Annaba'),
    L('blida','DZ',36.47,2.83,'البليدة','Blida','Blida'),
    L('setif','DZ',36.19,5.41,'سطيف','Sétif','Sétif'),
    L('batna','DZ',35.555,6.174,'باتنة','Batna','Batna'),
    L('bejaia','DZ',36.7509,5.0567,'بجاية','Béjaïa','Béjaïa'),
    L('tlemcen','DZ',34.8828,-1.3167,'تلمسان','Tlemcen','Tlemcen'),
    L('biskra','DZ',34.85,5.7333,'بسكرة','Biskra','Biskra'),
    L('ouargla','DZ',31.95,5.3333,'ورقلة','Ouargla','Ouargla'),
    L('ghardaia','DZ',32.49,3.67,'غرداية','Ghardaïa','Ghardaïa'),
    L('tamanrasset','DZ',22.785,5.5228,'تمنراست','Tamanrasset','Tamanrasset'),
    L('mostaganem','DZ',35.9311,0.0892,'مستغانم','Mostaganem','Mostaganem'),
    L('djelfa','DZ',34.6667,3.25,'الجلفة','Djelfa','Djelfa'),
    L('tunis','TN',36.8065,10.1815,'تونس','Tunis','Tunis'),
    L('casablanca','MA',33.5731,-7.5898,'الدار البيضاء','Casablanca','Casablanca'),
    L('cairo','EG',30.0444,31.2357,'القاهرة','Cairo','Le Caire'),
    L('mecca','SA',21.4225,39.8262,'مكة المكرمة','Mecca','La Mecque'),
    L('medina','SA',24.4686,39.6142,'المدينة المنورة','Medina','Médine'),
    L('riyadh','SA',24.7136,46.6753,'الرياض','Riyadh','Riyad'),
    L('dubai','AE',25.2048,55.2708,'دبي','Dubai','Dubaï'),
    L('istanbul','TR',41.0082,28.9784,'إسطنبول','Istanbul','Istanbul'),
    L('jakarta','ID',-6.2088,106.8456,'جاكرتا','Jakarta','Jakarta'),
    L('paris','FR',48.8566,2.3522,'باريس','Paris','Paris'),
    L('marseille','FR',43.2965,5.3698,'مرسيليا','Marseille','Marseille'),
    L('london','GB',51.5072,-0.1276,'لندن','London','Londres'),
    L('montreal','CA',45.5017,-73.5673,'مونتريال','Montréal','Montréal'),
    L('new-york','US',40.7128,-74.006,'نيويورك','New York','New York'),
  ];
  const byId = (id) => LIST.find((c) => c.id === id) || null;
  return { LIST, byId };
})();
if (typeof module !== 'undefined') module.exports = MnarahCities;
