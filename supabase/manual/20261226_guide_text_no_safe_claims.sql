-- Guide text: no "safe" claims in our own voice (owner, 2026-12-26).
-- NOT a migration and NOT applied. Run by hand only after the owner approves
-- the PR, then redeploy the site.
--
-- 112 guides, 338 edits. Only our own sentences change. What guests wrote stays
-- (checked against the stored reviews), and so do the question headings, "No
-- listing is a safety guarantee" and advice to the traveler ("pack safe snacks").
--
-- Part 1 only computes the changes, into the temp table guide_text_changes.
-- Part 2 backs up and writes. A guide edited since 2026-12-26 is skipped (its
-- text hash no longer matches), so a second run changes nothing. Edits are keyed
-- by the first 8 characters of md5(content_markdown) and the sentence's order.
-- In an edit, find '*' replaces the whole sentence, '-' deletes it, and a find
-- ending in "…" runs to the end of the sentence.

-- ---- Part 1: compute ----
create or replace function pg_temp.edit_sentence(s text, f text, r text) returns text
language plpgsql as $f$
declare p int; key text := rtrim(f, '…');
begin
  if f = '*' then return r; end if;
  if f = '-' then return ''; end if;
  p := strpos(s, key);
  if p = 0 or strpos(substr(s, p + 1), key) > 0 then
    raise exception 'text not found exactly once: "%" in "%"', f, s;
  end if;
  if f like '%…' then
    return left(s, p - 1) || r || coalesce(substring(s from '[.!?]["”*]*$'), '');
  end if;
  return replace(s, key, r);
end $f$;

drop table if exists pg_temp.guide_text_changes;
create temp table guide_text_changes(slug text, k int, old text, new text);

do $do$
declare g record; h record; e record; t text;
begin
  for g in
    select a.slug, a.content_markdown m, x.hash
    from unnest(string_to_array('3f18d9bb d8cfbc28 abf4b891 250cc957 e62af53b eda492bf 34961c00 d18ec394 e1b141f1 953c0086 bd49709a 6422a590 a253fcf5 8dec5468 affb5cc0 e77b0f92 26e9d0b3 0584da35 181d59e5 cbeac82d 0a2dfe84 a2c12708 aa360bbc 26aec15a a0dce13e e2cb6745 1458a8eb a989afa8 4f670ad3 48f4252f 451758fb 177defd0 c1ddcc5c 9fc64db1 6e2721eb 44cfbc83 38aaa7b4 51293ce1 4ee42b55 2fcd156e cf888245 170f493f 71c2f751 a6ba4c9e e8c9c4dd 804dd36a 9e977472 8b833f17 3d1de785 573e43ce 545964fa 9af45fbb db5b6652 4e86934c a54b9eea 66d91f8d ed806872 e53e51f0 bb44ca15 91c921b5 b332a9c6 3b2b5555 68328af4 8cf01233 22019309 a29df184 363be3b8 0f587f18 84723006 f7a8878c c159a354 fd556155 3f982580 7c22c2fa 18fb79ac d9457eee c2ec4bb2 49d289f8 cc3b75c9 11e15ef5 f320dafe 184acb84 31139924 3f3a1966 2753d774 a9b71a81 a9d66615 38c33078 38ab4800 8348662f 44da193c 3e637f55 4b5ceaec 4ce2f8a3 c62c72ba 644aab9c 1e691797 b8d10110 7ad891d5 ebb14562 d317df12 a98c6634 b8b9867f aceb6e3f 3130b0ef 17266729 e0b3411d df76df83 74c5cbdd c0ece73f 3e719eff dd9cc13f', ' ')) x(hash)
    join public.seo_articles a on left(md5(a.content_markdown), 8) = x.hash and a.status = 'published'
  loop
    for h in
      select row_number() over (order by o) k, trim(s) s
      from regexp_split_to_table(g.m, '\n|(?<=[.!?]["”*]?)\s+') with ordinality x(s, o)
      where s ~* '\y(un)?safe(ly|r|st|ty)?\y'
    loop
      t := h.s;
      for e in select f, r from (values
  ('3f18d9bb',1,1,'have praised the hotel for its meticulous approach to food safety','have written about how the hotel handled their meals'),
  ('3f18d9bb',4,2,'prioritize guest safety, especially…','take food allergies seriously'),
  ('d8cfbc28',1,3,'safe and delicious options','gluten-free and allergy-friendly options'),
  ('d8cfbc28',2,4,'*','One guest with celiac disease wrote that the restaurant accommodates many allergens and that they felt very safe eating there.'),
  ('d8cfbc28',3,5,'enjoy safely','order'),
  ('d8cfbc28',4,6,'to ensure safe dining','before you order'),
  ('d8cfbc28',5,7,'*','Each of these restaurants was mentioned by guests who wrote about allergies or dietary needs.'),
  ('abf4b891',1,8,' while keeping you safe',''),
  ('250cc957',1,9,', indicating that…',''),
  ('250cc957',2,10,', confirming that…',' with its gluten-free baking'),
  ('250cc957',3,11,', resulting in a satisfying and safe meal',''),
  ('250cc957',4,12,', emphasizing…',''),
  ('e62af53b',1,13,'*','One guest recommends La Cantina to anyone "looking for safe and tasty gluten-free meals."'),
  ('e62af53b',2,14,'safe items','items'),
  ('eda492bf',1,15,'safe and delicious meals','gluten-free and allergy-friendly meals'),
  ('eda492bf',2,16,', ensuring a safe dining experience',''),
  ('34961c00',2,17,', indicating…',''),
  ('34961c00',3,18,'focuses solely on providing a safe dining experience','serves only gluten-free food'),
  ('34961c00',4,19,'the safe options','the gluten-free options'),
  ('34961c00',5,20,', providing a safe atmosphere for diners with dietary concerns',' and wrote that they felt very safe'),
  ('34961c00',6,21,'to ensure a safe and enjoyable experience','for travelers with food allergies'),
  ('34961c00',7,22,'can find safe and enjoyable meals','can look for gluten-free options'),
  ('d18ec394',2,23,'prioritize food safety and accommodate different food allergies','have guest reviews that mention allergies or dietary needs'),
  ('e1b141f1',1,24,'prioritize your comfort and safety','take your diet seriously'),
  ('953c0086',1,25,'dine safely and enjoy delicious meals','ask about gluten-free and allergy-friendly food'),
  ('953c0086',2,26,', knowing that…',''),
  ('953c0086',3,27,' while ensuring a safe dining environment',''),
  ('953c0086',4,28,'convenient and safe choice','convenient choice'),
  ('953c0086',5,29,'offers a completely celiac-safe menu that also considers vegan options','was described by one guest as having an entire menu that is "celiac safe and gluten free," with vegan options'),
  ('953c0086',6,30,'the safe handling of allergens, which…','how allergens were handled'),
  ('953c0086',7,31,'that is committed to providing safe dining experiences for those with food allergies','with many gluten-free options'),
  ('bd49709a',1,32,'a safe yet enjoyable dining experience','gluten-free food'),
  ('bd49709a',2,33,'flavor or safety','flavor'),
  ('bd49709a',3,34,'-',''),
  ('bd49709a',4,35,', ensure a safe and enjoyable culinary experience',' were all mentioned in guest reviews'),
  ('6422a590',1,36,'prioritize safe and healthy eating','offer gluten-free or vegan food'),
  ('6422a590',2,37,'without compromising safety',''),
  ('6422a590',3,38,'that specializes in coeliac-safe goods','that one guest called "coeliac safe"'),
  ('6422a590',4,39,'to ensure your meal is safe','and ask how your meal is prepared'),
  ('a253fcf5',1,40,', ensuring a safer dining experience',''),
  ('a253fcf5',2,41,'both safe and enjoyable','enjoyable'),
  ('8dec5468',1,42,' in a safe environment',''),
  ('affb5cc0',1,43,'Allergy-Safe Berlin Stays','Berlin Stays With Allergies'),
  ('e77b0f92',1,44,'that make the dining experience safe and enjoyable','to try'),
  ('e77b0f92',2,45,'is certified safe for individuals with celiac disease','is certified for celiac guests by AIC, the Italian celiac association, according to one guest'),
  ('e77b0f92',3,46,', showcasing…',''),
  ('e77b0f92',4,47,'to enjoy a safe and delectable culinary experience',''),
  ('26e9d0b3',1,48,', ensuring a safe dining experience',''),
  ('0584da35',3,49,'its commitment to food safety and allergy awareness','its allergy awareness'),
  ('0584da35',4,50,'prioritize food allergy safety and accommodations','have guest reviews that mention allergies or dietary needs'),
  ('181d59e5',1,51,'delicious, safe meal options','gluten-free meals'),
  ('cbeac82d',3,52,'all-safe culinary experience','gluten-free menu'),
  ('0a2dfe84',1,53,'a safe and enjoyable culinary experience','gluten-free or allergy-friendly food'),
  ('0a2dfe84',2,54,'and access to safe food options',''),
  ('0a2dfe84',4,55,' while prioritizing your health and safety',''),
  ('a2c12708',2,56,'-',''),
  ('a2c12708',3,57,'a safe option','an option'),
  ('a2c12708',4,58,'-',''),
  ('a2c12708',5,59,', showcasing…',''),
  ('a2c12708',6,60,'to ensure your meal is safe','before you order'),
  ('a2c12708',7,61,'prioritize the safety and satisfaction of their guests with food allergies','have guest reviews that mention allergies or dietary needs'),
  ('aa360bbc',1,62,'for a safer and more enjoyable stay','before and during your stay'),
  ('26aec15a',1,63,'This level of commitment to customer safety reinforces Umami’s reputation as','Guests describe Umami as'),
  ('a0dce13e',1,64,'Dining Safely in Cancun with','Dining in Cancun with'),
  ('e2cb6745',1,65,'a healthy and safe start to their day','breakfast'),
  ('e2cb6745',2,66,'to ensure your safety',''),
  ('e2cb6745',4,67,'both delightful and safe','a pleasure'),
  ('1458a8eb',1,68,'dine safely and enjoy delicious meals','ask about gluten-free and allergy-friendly food'),
  ('1458a8eb',2,69,'safe and tasty options','tasty options'),
  ('1458a8eb',3,70,'to ensure the dining experience was safe and enjoyable for someone with celiac disease','for someone with celiac disease'),
  ('1458a8eb',4,71,', promoting a safe dining environment',''),
  ('1458a8eb',5,72,'not only satisfying but safe for those with dietary restrictions','satisfying and suited to their diet'),
  ('1458a8eb',6,73,'to ensure a safe dining experience, making…',''),
  ('a989afa8',1,74,'Visit Christmas Markets Safely With','Visit Christmas Markets With'),
  ('4f670ad3',1,75,' while feeling safe',''),
  ('4f670ad3',2,76,', which ensured they could make safe dining choices without hassle',''),
  ('48f4252f',1,77,'in ensuring a safe and enjoyable visit','to your visit'),
  ('48f4252f',2,78,'dining out safely','dining out'),
  ('48f4252f',3,79,'both enjoyable and safe','more enjoyable'),
  ('451758fb',1,80,'safe and delicious options','plenty of options'),
  ('451758fb',2,81,'enjoy safe gluten-free dining without worry','enjoy gluten-free food'),
  ('451758fb',3,82,'takes customer safety seriously','was reviewed by guests with dietary needs'),
  ('451758fb',4,83,' for a safe and delightful dining experience',''),
  ('177defd0',1,84,'where to safely dine','where to eat'),
  ('177defd0',2,85,', reassuring…',''),
  ('177defd0',3,86,'to a safe dining experience','when you eat out'),
  ('c1ddcc5c',1,87,'safely gluten-free, ensuring…','gluten-free'),
  ('c1ddcc5c',2,88,'to ensure a safe and enjoyable dining experience for everyone','for different diets'),
  ('9fc64db1',2,89,', making…',''),
  ('9fc64db1',3,90,', emphasizing…',''),
  ('9fc64db1',4,91,'to ensure the dining experience was safe and satisfying',''),
  ('9fc64db1',5,92,'dining that''s both delicious and safe','dining'),
  ('6e2721eb',1,93,'to ensure your safety','before you order'),
  ('6e2721eb',2,94,'you can ensure a safe and enjoyable stay','you can enjoy your stay'),
  ('44cfbc83',1,95,'Safe Stays for Food Allergies','Hotel Stays with Food Allergies'),
  ('44cfbc83',2,96,'their commitment to ensuring a safe dining experience for guests with allergies','how guests with allergies describe them'),
  ('44cfbc83',3,97,'comfortable and safe','comfortable'),
  ('44cfbc83',4,98,'plan meals safely and enjoy their stay without anxiety over food choices','plan their meals'),
  ('44cfbc83',6,99,'on your safety or enjoyment due to food allergies','on enjoyment because of food allergies'),
  ('38aaa7b4',1,100,'committed to providing delicious, safe dining options','with gluten-free and allergy-friendly options'),
  ('38aaa7b4',2,101,'Another safe option','Another option'),
  ('38aaa7b4',3,102,', emphasizing…',''),
  ('38aaa7b4',4,103,'for a safe dining experience',''),
  ('38aaa7b4',5,104,'safe options','options'),
  ('38aaa7b4',6,105,'safe options','suitable options'),
  ('38aaa7b4',7,106,'safe dining choices','restaurants'),
  ('51293ce1',1,107,'provide safe and delicious options','can cater for them'),
  ('51293ce1',2,108,'a safe and enjoyable meal','breakfast'),
  ('51293ce1',3,109,'to eat safely','to eat'),
  ('51293ce1',4,110,'by prioritizing your food safety while indulging in the excellent Basque culture and cuisine','and tell every restaurant about your allergy'),
  ('4ee42b55',1,111,'safe and delicious options','options'),
  ('2fcd156e',1,112,'ensure a safe and enjoyable trip','make the trip easier'),
  ('2fcd156e',2,113,'to guest safety is invaluable','matters'),
  ('2fcd156e',3,114,'-',''),
  ('2fcd156e',5,115,'to guest safety','to guests'),
  ('2fcd156e',5,116,'well-equipped to cater to your needs while you explore','worth asking about your needs before you explore'),
  ('cf888245',2,117,', so your food can be prepared safely',''),
  ('170f493f',1,118,'available for a safe and enjoyable dining experience','for gluten-free and allergy-friendly food'),
  ('170f493f',2,119,', ensuring safety while…',''),
  ('170f493f',3,120,'to ensure a safe dining experience','before you order'),
  ('170f493f',4,121,'safe and hearty meals','hearty meals'),
  ('71c2f751',1,122,', making…',''),
  ('71c2f751',2,123,'confirm their meal was safe for their severe nut allergy','talk about their severe nut allergy'),
  ('71c2f751',3,124,', allowing for safe dining without allergic reactions',''),
  ('71c2f751',4,125,'safe restaurants','restaurants'),
  ('71c2f751',5,126,', ensuring a safe and enjoyable dining experience',''),
  ('a6ba4c9e',1,127,', ensuring that…',''),
  ('a6ba4c9e',2,128,'to ensure your food is safe','before you order'),
  ('a6ba4c9e',3,129,'safe dining options','dining options'),
  ('a6ba4c9e',4,130,', ensuring…',''),
  ('e8c9c4dd',2,131,'safe dining locations','places to eat'),
  ('804dd36a',1,132,', showcasing…',''),
  ('804dd36a',2,133,'to ensure safe dining experiences',''),
  ('804dd36a',3,134,'go the extra mile to ensure guests with food allergies can enjoy their stay comfortably and safely','were all mentioned by guests who wrote about their diet or allergies'),
  ('9e977472',1,135,' concerned about health and safety in a new city',''),
  ('8b833f17',1,136,'Traveling Safely in Mexico City','Traveling in Mexico City'),
  ('8b833f17',2,137,'prioritize guest safety and offer careful attention when it comes to','guests have praised for their attention to'),
  ('8b833f17',3,138,'ensure a safer travel experience for individuals with food allergies','have guest reviews that mention allergies or dietary needs'),
  ('8b833f17',4,139,'-',''),
  ('8b833f17',6,140,'requires careful consideration of accommodations that address guest safety','takes some planning before you book'),
  ('3d1de785',2,141,'a celiac-safe alternative','an alternative'),
  ('3d1de785',3,142,'safely and confidently','with fewer surprises'),
  ('573e43ce',1,143,'guess what''s safe to eat','guess what they can eat'),
  ('573e43ce',2,144,'a safe and enjoyable stay','an enjoyable stay'),
  ('545964fa',1,145,'Safe Dining Options','Dining Options'),
  ('9af45fbb',1,146,'dine safely and enjoyably','find them'),
  ('9af45fbb',2,147,'safe gluten-free soy sauce','gluten-free soy sauce'),
  ('9af45fbb',3,148,'to ensure safe food preparation','before you order'),
  ('9af45fbb',4,149,'demonstrate the city''s commitment to providing safe and delicious dining experiences','show the range of what the city offers'),
  ('db5b6652',1,150,'a safe and delightful option','an option to consider'),
  ('db5b6652',2,151,'and commitment to food safety',''),
  ('db5b6652',3,152,'are exemplary in their approach to food safety and customer satisfaction','were all mentioned by guests who wrote about dietary needs'),
  ('4e86934c',1,153,'-',''),
  ('4e86934c',2,154,'-',''),
  ('a54b9eea',1,155,'prioritize your dining safety and satisfaction','have guest reviews that mention allergies or dietary needs'),
  ('a54b9eea',3,156,'providing safe and delicious meals','to try'),
  ('66d91f8d',1,157,'safe and satisfying meals','a satisfying meal'),
  ('ed806872',1,158,'*','One guest wrote that knowing they "can eat whatever they want and be completely safe and free from symptoms, is a rare treat."'),
  ('e53e51f0',1,159,'prioritize guest safety and satisfaction','have guest reviews that mention allergies or dietary needs'),
  ('e53e51f0',2,160,'a safe choice','a choice to consider'),
  ('e53e51f0',3,161,'delicious meals that prioritize your safety','options for different diets'),
  ('bb44ca15',1,162,'prioritize safety and inclusivity','take them seriously'),
  ('bb44ca15',2,163,'to ensure a safe dining experience','to help'),
  ('bb44ca15',3,164,', ensuring a worry-free dining experience',''),
  ('bb44ca15',4,165,'will ensure a safer dining experience','helps the kitchen understand your allergy'),
  ('91c921b5',1,166,', providing safe and enjoyable dining experiences',''),
  ('91c921b5',2,167,', ensuring…',''),
  ('91c921b5',3,168,', which reflects…',''),
  ('91c921b5',4,169,'leading the way in providing safe and delicious meals','among those guests have reviewed'),
  ('91c921b5',5,170,'-',''),
  ('b332a9c6',1,171,'Safe Dining Options','Dining Options'),
  ('b332a9c6',2,172,'safe dining options','dining options'),
  ('b332a9c6',3,173,', perfect…',''),
  ('b332a9c6',4,174,'incredibly careful about food safety and taste','careful with their food'),
  ('b332a9c6',5,175,'in ensuring safety for diners with allergies','with allergies'),
  ('b332a9c6',6,176,', indicating…',''),
  ('b332a9c6',7,177,'safe, delicious options','gluten-free options'),
  ('b332a9c6',8,178,'safe dining experience at THE SECONDROOM','gluten-free options at THE SECONDROOM'),
  ('b332a9c6',8,179,'without worrying about their dietary restrictions','with a dietary restriction'),
  ('3b2b5555',3,180,'safe dining options','dining options'),
  ('3b2b5555',4,181,'both safe and delicious','easier'),
  ('68328af4',1,182,'the assurance of safety when dining here','the gluten-free kitchen'),
  ('68328af4',2,183,'their commitment to providing a safe dining experience','how they respond to guests'),
  ('8cf01233',1,184,'both safe and delightful','a pleasure'),
  ('22019309',1,185,'delicious and safe gluten-free options','gluten-free options'),
  ('22019309',2,186,', ensuring safety for those with dietary restrictions',''),
  ('22019309',3,187,', ensuring a safe and delicious dining experience',''),
  ('22019309',4,188,' safely',''),
  ('a29df184',1,189,', ensuring…',''),
  ('a29df184',2,190,'is particularly dedicated to providing a safe dining experience for those with','has guest reviews that mention'),
  ('a29df184',3,191,'a safe space for those with gluten allergies','a place to consider for those avoiding gluten'),
  ('a29df184',4,192,'regarding food safety and allergies','when guests mention allergies'),
  ('a29df184',5,193,'flavorful and safe dining options','flavor'),
  ('a29df184',6,194,', you can expect a delightful and safe dining experience',', tell the staff about your allergy when you order'),
  ('363be3b8',1,195,', ensuring…',''),
  ('363be3b8',2,196,'dedication to providing safe and delicious dishes for those with allergies','attention to gluten-free guests'),
  ('363be3b8',3,197,'to ensure your meal is prepared safely','before you order'),
  ('363be3b8',4,198,'safe eating experiences','gluten-free food'),
  ('363be3b8',5,199,', knowing you can dine safely',''),
  ('0f587f18',1,200,', making…',''),
  ('0f587f18',2,201,', giving diners peace of mind during their visit',''),
  ('0f587f18',4,202,'that are safe for those with celiac disease','that one guest described as "safe for celiacs"'),
  ('84723006',1,203,'*','One guest wrote, "There are no worries here if you want a gluten-free meal."'),
  ('84723006',2,204,'the safety and quality','the quality'),
  ('84723006',3,205,'safety while enjoying traditional Japanese cuisine','traditional Japanese food'),
  ('84723006',5,206,'you’ll find safe and scrumptious dining experiences','you’ll find gluten-free food'),
  ('f7a8878c',1,207,', ensuring…',''),
  ('f7a8878c',2,208,'seeking safe options alongside','who also want'),
  ('f7a8878c',3,209,'to ensure safe meal preparation','before you order'),
  ('f7a8878c',4,210,'delicious and safe meals','gluten-free meals'),
  ('c159a354',1,211,'underscores the hotel’s dedication to guest safety','shows how the hotel handles gluten-free food'),
  ('c159a354',2,212,'you can ensure that your Finnish adventure is not only enjoyable but also safe for your health needs','you can make your Finnish trip easier'),
  ('fd556155',1,213,'prioritize guest safety while delivering delicious food','have guest reviews that mention allergies or dietary needs'),
  ('fd556155',2,214,'to ensure a safe and enjoyable meal, showcasing…','to the meal'),
  ('fd556155',3,215,', ensuring a safe experience for those with gluten sensitivities',''),
  ('fd556155',4,216,'ensure that every dining experience can be memorable and safe','were all mentioned by guests who wrote about dietary needs'),
  ('3f982580',2,217,'on safety or taste','on taste'),
  ('3f982580',4,218,', knowing…',''),
  ('7c22c2fa',1,219,', ensuring a safe and enjoyable culinary experience',''),
  ('7c22c2fa',2,220,', ensuring plenty of safe choices to enjoy',''),
  ('7c22c2fa',3,221,'safe dining options','dining options'),
  ('7c22c2fa',5,222,'safe breakfast options','breakfast options'),
  ('7c22c2fa',5,223,'visitors can enjoy their culinary adventures worry-free','visitors have two hotels to ask about their allergy'),
  ('18fb79ac',1,224,'-',''),
  ('18fb79ac',2,225,'its guests'' food safety','guests with allergies'),
  ('18fb79ac',3,226,'needing a safe meal','with a special diet'),
  ('18fb79ac',4,227,'to ensure a safe dining experience',''),
  ('18fb79ac',5,228,', reinforcing…',''),
  ('18fb79ac',6,229,'dine safely','eat'),
  ('18fb79ac',7,230,'safety and delicious meals','guests with dietary needs'),
  ('d9457eee',1,231,'prioritize safety and quality','take them seriously'),
  ('d9457eee',2,232,'-',''),
  ('d9457eee',3,233,'This commitment to safety makes it an excellent choice for','It is one to consider for'),
  ('d9457eee',4,234,', providing a safe dining environment',', according to guests'),
  ('d9457eee',5,235,'committed to safe and delicious meals','with gluten-free and allergy-friendly options'),
  ('c2ec4bb2',3,236,', ensuring a safe dining experience',''),
  ('49d289f8',2,237,'prioritize cleanliness and safety for food allergy travelers','have guest reviews that mention allergies or dietary needs'),
  ('49d289f8',3,238,'both enjoyable and safe','more enjoyable'),
  ('cc3b75c9',1,239,'enjoyable and safe','enjoyable'),
  ('cc3b75c9',2,240,'local cuisine safely','local cuisine'),
  ('cc3b75c9',3,241,'to ensure your dining experiences remain safe and enjoyable','for eating out with an allergy'),
  ('11e15ef5',2,242,'enjoy their meal safely','enjoy their meal'),
  ('11e15ef5',4,243,'safe dishes','dishes'),
  ('11e15ef5',5,244,'ensure that every visitor can enjoy safe and delicious meals','were all mentioned by guests who wrote about allergies or dietary needs'),
  ('f320dafe',1,245,'prioritize your safety without compromising on taste or experience','have guest reviews that mention allergies or dietary needs'),
  ('f320dafe',2,246,', creating…',''),
  ('f320dafe',3,247,', showcasing…',''),
  ('f320dafe',4,248,'offers a safe haven for those who need to navigate food sensitivities while enjoying Melbourne’s vibrant dining scene','has guest reviews that mention food sensitivities'),
  ('184acb84',1,249,', ensuring that your stay is both enjoyable and safe',''),
  ('184acb84',2,250,', showcasing…',''),
  ('184acb84',3,251,'ensure that your trip will be as enjoyable as it is safe','are worth contacting before you book'),
  ('31139924',2,252,'flavorful, safe-to-eat meals','flavorful meals'),
  ('31139924',3,253,'safe options','gluten-free options'),
  ('31139924',4,254,'safe, delicious food','gluten-free food'),
  ('31139924',5,255,', you can enjoy safe and satisfying meals',', tell the staff about your allergy when you order'),
  ('3f3a1966',1,256,'both enjoyable and safe','more enjoyable'),
  ('3f3a1966',2,257,', making…',''),
  ('3f3a1966',4,258,' while keeping safety first',''),
  ('2753d774',1,259,'prioritize food safety and customer satisfaction for individuals with dietary restrictions','have guest reviews that mention allergies or dietary needs'),
  ('2753d774',2,260,'-',''),
  ('2753d774',3,261,', ensuring a safe and enjoyable meal',''),
  ('a9b71a81',3,262,'to ensure your meal is prepared safely','before you order'),
  ('a9b71a81',5,263,' while keeping your health and safety a priority',''),
  ('a9d66615',1,264,' while ensuring they have safe food options',''),
  ('38c33078',2,265,'more enjoyable and safe','more enjoyable'),
  ('38c33078',4,266,'to ensure their safety',''),
  ('38c33078',5,267,'prepare your meals safely','prepare your own meals'),
  ('38c33078',6,268,'-',''),
  ('38ab4800',1,269,'enjoy safe and delicious meals','find gluten-free food'),
  ('38ab4800',2,270,'safe dining','gluten-free food'),
  ('38ab4800',3,271,'traditional French cuisine safely','gluten-free French cuisine'),
  ('38ab4800',4,272,', making…',''),
  ('8348662f',2,273,', ensuring a safe and enjoyable dining experience',''),
  ('8348662f',3,274,'to ensure that the food was safe for their dietary needs, showcasing…','with their dietary needs'),
  ('8348662f',4,275,'a safe choice','a choice to consider'),
  ('44da193c',1,276,', ensuring…',''),
  ('44da193c',2,277,', making…',''),
  ('44da193c',3,278,'prioritize food safety and cater to','cater to'),
  ('3e637f55',1,279,'Guests report feeling safe and well taken care of, thanks to the staff''s careful attention to allergies','One guest wrote that staff asked about all their allergies and made sure they felt "safe, comfortable, and well taken care of"'),
  ('3e637f55',2,280,', making…',''),
  ('3e637f55',3,281,'a safe lunch option','a gluten-free lunch option'),
  ('4b5ceaec',1,282,'that ensure a safe and enjoyable dining experience','for gluten-free food'),
  ('4b5ceaec',2,283,', highlighting…',''),
  ('4b5ceaec',3,284,'a safe dining option','a place to eat'),
  ('4b5ceaec',4,285,'safe options','gluten-free options'),
  ('4b5ceaec',5,286,'both delicious and safe','delicious'),
  ('4ce2f8a3',2,287,'to ensure your health and safety','for your allergy'),
  ('c62c72ba',1,288,', ensuring your travel experience is both delicious and safe',''),
  ('c62c72ba',2,289,'safe and flavorful meals','a meal'),
  ('644aab9c',1,290,'a safe and delicious experience','the food'),
  ('644aab9c',3,291,', tailored to ensure safety for their dietary restrictions',', made for their dietary restrictions'),
  ('644aab9c',4,292,'to ensure a safe dining experience',''),
  ('644aab9c',6,293,'prioritize guest safety and comfort','have guest reviews mentioning celiac disease'),
  ('1e691797',1,294,'prioritize safety and cater to','cater to'),
  ('1e691797',2,295,', showcasing…',''),
  ('1e691797',3,296,'-',''),
  ('1e691797',5,297,', clearly…',''),
  ('1e691797',6,298,'-',''),
  ('1e691797',7,299,'adapt the menu safely, showcasing…','adapt the menu'),
  ('1e691797',8,300,'something safe and delicious','something to try'),
  ('b8d10110',1,301,'their commitment to food safety and exceptional care for guests with allergies','how they treat guests with allergies'),
  ('b8d10110',2,302,'to ensure a safe, individually prepared meal, highlighting…','to arrange an individually prepared meal'),
  ('b8d10110',3,303,'*','One guest recommends the hotel to anyone with celiac disease and called it "a place where you''ll be safe."'),
  ('b8d10110',4,304,'both enjoyable and safe','more enjoyable'),
  ('7ad891d5',1,305,'that can help ensure a safe and enjoyable stay','for travelers with food allergies'),
  ('7ad891d5',2,306,'indicates a commitment to safety and guest satisfaction, making…','is worth knowing about if you have allergies'),
  ('7ad891d5',3,307,'to ensure you have safe dining options',''),
  ('ebb14562',1,308,'-',''),
  ('ebb14562',2,309,' safely',''),
  ('d317df12',1,310,'for a safe kebab preparation','before making the kebab'),
  ('d317df12',1,311,', ensuring celiac-safe fries',', for what the guest called "celiac-safe fries"'),
  ('d317df12',2,312,'delicious and safe meal','delicious meal'),
  ('d317df12',3,313,', making…',''),
  ('d317df12',4,314,', especially…',''),
  ('d317df12',5,315,'takes diners'' safety seriously','is also on the list'),
  ('d317df12',6,316,'to ensure your dining experiences are safe and flavorful','and tell each restaurant about your allergy'),
  ('a98c6634',1,317,', ensuring…',''),
  ('a98c6634',2,318,', allowing…',''),
  ('a98c6634',3,319,', ensuring…',''),
  ('b8b9867f',1,320,'prioritize safe and delicious options','offer options for these diets'),
  ('b8b9867f',3,321,'safe and delicious choices','choices'),
  ('aceb6e3f',1,322,'can safely eat','can eat'),
  ('aceb6e3f',2,323,'a safe and satisfying culinary experience','your stay'),
  ('3130b0ef',1,324,'quick, safe, and tasty','quick and tasty'),
  ('3130b0ef',2,325,'safe dining choices','gluten-free choices'),
  ('17266729',1,326,'prioritize guest safety and satisfaction when it comes to food allergies','have guest reviews that mention allergies or dietary needs'),
  ('17266729',2,327,' and a focus on guest safety, these hotels help ensure a comfortable stay',', these hotels are worth contacting before you book'),
  ('e0b3411d',1,328,'a safe and accommodating','an accommodating'),
  ('e0b3411d',2,329,'both safe and delightful','a pleasure'),
  ('df76df83',1,330,'-',''),
  ('df76df83',3,331,' safely',''),
  ('74c5cbdd',1,332,', ensuring a comfortable and safe stay',''),
  ('74c5cbdd',2,333,'a safe option','an option'),
  ('74c5cbdd',4,334,', ensuring…',''),
  ('c0ece73f',2,335,' confidently and safely',' with fewer surprises'),
  ('3e719eff',1,336,'prioritize the comfort and safety of their guests','have guest reviews that mention allergies or dietary needs'),
  ('3e719eff',2,337,', ensuring a safe and enjoyable experience',''),
  ('dd9cc13f',1,338,'enjoy safe and delicious meals','find gluten-free food')
      ) d(hash, k, o, f, r) where d.hash = g.hash and d.k = h.k order by d.o
      loop
        t := pg_temp.edit_sentence(t, e.f, e.r);
      end loop;
      t := regexp_replace(regexp_replace(t, ' +([.,!?])', '\1', 'g'), ' {2,}', ' ', 'g');
      if t <> h.s then
        insert into guide_text_changes values (g.slug, h.k, h.s, t);
      end if;
    end loop;
  end loop;
end $do$;

-- ---- Part 2: back up and write ----
create table if not exists public.seo_articles_backup_20261226 as
  select id, slug, content_markdown, now() as saved_at from public.seo_articles
  where slug in (select slug from guide_text_changes);
alter table public.seo_articles_backup_20261226 enable row level security;

do $do$
declare g record; c record; m text;
begin
  for g in select distinct slug from guide_text_changes loop
    select content_markdown into m from public.seo_articles where slug = g.slug;
    for c in select * from guide_text_changes where slug = g.slug order by k loop
      if c.new = '' then
        m := replace(replace(m, ' ' || c.old, ''), c.old, '');
      else
        m := replace(m, c.old, c.new);
      end if;
    end loop;
    m := regexp_replace(m, '\n{3,}', E'\n\n', 'g');
    update public.seo_articles
    set content_markdown = m, word_count = cardinality(regexp_split_to_array(trim(m), '\s+'))
    where slug = g.slug;
  end loop;
end $do$;

select count(*) edits, count(distinct slug) guides from guide_text_changes;
