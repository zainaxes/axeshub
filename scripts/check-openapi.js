const https = require('https');
const fs = require('fs');
const env = fs.readFileSync('.env.local', 'utf8');
const getEnv = (k) => (env.match(new RegExp(k + '=(.*)')) || [])[1]?.replace(/["']/g, '').trim();

const url = `${getEnv('NEXT_PUBLIC_SUPABASE_URL')}/rest/v1/?apikey=${getEnv('SUPABASE_SERVICE_ROLE_KEY')}`;

https.get(url, (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    try {
      const spec = JSON.parse(data);
      const cpDef = spec.definitions?.customer_profiles;
      const acDef = spec.definitions?.abandoned_checkouts;
      console.log('customer_profiles properties:', cpDef ? Object.keys(cpDef.properties) : 'none');
      console.log('abandoned_checkouts properties:', acDef ? Object.keys(acDef.properties) : 'none');
    } catch (e) {
      console.log('parse error:', e.message);
    }
  });
}).on('error', console.error);
