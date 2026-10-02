import Link from "next/link";
import Image from "next/image";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 selection:bg-emerald-500 selection:text-white flex flex-col font-sans">
      {/* ─── Glassmorphism Navbar ─── */}
      <nav className="sticky top-0 z-50 border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-9 h-9 rounded-xl overflow-hidden bg-white p-1 border border-slate-700 shadow-md transition-transform group-hover:scale-105">
              <Image src="/logo.png" alt="ZedHub Logo" width={36} height={36} className="w-full h-full object-contain" />
            </div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-xl tracking-tight text-white">ZedHub</span>
              <span className="hidden sm:inline-block text-[10px] font-bold text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded-full border border-emerald-800/60 uppercase tracking-wider">
                COMMERCE OS
              </span>
            </div>
          </Link>

          <div className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-300">
            <a href="#features" className="hover:text-emerald-400 transition-colors">Features</a>
            <a href="#zed-assistant" className="hover:text-emerald-400 transition-colors">Zed Voice AI</a>
            <a href="#architecture" className="hover:text-emerald-400 transition-colors">Architecture</a>
            <a href="#pricing" className="hover:text-emerald-400 transition-colors">Pricing ($0)</a>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="text-xs sm:text-sm font-medium text-slate-300 hover:text-white px-3 py-2 rounded-lg transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/create-store"
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 font-bold text-xs sm:text-sm transition-all shadow-lg shadow-emerald-500/20 hover:shadow-emerald-500/30 flex items-center gap-1.5"
            >
              <span>Create Store</span>
              <span className="text-xs">→</span>
            </Link>
          </div>
        </div>
      </nav>

      {/* ─── Hero Section ─── */}
      <section className="relative pt-20 pb-28 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto flex flex-col items-center text-center overflow-hidden">
        {/* Ambient Radial Lights */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[350px] bg-gradient-to-tr from-emerald-500/15 via-teal-500/10 to-indigo-500/10 blur-[120px] pointer-events-none rounded-full" />

        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-900 border border-emerald-500/30 text-emerald-400 text-xs font-semibold uppercase tracking-wider mb-8 shadow-inner shadow-emerald-950/40 animate-fade-in">
          <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
          <span>PHASE 1: INSTANT SELF-SERVE ONBOARDING LIVE</span>
        </div>

        <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-white max-w-4xl leading-[1.1] mb-6">
          The Ultra-Fast E-Commerce Engine for{" "}
          <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 bg-clip-text text-transparent">
            Relentless Brands.
          </span>
        </h1>

        <p className="text-base sm:text-xl text-slate-400 max-w-2xl leading-relaxed mb-10">
          Shopify-grade multi-tenant platform with Medusa 2 architecture, 1-click WhatsApp checkout, and <strong>Zed</strong> — your autonomous voice-powered store manager. Zero subscription fees forever.
        </p>

        <div className="flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto mb-16">
          <Link
            href="/create-store"
            className="w-full sm:w-auto px-8 py-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 font-bold text-base transition-all shadow-xl shadow-emerald-500/25 flex items-center justify-center gap-2"
          >
            <span>🚀 Launch Your Store Free (30 Sec)</span>
          </Link>
          <Link
            href="/dashboard"
            className="w-full sm:w-auto px-6 py-4 rounded-xl border border-slate-700 hover:border-slate-500 bg-slate-900/60 hover:bg-slate-900 text-slate-200 font-semibold text-base transition-all flex items-center justify-center gap-2"
          >
            <span>Open Merchant Console</span>
            <span>→</span>
          </Link>
        </div>

        {/* Live Metrics Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl w-full border-t border-slate-800/80 pt-10 text-left">
          <div className="p-4 rounded-xl bg-slate-900/30 border border-slate-800/50">
            <span className="text-2xl font-extrabold text-white block">30 Sec</span>
            <span className="text-xs text-slate-400 font-medium">From Idea to Live Store</span>
          </div>
          <div className="p-4 rounded-xl bg-slate-900/30 border border-slate-800/50">
            <span className="text-2xl font-extrabold text-emerald-400 block">$0 / mo</span>
            <span className="text-xs text-slate-400 font-medium">Free Hosting Forever</span>
          </div>
          <div className="p-4 rounded-xl bg-slate-900/30 border border-slate-800/50">
            <span className="text-2xl font-extrabold text-white block">Medusa 2</span>
            <span className="text-xs text-slate-400 font-medium">Headless Architecture</span>
          </div>
          <div className="p-4 rounded-xl bg-slate-900/30 border border-slate-800/50">
            <span className="text-2xl font-extrabold text-teal-300 block">Zed Voice AI</span>
            <span className="text-xs text-slate-400 font-medium">Multilingual Store Copilot</span>
          </div>
        </div>
      </section>

      {/* ─── Zed Voice AI Highlight ─── */}
      <section id="zed-assistant" className="py-20 bg-slate-900/40 border-y border-slate-800/80 relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-950/70 border border-emerald-800/50 text-emerald-400 text-xs font-semibold mb-4">
                🎙️ AUTONOMOUS VOICE MANAGER
              </div>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight mb-4">
                Meet Zed: Your Store Manager That Takes Spoken Orders.
              </h2>
              <p className="text-slate-400 text-base leading-relaxed mb-6">
                No more digging through complex admin panels on small mobile screens. Talk directly to Zed in <strong>English, Urdu (اردو), or Hindi (हिन्दी)</strong>.
              </p>

              <div className="space-y-3.5">
                <div className="flex items-start gap-3">
                  <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-xs mt-0.5">✓</div>
                  <div className="text-sm text-slate-300">
                    <strong>Full Catalog CRUD:</strong> "Create a Summer Collection category and add 20 stock to the Blue Linen Shirt."
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-xs mt-0.5">✓</div>
                  <div className="text-sm text-slate-300">
                    <strong>Real-Time Analytics:</strong> "What is today's revenue and which items need packing?"
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-xs mt-0.5">✓</div>
                  <div className="text-sm text-slate-300">
                    <strong>Granular Merchant Permissions:</strong> Toggle category editing, price modifications, or screen navigation in Settings.
                  </div>
                </div>
              </div>
            </div>

            {/* Mock Voice Assistant Interactive Visual Card */}
            <div className="rounded-2xl border border-slate-700/80 bg-slate-950 p-6 shadow-2xl relative overflow-hidden">
              <div className="flex items-center justify-between pb-4 border-b border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 font-bold">
                    Z
                  </div>
                  <div>
                    <div className="font-bold text-sm text-white">Zed Voice AI</div>
                    <div className="text-xs text-emerald-400">Gemini 3.8 Flash • Online</div>
                  </div>
                </div>
                <span className="text-xs bg-slate-800 text-slate-300 px-2.5 py-1 rounded-full font-mono">
                  v1.8.0
                </span>
              </div>

              <div className="space-y-4 py-6 text-xs sm:text-sm">
                <div className="flex justify-end">
                  <div className="bg-emerald-600 text-white px-4 py-2.5 rounded-2xl rounded-tr-none max-w-xs shadow">
                    "What's today's revenue and do I have any out-of-stock items?"
                  </div>
                </div>
                <div className="flex justify-start">
                  <div className="bg-slate-900 border border-slate-800 text-slate-200 px-4 py-3 rounded-2xl rounded-tl-none max-w-sm space-y-2">
                    <p className="leading-relaxed">
                      "Today's revenue is <strong>Rs. 48,200</strong> across 14 orders. You have 1 item out of stock: <em>Classic Minimal Tee (Size L)</em>. Would you like me to update its stock?"
                    </p>
                    <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
                      <span>✓ Function executed in 310ms</span>
                      <span className="text-emerald-400">Spoken aloud in Urdu & English</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
                <span>Integrated into Android & Web</span>
                <Link href="/create-store" className="text-emerald-400 hover:underline font-medium">
                  Try it on your store →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Platform Features Grid ─── */}
      <section id="features" className="py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h2 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight mb-4">
            Built to Outperform Traditional Platforms
          </h2>
          <p className="text-slate-400 text-base">
            Everything you need to run a high-volume direct-to-consumer store with zero infrastructure overhead.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 rounded-2xl border border-slate-800 bg-slate-900/50 hover:border-slate-700 transition-colors">
            <div className="text-3xl mb-4">⚡</div>
            <h3 className="font-bold text-lg text-white mb-2">30-Second Self-Serve Setup</h3>
            <p className="text-slate-400 text-xs sm:text-sm leading-relaxed">
              No developer required. Pick your store name, customize your currency, and start taking customer orders immediately.
            </p>
          </div>

          <div className="p-6 rounded-2xl border border-slate-800 bg-slate-900/50 hover:border-slate-700 transition-colors">
            <div className="text-3xl mb-4">💬</div>
            <h3 className="font-bold text-lg text-white mb-2">1-Click WhatsApp Checkout</h3>
            <p className="text-slate-400 text-xs sm:text-sm leading-relaxed">
              Dramatically reduce cart abandonment by letting mobile shoppers send orders directly into your WhatsApp business chat.
            </p>
          </div>

          <div className="p-6 rounded-2xl border border-slate-800 bg-slate-900/50 hover:border-slate-700 transition-colors">
            <div className="text-3xl mb-4">🛡️</div>
            <h3 className="font-bold text-lg text-white mb-2">PostgreSQL Stock Locking</h3>
            <p className="text-slate-400 text-xs sm:text-sm leading-relaxed">
              Bulletproof row-level atomic locks prevent overselling during flash sales, viral drops, and simultaneous checkouts.
            </p>
          </div>

          <div className="p-6 rounded-2xl border border-slate-800 bg-slate-900/50 hover:border-slate-700 transition-colors">
            <div className="text-3xl mb-4">🔔</div>
            <h3 className="font-bold text-lg text-white mb-2">Free Multi-Channel Alerts</h3>
            <p className="text-slate-400 text-xs sm:text-sm leading-relaxed">
              Instant alerts sent to Telegram, WhatsApp Cloud API, and Email on every single order without paying third-party fees.
            </p>
          </div>

          <div className="p-6 rounded-2xl border border-slate-800 bg-slate-900/50 hover:border-slate-700 transition-colors">
            <div className="text-3xl mb-4">📱</div>
            <h3 className="font-bold text-lg text-white mb-2">Native Android Manager</h3>
            <p className="text-slate-400 text-xs sm:text-sm leading-relaxed">
              Manage your business on the move with offline sync, sound notifications on sales, and the floating Zed voice assistant.
            </p>
          </div>

          <div className="p-6 rounded-2xl border border-slate-800 bg-slate-900/50 hover:border-slate-700 transition-colors">
            <div className="text-3xl mb-4">🚀</div>
            <h3 className="font-bold text-lg text-white mb-2">100% Free Forever</h3>
            <p className="text-slate-400 text-xs sm:text-sm leading-relaxed">
              Hosted on enterprise edge infrastructure (Supabase Free, Cloudflare R2, Vercel) so you never get surprised by monthly bills.
            </p>
          </div>
        </div>
      </section>

      {/* ─── Bottom CTA ─── */}
      <section id="pricing" className="py-20 border-t border-slate-800 bg-gradient-to-b from-slate-950 to-slate-900">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <h2 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight mb-4">
            Launch Your E-Commerce Store Today
          </h2>
          <p className="text-slate-400 text-base max-w-xl mx-auto mb-8">
            Join the new standard of online commerce. No setup fee. No credit card required. Free forever.
          </p>
          <Link
            href="/create-store"
            className="inline-flex px-8 py-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 font-bold text-base transition-all shadow-xl shadow-emerald-500/25"
          >
            Create Your Free Store Now →
          </Link>
        </div>
      </section>

      {/* ─── Footer ─── */}
      <footer className="border-t border-slate-900 py-8 px-4 text-center text-xs text-slate-500">
        <div className="flex items-center justify-center gap-2 mb-2">
          <Image src="/logo.png" alt="ZedHub" width={18} height={18} className="rounded" />
          <span className="font-bold text-slate-300">ZedHub Platform</span>
        </div>
        <p>© 2026 ZedHub. All rights reserved. Self-serve open-source commerce engine.</p>
      </footer>
    </div>
  );
}
