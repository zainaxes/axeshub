import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin"; 

export async function POST(req: Request) {
  try {
    const data = await req.json();
    const { html, css, componentsJSON, styleJSON, storeId } = data;

    // We use the admin client because this route acts as the secure server environment
    const supabase = createAdminClient();

    // Upsert the page data into the newly created builder_pages table
    const { data: result, error } = await supabase
      .from('builder_pages')
      .upsert({ 
        store_id: storeId, 
        page_slug: 'home', 
        page_name: 'Home',
        html, 
        css, 
        components_json: componentsJSON, 
        styles_json: styleJSON 
      }, { onConflict: 'store_id, page_slug' });

    if (error) {
      console.error("Supabase Error saving page:", error);
      throw error;
    }
    
    console.log("DB SAVE SUCCESS: Page saved to builder_pages for store:", storeId);

    return NextResponse.json({ success: true, message: "Page saved to Supabase successfully!" });
  } catch (error) {
    console.error("Save Error:", error);
    return NextResponse.json({ success: false, error: "Failed to save page data" }, { status: 500 });
  }
}
