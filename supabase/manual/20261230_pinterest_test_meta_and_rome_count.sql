-- Pinterest test pages: guide descriptions and the Rome restaurant count
-- (2026-12-30). NOT a migration, not applied. Owner asked for it in PR 184;
-- run by hand only after he approves. Each UPDATE only changes the row if it
-- still holds the text/list checked on 2026-12-30, so a later edit is never
-- overwritten. Pages change on the next site build (prerender reads
-- seo_articles). Details: docs/pinterest-test-30-days.md.

begin;

-- Rome restaurants (/restaurants/gluten-free-eating-in-rome/).
-- The guide's list had 75 entries, but 26 places were in it twice (same name
-- and address under two ids, from two discovery runs) and 2 are in Florence
-- (Sgrano, Via dei Neri; Ciro and Sons, Via del Giglio). That leaves 47 Rome
-- restaurants, 41 of them with a guest review naming gluten-free food or
-- celiac disease; the other 6 name a dairy allergy, allergies in general or
-- dietary needs. The old description's "40 of 44" was an earlier count.
-- Keeps each place's first entry, in the guide's order; no restaurant row is
-- changed or deleted, and the guest who reported a problem stays.
update public.seo_articles
set restaurant_ids = array[
      '012abbcc-0f26-4ef9-b036-b36468895d3b','0266eaba-7d2d-4463-b76f-ed503360ce6d','05cdaecd-269e-4cf6-9ade-882aa28e243d','05ee57f6-c704-4344-8be0-615f9ef6f104','11353861-3c0c-4743-844a-767f041dd54c','130fd2fd-0def-41e5-87aa-94e9761f1417','15731994-1e00-4f0c-bede-8ee85de03876','15d1e3db-e014-4870-8e8c-57bed6b7aa90','16a23da6-6dfb-4272-939a-8c0cfa4ed220','1af6166a-a223-44ed-8841-557f5e8f3151','21a5c681-a66d-4d0a-ae8d-0b252f4724f5','223dbdbf-bacb-4744-9431-7e2e1836b76c','248b9321-44c7-4e8b-96fd-7b2287d3d925','2bb9e2c2-37ab-4542-b019-ae0a08abe1bf','2d00005e-c120-48c3-a549-4b0b4b0a4e88','2d6b21a8-9fcd-4b0b-be7a-3629611230e8','2da046bf-c9af-4e1b-9d13-7483a71a88ec','307f07e9-0889-43d3-814c-0352bb9ea140','378376c5-e702-4d7a-a295-a441758ef725','3acb3190-7748-4d21-ada3-5a5dc9383cd7','401b1d2d-60dc-4828-93ea-1b5818fc910d','40bde5e3-6d8b-4020-9df2-22f2a1cc8dc4','47c100a7-a0b4-4648-9965-a98e9f9814e9','491384f5-5e03-43a1-aeeb-a4ee1240c75e','5eaddd83-48a7-4aa8-a796-2449f82ce689','60a26825-ec18-4b18-95a6-89742f9aec9a','6b1264b9-4a47-4622-823d-6408e603351d','6d90cdc3-8f2d-4b50-b50c-a7f85aa92961','719103a5-8d4a-4d10-916a-8923ab081ee4','8424d4e2-589e-4c09-9edb-72e9aa92ff00','902a31d1-9fbd-4f17-8197-e4732382f27f','933de605-7d0c-4444-8a9c-f0aab0cd3e4a','9438513c-7a97-4283-a4fc-99cd50ccf7a0','988462b5-33a1-4bb0-9f2e-05d3bc0ad3ed','988481f6-7147-4156-bcb3-6ca3de48b9c3','99fd45ba-3280-44fa-94c4-54f67bdb4037','a3923460-5d06-4a8a-9b56-c7f4e69a6096','a401a1d1-cde9-42f3-9b63-1d06ee83c00b','a6a2385f-e359-4030-8f63-40d9103a621a','b3b7e057-e7f2-4f6a-b94f-5a6e2b7e4c24','b8f3d617-8928-4207-b5be-3f54d8a9a4df','b900a912-887f-4613-84d0-be2d461669f0','beb4fb02-9122-4d11-98f2-11dd15f92734','c4377245-aa18-40ec-8ace-7cc906e62627','ca50c23a-9dbd-44b4-a5bb-ebb337b92ced','ed94b693-8251-4059-ac91-6543045e6b6b','f1519f5c-1935-4b3c-acd2-f451f5181c83'
    ]::uuid[],
    meta_description = '41 of 47 Rome restaurants here have guest reviews mentioning gluten-free food or celiac disease, quoted from the reviews. Confirm cross-contact with each one.',
    updated_at = now()
where slug = 'gluten-free-eating-in-rome' and status = 'published'
  and md5(restaurant_ids::text) = '23c6f428b15c28e616c1afdd419dd9c5'
  and meta_description like '40 of 44 Rome restaurants here have real guest reviews%';

-- Tokyo restaurants: the old text ended "Savor delicious meals without worry!".
update public.seo_articles
set meta_description = 'Tokyo restaurants where guests wrote about gluten-free food, celiac disease or a food allergy, in their own reviews, including one problem. Confirm directly.',
    updated_at = now()
where slug = 'gluten-free-dining-tokyo-food-allergies' and status = 'published'
  and meta_description = 'Discover the best gluten-free restaurants in Tokyo for those with food allergies. Savor delicious meals without worry!';

-- Las Vegas restaurants: the old text described "allergen-aware staff" in
-- our own voice, which the reviews don't all show.
update public.seo_articles
set meta_description = 'Las Vegas restaurants where guests wrote about gluten-free food, celiac disease or a food allergy, quoted from their own reviews. Confirm with each restaurant.',
    updated_at = now()
where slug = 'las-vegas-food-allergy-friendly-dining' and status = 'published'
  and meta_description = 'Discover Las Vegas'' best restaurants accommodating food allergies, featuring gluten-free options and allergen-aware staff.';

-- Expect 3 rows changed; if fewer, a row was edited since 2026-12-30: check before re-running.
commit;

-- Roll back (old values, 2026-12-30):
-- update public.seo_articles set restaurant_ids = '{012abbcc-0f26-4ef9-b036-b36468895d3b,0266eaba-7d2d-4463-b76f-ed503360ce6d,05cdaecd-269e-4cf6-9ade-882aa28e243d,05ee57f6-c704-4344-8be0-615f9ef6f104,08f2800e-5b87-4d73-8da7-14abcaceeb9d,11353861-3c0c-4743-844a-767f041dd54c,130fd2fd-0def-41e5-87aa-94e9761f1417,15731994-1e00-4f0c-bede-8ee85de03876,15d1e3db-e014-4870-8e8c-57bed6b7aa90,16a23da6-6dfb-4272-939a-8c0cfa4ed220,1af6166a-a223-44ed-8841-557f5e8f3151,1f49bef4-b560-4a00-a8ee-a2fe8ee69f94,21a5c681-a66d-4d0a-ae8d-0b252f4724f5,223dbdbf-bacb-4744-9431-7e2e1836b76c,248b9321-44c7-4e8b-96fd-7b2287d3d925,2bb9e2c2-37ab-4542-b019-ae0a08abe1bf,2d00005e-c120-48c3-a549-4b0b4b0a4e88,2d6b21a8-9fcd-4b0b-be7a-3629611230e8,2da046bf-c9af-4e1b-9d13-7483a71a88ec,307f07e9-0889-43d3-814c-0352bb9ea140,378376c5-e702-4d7a-a295-a441758ef725,379131e0-2fd0-48bf-b820-15b0ae64aeea,3acb3190-7748-4d21-ada3-5a5dc9383cd7,401b1d2d-60dc-4828-93ea-1b5818fc910d,40bde5e3-6d8b-4020-9df2-22f2a1cc8dc4,4211781a-4801-4f26-99b0-cc32f9fe3053,432922eb-375a-41cb-84b1-0a27d41d3c16,47c100a7-a0b4-4648-9965-a98e9f9814e9,491384f5-5e03-43a1-aeeb-a4ee1240c75e,4988383e-a1bb-482e-99e5-da819e42e708,4ecfb8ea-e565-42ba-94f2-6f5822deab82,5aa088de-2fa0-4dd9-bbad-612fad9309c7,5eaddd83-48a7-4aa8-a796-2449f82ce689,60a26825-ec18-4b18-95a6-89742f9aec9a,61741949-c6a4-44df-9871-10eeb2ab9afc,6b1264b9-4a47-4622-823d-6408e603351d,6d90cdc3-8f2d-4b50-b50c-a7f85aa92961,719103a5-8d4a-4d10-916a-8923ab081ee4,7a41386f-f52d-4446-9ff2-d4604d5cf4d9,8424d4e2-589e-4c09-9edb-72e9aa92ff00,8d9bc3fc-fd99-4655-ae00-e6d44d6da4ee,902a31d1-9fbd-4f17-8197-e4732382f27f,933de605-7d0c-4444-8a9c-f0aab0cd3e4a,9438513c-7a97-4283-a4fc-99cd50ccf7a0,988462b5-33a1-4bb0-9f2e-05d3bc0ad3ed,988481f6-7147-4156-bcb3-6ca3de48b9c3,98f4c8c4-02d8-4903-bdb6-3a3b295d111a,99fd45ba-3280-44fa-94c4-54f67bdb4037,a3923460-5d06-4a8a-9b56-c7f4e69a6096,a401a1d1-cde9-42f3-9b63-1d06ee83c00b,a6a2385f-e359-4030-8f63-40d9103a621a,a8f15eb2-723e-427b-9177-65b3a0bfae30,b3b7e057-e7f2-4f6a-b94f-5a6e2b7e4c24,b72dbecc-2775-4b43-875b-2486dc252478,b7c32002-c7ea-445c-be87-6ad6ebb895f9,b8f3d617-8928-4207-b5be-3f54d8a9a4df,b900a912-887f-4613-84d0-be2d461669f0,b9783aeb-d1d9-428c-bc75-52d1385173ba,bcd0dba3-f86a-4918-839e-009b1fd66675,bd1496bc-919e-4d05-abf5-e9f5bab48c28,beb4fb02-9122-4d11-98f2-11dd15f92734,c4377245-aa18-40ec-8ace-7cc906e62627,c7c735a4-407b-4ff2-bdf3-b679554a20df,ca50c23a-9dbd-44b4-a5bb-ebb337b92ced,d160bfb1-727f-44b4-8f8c-6fb53e55df20,d810c734-afd0-45a5-ada5-70bebcdbd9d1,dc09dff4-3706-4b66-88f9-542fd86e4b95,dde767b0-50b8-4649-af21-1efa59e42eb2,de06b56f-db5d-4ba0-9a28-fcf0ed18f1c5,e184b693-cdad-4ce8-a256-c64069bd5f9d,eb24ed5c-148b-4326-8fb5-80c7f490633f,ed94b693-8251-4059-ac91-6543045e6b6b,f1519f5c-1935-4b3c-acd2-f451f5181c83,f6865f83-a263-440b-bb02-3fdc3a9e8bc3,f71a67f8-99e5-4e8d-a205-7118a8318b83}'::uuid[], meta_description = '40 of 44 Rome restaurants here have real guest reviews mentioning gluten-free dining — what diners actually said, not marketing claims.' where slug = 'gluten-free-eating-in-rome';
-- update public.seo_articles set meta_description = 'Discover the best gluten-free restaurants in Tokyo for those with food allergies. Savor delicious meals without worry!' where slug = 'gluten-free-dining-tokyo-food-allergies';
-- update public.seo_articles set meta_description = 'Discover Las Vegas'' best restaurants accommodating food allergies, featuring gluten-free options and allergen-aware staff.' where slug = 'las-vegas-food-allergy-friendly-dining';
