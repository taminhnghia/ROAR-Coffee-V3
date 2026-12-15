import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type express from 'express';
import type Database from 'better-sqlite3';

interface CommunityAuthUser {
  userId: number;
  email: string;
  role: 'customer' | 'b2b_partner' | 'admin';
}

type CommunityRequest = express.Request & { authUser?: CommunityAuthUser };

interface CommunityRouteDeps {
  requireAuth: express.RequestHandler;
  createUserNotification: (
    userId: number,
    payload: {
      titleVi: string;
      titleEn: string;
      messageVi: string;
      messageEn: string;
      category: 'order' | 'promo' | 'loyalty' | 'event' | 'system';
      linkUrl?: string;
    }
  ) => void;
  scheduleSnapshotSync: (db: Database.Database) => void;
}

const ALLOWED_STATIC_PREFIXES = ['/assets/', '/uploads/'];

function isSafeImageMagicBytes(ext: string, buf: Buffer): boolean {
  if (buf.length < 12) return false;
  if (ext === 'jpg' || ext === 'jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (ext === 'png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (ext === 'webp') {
    return buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
  }
  return false;
}

function saveSafeBase64Image(
  dataUrl: string,
  subdir: 'avatars' | 'community',
  prefix: string,
  maxBytes = 2.5 * 1024 * 1024
): { ok: true; publicUrl: string } | { ok: false; error: string } {
  const trimmed = String(dataUrl || '').trim();
  const match = trimmed.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) {
    return { ok: false, error: 'Chỉ hỗ trợ ảnh định dạng JPG, PNG hoặc WebP hợp lệ.' };
  }
  const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
  const base64Clean = match[2].replace(/\s+/g, '');
  const buf = Buffer.from(base64Clean, 'base64');
  if (buf.length < 100 || buf.length > maxBytes) {
    return { ok: false, error: 'Dung lượng ảnh không hợp lệ (tối đa 2.5MB).' };
  }
  if (!isSafeImageMagicBytes(ext, buf)) {
    return { ok: false, error: 'Tệp ảnh không đúng định dạng JPG/PNG/WebP thực tế.' };
  }
  const baseDir = path.resolve(process.cwd(), 'public', 'uploads', subdir);
  fs.mkdirSync(baseDir, { recursive: true });
  const fileName = `${prefix}-${Date.now()}-${crypto.randomBytes(5).toString('hex')}.${ext}`;
  const targetPath = path.resolve(baseDir, fileName);
  if (!targetPath.startsWith(baseDir + path.sep)) {
    return { ok: false, error: 'Đường dẫn lưu tệp không hợp lệ.' };
  }
  fs.writeFileSync(targetPath, buf);
  return { ok: true, publicUrl: `/uploads/${subdir}/${fileName}` };
}

function safeRemoveLocalAvatar(avatarUrl: string): void {
  const raw = String(avatarUrl || '').trim();
  if (!raw.startsWith('/uploads/avatars/')) return;
  const fileName = path.basename(raw);
  if (!fileName || fileName.includes('..')) return;
  const baseDir = path.resolve(process.cwd(), 'public', 'uploads', 'avatars');
  const targetPath = path.resolve(baseDir, fileName);
  if (targetPath.startsWith(baseDir + path.sep) && fs.existsSync(targetPath)) {
    try {
      fs.unlinkSync(targetPath);
    } catch {
      // ignore unlink error
    }
  }
}

function sanitizeLocalImagePath(raw: string, fallback: string): string {
  const val = String(raw || '').trim();
  if (!val) return fallback;
  if (val.includes('..') || val.includes('\\')) return fallback;
  if (ALLOWED_STATIC_PREFIXES.some((prefix) => val.startsWith(prefix))) {
    return val.slice(0, 300);
  }
  return fallback;
}

export function registerCommunityRoutes(
  app: express.Express,
  db: Database.Database,
  deps: CommunityRouteDeps
): void {
  const { requireAuth, createUserNotification, scheduleSnapshotSync } = deps;

  // ---------- 1. MEMBER AVATAR UPLOAD & REMOVAL ----------
  app.post('/api/account/avatar', requireAuth, (req: CommunityRequest, res) => {
    const userId = req.authUser!.userId;
    const { imageDataUrl } = req.body || {};
    if (typeof imageDataUrl !== 'string' || !imageDataUrl.trim()) {
      res.status(400).json({ error: 'Vui lòng chọn ảnh đại diện (JPG, PNG hoặc WebP).' });
      return;
    }

    const current = db.prepare('SELECT avatar_url FROM users WHERE id = ?').get(userId) as
      | { avatar_url?: string }
      | undefined;
    if (!current) {
      res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
      return;
    }

    const saved = saveSafeBase64Image(imageDataUrl, 'avatars', `avatar-${userId}`, 2.5 * 1024 * 1024);
    if (!saved.ok) {
      res.status(400).json({ error: saved.error });
      return;
    }

    if (current.avatar_url) {
      safeRemoveLocalAvatar(current.avatar_url);
    }

    db.transaction(() => {
      db.prepare('UPDATE users SET avatar_url = ? WHERE id = ?').run(saved.publicUrl, userId);
      db.prepare('UPDATE community_brew_posts SET author_avatar_url = ? WHERE user_id = ?').run(saved.publicUrl, userId);
      db.prepare('UPDATE community_brew_comments SET author_avatar_url = ? WHERE user_id = ?').run(saved.publicUrl, userId);
      db.prepare('UPDATE community_qa_questions SET author_avatar_url = ? WHERE user_id = ?').run(saved.publicUrl, userId);
      db.prepare('UPDATE community_qa_answers SET author_avatar_url = ? WHERE user_id = ?').run(saved.publicUrl, userId);
    })();

    scheduleSnapshotSync(db);
    res.json({ ok: true, avatarUrl: saved.publicUrl });
  });

  app.delete('/api/account/avatar', requireAuth, (req: CommunityRequest, res) => {
    const userId = req.authUser!.userId;
    const current = db.prepare('SELECT avatar_url FROM users WHERE id = ?').get(userId) as
      | { avatar_url?: string }
      | undefined;
    if (!current) {
      res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
      return;
    }
    if (current.avatar_url) {
      safeRemoveLocalAvatar(current.avatar_url);
    }
    db.transaction(() => {
      db.prepare("UPDATE users SET avatar_url = '' WHERE id = ?").run(userId);
      db.prepare("UPDATE community_brew_posts SET author_avatar_url = '' WHERE user_id = ?").run(userId);
      db.prepare("UPDATE community_brew_comments SET author_avatar_url = '' WHERE user_id = ?").run(userId);
      db.prepare("UPDATE community_qa_questions SET author_avatar_url = '' WHERE user_id = ?").run(userId);
      db.prepare("UPDATE community_qa_answers SET author_avatar_url = '' WHERE user_id = ?").run(userId);
    })();
    scheduleSnapshotSync(db);
    res.json({ ok: true, avatarUrl: '' });
  });

  // ---------- 2. SHARED SHOPPABLE BREW FEED + COMMENTS ----------
  app.get('/api/community/posts', (req: CommunityRequest, res) => {
    const method = String(req.query.method || 'all').trim();
    const limit = Math.max(1, Math.min(60, Number(req.query.limit || 30)));
    const userId = req.authUser?.userId || 0;

    const params: any[] = [];
    let whereClause = '';
    if (method && method !== 'all') {
      whereClause = 'WHERE p.brew_method = ?';
      params.push(method);
    }
    params.push(limit);

    const rows = db
      .prepare(
        `
        SELECT
          p.*,
          COALESCE(NULLIF(u.avatar_url, ''), p.author_avatar_url, '') as live_avatar_url,
          COALESCE(u.tier, p.author_tier, 'ROAR Member') as live_tier,
          COALESCE(u.role, 'customer') as author_role,
          (SELECT COUNT(*) FROM community_brew_comments c WHERE c.post_id = p.id) as comments_count,
          pr.id as product_id, pr.sku as product_sku, pr.price_vnd as product_price_vnd, pr.price_usd as product_price_usd,
          pr.image_key as product_image_key, pr.category as product_category, pr.variants_json as product_variants_json,
          pair.id as pairing_id, pair.sku as pairing_sku, pair.price_vnd as pairing_price_vnd, pair.price_usd as pairing_price_usd,
          pair.image_key as pairing_image_key, pair.category as pairing_category, pair.variants_json as pairing_variants_json
        FROM community_brew_posts p
        LEFT JOIN users u ON u.id = p.user_id
        LEFT JOIN products pr ON pr.slug = p.product_slug
        LEFT JOIN products pair ON pair.slug = p.pairing_slug
        ${whereClause}
        ORDER BY p.created_at DESC, p.id DESC
        LIMIT ?
      `
      )
      .all(...params) as any[];

    const likedSet = new Set<number>();
    if (userId > 0) {
      const likedRows = db
        .prepare('SELECT post_id FROM community_brew_likes WHERE user_id = ?')
        .all(userId) as Array<{ post_id: number }>;
      for (const r of likedRows) likedSet.add(r.post_id);
    }

    const extractFirstVariant = (jsonStr: string | null | undefined, fallbackVnd: number, fallbackUsd: number) => {
      try {
        const arr = JSON.parse(jsonStr || '[]');
        if (Array.isArray(arr) && arr.length > 0) {
          return {
            label: String(arr[0].label || '250g'),
            priceVnd: Number(arr[0].priceVnd || fallbackVnd || 0),
            priceUsd: Number(arr[0].priceUsd || fallbackUsd || 0),
          };
        }
      } catch {
        // ignore
      }
      return { label: 'Tiêu chuẩn', priceVnd: Number(fallbackVnd || 0), priceUsd: Number(fallbackUsd || 0) };
    };

    const posts = rows.map((r) => {
      const mainVar = extractFirstVariant(r.product_variants_json, r.product_price_vnd, r.product_price_usd);
      const pairVar = r.pairing_id
        ? extractFirstVariant(r.pairing_variants_json, r.pairing_price_vnd, r.pairing_price_usd)
        : null;
      return {
        id: r.id,
        userId: r.user_id,
        authorName: r.author_name,
        authorAvatarUrl: r.live_avatar_url || '',
        authorTier: r.live_tier || 'ROAR Member',
        authorRole: r.author_role || 'customer',
        city: r.city || 'Việt Nam',
        brewMethod: r.brew_method,
        ratio: r.ratio,
        tempC: r.temp_c,
        brewTime: r.brew_time,
        captionVi: r.caption_vi,
        captionEn: r.caption_en || r.caption_vi,
        imageUrl: r.image_url,
        productSlug: r.product_slug,
        productNameVi: r.product_name_vi,
        productNameEn: r.product_name_en || r.product_name_vi,
        productShop: r.product_id
          ? {
              productId: r.product_id,
              slug: r.product_slug,
              sku: r.product_sku || '',
              nameVi: r.product_name_vi,
              nameEn: r.product_name_en || r.product_name_vi,
              variantLabel: mainVar.label,
              priceVnd: mainVar.priceVnd,
              priceUsd: mainVar.priceUsd,
              imageKey: r.product_image_key || '',
              category: r.product_category || 'roasted',
            }
          : null,
        pairingSlug: r.pairing_slug || '',
        pairingNameVi: r.pairing_name_vi || '',
        pairingNameEn: r.pairing_name_en || r.pairing_name_vi || '',
        pairingShop:
          r.pairing_id && pairVar
            ? {
                productId: r.pairing_id,
                slug: r.pairing_slug,
                sku: r.pairing_sku || '',
                nameVi: r.pairing_name_vi,
                nameEn: r.pairing_name_en || r.pairing_name_vi,
                variantLabel: pairVar.label,
                priceVnd: pairVar.priceVnd,
                priceUsd: pairVar.priceUsd,
                imageKey: r.pairing_image_key || '',
                category: r.pairing_category || 'nuts_snacks_cacao',
              }
            : null,
        hearts: Number(r.hearts_count || 0),
        likedByMe: likedSet.has(r.id),
        commentsCount: Number(r.comments_count || 0),
        createdAt: r.created_at,
      };
    });

    res.json({ posts });
  });

  app.post('/api/community/posts', requireAuth, (req: CommunityRequest, res) => {
    const userId = req.authUser!.userId;
    const {
      city,
      brewMethod,
      ratio,
      tempC,
      brewTime,
      caption,
      productSlug,
      pairingSlug,
      photoDataUrl,
      fallbackImageUrl,
    } = req.body || {};

    const cleanCaption = String(caption || '').trim().slice(0, 800);
    if (cleanCaption.length < 5) {
      res.status(400).json({ error: 'Vui lòng chia sẻ cảm nhận tối thiểu 5 ký tự.' });
      return;
    }

    const allowedMethods = new Set(['Phin', 'Espresso', 'Pour-Over V60', 'Cold Brew', 'Moka Pot', 'Cacao & Nuts']);
    const cleanMethod = allowedMethods.has(String(brewMethod || '')) ? String(brewMethod) : 'Phin';

    let finalImageUrl = sanitizeLocalImagePath(
      String(fallbackImageUrl || ''),
      '/assets/journal/journal_sua_da_culture.jpg'
    );
    if (typeof photoDataUrl === 'string' && photoDataUrl.trim().startsWith('data:image/')) {
      const saved = saveSafeBase64Image(photoDataUrl, 'community', `brew-${userId}`);
      if (!saved.ok) {
        res.status(400).json({ error: saved.error });
        return;
      }
      finalImageUrl = saved.publicUrl;
    }

    const userRow = db
      .prepare('SELECT id, full_name, avatar_url, tier, city FROM users WHERE id = ?')
      .get(userId) as any;
    if (!userRow) {
      res.status(404).json({ error: 'Account not found' });
      return;
    }

    const mainProd = productSlug
      ? (db.prepare('SELECT slug, name_vi, name_en FROM products WHERE slug = ?').get(String(productSlug).trim()) as any)
      : null;
    const pairProd = pairingSlug
      ? (db.prepare('SELECT slug, name_vi, name_en FROM products WHERE slug = ?').get(String(pairingSlug).trim()) as any)
      : null;

    const cleanCity = String(city || userRow.city || 'Việt Nam').trim().slice(0, 60) || 'Việt Nam';
    const result = db
      .prepare(
        `
        INSERT INTO community_brew_posts (
          user_id, author_name, author_avatar_url, author_tier, city, brew_method, ratio, temp_c, brew_time,
          caption_vi, caption_en, image_url,
          product_slug, product_name_vi, product_name_en,
          pairing_slug, pairing_name_vi, pairing_name_en, hearts_count
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
      `
      )
      .run(
        userId,
        userRow.full_name,
        userRow.avatar_url || '',
        userRow.tier || 'ROAR Member',
        cleanCity,
        cleanMethod,
        String(ratio || '25g / 90ml').trim().slice(0, 40),
        String(tempC || '93°C').trim().slice(0, 24),
        String(brewTime || '4:00').trim().slice(0, 24),
        cleanCaption,
        cleanCaption,
        finalImageUrl,
        mainProd?.slug || '',
        mainProd?.name_vi || '',
        mainProd?.name_en || '',
        pairProd?.slug || '',
        pairProd?.name_vi || '',
        pairProd?.name_en || ''
      );

    const newPostId = Number(result.lastInsertRowid);
    db.prepare('INSERT OR IGNORE INTO community_brew_likes (post_id, user_id) VALUES (?, ?)').run(newPostId, userId);

    // Award +30 ROAR points max once per day for sharing a brew post
    const todayCount = (
      db
        .prepare(
          "SELECT COUNT(*) as c FROM points_ledger WHERE user_id = ? AND description_en LIKE 'ROAR Community Brew Post%' AND date(created_at) = date('now')"
        )
        .get(userId) as { c: number }
    ).c;

    let pointsAwarded = 0;
    if (todayCount === 0) {
      pointsAwarded = 30;
      db.prepare(
        `INSERT INTO points_ledger (user_id, entry_type, points, description_vi, description_en) VALUES (?, 'earn_available', ?, ?, ?)`
      ).run(
        userId,
        pointsAwarded,
        `Thưởng +${pointsAwarded} điểm đăng bài Khoe Ly Sáng Cộng đồng ROAR`,
        `ROAR Community Brew Post bonus (+${pointsAwarded} pts)`
      );
      createUserNotification(userId, {
        titleVi: `Đăng bài thành công · Cộng ngay +${pointsAwarded} điểm ROAR!`,
        titleEn: `Brew post published · +${pointsAwarded} ROAR points!`,
        messageVi: 'Cảm ơn bạn đã chia sẻ công thức pha chế cùng cộng đồng ROAR COFFEE®.',
        messageEn: 'Thanks for sharing your brew recipe with the ROAR COFFEE® community.',
        category: 'loyalty',
        linkUrl: '/community',
      });
    }

    scheduleSnapshotSync(db);
    res.status(201).json({ ok: true, id: newPostId, pointsAwarded });
  });

  app.post('/api/community/posts/:id/like', requireAuth, (req: CommunityRequest, res) => {
    const postId = Number(req.params.id);
    const userId = req.authUser!.userId;
    if (!Number.isInteger(postId) || postId <= 0) {
      res.status(400).json({ error: 'Invalid post ID' });
      return;
    }
    const post = db.prepare('SELECT id, hearts_count FROM community_brew_posts WHERE id = ?').get(postId) as any;
    if (!post) {
      res.status(404).json({ error: 'Post not found' });
      return;
    }

    const existing = db
      .prepare('SELECT id FROM community_brew_likes WHERE post_id = ? AND user_id = ?')
      .get(postId, userId);

    let liked = false;
    let nextHearts = Number(post.hearts_count || 0);
    db.transaction(() => {
      if (existing) {
        db.prepare('DELETE FROM community_brew_likes WHERE post_id = ? AND user_id = ?').run(postId, userId);
        nextHearts = Math.max(0, nextHearts - 1);
        liked = false;
      } else {
        db.prepare('INSERT INTO community_brew_likes (post_id, user_id) VALUES (?, ?)').run(postId, userId);
        nextHearts = nextHearts + 1;
        liked = true;
      }
      db.prepare('UPDATE community_brew_posts SET hearts_count = ? WHERE id = ?').run(nextHearts, postId);
    })();

    scheduleSnapshotSync(db);
    res.json({ ok: true, liked, hearts: nextHearts });
  });

  app.get('/api/community/posts/:id/comments', (req, res) => {
    const postId = Number(req.params.id);
    if (!Number.isInteger(postId) || postId <= 0) {
      res.status(400).json({ error: 'Invalid post ID' });
      return;
    }
    const rows = db
      .prepare(
        `
        SELECT
          c.id, c.post_id, c.user_id, c.author_name,
          COALESCE(NULLIF(u.avatar_url, ''), c.author_avatar_url, '') as author_avatar_url,
          COALESCE(u.role, c.author_role, 'customer') as author_role,
          COALESCE(u.tier, 'ROAR Member') as author_tier,
          c.content, c.created_at
        FROM community_brew_comments c
        LEFT JOIN users u ON u.id = c.user_id
        WHERE c.post_id = ?
        ORDER BY c.id ASC
        LIMIT 80
      `
      )
      .all(postId);
    res.json({ comments: rows });
  });

  app.post('/api/community/posts/:id/comments', requireAuth, (req: CommunityRequest, res) => {
    const postId = Number(req.params.id);
    const userId = req.authUser!.userId;
    const content = String(req.body?.content || '').trim().slice(0, 600);
    if (!Number.isInteger(postId) || postId <= 0 || content.length < 2) {
      res.status(400).json({ error: 'Nội dung bình luận tối thiểu 2 ký tự.' });
      return;
    }
    const post = db
      .prepare('SELECT id, user_id, author_name FROM community_brew_posts WHERE id = ?')
      .get(postId) as any;
    if (!post) {
      res.status(404).json({ error: 'Post not found' });
      return;
    }
    const userRow = db
      .prepare('SELECT full_name, avatar_url, role, tier FROM users WHERE id = ?')
      .get(userId) as any;
    const result = db
      .prepare(
        `
        INSERT INTO community_brew_comments (post_id, user_id, author_name, author_avatar_url, author_role, content)
        VALUES (?, ?, ?, ?, ?, ?)
      `
      )
      .run(postId, userId, userRow.full_name, userRow.avatar_url || '', userRow.role || 'customer', content);

    if (post.user_id && post.user_id !== userId) {
      createUserNotification(post.user_id, {
        titleVi: `${userRow.full_name} vừa bình luận bài Khoe Ly Sáng của bạn`,
        titleEn: `${userRow.full_name} commented on your Brew Post`,
        messageVi: content.slice(0, 140),
        messageEn: content.slice(0, 140),
        category: 'event',
        linkUrl: '/community',
      });
    }

    scheduleSnapshotSync(db);
    res.status(201).json({
      ok: true,
      comment: {
        id: Number(result.lastInsertRowid),
        post_id: postId,
        user_id: userId,
        author_name: userRow.full_name,
        author_avatar_url: userRow.avatar_url || '',
        author_role: userRow.role || 'customer',
        author_tier: userRow.tier || 'ROAR Member',
        content,
        created_at: new Date().toISOString(),
      },
    });
  });

  // ---------- 3. ASK A ROASTER & PRODUCT Q&A ----------
  app.get('/api/community/qa', (req: CommunityRequest, res) => {
    const productSlug = String(req.query.productSlug || '').trim();
    const topic = String(req.query.topic || 'all').trim();
    const userId = req.authUser?.userId || 0;

    const where: string[] = [];
    const params: any[] = [];
    if (productSlug) {
      where.push('q.product_slug = ?');
      params.push(productSlug);
    }
    if (topic && topic !== 'all') {
      where.push('q.topic = ?');
      params.push(topic);
    }
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const questions = db
      .prepare(
        `
        SELECT
          q.*,
          COALESCE(NULLIF(u.avatar_url, ''), q.author_avatar_url, '') as live_avatar_url,
          COALESCE(u.tier, 'ROAR Member') as author_tier
        FROM community_qa_questions q
        LEFT JOIN users u ON u.id = q.user_id
        ${whereSql}
        ORDER BY q.id DESC
        LIMIT 50
      `
      )
      .all(...params) as any[];

    const qIds = questions.map((q) => q.id);
    const answersByQ = new Map<number, any[]>();
    const helpfulSet = new Set<number>();

    if (userId > 0) {
      const hRows = db
        .prepare('SELECT answer_id FROM community_qa_helpful WHERE user_id = ?')
        .all(userId) as Array<{ answer_id: number }>;
      for (const r of hRows) helpfulSet.add(r.answer_id);
    }

    if (qIds.length > 0) {
      const placeholders = qIds.map(() => '?').join(',');
      const ansRows = db
        .prepare(
          `
          SELECT
            a.*,
            COALESCE(NULLIF(u.avatar_url, ''), a.author_avatar_url, '') as live_avatar_url,
            COALESCE(u.tier, 'ROAR Member') as author_tier
          FROM community_qa_answers a
          LEFT JOIN users u ON u.id = a.user_id
          WHERE a.question_id IN (${placeholders})
          ORDER BY a.is_roaster_official DESC, a.helpful_count DESC, a.id ASC
        `
        )
        .all(...qIds) as any[];

      for (const a of ansRows) {
        const list = answersByQ.get(a.question_id) || [];
        list.push({
          id: a.id,
          questionId: a.question_id,
          userId: a.user_id,
          authorName: a.author_name,
          authorAvatarUrl: a.live_avatar_url || '',
          authorTier: a.author_tier || 'ROAR Member',
          isRoasterOfficial: Boolean(a.is_roaster_official),
          isVerifiedBuyer: Boolean(a.is_verified_buyer),
          answer: a.answer,
          helpfulCount: Number(a.helpful_count || 0),
          helpfulByMe: helpfulSet.has(a.id),
          createdAt: a.created_at,
        });
        answersByQ.set(a.question_id, list);
      }
    }

    res.json({
      questions: questions.map((q) => ({
        id: q.id,
        userId: q.user_id,
        authorName: q.author_name,
        authorAvatarUrl: q.live_avatar_url || '',
        authorTier: q.author_tier || 'ROAR Member',
        productSlug: q.product_slug || '',
        productNameVi: q.product_name_vi || '',
        productNameEn: q.product_name_en || q.product_name_vi || '',
        topic: q.topic || 'brewing',
        question: q.question,
        createdAt: q.created_at,
        answers: answersByQ.get(q.id) || [],
      })),
    });
  });

  app.post('/api/community/qa', requireAuth, (req: CommunityRequest, res) => {
    const userId = req.authUser!.userId;
    const questionText = String(req.body?.question || '').trim().slice(0, 500);
    const productSlug = String(req.body?.productSlug || '').trim().slice(0, 120);
    const allowedTopics = new Set(['brewing', 'pairing', 'storage', 'beans', 'b2b']);
    const topic = allowedTopics.has(String(req.body?.topic || '')) ? String(req.body.topic) : 'brewing';

    if (questionText.length < 8) {
      res.status(400).json({ error: 'Vui lòng nhập câu hỏi chi tiết tối thiểu 8 ký tự.' });
      return;
    }

    const userRow = db.prepare('SELECT full_name, avatar_url FROM users WHERE id = ?').get(userId) as any;
    const prod = productSlug
      ? (db.prepare('SELECT slug, name_vi, name_en FROM products WHERE slug = ?').get(productSlug) as any)
      : null;

    const result = db
      .prepare(
        `
        INSERT INTO community_qa_questions (user_id, author_name, author_avatar_url, product_slug, product_name_vi, product_name_en, topic, question)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `
      )
      .run(
        userId,
        userRow.full_name,
        userRow.avatar_url || '',
        prod?.slug || '',
        prod?.name_vi || '',
        prod?.name_en || '',
        topic,
        questionText
      );

    scheduleSnapshotSync(db);
    res.status(201).json({ ok: true, id: Number(result.lastInsertRowid) });
  });

  app.post('/api/community/qa/:id/answers', requireAuth, (req: CommunityRequest, res) => {
    const questionId = Number(req.params.id);
    const userId = req.authUser!.userId;
    const answerText = String(req.body?.answer || '').trim().slice(0, 1000);
    if (!Number.isInteger(questionId) || questionId <= 0 || answerText.length < 5) {
      res.status(400).json({ error: 'Câu trả lời tối thiểu 5 ký tự.' });
      return;
    }

    const q = db.prepare('SELECT id, user_id, product_slug FROM community_qa_questions WHERE id = ?').get(questionId) as any;
    if (!q) {
      res.status(404).json({ error: 'Không tìm thấy câu hỏi.' });
      return;
    }

    const userRow = db.prepare('SELECT full_name, avatar_url, role FROM users WHERE id = ?').get(userId) as any;
    const isRoasterOfficial = userRow?.role === 'admin' ? 1 : 0;

    let isVerifiedBuyer = 0;
    if (q.product_slug) {
      const bought = db
        .prepare(
          `
          SELECT o.id FROM orders o
          JOIN order_items oi ON oi.order_id = o.id
          JOIN products p ON p.id = oi.product_id
          WHERE o.user_id = ? AND p.slug = ? AND o.order_status != 'Cancelled'
          LIMIT 1
        `
        )
        .get(userId, q.product_slug);
      isVerifiedBuyer = bought ? 1 : 0;
    } else {
      const anyOrder = db
        .prepare("SELECT id FROM orders WHERE user_id = ? AND order_status != 'Cancelled' LIMIT 1")
        .get(userId);
      isVerifiedBuyer = anyOrder ? 1 : 0;
    }

    const result = db
      .prepare(
        `
        INSERT INTO community_qa_answers (question_id, user_id, author_name, author_avatar_url, is_roaster_official, is_verified_buyer, answer)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `
      )
      .run(questionId, userId, userRow.full_name, userRow.avatar_url || '', isRoasterOfficial, isVerifiedBuyer, answerText);

    // Reward +10 ROAR points (max 2 answers/day)
    const rewardedToday = (
      db
        .prepare(
          "SELECT COUNT(*) as c FROM points_ledger WHERE user_id = ? AND description_en LIKE 'ROAR Q&A Helpful Answer%' AND date(created_at) = date('now')"
        )
        .get(userId) as { c: number }
    ).c;
    let pointsAwarded = 0;
    if (rewardedToday < 2) {
      pointsAwarded = 10;
      db.prepare(
        `INSERT INTO points_ledger (user_id, entry_type, points, description_vi, description_en) VALUES (?, 'earn_available', ?, ?, ?)`
      ).run(
        userId,
        pointsAwarded,
        `Thưởng +${pointsAwarded} điểm giải đáp cộng đồng ROAR Q&A`,
        `ROAR Q&A Helpful Answer (+${pointsAwarded} pts)`
      );
    }

    if (q.user_id && q.user_id !== userId) {
      createUserNotification(q.user_id, {
        titleVi: isRoasterOfficial
          ? 'Chuyên gia Rang ROAR vừa trả lời câu hỏi của bạn!'
          : `${userRow.full_name} vừa trả lời câu hỏi của bạn`,
        titleEn: isRoasterOfficial
          ? 'ROAR Head Roaster answered your question!'
          : `${userRow.full_name} answered your question`,
        messageVi: answerText.slice(0, 140),
        messageEn: answerText.slice(0, 140),
        category: 'event',
        linkUrl: q.product_slug ? `/product/${q.product_slug}` : '/community?tab=qa',
      });
    }

    scheduleSnapshotSync(db);
    res.status(201).json({ ok: true, id: Number(result.lastInsertRowid), pointsAwarded });
  });

  app.post('/api/community/qa/answers/:id/helpful', requireAuth, (req: CommunityRequest, res) => {
    const answerId = Number(req.params.id);
    const userId = req.authUser!.userId;
    if (!Number.isInteger(answerId) || answerId <= 0) {
      res.status(400).json({ error: 'Invalid answer ID' });
      return;
    }
    const ans = db.prepare('SELECT id, helpful_count FROM community_qa_answers WHERE id = ?').get(answerId) as any;
    if (!ans) {
      res.status(404).json({ error: 'Answer not found' });
      return;
    }
    const existing = db
      .prepare('SELECT id FROM community_qa_helpful WHERE answer_id = ? AND user_id = ?')
      .get(answerId, userId);

    let helpful = false;
    let nextCount = Number(ans.helpful_count || 0);
    db.transaction(() => {
      if (existing) {
        db.prepare('DELETE FROM community_qa_helpful WHERE answer_id = ? AND user_id = ?').run(answerId, userId);
        nextCount = Math.max(0, nextCount - 1);
        helpful = false;
      } else {
        db.prepare('INSERT INTO community_qa_helpful (answer_id, user_id) VALUES (?, ?)').run(answerId, userId);
        nextCount = nextCount + 1;
        helpful = true;
      }
      db.prepare('UPDATE community_qa_answers SET helpful_count = ? WHERE id = ?').run(nextCount, answerId);
    })();
    scheduleSnapshotSync(db);
    res.json({ ok: true, helpful, helpfulCount: nextCount });
  });

  // ---------- 4. PUBLIC MEMBER PROFILES, FOLLOW & LEADERBOARD ----------
  app.get('/api/community/members/:id', (req: CommunityRequest, res) => {
    const targetId = Number(req.params.id);
    const viewerId = req.authUser?.userId || 0;
    if (!Number.isInteger(targetId) || targetId <= 0) {
      res.status(400).json({ error: 'Invalid member ID' });
      return;
    }

    // Strict public-only projection: NEVER select email, phone, password_hash, or addresses_json
    const member = db
      .prepare('SELECT id, full_name, member_code, tier, role, avatar_url, bio, city, created_at FROM users WHERE id = ?')
      .get(targetId) as any;
    if (!member) {
      res.status(404).json({ error: 'Member not found' });
      return;
    }

    const followersCount = (
      db.prepare('SELECT COUNT(*) as c FROM community_follows WHERE following_id = ?').get(targetId) as { c: number }
    ).c;
    const followingCount = (
      db.prepare('SELECT COUNT(*) as c FROM community_follows WHERE follower_id = ?').get(targetId) as { c: number }
    ).c;
    const isFollowing =
      viewerId > 0
        ? Boolean(
            db
              .prepare('SELECT id FROM community_follows WHERE follower_id = ? AND following_id = ?')
              .get(viewerId, targetId)
          )
        : false;

    const recentPosts = db
      .prepare(
        `
        SELECT id, brew_method, ratio, temp_c, caption_vi, caption_en, image_url, product_slug, product_name_vi, hearts_count, created_at
        FROM community_brew_posts
        WHERE user_id = ?
        ORDER BY id DESC
        LIMIT 6
      `
      )
      .all(targetId);

    const recentReviews = db
      .prepare(
        `
        SELECT r.id, r.rating, r.comment, r.photo_url, r.brew_method, r.verified_purchase, r.created_at,
               p.slug as product_slug, p.name_vi as product_name_vi, p.name_en as product_name_en
        FROM product_reviews r
        JOIN products p ON p.id = r.product_id
        WHERE r.user_id = ?
        ORDER BY r.id DESC
        LIMIT 6
      `
      )
      .all(targetId);

    const postsCount = (
      db.prepare('SELECT COUNT(*) as c FROM community_brew_posts WHERE user_id = ?').get(targetId) as { c: number }
    ).c;
    const likesReceived = (
      db
        .prepare('SELECT COALESCE(SUM(hearts_count), 0) as s FROM community_brew_posts WHERE user_id = ?')
        .get(targetId) as { s: number }
    ).s;
    const answersCount = (
      db.prepare('SELECT COUNT(*) as c FROM community_qa_answers WHERE user_id = ?').get(targetId) as { c: number }
    ).c;
    const reviewsCount = (
      db.prepare('SELECT COUNT(*) as c FROM product_reviews WHERE user_id = ?').get(targetId) as { c: number }
    ).c;

    res.json({
      member: {
        id: member.id,
        fullName: member.full_name,
        memberCode: member.member_code,
        tier: member.tier || 'ROAR Member',
        role: member.role,
        avatarUrl: member.avatar_url || '',
        bio: member.bio || '',
        city: member.city || 'Việt Nam',
        joinedAt: member.created_at,
        followersCount,
        followingCount,
        isFollowing,
        isSelf: viewerId === targetId,
        stats: {
          postsCount,
          likesReceived,
          answersCount,
          reviewsCount,
          communityScore: postsCount * 25 + likesReceived * 5 + answersCount * 15 + reviewsCount * 20 + followersCount * 10,
        },
        recentPosts,
        recentReviews,
      },
    });
  });

  app.post('/api/community/members/:id/follow', requireAuth, (req: CommunityRequest, res) => {
    const targetId = Number(req.params.id);
    const followerId = req.authUser!.userId;
    if (!Number.isInteger(targetId) || targetId <= 0) {
      res.status(400).json({ error: 'Invalid member ID' });
      return;
    }
    if (targetId === followerId) {
      res.status(400).json({ error: 'Bạn không thể tự theo dõi chính mình.' });
      return;
    }
    const target = db.prepare('SELECT id, full_name FROM users WHERE id = ?').get(targetId) as any;
    if (!target) {
      res.status(404).json({ error: 'Member not found' });
      return;
    }

    const existing = db
      .prepare('SELECT id FROM community_follows WHERE follower_id = ? AND following_id = ?')
      .get(followerId, targetId);

    let following = false;
    if (existing) {
      db.prepare('DELETE FROM community_follows WHERE follower_id = ? AND following_id = ?').run(followerId, targetId);
      following = false;
    } else {
      db.prepare('INSERT INTO community_follows (follower_id, following_id) VALUES (?, ?)').run(followerId, targetId);
      following = true;
      const follower = db.prepare('SELECT full_name FROM users WHERE id = ?').get(followerId) as any;
      createUserNotification(targetId, {
        titleVi: `${follower?.full_name || 'Thành viên ROAR'} đã bắt đầu theo dõi bạn`,
        titleEn: `${follower?.full_name || 'A ROAR member'} started following you`,
        messageVi: 'Chia sẻ thêm công thức pha chế để truyền cảm hứng cho những người theo dõi bạn nhé!',
        messageEn: 'Share more brewing recipes to inspire your followers!',
        category: 'event',
        linkUrl: '/community',
      });
    }

    const followersCount = (
      db.prepare('SELECT COUNT(*) as c FROM community_follows WHERE following_id = ?').get(targetId) as { c: number }
    ).c;

    scheduleSnapshotSync(db);
    res.json({ ok: true, following, followersCount });
  });

  app.get('/api/community/leaderboard', (req: CommunityRequest, res) => {
    const viewerId = req.authUser?.userId || 0;
    const followingSet = new Set<number>();
    if (viewerId > 0) {
      const fRows = db
        .prepare('SELECT following_id FROM community_follows WHERE follower_id = ?')
        .all(viewerId) as Array<{ following_id: number }>;
      for (const r of fRows) followingSet.add(r.following_id);
    }

    const users = db
      .prepare(
        `
        SELECT
          u.id, u.full_name, u.member_code, u.tier, u.role, u.avatar_url, u.city,
          (SELECT COUNT(*) FROM community_brew_posts p WHERE p.user_id = u.id) as posts_count,
          (SELECT COALESCE(SUM(hearts_count), 0) FROM community_brew_posts p WHERE p.user_id = u.id) as likes_received,
          (SELECT COUNT(*) FROM community_qa_answers a WHERE a.user_id = u.id) as answers_count,
          (SELECT COUNT(*) FROM product_reviews r WHERE r.user_id = u.id) as reviews_count,
          (SELECT COUNT(*) FROM community_follows f WHERE f.following_id = u.id) as followers_count
        FROM users u
        ORDER BY (
          (SELECT COUNT(*) FROM community_brew_posts p WHERE p.user_id = u.id) * 25 +
          (SELECT COALESCE(SUM(hearts_count), 0) FROM community_brew_posts p WHERE p.user_id = u.id) * 5 +
          (SELECT COUNT(*) FROM community_qa_answers a WHERE a.user_id = u.id) * 15 +
          (SELECT COUNT(*) FROM product_reviews r WHERE r.user_id = u.id) * 20 +
          (SELECT COUNT(*) FROM community_follows f WHERE f.following_id = u.id) * 10
        ) DESC, u.id ASC
        LIMIT 20
      `
      )
      .all() as any[];

    const members = users.map((u, idx) => ({
      rank: idx + 1,
      id: u.id,
      fullName: u.full_name,
      memberCode: u.member_code,
      tier: u.tier || 'ROAR Member',
      role: u.role,
      avatarUrl: u.avatar_url || '',
      city: u.city || 'Việt Nam',
      postsCount: Number(u.posts_count || 0),
      likesReceived: Number(u.likes_received || 0),
      answersCount: Number(u.answers_count || 0),
      reviewsCount: Number(u.reviews_count || 0),
      followersCount: Number(u.followers_count || 0),
      score:
        Number(u.posts_count || 0) * 25 +
        Number(u.likes_received || 0) * 5 +
        Number(u.answers_count || 0) * 15 +
        Number(u.reviews_count || 0) * 20 +
        Number(u.followers_count || 0) * 10,
      isFollowing: followingSet.has(u.id),
      isSelf: viewerId === u.id,
    }));

    res.json({ members });
  });

  // ---------- 5. ROAR EVENTS & CUPPING WORKSHOPS RSVP WITH QR TICKET ----------
  app.get('/api/community/events', (req: CommunityRequest, res) => {
    const userId = req.authUser?.userId || 0;
    const events = db
      .prepare('SELECT * FROM community_events WHERE status = ? ORDER BY event_date ASC, id ASC')
      .all('open') as any[];

    const myRsvps = new Map<number, any>();
    if (userId > 0) {
      const rRows = db
        .prepare('SELECT event_id, ticket_code, attendee_name, note, created_at FROM community_event_rsvps WHERE user_id = ?')
        .all(userId) as any[];
      for (const r of rRows) myRsvps.set(r.event_id, r);
    }

    const enriched = events.map((e) => {
      const rsvpCount = (
        db.prepare('SELECT COUNT(*) as c FROM community_event_rsvps WHERE event_id = ?').get(e.id) as { c: number }
      ).c;
      const attendees = db
        .prepare(
          `
          SELECT r.user_id, r.attendee_name, COALESCE(u.avatar_url, '') as avatar_url
          FROM community_event_rsvps r
          LEFT JOIN users u ON u.id = r.user_id
          WHERE r.event_id = ?
          ORDER BY r.id DESC
          LIMIT 6
        `
        )
        .all(e.id);
      const mine = myRsvps.get(e.id) || null;
      return {
        id: e.id,
        slug: e.slug,
        titleVi: e.title_vi,
        titleEn: e.title_en,
        summaryVi: e.summary_vi,
        summaryEn: e.summary_en,
        eventType: e.event_type,
        eventDate: e.event_date,
        eventTime: e.event_time,
        locationVi: e.location_vi,
        locationEn: e.location_en,
        hostName: e.host_name,
        imageUrl: e.image_url,
        capacity: Number(e.capacity || 30),
        rsvpCount,
        spotsLeft: Math.max(0, Number(e.capacity || 30) - rsvpCount),
        pointsReward: Number(e.points_reward || 25),
        arenaLink: e.arena_link || '',
        myTicket: mine
          ? {
              ticketCode: mine.ticket_code,
              attendeeName: mine.attendee_name,
              note: mine.note,
              createdAt: mine.created_at,
            }
          : null,
        attendees,
      };
    });

    res.json({ events: enriched });
  });

  app.post('/api/community/events/:id/rsvp', requireAuth, (req: CommunityRequest, res) => {
    const eventId = Number(req.params.id);
    const userId = req.authUser!.userId;
    if (!Number.isInteger(eventId) || eventId <= 0) {
      res.status(400).json({ error: 'Invalid event ID' });
      return;
    }

    const evt = db.prepare('SELECT * FROM community_events WHERE id = ? AND status = ?').get(eventId, 'open') as any;
    if (!evt) {
      res.status(404).json({ error: 'Sự kiện không tồn tại hoặc đã đóng đăng ký.' });
      return;
    }

    const existing = db
      .prepare('SELECT ticket_code, attendee_name, note, created_at FROM community_event_rsvps WHERE event_id = ? AND user_id = ?')
      .get(eventId, userId) as any;
    if (existing) {
      res.json({
        ok: true,
        alreadyRegistered: true,
        ticket: {
          ticketCode: existing.ticket_code,
          attendeeName: existing.attendee_name,
          note: existing.note,
          createdAt: existing.created_at,
        },
        pointsAwarded: 0,
      });
      return;
    }

    const rsvpCount = (
      db.prepare('SELECT COUNT(*) as c FROM community_event_rsvps WHERE event_id = ?').get(eventId) as { c: number }
    ).c;
    if (rsvpCount >= Number(evt.capacity || 30)) {
      res.status(409).json({ error: 'Sự kiện đã đủ số lượng chỗ ngồi.' });
      return;
    }

    const userRow = db.prepare('SELECT full_name FROM users WHERE id = ?').get(userId) as any;
    const attendeeName = String(req.body?.attendeeName || userRow?.full_name || 'ROAR Member').trim().slice(0, 80);
    const note = String(req.body?.note || '').trim().slice(0, 240);
    const ticketCode = `ROAR-EVT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    db.prepare(
      `INSERT INTO community_event_rsvps (event_id, user_id, attendee_name, ticket_code, note) VALUES (?, ?, ?, ?, ?)`
    ).run(eventId, userId, attendeeName, ticketCode, note);

    const pointsAwarded = Number(evt.points_reward || 25);
    const alreadyRewarded = db
      .prepare('SELECT id FROM points_ledger WHERE user_id = ? AND description_en LIKE ? LIMIT 1')
      .get(userId, `ROAR Event RSVP (${evt.slug})%`);
    let granted = 0;
    if (!alreadyRewarded && pointsAwarded > 0) {
      granted = pointsAwarded;
      db.prepare(
        `INSERT INTO points_ledger (user_id, entry_type, points, description_vi, description_en) VALUES (?, 'earn_available', ?, ?, ?)`
      ).run(
        userId,
        granted,
        `Thưởng +${granted} điểm đăng ký sự kiện ${evt.title_vi}`,
        `ROAR Event RSVP (${evt.slug}) +${granted} pts`
      );
    }

    createUserNotification(userId, {
      titleVi: `Vé QR Sự Kiện ROAR đã sẵn sàng (${ticketCode})`,
      titleEn: `Your ROAR Event QR Ticket is ready (${ticketCode})`,
      messageVi: `Bạn đã giữ chỗ thành công cho "${evt.title_vi}" ngày ${evt.event_date} (${evt.event_time}).`,
      messageEn: `Your seat is confirmed for "${evt.title_en}" on ${evt.event_date} (${evt.event_time}).`,
      category: 'event',
      linkUrl: '/su-kien-roar',
    });

    scheduleSnapshotSync(db);
    res.status(201).json({
      ok: true,
      ticket: {
        ticketCode,
        attendeeName,
        note,
        createdAt: new Date().toISOString(),
      },
      pointsAwarded: granted,
    });
  });

  app.delete('/api/community/events/:id/rsvp', requireAuth, (req: CommunityRequest, res) => {
    const eventId = Number(req.params.id);
    const userId = req.authUser!.userId;
    if (!Number.isInteger(eventId) || eventId <= 0) {
      res.status(400).json({ error: 'Invalid event ID' });
      return;
    }
    db.prepare('DELETE FROM community_event_rsvps WHERE event_id = ? AND user_id = ?').run(eventId, userId);
    scheduleSnapshotSync(db);
    res.json({ ok: true });
  });

  // ---------- 6. VERIFIED PHOTO REVIEW WALL ----------
  app.get('/api/community/photo-reviews', (req, res) => {
    const limit = Math.max(1, Math.min(48, Number(req.query.limit || 24)));
    const rows = db
      .prepare(
        `
        SELECT
          r.id, r.product_id, r.user_id, r.author_name, r.rating, r.comment,
          r.verified_purchase, r.photo_url, r.brew_method,
          r.score_body, r.score_acidity, r.score_aroma, r.score_sweetness, r.created_at,
          COALESCE(u.avatar_url, '') as author_avatar_url,
          COALESCE(u.tier, 'ROAR Member') as author_tier,
          p.slug as product_slug, p.sku as product_sku, p.name_vi as product_name_vi, p.name_en as product_name_en,
          p.price_vnd as product_price_vnd, p.price_usd as product_price_usd,
          p.image_key as product_image_key, p.category as product_category, p.variants_json as product_variants_json
        FROM product_reviews r
        JOIN products p ON p.id = r.product_id
        LEFT JOIN users u ON u.id = r.user_id
        ORDER BY (CASE WHEN r.photo_url IS NOT NULL AND r.photo_url != '' THEN 1 ELSE 0 END) DESC, r.verified_purchase DESC, r.id DESC
        LIMIT ?
      `
      )
      .all(limit) as any[];

    const reviews = rows.map((r) => {
      let variantLabel = 'Tiêu chuẩn';
      let priceVnd = Number(r.product_price_vnd || 0);
      let priceUsd = Number(r.product_price_usd || 0);
      try {
        const arr = JSON.parse(r.product_variants_json || '[]');
        if (Array.isArray(arr) && arr.length > 0) {
          variantLabel = String(arr[0].label || variantLabel);
          priceVnd = Number(arr[0].priceVnd || priceVnd);
          priceUsd = Number(arr[0].priceUsd || priceUsd);
        }
      } catch {
        // ignore
      }
      return {
        id: r.id,
        userId: r.user_id,
        authorName: r.author_name,
        authorAvatarUrl: r.author_avatar_url || '',
        authorTier: r.author_tier || 'ROAR Member',
        rating: Number(r.rating || 5),
        comment: r.comment,
        verifiedPurchase: Boolean(r.verified_purchase),
        photoUrl: r.photo_url || '',
        brewMethod: r.brew_method || '',
        scores: {
          body: Number(r.score_body || 4),
          acidity: Number(r.score_acidity || 3),
          aroma: Number(r.score_aroma || 5),
          sweetness: Number(r.score_sweetness || 4),
        },
        createdAt: r.created_at,
        product: {
          productId: r.product_id,
          slug: r.product_slug,
          sku: r.product_sku || '',
          nameVi: r.product_name_vi,
          nameEn: r.product_name_en || r.product_name_vi,
          variantLabel,
          priceVnd,
          priceUsd,
          imageKey: r.product_image_key || '',
          category: r.product_category || 'roasted',
        },
      };
    });

    res.json({ reviews });
  });

  // ---------- 7. LIVE COMMUNITY PULSE ----------
  app.get('/api/community/pulse', (_req, res) => {
    const totalPosts = (db.prepare('SELECT COUNT(*) as c FROM community_brew_posts').get() as { c: number }).c;
    const totalQa = (db.prepare('SELECT COUNT(*) as c FROM community_qa_questions').get() as { c: number }).c;
    const totalEvents = (
      db.prepare("SELECT COUNT(*) as c FROM community_events WHERE status = 'open'").get() as { c: number }
    ).c;
    const totalRsvps = (db.prepare('SELECT COUNT(*) as c FROM community_event_rsvps').get() as { c: number }).c;
    const activeArenas = (
      db
        .prepare("SELECT COUNT(*) as c FROM cafe_arena_rooms WHERE status = 'active' AND ends_at > datetime('now')")
        .get() as { c: number }
    ).c;
    const totalReviews = (db.prepare('SELECT COUNT(*) as c FROM product_reviews').get() as { c: number }).c;

    const latestPosts = db
      .prepare('SELECT id, author_name, brew_method, product_name_vi, created_at FROM community_brew_posts ORDER BY id DESC LIMIT 4')
      .all() as any[];
    const latestQa = db
      .prepare('SELECT id, author_name, question, created_at FROM community_qa_questions ORDER BY id DESC LIMIT 3')
      .all() as any[];
    const latestRsvps = db
      .prepare(
        `
        SELECT r.id, r.attendee_name, e.title_vi, r.created_at
        FROM community_event_rsvps r
        JOIN community_events e ON e.id = r.event_id
        ORDER BY r.id DESC
        LIMIT 3
      `
      )
      .all() as any[];

    const items: Array<{ id: string; type: string; textVi: string; textEn: string; link: string; createdAt: string }> = [
      ...latestPosts.map((p) => ({
        id: `post-${p.id}`,
        type: 'post',
        textVi: `${p.author_name} vừa khoe ly ${p.brew_method}${p.product_name_vi ? ` · ${p.product_name_vi}` : ''}`,
        textEn: `${p.author_name} shared a ${p.brew_method} recipe`,
        link: '/community',
        createdAt: p.created_at,
      })),
      ...latestQa.map((q) => ({
        id: `qa-${q.id}`,
        type: 'qa',
        textVi: `${q.author_name} hỏi chuyên gia rang: "${String(q.question || '').slice(0, 52)}..."`,
        textEn: `${q.author_name} asked ROAR Roaster: "${String(q.question || '').slice(0, 52)}..."`,
        link: '/hoi-dap-roaster',
        createdAt: q.created_at,
      })),
      ...latestRsvps.map((r) => ({
        id: `rsvp-${r.id}`,
        type: 'event',
        textVi: `${r.attendee_name} vừa giữ vé QR sự kiện "${r.title_vi}"`,
        textEn: `${r.attendee_name} reserved a QR ticket for "${r.title_vi}"`,
        link: '/su-kien-roar',
        createdAt: r.created_at,
      })),
    ].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

    res.json({
      stats: {
        totalPosts,
        totalQa,
        totalEvents,
        totalRsvps,
        activeArenas,
        totalReviews,
      },
      items: items.slice(0, 8),
    });
  });
}
