const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const env = fs.readFileSync('.env.local', 'utf8');
const getEnv = (k) => (env.match(new RegExp(k + '=(.*)')) || [])[1]?.replace(/["']/g, '').trim();
const supabase = createClient(getEnv('NEXT_PUBLIC_SUPABASE_URL'), getEnv('SUPABASE_SERVICE_ROLE_KEY'));

async function inspect() {
  const { data, error } = await supabase.from('customer_profiles').select('*').limit(1);
  if (error) {
    console.log('error:', error);
  } else {
    console.log('customer_profiles row or columns:', data);
  }

  // Also check orders table
  const { data: orders, error: orderErr } = await supabase.from('orders').select('*').limit(1);
  console.log('orders row or columns:', orders ? Object.keys(orders[0] || {}) : orderErr);

  // Check store_reviews
  const { data: revs } = await supabase.from('store_reviews').select('*').limit(1);
  console.log('store_reviews exists:', !!revs);

  // Check stores
  const { data: stores } = await supabase.from('stores').select('id, name, slug, theme_config');
  stores?.forEach(s => {
    console.log(`Store: ${s.name} (${s.slug}) -> theme_config type:`, typeof s.theme_config, 'has activeDraft:', !!s.theme_config?.activeDraft, 'has published:', !!s.theme_config?.published, 'keys:', s.theme_config ? Object.keys(s.theme_config) : null);
  });

  const { data: prods, error: prodErr } = await supabase.from('products').select('*').limit(1);
  console.log('products columns:', prods ? Object.keys(prods[0] || {}) : prodErr);

  const { data: vars, error: varErr } = await supabase.from('product_variants').select('*').limit(1);
  console.log('product_variants columns:', vars ? Object.keys(vars[0] || {}) : varErr);

  const { data: imgs, error: imgErr } = await supabase.from('product_images').select('*').limit(1);
  console.log('product_images columns:', imgs ? Object.keys(imgs[0] || {}) : imgErr);
}
inspect();
