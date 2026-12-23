/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ---------- reconnaître une personne sous toutes ses écritures ----------
   La table dit « Bernard Kibouz → Agent A ». Dans les entretiens, la même personne est « Monsieur Kibouz », « KIBOUZ », « B. Kibouz »,
   « Bernard »… Ce fichier déduit ces écritures des paires connues (core.js, pseudoPairs) et dit, pour chacune, si elle désigne à coup sûr la personne.
   Deux fautes seraient aussi graves : laisser sortir un nom, et remplacer un mot ordinaire (« Petit, il allait à la ferme »). D'où trois issues :
   - la personne est sûre : son pseudonyme ;
   - le nom de famille est porté par plusieurs personnes, le prénom par plusieurs personnes toutes à masquer : [nom masqué], [prénom masqué], qui ne désignent personne ;
   - le doute porte sur le mot lui-même, ou sur un prénom que porte aussi quelqu'un d'autre : le texte ne change pas, et la page des exports le signale (nomsARelire). */
const NOM_MASQUE = '[nom masqué]', PRENOM_MASQUE = '[prénom masqué]';
const mots_ = s => new Set(s.trim().split(/\s+/));
/* civilités : ce qui suit est un nom de famille */
const NOM_CIVIL = mots_('m mr mm mme mmes mlle mlles me monsieur madame messieurs mesdames mademoiselle mesdemoiselles docteur docteure dr dre professeur professeure pr maitre veuve');
/* particules : « de Kerval » se dit aussi « Kerval » (douces) ; « Le Goff », « Ben Ali » ne se coupent pas (dures) */
const NOM_DOUX = mots_('de du des d da das dos do di della del'), NOM_DUR = mots_('le la les l el al ben bin bint van von der den ter ten mac mc o n m saint sainte st ste ait ould abd abdel abdoul abdou abou bou');
/* premier mot d'un établissement, d'un lieu : ce n'est pas une personne, on n'en détache rien */
const NOM_LIEUDIT = /^(lycees?|colleges?|ecoles?|hopita(l|ux)|cliniques?|centres?|mairies?|villes?|villages?|rues?|avenues?|boulevards?|bd|places?|allees?|impasses?|quais?|ponts?|squares?|parcs?|stades?|gares?|aeroports?|stations?|metro|quartiers?|cites?|residences?|maisons?|ehpad|chu|universites?|facultes?|instituts?|laboratoires?|associations?|fondations?|societes?|entreprises?|groupes?|cabinets?|services?|etablissements?|organisations?|structures?|communes?|departements?|regions?|cantons?|prefectures?|tribuna(l|ux)|cours?|prisons?|syndicats?|partis?|federations?|unions?|comites?|conseils?|assemblees?|ministeres?|agences?|banques?|credit|caisses?|mutuelles?|theatres?|musees?|bibliotheques?|mediatheques?|eglises?|paroisses?|monts?|cols?|vals?|vallees?|lacs?|ile|iles|foyers?|creches?|cafes?|restaurants?|hotels?|librairies?|editions?|journal|revue|projet|programme|prix|loi|reforme|affaire|lieux?|air|pole|credit|securite|forces?|france|electricite|compagnie|office|maison|carrefour|radio|tele|hotel|club|amicale|collectif|reseau|pays|plan|festival|usines?|mines?|chantiers?|forges?)$/;
/* mots ordinaires qui sont aussi des noms : en tête de phrase, la majuscule ne prouve rien. S'y ajoutent les mots écrits en minuscules dans le corpus */
const NOM_MOTS = mots_(`petit petite petits grand grande gros grosse blanc blanche noir noire brun brune roux rousse rouge vert verte gris grise jaune bleu bleue rose roses violette marguerite olive prune capucine iris jasmin melissa
 boulanger boucher marchand meunier berger bergere charpentier maire fontaine riviere mont bois pre pres champ champs marais fleur fleurs clemence constance aurore aube desire desiree parfait parfaite bon bonne bonnet chevalier comte baron prince princesse page moine abbe pape pretre clerc
 mercier macon tailleur tisserand couturier cordonnier vacher porcher fournier poirier pommier cerisier noyer chene olivier laurier buisson foret colline vallee val vallon montagne pont moulin maison maisons chateau tour tours place ville renard loup lion agneau mouton chevreau poisson goujon pigeon merle moineau faucon coq poulain cheval corbeau corneille
 hiver printemps ete automne janvier fevrier mars avril mai juin juillet aout septembre octobre novembre decembre lundi mardi mercredi jeudi vendredi samedi dimanche noel paques toussaint jour jours nuit midi minuit matin soir soleil lune etoile ciel nuage vent orage neige
 neveu cousin cousine parent parents frere soeur pere mere fils fille gendre mari femme homme enfant jeune vieux vieille beau bel belle gentil gentille joli jolie doux douce sage hardi gaillard vaillant courtois leger legere fort forte ferme franc franche francais francaise allemand anglais breton bretonne normand picard lorrain bourguignon flamand basque espagnol portugais suisse catalan savoyard auvergnat marin pecheur chasseur sauvage bourgeois vilain carre rond ronde long longue court courte bas basse haut haute
 roi reine duc marquis seigneur maitre valet page soldat sergent caporal capitaine colonel general amiral gendarme garde sergent juge avocat notaire greffier huissier bailly prevot
 claire pierre pierres ange anges victoire celeste reine france dieu espoir esperance foi charite modeste prudence patience felicite juste juste clement constant prosper aime aimee cher chere merci bien mal mieux moins plus tout tous toute rien personne quelque chose peut etre alors donc ainsi apres avant comme quand pendant depuis hier demain aujourd oui non bon bah ben voila enfin
 barre barriere carriere besogne bataille guerre paix lance epee bouclier cloche clocher clef cle serrure porte portail fenetre table chaise lit marteau masse pioche pelle hache couteau ciseau aiguille fil laine soie velours coton drap
 pain lait beurre fromage vin biere cidre sel poivre sucre miel farine avoine froment seigle orge foin paille grain graine racine branche feuille epine ronce rosier lavande menthe persil thym romarin oseille chou choux navet carotte poireau oignon
 cour cours cage gage plage page rage sable roche rocher roc caillou cailloux gravier terre argile platre ciment brique tuile ardoise fer acier cuivre plomb argent or
 leger lenoir lent vite vif vive viva guide pilote passager voyageur pelerin ermite saint sainte martyr diable demon fee
 tixier carton cadet aine dernier premier second tiers quart demi double triple simple riche pauvre maigre gras grasse vrai faux droit gauche plein vide sec humide chaud froid tiede bonhomme villain bienvenue bonjour bonsoir salut adieu
 mission passion raison saison prison garnison poison boisson chanson facon lecon rancon tronc souche sillon labour moisson vendange vigne vigneron laboureur fermier metayer jardinier bucheron charbonnier forgeron ferron serrurier potier tuilier couvreur peintre sculpteur graveur musicien chanteur danseur acteur auteur
 emploi agricole populaire social sociale national nationale general generale departemental regional urbain public publique mutuel solidarite liberte egalite fraternite nord sud est ouest central centrale nouveau nouvelle international internationale
 ami amie amis amour coeur corps tete main bras jambe pied doigt oeil yeux nez bouche dent langue oreille barbe moustache cheveu`);
/* noms de villes, de régions, de pays et autres noms propres : seul un « Monsieur » dit qu'il s'agit de la personne */
const NOM_LIEUX = mots_(`paris lyon marseille toulouse nice nantes strasbourg montpellier bordeaux lille rennes reims toulon grenoble dijon angers nimes villeurbanne clermont ferrand aix brest limoges tours amiens perpignan metz besancon orleans rouen mulhouse caen nancy argenteuil montreuil roubaix tourcoing nanterre avignon poitiers creteil versailles pau calais colmar bourges cannes antibes dunkerque
 beziers valence troyes lorient quimper niort chambery beauvais cholet vannes bayonne laval arras evreux belfort annecy blois chartres auxerre nevers moulins bastia ajaccio sete albi agen tarbes castres arles vienne orange lens douai cambrai soissons senlis meaux melun dreux saumur royan cognac angouleme perigueux bergerac aurillac rodez millau cahors foix carcassonne narbonne gap digne briancon lourdes dax vichy roanne thiers macon beaune sens langres verdun epinal lure vesoul dole
 france europe afrique amerique asie bretagne normandie picardie champagne lorraine alsace bourgogne franche provence savoie dauphine auvergne limousin gascogne guyenne languedoc roussillon corse berry anjou maine poitou touraine aquitaine occitanie ardennes vosges jura alpes pyrenees landes gironde dordogne creuse correze lot tarn aude herault gard drome isere ain rhone loire allier cher indre vendee sarthe mayenne orne eure oise aisne somme marne meuse moselle yonne
 belgique suisse italie espagne portugal allemagne angleterre irlande ecosse pologne roumanie grece turquie russie ukraine algerie maroc tunisie egypte liban syrie israel palestine senegal mali cameroun congo gabon guinee togo benin niger tchad madagascar maurice reunion martinique guadeloupe guyane mayotte haiti canada quebec bresil mexique chine japon inde londres madrid rome berlin bruxelles geneve lausanne alger tunis rabat dakar florence venise milan naples turin lisbonne athenes
 internet facebook google windows zoom word excel renault peugeot citroen carrefour leclerc casino michelin`);
const NOM_PRENOMS = mots_(`aaron abdallah abdelaziz abdelkader abdou abdoulaye abel abraham achille adama adam adele adeline adil adolphe adrien adrienne agathe agnes ahmed aicha aime aimee alain alan alban albane albert alberte albertine alex alexandra alexandre alexandrine alexia alexis alfred ali alice alicia alida aline alix alma alphonse amadou amanda amandine amar ambre amelie amin amina aminata amine amir ana anais anastasia anatole andre andrea andree ange angela angele angelina angeline angelique anissa anita anna annabelle anne annette annick annie anouk anthony antoine antoinette antonin antonio apolline ariane arlette armand armande armelle arnaud arsene arthur assia astrid aude audrey auguste augustin aure aurelie aurelien aurore awa axel axelle ayoub aziz aziza
 babette bachir bakary baptiste barbara barnabe bastien beatrice benedicte benjamin benoit berenice bernadette bernard bertille bertrand bilal blaise blandine boris boubacar brahim brice brigitte bruno
 cadet camille candice carine carl carla carlos carmen carole carolina caroline catherine cecile cedric celeste celestin celia celine cesar chantal charlene charles charlotte cheikh cherif chloe christel christelle christian christiane christine christophe claire clara clarisse claude claudette claudia claudie claudine clea clemence clement clementine cloe clotilde colette coline constance constant coralie corentin corinne cyprien cyril cyrille
 daisy dalila damien daniel daniela daniele danielle dany daphne david deborah delphine denis denise desire desiree diane didier dimitri djamila dominique donatien dora doriane dorothee driss dylan
 edgar edith edmond edmonde edouard edwige elena eleonore elia eliane elias elie eliette eline elisa elisabeth elise eliza ella elodie eloi eloise elsa elvire emeline emile emilie emilien emma emmanuel emmanuelle enzo eric erika ernest ernestine erwan esteban estelle esther ethan etienne eudes eugene eugenie eva evan eve evelyne
 fabian fabien fabienne fabrice fadila fanny farid farida fatiha fatima fatma fatou fatoumata faustine felicie felicite felix ferdinand fernand fernande fernando firmin flavie flora flore florence florent florian floriane fouad franca francesca francesco francine francis francisco franck francois francoise frank frederic frederique
 gabin gabriel gabrielle gael gaelle gaetan gaetane gaspard gaston gauthier gautier genevieve geoffrey george georges georgette gerald geraldine gerard geraud germain germaine ghislain ghislaine gilbert gilberte gilles gillian gino gisele giulia giuseppe gladys gontran gregoire gregory guilhem guillaume guillemette gustave guy guylaine gwenael gwenaelle gwendoline
 habib hadrien hafida hakim halima hamid hamza hanna hannah hanane hassan heidi helena helene henri henriette herve hicham hilaire hippolyte honore honorine horace hortense houria hubert hugo hugues huguette hussein
 ibrahim ibrahima ida idriss ignace igor ilan ilies ilona ines ingrid irene irina iris isaac isabelle ismael issa ivan ivana
 jacky jackie jacob jacqueline jacques jade jamal jamila jane janine jasmine jason javier jean jeanine jeanne jeannette jeannine jennifer jenny jeremie jeremy jerome jessica jessy joachim joana joao joel joelle joey johan johann johanna john jonas jonathan jordan jorge jose joseph josephine josette josiane josselin joyce juan judith jules julia julian julie julien julienne juliette justin justine
 kadiatou kader karin sean ines nina kamel karen karim karima karine karl katia kelly kenza kevin khadija khaled killian koffi
 laetitia laila lamia lancelot lara laura laure laurence laurene laurent laurie lea leandre leila lena leo leon leonard leone leonie leontine leopold leslie liam lila lilian liliane lilou lina linda line lionel lisa lise lisette livia loic lola lorenzo loris lou louane louis louisa louise louisette loup luc luca lucas lucette lucie lucien lucienne lucile lucille lucrece ludivine ludovic luigi luis lydia lydie lyes
 maddy madeleine mae mael maelle maelys magali magalie maguy mahamadou malika malik mamadou manon manuel manuela marc marceau marcel marcelle marcelline marco margaux margot marguerite maria mariam mariama marianne marie mariette marilyn marin marina marine mario marion marius marlene marta marthe martial martin martine maryline maryse maryvonne mateo mathias mathieu mathilde mathis mathurin matthias matthieu maud maude maurice mauricette max maxence maxime maximilien mehdi melanie melina melissa melodie mia michael michel michele micheline michelle miguel mickael milan mireille mohamed mohammed moise mona monique morgan morgane mouna mounir moussa mustapha myriam
 nabil nadege nadia nadine naima najat nassim nastasia natacha nathalie nathan nawal nelly nestor nicolas nicole nina ninon noa noah noe noel noele noelie noelle noemie nora norbert nordine nour
 oceane octave octavie odette odile odilon olga olive oliver olivia olivier omar oscar oumar ousmane
 pablo paola paolo pascal pascale pascaline patrice patricia patrick paul paula paule paulette paulin pauline pedro perrine philibert philippe philippine philomene pia pierre pierrette pierrick pierrot priscilla prosper
 quentin rabah rachel rachid rachida rafael raissa raoul raphael raphaelle rayan raymond raymonde rebecca regine regis reine remi remy renaud rene renee ricardo richard rita robert roberte roberto robin roch rodolphe rodrigue rodrigo roger roland rolande romain romane romeo romuald ronan rosa rosalie rose roseline rosine roxane ruben ruth
 sabine sabrina sacha said saida salah salim salima salome salvador sam samba samia samir samira samuel samy sandra sandrine sara sarah sasha saturnin sebastien segolene selim selma serena serge sergio severine seydou sidonie siham silvia simeon simon simone sixtine slimane sofia sofiane soizic solange solene sonia sophia sophie soraya souad stanislas stella stephane stephanie steven suzanne suzette suzie sybille sylvain sylvaine sylvestre sylvette sylviane sylvie
 tania tanguy tarek tatiana teddy teo teresa thea theo theodore theophile therese thibaud thibault thibaut thierry thomas tiago tidiane tiffany timothee titouan tom tony toussaint tristan
 ugo ulysse urbain ursule valentin valentine valerie valery vanessa vera veronique victoire victor victoria victorien vincent vincente violaine violette virgile virginie vivien viviane vladimir
 wafa walid wassim wilfried william willy xavier yacine yael yan yanis yann yannick yasmina yasmine yassine yoann yohan yolande youcef youssef yvan yves yvette yvon yvonne zacharie zahra zakaria zelie zineb zoe zohra zoubida`);
/* prénoms qui sont aussi des noms de famille courants : « Monsieur Bernard » n'est pas forcément Bernard Kibouz */
for (const p of mots_(`kofi kouassi kouame kouadio yao konan akissi affoue aya babacar khady pape mor modou serigne demba samba sekou souleymane moriba bakari lamine lassana sadio ndeye astou coumba rokia rokhaya binta djeneba kadidia mariame maimouna salimata nafissatou assetou oumou penda ramata sira awa fanta hawa issouf seydou drissa siaka bourama tiemoko boubou cheick chaka yaya zoumana koumba
 mourad djamel nassima nassera rym ryad riad hayet hayat houda ihsane ikram imane imen ines jalila jihane kahina lounes mahdi malek meriem messaoud miloud mokhtar mounia nabila naoual narimane nawel nesrine noureddine rania redouane reda rim saad sabri safia samy sihem slim soumaya taoufik tahar wahiba wissam yazid younes yousra zahia zaki zohr abdelhamid abdelkrim abdelmalek abdellah abderrahmane belkacem boualem brahim cherifa djilali fethi ghania habiba hacene hadj hocine kheira laid larbi lakhdar lotfi mahmoud mansour mohand mouloud nacer nacera nordine omar rabia ramdane saadia smail yamina zineddine
 joaquim manuel fatinha fatima rui nuno vasco goncalo catarina lurdes conceicao ines teresa graca luisa helder armindo adelino amelia deolinda filipe henrique jose maria rosario pilar mercedes dolores consuelo encarnacion ramon rafael alvaro alejandro enrique esteban diego pepe paco giovanni luca matteo antonella giuliana rosella salvatore vincenzo domenico
 minh thuy linh huong lan mai anh dung hung tuan thanh hoa hien phuong quang trung hai wei ling mei xiao jun hui yuki kenji hiroshi akira
 nolwenn gwenn maiwenn enora loeiza rozenn annaig yannig goulven tugdual ronan malo maiwen riwan ewen erell tifenn katell soazig corentine perig mael padrig herveline jakez
 hans klaus jurgen wolfgang helmut dieter uwe heinz gunter greta ingeborg sven lars nils bjorn soren anders erik zbigniew krzysztof andrzej piotr pawel marek jerzy tomasz wojciech agnieszka malgorzata katarzyna lukasz jan stanislaw josef jiri vaclav ivana milos dragan zoran milica jelena bogdan ion mihai radu ioana andreea elena vlad sergei dmitri natalia olga tatiana oksana svetlana igor yuri mehmet mustafa ayse fatma emine hatice murat kemal emre elif zeynep yusuf hasan huseyin serkan ibrahima
 emma jack james john mary peter paul robert william henry edward george charles steve kate susan alice ethel gaspard adelaide adelie agate aliette amaury anatole ansel aubin auriane aymeric berangere calixte cassandre celian cleo come cyriaque delphin diego dorian eleanor elio eliott elouan emeric ennio esteve eulalie evariste fantine faustin fleur gaby garance gatien geraldine ghislain gildas gwen helie honorin iseult jade janis jeannot joan jocelyn jocelyne jordane judicael julienne lazare leonce leontine lilya lison loan lois louison lubin ludmilla madeline maelle maia marcelin marielle marilou marjolaine marjorie martial melaine melchior meryl mylene nahel nais nathanael noam oriane orlane perle pierre-yves quitterie raphaelle romaric rosemarie samson sibylle solene stephan swann tancrede timeo tiphaine titouan ugo valere victorine viviana wendy yannis yoan yolaine yseult`)) NOM_PRENOMS.add(p);
NOM_PRENOMS.delete('france');
const NOM_DOUBLE = mots_('adam albert alexandre andre antoine armand arnaud auguste augustin barthelemy baptiste benard benoit bernard bertrand blaise charles claude clement constant daniel david denis didier etienne eugene fabien felix ferdinand francois gabriel gautier gauthier georges gerard germain gilbert gilles guillaume guy henri henry herve hilaire hubert hugues jacob jacques jean jerome joseph julien laurent leon leonard louis luc lucas marc marcel marie martial martin mathieu maurice michel nicolas noel olivier pascal paul perrin philippe pierre raymond remy rene renaud richard robert robin roger roland romain sebastien simon sylvestre thibault thierry thomas urbain valentin victor vincent');

/* « rue Kibouz », « lycée de Kerval » : le lieu, pas la personne */
const NOM_VOIE = /^(lycees?|colleges?|ecoles?|hopital|cliniques?|mairies?|villes?|villages?|rues?|avenues?|boulevards?|bd|places?|allees?|impasses?|quais?|ponts?|squares?|parcs?|stades?|gares?|aeroports?|stations?|quartiers?|communes?|cantons?|prefectures?|prisons?|musees?|chateaux?|monts?|cols?|vallees?|lacs?|iles?|saint|sainte|st|ste)$/;
const NOM_PLI = new Map();
/* une écriture sans majuscules ni accents : « VÉRIN », « Verin » et « Vérin » sont le même nom */
function nomPli(s) { let v = NOM_PLI.get(s); if (v === undefined) { if (NOM_PLI.size > 3e5) NOM_PLI.clear(); NOM_PLI.set(s, v = norm(s).replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[đðłøß]/g, c => ({ đ: 'd', ð: 'd', ł: 'l', ø: 'o', ß: 'ss' }[c]))); } return v; }
const nomMaj = t => { const c = t.charCodeAt(0); return c < 128 ? c > 64 && c < 91 : t[0] !== t[0].toLowerCase(); }, nomTout = t => t.length > 1 && t === t.toLocaleUpperCase('fr') && t !== t.toLocaleLowerCase('fr');
const nomLus = t => { const L = []; for (const m of t.matchAll(/[\p{L}\p{M}]+/gu)) L.push({ t: m[0], p: nomPli(m[0]), s: m.index, e: m.index + m[0].length }); return L; };
/* « M », « Me » : la majuscule compte (« il me », « m’a dit ») */
const nomCivil = (w, gap) => NOM_CIVIL.has(w.p) && (!/^(m|me|mm)$/.test(w.p) || nomMaj(w.t)) && /^\.?[_ \u00a0\u202f]{0,2}$/.test(gap);

/* ce que le corpus dit des mots, relevé une fois par source : combien de fois en minuscule et en majuscule, et ce qui suit un mot à majuscule */
const NOM_RELEVE = new WeakMap();
function nomReleve(d) {
  const c = NOM_RELEVE.get(d); if (c && c.text === d.text) return c;
  const n = new Map(), suite = new Map(), civil = new Set(), L = nomLus(d.text || '');
  for (let i = 0; i < L.length; i++) {
    const w = L[i], av = L[i - 1], gap = av ? d.text.slice(av.e, w.s) : '', maj = nomMaj(w.t); let x = n.get(w.p); if (!x) n.set(w.p, x = { bas: 0, maj: 0, t: w.t });
    if (maj) { x.maj++; if (!nomMaj(x.t)) x.t = w.t; } else if (!(av && nomCivil(av, gap)) && !/[_\d@.-]/.test(d.text[w.s - 1] || '') && !/^(?:[_\d@-]|\.\w)/.test(d.text.slice(w.e, w.e + 2))) x.bas++;      // « monsieur kibouz » ne fait pas de « kibouz » un mot ordinaire
    if (av && nomCivil(av, gap)) civil.add(w.p);
    const av2 = L[i - 2], par = av && av2 && maj && nomMaj(av2.t) && (NOM_DOUX.has(av.p) || NOM_DUR.has(av.p)) && /^[ \u00a0]$/.test(d.text.slice(av2.e, av.s)) && /^[ \u00a0'’]$/.test(gap);      // « Bernard de Villiers », « Bernard Le Goff »
    if (par) { if (!suite.has(av2.p)) suite.set(av2.p, new Set()); suite.get(av2.p).add(w.p); }
    if (maj && av && nomMaj(av.t) && /^[ \u00a0]$/.test(gap)) { if (!suite.has(av.p)) suite.set(av.p, new Set()); suite.get(av.p).add(w.p); }
  }
  const r = { text: d.text, n, suite, civil }; NOM_RELEVE.set(d, r); return r;
}
function nomCorpus() {
  const R = P.documents.filter(d => !d.tr).map(nomReleve), mem = new Map();
  return {
    R, compte(p) { let v = mem.get(p); if (!v) { v = { bas: 0, maj: 0 }; for (const r of R) { const x = r.n.get(p); if (x) { v.bas += x.bas; v.maj += x.maj; } } mem.set(p, v); } return v; },
    commun(p) { if (NOM_MOTS.has(p)) return true; const v = this.compte(p); return v.bas > 1 && v.bas * 2 >= v.maj && !NOM_PRENOMS.has(p); },
    suites(p) { const s = new Set(); for (const r of R) for (const x of r.suite.get(p) || []) s.add(x); return s; },
  };
}

/* « M. Bernard de Kerval (agent) », « KIBOUZ Bernard », « Kibouz, Bernard », « Entretien Kibouz 3.docx » → { pre, fam } ; null si ce n'est pas une personne.
   pre, fam : mots pliés ; fam garde aussi si le mot portait une majuscule (« de la Tour ») */
function nomLire(brut, sur) {
  let t = String(brut || '').normalize('NFC'); t = (t.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').trim() || t).replace(/\.[a-z0-9]{2,5}$/i, '').replace(/_/g, ' ');
  const out = [];
  for (let part of t.split(/\s+(?:et|&)\s+|[;/|\n]|\s[–—-]\s/)) {
    const v = part.match(/^([^,]+),\s*(.+)$/); let force = 0;
    if (v) { const a = nomLus(v[1]), b = nomLus(v[2]); if (b.length && b.length <= 2 && b.every(w => NOM_PRENOMS.has(w.p)) && a.length <= 3) { force = a.length; part = v[1] + ' ' + v[2]; } else part = v[1]; }
    let W = nomLus(part).map((w, i, L) => ({ ...w, av: i ? part.slice(L[i - 1].e, w.s) : '' })), init = W.length; W = W.filter(w => W.length === 1 || !((w.p.length === 1 && !NOM_DUR.has(w.p) && !NOM_DOUX.has(w.p) && !/^['’]/.test(part.slice(w.e))) || /^(dite?|alias|nee?|epouse)$/.test(w.p) && !nomMaj(w.t))); init -= W.length;
    let civil = false, ote = 0;
    while (W.length) {
      const w = W[0]; if (nomCivil({ ...w, t: w.t[0].toUpperCase() + w.t.slice(1) }, W[1] ? W[1].av : ' ') && !(W.length === 1)) civil = true;
      else if (!(LAB_ROLE.test(w.p) || /^(docs?|fichiers?|seances?|retranscriptions?|verbatims?|cas|sources?|numero|version)$/.test(w.p) || (ote && /^(avec|de|du|n|no)$/.test(w.p) && !nomMaj(w.t)))) break;
      W.shift(); ote++; if (force) force--;
    }
    if (!W.length) continue;
    if (!W.some(w => nomMaj(w.t))) { if (!civil && (!sur || ote) || W.length > 3) continue; } else { const k = W.findIndex((w, i) => !nomMaj(w.t) && !NOM_DOUX.has(w.p) && !NOM_DUR.has(w.p) && !(i === 0 && (sur || NOM_PRENOMS.has(w.p)))); if (k === 0) continue; if (k > 0) W = W.slice(0, k); }
    if (!W.length || W.length > 7 || (NOM_LIEUDIT.test(W[0].p) && !civil)) continue;
    // le prénom : ce que l'écriture dit (capitales, virgule), sinon ce que la liste des prénoms dit, sinon le premier mot
    let pre = [], fam = W; const prenom = w => NOM_PRENOMS.has(w.p), capit = W.map(w => nomTout(w.t)), noyau = w => !NOM_DOUX.has(w.p) && !NOM_DUR.has(w.p) && w.p.length > 1;
    if (W.length > 1 && !(civil && !W.some(prenom))) {
      let k = 0;
      if (force > 0) { fam = W.slice(0, force); pre = W.slice(force); }
      else if (capit.some(Boolean) && capit.some((c, i) => !c && noyau(W[i]))) { fam = W.filter((w, i) => capit[i] || !noyau(w)); pre = W.filter((w, i) => !capit[i] && noyau(w)); }
      else if (!prenom(W[0]) && prenom(W.at(-1))) { pre = [W.at(-1)]; fam = W.slice(0, -1); }
      else if (prenom(W[0]) || noyau(W[0])) {
        k = 1; while (k < W.length - 1 && prenom(W[k]) && noyau(W[k]) && W.slice(k + 1).some(noyau)) k++;
        pre = W.slice(0, k); fam = W.slice(k);
      }
    }
    if (fam.map(w => w.p).join('').length < 2) continue;
    out.push({ pre, fam, sur: !!(sur || civil || init || pre.some(prenom) || (W.length === 1 && prenom(W[0]))), seul: W.length === 1, prenomSeul: W.length === 1 && !civil && prenom(W[0]) });
  }
  return out;
}
/* un nom de famille et ce qui s'en dit seul : « Kibouz-Varentin » → Kibouz, Varentin ; « de La Tour » → La Tour ; « Le Goff » → Le Goff */
function nomUnites(fam) {
  const U = []; let acc = [], doux = false;
  const poser = () => { if (acc.length) { const lache = doux && !nomMaj(acc[0].t) && acc.length > 1; U.push({ mots: (lache ? acc.slice(1) : acc).map(w => w.p), doux: doux || lache }); } acc = []; doux = false; };
  for (const w of fam) {
    if (NOM_DOUX.has(w.p) && !(fam.length === 1)) { if (acc.length) poser(); doux = true; }
    else { acc.push(w); if (!(NOM_DUR.has(w.p) || w.p.length === 1)) poser(); }
  }
  poser(); return U;
}

/* toutes les écritures à chercher pour une liste de paires ; d : la source à qui la liste appartient. Refait seulement si les paires, les textes ou les
   personnes connues ont changé */
const NOM_MEMO = new Map();
function nomsDe(pairs, d) {
  if (!P || !pairs.some(p => String(p.from || '').trim())) return null;
  const C = nomCorpus(), qui = [], cle = JSON.stringify(pairs); for (const x of P.documents) { for (const a of P.attributes) if (isNameAttr(a) && x.attrs?.[a.id]) qui.push(String(x.attrs[a.id])); for (const l of Object.keys(x.speakers || {})) if (labNom(l)) qui.push(l); }
  for (const k of P.cases.items) if (/\S\s+\S/.test(k.name || '')) qui.push(k.name);
  const id = d?.id || '', m = NOM_MEMO.get(id), gens = qui.join('\n');
  if (m && m.cle === cle && m.gens === gens && m.d === d && m.R.length === C.R.length && m.R.every((r, i) => r === C.R[i])) return m.N;
  const N = nomsCalcul(pairs, d, C, [...new Set(qui)]); if (NOM_MEMO.size > 400) NOM_MEMO.clear(); NOM_MEMO.set(id, { cle, gens, d, R: C.R, N }); return N;
}
function nomsCalcul(pairs, d, C, qui) {
  const idx = new Map(), gens = new Map(), dits = new Set(), exacts = [];
  for (const p of pairs) {
    const from = String(p.from || '').trim(), to = String(p.to ?? ''); if (from && !p.autre && !p.alias && nomMaj(from)) exacts.push([from, to]); if (!from || NOM_LIEUDIT.test(nomPli(to).replace(/^(la|le|les|l|un|une)[ '’]/, '').split(/[^a-z]/)[0])) continue;
    for (const w of nomLus(to)) dits.add(w.p + '\u0000' + to);
    for (const q of nomLire(from, p.qui)) {
      // un prénom que la liste ne connaît pas : deux mots à majuscule, ni lieu ni mots ordinaires, sont une personne
      if (!q.sur && (q.pre.length || q.seul) && [...q.pre, ...q.fam].filter(w => !NOM_DOUX.has(w.p) && !NOM_DUR.has(w.p)).every(w => nomMaj(w.t) && !NOM_LIEUX.has(w.p) && !C.commun(w.p))) q.sur = true;
      const cle = [...q.pre, ...q.fam].map(w => w.p).sort().join(' '); if (gens.has(cle)) { if (q.sur) gens.get(cle).sur = true; continue; }
      gens.set(cle, { ...q, to, cle, brut: from });
    }
  }
  if (!gens.size && !exacts.length) return null;
  const poser = (mots, o) => { if (!mots.length || mots.some(m => !m)) return; const k = mots.join(' '), L = idx.get(mots[0]) || []; let x = L.find(e => e.k === k); if (!x) { L.push(x = { k, mots, n: mots.length, plein: null, fam: new Map(), pre: new Map(), strict: false }); idx.set(mots[0], L); } o(x); };
  const P_ = L => L.map(w => w.p);
  for (const g of gens.values()) {
    const fam = P_(g.fam), pre = P_(g.pre), sansDoux = fam.slice(fam.findIndex(w => !NOM_DOUX.has(w))), U = nomUnites(g.fam), plein = type => x => { x.plein ||= { to: g.to, type }; };
    if (pre.length) {
      for (const f of new Set([fam, sansDoux, ...U.map(u => u.mots)])) {
        for (const q of [pre, pre.slice(0, 1)]) { poser([...q, ...f], plein('nom')); poser([...f, ...q], plein('nom')); }
        const i1 = pre[0][0], i2 = pre.map(w => w[0]); poser([i1, ...f], plein('init')); if (i2.length > 1) { poser([...i2, ...f], plein('init')); poser([i2.join(''), ...f], plein('init')); }
        poser([pre.join('') + f.join('')], plein('colle')); poser([f.join('') + pre.join('')], plein('colle')); if (f.join('').length > 4) poser([i1 + f.join('')], plein('colle'));
        poser([...f, i1], plein('fin'));
      }
      poser([...pre, sansDoux.find(w => !NOM_DUR.has(w))?.[0] || sansDoux[0][0]], plein('fin'));
    }
    if (g.prenomSeul) { poser(fam, x => { x.pre.set(g.to, g); }); continue; }
    if (fam.length > 1) { poser(fam, x => { x.fam.set(g.to, g); if (sansDoux.length < fam.length) x.civil = true; }); if (fam.join('').length > 4) poser([fam.join('')], x => { x.fam.set(g.to, g); }); }      // « de Kerval » en entier : seulement après « Monsieur »
    for (const u of [...(sansDoux.length < fam.length && NOM_DUR.has(sansDoux[0]) && !nomMaj(g.fam[fam.length - sansDoux.length].t) ? [] : [{ mots: sansDoux }]), ...U]) {
      const court = u.mots.join('').length < 3, com = u.mots.filter(m => !NOM_DUR.has(m)).every(m => C.commun(m));
      poser(u.mots, x => { x.fam.set(g.to, g); if (court || (u.doux && com)) x.strict = true; });
      const nu = u.mots.at(-1); if (u.mots.length > 1 && nu.length > 3 && NOM_DUR.has(u.mots[0]) && !C.commun(nu)) poser([nu], x => { x.fam.set(g.to, g); });      // « El Amrani » se dit aussi « Amrani »
      if (u.mots.length > 1 && u.mots.join('').length > 4) poser([u.mots.join('')], x => { x.fam.set(g.to, g); });      // « Legoff »
    }
    if (pre.length) poser(pre, x => { x.pre.set(g.to, g); }); if (pre.length > 1) poser(pre.slice(0, 1), x => { x.pre.set(g.to, g); x.moitie = true; });      // « Jean » pour Jean-Pierre : un doute
  }
  // un lieu, un établissement : la même écriture sans accents ni traits d'union (« Saint Etienne »)
  for (const [from, to] of exacts) { const m = nomLus(from); if (m.map(w => w.p).join('').length > 3 && !(m.length === 1 && C.commun(m[0].p)) && m.map(w => w.p).join('').length > from.replace(/[^\p{L}]/gu, '').length - 1 && !/[\d]/.test(from)) poser(m.map(w => w.p), x => { x.plein ||= { to, type: 'exact', maj: m.map(w => nomMaj(w.t)) }; }); }
  // les autres personnes que le projet connaît, sans les masquer : elles rendent un prénom ou un nom incertain
  const autres = [], ajoute = t => { for (const q of nomLire(t, true)) if (!gens.has([...q.pre, ...q.fam].map(w => w.p).sort().join(' '))) autres.push(q); }, dejaDits = new Set(pairs.map(p => pseudoKey(String(p.from || '').trim())));
  for (const t of qui) if (!dejaDits.has(pseudoKey(t.trim()))) ajoute(t);
  const aPre = new Set(), aFam = new Set(); for (const q of autres) { if (q.prenomSeul) aPre.add(q.fam[0].p); else { for (const u of nomUnites(q.fam)) aFam.add(u.mots.join(' ')); if (q.pre.length) { aPre.add(q.pre[0].p); aPre.add(P_(q.pre).join(' ')); } } }
  const tousFam = new Set([...gens.values()].filter(g => !g.prenomSeul).flatMap(g => P_(g.fam)));
  for (const L of idx.values()) {
    L.sort((a, b) => b.n - a.n);
    for (const x of L) {
      x.commun = x.mots.filter(m => !NOM_DUR.has(m) || x.n === 1).every(m => C.commun(m)); x.lieu = x.n === 1 && NOM_LIEUX.has(x.k); x.prenom = NOM_PRENOMS.has(x.k);
      x.sur = [...x.fam.values(), ...x.pre.values()].some(g => g.sur) || C.R.some(r => r.civil.has(x.k));
      if (x.fam.size) x.toFam = x.fam.size > 1 || aFam.has(x.k) ? NOM_MASQUE : [...x.fam.keys()][0];
      if (x.pre.size) {
        const to = [...x.pre.keys()][0]; let doute = x.moitie || aPre.has(x.k) || [...dits].some(v => { const [m, t] = v.split('\u0000'); return m === x.k && !x.pre.has(t); });
        if (!doute && x.n === 1) for (const s of C.suites(x.k)) {
          if ([...x.pre.values()].some(g => g.fam.some(w => w.p === s)) || NOM_DOUX.has(s) || NOM_DUR.has(s) || s.length < 2 || STOP_NOM.has(s) || NOM_CIVIL.has(s) || [...tousFam].some(f => nomVoisin(s, f))) continue;
          doute = true; break;
        }
        x.toPre = doute ? null : x.pre.size > 1 ? PRENOM_MASQUE : to;
      }
    }
  }
  return { idx, d, C, vus: new Map(), tousFam, dits: new Set([...dits].map(v => v.split('\u0000')[0])) };
}
const STOP_NOM = mots_('je tu il elle on nous vous ils elles ce ca c l le la les un une des mais et ou donc or ni car oui non si que qui quoi dont a au aux en y ne pas plus mon ma mes ton ta tes son sa ses notre votre leur leurs quand comme alors enfin bon bonjour bonsoir bien voila merci donc puis apres avant aussi moi toi lui eux ok euh hein');
/* « Claire Fontaine » dans la table, « à la claire fontaine » dans le texte : des mots ordinaires, sans leurs majuscules */
function nomOrdinaire(f, m) { const A = nomLus(f), B = nomLus(m); return A.length === B.length && A.some((w, i) => nomMaj(w.t) && !nomMaj(B[i].t)) && B.every(w => NOM_MOTS.has(w.p) || NOM_DUR.has(w.p) || NOM_DOUX.has(w.p)); }
const NOM_INIT = { c: 'k', q: 'k', p: 'f', z: 's', y: 'i' }, nomInit = c => NOM_INIT[c] || c;
const nomVoisin = (a, b) => b.length > 4 && a.length > 3 && a !== b && Math.abs(a.length - b.length) < 4 && nomInit(a[0]) === nomInit(b[0]) && typeof nomProche === 'function' && nomProche(a, b) != null;

const nomVoisinDe = (p, x) => [...x.pre.values()].some(g => g.fam.some(w => w.p === p || nomVoisin(p, w.p)));

/* un passage isolé (début d'une citation) se juge avec le texte qui l'entoure dans la source */
function nomAutour(text, s, e, d) {
  let a = text.slice(Math.max(0, s - 60), s), b = text.slice(e, e + 60), bord = false;
  if (d?.text && text.length < d.text.length && text.length > 11 && /\s/.test(text)) {
    if (s < 60) { const k = d.text.indexOf(text.slice(0, Math.max(e, 40))); if (k > 0) a = d.text.slice(Math.max(0, k - 60), k) + a; else if (k < 0) bord = true; }
    if (text.length - e < 60) { const q = text.slice(Math.min(s, Math.max(0, text.length - 40))), k = d.text.indexOf(q); if (k >= 0) b += d.text.slice(k + q.length, k + q.length + 60); }
  }
  const A = nomLus(a), B = nomLus(b), av = A.at(-1), ap = B[0], entier = !av && !ap && !bord;
  return { ap2: B[1], apres2: B[1] ? b.slice(B[0].e, B[1].s) : '', av, avant: av ? a.slice(av.e) : a, av2: A.at(-2), ap, apres: ap ? b.slice(0, ap.s) : b, entier };
}
/* une écriture trouvée → ce qui la remplace, ou null ; dire(sorte) : le doute, pour la page des exports */
function nomJuger(x, W, i, text, N, dire) {
  const L = W.slice(i, i + x.n), s = L[0].s, e = L.at(-1).e;
  for (let j = 1; j < L.length; j++) {
    const g = text.slice(L[j - 1].e, L[j].s), p = x.plein?.type;
    if (!(p === 'init' && L[j - 1].p.length < 3 ? /^\.?[-_ \u00a0]{0,2}$/ : /^(?:[-_ \u00a0\u202f'’.]| {2}| ?\n ?)$/).test(g) || (g.includes('\n') && (x.plein || /^\s*:/.test(text.slice(e))))) return null;
  }
  const maj = L.map(w => nomMaj(w.t)), fichier = /[_\d@]/.test(text[s - 1] || '') || /[_\d@]/.test(text[e] || '') || /^[-.]\w/.test(text.slice(e, e + 2)) && !/^-(?:l[àa]|ci|m[êe]me|t|[a-z]{2,}\b)/i.test(text.slice(e, e + 40)) || /\w[-.]$/.test(text.slice(Math.max(0, s - 2), s)) && /\.\w{2,4}$/.test(text.slice(-6)) || /^\S+\.(m4a|mp3|wav|mp4|mov|aac|ogg|flac|wma|docx?|odt|rtf|txt|md|pdf|srt|vtt|json|csv|xlsx?)\b/i.test(text.slice(e, e + 120));
  if (x.plein) {
    const t = x.plein.type;
    if (t === 'init') { if (maj[0] && maj.at(-1) && (/^\./.test(text.slice(L[0].e)) || fichier)) return x.plein.to; if (!fichier || !maj.every(m => !m)) { if (!x.fam.size && !x.pre.size) return null; } else return x.plein.to; }
    else if (t === 'fin') { if (L.at(-1).t.length === 1 && maj[0] && maj.at(-1) && !/^['’]/.test(text.slice(e)) && /^(\.|\s*$|\s*[,;:)\]»])/.test(text.slice(e))) return x.plein.to; if (!x.fam.size && !x.pre.size) return null; }
    else if (t === 'colle') { if (!x.fam.size && !x.pre.size) return x.commun ? null : x.plein.to; }
    else if (t === 'exact') { if (maj.every((v, j) => v || !x.plein.maj[j])) return x.plein.to; if (!x.fam.size && !x.pre.size) return null; }
    else { const noyau = L.filter(w => !NOM_DOUX.has(w.p) && !NOM_DUR.has(w.p)); if (noyau.every(w => nomMaj(w.t)) || fichier || noyau.some(w => !N.C.commun(w.p) && !NOM_LIEUX.has(w.p) && !NOM_PRENOMS.has(w.p))) return x.plein.to; return null; }
  }
  const c = nomAutour(text, s, e, N.d), civil = !!c.av && nomCivil(c.av, c.avant), doute = k => { dire?.(k, L.map(w => w.t).join(' ')); return null; };
  const M = maj[0] || maj.at(-1), serre = /^[- '’]$/.test(c.apres) || c.apres === '\u00a0', colleAv = /^[- \u00a0]$/.test(c.avant), avMaj = c.av && nomMaj(c.av.t) && colleAv && !STOP_NOM.has(c.av.p), apMaj = c.ap && nomMaj(c.ap.t) && serre && !/['’]/.test(c.apres) && !STOP_NOM.has(c.ap.p);
  const debut = !c.av || /[.!?…:\n«»"“”([\])–—•/]|(^|\s)-\s/.test(c.avant), crie = nomTout(L[0].t) && ((c.av && nomTout(c.av.t)) || (c.ap && nomTout(c.ap.t)));
  const lieudit = c.av && (NOM_VOIE.test(c.av.p) || (NOM_DOUX.has(c.av.p) && c.av2 && NOM_VOIE.test(c.av2.p))) && /^\.?[-_ \u00a0'’]$/.test(c.avant);
  if (x.fam.size) {
    if (civil) return x.commun && !maj[0] ? doute('mot') : x.toFam;              // « monsieur le maire », « un monsieur petit »
    if (x.colle && x.commun) return maj[0] ? doute('mot') : null;                // « La Fontaine » pour Lafontaine
    if (x.civil) return (avMaj && !maj[0]) || (maj[0] && maj.at(-1) && !(debut && /^(de|du|des|d)$/.test(L[0].p))) ? x.toFam : null;                       // « de Kerval » : la suite essaiera « Kerval »
    if (x.pre.size) return M ? NOM_MASQUE : null;                                // prénom de l'un, nom de l'autre
    if (!x.sur && !fichier) return M && !x.commun && !x.lieu ? doute('incertain') : null;
    if (x.lieu || x.strict) return M ? doute('mot') : null;
    if (!M) return !x.commun && (fichier || c.entier) ? x.toFam : x.commun ? null : doute('minuscule');
    if (lieudit) return doute('lieu');
    const autre = avMaj && NOM_PRENOMS.has(c.av.p) && ![...x.fam.values()].some(g => g.pre.some(w => w.p === c.av.p));      // « Sylvie Kibouz » n'est pas Bernard Kibouz
    if (x.commun && (debut || crie || (avMaj && !autre) || apMaj)) return doute('mot');
    if (autre) return NOM_MASQUE;
    if (x.prenom && apMaj) return doute('mot');                                  // « Martin Luther King », « Henri IV »
    if (x.prenom) return avMaj && c.avant === '-' ? null : NOM_MASQUE;           // « Martin » : le nom de l'un, peut-être le prénom d'un autre
    return x.toFam;
  }
  if (x.pre.size) {
    if (!M) return !x.commun && x.toPre && (fichier || c.entier) ? x.toPre : civil && !x.commun && x.toPre ? x.toPre : null;
    if (/^-$/.test(c.avant) && c.av && nomMaj(c.av.t) || /^-$/.test(c.apres) && c.ap && nomMaj(c.ap.t)) return fichier && x.toPre ? x.toPre : null;      // « Jean-Bernard »
    if (lieudit) return null;
    if (!x.sur && !civil) return x.commun || x.lieu ? null : doute('incertain');
    if (!x.toPre) return doute('prenom');
    if (civil) return NOM_DOUBLE.has(x.k) ? doute('prenom') : x.toPre;
    if (c.av && avMaj && NOM_PRENOMS.has(c.av.p)) return doute('prenom');
    if (/^[ \u00a0]$/.test(c.apres) && ((apMaj && !NOM_CIVIL.has(c.ap.p) && !nomVoisinDe(c.ap.p, x)) || (c.ap2 && nomMaj(c.ap2.t) && /^[ \u00a0'’]$/.test(c.apres2) && (NOM_DOUX.has(c.ap.p) || (NOM_DUR.has(c.ap.p) && nomMaj(c.ap.t)))))) return doute('prenom');      // « Bernard Petit », « Bernard de Villiers »
    if (x.lieu) return doute('mot');
    if (x.commun && (crie || (debut && !/^(a|avait|m|me|nous|lui|disait|dit|travaille|travaillait)$/.test(c.ap?.p || '')) || (debut && c.ap?.t === 'à'))) return doute('mot');
    return x.toPre;
  }
  return null;
}
/* remplacements dans un texte : [{ at, len, to }] */
/* N est refait dès qu'un texte, une paire ou une personne change : tant qu'il vaut, un même paragraphe donne la même réponse. Sans cette mémoire, chaque
   codage relirait tout le corpus pour le contexte de Claude */
function nomsDans(text, N, dire) {
  if (!N) return []; if (dire) return nomsChercher(text, N, dire);
  let L = N.vus.get(text); if (!L) { if (N.vus.size > 20000) N.vus.clear(); N.vus.set(text, L = nomsChercher(text, N)); } return L.map(x => ({ ...x }));
}
function nomsChercher(text, N, dire) {
  const out = []; text = text.replace(/[\u2010\u2011]/g, '-'); const W = nomLus(text);
  for (let i = 0; i < W.length; i++) {
    let L = N.idx.get(W[i].p);
    if (W[i + 1] && (NOM_DUR.has(W[i].p) || NOM_DOUX.has(W[i].p) || W[i].p.length === 1)) for (const n of [2, 3]) {      // « N’Diaye » pour Ndiaye, « Du Bois » pour Dubois
      const G = W.slice(i, i + n), k = G.map(w => w.p).join(''); if (G.length < n || !nomMaj(G.at(-1).t) || !(nomMaj(G[0].t))) continue; const x = N.idx.get(k)?.find(y => y.k === k && y.fam.size);
      if (x) L = [...(L || []), { ...x, mots: G.map(w => w.p), n, plein: null, pre: new Map(), colle: true, commun: G.filter(w => !NOM_DUR.has(w.p) && !NOM_DOUX.has(w.p) && w.p.length > 1).every(w => N.C.commun(w.p)) }];
    }
    if (!L) continue;
    for (const x of L) {
      if (i + x.n > W.length) continue; let k = 1; while (k < x.n && W[i + k].p === x.mots[k]) k++; if (k < x.n) continue;
      const to = nomJuger(x, W, i, text, N, dire); if (to == null) continue;
      const fin = W[i + x.n - 1].e;
      out.push({ at: W[i].s, len: fin - W[i].s + (x.plein?.type === 'fin' && /^\.\s+\p{Ll}/u.test(text.slice(fin, fin + 4)) ? 1 : 0), to }); i += x.n - 1; break;
    }
  }
  return out;
}

/* ce que Glose laisse tel quel faute de certitude, dans les sources qui peuvent sortir : [{ t, n, sorte, ref }], le plus fréquent d'abord.
   Une source à la fois, pour ne pas figer la page ; encore() : la page est toujours là */
async function nomsARelire(encore) {
  const M = new Map(), projet = P, plus = (sorte, t, n = 1, ref) => { const k = nomPli(t) + sorte, x = M.get(k); if (x) x.n += n; else M.set(k, { t, n, sorte, ref }); };
  let connus = null, gens = new Set(), ecrits = new Map();
  for (const d of [...P.documents]) {
    if (d.privacy === 'nocite' || d.tr || !d.text) continue; await new Promise(z => setTimeout(z)); if (P !== projet || !encore()) return null;
    const N = pseudoPairs(d).noms; if (!N) continue; nomsDans(d.text, N, plus);
    connus ||= N; for (const f of N.tousFam) if (f.length > 4) gens.add(f);
    for (const [p, x] of nomReleve(d).n) if (x.maj && p.length > 3) { const y = ecrits.get(p); if (y) y.n += x.maj; else ecrits.set(p, { t: x.t, n: x.maj }); }
  }
  if (connus) for (const [p, x] of ecrits) {                       // « Kibous » est peut-être « Kibouz » mal transcrit
    if (connus.idx.has(p) || NOM_PRENOMS.has(p) || NOM_LIEUX.has(p) || connus.tousFam.has(p)) continue;
    const f = [...gens].find(f => nomVoisin(p, f)); if (f && !connus.C.commun(p) && !connus.dits.has(p)) plus('voisin', x.t, x.n, f);
  }
  return [...M.values()].sort((a, b) => b.n - a.n);
}
