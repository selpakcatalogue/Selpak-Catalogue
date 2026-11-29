-- The app now places every order through create_order() (coupon and double-submit guard).
-- The older entry points stay in the database for history but can no longer be called.
revoke execute on function public.place_order(bigint, public.payment_method, text) from authenticated;
revoke execute on function public.place_buy_now_order(bigint, public.payment_method, bigint, integer, text) from authenticated;
