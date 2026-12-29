import { GoogleGenAI } from '@google/genai';

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Please add it in Settings > Secrets to enable AI-generated suggestions.'
    );
    (err as Error & { status?: number }).status = 503;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export async function generateCampaignSuggestions(input: {
  segment: string;
  channel: string;
  topCategory: string;
  avgSpending: number;
  avgRecencyDays: number;
  avgFrequency: number;
  customerCount: number;
  goal?: string;
}): Promise<{
  headline: string;
  message: string;
  subjectLine: string;
  callToAction: string;
  rationale: string;
}> {
  const ai = getClient();

  const prompt = `Generate a high-converting retail marketing campaign message tailored to this real customer segment:
- Segment: ${input.segment}
- Audience Size: ${input.customerCount} customers
- Preferred Channel: ${input.channel}
- Top Product Category: ${input.topCategory}
- Average Total Spending: $${input.avgSpending}
- Average Purchase Frequency: ${input.avgFrequency} orders
- Average Days Since Last Purchase: ${input.avgRecencyDays} days
- Campaign Goal: ${input.goal || 'Increase retention and incremental revenue'}

Return a single JSON object with concise, authentic copy suited for ${input.channel} (no placeholder brackets like [Name], ready to send).`;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: prompt,
    system_instruction:
      'You are an experienced retail CRM and marketing strategist. Write crisp, persuasive, jargon-free promotional messages grounded in the supplied customer metrics.',
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          headline: { type: 'string' },
          subjectLine: { type: 'string' },
          message: { type: 'string' },
          callToAction: { type: 'string' },
          rationale: { type: 'string' },
        },
        required: ['headline', 'subjectLine', 'message', 'callToAction', 'rationale'],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('AI returned an empty response. Please try again.');
  }
  return JSON.parse(raw);
}

export async function generateBehaviorBrief(summary: {
  totalCustomers: number;
  totalRevenue: number;
  activeRate: number;
  silhouetteScore: number;
  clusters: Array<{
    segment: string;
    count: number;
    totalRevenue: number;
    avgRecencyDays: number;
    topCategory: string;
  }>;
}): Promise<{
  executiveSummary: string;
  keyOpportunities: string[];
  riskAlerts: string[];
}> {
  const ai = getClient();

  const prompt = `Analyze this live retail customer segmentation snapshot and produce an executive marketing intelligence briefing:
- Total Customers: ${summary.totalCustomers}
- Total Revenue: $${summary.totalRevenue}
- Active Rate: ${summary.activeRate}%
- K-Means Silhouette Score: ${summary.silhouetteScore}
- Segments:
${summary.clusters
  .map(
    (c) =>
      `  * ${c.segment}: ${c.count} customers, $${c.totalRevenue} revenue, avg ${c.avgRecencyDays} days recency, top category ${c.topCategory}`
  )
  .join('\n')}

Return JSON with a concise executiveSummary (2-3 sentences), 3 specific keyOpportunities, and 2 riskAlerts referencing the actual segment numbers above.`;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: prompt,
    system_instruction:
      'You are a retail data scientist writing an actionable briefing for store leadership. Reference the exact numbers provided and avoid filler.',
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          executiveSummary: { type: 'string' },
          keyOpportunities: {
            type: 'array',
            items: { type: 'string' },
          },
          riskAlerts: {
            type: 'array',
            items: { type: 'string' },
          },
        },
        required: ['executiveSummary', 'keyOpportunities', 'riskAlerts'],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('AI returned an empty briefing. Please try again.');
  }
  return JSON.parse(raw);
}

export async function generateCustomPromoMessage(input: {
  channel: string;
  targetSegment: string;
  discountPercent: number;
  topCategory: string;
  avgSpending: number;
  goal?: string;
}): Promise<{ subject: string; body: string; callToAction: string }> {
  const ai = getClient();
  const prompt = `Write a ready-to-send promotional marketing message with these exact specs:
- Message Type / Channel: ${input.channel}
- Target Customer Segment: ${input.targetSegment}
- Discount / Offer: ${input.discountPercent}% off
- Favorite Category: ${input.topCategory}
- Average Customer Spending: $${input.avgSpending}
- Goal: ${input.goal || 'Boost repeat orders and retention'}
Avoid placeholder brackets like [Name]. Keep SMS under 160 chars if SMS.`;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: prompt,
    system_instruction:
      'You are an expert retail copywriter. Produce natural, persuasive, conversion-ready retail marketing copy.',
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          subject: { type: 'string' },
          body: { type: 'string' },
          callToAction: { type: 'string' },
        },
        required: ['subject', 'body', 'callToAction'],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) throw new Error('AI returned an empty message.');
  return JSON.parse(raw);
}

export async function answerAnalyticsChatQuestion(
  question: string,
  verifiedContext: Record<string, unknown>
): Promise<string> {
  const ai = getClient();
  const prompt = `User Question: ${question}

VERIFIED LIVE DATABASE SNAPSHOT (use ONLY these exact numbers — never invent statistics):
${JSON.stringify(verifiedContext, null, 2)}

Note: If currency is INR, multiply USD base numbers by 84 and format with ₹. Answer concisely in 2-5 crisp sentences or short bullet points.`;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: prompt,
    system_instruction:
      'You are a retail analytics assistant. Strictly ground every figure in the supplied verified database snapshot. Never hallucinate numbers.',
    store: false,
  });

  const raw = interaction.output_text?.trim();
  if (!raw) throw new Error('AI returned an empty response.');
  return raw;
}

