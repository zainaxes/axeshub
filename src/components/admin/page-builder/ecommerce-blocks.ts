export interface BuilderBlockPreset {
  id: string;
  label: string;
  category: "Luxury Sections" | "Ecommerce" | "Layout & Primitives" | "Custom Code";
  content: string;
}

export function getEcommerceBlockPresets(storeSlug: string): BuilderBlockPreset[] {
  return [
    {
      id: "hero-editorial",
      label: "Editorial Hero",
      category: "Luxury Sections",
      content: `
        <section class="relative overflow-hidden bg-[#0c0c0b] text-[#f7f5f0] py-28 px-6 md:px-14">
          <div class="max-w-6xl mx-auto grid md:grid-cols-12 gap-12 items-center">
            <div class="md:col-span-7 space-y-6">
              <span class="inline-block text-[11px] font-semibold uppercase tracking-[0.22em] text-[#c8a96e] border border-[#c8a96e]/40 px-3.5 py-1.5 rounded-full">
                New Season Collection
              </span>
              <h1 style="font-family: 'Playfair Display', serif;" class="text-4xl md:text-6xl font-semibold leading-[1.08] tracking-tight">
                Crafted for Quiet Authority &amp; Everyday Ritual.
              </h1>
              <p class="text-base md:text-lg text-neutral-300 max-w-xl leading-relaxed">
                Precision-engineered pieces made in small numbered batches. Designed to age with character and elevate your daily standard.
              </p>
              <div class="flex flex-wrap items-center gap-4 pt-2">
                <a href="/s/${storeSlug}/shop" class="inline-flex items-center justify-center px-7 py-3.5 bg-[#f7f5f0] text-[#0c0c0b] text-xs font-semibold uppercase tracking-[0.16em] rounded-full hover:bg-[#c8a96e] transition-colors">
                  Shop Collection
                </a>
                <a href="#featured" class="inline-flex items-center justify-center px-7 py-3.5 border border-white/25 text-white text-xs font-semibold uppercase tracking-[0.16em] rounded-full hover:border-white transition-colors">
                  Explore Craft
                </a>
              </div>
            </div>
            <div class="md:col-span-5">
              <div class="aspect-[4/5] rounded-2xl overflow-hidden bg-neutral-900 border border-white/10 flex items-center justify-center">
                <img src="https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80" alt="Hero product showcase" class="w-full h-full object-cover" />
              </div>
            </div>
          </div>
        </section>
      `,
    },
    {
      id: "announcement-bar",
      label: "Announcement Strip",
      category: "Luxury Sections",
      content: `
        <div class="w-full bg-[#111111] text-[#f5f3ee] py-2.5 px-4 text-center text-[11px] font-medium uppercase tracking-[0.18em]">
          Complimentary Express Worldwide Shipping on Orders Over $150 &mdash; <a href="/s/${storeSlug}/shop" class="underline underline-offset-4 text-[#d4b475]">Explore Drops</a>
        </div>
      `,
    },
    {
      id: "live-product-grid",
      label: "Live Product Grid",
      category: "Ecommerce",
      content: `
        <section id="featured" class="py-20 px-6 md:px-14 bg-white text-neutral-900">
          <div class="max-w-7xl mx-auto">
            <div class="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
              <div>
                <p class="text-[11px] font-semibold uppercase tracking-[0.2em] text-neutral-500 mb-2">Curated Catalog</p>
                <h2 style="font-family: 'Playfair Display', serif;" class="text-3xl md:text-4xl font-semibold tracking-tight">Signature Essentials</h2>
              </div>
              <a href="/s/${storeSlug}/shop" class="text-xs font-semibold uppercase tracking-[0.16em] underline underline-offset-4 hover:opacity-70">
                View All Products &rarr;
              </a>
            </div>
            <div data-axes-product-grid="true" data-limit="8" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
              <div class="border border-dashed border-neutral-300 rounded-xl p-8 text-center text-xs text-neutral-500 col-span-full">
                Live Store Products Grid (automatically hydrates your real active products on the storefront)
              </div>
            </div>
          </div>
        </section>
      `,
    },
    {
      id: "featured-pdp",
      label: "Featured Product Spotlight",
      category: "Ecommerce",
      content: `
        <section class="py-20 px-6 md:px-14 bg-[#f7f6f2] text-[#1a1917]">
          <div class="max-w-6xl mx-auto grid md:grid-cols-2 gap-12 items-center">
            <div class="aspect-square rounded-2xl overflow-hidden bg-white border border-[#e4e2da]">
              <img src="https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80" alt="Flagship edition" class="w-full h-full object-cover" />
            </div>
            <div class="space-y-6">
              <span class="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#7a6b4e]">Flagship Release</span>
              <h2 style="font-family: 'Playfair Display', serif;" class="text-3xl md:text-5xl font-semibold tracking-tight">The Atelier Edition 01</h2>
              <div class="flex items-baseline gap-3">
                <span class="text-2xl font-semibold">$245.00</span>
                <span class="text-sm text-neutral-400 line-through">$295.00</span>
              </div>
              <p class="text-sm text-[#5c5952] leading-relaxed">
                Engineered with full-grain Italian materials, precision stitching, and lifetime hardware warranty. Built for collectors who refuse compromise.
              </p>
              <div class="flex flex-wrap gap-3 pt-2">
                <a href="/s/${storeSlug}/shop" class="px-8 py-4 bg-[#1a1917] text-white text-xs font-semibold uppercase tracking-[0.16em] rounded-lg hover:bg-[#33312d] transition-colors">
                  Shop Flagship
                </a>
                <a href="/s/${storeSlug}/cart" class="px-8 py-4 border border-[#1a1917] text-[#1a1917] text-xs font-semibold uppercase tracking-[0.16em] rounded-lg hover:bg-black/5 transition-colors">
                  View Cart
                </a>
              </div>
            </div>
          </div>
        </section>
      `,
    },
    {
      id: "split-story",
      label: "Split Brand Story",
      category: "Luxury Sections",
      content: `
        <section class="py-20 px-6 md:px-14 bg-white text-neutral-900">
          <div class="max-w-6xl mx-auto grid md:grid-cols-2 gap-14 items-center">
            <div class="space-y-5">
              <p class="text-[11px] font-semibold uppercase tracking-[0.2em] text-neutral-400">Our Philosophy</p>
              <h2 style="font-family: 'Playfair Display', serif;" class="text-3xl md:text-4xl font-semibold leading-tight">
                Fewer Things, Made Infinitely Better.
              </h2>
              <p class="text-neutral-600 leading-relaxed text-sm md:text-base">
                Every material is sourced directly from heritage workshops, tested across 40+ quality checkpoints, and backed by transparent craftsmanship.
              </p>
            </div>
            <div class="grid grid-cols-2 gap-4">
              <div class="p-6 rounded-2xl bg-[#f8f7f4] border border-neutral-200">
                <p class="text-3xl font-semibold mb-1">100%</p>
                <p class="text-xs text-neutral-500 uppercase tracking-wider">Traceable Origin</p>
              </div>
              <div class="p-6 rounded-2xl bg-[#f8f7f4] border border-neutral-200">
                <p class="text-3xl font-semibold mb-1">4.9/5</p>
                <p class="text-xs text-neutral-500 uppercase tracking-wider">Client Rating</p>
              </div>
              <div class="p-6 rounded-2xl bg-[#f8f7f4] border border-neutral-200">
                <p class="text-3xl font-semibold mb-1">48h</p>
                <p class="text-xs text-neutral-500 uppercase tracking-wider">Global Dispatch</p>
              </div>
              <div class="p-6 rounded-2xl bg-[#f8f7f4] border border-neutral-200">
                <p class="text-3xl font-semibold mb-1">30-Day</p>
                <p class="text-xs text-neutral-500 uppercase tracking-wider">Effortless Returns</p>
              </div>
            </div>
          </div>
        </section>
      `,
    },
    {
      id: "reviews-grid",
      label: "Client Testimonials",
      category: "Ecommerce",
      content: `
        <section class="py-20 px-6 md:px-14 bg-[#111111] text-white">
          <div class="max-w-6xl mx-auto">
            <div class="text-center max-w-xl mx-auto mb-14">
              <p class="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#c8a96e] mb-2">Verified Reviews</p>
              <h2 style="font-family: 'Playfair Display', serif;" class="text-3xl md:text-4xl font-semibold">Trusted by Discerning Collectors</h2>
            </div>
            <div class="grid md:grid-cols-3 gap-6">
              <div class="p-7 rounded-2xl bg-white/5 border border-white/10 space-y-4">
                <p class="text-[#c8a96e] text-sm tracking-widest">&#9733;&#9733;&#9733;&#9733;&#9733;</p>
                <p class="text-sm text-neutral-300 leading-relaxed">"Unmatched finishing and packaging. Easily rivals heritage European houses at three times the price."</p>
                <p class="text-xs font-semibold uppercase tracking-wider text-white/70">Elena R. &mdash; Verified Buyer</p>
              </div>
              <div class="p-7 rounded-2xl bg-white/5 border border-white/10 space-y-4">
                <p class="text-[#c8a96e] text-sm tracking-widest">&#9733;&#9733;&#9733;&#9733;&#9733;</p>
                <p class="text-sm text-neutral-300 leading-relaxed">"Arrived in 2 days. The attention to detail in every seam and proportion is extraordinary."</p>
                <p class="text-xs font-semibold uppercase tracking-wider text-white/70">Marcus T. &mdash; Verified Buyer</p>
              </div>
              <div class="p-7 rounded-2xl bg-white/5 border border-white/10 space-y-4">
                <p class="text-[#c8a96e] text-sm tracking-widest">&#9733;&#9733;&#9733;&#9733;&#9733;</p>
                <p class="text-sm text-neutral-300 leading-relaxed">"My third order this year. Consistent quality, effortless checkout, and responsive concierge."</p>
                <p class="text-xs font-semibold uppercase tracking-wider text-white/70">Nadia K. &mdash; Verified Buyer</p>
              </div>
            </div>
          </div>
        </section>
      `,
    },
    {
      id: "faq-section",
      label: "FAQ Accordion",
      category: "Ecommerce",
      content: `
        <section class="py-20 px-6 md:px-14 bg-white text-neutral-900">
          <div class="max-w-3xl mx-auto">
            <h2 style="font-family: 'Playfair Display', serif;" class="text-3xl font-semibold text-center mb-10">Frequently Asked Questions</h2>
            <div class="divide-y divide-neutral-200 border-y border-neutral-200">
              <details class="py-5 group" open>
                <summary class="flex items-center justify-between font-medium text-sm cursor-pointer list-none">
                  <span>How fast is shipping and order tracking?</span>
                  <span class="text-neutral-400">+</span>
                </summary>
                <p class="mt-3 text-sm text-neutral-600 leading-relaxed">All orders dispatch within 24–48 business hours with full end-to-end courier tracking sent directly to your email.</p>
              </details>
              <details class="py-5 group">
                <summary class="flex items-center justify-between font-medium text-sm cursor-pointer list-none">
                  <span>What is your return &amp; exchange policy?</span>
                  <span class="text-neutral-400">+</span>
                </summary>
                <p class="mt-3 text-sm text-neutral-600 leading-relaxed">We offer 30-day effortless returns and size exchanges on all unworn items in original packaging.</p>
              </details>
            </div>
          </div>
        </section>
      `,
    },
    {
      id: "two-col-flex",
      label: "2-Column Container",
      category: "Layout & Primitives",
      content: `
        <section class="py-12 px-6 md:px-14">
          <div class="max-w-6xl mx-auto grid md:grid-cols-2 gap-8">
            <div class="p-8 rounded-xl border border-neutral-200 bg-neutral-50 min-h-[140px]">
              <h3 class="text-lg font-semibold mb-2">Column One</h3>
              <p class="text-sm text-neutral-600">Drop content, images, or buttons here.</p>
            </div>
            <div class="p-8 rounded-xl border border-neutral-200 bg-neutral-50 min-h-[140px]">
              <h3 class="text-lg font-semibold mb-2">Column Two</h3>
              <p class="text-sm text-neutral-600">Customize spacing, borders, and typography freely.</p>
            </div>
          </div>
        </section>
      `,
    },
    {
      id: "cta-button",
      label: "Primary CTA Button",
      category: "Layout & Primitives",
      content: `
        <a href="/s/${storeSlug}/shop" class="inline-flex items-center justify-center px-7 py-3.5 bg-neutral-900 text-white text-xs font-semibold uppercase tracking-[0.16em] rounded-full hover:bg-neutral-800 transition-colors">
          Shop Now
        </a>
      `,
    },
    {
      id: "custom-code-block",
      label: "Custom HTML / CSS Embed",
      category: "Custom Code",
      content: `
        <div class="py-10 px-6 max-w-5xl mx-auto">
          <div class="rounded-2xl border border-neutral-200 p-8 bg-gradient-to-br from-neutral-900 to-neutral-800 text-white text-center">
            <p class="text-xs uppercase tracking-[0.2em] text-amber-300 mb-2">Custom Code Block</p>
            <h3 class="text-2xl font-semibold mb-2">Edit HTML &amp; CSS Directly</h3>
            <p class="text-sm text-neutral-300">Open the Code Inspector (&lt;/&gt;) in the top toolbar or ask Axes Agent to write custom widgets here.</p>
          </div>
        </div>
      `,
    },
  ];
}
