import { db, reply, userFrom } from './_shared.mjs';

const isAdmin = async (client, userId) => {
  if (!userId) return false;
  const { data } = await client
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .maybeSingle();
  return data?.role === 'admin' || data?.role === 'manager';
};

export default async (request) => {
  if (request.method !== 'GET') return reply(405, { error: 'Méthode refusée' });

  const client = db();
  const lessonId = new URL(request.url).searchParams.get('lesson_id');
  if (!lessonId) return reply(400, { error: 'Leçon absente' });

  const { data: lesson, error: lessonError } = await client
    .from('lessons')
    .select('id,product_id,title,is_preview,video_provider,video_asset_id,video_asset_path')
    .eq('id', lessonId)
    .maybeSingle();

  if (lessonError || !lesson) return reply(404, { error: 'Leçon introuvable' });

  const { data: product, error: productError } = await client
    .from('products')
    .select('id,product_type,price_xof,status,preview_video_path')
    .eq('id', lesson.product_id)
    .maybeSingle();

  if (productError || !product || product.product_type !== 'formation') {
    return reply(404, { error: 'Formation introuvable' });
  }

  const user = await userFrom(request, client);
  const admin = await isAdmin(client, user?.id);

  // Un brouillon reste invisible, sauf pour un administrateur qui contrôle.
  if (product.status !== 'published' && !admin) {
    return reply(404, { error: 'Formation introuvable' });
  }

  const preview = Boolean(lesson.is_preview);
  const isFree = Number(product.price_xof) === 0;

  // Un aperçu est public. Une leçon complète exige une session, puis un achat
  // confirmé si la formation est payante. Un administrateur peut contrôler.
  if (!preview && !admin) {
    if (!user) return reply(401, { error: 'Connexion requise' });
    if (!isFree) {
      const { data: entitlement } = await client
        .from('user_entitlements')
        .select('order_id')
        .eq('customer_id', user.id)
        .eq('product_id', product.id)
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

  if (lesson.video_asset_path) {
    const { data, error } = await client.storage
      .from('course-videos-private')
      .createSignedUrl(lesson.video_asset_path, 3600);
    if (error) return reply(503, { error: 'Vidéo indisponible' });
    return reply(200, { videoUrl: data.signedUrl, expiresIn: 3600 });
  }

  // Un aperçu sans vidéo dédiée retombe sur l'extrait de la formation.
  if (preview && product.preview_video_path) {
    const { data, error } = await client.storage
      .from('course-videos-private')
      .createSignedUrl(product.preview_video_path, 3600);
    if (!error && data?.signedUrl) {
      return reply(200, { videoUrl: data.signedUrl, expiresIn: 3600 });
    }
  }

  const cloudflareId = lesson.video_asset_id && !lesson.video_asset_id.startsWith('demo-')
    ? lesson.video_asset_id
    : '';

  if (lesson.video_provider === 'cloudflare' && cloudflareId) {
    if (
      !process.env.CF_ACCOUNT_ID ||
      !process.env.CF_API_TOKEN ||
      !process.env.CF_STREAM_CUSTOMER_CODE
    ) {
      return reply(503, { error: 'Lecture sécurisée à configurer' });
    }

    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${process.env.CF_ACCOUNT_ID}/stream/${cloudflareId}/token`,
      { method: 'POST', headers: { Authorization: `Bearer ${process.env.CF_API_TOKEN}` } },
    );
    const payload = await response.json();
    if (!response.ok || !payload.success || !payload.result?.token) {
      return reply(503, { error: 'Jeton vidéo indisponible' });
    }

    return reply(200, {
      playerUrl: `https://customer-${process.env.CF_STREAM_CUSTOMER_CODE}.cloudflarestream.com/${payload.result.token}/iframe`,
      expiresIn: 3600,
    });
  }

  return reply(404, { error: 'Vidéo à venir' });
};
