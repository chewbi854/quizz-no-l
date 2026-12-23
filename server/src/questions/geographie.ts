import type { Difficulty, QuestionData } from '../../../shared/types.ts';
import { buildQuestions, makeMcqQuestion, type QuestionTuple } from './helpers.ts';

/**
 * 101 départements français réels (96 métropole + 5 DOM) avec chef-lieu, région et difficulté.
 * Format: [code, nom, chefLieu, region, difficulty]
 */
const DEPARTEMENTS: ReadonlyArray<readonly [string, string, string, string, Difficulty]> = [
  ['01', 'Ain', 'Bourg-en-Bresse', 'Auvergne-Rhône-Alpes', 'moyen'],
  ['02', 'Aisne', 'Laon', 'Hauts-de-France', 'difficile'],
  ['03', 'Allier', 'Moulins', 'Auvergne-Rhône-Alpes', 'difficile'],
  ['04', 'Alpes-de-Haute-Provence', 'Digne-les-Bains', 'Provence-Alpes-Côte d’Azur', 'expert'],
  ['05', 'Hautes-Alpes', 'Gap', 'Provence-Alpes-Côte d’Azur', 'difficile'],
  ['06', 'Alpes-Maritimes', 'Nice', 'Provence-Alpes-Côte d’Azur', 'facile'],
  ['07', 'Ardèche', 'Privas', 'Auvergne-Rhône-Alpes', 'expert'],
  ['08', 'Ardennes', 'Charleville-Mézières', 'Grand Est', 'difficile'],
  ['09', 'Ariège', 'Foix', 'Occitanie', 'expert'],
  ['10', 'Aube', 'Troyes', 'Grand Est', 'moyen'],
  ['11', 'Aude', 'Carcassonne', 'Occitanie', 'moyen'],
  ['12', 'Aveyron', 'Rodez', 'Occitanie', 'difficile'],
  ['13', 'Bouches-du-Rhône', 'Marseille', 'Provence-Alpes-Côte d’Azur', 'facile'],
  ['14', 'Calvados', 'Caen', 'Normandie', 'moyen'],
  ['15', 'Cantal', 'Aurillac', 'Auvergne-Rhône-Alpes', 'expert'],
  ['16', 'Charente', 'Angoulême', 'Nouvelle-Aquitaine', 'moyen'],
  ['17', 'Charente-Maritime', 'La Rochelle', 'Nouvelle-Aquitaine', 'facile'],
  ['18', 'Cher', 'Bourges', 'Centre-Val de Loire', 'difficile'],
  ['19', 'Corrèze', 'Tulle', 'Nouvelle-Aquitaine', 'expert'],
  ['2A', 'Corse-du-Sud', 'Ajaccio', 'Corse', 'moyen'],
  ['2B', 'Haute-Corse', 'Bastia', 'Corse', 'moyen'],
  ['21', 'Côte-d’Or', 'Dijon', 'Bourgogne-Franche-Comté', 'facile'],
  ['22', 'Côtes-d’Armor', 'Saint-Brieuc', 'Bretagne', 'difficile'],
  ['23', 'Creuse', 'Guéret', 'Nouvelle-Aquitaine', 'expert'],
  ['24', 'Dordogne', 'Périgueux', 'Nouvelle-Aquitaine', 'moyen'],
  ['25', 'Doubs', 'Besançon', 'Bourgogne-Franche-Comté', 'difficile'],
  ['26', 'Drôme', 'Valence', 'Auvergne-Rhône-Alpes', 'difficile'],
  ['27', 'Eure', 'Évreux', 'Normandie', 'difficile'],
  ['28', 'Eure-et-Loir', 'Chartres', 'Centre-Val de Loire', 'moyen'],
  ['29', 'Finistère', 'Quimper', 'Bretagne', 'moyen'],
  ['30', 'Gard', 'Nîmes', 'Occitanie', 'moyen'],
  ['31', 'Haute-Garonne', 'Toulouse', 'Occitanie', 'facile'],
  ['32', 'Gers', 'Auch', 'Occitanie', 'expert'],
  ['33', 'Gironde', 'Bordeaux', 'Nouvelle-Aquitaine', 'facile'],
  ['34', 'Hérault', 'Montpellier', 'Occitanie', 'facile'],
  ['35', 'Ille-et-Vilaine', 'Rennes', 'Bretagne', 'facile'],
  ['36', 'Indre', 'Châteauroux', 'Centre-Val de Loire', 'expert'],
  ['37', 'Indre-et-Loir', 'Tours', 'Centre-Val de Loire', 'moyen'],
  ['38', 'Isère', 'Grenoble', 'Auvergne-Rhône-Alpes', 'facile'],
  ['39', 'Jura', 'Lons-le-Saunier', 'Bourgogne-Franche-Comté', 'expert'],
  ['40', 'Landes', 'Mont-de-Marsan', 'Nouvelle-Aquitaine', 'difficile'],
  ['41', 'Loir-et-Cher', 'Blois', 'Centre-Val de Loire', 'difficile'],
  ['42', 'Loire', 'Saint-Étienne', 'Auvergne-Rhône-Alpes', 'moyen'],
  ['43', 'Haute-Loire', 'Le Puy-en-Velay', 'Auvergne-Rhône-Alpes', 'expert'],
  ['44', 'Loire-Atlantique', 'Nantes', 'Pays de la Loire', 'facile'],
  ['45', 'Loiret', 'Orléans', 'Centre-Val de Loire', 'facile'],
  ['46', 'Lot', 'Cahors', 'Occitanie', 'expert'],
  ['47', 'Lot-et-Garonne', 'Agen', 'Nouvelle-Aquitaine', 'difficile'],
  ['48', 'Lozère', 'Mende', 'Occitanie', 'expert'],
  ['49', 'Maine-et-Loire', 'Angers', 'Pays de la Loire', 'moyen'],
  ['50', 'Manche', 'Saint-Lô', 'Normandie', 'expert'],
  ['51', 'Marne', 'Châlons-en-Champagne', 'Grand Est', 'expert'],
  ['52', 'Haute-Marne', 'Chaumont', 'Grand Est', 'expert'],
  ['53', 'Mayenne', 'Laval', 'Pays de la Loire', 'difficile'],
  ['54', 'Meurthe-et-Moselle', 'Nancy', 'Grand Est', 'moyen'],
  ['55', 'Meuse', 'Bar-le-Duc', 'Grand Est', 'expert'],
  ['56', 'Morbihan', 'Vannes', 'Bretagne', 'moyen'],
  ['57', 'Moselle', 'Metz', 'Grand Est', 'moyen'],
  ['58', 'Nièvre', 'Nevers', 'Bourgogne-Franche-Comté', 'expert'],
  ['59', 'Nord', 'Lille', 'Hauts-de-France', 'facile'],
  ['60', 'Oise', 'Beauvais', 'Hauts-de-France', 'difficile'],
  ['61', 'Orne', 'Alençon', 'Normandie', 'expert'],
  ['62', 'Pas-de-Calais', 'Arras', 'Hauts-de-France', 'moyen'],
  ['63', 'Puy-de-Dôme', 'Clermont-Ferrand', 'Auvergne-Rhône-Alpes', 'facile'],
  ['64', 'Pyrénées-Atlantiques', 'Pau', 'Nouvelle-Aquitaine', 'moyen'],
  ['65', 'Hautes-Pyrénées', 'Tarbes', 'Occitanie', 'difficile'],
  ['66', 'Pyrénées-Orientales', 'Perpignan', 'Occitanie', 'moyen'],
  ['67', 'Bas-Rhin', 'Strasbourg', 'Grand Est', 'facile'],
  ['68', 'Haut-Rhin', 'Colmar', 'Grand Est', 'difficile'],
  ['69', 'Rhône', 'Lyon', 'Auvergne-Rhône-Alpes', 'facile'],
  ['70', 'Haute-Saône', 'Vesoul', 'Bourgogne-Franche-Comté', 'expert'],
  ['71', 'Saône-et-Loire', 'Mâcon', 'Bourgogne-Franche-Comté', 'difficile'],
  ['72', 'Sarthe', 'Le Mans', 'Pays de la Loire', 'moyen'],
  ['73', 'Savoie', 'Chambéry', 'Auvergne-Rhône-Alpes', 'moyen'],
  ['74', 'Haute-Savoie', 'Annecy', 'Auvergne-Rhône-Alpes', 'facile'],
  ['75', 'Paris', 'Paris', 'Île-de-France', 'facile'],
  ['76', 'Seine-Maritime', 'Rouen', 'Normandie', 'facile'],
  ['77', 'Seine-et-Marne', 'Melun', 'Île-de-France', 'difficile'],
  ['78', 'Yvelines', 'Versailles', 'Île-de-France', 'facile'],
  ['79', 'Deux-Sèvres', 'Niort', 'Nouvelle-Aquitaine', 'expert'],
  ['80', 'Somme', 'Amiens', 'Hauts-de-France', 'moyen'],
  ['81', 'Tarn', 'Albi', 'Occitanie', 'difficile'],
  ['82', 'Tarn-et-Garonne', 'Montauban', 'Occitanie', 'expert'],
  ['83', 'Var', 'Toulon', 'Provence-Alpes-Côte d’Azur', 'facile'],
  ['84', 'Vaucluse', 'Avignon', 'Provence-Alpes-Côte d’Azur', 'moyen'],
  ['85', 'Vendée', 'La Roche-sur-Yon', 'Pays de la Loire', 'moyen'],
  ['86', 'Vienne', 'Poitiers', 'Nouvelle-Aquitaine', 'moyen'],
  ['87', 'Haute-Vienne', 'Limoges', 'Nouvelle-Aquitaine', 'moyen'],
  ['88', 'Vosges', 'Épinal', 'Grand Est', 'difficile'],
  ['89', 'Yonne', 'Auxerre', 'Bourgogne-Franche-Comté', 'difficile'],
  ['90', 'Territoire de Belfort', 'Belfort', 'Bourgogne-Franche-Comté', 'moyen'],
  ['91', 'Essonne', 'Évry-Courcouronnes', 'Île-de-France', 'expert'],
  ['92', 'Hauts-de-Seine', 'Nanterre', 'Île-de-France', 'difficile'],
  ['93', 'Seine-Saint-Denis', 'Bobigny', 'Île-de-France', 'moyen'],
  ['94', 'Val-de-Marne', 'Créteil', 'Île-de-France', 'difficile'],
  ['95', 'Val-d’Oise', 'Cergy', 'Île-de-France', 'expert'],
  ['971', 'Guadeloupe', 'Basse-Terre', 'Guadeloupe', 'expert'],
  ['972', 'Martinique', 'Fort-de-France', 'Martinique', 'moyen'],
  ['973', 'Guyane', 'Cayenne', 'Guyane', 'moyen'],
  ['974', 'La Réunion', 'Saint-Denis', 'La Réunion', 'facile'],
  ['976', 'Mayotte', 'Mamoudzou', 'Mayotte', 'expert'],
];

/**
 * 100 pays et capitales réels classés par région et difficulté.
 * Format: [pays, capitale, continent, difficulty]
 */
const CAPITALS: ReadonlyArray<readonly [string, string, string, Difficulty]> = [
  // Europe
  ['la France', 'Paris', 'Europe', 'facile'],
  ['l’Italie', 'Rome', 'Europe', 'facile'],
  ['l’Espagne', 'Madrid', 'Europe', 'facile'],
  ['le Portugal', 'Lisbonne', 'Europe', 'facile'],
  ['l’Allemagne', 'Berlin', 'Europe', 'facile'],
  ['la Belgique', 'Bruxelles', 'Europe', 'facile'],
  ['la Suisse', 'Berne', 'Europe', 'moyen'],
  ['les Pays-Bas', 'Amsterdam', 'Europe', 'facile'],
  ['la Grèce', 'Athènes', 'Europe', 'facile'],
  ['l’Autriche', 'Vienne', 'Europe', 'facile'],
  ['la Pologne', 'Varsovie', 'Europe', 'moyen'],
  ['la Suède', 'Stockholm', 'Europe', 'moyen'],
  ['la Norvège', 'Oslo', 'Europe', 'moyen'],
  ['la Finlande', 'Helsinki', 'Europe', 'moyen'],
  ['le Danemark', 'Copenhague', 'Europe', 'moyen'],
  ['l’Irlande', 'Dublin', 'Europe', 'facile'],
  ['l’Islande', 'Reykjavik', 'Europe', 'difficile'],
  ['la Hongrie', 'Budapest', 'Europe', 'moyen'],
  ['la Tchéquie', 'Prague', 'Europe', 'facile'],
  ['la Roumanie', 'Bucarest', 'Europe', 'moyen'],
  ['la Bulgarie', 'Sofia', 'Europe', 'difficile'],
  ['la Croatie', 'Zagreb', 'Europe', 'difficile'],
  ['la Slovénie', 'Ljubljana', 'Europe', 'expert'],
  ['la Slovaquie', 'Bratislava', 'Europe', 'difficile'],
  ['la Serbie', 'Belgrade', 'Europe', 'difficile'],
  ['l’Estonie', 'Tallinn', 'Europe', 'expert'],
  ['la Lettonie', 'Riga', 'Europe', 'expert'],
  ['la Lituanie', 'Vilnius', 'Europe', 'expert'],
  ['la Biélorussie', 'Minsk', 'Europe', 'difficile'],
  ['l’Ukraine', 'Kiev', 'Europe', 'facile'],
  ['la Moldavie', 'Chișinău', 'Europe', 'expert'],
  ['l’Albanie', 'Tirana', 'Europe', 'expert'],
  ['la Bosnie-Herzégovine', 'Sarajevo', 'Europe', 'difficile'],
  ['le Monténégro', 'Podgorica', 'Europe', 'expert'],
  ['la Macédoine du Nord', 'Skopje', 'Europe', 'expert'],
  ['Malte', 'La Valette', 'Europe', 'difficile'],
  ['Chypre', 'Nicosie', 'Europe', 'difficile'],
  ['le Liechtenstein', 'Vaduz', 'Europe', 'expert'],

  // Amériques
  ['le Canada', 'Ottawa', 'Amériques', 'moyen'],
  ['les États-Unis', 'Washington', 'Amériques', 'facile'],
  ['le Mexique', 'Mexico', 'Amériques', 'facile'],
  ['le Brésil', 'Brasília', 'Amériques', 'moyen'],
  ['l’Argentine', 'Buenos Aires', 'Amériques', 'facile'],
  ['le Chili', 'Santiago', 'Amériques', 'moyen'],
  ['la Colombie', 'Bogota', 'Amériques', 'moyen'],
  ['le Pérou', 'Lima', 'Amériques', 'moyen'],
  ['l’Équateur', 'Quito', 'Amériques', 'difficile'],
  ['la Bolivie', 'Sucre', 'Amériques', 'expert'],
  ['l’Uruguay', 'Montevideo', 'Amériques', 'difficile'],
  ['le Paraguay', 'Asunción', 'Amériques', 'expert'],
  ['le Venezuela', 'Caracas', 'Amériques', 'difficile'],
  ['le Suriname', 'Paramaribo', 'Amériques', 'expert'],
  ['le Guyana', 'Georgetown', 'Amériques', 'expert'],
  ['le Belize', 'Belmopan', 'Amériques', 'expert'],
  ['le Costa Rica', 'San José', 'Amériques', 'difficile'],
  ['le Guatemala', 'Guatemala', 'Amériques', 'difficile'],
  ['le Honduras', 'Tegucigalpa', 'Amériques', 'expert'],
  ['le Nicaragua', 'Managua', 'Amériques', 'expert'],
  ['Cuba', 'La Havane', 'Amériques', 'facile'],
  ['la Jamaïque', 'Kingston', 'Amériques', 'difficile'],

  // Afrique
  ['le Maroc', 'Rabat', 'Afrique', 'moyen'],
  ['l’Algérie', 'Alger', 'Afrique', 'facile'],
  ['la Tunisie', 'Tunis', 'Afrique', 'facile'],
  ['l’Égypte', 'Le Caire', 'Afrique', 'facile'],
  ['le Sénégal', 'Dakar', 'Afrique', 'moyen'],
  ['la Côte d’Ivoire', 'Yamoussoukro', 'Afrique', 'difficile'],
  ['le Nigeria', 'Abuja', 'Afrique', 'expert'],
  ['le Kenya', 'Nairobi', 'Afrique', 'moyen'],
  ['la Tanzanie', 'Dodoma', 'Afrique', 'expert'],
  ['l’Éthiopie', 'Addis-Abeba', 'Afrique', 'difficile'],
  ['le Ghana', 'Accra', 'Afrique', 'difficile'],
  ['le Cameroun', 'Yaoundé', 'Afrique', 'difficile'],
  ['Madagascar', 'Antananarivo', 'Afrique', 'difficile'],
  ['l’Angola', 'Luanda', 'Afrique', 'expert'],
  ['le Mozambique', 'Maputo', 'Afrique', 'expert'],
  ['la Namibie', 'Windhoek', 'Afrique', 'expert'],
  ['le Botswana', 'Gaborone', 'Afrique', 'expert'],
  ['le Zimbabwe', 'Harare', 'Afrique', 'expert'],
  ['le Malawi', 'Lilongwe', 'Afrique', 'expert'],
  ['la Zambie', 'Lusaka', 'Afrique', 'expert'],
  ['le Rwanda', 'Kigali', 'Afrique', 'difficile'],
  ['l’Ouganda', 'Kampala', 'Afrique', 'expert'],
  ['l’Érythrée', 'Asmara', 'Afrique', 'expert'],

  // Asie & Océanie
  ['le Japon', 'Tokyo', 'Asie', 'facile'],
  ['la Chine', 'Pékin', 'Asie', 'facile'],
  ['la Corée du Sud', 'Séoul', 'Asie', 'facile'],
  ['l’Inde', 'New Delhi', 'Asie', 'moyen'],
  ['la Thaïlande', 'Bangkok', 'Asie', 'facile'],
  ['le Viêt Nam', 'Hanoï', 'Asie', 'moyen'],
  ['l’Indonésie', 'Jakarta', 'Asie', 'moyen'],
  ['les Philippines', 'Manille', 'Asie', 'moyen'],
  ['la Malaisie', 'Kuala Lumpur', 'Asie', 'difficile'],
  ['la Turquie', 'Ankara', 'Asie', 'moyen'],
  ['l’Iran', 'Téhéran', 'Asie', 'moyen'],
  ['l’Arabie saoudite', 'Riyad', 'Asie', 'moyen'],
  ['la Mongolie', 'Oulan-Bator', 'Asie', 'difficile'],
  ['le Népal', 'Katmandou', 'Asie', 'moyen'],
  ['le Bhoutan', 'Thimphou', 'Asie', 'expert'],
  ['le Kazakhstan', 'Astana', 'Asie', 'expert'],
  ['l’Ouzbékistan', 'Tachkent', 'Asie', 'expert'],
  ['le Kirghizistan', 'Bichkek', 'Asie', 'expert'],
  ['le Tadjikistan', 'Douchanbé', 'Asie', 'expert'],
  ['le Turkménistan', 'Achgabat', 'Asie', 'expert'],
  ['la Géorgie', 'Tbilissi', 'Asie', 'expert'],
  ['l’Arménie', 'Erevan', 'Asie', 'expert'],
  ['l’Azerbaïdjan', 'Bakou', 'Asie', 'difficile'],
  ['le Sri Lanka', 'Sri Jayawardenapura Kotte', 'Asie', 'expert'],
  ['l’Australie', 'Canberra', 'Océanie', 'moyen'],
  ['la Nouvelle-Zélande', 'Wellington', 'Océanie', 'moyen'],
  ['les Fidji', 'Suva', 'Océanie', 'expert'],
  ['la Papouasie-Nouvelle-Guinée', 'Port Moresby', 'Océanie', 'expert'],
];

const HANDCRAFTED_GEO: readonly QuestionTuple[] = [
  ['facile', 'Quel océan borde la côte ouest de la France ?', ['L’océan Indien', 'L’océan Pacifique', 'L’océan Atlantique', 'L’océan Arctique'], 2, 'L’océan Atlantique borde toute la façade ouest de la France.'],
  ['facile', 'Sur quel continent se trouve le désert du Sahara ?', ['Asie', 'Amérique du Sud', 'Afrique', 'Océanie'], 2, 'Le Sahara couvre le nord de l’Afrique sur environ 9 millions de km².'],
  ['facile', 'Quelle chaîne de montagnes sépare la France de l’Espagne ?', ['Les Alpes', 'Les Pyrénées', 'Le Jura', 'Les Vosges'], 1, 'Les Pyrénées forment une frontière naturelle d’environ 430 km.'],
  ['facile', 'Quel est le plus grand océan de la planète ?', ['Atlantique', 'Indien', 'Pacifique', 'Arctique'], 2, 'L’océan Pacifique couvre près d’un tiers de la surface terrestre.'],
  ['facile', 'Quel pays est surnommé le « pays du Soleil-Levant » ?', ['La Chine', 'La Corée du Sud', 'Le Japon', 'La Thaïlande'], 2, 'À l’est de l’Asie, le Japon voit le soleil se lever tôt.'],
  ['facile', 'Quel fleuve traverse Paris ?', ['La Loire', 'Le Rhône', 'La Seine', 'La Garonne'], 2, 'La Seine traverse Paris d’est en ouest sur 13 km.'],
  ['facile', 'Quel est le plus grand pays du monde par sa superficie ?', ['Le Canada', 'La Chine', 'La Russie', 'Les États-Unis'], 2, 'La Russie dépasse 17 millions de km².'],
  ['facile', 'Quel est le plus petit État du monde ?', ['Monaco', 'Le Vatican', 'Saint-Marin', 'Malte'], 1, 'Le Vatican mesure seulement 0,44 km².'],
  ['facile', 'Quelle est la plus haute montagne de France ?', ['Le pic du Midi', 'Le mont Blanc', 'Le Puy de Sancy', 'Le mont Ventoux'], 1, 'Le mont Blanc culmine à environ 4 806 m.'],
  ['moyen', 'Quel est le plus long fleuve d’Europe ?', ['Le Danube', 'La Volga', 'Le Rhin', 'La Loire'], 1, 'La Volga parcourt environ 3 530 km en Russie.'],
  ['moyen', 'Quel fleuve passe par la ville de Lyon ?', ['La Garonne', 'La Loire', 'Le Rhône', 'La Seine'], 2, 'Le Rhône et la Saône se rejoignent à Lyon.'],
  ['moyen', 'Combien d’États composent les États-Unis ?', ['48', '50', '51', '52'], 1, 'Les États-Unis comptent 50 États depuis l’adhésion de l’Alaska et d’Hawaï en 1959.'],
  ['moyen', 'Dans quel pays se trouve la ville de Marrakech ?', ['Tunisie', 'Algérie', 'Maroc', 'Égypte'], 2, 'Marrakech est une grande ville impériale du Maroc.'],
  ['moyen', 'Quel est le plus grand désert froid du monde ?', ['Le Sahara', 'Le Gobi', 'L’Antarctique', 'L’Atacama'], 2, 'L’Antarctique reçoit très peu de précipitations.'],
  ['moyen', 'Quel pays possède le plus grand nombre de lacs au monde ?', ['La Russie', 'La Finlande', 'Le Canada', 'La Suède'], 2, 'Le Canada abrite plus de la moitié des lacs d’eau douce de la planète.'],
  ['moyen', 'Quel détroit sépare l’Espagne du Maroc ?', ['Le Bosphore', 'Gibraltar', 'Ormuz', 'Béring'], 1, 'Le détroit de Gibraltar relie l’Atlantique à la Méditerranée.'],
  ['difficile', 'Quel pays partage la plus longue frontière terrestre avec la France ?', ['L’Espagne', 'L’Italie', 'Le Brésil', 'La Belgique'], 2, 'La Guyane française partage environ 730 km de frontière avec le Brésil.'],
  ['difficile', 'Quel fleuve traverse le plus grand nombre de pays au monde ?', ['Le Nil', 'L’Amazone', 'Le Danube', 'Le Mékong'], 2, 'Le Danube traverse ou borde 10 pays européens.'],
  ['difficile', 'Quelle mer est la plus salée au monde parmi les grands bassins intérieurs ?', ['La mer Rouge', 'La mer Noire', 'La mer Morte', 'La mer Baltique'], 2, 'La mer Morte affiche une salinité proche de 30 %.'],
  ['difficile', 'Dans quel pays se trouve le désert d’Atacama ?', ['Le Pérou', 'Le Chili', 'L’Argentine', 'La Bolivie'], 1, 'Le désert d’Atacama, dans le nord du Chili, est le plus aride du monde.'],
  ['difficile', 'Quel est le point culminant du continent africain ?', ['Le mont Kenya', 'Le Kilimandjaro', 'Le Toubkal', 'Le Rwenzori'], 1, 'Le Kilimandjaro culmine à 5 895 m en Tanzanie.'],
  ['difficile', 'Quel canal relie l’océan Atlantique à l’océan Pacifique ?', ['Le canal de Suez', 'Le canal de Panama', 'Le canal de Corinthe', 'Le canal de Kiel'], 1, 'Le canal de Panama évite le long contournement par le cap Horn.'],
  ['expert', 'Quel est le lac le plus profond du monde ?', ['Le lac Tanganyika', 'Le lac Baïkal', 'Le lac Supérieur', 'Le lac Victoria'], 1, 'Le lac Baïkal, en Sibérie, atteint 1 642 m de profondeur.'],
  ['expert', 'Quel pays est le seul au monde doublement enclavé avec l’Ouzbékistan ?', ['Le Kazakhstan', 'Le Liechtenstein', 'La Mongolie', 'L’Arménie'], 1, 'Le Liechtenstein et l’Ouzbékistan n’ont que des voisins eux-mêmes enclavés.'],
  ['expert', 'Quelle est la fosse océanique la plus profonde de la Terre ?', ['Fosse des Tonga', 'Fosse des Mariannes', 'Fosse de Java', 'Fosse de Porto Rico'], 1, 'Challenger Deep atteint près de 10 984 m dans le Pacifique.'],
  ['expert', 'Quel fleuve se jette dans la mer Caspienne ?', ['Le Tigre', 'La Volga', 'L’Euphrate', 'L’Amou-Daria'], 1, 'La Volga alimente environ 80 % des apports fluviaux de la Caspienne.'],
  ['expert', 'Quel pays possède le plus de fuseaux horaires (territoires d’outre-mer inclus) ?', ['La Russie', 'Les États-Unis', 'La France', 'Le Royaume-Uni'], 2, 'La France couvre 12 fuseaux horaires grâce à ses territoires ultramarins.'],
  ['expert', 'Quelle ville est traversée par le Bosphore et s’étend sur deux continents ?', ['Athènes', 'Le Caire', 'Istanbul', 'Bakou'], 2, 'Istanbul chevauche l’Europe et l’Asie de part et d’autre du Bosphore.'],
  ['expert', 'Quel est le point le plus bas des terres émergées ?', ['La vallée de la Mort', 'La dépression de l’Afar', 'Les rives de la mer Morte', 'La dépression de Qattara'], 2, 'Les rives de la mer Morte se situent à environ −430 m.'],
  ['expert', 'Quel détroit sépare l’Asie de l’Amérique du Nord ?', ['Détroit de Malacca', 'Détroit de Béring', 'Détroit d’Ormuz', 'Détroit de Davis'], 1, 'Le détroit de Béring sépare la Russie de l’Alaska sur environ 85 km.'],
  ['expert', 'Quel est le plus haut sommet d’Amérique du Sud ?', ['L’Aconcagua', 'Le Huascarán', 'Le Chimborazo', 'Le Cotopaxi'], 0, 'L’Aconcagua culmine à 6 961 m en Argentine.'],
  ['expert', 'Dans quel pays se trouve le désert du Karakoum ?', ['Mongolie', 'Turkménistan', 'Ouzbékistan', 'Iran'], 1, 'Le Karakoum occupe environ 70 % du territoire du Turkménistan.'],
  ['facile', 'Quelle île de la Méditerranée est surnommée « l’île de Beauté » ?', ['La Sardaigne', 'La Sicile', 'La Corse', 'Chypre'], 2, 'La Corse est célèbre pour ses reliefs et ses côtes sauvages.'],
  ['facile', 'Quel État américain est composé uniquement d’îles ?', ['La Floride', 'Hawaï', 'L’Alaska', 'Le Maine'], 1, 'Hawaï est un archipel situé au milieu du Pacifique.'],
  ['difficile', 'Quel est le plus grand lac d’Afrique par sa superficie ?', ['Le lac Tanganyika', 'Le lac Malawi', 'Le lac Victoria', 'Le lac Tchad'], 2, 'Le lac Victoria couvre environ 68 800 km².'],
];

const allChefLieux = DEPARTEMENTS.map((d) => d[2]);
const allDeptNames = DEPARTEMENTS.map((d) => d[1]);
const allDeptCodes = DEPARTEMENTS.map((d) => d[0]);

function buildDeptQuestions(): QuestionData[] {
  const out: QuestionData[] = [];
  DEPARTEMENTS.forEach(([code, name, chefLieu, region, diff], idx) => {
    // Exclude Paris=Paris redundancy from chef-lieu prompt, keep code prompt
    if (name !== chefLieu) {
      out.push(
        makeMcqQuestion(
          `geo-dept-cl-${idx + 1}`,
          'geographie',
          diff,
          `Quel est le chef-lieu du département ${name} (${code}) ?`,
          chefLieu,
          allChefLieux.filter((c) => c !== chefLieu),
          `${chefLieu} est la préfecture (chef-lieu) du département ${name} (${code}), en ${region}.`
        )
      );
    }
    // Add reverse number -> department question for every 2nd département to keep huge variety without overwhelming
    if (idx % 2 === 0) {
      const codeDiff: Difficulty =
        diff === 'facile' ? 'facile' : diff === 'moyen' ? 'moyen' : 'expert';
      out.push(
        makeMcqQuestion(
          `geo-dept-num-${idx + 1}`,
          'geographie',
          codeDiff,
          `À quel département français correspond le numéro ${code} ?`,
          name,
          allDeptNames.filter((n) => n !== name),
          `Le département ${code} est ${name}, situé en région ${region} (préfecture : ${chefLieu}).`
        )
      );
    } else if (diff === 'expert' || diff === 'difficile') {
      // For harder départements, also ask for their number
      out.push(
        makeMcqQuestion(
          `geo-dept-code-${idx + 1}`,
          'geographie',
          'expert',
          `Quel est le numéro du département français : ${name} ?`,
          code,
          allDeptCodes.filter((c) => c !== code),
          `Le département ${name} porte le numéro ${code} et a pour préfecture ${chefLieu}.`
        )
      );
    }
  });
  return out;
}

function formatDeCountry(country: string): string {
  if (country.startsWith('le ')) return `du ${country.slice(3)}`;
  if (country.startsWith('les ')) return `des ${country.slice(4)}`;
  if (/^[aeiouéèêëàâîïôùûüAEIOUÉÈÊË]/.test(country)) return `d’${country}`;
  return `de ${country}`;
}

function buildCapitalQuestions(): QuestionData[] {
  const out: QuestionData[] = [];
  CAPITALS.forEach(([country, capital, continent, diff], idx) => {
    const sameContinent = CAPITALS.filter((c) => c[2] === continent && c[1] !== capital).map((c) => c[1]);
    const fallback = CAPITALS.filter((c) => c[1] !== capital).map((c) => c[1]);
    const distractors = sameContinent.length >= 3 ? sameContinent : fallback;
    const deCountry = formatDeCountry(country);
    out.push(
      makeMcqQuestion(
        `geo-cap-${idx + 1}`,
        'geographie',
        diff,
        `Quelle est la capitale ${deCountry} ?`,
        capital,
        distractors,
        `${capital} est la capitale ${deCountry} (${continent}).`
      )
    );
  });
  return out;
}

export const GEOGRAPHIE_QUESTIONS: QuestionData[] = [
  ...buildQuestions('geographie', 'geo-core', HANDCRAFTED_GEO),
  ...buildCapitalQuestions(),
  ...buildDeptQuestions(),
];
