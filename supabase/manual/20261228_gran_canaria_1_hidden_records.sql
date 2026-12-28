-- Gran Canaria pilot, step 1 of 2: hidden records (owner's pilot from Muse's PASS list, 2026-12-28).
-- NOT APPLIED YET. Run it after the owner approves the drafts. Nothing here is public:
-- places are active = false and both articles are 'pending_review' (RLS shows only
-- active places and published articles; content-pipeline's backlog ignores inactive
-- places). Step 2 publishes. Idempotent.
-- Every excerpt is a verbatim part of one Google review, read through the Places API
-- (legacy Text Search + Details) on 2026-12-28: 57 calls for the 23 PASS places.
-- La Iguana's is Google's English translation from Spanish, Calma café's two from
-- Norwegian and Italian.
-- Not listed: Ca'Miguel (Google shows it temporarily closed), Sol & Luna, El Senador,
-- Que pasa Tio, Oliver's Grill (no review about gluten or allergies in the 10 Google
-- returned), Abora Interclub Atlantic (the only review found reports cross-contact
-- and staff unsure about gluten-free), Radisson Blu Mogan, Sunwing Arguineguin,
-- Suites & Villas by Dunas, Maspalomas Princess (no such review in the 10).
-- To undo: delete both articles by slug, then the restaurants/hotels ids below
-- (their sources and allergy rows go with them).
begin;

insert into public.restaurants (id, name, slug, city, country, address, website_url, latitude, longitude, allergy_score, verified, active, google_place_id)
values ('19e4b747-9f4a-5cb4-b183-0153f7c7c97d', 'La Korianda', 'la-korianda-gran-canaria', 'Gran Canaria', 'Spain', 'C. Daoiz, 15, 35010 Las Palmas de Gran Canaria, Las Palmas, Spain', null, 28.1325801, -15.4400904, 3.8, false, false, 'ChIJ0-2GwXWVQAwRh0xQCM8TA9A')
on conflict (id) do nothing;
insert into public.restaurant_sources (id, restaurant_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('58c9d0cd-0b15-5b4f-9849-04b1430a0c9e', '19e4b747-9f4a-5cb4-b183-0153f7c7c97d', 'google', 'https://maps.google.com/?cid=14988845764737780871', 'La Korianda', 'The food is genuinely delicious, and it’s such a relief to find a place that takes coeliac safety so seriously. The huge variety on the menu means you actually get to choose rather than settling for just one or two safe options.', 'The food is genuinely delicious, and it’s such a relief to find a place that takes coeliac safety so seriously. The huge variety on the menu means you actually get to choose rather than settling for just one or two safe options.', 3.8)
on conflict (id) do nothing;
insert into public.restaurant_allergy_info (id, restaurant_id, allergen_type, support_level, notes, source_url)
values ('6dd35b1a-10dc-5071-b964-fce232e1fd1d', '19e4b747-9f4a-5cb4-b183-0153f7c7c97d', 'gluten', 'on_request', 'The food is genuinely delicious, and it’s such a relief to find a place that takes coeliac safety so seriously. The huge variety on the menu means you actually get to choose rather than settling for just one or two safe options.', 'https://maps.google.com/?cid=14988845764737780871')
on conflict (id) do nothing;
insert into public.restaurant_sources (id, restaurant_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('f6ed55a6-152f-5df9-95b4-15e66df8902e', '19e4b747-9f4a-5cb4-b183-0153f7c7c97d', 'google', 'https://maps.google.com/?cid=14988845764737780871', 'La Korianda', 'I very recommended delicious food gluten and lactose free.', 'I very recommended delicious food gluten and lactose free.', 3.8)
on conflict (id) do nothing;
insert into public.restaurant_allergy_info (id, restaurant_id, allergen_type, support_level, notes, source_url)
values ('62acec36-f3dd-51a0-a14f-af0f1b33d5a7', '19e4b747-9f4a-5cb4-b183-0153f7c7c97d', 'dairy', 'on_request', 'I very recommended delicious food gluten and lactose free.', 'https://maps.google.com/?cid=14988845764737780871')
on conflict (id) do nothing;
insert into public.restaurants (id, name, slug, city, country, address, website_url, latitude, longitude, allergy_score, verified, active, google_place_id)
values ('4ef41b9c-116b-55bc-9a70-4d2bb01b2b4c', '18° sin gluten', '18-sin-gluten-gran-canaria', 'Gran Canaria', 'Spain', 'C. Covadonga, 2, 35010 Las Palmas de Gran Canaria, Las Palmas, Spain', null, 28.1298033, -15.4469459, 3.8, false, false, 'ChIJ2SxRh4CVQAwRKhS64PI8sQk')
on conflict (id) do nothing;
insert into public.restaurant_sources (id, restaurant_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('5c548584-193e-5286-af73-72a986fa6052', '4ef41b9c-116b-55bc-9a70-4d2bb01b2b4c', 'google', 'https://maps.google.com/?cid=698406431069180970', '18° sin gluten', 'Lovely place, all gluten-free, the owner is very knowledgeable on all things allergies and cross-contamination. Much of the menu is lactose-free and nut-free as well. I have celiac''s, my mom is intolerant to lactose, and my wife has a nut allergy; and we all somehow ate a proper dinner.', 'Lovely place, all gluten-free, the owner is very knowledgeable on all things allergies and cross-contamination. Much of the menu is lactose-free and nut-free as well. I have celiac''s, my mom is intolerant to lactose, and my wife has a nut allergy; and we all somehow ate a proper dinner.', 3.8)
on conflict (id) do nothing;
insert into public.restaurant_allergy_info (id, restaurant_id, allergen_type, support_level, notes, source_url)
values ('a122672b-bf36-5a41-8151-905d78ca18a7', '4ef41b9c-116b-55bc-9a70-4d2bb01b2b4c', 'gluten', 'on_request', 'Lovely place, all gluten-free, the owner is very knowledgeable on all things allergies and cross-contamination. Much of the menu is lactose-free and nut-free as well. I have celiac''s, my mom is intolerant to lactose, and my wife has a nut allergy; and we all somehow ate a proper dinner.', 'https://maps.google.com/?cid=698406431069180970')
on conflict (id) do nothing;
insert into public.restaurant_allergy_info (id, restaurant_id, allergen_type, support_level, notes, source_url)
values ('0f702125-a025-548e-9e17-32adc85ad907', '4ef41b9c-116b-55bc-9a70-4d2bb01b2b4c', 'dairy', 'on_request', 'Lovely place, all gluten-free, the owner is very knowledgeable on all things allergies and cross-contamination. Much of the menu is lactose-free and nut-free as well. I have celiac''s, my mom is intolerant to lactose, and my wife has a nut allergy; and we all somehow ate a proper dinner.', 'https://maps.google.com/?cid=698406431069180970')
on conflict (id) do nothing;
insert into public.restaurant_allergy_info (id, restaurant_id, allergen_type, support_level, notes, source_url)
values ('c60ae1d2-f5ac-5975-b530-17f60db1bb90', '4ef41b9c-116b-55bc-9a70-4d2bb01b2b4c', 'nuts', 'on_request', 'Lovely place, all gluten-free, the owner is very knowledgeable on all things allergies and cross-contamination. Much of the menu is lactose-free and nut-free as well. I have celiac''s, my mom is intolerant to lactose, and my wife has a nut allergy; and we all somehow ate a proper dinner.', 'https://maps.google.com/?cid=698406431069180970')
on conflict (id) do nothing;
insert into public.restaurants (id, name, slug, city, country, address, website_url, latitude, longitude, allergy_score, verified, active, google_place_id)
values ('65a29025-1152-535f-ba56-c99dc0220b47', 'Pizzeria Fermento', 'pizzeria-fermento-gran-canaria', 'Gran Canaria', 'Spain', 'C. Veintinueve de Abril, 43, 35007 Las Palmas de Gran Canaria, Las Palmas, Spain', 'https://pizzeriafermentolaspalmas.eatbu.com/', 28.1392199, -15.4325311, 3.8, false, false, 'ChIJD-9VGQCVQAwRRAOeoyuS4iQ')
on conflict (id) do nothing;
insert into public.restaurant_sources (id, restaurant_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('3722b02d-9ea1-57a3-a8bc-bea9923be3f6', '65a29025-1152-535f-ba56-c99dc0220b47', 'google', 'https://maps.google.com/?cid=2657847446228304708', 'Pizzeria Fermento', 'We had the best experience at pizzeria fermento, the food was really delicious and everything is trusted gluten free which was really important for me as i have celiac disease.', 'We had the best experience at pizzeria fermento, the food was really delicious and everything is trusted gluten free which was really important for me as i have celiac disease.', 3.8)
on conflict (id) do nothing;
insert into public.restaurant_allergy_info (id, restaurant_id, allergen_type, support_level, notes, source_url)
values ('46cfb574-df57-53b8-9041-7fcad0e07faa', '65a29025-1152-535f-ba56-c99dc0220b47', 'gluten', 'on_request', 'We had the best experience at pizzeria fermento, the food was really delicious and everything is trusted gluten free which was really important for me as i have celiac disease.', 'https://maps.google.com/?cid=2657847446228304708')
on conflict (id) do nothing;
insert into public.restaurant_sources (id, restaurant_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('e5e76c4e-0fb6-5d88-91c9-9a3a3aec9d3e', '65a29025-1152-535f-ba56-c99dc0220b47', 'google', 'https://maps.google.com/?cid=2657847446228304708', 'Pizzeria Fermento', 'All the pizzas and drinks are gluten-free, the atmosphere is lovely and welcoming, and the food is absolutely delicious.', 'All the pizzas and drinks are gluten-free, the atmosphere is lovely and welcoming, and the food is absolutely delicious.', 3.8)
on conflict (id) do nothing;
insert into public.restaurant_sources (id, restaurant_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('7257761a-c582-58bc-95f8-24385ce9eb09', '65a29025-1152-535f-ba56-c99dc0220b47', 'google', 'https://maps.google.com/?cid=2657847446228304708', 'Pizzeria Fermento', 'Very nice staff, very good at accommodating to allergies!', 'Very nice staff, very good at accommodating to allergies!', 3.8)
on conflict (id) do nothing;
insert into public.restaurants (id, name, slug, city, country, address, website_url, latitude, longitude, allergy_score, verified, active, google_place_id)
values ('2dd27167-bf96-5034-ad07-84e6d924ce2c', 'La Iguana', 'la-iguana-gran-canaria', 'Gran Canaria', 'Spain', 'Av. de la Democracia, 87, 35018 Las Mesas, Las Palmas, Spain', 'https://restaurantelaiguana.com/', 28.0958226, -15.5025857, 3.8, false, false, 'ChIJX1tCcIiTQAwRdFlJhflum-c')
on conflict (id) do nothing;
insert into public.restaurant_sources (id, restaurant_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('60250161-34f5-5a10-80da-fd91e06e0141', '2dd27167-bf96-5034-ad07-84e6d924ce2c', 'google', 'https://maps.google.com/?cid=16689054862113593716', 'La Iguana', 'A special place for people with celiac disease. A fast-food restaurant designed for those with gluten allergies, so delicious you won''t notice the difference.', 'A special place for people with celiac disease. A fast-food restaurant designed for those with gluten allergies, so delicious you won''t notice the difference.', 3.8)
on conflict (id) do nothing;
insert into public.restaurant_allergy_info (id, restaurant_id, allergen_type, support_level, notes, source_url)
values ('55751b3e-5f3e-592a-80bc-bf47da2fe10e', '2dd27167-bf96-5034-ad07-84e6d924ce2c', 'gluten', 'on_request', 'A special place for people with celiac disease. A fast-food restaurant designed for those with gluten allergies, so delicious you won''t notice the difference.', 'https://maps.google.com/?cid=16689054862113593716')
on conflict (id) do nothing;
insert into public.restaurants (id, name, slug, city, country, address, website_url, latitude, longitude, allergy_score, verified, active, google_place_id)
values ('6fc1dd5c-aee5-5a1e-931b-bcbfe40db9dc', 'Pastelería Singlutencake', 'pasteleria-singlutencake-gran-canaria', 'Gran Canaria', 'Spain', 'C. Venegas, 12, Loc 4, 35003 Las Palmas de Gran Canaria, Las Palmas, Spain', 'http://www.singlutencake.com/', 28.1112468, -15.4176538, 3.8, false, false, 'ChIJDVhfKFuUQAwR4fj_29ifzrg')
on conflict (id) do nothing;
insert into public.restaurant_sources (id, restaurant_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('d8deb851-08ab-5e26-9a7f-b209989c486d', '6fc1dd5c-aee5-5a1e-931b-bcbfe40db9dc', 'google', 'https://maps.google.com/?cid=13316756901933873377', 'Pastelería Singlutencake', 'It was nice to find a fully gluten free bakery in the city.', 'It was nice to find a fully gluten free bakery in the city.', 3.8)
on conflict (id) do nothing;
insert into public.restaurant_allergy_info (id, restaurant_id, allergen_type, support_level, notes, source_url)
values ('486a5725-3ba4-5390-bb32-71b1261ab413', '6fc1dd5c-aee5-5a1e-931b-bcbfe40db9dc', 'gluten', 'on_request', 'It was nice to find a fully gluten free bakery in the city.', 'https://maps.google.com/?cid=13316756901933873377')
on conflict (id) do nothing;
insert into public.restaurant_sources (id, restaurant_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('b3f0331d-7721-5400-83db-e0090139368e', '6fc1dd5c-aee5-5a1e-931b-bcbfe40db9dc', 'google', 'https://maps.google.com/?cid=13316756901933873377', 'Pastelería Singlutencake', 'If you’re gluten free or celiac you have to come here! The churros are absolutely fantastic!', 'If you’re gluten free or celiac you have to come here! The churros are absolutely fantastic!', 3.8)
on conflict (id) do nothing;
insert into public.restaurants (id, name, slug, city, country, address, website_url, latitude, longitude, allergy_score, verified, active, google_place_id)
values ('2b08e0a8-704c-581e-a2a2-44aeaef1bc14', 'Cokí Triana', 'coki-triana-gran-canaria', 'Gran Canaria', 'Spain', 'Calle de Perdomo, 20, 1º, 35002 Las Palmas de Gran Canaria, Las Palmas, Spain', null, 28.1061419, -15.4180736, 3.8, false, false, 'ChIJe8cM-Y-VQAwROU6YAK-eIAA')
on conflict (id) do nothing;
insert into public.restaurant_sources (id, restaurant_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('6d130483-995c-545a-b1ee-7f113f07e74e', '2b08e0a8-704c-581e-a2a2-44aeaef1bc14', 'google', 'https://maps.google.com/?cid=9181673721187897', 'Cokí Triana', 'Also, they were very attentive and perfectly suited to my gluten-free food needs, something I really appreciated.', 'Also, they were very attentive and perfectly suited to my gluten-free food needs, something I really appreciated.', 3.8)
on conflict (id) do nothing;
insert into public.restaurant_allergy_info (id, restaurant_id, allergen_type, support_level, notes, source_url)
values ('b5173e40-443b-53d5-ad66-c492ddfdb1a9', '2b08e0a8-704c-581e-a2a2-44aeaef1bc14', 'gluten', 'on_request', 'Also, they were very attentive and perfectly suited to my gluten-free food needs, something I really appreciated.', 'https://maps.google.com/?cid=9181673721187897')
on conflict (id) do nothing;
insert into public.restaurant_sources (id, restaurant_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('ab7e4fb9-96ad-5f1e-86a4-fb3d73f35e97', '2b08e0a8-704c-581e-a2a2-44aeaef1bc14', 'google', 'https://maps.google.com/?cid=9181673721187897', 'Cokí Triana', 'So nice to be able to eat the same meal with and without gluten with no difference in taste or prize.', 'So nice to be able to eat the same meal with and without gluten with no difference in taste or prize.', 3.8)
on conflict (id) do nothing;
insert into public.restaurants (id, name, slug, city, country, address, website_url, latitude, longitude, allergy_score, verified, active, google_place_id)
values ('24c0754a-e736-5fd2-baba-3502da5d871a', 'Piccola Italia', 'piccola-italia-gran-canaria', 'Gran Canaria', 'Spain', 'Ristorante Piccola Italia, Local 156, 2ª Planta Centro Comercial, 35100 Maspalomas, Las Palmas, Spain', 'http://www.ristorantepiccolaitalia.com/', 27.7682501, -15.5481407, 3.8, false, false, 'ChIJ3Y6zzoliPwwRTGhBQLLcY7Y')
on conflict (id) do nothing;
insert into public.restaurant_sources (id, restaurant_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('954ebd82-5518-5587-83ef-4417d35b37e6', '24c0754a-e736-5fd2-baba-3502da5d871a', 'google', 'https://maps.google.com/?cid=13142590795737557068', 'Piccola Italia', 'My partner is celiac and we had no problem getting food that was safe for him and gluten free. The server understood the seriousness of the condition and helped us navigate to safe choices.', 'My partner is celiac and we had no problem getting food that was safe for him and gluten free. The server understood the seriousness of the condition and helped us navigate to safe choices.', 3.8)
on conflict (id) do nothing;
insert into public.restaurant_allergy_info (id, restaurant_id, allergen_type, support_level, notes, source_url)
values ('607eec77-55a6-5b79-84ac-c10c19d8733c', '24c0754a-e736-5fd2-baba-3502da5d871a', 'gluten', 'on_request', 'My partner is celiac and we had no problem getting food that was safe for him and gluten free. The server understood the seriousness of the condition and helped us navigate to safe choices.', 'https://maps.google.com/?cid=13142590795737557068')
on conflict (id) do nothing;
insert into public.restaurant_sources (id, restaurant_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('2189f9e1-fefc-587b-b722-4e20dccbb921', '24c0754a-e736-5fd2-baba-3502da5d871a', 'google', 'https://maps.google.com/?cid=13142590795737557068', 'Piccola Italia', 'Gluten-free? No problem!! They can make pizza, pasta gluten free.', 'Gluten-free? No problem!! They can make pizza, pasta gluten free.', 3.8)
on conflict (id) do nothing;
insert into public.restaurants (id, name, slug, city, country, address, website_url, latitude, longitude, allergy_score, verified, active, google_place_id)
values ('49d0cb31-7f8d-5faf-b910-1b1d615e3158', 'Miramar Restaurant', 'miramar-restaurant-gran-canaria', 'Gran Canaria', 'Spain', 'Av. Estados Unidos, 54, Second floor, 35100 Maspalomas, Las Palmas, Spain', null, 27.7585787, -15.5761245, 3.8, false, false, 'ChIJL9STN79iPwwRLBwTgrBH5zs')
on conflict (id) do nothing;
insert into public.restaurant_sources (id, restaurant_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('81fcf613-f6bd-585a-b007-f47dd70480f8', '49d0cb31-7f8d-5faf-b910-1b1d615e3158', 'google', 'https://maps.google.com/?cid=4316497591280016428', 'Miramar Restaurant', '2 of us are coeliacs, and as soon as you come inside, there’s a large sign saying ‘gluten free and vegetarian options’. Over 90% of the menu is gluten free, plus the staff are very aware of allergens / ingredients.', '2 of us are coeliacs, and as soon as you come inside, there’s a large sign saying ‘gluten free and vegetarian options’. Over 90% of the menu is gluten free, plus the staff are very aware of allergens / ingredients.', 3.8)
on conflict (id) do nothing;
insert into public.restaurant_allergy_info (id, restaurant_id, allergen_type, support_level, notes, source_url)
values ('890ba2b1-38bd-58a2-ad27-311c8dc59ea7', '49d0cb31-7f8d-5faf-b910-1b1d615e3158', 'gluten', 'on_request', '2 of us are coeliacs, and as soon as you come inside, there’s a large sign saying ‘gluten free and vegetarian options’. Over 90% of the menu is gluten free, plus the staff are very aware of allergens / ingredients.', 'https://maps.google.com/?cid=4316497591280016428')
on conflict (id) do nothing;
insert into public.restaurants (id, name, slug, city, country, address, website_url, latitude, longitude, allergy_score, verified, active, google_place_id)
values ('dcf545ce-2289-52b6-9217-8ca6c98e2961', 'Wapa Tapa', 'wapa-tapa-gran-canaria', 'Gran Canaria', 'Spain', 'Yumbo centrum, Av. Estados Unidos, 54, Loc 232-11, 35100 Maspalomas, Las Palmas, Spain', 'http://wapatapa.com/', 27.7586644, -15.5770509, 3.8, false, false, 'ChIJoeykz7hiPwwRnzAfqWG-TLY')
on conflict (id) do nothing;
insert into public.restaurant_sources (id, restaurant_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('97cc1926-0fb3-5d30-8d84-5a182eae0b61', 'dcf545ce-2289-52b6-9217-8ca6c98e2961', 'google', 'https://maps.google.com/?cid=13136083539791392927', 'Wapa Tapa', 'The menu is completely allergen listed and is all absolutely DELICIOUS. The majority of the menu is completely gluten free including some Asian dishes which in my experience, is very hard to come by when on holiday.', 'The menu is completely allergen listed and is all absolutely DELICIOUS. The majority of the menu is completely gluten free including some Asian dishes which in my experience, is very hard to come by when on holiday.', 3.8)
on conflict (id) do nothing;
insert into public.restaurant_allergy_info (id, restaurant_id, allergen_type, support_level, notes, source_url)
values ('7bad1f75-515e-5bce-b13b-3cf482d15de2', 'dcf545ce-2289-52b6-9217-8ca6c98e2961', 'gluten', 'on_request', 'The menu is completely allergen listed and is all absolutely DELICIOUS. The majority of the menu is completely gluten free including some Asian dishes which in my experience, is very hard to come by when on holiday.', 'https://maps.google.com/?cid=13136083539791392927')
on conflict (id) do nothing;
insert into public.restaurant_sources (id, restaurant_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('86921769-4ebf-52a4-ac3c-8bb64454cb13', 'dcf545ce-2289-52b6-9217-8ca6c98e2961', 'google', 'https://maps.google.com/?cid=13136083539791392927', 'Wapa Tapa', 'The owner himself is gluten free and so warm and welcoming along with all the staff.', 'The owner himself is gluten free and so warm and welcoming along with all the staff.', 3.8)
on conflict (id) do nothing;
insert into public.restaurants (id, name, slug, city, country, address, website_url, latitude, longitude, allergy_score, verified, active, google_place_id)
values ('d670ac41-6684-55c4-b1ad-a1a5f6281a75', 'Calma café', 'calma-cafe-gran-canaria', 'Gran Canaria', 'Spain', 'Apt Aloe, Av. de Tirajana, 3, 35100 Maspalomas, Las Palmas, Spain', null, 27.75221, -15.5774626, 3.8, false, false, 'ChIJe1jZiLJjPwwRUZsgLFffvqc')
on conflict (id) do nothing;
insert into public.restaurant_sources (id, restaurant_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('8d398086-4234-5632-8d25-76475fd3b56b', 'd670ac41-6684-55c4-b1ad-a1a5f6281a75', 'google', 'https://maps.google.com/?cid=12087344015404473169', 'Calma café', 'The food is the best and suitable for vegetarians, vegans and gluten-allergic people.', 'The food is the best and suitable for vegetarians, vegans and gluten-allergic people.', 3.8)
on conflict (id) do nothing;
insert into public.restaurant_allergy_info (id, restaurant_id, allergen_type, support_level, notes, source_url)
values ('c6ed0d1a-271c-5374-809f-c27ad6dcbd14', 'd670ac41-6684-55c4-b1ad-a1a5f6281a75', 'gluten', 'on_request', 'The food is the best and suitable for vegetarians, vegans and gluten-allergic people.', 'https://maps.google.com/?cid=12087344015404473169')
on conflict (id) do nothing;
insert into public.restaurant_sources (id, restaurant_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('cbe7b0aa-03cb-5498-aa14-b1d46a4752e9', 'd670ac41-6684-55c4-b1ad-a1a5f6281a75', 'google', 'https://maps.google.com/?cid=12087344015404473169', 'Calma café', 'It''s a shame that orders were a bit careless: on a couple of occasions, we received incorrect or contaminated dishes (including a dish with bacon and real eggs despite the specific request being vegan). When dealing with special diets or intolerances, a little more precision is required.', 'It''s a shame that orders were a bit careless: on a couple of occasions, we received incorrect or contaminated dishes (including a dish with bacon and real eggs despite the specific request being vegan). When dealing with special diets or intolerances, a little more precision is required.', 3.8)
on conflict (id) do nothing;
insert into public.hotels (id, name, slug, city, country, address, website_url, latitude, longitude, allergy_score, verified, active, booking_url)
values ('525c436f-3558-53a7-a979-62a3f51a280d', 'Club Maspalomas Suites & Spa', 'club-maspalomas-suites-and-spa-gran-canaria', 'Gran Canaria', 'Spain', 'Av. Touroperador Ols Wings, 1, 35100 Maspalomas, Las Palmas, Spain', 'https://www.clubmaspalomassuites.com/', 27.7551854, -15.5972556, 3.8, false, false, 'https://www.booking.com/searchresults.html?ss=Club%20Maspalomas%20Suites%20%26%20Spa%20Gran%20Canaria')
on conflict (id) do nothing;
insert into public.hotel_sources (id, hotel_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('1c615f77-b3cf-5b20-a434-237a42227afa', '525c436f-3558-53a7-a979-62a3f51a280d', 'google', 'https://maps.google.com/?cid=8661306865467073634', 'Club Maspalomas Suites & Spa', 'My partner is gluten-free and the staff made sure every day that he was able to find suitable food, and even made him a special dessert when there wasn''t anything available.', 'My partner is gluten-free and the staff made sure every day that he was able to find suitable food, and even made him a special dessert when there wasn''t anything available.', 3.8)
on conflict (id) do nothing;
insert into public.hotel_allergy_info (id, hotel_id, allergen_type, support_level, notes, source_url)
values ('d872397a-ae78-5dda-8f66-b5b9617f9cd6', '525c436f-3558-53a7-a979-62a3f51a280d', 'gluten', 'on_request', 'My partner is gluten-free and the staff made sure every day that he was able to find suitable food, and even made him a special dessert when there wasn''t anything available.', 'https://maps.google.com/?cid=8661306865467073634')
on conflict (id) do nothing;
insert into public.hotels (id, name, slug, city, country, address, website_url, latitude, longitude, allergy_score, verified, active, booking_url)
values ('36ac1607-df91-5e9f-ad0c-a6cf7de66b48', 'Barceló Margaritas', 'barcelo-margaritas-gran-canaria', 'Gran Canaria', 'Spain', 'Av. de Gran Canaria, 38, 35100 San Bartolomé de Tirajana, Las Palmas, Spain', 'https://www.barcelo.com/es-es/barcelo-margaritas/', 27.7626756, -15.5803999, 3.8, false, false, 'https://www.booking.com/searchresults.html?ss=Barcel%C3%B3%20Margaritas%20Gran%20Canaria')
on conflict (id) do nothing;
insert into public.hotel_sources (id, hotel_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('eb2ad8fb-09cb-59d9-a599-ed21d3b4e53a', '36ac1607-df91-5e9f-ad0c-a6cf7de66b48', 'google', 'https://maps.google.com/?cid=11066547401737475695', 'Barceló Margaritas', 'Most importantly our son has a severe Egg allergy (he carries Epipens) the hotel were notified of this before we arrived, the staff in the restaurant were AMAZING, they happily prepared him food separately so no cross contamination happened from other foods', 'Most importantly our son has a severe Egg allergy (he carries Epipens) the hotel were notified of this before we arrived, the staff in the restaurant were AMAZING, they happily prepared him food separately so no cross contamination happened from other foods', 3.8)
on conflict (id) do nothing;
insert into public.hotel_allergy_info (id, hotel_id, allergen_type, support_level, notes, source_url)
values ('44250589-40c7-5f2c-aac3-43c3bb193a37', '36ac1607-df91-5e9f-ad0c-a6cf7de66b48', 'eggs', 'on_request', 'Most importantly our son has a severe Egg allergy (he carries Epipens) the hotel were notified of this before we arrived, the staff in the restaurant were AMAZING, they happily prepared him food separately so no cross contamination happened from other foods', 'https://maps.google.com/?cid=11066547401737475695')
on conflict (id) do nothing;
insert into public.hotels (id, name, slug, city, country, address, website_url, latitude, longitude, allergy_score, verified, active, booking_url)
values ('57505d51-06db-5101-bd85-943c81ddc496', 'Kumara Serenoa by Lopesan Hotels', 'kumara-serenoa-by-lopesan-hotels-gran-canaria', 'Gran Canaria', 'Spain', 'Av. Touroperador Fritidsresor, 4, 35100 Maspalomas, Las Palmas, Spain', 'https://www.lopesan.com/es/hoteles/espana/gran-canaria/maspalomas/kumara-serenoa/', 27.7517973, -15.583368, 3.8, false, false, 'https://www.booking.com/searchresults.html?ss=Kumara%20Serenoa%20by%20Lopesan%20Hotels%20Gran%20Canaria')
on conflict (id) do nothing;
insert into public.hotel_sources (id, hotel_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('96bda43d-b765-58db-89bd-a76fc962ac22', '57505d51-06db-5101-bd85-943c81ddc496', 'google', 'https://maps.google.com/?cid=8609625042189284552', 'Kumara Serenoa by Lopesan Hotels', 'The staff in the restaurant were lovely and very helpful. Especially with people who are gluten free.', 'The staff in the restaurant were lovely and very helpful. Especially with people who are gluten free.', 3.8)
on conflict (id) do nothing;
insert into public.hotel_allergy_info (id, hotel_id, allergen_type, support_level, notes, source_url)
values ('0f700356-3d9e-550a-b2e5-1213cc14484c', '57505d51-06db-5101-bd85-943c81ddc496', 'gluten', 'on_request', 'The staff in the restaurant were lovely and very helpful. Especially with people who are gluten free.', 'https://maps.google.com/?cid=8609625042189284552')
on conflict (id) do nothing;
insert into public.seo_articles (id, title, slug, meta_description, focus_keyword, related_keywords, content_markdown, restaurant_ids, word_count, status, ai_generated, content_type, newsletter_title, newsletter_summary)
values ('1d2e3634-b3ae-5933-a056-be5f640e4da1', 'Gran Canaria Gluten-Free and Food Allergy Guide: 10 Restaurants', 'gran-canaria-gluten-free-food-allergy-restaurants', 'Ten Gran Canaria restaurants in Las Palmas and the south where guests mention gluten-free food, coeliac disease or a food allergy, quoted from Google reviews, cautions included.', 'gluten free restaurants Gran Canaria',
  array['celiac Gran Canaria', 'sin gluten Las Palmas', 'gluten free Maspalomas', 'food allergy restaurants Gran Canaria'],
  $body$In Gran Canaria, travelers with coeliac disease or a food allergy can start with ten restaurants where a guest review mentions gluten-free food, coeliac disease or an allergy. Six are in Las Palmas, the capital in the north. Four are in the south, around Maspalomas and Playa del Inglés, about an hour away by car or bus, so pick by where you are staying.

Guests describe 18° sin gluten, Pizzeria Fermento and Singlutencake as fully gluten-free. For the other seven, the reviews don't say that the whole menu is gluten-free. Calma café is listed with a guest's warning about mixed-up orders.

Everything here comes from guest reviews on Google, quoted as written. Some were translated into English by Google, and we say which. A review is one person's visit and tells you nothing certain about yours, so confirm your allergy directly with the restaurant before you order.

## La Korianda
La Korianda is on Calle Daoiz in Las Palmas. A guest wrote a month ago that it takes coeliac disease seriously and has "huge variety on the menu." Another recommended the "delicious food gluten and lactose free." The reviews don't say whether every dish is gluten-free, so ask, and ask about nuts if you avoid them.

## 18° sin gluten
18° is on Calle Covadonga in Las Palmas. A guest with coeliac disease came with a parent who is lactose intolerant and a partner with a nut allergy. The guest wrote that the restaurant is "all gluten-free," that much of the menu is "lactose-free and nut-free," and that the owner is "very knowledgeable on all things allergies and cross-contamination." That review is about two years old. **Book or call ahead:** in a review from this spring, a group of four wrote that they were turned away from a nearly empty restaurant.

## Pizzeria Fermento
Pizzeria Fermento is on Calle Veintinueve de Abril in Las Palmas. A guest with coeliac disease wrote that "everything is trusted gluten free," and another that "all the pizzas and drinks are gluten-free." A third found the staff "very good at accommodating to allergies." If you also avoid milk or nuts, ask which pizzas leave them out.

## La Iguana
La Iguana is on Avenida de la Democracia, in the Las Mesas area of Las Palmas. A guest called it "a special place for people with celiac disease" and "a fast-food restaurant designed for those with gluten allergies" (Google's translation from Spanish): burgers, hot dogs, pizzas and loaded fries. The restaurant's own website advertises gluten-free, lactose-free and vegan specialities. Neither the review nor the website says that the whole kitchen is gluten-free, so ask about shared fryers. Another guest found the prices high.

## Pastelería Singlutencake
Singlutencake is a bakery on Calle Venegas in Las Palmas. Guests call it "a fully gluten free bakery" and recommend it "if you’re gluten free or celiac," and one praises the churros. Both reviews are about two years old. Cakes and pastries often contain milk, eggs and nuts, so ask if you avoid those.

## Cokí Triana
Cokí is a Mexican restaurant on the first floor at Calle de Perdomo 20, in the Triana area of Las Palmas. A guest wrote four weeks ago that staff "were very attentive and perfectly suited to my gluten-free food needs." Another wrote that the tacos are the gluten-free choice and the burrito is not. This kitchen also cooks with gluten, so say that you have coeliac disease and ask how the corn chips are fried.

## Piccola Italia
Piccola Italia is an Italian restaurant on the second floor of a shopping centre in Maspalomas. A guest whose partner has coeliac disease wrote that "the server understood the seriousness of the condition" and helped them choose. Another wrote that "they can make pizza, pasta gluten free." Regular pasta and bread are made here too, so ask how the gluten-free dishes are kept apart.

## Miramar Restaurant
Miramar is on the second floor at Avenida Estados Unidos 54, overlooking the Yumbo centre in Playa del Inglés. A guest wrote a week ago that two people in their group have coeliac disease, that more than 90% of the menu is gluten-free, and that "the staff are very aware of allergens / ingredients." Ask which dishes are not gluten-free.

## Wapa Tapa
Wapa Tapa is a tapas bar also in the Yumbo centre. A guest wrote a month ago that "the menu is completely allergen listed" and "the majority of the menu is completely gluten free." The same guest wrote that the owner eats gluten-free himself, and suggests booking.

## Calma café
Calma café is on Avenida de Tirajana in Playa del Inglés. **Read both reviews before you go.** A guest this week found the food suitable for "gluten-allergic people" (Google's translation from Norwegian). Another guest this week wrote that they twice received "incorrect or contaminated dishes," including bacon and eggs in a dish ordered vegan, and that "a little more precision is required" with special diets (Google's translation from Italian). Repeat your allergy when your food arrives and check it before you eat.

## Questions to ask in Gran Canaria
- **Which grain is in the gofio?** Gofio is a toasted flour used in Canarian stews, soups and desserts. It is traditionally made from wheat, sometimes from maize. Ask "¿El gofio lleva gluten?"
- **Is the mojo thickened with bread?** The red and green mojo sauces come with papas arrugadas, the salted new potatoes. Some house-made mojos are thickened with bread.
- **Do you use a shared fryer, grill or toaster?** Ask this at every place here that also serves regular food.
- **What is in this dish?** Name your allergen. "Soy celíaco" (or "soy celíaca") means "I have coeliac disease," and "sin gluten" means gluten-free.

## Frequently asked questions

### Are there fully gluten-free restaurants in Gran Canaria?
Guests describe 18° sin gluten, Pizzeria Fermento and the Singlutencake bakery, all in Las Palmas, as fully gluten-free. We have not inspected any kitchen, so confirm it with the restaurant.

### Where can I eat gluten-free in Maspalomas and Playa del Inglés?
Piccola Italia, Miramar Restaurant, Wapa Tapa and Calma café. No review describes any of the four as fully gluten-free, so ask about shared equipment. Read the warning under Calma café first.

### Is a restaurant in this guide right for my allergy?
No listing is a promise about your meal. Each of the ten places is here because a guest review mentions gluten-free food, coeliac disease or a food allergy. Confirm your own allergen before you order.$body$,
  array['19e4b747-9f4a-5cb4-b183-0153f7c7c97d', '4ef41b9c-116b-55bc-9a70-4d2bb01b2b4c', '65a29025-1152-535f-ba56-c99dc0220b47', '2dd27167-bf96-5034-ad07-84e6d924ce2c', '6fc1dd5c-aee5-5a1e-931b-bcbfe40db9dc', '2b08e0a8-704c-581e-a2a2-44aeaef1bc14', '24c0754a-e736-5fd2-baba-3502da5d871a', '49d0cb31-7f8d-5faf-b910-1b1d615e3158', 'dcf545ce-2289-52b6-9217-8ca6c98e2961', 'd670ac41-6684-55c4-b1ad-a1a5f6281a75']::uuid[], 1092, 'pending_review', true, 'restaurant',
  'Gran Canaria: what guests say about gluten-free food',
  'What guests at ten Gran Canaria restaurants reported about gluten-free food and food allergies, including one warning about mixed-up orders.')
on conflict (slug) do update set content_markdown = excluded.content_markdown, title = excluded.title,
  meta_description = excluded.meta_description, restaurant_ids = excluded.restaurant_ids, word_count = excluded.word_count,
  updated_at = now()
where public.seo_articles.status = 'pending_review';
insert into public.seo_articles (id, title, slug, meta_description, focus_keyword, related_keywords, content_markdown, hotel_ids, word_count, status, ai_generated, content_type, newsletter_title, newsletter_summary)
values ('7bb47833-04ed-5675-8b4d-9f19d7c6517d', 'Gran Canaria Hotels for Gluten-Free and Food Allergy Travelers: 3 Hotels', 'gran-canaria-hotels-gluten-free-food-allergies', 'Three hotels in the south of Gran Canaria where guests mention gluten-free food or a food allergy, quoted from Google reviews, with what to ask before you book.', 'gluten free hotels Gran Canaria',
  array['celiac hotel Gran Canaria', 'food allergy hotel Maspalomas', 'gluten free hotel Playa del Ingles'],
  $body$In Gran Canaria, three hotels have a recent guest review on Google that mentions gluten-free food or a food allergy. All three are in the south, around Maspalomas and Playa del Inglés. Las Palmas, where the fully gluten-free restaurants in our Gran Canaria guide are, is about an hour away by car or bus.

At Club Maspalomas Suites & Spa and Kumara Serenoa, guests eating gluten-free wrote that staff helped them. At Barceló Margaritas, a family with a severe egg allergy wrote that food was prepared separately for their son.

Everything here comes from guest reviews on Google, quoted as written. A review is one person's stay and tells you nothing certain about yours, so tell the hotel about your allergy before you book and again when you arrive.

## Club Maspalomas Suites & Spa
Club Maspalomas is on Avenida Touroperador Ols Wings in Maspalomas. A guest who stayed a month ago wrote that their gluten-free partner was looked after every day: the staff "made sure every day that he was able to find suitable food, and even made him a special dessert when there wasn't anything available." The review doesn't say whether the partner has coeliac disease, so if you do, ask how gluten-free food is kept apart at the buffet. The same guest found it a long walk to the beach and the town.

## Barceló Margaritas
Barceló Margaritas is on Avenida de Gran Canaria in Playa del Inglés. A family wrote a month ago that their son has "a severe Egg allergy" and carries adrenaline pens. They told the hotel before they arrived, and the restaurant staff "happily prepared him food separately so no cross contamination happened from other foods." **Check the labels yourself:** a family blog from 2019, when the hotel was called Occidental Margaritas, found the buffet's allergen labels hit and miss for a dairy allergy and the allergy table small. Ask before you arrive whether your food can be made separately.

## Kumara Serenoa by Lopesan Hotels
Kumara Serenoa is on Avenida Touroperador Fritidsresor in Maspalomas. A guest wrote four months ago that the restaurant staff "were lovely and very helpful. Especially with people who are gluten free." The review gives no more detail than that, and the same guest found it a long walk into town. Ask how gluten-free dishes are made and labelled.

## Questions to ask before you book
- **Can I send my allergy details before arrival?** Ask whether the restaurant team will see them, as the Barceló Margaritas family did.
- **Is gluten-free bread toasted apart from the shared toaster?**
- **Which buffet dishes can be made separately for me?** Ask about special-event buffets too, which may not be labelled.
- **Is there gofio or mojo in the dish?** Gofio, a Canarian toasted flour, is traditionally made from wheat, and some house-made mojo sauces are thickened with bread.

For eating out, see our [Gran Canaria restaurant guide](/restaurants/gran-canaria-gluten-free-food-allergy-restaurants/).

## Frequently asked questions

### Which Gran Canaria hotels do guests with food allergies mention?
Club Maspalomas Suites & Spa and Kumara Serenoa, where guests eating gluten-free wrote that staff helped them, and Barceló Margaritas, where a family wrote that food was prepared separately for their son's egg allergy.

### Is a hotel in this guide right for my allergy?
No listing is a promise about your stay. Each of the three hotels is here because a guest review mentions gluten-free food or a food allergy. Contact the hotel about your own allergen before you book.$body$,
  array['525c436f-3558-53a7-a979-62a3f51a280d', '36ac1607-df91-5e9f-ad0c-a6cf7de66b48', '57505d51-06db-5101-bd85-943c81ddc496']::uuid[], 584, 'pending_review', true, 'hotel',
  'Gran Canaria hotels: what guests say about gluten-free food',
  'What guests at three Gran Canaria hotels reported about gluten-free food and a severe egg allergy.')
on conflict (slug) do update set content_markdown = excluded.content_markdown, title = excluded.title,
  meta_description = excluded.meta_description, hotel_ids = excluded.hotel_ids, word_count = excluded.word_count,
  updated_at = now()
where public.seo_articles.status = 'pending_review';

commit;

-- Expect: 10 restaurants and 3 hotels, all inactive, both articles pending_review.
select a.slug, a.status, coalesce(cardinality(a.restaurant_ids),0) + coalesce(cardinality(a.hotel_ids),0) as places
from public.seo_articles a where a.slug in ('gran-canaria-gluten-free-food-allergy-restaurants', 'gran-canaria-hotels-gluten-free-food-allergies');
