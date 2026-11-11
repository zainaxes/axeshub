import type { PublicProduct } from "@/lib/types";
import type { AxesBlockNode, AxesPageDocument } from "../types/document";
import { blockStylesToCssDeclarations, isSafeColor } from "./sanitize-css";
import {
  escapeHtmlText,
  normalizeEmbedUrl,
  sanitizeRichTextHtml,
  sanitizeUrl,
} from "./sanitize-html";
import { validateAxesDocument } from "../schema/validation";

export interface RenderAxesOptions {
  products?: PublicProduct[];
  storeSlug?: string;
}

export interface RenderedAxesOutput {
  html: string;
  css: string;
}

function buildResponsiveClasses(node: AxesBlockNode): string {
  const classes: string[] = [];
  const r = node.responsive || {};
  if (r.hideOnDesktop) classes.push("axes-hide-desktop");
  if (r.hideOnTablet) classes.push("axes-hide-tablet");
  if (r.hideOnMobile) classes.push("axes-hide-mobile");
  return classes.join(" ");
}

function renderNodeHtml(
  node: AxesBlockNode,
  options: RenderAxesOptions,
  cssRules: string[]
): string {
  const safeId = escapeHtmlText(node.id);
  const decls = blockStylesToCssDeclarations(node.styles);
  if (decls) {
    cssRules.push(`.axes-page-rendered [data-axes-node="${safeId}"] { ${decls}; }`);
  }

  // Column span responsive rules
  const resp = node.responsive || {};
  if (node.type === "column-item") {
    const desk = Math.min(12, Math.max(1, Number(resp.colSpanDesktop ?? 4)));
    const tab = Math.min(12, Math.max(1, Number(resp.colSpanTablet ?? 6)));
    const mob = Math.min(12, Math.max(1, Number(resp.colSpanMobile ?? 12)));
    cssRules.push(`.axes-page-rendered [data-axes-node="${safeId}"] { grid-column: span ${mob}; }`);
    cssRules.push(`@media (min-width: 768px) { .axes-page-rendered [data-axes-node="${safeId}"] { grid-column: span ${tab}; } }`);
    cssRules.push(`@media (min-width: 1024px) { .axes-page-rendered [data-axes-node="${safeId}"] { grid-column: span ${desk}; } }`);
  }

  const respClass = buildResponsiveClasses(node);
  const childrenHtml = (node.children || [])
    .map((child) => renderNodeHtml(child, options, cssRules))
    .join("\n");

  const props = node.props || {};

  switch (node.type) {
    case "hero-cover": {
      const eyebrow = escapeHtmlText(String(props.eyebrow ?? ""));
      const heading = escapeHtmlText(String(props.heading ?? ""));
      const subheading = sanitizeRichTextHtml(props.subheading ?? "");
      const ctaLabel = escapeHtmlText(String(props.ctaLabel ?? ""));
      const ctaHref = escapeHtmlText(sanitizeUrl(props.ctaHref, "/shop", { allowHash: true }));
      const bgImg = sanitizeUrl(props.backgroundImage, "", { allowHash: false });
      const overlayOpacity = Math.min(90, Math.max(0, Number(props.overlayOpacity ?? 40))) / 100;

      if (bgImg) {
        const encoded = encodeURI(bgImg).replace(/["'()]/g, "");
        cssRules.push(
          `.axes-page-rendered [data-axes-node="${safeId}"] { background-image: linear-gradient(rgba(0,0,0,${overlayOpacity}), rgba(0,0,0,${overlayOpacity})), url("${encoded}"); background-size: cover; background-position: center; }`
        );
      }

      return `<section data-axes-node="${safeId}" data-axes-block="hero-cover" class="axes-block axes-hero-cover ${respClass}">
  <div class="axes-container">
    ${eyebrow ? `<p class="axes-eyebrow">${eyebrow}</p>` : ""}
    ${heading ? `<h1 class="axes-hero-title">${heading}</h1>` : ""}
    ${subheading ? `<div class="axes-hero-sub">${subheading}</div>` : ""}
    ${ctaLabel ? `<div class="axes-actions"><a href="${ctaHref}" class="axes-btn axes-btn-primary">${ctaLabel}</a></div>` : ""}
    ${childrenHtml ? `<div class="axes-children">${childrenHtml}</div>` : ""}
  </div>
</section>`;
    }

    case "banner-strip": {
      const heading = escapeHtmlText(String(props.heading ?? ""));
      const body = sanitizeRichTextHtml(props.body ?? "");
      const ctaLabel = escapeHtmlText(String(props.ctaLabel ?? ""));
      const ctaHref = escapeHtmlText(sanitizeUrl(props.ctaHref, "/shop", { allowHash: true }));

      return `<section data-axes-node="${safeId}" data-axes-block="banner-strip" class="axes-block axes-banner ${respClass}">
  <div class="axes-container axes-banner-inner">
    <div class="axes-banner-copy">
      ${heading ? `<h2 class="axes-h2">${heading}</h2>` : ""}
      ${body ? `<div class="axes-richtext">${body}</div>` : ""}
    </div>
    ${ctaLabel ? `<a href="${ctaHref}" class="axes-btn axes-btn-primary">${ctaLabel}</a>` : ""}
    ${childrenHtml}
  </div>
</section>`;
    }

    case "columns-grid": {
      const heading = escapeHtmlText(String(props.heading ?? ""));
      const stackOnMobile = props.stackOnMobile !== false;
      return `<section data-axes-node="${safeId}" data-axes-block="columns-grid" class="axes-block axes-columns-section ${respClass}">
  <div class="axes-container">
    ${heading ? `<h2 class="axes-h2 axes-section-heading">${heading}</h2>` : ""}
    <div class="axes-grid-12 ${stackOnMobile ? "axes-stack-mobile" : ""}">
      ${childrenHtml}
    </div>
  </div>
</section>`;
    }

    case "column-item": {
      const title = escapeHtmlText(String(props.title ?? ""));
      const body = sanitizeRichTextHtml(props.body ?? "");
      return `<div data-axes-node="${safeId}" data-axes-block="column-item" class="axes-block axes-column ${respClass}">
  ${title ? `<h3 class="axes-h3">${title}</h3>` : ""}
  ${body ? `<div class="axes-richtext">${body}</div>` : ""}
  ${childrenHtml ? `<div class="axes-children">${childrenHtml}</div>` : ""}
</div>`;
    }

    case "text-image": {
      const heading = escapeHtmlText(String(props.heading ?? ""));
      const body = sanitizeRichTextHtml(props.body ?? "");
      const imgSrc = sanitizeUrl(props.imageUrl, "", { allowHash: false });
      const imgAlt = escapeHtmlText(String(props.imageAlt ?? "Editorial image"));
      const imgPos = props.imagePosition === "left" ? "left" : "right";
      const ctaLabel = escapeHtmlText(String(props.ctaLabel ?? ""));
      const ctaHref = escapeHtmlText(sanitizeUrl(props.ctaHref, "/shop", { allowHash: true }));

      return `<section data-axes-node="${safeId}" data-axes-block="text-image" class="axes-block axes-text-image ${respClass}">
  <div class="axes-container axes-split axes-split-${imgPos}">
    <div class="axes-split-media">
      ${imgSrc ? `<img src="${escapeHtmlText(imgSrc)}" alt="${imgAlt}" class="axes-img" loading="lazy" />` : `<div class="axes-media-placeholder" aria-hidden="true">No image selected</div>`}
    </div>
    <div class="axes-split-body">
      ${heading ? `<h2 class="axes-h2">${heading}</h2>` : ""}
      ${body ? `<div class="axes-richtext">${body}</div>` : ""}
      ${ctaLabel ? `<div class="axes-actions"><a href="${ctaHref}" class="axes-btn axes-btn-primary">${ctaLabel}</a></div>` : ""}
      ${childrenHtml}
    </div>
  </div>
</section>`;
    }

    case "text-section": {
      const heading = escapeHtmlText(String(props.heading ?? ""));
      const body = sanitizeRichTextHtml(props.body ?? "");
      return `<section data-axes-node="${safeId}" data-axes-block="text-section" class="axes-block axes-text-section ${respClass}">
  <div class="axes-container">
    ${heading ? `<h2 class="axes-h2">${heading}</h2>` : ""}
    ${body ? `<div class="axes-richtext">${body}</div>` : ""}
    ${childrenHtml}
  </div>
</section>`;
    }

    case "product-showcase": {
      const heading = escapeHtmlText(String(props.heading ?? "Featured Products"));
      const subheading = escapeHtmlText(String(props.subheading ?? ""));
      const limit = Math.min(12, Math.max(1, Number(props.limit ?? 4)));
      const cols = Math.min(4, Math.max(2, Number(props.columnsDesktop ?? 4)));
      const products = (options.products || []).slice(0, limit);
      const basePrefix = options.storeSlug ? `/s/${escapeHtmlText(options.storeSlug)}` : "";

      const cardsHtml =
        products.length > 0
          ? products
              .map((p) => {
                const pName = escapeHtmlText(p.name);
                const pSlug = escapeHtmlText(p.slug);
                const pPrice = Number(p.salePrice ?? p.price).toLocaleString();
                const firstImg = p.images?.[0]?.url ? sanitizeUrl(p.images[0].url, "", { allowHash: false }) : "";
                return `<article class="axes-product-card">
  <a href="${basePrefix}/products/${pSlug}" class="axes-product-link">
    <div class="axes-product-thumb">
      ${firstImg ? `<img src="${escapeHtmlText(firstImg)}" alt="${pName}" class="axes-img" loading="lazy" />` : `<div class="axes-media-placeholder">No image</div>`}
    </div>
    <div class="axes-product-meta">
      <h3 class="axes-product-title">${pName}</h3>
      <p class="axes-product-price">Rs. ${pPrice}</p>
    </div>
  </a>
</article>`;
              })
              .join("\n")
          : `<div class="axes-empty-catalog">No published products found in this store catalog yet.</div>`;

      return `<section data-axes-node="${safeId}" data-axes-block="product-showcase" class="axes-block axes-catalog-section ${respClass}">
  <div class="axes-container">
    ${heading ? `<h2 class="axes-h2">${heading}</h2>` : ""}
    ${subheading ? `<p class="axes-sub">${subheading}</p>` : ""}
    <div class="axes-product-grid axes-cols-${cols}">
      ${cardsHtml}
    </div>
  </div>
</section>`;
    }

    case "faq-accordion": {
      const heading = escapeHtmlText(String(props.heading ?? "FAQ"));
      const items = Array.isArray(props.items) ? props.items : [];
      const itemsHtml = items
        .map((item) => {
          const entry = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
          const q = escapeHtmlText(String(entry.question ?? ""));
          const a = escapeHtmlText(String(entry.answer ?? ""));
          return `<details class="axes-faq-item">
  <summary class="axes-faq-q">${q}</summary>
  <p class="axes-faq-a">${a}</p>
</details>`;
        })
        .join("\n");

      return `<section data-axes-node="${safeId}" data-axes-block="faq-accordion" class="axes-block axes-faq-section ${respClass}">
  <div class="axes-container">
    ${heading ? `<h2 class="axes-h2">${heading}</h2>` : ""}
    <div class="axes-faq-list">${itemsHtml}</div>
  </div>
</section>`;
    }

    case "contact-cta": {
      const heading = escapeHtmlText(String(props.heading ?? ""));
      const body = sanitizeRichTextHtml(props.body ?? "");
      const ctaLabel = escapeHtmlText(String(props.ctaLabel ?? ""));
      const ctaHref = escapeHtmlText(sanitizeUrl(props.ctaHref, "/contact", { allowHash: true }));

      return `<section data-axes-node="${safeId}" data-axes-block="contact-cta" class="axes-block axes-cta-section ${respClass}">
  <div class="axes-container">
    ${heading ? `<h2 class="axes-h2">${heading}</h2>` : ""}
    ${body ? `<div class="axes-richtext">${body}</div>` : ""}
    ${ctaLabel ? `<div class="axes-actions"><a href="${ctaHref}" class="axes-btn axes-btn-primary">${ctaLabel}</a></div>` : ""}
    ${childrenHtml}
  </div>
</section>`;
    }

    case "heading": {
      const levelRaw = String(props.level ?? "h2");
      const tag = ["h1", "h2", "h3", "h4"].includes(levelRaw) ? levelRaw : "h2";
      const text = escapeHtmlText(String(props.text ?? ""));
      return `<${tag} data-axes-node="${safeId}" data-axes-block="heading" class="axes-block axes-heading ${respClass}">${text}</${tag}>`;
    }

    case "paragraph": {
      const html = sanitizeRichTextHtml(props.html ?? "");
      return `<div data-axes-node="${safeId}" data-axes-block="paragraph" class="axes-block axes-richtext ${respClass}">${html}</div>`;
    }

    case "button": {
      const label = escapeHtmlText(String(props.label ?? "Button"));
      const href = escapeHtmlText(sanitizeUrl(props.href, "#", { allowContactSchemes: true, allowHash: true }));
      const variant = props.variant === "outline" ? "outline" : "primary";
      return `<div data-axes-node="${safeId}" data-axes-block="button" class="axes-block axes-button-wrap ${respClass}">
  <a href="${href}" class="axes-btn axes-btn-${variant}">${label}</a>
</div>`;
    }

    case "image": {
      const src = sanitizeUrl(props.src, "", { allowHash: false });
      const alt = escapeHtmlText(String(props.alt ?? "Image"));
      const caption = escapeHtmlText(String(props.caption ?? ""));
      return `<figure data-axes-node="${safeId}" data-axes-block="image" class="axes-block axes-figure ${respClass}">
  ${src ? `<img src="${escapeHtmlText(src)}" alt="${alt}" class="axes-img" loading="lazy" />` : `<div class="axes-media-placeholder">No image uploaded</div>`}
  ${caption ? `<figcaption class="axes-caption">${caption}</figcaption>` : ""}
</figure>`;
    }

    case "video-embed": {
      const safeEmbed = normalizeEmbedUrl(props.embedUrl);
      const title = escapeHtmlText(String(props.title ?? "Embedded video"));
      return `<div data-axes-node="${safeId}" data-axes-block="video-embed" class="axes-block axes-video-wrap ${respClass}">
  ${
    safeEmbed
      ? `<iframe src="${escapeHtmlText(safeEmbed)}" title="${title}" class="axes-video-iframe" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`
      : `<div class="axes-media-placeholder">Provide an approved YouTube or Vimeo HTTPS URL.</div>`
  }
</div>`;
    }

    case "badge": {
      const text = escapeHtmlText(String(props.text ?? "Badge"));
      return `<span data-axes-node="${safeId}" data-axes-block="badge" class="axes-block axes-badge ${respClass}">${text}</span>`;
    }

    case "alert-banner": {
      const title = escapeHtmlText(String(props.title ?? ""));
      const message = escapeHtmlText(String(props.message ?? ""));
      return `<aside role="note" data-axes-node="${safeId}" data-axes-block="alert-banner" class="axes-block axes-alert ${respClass}">
  ${title ? `<strong class="axes-alert-title">${title}</strong>` : ""}
  ${message ? `<p class="axes-alert-msg">${message}</p>` : ""}
</aside>`;
    }

    case "divider":
      return `<hr data-axes-node="${safeId}" data-axes-block="divider" class="axes-block axes-divider ${respClass}" />`;

    case "spacer": {
      const h = Math.min(240, Math.max(8, Number(props.height ?? 32)));
      cssRules.push(`.axes-page-rendered [data-axes-node="${safeId}"] { height: ${h}px; }`);
      return `<div data-axes-node="${safeId}" data-axes-block="spacer" class="axes-block axes-spacer ${respClass}" aria-hidden="true"></div>`;
    }

    default: {
      return `<div data-axes-node="${safeId}" data-axes-unsupported="true" class="axes-block axes-unsupported ${respClass}">
  <p>Unsupported block type: <code>${escapeHtmlText(node.type)}</code> (preserved safely).</p>
</div>`;
    }
  }
}

export function renderAxesDocument(
  rawDocument: AxesPageDocument,
  options: RenderAxesOptions = {}
): RenderedAxesOutput {
  const validated = validateAxesDocument(rawDocument, { allowUnknownBlocks: true });
  if (!validated.valid || !validated.document) {
    throw new Error(`Cannot render invalid Axes document: ${validated.errors.join("; ")}`);
  }

  const doc = validated.document;
  const pageBg = isSafeColor(doc.settings.background) ? doc.settings.background : "#ffffff";
  const pageColor = isSafeColor(doc.settings.textColor) ? doc.settings.textColor : "#111111";
  const accent = isSafeColor(doc.settings.accentColor) ? doc.settings.accentColor : "#111111";
  const containerMax =
    doc.settings.widthMode === "full"
      ? "100%"
      : doc.settings.widthMode === "wide"
        ? "1440px"
        : "1200px";

  const cssRules: string[] = [
    `.axes-page-rendered { background-color: ${pageBg}; color: ${pageColor}; font-family: ${doc.settings.fontFamily}; line-height: 1.6; }`,
    `.axes-page-rendered .axes-container { max-width: ${containerMax}; margin: 0 auto; width: 100%; }`,
    `.axes-page-rendered .axes-h2 { font-size: 1.75rem; font-weight: 700; letter-spacing: -0.02em; margin: 0 0 0.75rem 0; }`,
    `.axes-page-rendered .axes-h3 { font-size: 1.2rem; font-weight: 600; margin: 0 0 0.5rem 0; }`,
    `.axes-page-rendered .axes-hero-title { font-size: clamp(2rem, 4vw, 3.25rem); font-weight: 800; line-height: 1.1; margin: 0.5rem 0 1rem; }`,
    `.axes-page-rendered .axes-eyebrow { font-size: 0.75rem; letter-spacing: 0.14em; text-transform: uppercase; font-weight: 700; opacity: 0.85; margin: 0; }`,
    `.axes-page-rendered .axes-btn { display: inline-flex; align-items: center; justify-content: center; padding: 0.7rem 1.4rem; border-radius: 0.5rem; font-size: 0.875rem; font-weight: 600; text-decoration: none; cursor: pointer; }`,
    `.axes-page-rendered .axes-btn-primary { background-color: ${accent}; color: #ffffff; }`,
    `.axes-page-rendered .axes-btn-outline { border: 1px solid currentColor; color: inherit; background: transparent; }`,
    `.axes-page-rendered .axes-actions { margin-top: 1.25rem; }`,
    `.axes-page-rendered .axes-grid-12 { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 1.25rem; }`,
    `.axes-page-rendered .axes-split { display: grid; grid-template-columns: 1fr; gap: 2rem; align-items: center; }`,
    `@media (min-width: 768px) { .axes-page-rendered .axes-split { grid-template-columns: 1fr 1fr; } .axes-page-rendered .axes-split-left .axes-split-media { order: -1; } .axes-page-rendered .axes-split-right .axes-split-media { order: 2; } }`,
    `.axes-page-rendered .axes-img { width: 100%; height: auto; display: block; border-radius: inherit; object-fit: cover; }`,
    `.axes-page-rendered .axes-media-placeholder { background: rgba(128,128,128,0.12); border: 1px dashed rgba(128,128,128,0.35); border-radius: 0.5rem; padding: 2rem; text-align: center; font-size: 0.85rem; }`,
    `.axes-page-rendered .axes-product-grid { display: grid; grid-template-columns: repeat(1, minmax(0, 1fr)); gap: 1.25rem; margin-top: 1.5rem; }`,
    `@media (min-width: 640px) { .axes-page-rendered .axes-product-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }`,
    `@media (min-width: 1024px) { .axes-page-rendered .axes-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); } .axes-page-rendered .axes-cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); } .axes-page-rendered .axes-cols-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); } }`,
    `.axes-page-rendered .axes-product-card { border: 1px solid #e2e2d9; border-radius: 0.75rem; overflow: hidden; background: #fff; color: #111; }`,
    `.axes-page-rendered .axes-product-link { display: block; text-decoration: none; color: inherit; }`,
    `.axes-page-rendered .axes-product-thumb { aspect-ratio: 4 / 5; background: #f7f7f4; overflow: hidden; }`,
    `.axes-page-rendered .axes-product-thumb img { width: 100%; height: 100%; object-fit: cover; }`,
    `.axes-page-rendered .axes-product-meta { padding: 0.9rem; }`,
    `.axes-page-rendered .axes-product-title { font-size: 0.95rem; font-weight: 600; margin: 0 0 0.25rem; }`,
    `.axes-page-rendered .axes-product-price { font-size: 0.875rem; font-weight: 700; margin: 0; }`,
    `.axes-page-rendered .axes-faq-list { display: flex; flex-direction: column; gap: 0.75rem; margin-top: 1rem; }`,
    `.axes-page-rendered .axes-faq-item { background: #fff; border: 1px solid #e2e2d9; border-radius: 0.5rem; padding: 0.9rem 1.1rem; }`,
    `.axes-page-rendered .axes-faq-q { font-weight: 600; cursor: pointer; }`,
    `.axes-page-rendered .axes-faq-a { margin: 0.65rem 0 0; font-size: 0.925rem; }`,
    `.axes-page-rendered .axes-video-iframe { width: 100%; aspect-ratio: 16 / 9; border: 0; border-radius: inherit; }`,
    `.axes-page-rendered .axes-badge { display: inline-block; padding: 0.25rem 0.65rem; font-size: 0.75rem; font-weight: 700; letter-spacing: 0.05em; }`,
    `.axes-page-rendered .axes-divider { border: 0; border-top: 1px solid #e2e2d9; margin: 0; }`,
    `@media (max-width: 767px) { .axes-page-rendered .axes-hide-mobile { display: none !important; } }`,
    `@media (min-width: 768px) and (max-width: 1023px) { .axes-page-rendered .axes-hide-tablet { display: none !important; } }`,
    `@media (min-width: 1024px) { .axes-page-rendered .axes-hide-desktop { display: none !important; } }`,
  ];

  const bodyHtml = doc.root
    .map((node) => renderNodeHtml(node, options, cssRules))
    .join("\n");

  const html = `<main class="axes-page-rendered" data-axes-page-id="${escapeHtmlText(doc.pageId)}">\n${bodyHtml}\n</main>`;
  const css = cssRules.join("\n");

  return { html, css };
}
