"use client";

import { useEffect, useRef, useState } from "react";
import grapesjs from "grapesjs";
import "grapesjs/dist/css/grapes.min.css";

export default function ZedwixBuilderPage() {
  const [editor, setEditor] = useState<any>(null);
  const [isSaving, setIsSaving] = useState(false);
  const editorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!editorRef.current) return;

    // Massively Expanded GrapesJS Configuration (Zedwix Core & Pro Features)
    const e = grapesjs.init({
      container: editorRef.current,
      fromElement: true,
      height: "100vh",
      width: "auto",
      storageManager: false, // Handled manually via Supabase JSON later
      panels: { defaults: [] }, 
      blockManager: {
        appendTo: "#blocks",
        blocks: [
          // 🧱 LAYOUT & STRUCTURE
          {
            id: 'container-flex',
            label: '<b>Flex Container</b>',
            category: 'Layout',
            content: `<div style="display: flex; padding: 20px; gap: 20px; min-height: 100px; background: rgba(255,255,255,0.05); border: 1px dashed #444;">Flex Container</div>`,
          },
          {
            id: 'columns-2',
            label: '<b>2 Columns</b>',
            category: 'Layout',
            content: `<div style="display: flex; gap: 20px; width: 100%;">
              <div style="flex: 1; padding: 20px; min-height: 50px; background: rgba(255,255,255,0.05);">Col 1</div>
              <div style="flex: 1; padding: 20px; min-height: 50px; background: rgba(255,255,255,0.05);">Col 2</div>
            </div>`,
          },
          {
            id: 'columns-3',
            label: '<b>3 Columns</b>',
            category: 'Layout',
            content: `<div style="display: flex; gap: 20px; width: 100%;">
              <div style="flex: 1; padding: 20px; min-height: 50px; background: rgba(255,255,255,0.05);">Col 1</div>
              <div style="flex: 1; padding: 20px; min-height: 50px; background: rgba(255,255,255,0.05);">Col 2</div>
              <div style="flex: 1; padding: 20px; min-height: 50px; background: rgba(255,255,255,0.05);">Col 3</div>
            </div>`,
          },

          // 📝 BASIC WIDGETS
          { id: 'heading', label: 'Heading', category: 'Basic', content: '<h1>Enter your heading</h1>' },
          { id: 'text', label: 'Text Editor', category: 'Basic', content: '<p>Enter your paragraph text here.</p>' },
          { id: 'image', label: 'Image', category: 'Basic', select: true, content: { type: 'image' }, activate: true },
          { id: 'video', label: 'Video (YouTube)', category: 'Basic', content: { type: 'video', src: 'https://www.youtube.com/embed/dQw4w9WgXcQ' } },
          { id: 'button', label: 'Button', category: 'Basic', content: '<a href="#" style="display: inline-block; padding: 10px 20px; background: #D4FF00; color: #000; text-decoration: none; font-weight: bold; border-radius: 5px;">Click Here</a>' },
          { id: 'divider', label: 'Divider', category: 'Basic', content: '<hr style="border: 0; border-top: 1px solid #444; margin: 20px 0;">' },
          { id: 'spacer', label: 'Spacer', category: 'Basic', content: '<div style="height: 50px;"></div>' },

          // 💎 ADVANCED / PRO WIDGETS
          { id: 'blockquote', label: 'Blockquote', category: 'Advanced', content: '<blockquote style="border-left: 4px solid #D4FF00; padding-left: 15px; font-style: italic; color: #ccc;">"Design is intelligence made visible."</blockquote>' },
          { id: 'map', label: 'Google Maps', category: 'Advanced', content: { type: 'map', style: { height: '300px' } } },
          { id: 'alert', label: 'Alert Box', category: 'Advanced', content: '<div style="padding: 15px; background: rgba(212, 255, 0, 0.1); border: 1px solid #D4FF00; color: #fff; border-radius: 5px;">This is an important alert message.</div>' },
          { id: 'gsap-hero', label: 'GSAP Animation Block', category: 'Advanced', content: '<div class="gsap-hero-gallery-wrapper" style="padding: 100px; background: #000; color: #fff; text-align: center; border: 2px dashed #D4FF00;"><h2>[ GSAP Animated Section ]</h2><p>Animations will initialize on frontend.</p></div>' },

          // 📋 FORMS (Lead Gen)
          { id: 'form-input', label: 'Text Input', category: 'Forms', content: '<input type="text" placeholder="Enter your name" style="padding: 10px; width: 100%; border: 1px solid #444; background: #222; color: #fff; border-radius: 4px; margin-bottom: 10px;" />' },
          { id: 'form-email', label: 'Email Input', category: 'Forms', content: '<input type="email" placeholder="Enter your email" style="padding: 10px; width: 100%; border: 1px solid #444; background: #222; color: #fff; border-radius: 4px; margin-bottom: 10px;" />' },
          { id: 'form-submit', label: 'Submit Button', category: 'Forms', content: '<button type="submit" style="padding: 12px 24px; background: #D4FF00; color: #000; font-weight: bold; border: none; cursor: pointer; width: 100%; border-radius: 4px;">Subscribe</button>' },

          // 🛒 ZEDWIX COMMERCE
          {
            id: 'product-grid',
            label: '<b>Product Grid (Live)</b>',
            category: 'Commerce',
            content: `
              <div class="zedwix-product-grid" data-store="demo-store-123" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 20px; padding: 20px; background: #fff; color: #000;">
                <div style="text-align: center; padding: 40px; color: #666;">Loading Live Products...</div>
              </div>
              <script>
                // This script executes inside the canvas (and on the live site) to fetch products
                (function(){
                  const grid = document.currentScript.previousElementSibling;
                  const storeSlug = "fashionest"; // Hardcoded for demo
                  fetch('/api/public/' + storeSlug + '/products?limit=4')
                    .then(res => res.json())
                    .then(res => {
                      const products = res.data || [];
                      if(products.length === 0) {
                        grid.innerHTML = '<div style="padding: 20px;">No products found in database.</div>';
                        return;
                      }
                      grid.innerHTML = products.map(p => \`
                        <div style="border: 1px solid #eee; padding: 10px; border-radius: 8px; text-align: center;">
                          <div style="height: 150px; background: #f5f5f5; margin-bottom: 10px; display:flex; align-items:center; justify-content:center;">
                            \${p.images && p.images[0] ? '<img src="'+p.images[0].url+'" style="max-height:100%; max-width:100%; object-fit:contain;" />' : 'No Image'}
                          </div>
                          <h3 style="font-size: 14px; margin: 0 0 5px 0;">\${p.name}</h3>
                          <p style="font-weight: bold; color: #000; margin: 0;">$\${p.price}</p>
                          <button style="margin-top: 10px; padding: 5px 10px; background: #000; color: #fff; border: none; cursor: pointer; width: 100%;">Add to Cart</button>
                        </div>
                      \`).join('');
                    }).catch(err => {
                      grid.innerHTML = '<div style="color:red;">Error loading products</div>';
                    });
                })();
              </script>
            `
          },
          { id: 'add-to-cart', label: 'Add To Cart Button', category: 'Commerce', content: '<button style="padding: 12px 24px; background: #fff; color: #000; font-weight: 800; border: none; cursor: pointer; border-radius: 99px;">ADD TO CART - $0.00</button>' },
        ]
      },
      styleManager: {
        appendTo: "#styles",
        sectors: [
          { name: "Layout (Flexbox & Grid)", open: true, buildProps: ["display", "flex-direction", "justify-content", "align-items", "flex-wrap", "gap"] },
          { name: "Spacing (Margin/Padding)", open: false, buildProps: ["width", "height", "max-width", "min-height", "margin", "padding"] },
          { name: "Typography", open: false, buildProps: ["font-family", "font-size", "font-weight", "letter-spacing", "color", "line-height", "text-align", "text-transform"] },
          { name: "Background & Borders", open: false, buildProps: ["background-color", "background-image", "border", "border-radius", "box-shadow"] },
          { name: "Advanced (Effects & Pos)", open: false, buildProps: ["opacity", "transition", "position", "z-index", "top", "right", "bottom", "left"] }
        ]
      },
      traitManager: { appendTo: "#traits" }
    });

    setEditor(e);
    return () => { if (e) e.destroy(); };
  }, []);

  const handlePublish = async () => {
    if (!editor) return;
    setIsSaving(true);
    
    // Extract everything exactly as Elementor does
    const html = editor.getHtml();
    const css = editor.getCss();
    const componentsJSON = editor.getComponents(); // The raw JSON schema
    const styleJSON = editor.getStyle(); // The raw JSON styles

    try {
      const response = await fetch('/api/builder/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId: '3c46e300-8cb4-49c0-9fde-0c30a8c2f1f4', // Needs a real store ID from the DB to avoid Foreign Key errors
          html,
          css,
          componentsJSON,
          styleJSON
        })
      });

      if (response.ok) {
        alert("Page Published to Supabase Backend successfully!");
      } else {
        alert("Failed to save to database. Make sure you run 'npx supabase db push'");
      }
    } catch (error) {
      console.error("Publish error:", error);
      alert("A network error occurred while publishing.");
    } finally {
      setIsSaving(false);
    }
  };

  const handlePreview = () => {
    // Open the live storefront renderer in a new tab
    window.open('/s/fashionest', '_blank');
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#121419] text-white">
      {/* LEFT SIDEBAR (The Elementor Replica Panel) */}
      <div className="w-[320px] h-full flex flex-col border-r border-zinc-800 bg-[#1d212a] shrink-0 shadow-2xl z-50">
        <div className="p-4 border-b border-zinc-800 flex items-center justify-between bg-[#15171c]">
          <h1 className="font-black text-sm tracking-widest text-[#D4FF00]">ZEDWIX BUILDER</h1>
          <div className="flex gap-2">
            <button 
              onClick={handlePreview}
              className="bg-zinc-800 hover:bg-zinc-700 text-white px-3 py-1.5 text-xs font-bold rounded transition-colors">
              Preview
            </button>
            <button 
              onClick={handlePublish}
              disabled={isSaving}
              className="bg-[#D4FF00] hover:bg-[#bce600] disabled:opacity-50 text-black px-4 py-1.5 text-xs font-bold rounded transition-colors">
              {isSaving ? "Saving..." : "Publish"}
            </button>
          </div>
        </div>
        
        {/* Accordion / Tab System */}
        <div className="flex-1 overflow-y-auto custom-scrollbar">
          
          <div className="p-3 text-[10px] font-bold text-zinc-500 uppercase tracking-widest bg-[#15171c] border-b border-zinc-800">
            1. Content & Widgets
          </div>
          <div id="blocks" className="p-3 grid grid-cols-2 gap-2 bg-[#1d212a]"></div>

          <div className="p-3 mt-2 text-[10px] font-bold text-zinc-500 uppercase tracking-widest bg-[#15171c] border-y border-zinc-800">
            2. Style & Design
          </div>
          <div id="styles" className="p-0 bg-[#1d212a]"></div>

          <div className="p-3 mt-2 text-[10px] font-bold text-zinc-500 uppercase tracking-widest bg-[#15171c] border-y border-zinc-800">
            3. Advanced (Classes, IDs, Links)
          </div>
          <div id="traits" className="p-3 bg-[#1d212a]"></div>

        </div>
      </div>

      {/* RIGHT CANVAS (Live Website View) */}
      <div className="flex-1 h-full bg-[#0a0b0e] relative flex flex-col">
        {/* Top Responsive Control Bar */}
        <div className="h-12 border-b border-zinc-800 flex items-center justify-center gap-6 bg-[#15171c]">
          <button className="text-zinc-500 hover:text-white transition-colors" onClick={() => editor?.setDevice('Desktop')} title="Desktop">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line></svg>
          </button>
          <button className="text-zinc-500 hover:text-white transition-colors" onClick={() => editor?.setDevice('Tablet')} title="Tablet">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="4" y="2" width="16" height="20" rx="2" ry="2"></rect><line x1="12" y1="18" x2="12.01" y2="18"></line></svg>
          </button>
          <button className="text-zinc-500 hover:text-white transition-colors" onClick={() => editor?.setDevice('Mobile portrait')} title="Mobile">
            <svg width="16" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"></rect><line x1="12" y1="18" x2="12.01" y2="18"></line></svg>
          </button>
        </div>

        {/* The GrapesJS Editor Frame */}
        <div className="flex-1 overflow-hidden p-8" ref={editorRef}>
          <div style={{ textAlign: "center", padding: "100px 20px", fontFamily: "sans-serif", color: "#fff" }}>
            <h1 style={{ fontSize: "3rem", margin: "0 0 20px 0" }}>ZEDWIX</h1>
            <p style={{ color: "#aaa" }}>Your canvas is ready. Drag and drop widgets from the left to build your site.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
