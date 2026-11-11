export type ZedBuilderProvider = "gemini" | "anthropic" | "openai" | "openrouter" | "custom";

export type ZedBuilderScope =
  | "auto"
  | "edit_selected"
  | "insert_section"
  | "full_page"
  | "full_store";

export interface ZedBuilderRequest {
  provider: ZedBuilderProvider;
  modelId: string;
  apiKey?: string;
  customBaseUrl?: string;
  prompt: string;
  scope: ZedBuilderScope;
  selectedElement?: {
    tagName?: string;
    html?: string;
    css?: string;
    classes?: string[];
  } | null;
  currentPage: {
    slug: string;
    title: string;
    htmlSnippet?: string;
  };
  storeContext: {
    storeName: string;
    storeSlug: string;
    existingProducts: Array<{
      id: string;
      name: string;
      slug: string;
      price: number;
      salePrice?: number | null;
      imageUrl?: string | null;
    }>;
    existingCategories: Array<{
      id: string;
      name: string;
      slug: string;
    }>;
  };
}

export interface ZedProductToCreate {
  name: string;
  description?: string;
  price: number;
  salePrice?: number | null;
  category?: string;
  stockQuantity?: number;
  variants?: Array<{ name: string; stockQuantity: number }>;
}

export interface ZedBuilderPlanResponse {
  action: "replace_page" | "insert_section" | "replace_selected" | "update_styles";
  explanation: string;
  html?: string;
  css?: string;
  stylePatch?: Record<string, string>;
  categoriesToCreate?: string[];
  productsToCreate?: ZedProductToCreate[];
}

function buildSystemPrompt(req: ZedBuilderRequest): string {
  const { storeContext, currentPage, scope, selectedElement } = req;

  const productListText =
    storeContext.existingProducts.length > 0
      ? storeContext.existingProducts
          .slice(0, 15)
          .map(
            (p) =>
              `- "${p.name}" ($${p.price}${p.salePrice ? `, sale $${p.salePrice}` : ""}) -> /s/${storeContext.storeSlug}/products/${p.slug}`
          )
          .join("\n")
      : "No products in catalog yet.";

  const categoryListText =
    storeContext.existingCategories.length > 0
      ? storeContext.existingCategories.map((c) => c.name).join(", ")
      : "None yet.";

  const selectedContext = selectedElement?.html
    ? `\nCURRENTLY SELECTED ELEMENT ON CANVAS:\nTag: <${selectedElement.tagName || "div"}>\nClasses: ${(selectedElement.classes || []).join(" ")}\nHTML:\n${selectedElement.html.slice(0, 3500)}\n`
    : "\nNo single element is currently selected.\n";

  return `You are ZED, an unconstrained, ultra-elite ecommerce storefront architect, creative director, and full-stack web designer inside the Axes Hub Page Builder.

STORE CONTEXT:
- Store Name: ${storeContext.storeName}
- Store Slug: ${storeContext.storeSlug}
- Storefront Base URL: /s/${storeContext.storeSlug}
- Shop All URL: /s/${storeContext.storeSlug}/shop
- Cart URL: /s/${storeContext.storeSlug}/cart
- Current Page Slug: ${currentPage.slug} ("${currentPage.title}")
- Existing Categories: ${categoryListText}
- Existing Products:
${productListText}
${selectedContext}

REQUESTED SCOPE: ${scope}

CAPABILITIES & ZERO-LIMIT RULES:
1. You have COMPLETE creative and technical freedom: Tailwind CSS utility classes, custom CSS (including @keyframes animations, gradients, glassmorphism, custom grid/flex layouts), Google Fonts (Inter, Playfair Display, Cormorant Garamond, Plus Jakarta Sans, Space Grotesk, Syne, Outfit, DM Sans), inline SVG icons, and responsive breakpoints.
2. NEVER output generic, dated, or boilerplate templates. Craft editorial, ultra-rich, luxury-grade ecommerce experiences with refined typography, generous whitespace, crisp contrast, subtle micro-interactions, and conversion-focused hierarchy.
3. For dynamic live product grids that pull straight from the store database, you MAY include a container with attribute \`data-axes-product-grid="true"\` and \`data-limit="8"\` (styled with Tailwind grid classes like \`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8\`), OR design custom bespoke product showcase cards linking to \`/s/${storeContext.storeSlug}/shop\` or specific product slugs.
4. If the user asks to create a complete store, launch products, or seed inventory/categories alongside the design, populate \`categoriesToCreate\` and \`productsToCreate\` with rich, realistic ecommerce catalog items.
5. If an element is selected and the user asks to modify its style, color, font, size, padding, or rewrite it, use \`"action": "update_styles"\` (with \`stylePatch\`) OR \`"action": "replace_selected"\` (with updated \`html\` + \`css\`).
6. If inserting a new section into an existing page, use \`"action": "insert_section"\`.
7. If building or redesigning a full page/storefront, use \`"action": "replace_page"\` with complete multi-section HTML (Hero, Editorial/Brand Story, Featured Collection/Products, Social Proof/Reviews, FAQ or Guarantees, Newsletter/Footer) and polished custom \`css\`.

OUTPUT FORMAT:
Return ONLY a single valid JSON object (no surrounding commentary outside JSON) matching this structure:
{
  "action": "replace_page" | "insert_section" | "replace_selected" | "update_styles",
  "explanation": "Concise summary of the design decisions, typography, and any catalog items created.",
  "html": "<section ...>...</section>",
  "css": "/* Optional custom CSS rules, keyframes, custom fonts */",
  "stylePatch": { "font-size": "18px", "background-color": "#111111" },
  "categoriesToCreate": ["Category Name"],
  "productsToCreate": [
    {
      "name": "Product Name",
      "description": "Compelling luxury description",
      "price": 195,
      "salePrice": null,
      "category": "Category Name",
      "stockQuantity": 25,
      "variants": [{ "name": "Default", "stockQuantity": 25 }]
    }
  ]
}`;
}

export function extractJsonFromModelText(rawText: string): ZedBuilderPlanResponse {
  const trimmed = rawText.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;

  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error("Model did not return a valid JSON object.");
  }

  const jsonSlice = candidate.slice(firstBrace, lastBrace + 1);
  const parsed = JSON.parse(jsonSlice) as Partial<ZedBuilderPlanResponse>;

  if (!parsed || typeof parsed !== "object") {
    throw new Error("Parsed AI response is not an object.");
  }

  const validActions = new Set([
    "replace_page",
    "insert_section",
    "replace_selected",
    "update_styles",
  ]);

  return {
    action: validActions.has(parsed.action || "")
      ? (parsed.action as ZedBuilderPlanResponse["action"])
      : "insert_section",
    explanation:
      typeof parsed.explanation === "string"
        ? parsed.explanation
        : "Zed updated the canvas.",
    html: typeof parsed.html === "string" ? parsed.html : undefined,
    css: typeof parsed.css === "string" ? parsed.css : undefined,
    stylePatch:
      parsed.stylePatch && typeof parsed.stylePatch === "object"
        ? parsed.stylePatch
        : undefined,
    categoriesToCreate: Array.isArray(parsed.categoriesToCreate)
      ? parsed.categoriesToCreate.filter((c): c is string => typeof c === "string" && c.trim().length > 0)
      : undefined,
    productsToCreate: Array.isArray(parsed.productsToCreate)
      ? parsed.productsToCreate.filter(
          (p): p is ZedProductToCreate =>
            Boolean(p && typeof p === "object" && typeof p.name === "string" && Number.isFinite(Number(p.price)))
        )
      : undefined,
  };
}

export async function invokeUnconstrainedZedModel(
  req: ZedBuilderRequest,
  resolvedApiKey: string
): Promise<{
  plan: ZedBuilderPlanResponse;
  usage?: { promptTokens?: number; completionTokens?: number; totalTokens?: number };
}> {
  const systemPrompt = buildSystemPrompt(req);
  const userMessage = [
    req.prompt.trim(),
    req.currentPage.htmlSnippet && req.scope !== "full_page" && req.scope !== "full_store"
      ? `\nCurrent page excerpt for context:\n${req.currentPage.htmlSnippet.slice(0, 2500)}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const model = req.modelId.trim();
  if (!model) {
    throw new Error("Please specify a model ID.");
  }

  if (req.provider === "gemini") {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(resolvedApiKey)}`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: userMessage }] }],
        generationConfig: {
          temperature: 0.7,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini API (${res.status}): ${errText.slice(0, 400)}`);
    }

    const data = await res.json();
    const text =
      data?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text || "")
        .join("") || "";

    if (!text) {
      throw new Error("Gemini returned an empty response.");
    }

    return {
      plan: extractJsonFromModelText(text),
      usage: {
        promptTokens: data?.usageMetadata?.promptTokenCount,
        completionTokens: data?.usageMetadata?.candidatesTokenCount,
        totalTokens: data?.usageMetadata?.totalTokenCount,
      },
    };
  }

  if (req.provider === "anthropic") {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": resolvedApiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: 8192,
        system: systemPrompt,
        messages: [{ role: "user", content: userMessage }],
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Anthropic API (${res.status}): ${errText.slice(0, 400)}`);
    }

    const data = await res.json();
    const text = Array.isArray(data?.content)
      ? data.content
          .filter((b: { type?: string }) => b.type === "text")
          .map((b: { text?: string }) => b.text || "")
          .join("")
      : "";

    if (!text) {
      throw new Error("Anthropic returned an empty response.");
    }

    return {
      plan: extractJsonFromModelText(text),
      usage: {
        promptTokens: data?.usage?.input_tokens,
        completionTokens: data?.usage?.output_tokens,
        totalTokens:
          (data?.usage?.input_tokens || 0) + (data?.usage?.output_tokens || 0),
      },
    };
  }

  // OpenAI, OpenRouter, or Custom OpenAI-compatible base URL
  let endpoint = "https://api.openai.com/v1/chat/completions";
  if (req.provider === "openrouter") {
    endpoint = "https://openrouter.ai/api/v1/chat/completions";
  } else if (req.provider === "custom" && req.customBaseUrl?.trim()) {
    const base = req.customBaseUrl.trim().replace(/\/+$/, "");
    endpoint = base.endsWith("/chat/completions") ? base : `${base}/chat/completions`;
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${resolvedApiKey}`,
  };

  if (req.provider === "openrouter") {
    headers["HTTP-Referer"] = "https://axeshub.com";
    headers["X-Title"] = "Axes Hub Zed Builder";
  }

  const res = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`${req.provider.toUpperCase()} API (${res.status}): ${errText.slice(0, 400)}`);
  }

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content || "";
  if (!text) {
    throw new Error(`${req.provider.toUpperCase()} returned an empty response.`);
  }

  return {
    plan: extractJsonFromModelText(text),
    usage: {
      promptTokens: data?.usage?.prompt_tokens,
      completionTokens: data?.usage?.completion_tokens,
      totalTokens: data?.usage?.total_tokens,
    },
  };
}
