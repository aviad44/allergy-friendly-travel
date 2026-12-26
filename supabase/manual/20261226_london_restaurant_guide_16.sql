-- London restaurant guide: 16 restaurants everywhere, no safety promises (owner, 2026-12-26).
-- NOT a migration and NOT applied. Run by hand (Supabase SQL editor or
-- execute_sql) only after the owner approves the PR, together with the merge.
-- Idempotent.
--
-- 1. restaurant_ids 18 -> 16: takes out Mildreds Camden (its review names no
--    allergen, so it fails /about/#listing-policy) and The Mule London (it is in
--    London, Ontario; the page already hid it, /gluten-free/ still counted it).
--    The restaurants rows and their reviews are not touched.
-- 2. Body rewritten from the stored guest excerpts only. The old text promised
--    things in our own voice ("without worry", "safe haven", "stress-free meal",
--    "delightful and safe") and covered 12 of the places.
-- 3. Meta description: "celiac-safe menus" removed.
update public.seo_articles
set
  restaurant_ids = array_remove(array_remove(restaurant_ids,
    'c7b7e716-ddda-4ded-8704-87906607bba9'), -- Mildreds Camden
    '010b8469-834d-4f3a-a415-bede6044507b'), -- The Mule London (Ontario, Canada)
  meta_description = '16 London restaurants where guests mentioned gluten-free food, coeliac disease or a food allergy, quoted from their own reviews.',
  content_markdown = $body$# Food allergies in London: restaurants guests reviewed

This guide lists 16 London restaurants where a real guest review mentions gluten-free food, coeliac disease or a food allergy. Each description sticks to what that guest wrote, quoted on the restaurant's card above. Most of the reviews are about gluten-free food. One review is one person's visit, so ask the restaurant about your own allergens before you book.

## Fully gluten-free menus, according to guests

**Cream Dream**, 46 Bedford St. A guest wrote that the café is completely plant-based and gluten-free.

**Indigo at One Aldwych**, 1 Aldwych. A guest wrote that the entire menu is gluten-free and dairy-free.

## Guests with an allergy or a diet they had to follow

**Bubala Soho**, 15 Poland St. A guest with a soy allergy wrote that staff helped them find alternatives.

**Tendril**, 5 Princes St. A gluten-free and dairy-free guest wrote that the server went out of her way to see if a breaded eggplant dish could be made gluten-free, and brought gluten-free sourdough.

**Niche Gluten-free Dining**, 197-199 Rosebery Ave. A guest who avoids gluten, dairy and soy wrote that the menu had lots of options.

**Banana Tree Covent Garden**, 34 Wellington St. A coeliac guest wrote that they had researched places with gluten-free options before their trip. The stored excerpt does not say how the meal went, so read the full review.

**Browns Covent Garden**, 82-84 St Martin's Ln. A guest wrote that if you have a fish or shellfish allergy, staff push you to order the vegetarian tea. Ask what else is possible before you book.

## Gluten-free options guests mentioned

**Wild Thyme London**, 2b Thorpebank Rd. A guest wrote that both of their meals were completely gluten-free, and that you need to request the gluten-free sausage and toast with the full breakfast.

**Tofu Vegan Islington**, 105 Upper St. A guest wrote that there is a gluten-free menu, and that you have to ask for it.

**CAJP Japanese Pancakes**, 324 Vauxhall Bridge Rd. A guest wrote that there are dairy-free, lactose-free, vegan and gluten-free options.

**Ugly Dumpling**, 1 Newburgh St. A guest ordered a gluten-free meal deal with five dumplings and a side.

**Dirty Bones Soho**, 14 Denman St. A guest wrote that there were many gluten-free options.

**Vantra**, 5 Wardour St. A guest wrote that they had a vegan and gluten-free meal here.

**Natural Kitchen**, 7 Pepys St. A guest wrote that it has gluten-free options.

**Farm Girl South Kensington**, 8 Exhibition Rd. A guest mentioned gluten-free breakfast bowls and pancakes.

**Bella Italia Wellington Street**, 28 Wellington St. A guest wrote that they came in for a gluten-free dinner. The review does not say how the kitchen handled it.

## Before you eat out in London

- **Call ahead.** Tell the restaurant about your allergy when you book, not only when you sit down.
- **Ask about cross-contact.** A gluten-free dish can still share a fryer, a grill or a prep surface.
- **Ask again on the day.** Menus, suppliers and staff change.

## Is a restaurant in this guide right for my allergy?

No listing is a safety guarantee. Each one is based on a guest review. Confirm your allergen directly with the restaurant before you book and again when you arrive.$body$,
  updated_at = now()
where slug = 'exploring-london-food-allergies-guide';

-- Expect: 16
select cardinality(restaurant_ids) from public.seo_articles
where slug = 'exploring-london-food-allergies-guide';
