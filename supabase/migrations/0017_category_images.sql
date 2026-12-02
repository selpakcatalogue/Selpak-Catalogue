-- 0017: category packshot photos for the household categories added in 0004.
-- The PNGs live in public/seed/ alongside the first catalogue's photos.

update public.categories set image_path = '/seed/cat-cleaning-supplies.png'
  where slug = 'cleaning-supplies' and image_path is null;
update public.categories set image_path = '/seed/cat-laundry-care.png'
  where slug = 'laundry-care' and image_path is null;
update public.categories set image_path = '/seed/cat-dishwashing.png'
  where slug = 'dishwashing' and image_path is null;
update public.categories set image_path = '/seed/cat-kitchen-essentials.png'
  where slug = 'kitchen-essentials' and image_path is null;
update public.categories set image_path = '/seed/cat-personal-care.png'
  where slug = 'personal-care' and image_path is null;
update public.categories set image_path = '/seed/cat-air-fresheners.png'
  where slug = 'air-fresheners' and image_path is null;
