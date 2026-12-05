import { db, reply, userFrom } from './_shared.mjs';

export default async (request) => {
  if (!['GET', 'POST'].includes(request.method)) return reply(405, { error: 'Méthode refusée' });
  const client = db();
  let id = new URL(request.url).searchParams.get('product_id');
  if (request.method === 'POST') {
    const body = await request.json().catch(() => null);
    id = body?.productId || id;
  }
  if (!id) return reply(400, { error: 'Produit absent' });
  const { data: product, error: productError } = await client
    .from('products')
    .select('id,product_type,price_xof,status,ebook_asset_path')
    .eq('id', id)
    .maybeSingle();
  if (
    productError ||
    !product ||
    product.product_type !== 'ebook' ||
    product.status !== 'published' ||
    !product.ebook_asset_path
  ) {
    return reply(404, { error: 'Fichier absent' });
  }
  const isFree = Number(product.price_xof) === 0;
  const user = await userFrom(request, client);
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
  const { data, error } = await client.storage
    .from('ebooks-private')
    .createSignedUrl(product.ebook_asset_path, 300);
  if (error) return reply(503, { error: 'Téléchargement indisponible' });
  return reply(200, { url: data.signedUrl, expiresIn: 300, free: isFree });
};
