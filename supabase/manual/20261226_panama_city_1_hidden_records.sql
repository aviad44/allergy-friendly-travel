-- Panama City pilot, step 1 of 2: hidden records (owner's pilot, 2026-12-26).
-- ALREADY APPLIED on 2026-12-26 so the quality gate could score the draft.
-- Nothing here is public: the places are active = false and the article is
-- 'pending_review' (RLS shows only active places and published articles, and
-- content-pipeline's backlog ignores inactive places). Step 2 publishes.
-- Idempotent. Every excerpt is a verbatim part of one Google review, read
-- through the Places API on 2026-12-26 (Vegano-O-No's first one: the site's own
-- restaurants-search on 2026-08-26). Sano Pecado's is Google's English
-- translation of a Spanish review.
-- To undo: delete the article by slug, then the restaurants/hotels ids below
-- (their sources and allergy rows go with them).
begin;

insert into public.restaurants (id, name, slug, city, country, address, website_url, latitude, longitude, allergy_score, verified, active, google_place_id)
values ('27dd4aae-f2fa-5db3-bb43-5b241a3eec6d', 'Celikateses', 'celikateses-panama-city', 'Panama City', 'Panama', 'C. 8a Oeste 8, Panamá, Provincia de Panamá, Panama', null, 8.9514315, -79.535845, 3.8, false, false, 'ChIJXQLffQCvrI8RSMYewKPFPsI')
on conflict (id) do nothing;
insert into public.restaurants (id, name, slug, city, country, address, website_url, latitude, longitude, allergy_score, verified, active, google_place_id)
values ('de3bba4e-5f22-5a0b-ac4a-7c46047b70fa', 'AVOCAT Organic Deli', 'avocat-organic-deli-panama-city', 'Panama City', 'Panama', 'C. 69 Este, Panamá, Provincia de Panamá, Panama', null, 8.990364900000001, -79.5096377, 3.8, false, false, 'ChIJNbOiWQeprI8RYrc_jkWX6Lg')
on conflict (id) do nothing;
insert into public.restaurants (id, name, slug, city, country, address, website_url, latitude, longitude, allergy_score, verified, active, google_place_id)
values ('f6788d10-c595-5751-92fe-2769b82a3d35', 'Vegano-O-No', 'vegano-o-no-panama-city', 'Panama City', 'Panama', 'Galerías Marbella, C. Anastacio Ruíz Noriega, Panamá, Provincia de Panamá, Panama', 'http://vegano-o-no.com/', 8.9788681, -79.5188103, 3.8, false, false, 'ChIJO26hGD2prI8RSEBIVvaoUbg')
on conflict (id) do nothing;
insert into public.restaurants (id, name, slug, city, country, address, website_url, latitude, longitude, allergy_score, verified, active, google_place_id)
values ('a7faa1af-5e42-5283-9171-05d873b684b4', 'Tokyo Station', 'tokyo-station-panama-city', 'Panama City', 'Panama', 'C. Punta Chiriquí, Panamá, Provincia de Panamá, Panama', 'https://bellaholdingspty.com/', 8.9749033, -79.5070867, 3.8, false, false, 'ChIJGYf5f_WprI8RGQAoulRGfrc')
on conflict (id) do nothing;
insert into public.restaurants (id, name, slug, city, country, address, website_url, latitude, longitude, allergy_score, verified, active, google_place_id)
values ('206e5265-99f2-56f7-a3a0-daf4898fb41a', 'Sano Pecado', 'sano-pecado-panama-city', 'Panama City', 'Panama', 'entre calle 72 y 73 frente al Parque Omar, Av. Dr. Belisario Porras, Panamá, Provincia de Panamá, Panama', 'http://www.sanopecado.com.pa/', 8.9968148, -79.50849439999999, 3.8, false, false, 'ChIJp3axoCyprI8RU38mEpHJ8go')
on conflict (id) do nothing;
insert into public.restaurants (id, name, slug, city, country, address, website_url, latitude, longitude, allergy_score, verified, active, google_place_id)
values ('7d203a57-8bcf-509a-a350-66465bf3afc6', 'Mahalo Cocina y Jardin', 'mahalo-cocina-y-jardin-panama-city', 'Panama City', 'Panama', 'Las Clementinas Hotel, C. 11 Este, Panamá, Provincia de Panamá, Panama', 'http://mahalopanama.com/', 8.9534887, -79.5370443, 3.8, false, false, 'ChIJAWlqB9-prI8RckOV7P6ERQk')
on conflict (id) do nothing;
insert into public.restaurants (id, name, slug, city, country, address, website_url, latitude, longitude, allergy_score, verified, active, google_place_id)
values ('c6d69125-8da2-5b09-876b-83feb611830a', 'Jero Specialty Coffee & Boulangerie', 'jero-specialty-coffee-boulangerie-panama-city', 'Panama City', 'Panama', 'Sunset Strip Plaza, Vía Israel, Panamá, Provincia de Panamá, Panama', null, 8.980132099999999, -79.515907, 3.8, false, false, 'ChIJW0LFLT2prI8RCS0FLIDnlNM')
on conflict (id) do nothing;
insert into public.restaurants (id, name, slug, city, country, address, website_url, latitude, longitude, allergy_score, verified, active, google_place_id)
values ('44c04ed3-3b67-5d4a-a8e1-bd00abd5d018', 'Cake Fit Pastelería Saludable', 'cake-fit-pasteleria-saludable-panama-city', 'Panama City', 'Panama', 'C. 74 Este plaza 74, Panamá, Provincia de Panamá, Panama', 'https://www.cakefitpanama.com/', 8.9911906, -79.5050827, 3.8, false, false, 'ChIJfeTf4gKprI8Rq7zeNtUrYcU')
on conflict (id) do nothing;
insert into public.restaurant_sources (id, restaurant_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('4a6c4ce6-5f21-55b2-8219-00493cf9fd64', '27dd4aae-f2fa-5db3-bb43-5b241a3eec6d', 'google', 'https://maps.google.com/?cid=13996841999007663688', 'Celikateses', 'I''ve been 100% gluten free since 2019 and the relief you feel when you are free to order anything off the menu that suits your fancy is immense. There is great variety in the food, from breakfast to lunch and dinner and desserts.', 'I''ve been 100% gluten free since 2019 and the relief you feel when you are free to order anything off the menu that suits your fancy is immense. There is great variety in the food, from breakfast to lunch and dinner and desserts.', 3.8)
on conflict (id) do nothing;
insert into public.restaurant_sources (id, restaurant_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('0ba30607-2a17-5635-86da-83593d0323c5', '27dd4aae-f2fa-5db3-bb43-5b241a3eec6d', 'google', 'https://maps.google.com/?cid=13996841999007663688', 'Celikateses', 'This is a cozy gluten free cafe/restaurant that has a nice selection of gluten free items such as pizzas, salads, cakes, cookies and burgers.', 'This is a cozy gluten free cafe/restaurant that has a nice selection of gluten free items such as pizzas, salads, cakes, cookies and burgers.', 3.8)
on conflict (id) do nothing;
insert into public.restaurant_sources (id, restaurant_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('72fc95f7-cdcf-56a9-b65b-2c75c685490a', '27dd4aae-f2fa-5db3-bb43-5b241a3eec6d', 'google', 'https://maps.google.com/?cid=13996841999007663688', 'Celikateses', 'Super surprising gluten cafe! Lots of cheesecake and lunch options with delicious coffee. Lots of dairy free options as well!', 'Super surprising gluten cafe! Lots of cheesecake and lunch options with delicious coffee. Lots of dairy free options as well!', 3.8)
on conflict (id) do nothing;
insert into public.restaurant_allergy_info (id, restaurant_id, allergen_type, support_level, notes, source_url)
values ('7d934d1d-ceb6-5497-aa8c-ee6d955ecfd6', '27dd4aae-f2fa-5db3-bb43-5b241a3eec6d', 'gluten', 'on_request', 'I''ve been 100% gluten free since 2019 and the relief you feel when you are free to order anything off the menu that suits your fancy is immense. There is great variety in the food, from breakfast to lunch and dinner and desserts.', 'https://maps.google.com/?cid=13996841999007663688')
on conflict (id) do nothing;
insert into public.restaurant_allergy_info (id, restaurant_id, allergen_type, support_level, notes, source_url)
values ('e63f82fa-21b7-5f1e-8200-ea87c7191b11', '27dd4aae-f2fa-5db3-bb43-5b241a3eec6d', 'dairy', 'on_request', 'Super surprising gluten cafe! Lots of cheesecake and lunch options with delicious coffee. Lots of dairy free options as well!', 'https://maps.google.com/?cid=13996841999007663688')
on conflict (id) do nothing;
insert into public.restaurant_sources (id, restaurant_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('893e0690-1bf1-5bc5-ac3d-dee4df2427fd', 'de3bba4e-5f22-5a0b-ac4a-7c46047b70fa', 'google', 'https://maps.google.com/?cid=13324065822570690402', 'AVOCAT Organic Deli', 'We love and appreciate this little spot in Panama City - one of few places that offered everything gluten free - and everything was delicious.', 'We love and appreciate this little spot in Panama City - one of few places that offered everything gluten free - and everything was delicious.', 3.8)
on conflict (id) do nothing;
insert into public.restaurant_sources (id, restaurant_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('d512ab60-f802-5e32-88ca-3d1ecefa17cd', 'de3bba4e-5f22-5a0b-ac4a-7c46047b70fa', 'google', 'https://maps.google.com/?cid=13324065822570690402', 'AVOCAT Organic Deli', 'A definite must if you''re looking for dedicated gluten free', 'A definite must if you''re looking for dedicated gluten free', 3.8)
on conflict (id) do nothing;
insert into public.restaurant_allergy_info (id, restaurant_id, allergen_type, support_level, notes, source_url)
values ('09680a47-57ee-5b18-97c1-b2bb2af16b6b', 'de3bba4e-5f22-5a0b-ac4a-7c46047b70fa', 'gluten', 'on_request', 'We love and appreciate this little spot in Panama City - one of few places that offered everything gluten free - and everything was delicious.', 'https://maps.google.com/?cid=13324065822570690402')
on conflict (id) do nothing;
insert into public.restaurant_sources (id, restaurant_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('ba8200be-d2cf-5e08-9095-43c4b2d3ed03', 'f6788d10-c595-5751-92fe-2769b82a3d35', 'google', 'https://maps.google.com/?cid=13281582552055300168', 'Vegano-O-No', 'Better than any meat I have had here 🙏 and everything is gluten-free, but still tastes delicious.', 'Better than any meat I have had here 🙏 and everything is gluten-free, but still tastes delicious.', 3.8)
on conflict (id) do nothing;
insert into public.restaurant_sources (id, restaurant_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('bd20eba9-746b-5b45-8554-7a500f8792fe', 'f6788d10-c595-5751-92fe-2769b82a3d35', 'google', 'https://maps.google.com/?cid=13281582552055300168', 'Vegano-O-No', 'Great vegan gf burgers!!!', 'Great vegan gf burgers!!!', 3.8)
on conflict (id) do nothing;
insert into public.restaurant_allergy_info (id, restaurant_id, allergen_type, support_level, notes, source_url)
values ('f6dcafd7-2e24-552a-bfd8-cf7a0599a467', 'f6788d10-c595-5751-92fe-2769b82a3d35', 'gluten', 'on_request', 'Better than any meat I have had here 🙏 and everything is gluten-free, but still tastes delicious.', 'https://maps.google.com/?cid=13281582552055300168')
on conflict (id) do nothing;
insert into public.restaurant_sources (id, restaurant_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('45fab1e4-461f-5f60-ade4-67ed0d970a2e', 'a7faa1af-5e42-5283-9171-05d873b684b4', 'google', 'https://maps.google.com/?cid=13222082885720735769', 'Tokyo Station', 'Outstanding meal at Tokyo Station. 100% gluten free food makes this super safe for Celiac.  The wakame salad was the best I’ve had.  Don’t miss the dragon roll and spicy edamame.', 'Outstanding meal at Tokyo Station. 100% gluten free food makes this super safe for Celiac.  The wakame salad was the best I’ve had.  Don’t miss the dragon roll and spicy edamame.', 3.8)
on conflict (id) do nothing;
insert into public.restaurant_sources (id, restaurant_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('46c7b7a0-f1bd-53c8-aa4d-e32538d32382', 'a7faa1af-5e42-5283-9171-05d873b684b4', 'google', 'https://maps.google.com/?cid=13222082885720735769', 'Tokyo Station', 'Great restaurant! Super cute and super yummy!! Loved our waitress, very nice and welcoming. And our whole meal was gluten free :)', 'Great restaurant! Super cute and super yummy!! Loved our waitress, very nice and welcoming. And our whole meal was gluten free :)', 3.8)
on conflict (id) do nothing;
insert into public.restaurant_allergy_info (id, restaurant_id, allergen_type, support_level, notes, source_url)
values ('3451b532-1499-5db9-9b7a-1621646db563', 'a7faa1af-5e42-5283-9171-05d873b684b4', 'gluten', 'on_request', 'Outstanding meal at Tokyo Station. 100% gluten free food makes this super safe for Celiac.  The wakame salad was the best I’ve had.  Don’t miss the dragon roll and spicy edamame.', 'https://maps.google.com/?cid=13222082885720735769')
on conflict (id) do nothing;
insert into public.restaurant_sources (id, restaurant_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('eb4bcaf7-acf5-576c-9190-6cd335f883a8', '206e5265-99f2-56f7-a3a0-daf4898fb41a', 'google', 'https://maps.google.com/?cid=788914509655211859', 'Sano Pecado', 'I loved my treat, thank you Sano Pecado. Just because something is gluten-free doesn''t mean it won''t taste good. GLUTEN-FREE IS THE BRAND.', 'I loved my treat, thank you Sano Pecado. Just because something is gluten-free doesn''t mean it won''t taste good. GLUTEN-FREE IS THE BRAND.', 3.8)
on conflict (id) do nothing;
insert into public.restaurant_allergy_info (id, restaurant_id, allergen_type, support_level, notes, source_url)
values ('62a7d7fa-a5bd-562e-a30a-bced8075a7b2', '206e5265-99f2-56f7-a3a0-daf4898fb41a', 'gluten', 'on_request', 'I loved my treat, thank you Sano Pecado. Just because something is gluten-free doesn''t mean it won''t taste good. GLUTEN-FREE IS THE BRAND.', 'https://maps.google.com/?cid=788914509655211859')
on conflict (id) do nothing;
insert into public.restaurant_sources (id, restaurant_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('50305434-1fd5-5968-91ac-cccfa22e8097', '7d203a57-8bcf-509a-a350-66465bf3afc6', 'google', 'https://maps.google.com/?cid=668086350160151410', 'Mahalo Cocina y Jardin', 'The service was always impeccable, we never had to wait for a table, and they were very accommodating of allergies (and our limited Spanish).', 'The service was always impeccable, we never had to wait for a table, and they were very accommodating of allergies (and our limited Spanish).', 3.8)
on conflict (id) do nothing;
insert into public.restaurant_sources (id, restaurant_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('f174dc6e-f969-5e86-a2c9-59b82981b70d', 'c6d69125-8da2-5b09-876b-83feb611830a', 'google', 'https://maps.google.com/?cid=15246065176236338441', 'Jero Specialty Coffee & Boulangerie', 'We had two party members with allergies and they made it so special and easy.', 'We had two party members with allergies and they made it so special and easy.', 3.8)
on conflict (id) do nothing;
insert into public.restaurant_sources (id, restaurant_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('67267ce2-669f-59c5-8f09-eaf425d18113', 'c6d69125-8da2-5b09-876b-83feb611830a', 'google', 'https://maps.google.com/?cid=15246065176236338441', 'Jero Specialty Coffee & Boulangerie', 'They have a ton of gluten free options. You can even find low sugar, dairy free, and keto items.', 'They have a ton of gluten free options. You can even find low sugar, dairy free, and keto items.', 3.8)
on conflict (id) do nothing;
insert into public.restaurant_sources (id, restaurant_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('7e56c0b2-da07-5149-bf1b-ed907e41277f', 'c6d69125-8da2-5b09-876b-83feb611830a', 'google', 'https://maps.google.com/?cid=15246065176236338441', 'Jero Specialty Coffee & Boulangerie', 'Plenty of healthy and tasty options including great pastries (regular as well). Perfect for people with allergies.', 'Plenty of healthy and tasty options including great pastries (regular as well). Perfect for people with allergies.', 3.8)
on conflict (id) do nothing;
insert into public.restaurant_allergy_info (id, restaurant_id, allergen_type, support_level, notes, source_url)
values ('8d460481-ac89-5ff5-9def-da9983f0c8ae', 'c6d69125-8da2-5b09-876b-83feb611830a', 'gluten', 'on_request', 'They have a ton of gluten free options. You can even find low sugar, dairy free, and keto items.', 'https://maps.google.com/?cid=15246065176236338441')
on conflict (id) do nothing;
insert into public.restaurant_allergy_info (id, restaurant_id, allergen_type, support_level, notes, source_url)
values ('a23a89f6-744e-50e7-a21c-8eb9a4446185', 'c6d69125-8da2-5b09-876b-83feb611830a', 'dairy', 'on_request', 'They have a ton of gluten free options. You can even find low sugar, dairy free, and keto items.', 'https://maps.google.com/?cid=15246065176236338441')
on conflict (id) do nothing;
insert into public.restaurant_sources (id, restaurant_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('95ced229-14e1-572b-aaf9-76ffe970bfc5', '44c04ed3-3b67-5d4a-a8e1-bd00abd5d018', 'google', 'https://maps.google.com/?cid=14222697292961332395', 'Cake Fit Pastelería Saludable', 'Cake Fit also do great breakfasts. As I am gluten intolerant and on a strict nutrition plan for my training, I don''t visit as often as I would like.', 'Cake Fit also do great breakfasts. As I am gluten intolerant and on a strict nutrition plan for my training, I don''t visit as often as I would like.', 3.8)
on conflict (id) do nothing;
insert into public.restaurant_sources (id, restaurant_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('fff46089-bd3a-5796-9dac-8d7ff86f8580', '44c04ed3-3b67-5d4a-a8e1-bd00abd5d018', 'google', 'https://maps.google.com/?cid=14222697292961332395', 'Cake Fit Pastelería Saludable', 'I asked today for a list of ingredients to make sure I’m not eating something that I don’t want to. They refused to disclose them. They just asked me if I had some allergies.', 'I asked today for a list of ingredients to make sure I’m not eating something that I don’t want to. They refused to disclose them. They just asked me if I had some allergies.', 3.8)
on conflict (id) do nothing;

-- Hotel Plaza Herrera: the only hotel of the 8 with a guest review. Kept hidden
-- until a hotel guide has at least 3 hotels.
insert into public.hotels (id, name, slug, city, country, address, website_url, latitude, longitude, allergy_score, verified, active, booking_url)
values ('1bb2c752-60a3-5161-8a0d-ee0dab13a103', 'Hotel Plaza Herrera', 'hotel-plaza-herrera-panama-city', 'Panama City', 'Panama', 'Plaza Herrera, C. 9a Oeste, Panamá, Provincia de Panamá, Panama', 'https://hotelherrera.com/', 8.9519282, -79.5363388, 3.8, false, false, 'https://www.booking.com/searchresults.html?ss=Hotel%20Plaza%20Herrera%20Panama%20City')
on conflict (id) do nothing;
insert into public.hotel_sources (id, hotel_id, source_type, source_url, title, snippet, raw_text, allergy_score)
values ('4ccfddb3-7218-5edb-9669-81b7a5b4a30b', '1bb2c752-60a3-5161-8a0d-ee0dab13a103', 'google', 'https://maps.google.com/?cid=10259914117483364836', 'Hotel Plaza Herrera', 'Our server was amazing and so very kind and helpful in explaining which dishes could be prepared gluten-free, as I have celiac disease. They even reached out to me in advance of our stay as to what gluten-free options would be available for breakfast and dinner.', 'Our server was amazing and so very kind and helpful in explaining which dishes could be prepared gluten-free, as I have celiac disease. They even reached out to me in advance of our stay as to what gluten-free options would be available for breakfast and dinner.', 3.8)
on conflict (id) do nothing;
insert into public.hotel_allergy_info (id, hotel_id, allergen_type, support_level, notes, source_url)
values ('bbade504-52d5-5690-b645-906129548d21', '1bb2c752-60a3-5161-8a0d-ee0dab13a103', 'gluten', 'on_request', 'Our server was amazing and so very kind and helpful in explaining which dishes could be prepared gluten-free, as I have celiac disease. They even reached out to me in advance of our stay as to what gluten-free options would be available for breakfast and dinner.', 'https://maps.google.com/?cid=10259914117483364836')
on conflict (id) do nothing;

insert into public.seo_articles (id, title, slug, meta_description, focus_keyword, related_keywords, content_markdown, restaurant_ids, word_count, status, ai_generated, content_type, newsletter_title, newsletter_summary)
values ('690ae003-7f37-5264-9698-0f3da7b0b6b8', 'Panama City Gluten-Free and Food Allergy Guide: 8 Restaurants', 'panama-city-gluten-free-food-allergy-restaurants', 'Eight Panama City restaurants where guests mention gluten-free food, coeliac disease or a food allergy, quoted from Google reviews, cautions included.', 'gluten free restaurants Panama City',
  array['celiac Panama City','sin gluten Panama','Casco Viejo gluten free','food allergy restaurants Panama City'],
  $body$In Panama City, travelers with coeliac disease or a food allergy can start with eight places where a guest review mentions gluten-free food or an allergy. Guests describe Celikateses, AVOCAT Organic Deli, Vegano-O-No and Tokyo Station as fully or dedicated gluten-free. At Mahalo and Jero, guests with allergies wrote that staff accommodated them. Cake Fit is listed with a warning.

Everything here comes from guest reviews on Google, quoted as written. A review is one person's visit, not a safety guarantee, so confirm your allergy directly with the restaurant before you order.

## Celikateses
Celikateses is on Calle 8a Oeste in Casco Antiguo, the old town. One guest who has been "100% gluten free since 2019" wrote about being "free to order anything off the menu." Another called it a gluten-free cafe with pizzas, salads, cakes, cookies and burgers. A third mentioned "lots of dairy free options." These are descriptions of the menu. No review here describes how the kitchen works, so ask about cross-contact and about nuts and eggs.

## AVOCAT Organic Deli
The city branch is on Calle 69 Este in San Francisco. One guest described it as "one of few places that offered everything gluten free," in a review about four years old. A more recent one recommends it "if you're looking for dedicated gluten free." Ask whether that is still true of the whole menu.

## Vegano-O-No
Vegano-O-No is a vegan restaurant in Galerías Marbella. One guest wrote that "everything is gluten-free," and another praised the "vegan gf burgers." Neither review says how the food is prepared, and vegan recipes often use nuts or soy, so ask if you avoid those.

## Tokyo Station
Tokyo Station is on Calle Punta Chiriquí. One guest described "100% gluten free food" and recommended it for celiac diners. Another wrote that "our whole meal was gluten free." Both reviews are two to three years old, and we could not confirm the claim on the restaurant's own site. Check that the kitchen still works this way, and ask about the soy sauce.

## Sano Pecado
Sano Pecado is a bakery on Avenida Belisario Porras, opposite Parque Omar. The only evidence we have is one guest's remark, translated from Spanish: "Just because something is gluten-free doesn't mean it won't taste good." The review did not say whether everything sold here is gluten-free, and it doesn't mention coeliac disease or shared equipment. Ask before you buy.

## Mahalo Cocina y Jardin
Mahalo is at Las Clementinas Hotel on Calle 11 Este, in the old town. A guest who ate here twice wrote that staff "were very accommodating of allergies." The review doesn't name the allergen. **Ask about the fryer:** a separate public report from a gluten-free diner says it is shared.

## Jero Specialty Coffee & Boulangerie
Jero is in Sunset Strip Plaza on Vía Israel. One guest came with "two party members with allergies" and wrote that staff "made it so special and easy." Another mentioned "a ton of gluten free options," plus dairy-free items. This is a bakery that also sells regular pastries, so ask how the gluten-free ones are kept apart.

## Cake Fit Pastelería Saludable
Cake Fit is in Plaza 74 on Calle 74 Este. **Read both reviews before you go.** A guest who is gluten intolerant likes the breakfasts, but writes that they don't visit often. The review did not say which items are gluten-free, or whether any are. Another guest asked for the ingredient list and wrote that staff "refused to disclose them" and only asked about allergies. If you can't see the ingredients of a cake, don't rely on its name or on this listing.

## Questions to ask in Panama City
- **Is the whole kitchen gluten-free, or only some dishes?** Several reviews here say "everything," but menus change.
- **Do you use a shared fryer, grill or oven?** Ask this everywhere, not only at Mahalo.
- **Which ingredients are in this dish?** Name your allergen. "Soy celíaco" (or "soy celíaca") means "I have coeliac disease," and "sin gluten" means gluten-free.

## Frequently asked questions

### Are there dedicated gluten-free restaurants in Panama City?
Guests describe Celikateses, AVOCAT Organic Deli, Vegano-O-No and Tokyo Station as fully or dedicated gluten-free. We have not inspected any kitchen, so confirm it with the restaurant.

### Which of these restaurants do guests with food allergies mention?
Mahalo Cocina y Jardin and Jero Specialty Coffee & Boulangerie. Neither review names the allergen.

### Is a restaurant in this guide right for my allergy?
No listing is a safety guarantee. Each of the eight places is here because a guest review mentions gluten-free food or a food allergy. Confirm your own allergen before you order.$body$,
  array['27dd4aae-f2fa-5db3-bb43-5b241a3eec6d', 'de3bba4e-5f22-5a0b-ac4a-7c46047b70fa', 'f6788d10-c595-5751-92fe-2769b82a3d35', 'a7faa1af-5e42-5283-9171-05d873b684b4', '206e5265-99f2-56f7-a3a0-daf4898fb41a', '7d203a57-8bcf-509a-a350-66465bf3afc6', 'c6d69125-8da2-5b09-876b-83feb611830a', '44c04ed3-3b67-5d4a-a8e1-bd00abd5d018']::uuid[], 784, 'pending_review', true, 'restaurant',
  'Panama City: what guests say about gluten-free food',
  'What guests at eight Panama City restaurants reported about gluten-free food and food allergies, including one warning about undisclosed ingredients.')
on conflict (slug) do update set content_markdown = excluded.content_markdown, title = excluded.title,
  meta_description = excluded.meta_description, restaurant_ids = excluded.restaurant_ids, word_count = excluded.word_count,
  updated_at = now()
where public.seo_articles.status = 'pending_review';

commit;
