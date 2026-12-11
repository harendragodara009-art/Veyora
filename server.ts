import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ImageTask, ThinkingLevel } from '@google/genai';
import { z } from 'zod';
import { cosineSimilarity } from './src/utils/similarity.ts';
import { resolveServerFirebaseProjectId } from './server/firebaseAdmin.ts';
import { verifyFirebaseToken } from './server/middleware/verifyFirebaseToken.ts';
import { requireAdminPanelAccess } from './server/middleware/requireAdmin.ts';
import { adminRouter } from './server/routes/admin.ts';
import { configRouter } from './server/routes/config.ts';
import { adminCatalogueRouter, publicCatalogueRouter } from './server/routes/catalogue.ts';
import {
  adminOrdersRouter,
  checkoutRouter,
  customerOrdersRouter,
  paymentPublicRouter,
} from './server/routes/commerce.ts';
import {
  adminInventoryRouter,
  publicInventoryRouter,
} from './server/routes/inventory.ts';
import { adminFulfilmentRouter } from './server/routes/fulfilment.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT ?? 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getStandardAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Attach a valid key in Settings > Secrets to use server-side Gemini capabilities.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getImageBetaAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Select a billing-enabled API key in Settings > Secrets to use Nano Banana 3 capabilities.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      apiVersion: 'v1beta',
      timeout: 300_000,
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message:
        'Access denied by Gemini API. Please check or select a valid billing-enabled API key in Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message:
        'Gemini API quota exceeded or paid-tier billing required for this model. Select a billing-enabled API key in Settings > Secrets.',
    };
  }
  if (lower.includes('not configured')) {
    return { status: 503, message: 'Server AI integration is not configured.' };
  }
  return { status: 500, message: 'An unexpected server error occurred.' };
}

interface TaxonomyEntry {
  id: string;
  title: string;
  kind: 'Category Pillar' | 'Storefront Route' | 'CMS Module';
  route: string;
  description: string;
  keywords: string;
}

const VEYORA_SEARCH_CORPUS: TaxonomyEntry[] = [
  {
    id: 'pillar-fashion',
    title: 'Fashion & Tailoring',
    kind: 'Category Pillar',
    route: '/category/fashion',
    description:
      'Initial launch pillar: contemporary Indian silhouettes, handloom linen, khadi silk, structured outerwear, menswear, womenswear, and leather footwear.',
    keywords: 'apparel clothing linen silk tailoring kurta outerwear garments wardrobe fashion',
  },
  {
    id: 'pillar-home-kitchen',
    title: 'Home & Kitchen',
    kind: 'Category Pillar',
    route: '/category/home-kitchen',
    description:
      'Expansion Wave 01: stoneware ceramics, brushed champagne brass serveware, table linens, bedding, ambient lighting, and durable kitchen craft.',
    keywords: 'homeware ceramics pottery kitchenware dining tableware bedding lamps brass decor interior',
  },
  {
    id: 'pillar-beauty-lifestyle',
    title: 'Beauty, Lifestyle & Electronics',
    kind: 'Category Pillar',
    route: '/category/beauty-lifestyle-electronics',
    description:
      'Expansion Wave 02: botanical skincare, apothecary fragrance, stationery, travel goods, and minimalist personal audio electronics.',
    keywords: 'skincare perfume cosmetics journal desk travel luggage headphones speakers electronics',
  },
  {
    id: 'route-shop',
    title: 'Shop Directory Shell',
    kind: 'Storefront Route',
    route: '/shop',
    description:
      'Multi-category catalogue layout prepared for faceted filtering, GST-inclusive INR pricing, and responsive editorial grids.',
    keywords: 'catalog browse all products filter sort grid shopping',
  },
  {
    id: 'route-checkout',
    title: 'Checkout & Indian Payments Architecture',
    kind: 'Storefront Route',
    route: '/checkout',
    description:
      'Prepared boundary for Indian pincode validation, Razorpay UPI/card/netbanking capture, and configurable Cash on Delivery.',
    keywords: 'payment razorpay upi card cod pincode address delivery order checkout',
  },
  {
    id: 'route-track',
    title: 'Tokenized Order Tracking',
    kind: 'Storefront Route',
    route: '/track/sample-order-token',
    description:
      'Privacy-safe shipment milestone tracking shell prepared for Indian courier webhooks and AWB dispatch status.',
    keywords: 'track parcel shipment courier awb delivery status logistics',
  },
  {
    id: 'cms-media',
    title: 'Media & Editable Layer Studio',
    kind: 'CMS Module',
    route: '/admin/media',
    description:
      'Brand visual studio supporting high-resolution image generation, editable layered SVG graphics, and future Cloudinary delivery.',
    keywords: 'media images banner svg vector layers studio cloudinary branding',
  },
  {
    id: 'cms-settings',
    title: 'Centralized Storefront Settings & CMS Config',
    kind: 'CMS Module',
    route: '/admin/settings',
    description:
      'Zod-validated configuration for brand identity, design tokens, homepage section ordering, policies, and SEO metadata.',
    keywords: 'settings theme colors typography navigation seo policies configuration cms admin',
  },
];

let cachedCorpusEmbeddings: Array<{ entry: TaxonomyEntry; vector: number[] }> | null = null;

const thinkRequestSchema = z.object({
  prompt: z.string().trim().min(5, 'Enter an architectural question of at least 5 characters.').max(4000),
  contextSummary: z.string().max(4000).optional(),
});

const generateImageRequestSchema = z.object({
  prompt: z.string().trim().min(5, 'Describe the visual asset you want to generate.').max(2000),
  imageSize: z.enum(['1K', '2K', '4K']).default('1K'),
  aspectRatio: z.enum(['1:1', '3:4', '4:3', '16:9']).default('4:3'),
});

const generateLayersRequestSchema = z.object({
  prompt: z.string().trim().min(5, 'Describe the layered SVG graphic to generate.').max(2000),
  aspectRatio: z.enum(['1:1', '4:3', '16:9']).default('16:9'),
});

const embedMatchRequestSchema = z.object({
  query: z.string().trim().max(1000).optional(),
  imageBase64: z.string().max(10_000_000).optional(),
  imageMimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']).optional(),
});

const researchStartSchema = z.object({
  prompt: z.string().trim().min(8, 'Enter a retail or market research brief of at least 8 characters.').max(3000),
});

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      platform: 'VEYORA',
      phase: '07',
      firebaseConfigured: Boolean(resolveServerFirebaseProjectId()),
      aiConfigured: Boolean(
        process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY',
      ),
    });
  });

  app.use('/api/admin/catalogue', adminCatalogueRouter);
  app.use('/api/admin/inventory', adminInventoryRouter);
  app.use('/api/admin/fulfilment', adminFulfilmentRouter);
  app.use('/api/admin/orders', adminOrdersRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/config', configRouter);
  app.use('/api/catalogue', publicCatalogueRouter);
  app.use('/api/inventory', publicInventoryRouter);
  app.use('/api/payments', paymentPublicRouter);
  app.use('/api/checkout', checkoutRouter);
  app.use('/api/orders', customerOrdersRouter);

  /**
   * 1. High-Thinking Architecture Advisor (gemini-4-carbon, ThinkingLevel.HIGH, no maxOutputTokens)
   */
  app.post('/api/ai/think', verifyFirebaseToken, requireAdminPanelAccess, async (req: Request, res: Response) => {
    const parsed = thinkRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid request payload.' });
      return;
    }

    try {
      const ai = getStandardAiClient();
      const contents = parsed.data.contextSummary
        ? `Current VEYORA Phase 01 Architecture Context:\n${parsed.data.contextSummary}\n\nArchitect Query:\n${parsed.data.prompt}`
        : parsed.data.prompt;

      const response = await ai.models.generateContent({
        model: 'gemini-4-carbon',
        contents,
        config: {
          systemInstruction:
            'You are a principal full-stack e-commerce architect advising on VEYORA, a premium Indian multi-category online retail platform (React, TypeScript, Vite, Express, Tailwind CSS, Zod, future Firebase/Firestore, Cloudinary, Razorpay, Indian couriers). Provide clear, concise, actionable technical guidance structured with headings and bullet points.',
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.HIGH,
          },
        },
      });

      res.json({
        model: 'gemini-4-carbon',
        thinkingLevel: 'HIGH',
        answer: response.text ?? '',
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  /**
   * 2. High-Quality Image Generation (gemini-nano-banana-3 with 1K / 2K / 4K resolution)
   */
  app.post('/api/ai/generate-image', verifyFirebaseToken, requireAdminPanelAccess, async (req: Request, res: Response) => {
    const parsed = generateImageRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid image parameters.' });
      return;
    }

    try {
      const ai = getStandardAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-nano-banana-3',
        contents: {
          parts: [{ text: parsed.data.prompt }],
        },
        config: {
          imageConfig: {
            aspectRatio: parsed.data.aspectRatio,
            imageSize: parsed.data.imageSize,
          },
        },
      });

      let imageDataUrl: string | null = null;
      let caption = '';

      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if (part.thought) continue;
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType ?? 'image/png';
          imageDataUrl = `data:${mime};base64,${part.inlineData.data}`;
        } else if (part.text) {
          caption += part.text;
        }
      }

      if (!imageDataUrl) {
        res.status(502).json({ error: 'Model returned no image output for this prompt.' });
        return;
      }

      res.json({
        model: 'gemini-nano-banana-3',
        imageSize: parsed.data.imageSize,
        aspectRatio: parsed.data.aspectRatio,
        imageDataUrl,
        caption: caption.trim(),
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  /**
   * 3. Editable Layered SVG Generation (gemini-nano-banana-3 via v1beta ImageTask.SVG_LAYERING)
   */
  app.post('/api/ai/generate-layers', verifyFirebaseToken, requireAdminPanelAccess, async (req: Request, res: Response) => {
    const parsed = generateLayersRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid layer prompt.' });
      return;
    }

    try {
      const imageBetaAi = getImageBetaAiClient();
      const response = await imageBetaAi.models.generateContent({
        model: 'gemini-nano-banana-3',
        contents: {
          parts: [
            {
              text: `${parsed.data.prompt}\nOrganize the graphic into clean, clearly named <g id="..."> layers and editable <text> elements using VEYORA's palette (#172B3A Deep Navy, #F6F4EF Warm Ivory, #B89563 Champagne, #263D32 Forest Green).`,
            },
          ],
        },
        config: {
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.HIGH,
          },
          imageConfig: {
            task: ImageTask.SVG_LAYERING,
            aspectRatio: parsed.data.aspectRatio,
          },
        },
      });

      let svgMarkup: string | null = null;
      let previewDataUrl: string | null = null;

      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if (part.thought) continue;
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType ?? '';
          if (mime === 'image/svg+xml') {
            svgMarkup = Buffer.from(part.inlineData.data, 'base64').toString('utf-8');
          } else if (mime.startsWith('image/')) {
            previewDataUrl = `data:${mime};base64,${part.inlineData.data}`;
          }
        }
      }

      if (!svgMarkup) {
        res.status(502).json({
          error: 'No layered SVG output was returned by the model. Try a more explicit vector layout prompt.',
        });
        return;
      }

      res.json({
        model: 'gemini-nano-banana-3',
        svgMarkup,
        previewDataUrl,
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  /**
   * 4. Semantic & Multimodal Search Matching (gemini-embedding-2 + server-side cosine similarity)
   */
  app.post('/api/ai/embed-match', async (req: Request, res: Response) => {
    const parsed = embedMatchRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid search payload.' });
      return;
    }

    const { query, imageBase64, imageMimeType } = parsed.data;
    if (!query && !imageBase64) {
      res.status(400).json({ error: 'Provide a search query or upload a reference image.' });
      return;
    }

    try {
      const ai = getStandardAiClient();

      // Embed and cache VEYORA's Phase 01 taxonomy & architecture corpus lazily
      if (!cachedCorpusEmbeddings) {
        const embeddedEntries = await Promise.all(
          VEYORA_SEARCH_CORPUS.map(async (entry) => {
            const text = `${entry.title} (${entry.kind}): ${entry.description} Keywords: ${entry.keywords}`;
            const resEmbed = await ai.models.embedContent({
              model: 'gemini-embedding-2',
              contents: text,
            });
            const values = resEmbed.embeddings?.[0]?.values ?? [];
            if (values.length === 0) {
              throw new Error(`Empty embedding returned for corpus entry ${entry.id}.`);
            }
            return { entry, vector: values };
          }),
        );
        cachedCorpusEmbeddings = embeddedEntries;
      }

      // Build multimodal query contents (gemini-embedding-2 natively fuses text + image parts)
      const queryParts: Array<
        string | { inlineData: { data: string; mimeType: string } }
      > = [];
      if (query) {
        queryParts.push(query);
      }
      if (imageBase64 && imageMimeType) {
        queryParts.push({
          inlineData: {
            data: imageBase64,
            mimeType: imageMimeType,
          },
        });
      }

      const queryEmbeddingRes = await ai.models.embedContent({
        model: 'gemini-embedding-2',
        contents: queryParts.length === 1 ? queryParts[0] : queryParts,
      });

      const combinedQueryVector = queryEmbeddingRes.embeddings?.[0]?.values ?? [];
      if (combinedQueryVector.length === 0) {
        throw new Error('Failed to generate query embedding.');
      }

      const matches = cachedCorpusEmbeddings
        .map(({ entry, vector }) => ({
          ...entry,
          similarity: Number(cosineSimilarity(combinedQueryVector, vector).toFixed(4)),
        }))
        .sort((a, b) => b.similarity - a.similarity);

      res.json({
        model: 'gemini-embedding-2',
        modalities: [
          ...(query ? ['text'] : []),
          ...(imageBase64 ? ['image'] : []),
        ],
        matches,
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  /**
   * 5. Autonomous Deep Research (deep-research-preview-04-2026 via Interactions API)
   */
  app.post('/api/ai/research', verifyFirebaseToken, requireAdminPanelAccess, async (req: Request, res: Response) => {
    const parsed = researchStartSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid research brief.' });
      return;
    }

    try {
      const ai = getStandardAiClient();
      const interaction = await ai.interactions.create({
        agent: 'deep-research-preview-04-2026',
        input: parsed.data.prompt,
        agent_config: {
          type: 'deep-research',
          thinking_summaries: 'auto',
        },
        background: true,
      });

      res.json({
        interactionId: interaction.id,
        status: interaction.status ?? 'in_progress',
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.get('/api/ai/research/:id', verifyFirebaseToken, requireAdminPanelAccess, async (req: Request, res: Response) => {
    const id = req.params.id;
    if (!id || id.length > 200) {
      res.status(400).json({ error: 'Invalid interaction identifier.' });
      return;
    }

    try {
      const ai = getStandardAiClient();
      const result = await ai.interactions.get(id);

      let reportText = '';
      const thoughts: string[] = [];
      const searches: string[] = [];
      const citations: Array<{ title: string; url: string }> = [];
      const seenUrls = new Set<string>();

      const steps = Array.isArray((result as { steps?: unknown[] }).steps)
        ? ((result as { steps: Array<Record<string, unknown>> }).steps)
        : [];

      for (const step of steps) {
        if (step.type === 'model_output' && Array.isArray(step.content)) {
          for (const contentPart of step.content as Array<Record<string, unknown>>) {
            if (contentPart.type === 'text' && typeof contentPart.text === 'string') {
              reportText += contentPart.text;
            }
          }
        } else if (step.type === 'thought' && Array.isArray(step.summary)) {
          const thoughtLine = (step.summary as Array<Record<string, unknown>>)
            .map((part) => (typeof part.text === 'string' ? part.text : ''))
            .join('')
            .trim();
          if (thoughtLine) {
            thoughts.push(thoughtLine);
          }
        } else if (step.type === 'google_search_call') {
          const args = step.arguments as Record<string, unknown> | undefined;
          const queries = Array.isArray(args?.queries) ? args.queries : [];
          for (const q of queries) {
            if (typeof q === 'string') searches.push(q);
          }
        } else if (step.type === 'google_search_result' && Array.isArray(step.result)) {
          for (const item of step.result as Array<Record<string, unknown>>) {
            const url = typeof item.url === 'string' ? item.url : '';
            const title = typeof item.title === 'string' ? item.title : url;
            if (url && !seenUrls.has(url)) {
              seenUrls.add(url);
              citations.push({ title, url });
            }
          }
        }
      }

      res.json({
        interactionId: result.id,
        status: result.status,
        reportText,
        thoughts,
        searches,
        citations,
        error: (result as { error?: unknown }).error ?? null,
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VEYORA Phase 07 server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start VEYORA server:', err);
  process.exit(1);
});
