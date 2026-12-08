import { db, reply, userFrom, isStaff } from './_shared.mjs';

export default async (request) => {
  if (request.method !== 'GET') return reply(405, { error: 'Méthode refusée' });
  const client = db();
  const id = new URL(request.url).searchParams.get('product_id');
  if (!id) return reply(400, { error: 'Formation absente' });
  let productResult = await client
    .from('products')
    .select('product_type,price_xof,status,video_provider,video_asset_id,video_asset_path')
    .eq('id', id)
    .maybeSingle();
  if (productResult.error && /video_asset_path|column/i.test(productResult.error.message)) {
    productResult = await client
      .from('products')
      .select('product_type,price_xof,status,video_provider,video_asset_id')
      .eq('id', id)
      .maybeSingle();
  }
  const product = productResult.data;
  if (!product || product.product_type !== 'formation') {
    return reply(404, { error: 'Formation introuvable' });
  }
  const user = await userFrom(request, client);
  const staff = await isStaff(client, user?.id);

  // Un brouillon reste invisible, sauf pour le staff qui contrôle.
  if (product.status !== 'published' && !staff) {
    return reply(404, { error: 'Formation introuvable' });
  }

  if (!staff) {
    const isFree = Number(product.price_xof) === 0;
    if (!user) return reply(401, { error: 'Connexion requise' });
    if (!isFree) {
      const { data: entitlement } = await client
        .from('user_entitlements')
        .select('order_id')
        .eq('customer_id', user.id)
        .eq('product_id', id)
        .maybeSingle();
      if (!entitlement) return reply(403, { error: 'Achat confirmé requis' });
      const { data: order } = await client
        .from('orders')
        .select('status')
        .eq('id', entitlement.order_id)
        .eq('customer_id', user.id)
        .maybeSingle();
      if (order?.status !== 'paid') return reply(403, { error: 'Commande non payée' });
    }
  }
  if (product.video_asset_path) {
    const { data, error } = await client.storage
      .from('course-videos-private')
      .createSignedUrl(product.video_asset_path, 3600);
    if (error) return reply(503, { error: 'Vidéo indisponible' });
    return reply(200, { videoUrl: data.signedUrl, expiresIn: 3600 });
  }
  if (
    product.video_provider !== 'cloudflare' ||
    !process.env.CF_ACCOUNT_ID ||
    !process.env.CF_API_TOKEN ||
    !process.env.CF_STREAM_CUSTOMER_CODE
  ) {
    return reply(503, { error: 'Lecture sécurisée à configurer' });
  }
  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${process.env.CF_ACCOUNT_ID}/stream/${product.video_asset_id}/token`,
    { method: 'POST', headers: { Authorization: `Bearer ${process.env.CF_API_TOKEN}` } },
  );
  const payload = await response.json();
  if (!response.ok || !payload.success) return reply(503, { error: 'Jeton vidéo indisponible' });
  return reply(200, {
    playerUrl: `https://customer-${process.env.CF_STREAM_CUSTOMER_CODE}.cloudflarestream.com/${payload.result.token}/iframe`,
    expiresIn: 3600,
  });
};
