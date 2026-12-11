import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { initializeApp, getApps, getApp, type App as FirebaseAdminApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface FirebaseAppletConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseConfig(): FirebaseAppletConfig {
  const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (!fs.existsSync(configPath)) {
    return {};
  }
  try {
    return JSON.parse(fs.readFileSync(configPath, 'utf-8')) as FirebaseAppletConfig;
  } catch {
    return {};
  }
}

const firebaseConfig = loadFirebaseConfig();
let adminApp: FirebaseAdminApp | null = null;
if (firebaseConfig.projectId && firebaseConfig.projectId !== 'remixed-project-id') {
  adminApp = getApps().length
    ? getApp()
    : initializeApp({ projectId: firebaseConfig.projectId });
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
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

interface AuthedRequest extends Request {
  authUid?: string;
  authEmail?: string;
  emailVerified?: boolean;
}

// Sliding-window in-memory rate limiter
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const key = `${req.ip || 'unknown'}:${req.path}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (bucket.count >= maxRequests) {
      res.status(429).json({
        error: 'Too many requests. Please wait a moment before retrying.',
      });
      return;
    }
    bucket.count += 1;
    next();
  };
}

// Idempotency key cache (10-minute TTL)
const processedIdempotencyKeys = new Map<string, { referenceNumber: string; expiresAt: number }>();

function claimIdempotencyKey(uid: string, key: string, referenceNumber: string): boolean {
  const now = Date.now();
  for (const [k, v] of processedIdempotencyKeys.entries()) {
    if (v.expiresAt < now) processedIdempotencyKeys.delete(k);
  }
  const composite = `${uid}:${key}`;
  if (processedIdempotencyKeys.has(composite)) {
    return false;
  }
  processedIdempotencyKeys.set(composite, {
    referenceNumber,
    expiresAt: now + 10 * 60 * 1000,
  });
  return true;
}

async function requireFirebaseAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication token is required.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token || !adminApp) {
    res.status(401).json({ error: 'Firebase authentication is not initialized.' });
    return;
  }
  try {
    const decoded = await getAdminAuth(adminApp).verifyIdToken(token);
    if (!decoded.email_verified) {
      res.status(403).json({ error: 'Please verify your email address before performing financial actions.' });
      return;
    }
    req.authUid = decoded.uid;
    req.authEmail = decoded.email || '';
    req.emailVerified = Boolean(decoded.email_verified);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication session. Please sign in again.' });
  }
}

function sanitizeText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function generateReference(prefix: string): string {
  const randomPart = crypto.randomBytes(4).toString('hex').toUpperCase();
  const tsPart = Date.now().toString(36).toUpperCase().slice(-5);
  return `${prefix}-${tsPart}-${randomPart}`;
}

async function createAppServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'nexabank-api', timestamp: new Date().toISOString() });
  });

  // Public contact message validation endpoint
  app.post('/api/contact', rateLimit(10, 60_000), (req: Request, res: Response) => {
    const name = sanitizeText(req.body?.name, 100);
    const email = sanitizeText(req.body?.email, 150);
    const subject = sanitizeText(req.body?.subject, 150);
    const message = sanitizeText(req.body?.message, 1000);

    if (name.length < 2) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (subject.length < 4 || message.length < 10) {
      res.status(400).json({ error: 'Subject and message must contain complete details.' });
      return;
    }

    res.json({
      ok: true,
      ticketReference: generateReference('NXB-INQ'),
      receivedAt: new Date().toISOString(),
    });
  });

  // Server-side validation & idempotency guard for simulated fund transfers
  app.post(
    '/api/validate/transfer',
    rateLimit(20, 60_000),
    requireFirebaseAuth,
    (req: AuthedRequest, res: Response) => {
      const uid = req.authUid!;
      const sourceAccountId = sanitizeText(req.body?.sourceAccountId, 128);
      const destinationAccountNumber = sanitizeText(req.body?.destinationAccountNumber, 32).toUpperCase();
      const transferType = sanitizeText(req.body?.transferType, 40);
      const description = sanitizeText(req.body?.description, 200);
      const idempotencyKey = sanitizeText(req.body?.idempotencyKey, 128);
      const amountInPaise = Number(req.body?.amountInPaise);

      if (!sourceAccountId || !/^[a-zA-Z0-9_-]+$/.test(sourceAccountId)) {
        res.status(400).json({ error: 'Invalid source account identifier.' });
        return;
      }
      if (!destinationAccountNumber || !/^[A-Z0-9]{8,24}$/.test(destinationAccountNumber)) {
        res.status(400).json({ error: 'Invalid recipient account number format.' });
        return;
      }
      if (!['Own Transfer', 'Internal Transfer', 'Beneficiary Transfer'].includes(transferType)) {
        res.status(400).json({ error: 'Unsupported transfer type.' });
        return;
      }
      if (!Number.isInteger(amountInPaise) || amountInPaise <= 0) {
        res.status(400).json({ error: 'Transfer amount must be greater than ₹0.00.' });
        return;
      }
      if (amountInPaise > 50_000_000) {
        res.status(400).json({ error: 'Simulated single-transfer limit is ₹5,00,000.00.' });
        return;
      }
      if (description.length < 2) {
        res.status(400).json({ error: 'Please include a short transfer remark.' });
        return;
      }
      if (!idempotencyKey || idempotencyKey.length < 6) {
        res.status(400).json({ error: 'Missing idempotency token.' });
        return;
      }

      const referenceNumber = generateReference('NXB-TX');
      const claimed = claimIdempotencyKey(uid, idempotencyKey, referenceNumber);
      if (!claimed) {
        res.status(409).json({
          error: 'Duplicate transfer submission prevented. Please refresh or start a new transfer.',
        });
        return;
      }

      res.json({
        approved: true,
        referenceNumber,
        sanitizedDescription: description,
        validatedAt: new Date().toISOString(),
      });
    }
  );

  // Server-side validation & receipt generation for simulated bill payments
  app.post(
    '/api/validate/bill-payment',
    rateLimit(20, 60_000),
    requireFirebaseAuth,
    (req: AuthedRequest, res: Response) => {
      const uid = req.authUid!;
      const sourceAccountId = sanitizeText(req.body?.sourceAccountId, 128);
      const category = sanitizeText(req.body?.category, 40);
      const billerName = sanitizeText(req.body?.billerName, 100);
      const consumerReference = sanitizeText(req.body?.consumerReference, 50).toUpperCase();
      const idempotencyKey = sanitizeText(req.body?.idempotencyKey, 128);
      const amountInPaise = Number(req.body?.amountInPaise);

      const allowedCategories = [
        'Electricity',
        'Water',
        'Internet',
        'Mobile Recharge',
        'Gas',
        'Broadband',
        'Insurance',
        'Credit Card Bills',
      ];

      if (!sourceAccountId || !/^[a-zA-Z0-9_-]+$/.test(sourceAccountId)) {
        res.status(400).json({ error: 'Invalid payment account selected.' });
        return;
      }
      if (!allowedCategories.includes(category)) {
        res.status(400).json({ error: 'Invalid bill category.' });
        return;
      }
      if (billerName.length < 2) {
        res.status(400).json({ error: 'Please enter a valid biller name.' });
        return;
      }
      if (consumerReference.length < 4 || !/^[A-Z0-9-]+$/.test(consumerReference)) {
        res.status(400).json({ error: 'Consumer reference must be 4–50 alphanumeric characters.' });
        return;
      }
      if (!Number.isInteger(amountInPaise) || amountInPaise <= 0 || amountInPaise > 10_000_000) {
        res.status(400).json({ error: 'Bill payment amount must be between ₹0.01 and ₹1,00,000.00.' });
        return;
      }
      if (!idempotencyKey || idempotencyKey.length < 6) {
        res.status(400).json({ error: 'Missing idempotency token.' });
        return;
      }

      const referenceNumber = generateReference('NXB-TX');
      const receiptNumber = generateReference('NXB-BILL');
      const claimed = claimIdempotencyKey(uid, idempotencyKey, referenceNumber);
      if (!claimed) {
        res.status(409).json({
          error: 'Duplicate bill payment prevented.',
        });
        return;
      }

      res.json({
        approved: true,
        referenceNumber,
        receiptNumber,
        sanitizedBillerName: billerName,
        sanitizedConsumerReference: consumerReference,
        validatedAt: new Date().toISOString(),
      });
    }
  );

  // Server-side validation for beneficiary details
  app.post(
    '/api/validate/beneficiary',
    rateLimit(25, 60_000),
    requireFirebaseAuth,
    (req: AuthedRequest, res: Response) => {
      const beneficiaryName = sanitizeText(req.body?.beneficiaryName, 100);
      const accountNumber = sanitizeText(req.body?.accountNumber, 24).toUpperCase();
      const bankName = sanitizeText(req.body?.bankName, 100);
      const ifscCode = sanitizeText(req.body?.ifscCode, 11).toUpperCase();

      if (beneficiaryName.length < 2) {
        res.status(400).json({ error: 'Beneficiary name must be at least 2 characters.' });
        return;
      }
      if (!/^[A-Z0-9]{8,24}$/.test(accountNumber)) {
        res.status(400).json({ error: 'Account number must be 8–24 alphanumeric characters.' });
        return;
      }
      if (bankName.length < 2) {
        res.status(400).json({ error: 'Bank name is required.' });
        return;
      }
      if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifscCode)) {
        res.status(400).json({ error: 'IFSC code must follow standard 11-character format (e.g., NXBK0001042).' });
        return;
      }

      res.json({
        approved: true,
        beneficiaryName,
        accountNumber,
        bankName,
        ifscCode,
      });
    }
  );

  // Nexa AI Financial Assistant (Gemini API)
  app.post(
    '/api/ai/assistant',
    rateLimit(20, 60_000),
    requireFirebaseAuth,
    async (req: AuthedRequest, res: Response) => {
      try {
        const message = sanitizeText(req.body?.message, 1500);
        if (!message) {
          res.status(400).json({ error: 'Please enter a question for Nexa AI.' });
          return;
        }

        const rawHistory = Array.isArray(req.body?.history) ? req.body.history.slice(-8) : [];
        const contextObj = req.body?.financialContext && typeof req.body.financialContext === 'object'
          ? req.body.financialContext
          : {};

        // Strip any unexpected sensitive keys before sending to LLM
        const sanitizedContext = {
          customerFirstName: sanitizeText(contextObj.customerFirstName, 40),
          currency: 'INR',
          accounts: Array.isArray(contextObj.accounts)
            ? contextObj.accounts.slice(0, 10).map((a: Record<string, unknown>) => ({
                accountType: sanitizeText(a.accountType, 30),
                maskedNumber: sanitizeText(a.maskedNumber, 20),
                balanceINR: Number(a.balanceINR) || 0,
                status: sanitizeText(a.status, 20),
              }))
            : [],
          monthlySummary: {
            incomeINR: Number(contextObj.monthlySummary?.incomeINR) || 0,
            expenseINR: Number(contextObj.monthlySummary?.expenseINR) || 0,
            netSavingsINR: Number(contextObj.monthlySummary?.netSavingsINR) || 0,
          },
          categoryBreakdown: Array.isArray(contextObj.categoryBreakdown)
            ? contextObj.categoryBreakdown.slice(0, 12).map((c: Record<string, unknown>) => ({
                category: sanitizeText(c.category, 40),
                totalINR: Number(c.totalINR) || 0,
              }))
            : [],
          recentTransactions: Array.isArray(contextObj.recentTransactions)
            ? contextObj.recentTransactions.slice(0, 20).map((t: Record<string, unknown>) => ({
                date: sanitizeText(t.date, 30),
                description: sanitizeText(t.description, 120),
                category: sanitizeText(t.category, 40),
                type: sanitizeText(t.type, 30),
                amountINR: Number(t.amountINR) || 0,
                status: sanitizeText(t.status, 20),
              }))
            : [],
        };

        const ai = getGeminiClient();
        const systemInstruction = [
          'You are Nexa AI, the intelligent financial assistant inside NexaBank (a simulated digital banking platform using INR ₹).',
          'Strict Rules:',
          '1. Base all numerical answers strictly on the authenticated customer financial context provided below.',
          '2. Never ask for passwords, OTPs, transaction PINs, CVVs, or full card numbers.',
          '3. Never execute or claim to execute money transfers or bill payments directly—explain how the user can review and confirm them in the Transfer or Bill Payments page.',
          '4. Never present financial projections as guaranteed outcomes, and never provide regulated investment, tax, or credit underwriting advice.',
          '5. Keep answers concise, clear, structured with clean plain prose or short bullet points, and format amounts in Indian Rupees (₹).',
          '',
          `Authenticated Customer Context JSON:\n${JSON.stringify(sanitizedContext)}`,
        ].join('\n');

        const historyTurns = rawHistory
          .filter(
            (item: unknown): item is { role: string; text: string } =>
              Boolean(item && typeof item === 'object' && 'role' in item && 'text' in item)
          )
          .map((item: { role: string; text: string }) => ({
            role: item.role === 'model' ? 'model' : 'user',
            parts: [{ text: sanitizeText(item.text, 1500) }],
          }));

        const chat = ai.chats.create({
          model: 'gemini-4-hydrogen',
          history: historyTurns,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });

        const response = await chat.sendMessage({ message });
        res.json({
          reply: response.text || 'I could not generate a response right now. Please try again.',
        });
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : 'Unable to reach Nexa AI right now.';
        console.error('Nexa AI error:', errMsg);
        res.status(502).json({
          error: errMsg.includes('GEMINI_API_KEY')
            ? 'Gemini API key is not configured in Settings > Secrets.'
            : 'Nexa AI service encountered an error. Please try again shortly.',
        });
      }
    }
  );

  // Smart transaction categorization & personalized financial insights
  app.post(
    '/api/ai/categorize',
    rateLimit(15, 60_000),
    requireFirebaseAuth,
    async (req: AuthedRequest, res: Response) => {
      try {
        const transactions = Array.isArray(req.body?.transactions)
          ? req.body.transactions.slice(0, 25).map((t: Record<string, unknown>) => ({
              id: sanitizeText(t.id, 64),
              description: sanitizeText(t.description, 120),
              amountINR: Number(t.amountINR) || 0,
              type: sanitizeText(t.type, 30),
              category: sanitizeText(t.category, 40),
            }))
          : [];

        if (transactions.length === 0) {
          res.json({
            summary: 'Add transactions or transfers to unlock automated spending insights.',
            topInsight: 'No transactions available yet for analysis.',
            savingsTips: [
              'Set a monthly target transfer into a Fixed Deposit or Savings account.',
              'Review recurring utility and broadband bills for optimization.',
            ],
            categorized: [],
          });
          return;
        }

        const ai = getGeminiClient();
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Analyze these simulated INR banking transactions and provide a concise monthly summary, one primary spending insight, 3 actionable savings tips (without guaranteeing outcomes), and smart tags for each transaction:\n${JSON.stringify(
            transactions
          )}`,
          config: {
            systemInstruction:
              'You are Nexa AI financial analyst. Return accurate JSON matching the schema. Never ask for PINs/OTPs/CVVs or give regulated investment advice.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summary: { type: Type.STRING },
                topInsight: { type: Type.STRING },
                savingsTips: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                categorized: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      smartTag: { type: Type.STRING },
                    },
                  },
                },
              },
            },
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });

        const parsed = JSON.parse((response.text ?? '{}').trim());
        res.json(parsed);
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : 'Unable to analyze transactions.';
        console.error('Nexa AI categorize error:', errMsg);
        res.status(502).json({
          error: 'Could not generate spending analysis right now. Please retry.',
        });
      }
    }
  );

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`NexaBank server running on http://0.0.0.0:${port}`);
  });
}

createAppServer().catch((err) => {
  console.error('Failed to start NexaBank server:', err);
  process.exit(1);
});
