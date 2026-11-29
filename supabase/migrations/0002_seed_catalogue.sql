-- 0002: the first catalogue (6 categories, 1 brand, 40 products) and two home page shelves.
-- Photos for these products ship with the site in public/seed/. Everything here can be
-- changed or deleted later from the admin panel.

insert into public.categories (name, slug, description, image_path, sort_order) values
  ('Toilet Paper', 'toilet-paper', '3-ply, scented, Deluxe & Comfort', '/seed/tp-12.png', 1),
  ('Kitchen Towels', 'kitchen-towels', 'Super absorbent paper towels', '/seed/kt-4.png', 2),
  ('Facial Tissue', 'facial-tissue', 'Boxes & soft packs', '/seed/ft-maxi-100.png', 3),
  ('Hanky', 'hanky', 'Pocket packs, 4 variants', '/seed/hanky-classic.png', 4),
  ('Wet Wipes', 'wet-wipes', 'Classic, anti-bacterial, organic', '/seed/ww-organic-100.png', 5),
  ('Napkins', 'napkins', 'Cocktail, luncheon, dinner', '/seed/nap-lunch-100.png', 6);

insert into public.brands (name, slug) values ('Selpak', 'selpak');

with src (slug, cat, name, size_label, mrp, barcode, badge) as (values
  ('tp-4','toilet-paper','Toilet Roll 3 Ply','4 rolls',360,'8690530204492',null),
  ('tp-8','toilet-paper','Toilet Roll 3 Ply','8 rolls',710,'8690530204515',null),
  ('tp-12','toilet-paper','Toilet Roll 3 Ply','12 rolls',1040,'8690530204508',null),
  ('tp-16','toilet-paper','Toilet Roll 3 Ply','16 rolls',1370,'8690530134546',null),
  ('tp-24','toilet-paper','Toilet Roll 3 Ply','24 rolls',2000,'8690530204478',null),
  ('tp-7-2','toilet-paper','Toilet Roll 3 Ply','7+2 rolls',625,'8690530015920','2 rolls free'),
  ('tp-14-4','toilet-paper','Toilet Roll 3 Ply','14+4 rolls',1250,'8690530184466','4 rolls free'),
  ('tp-32-8','toilet-paper','Toilet Roll 3 Ply','32+8 rolls',2650,'8690530059474','8 rolls free'),
  ('tp-powder-4','toilet-paper','Toilet Roll Powder Scented','4 rolls',380,'8690530065482',null),
  ('tp-powder-8','toilet-paper','Toilet Roll Powder Scented','8 rolls',740,'8690530044517',null),
  ('tp-extra-4','toilet-paper','Extra Perfumed Toilet Roll','4 rolls',380,'8690530046573',null),
  ('tp-deluxe-4','toilet-paper','Toilet Roll Deluxe','4 rolls',360,'8690530028975','Deluxe'),
  ('tp-comfort-4','toilet-paper','Comfort Toilet Roll','4 rolls',300,'8690530802117','New'),
  ('tp-comfort-12','toilet-paper','Comfort Toilet Roll','12 rolls',850,'8690530999053','New'),
  ('tp-4ply-16','toilet-paper','Premium Toilet Roll 4 Ply','16 rolls',1635,'8690530073210','4 Ply'),
  ('kt-2','kitchen-towels','Kitchen Towel','2 rolls',285,'8690530015029',null),
  ('kt-4','kitchen-towels','Kitchen Towel','4 rolls',560,'8690530015012',null),
  ('kt-6','kitchen-towels','Kitchen Towel','6 rolls',810,'8690530015043',null),
  ('kt-3-promo','kitchen-towels','Kitchen Towel Promo','3 rolls',345,'8690530018242','20% free'),
  ('kt-3-1','kitchen-towels','Kitchen Towel Promo','3+1 rolls',435,'8690530012356','1 roll free'),
  ('kt-8-deluxe','kitchen-towels','Kitchen Towel Deluxe','8 rolls',1100,'8690530044807','Deluxe'),
  ('kt-3-calorie','kitchen-towels','Kitchen Towel Calorie Absorb','3 rolls',450,'8690530274297',null),
  ('ft-maxi-100','facial-tissue','Facial Tissue Maxi','100 sheets',250,'8690530036727',null),
  ('ft-boutique-48','facial-tissue','Facial Tissue Boutique','48 sheets',145,'8690530212220',null),
  ('ft-standard-50','facial-tissue','Facial Tissue Standard','50 sheets',140,'8690530036697',null),
  ('ft-mini-70','facial-tissue','Facial Tissue Mini','70 sheets',175,'8690530454781',null),
  ('ft-soft-200','facial-tissue','Facial Tissue Soft Pack','200 pulls',230,'8690530035751',null),
  ('hanky-classic','hanky','Hanky Classic','10 packs',280,'8690530151338',null),
  ('hanky-flower','hanky','Hanky Flower Scented','10 packs',280,'8690530151352',null),
  ('hanky-lotion','hanky','Hanky Lotion Scented','10 packs',280,'8690530161320',null),
  ('hanky-menthol','hanky','Hanky Menthol Scented','10 packs',280,'8690530151345',null),
  ('ww-organic-100','wet-wipes','Organic Cotton Extract Wet Wipes','100 wipes',320,'8690530063914',null),
  ('ww-antibac','wet-wipes','Anti-Bacterial Wet Wipes','15 x 3 packs',315,'8690530068254',null),
  ('ww-classic','wet-wipes','Classic Wet Wipes','15 x 3 packs',315,'8690530068193',null),
  ('ww-toilet','wet-wipes','Wet Toilet Wipes','1 pack',315,'8690530012233',null),
  ('nap-deluxe-20','napkins','Deluxe Printed Napkin','20 sheets',110,'8690530029330','Deluxe'),
  ('nap-lunch-75','napkins','Luncheon Napkin','75 sheets',225,'8690530016514',null),
  ('nap-cocktail-50','napkins','Cocktail Napkin','50 sheets',100,'8690530118263',null),
  ('nap-lunch-100','napkins','Luncheon Napkin','100 sheets',320,'8690530118232',null),
  ('nap-dinner-50','napkins','Dinner Napkin','50 sheets',250,'8690530118256',null)
), ins as (
  insert into public.products (category_id, brand_id, name, slug, size_label, sku, barcode, mrp, price, stock, badge)
  select c.id, (select id from public.brands where slug = 'selpak'), s.name, s.slug, s.size_label,
         upper(s.slug), s.barcode, s.mrp, s.mrp, 50, s.badge
  from src s join public.categories c on c.slug = s.cat
  returning id, slug, name, size_label
)
insert into public.product_images (product_id, path, alt, sort_order)
select id, '/seed/' || slug || '.png', name || ', ' || size_label, 0 from ins;

insert into public.collections (title, slug, sort_order) values
  ('Popular right now', 'popular', 1), ('New arrivals', 'new-arrivals', 2);

insert into public.collection_products (collection_id, product_id, sort_order)
select (select id from public.collections where slug = 'popular'), p.id, t.ord
from unnest(array['tp-12','kt-4','ft-maxi-100','ww-organic-100','tp-comfort-4','hanky-classic','nap-lunch-100','tp-4ply-16']) with ordinality as t(slug, ord)
join public.products p on p.slug = t.slug;

insert into public.collection_products (collection_id, product_id, sort_order)
select (select id from public.collections where slug = 'new-arrivals'), p.id, t.ord
from unnest(array['tp-comfort-4','tp-comfort-12','tp-deluxe-4','kt-8-deluxe']) with ordinality as t(slug, ord)
join public.products p on p.slug = t.slug;

update public.store_settings set
  store_name = 'Household Store',
  tagline = 'Everyday home essentials, delivered',
  hero_title = 'Everything your home runs on',
  hero_subtitle = 'Tissue, kitchen towels, wipes and more, at honest prices with delivery to your door.',
  shipping_fee = 49, free_shipping_min = 499
where id;
