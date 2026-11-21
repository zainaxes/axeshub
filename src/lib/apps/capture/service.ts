import { SupabaseClient } from "@supabase/supabase-js";

export type FormType = "newsletter" | "contact" | "discount_request" | "survey" | "custom";
export type FormStatus = "draft" | "active" | "paused" | "archived";
export type PlacementType = "popup_modal" | "slide_in_drawer" | "announcement_bar" | "embedded_inline";
export type TriggerType = "immediate" | "delay" | "scroll_percentage" | "exit_intent";
export type FrequencyRule = "always" | "once_per_session" | "once_per_visitor" | "days_between";
export type DeviceTarget = "all" | "desktop_only" | "mobile_only";
export type FieldType = "text" | "email" | "tel" | "textarea" | "select" | "checkbox" | "consent_checkbox";
export type SubmissionStatus = "unread" | "reviewed" | "archived" | "spam";

export interface CaptureForm {
  id: string;
  store_id: string;
  name: string;
  form_type: FormType;
  status: FormStatus;
  headline: string;
  subheadline?: string | null;
  button_text: string;
  success_message: string;
  discount_code?: string | null;
  created_at: string;
  updated_at: string;
  placement?: CapturePlacement | null;
  fields?: CaptureField[];
}

export interface CapturePlacement {
  id: string;
  store_id: string;
  form_id: string;
  placement_type: PlacementType;
  trigger_type: TriggerType;
  trigger_value: number;
  frequency_rule: FrequencyRule;
  frequency_days: number;
  target_urls: string[];
  device_target: DeviceTarget;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CaptureField {
  id: string;
  store_id: string;
  form_id: string;
  field_key: string;
  label: string;
  field_type: FieldType;
  placeholder?: string | null;
  is_required: boolean;
  options?: any;
  sort_order: number;
  created_at: string;
}

export interface CaptureSubmission {
  id: string;
  store_id: string;
  form_id: string;
  customer_id?: string | null;
  email: string;
  submitted_data: Record<string, any>;
  consent_granted: boolean;
  consent_text?: string | null;
  consent_timestamp: string;
  ip_hash?: string | null;
  status: SubmissionStatus;
  created_at: string;
}

export interface ConsentRecord {
  id: string;
  store_id: string;
  submission_id?: string | null;
  customer_id?: string | null;
  email: string;
  purpose: string;
  consent_text: string;
  consent_version: string;
  status: "granted" | "withdrawn";
  granted_at: string;
  withdrawn_at?: string | null;
}

export interface CaptureAnalytics {
  activeFormsCount: number;
  totalSubmissionsCount: number;
  totalConsentRecordsCount: number;
  recentSubmissions: CaptureSubmission[];
}

export class CaptureService {
  constructor(private supabase: SupabaseClient) {}

  /**
   * List forms with their placements
   */
  async getForms(
    storeId: string,
    options?: { status?: FormStatus }
  ): Promise<CaptureForm[]> {
    let query = this.supabase
      .from("capture_forms")
      .select("*, placement:capture_placements(*)")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false });

    if (options?.status) {
      query = query.eq("status", options.status);
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data || []) as CaptureForm[];
  }

  /**
   * Get single form with fields and placement
   */
  async getFormWithDetails(
    storeId: string,
    formId: string
  ): Promise<CaptureForm | null> {
    const { data: form, error } = await this.supabase
      .from("capture_forms")
      .select("*, placement:capture_placements(*), fields:capture_fields(*)")
      .eq("store_id", storeId)
      .eq("id", formId)
      .maybeSingle();

    if (error || !form) return null;

    if (form.fields) {
      form.fields.sort((a: CaptureField, b: CaptureField) => a.sort_order - b.sort_order);
    }

    return form as CaptureForm;
  }

  /**
   * Create a new capture form with default placement and email field
   */
  async createForm(
    storeId: string,
    params: {
      name: string;
      formType?: FormType;
      headline: string;
      subheadline?: string | null;
      buttonText?: string;
      successMessage?: string;
      discountCode?: string | null;
      placementType?: PlacementType;
      triggerType?: TriggerType;
      triggerValue?: number;
    }
  ): Promise<CaptureForm> {
    const { data: form, error: formErr } = await this.supabase
      .from("capture_forms")
      .insert({
        store_id: storeId,
        name: params.name.trim(),
        form_type: params.formType || "newsletter",
        headline: params.headline.trim(),
        subheadline: params.subheadline?.trim() || null,
        button_text: params.buttonText?.trim() || "Subscribe",
        success_message: params.successMessage?.trim() || "Thank you for subscribing!",
        discount_code: params.discountCode?.trim() || null,
        status: "active",
      })
      .select()
      .single();

    if (formErr) throw formErr;

    // Create default placement
    await this.supabase.from("capture_placements").insert({
      store_id: storeId,
      form_id: form.id,
      placement_type: params.placementType || "popup_modal",
      trigger_type: params.triggerType || "delay",
      trigger_value: params.triggerValue ?? 5,
      frequency_rule: "once_per_visitor",
      frequency_days: 7,
      target_urls: ["*"],
      device_target: "all",
      is_active: true,
    });

    // Create default email field
    await this.supabase.from("capture_fields").insert({
      store_id: storeId,
      form_id: form.id,
      field_key: "email",
      label: "Email Address",
      field_type: "email",
      placeholder: "name@example.com",
      is_required: true,
      sort_order: 1,
    });

    return (await this.getFormWithDetails(storeId, form.id))!;
  }

  /**
   * Update form settings & placement
   */
  async updateForm(
    storeId: string,
    formId: string,
    params: Partial<{
      name: string;
      status: FormStatus;
      headline: string;
      subheadline: string | null;
      button_text: string;
      success_message: string;
      discount_code: string | null;
    }>
  ): Promise<CaptureForm> {
    const { data, error } = await this.supabase
      .from("capture_forms")
      .update({
        ...params,
        updated_at: new Date().toISOString(),
      })
      .eq("store_id", storeId)
      .eq("id", formId)
      .select()
      .single();

    if (error) throw error;
    return (await this.getFormWithDetails(storeId, formId))!;
  }

  /**
   * Update placement targeting
   */
  async updatePlacement(
    storeId: string,
    formId: string,
    params: Partial<Omit<CapturePlacement, "id" | "store_id" | "form_id" | "created_at" | "updated_at">>
  ): Promise<CapturePlacement> {
    const { data, error } = await this.supabase
      .from("capture_placements")
      .update({
        ...params,
        updated_at: new Date().toISOString(),
      })
      .eq("store_id", storeId)
      .eq("form_id", formId)
      .select()
      .single();

    if (error) throw error;
    return data as CapturePlacement;
  }

  /**
   * Evaluate whether placement should display based on URL, device, and frequency rules
   */
  static evaluatePlacementEligibility(
    placement: CapturePlacement,
    context: {
      currentPath: string;
      isMobile: boolean;
      alreadyDismissedOrSubmitted: boolean;
    }
  ): boolean {
    if (!placement.is_active) return false;

    // Frequency check
    if (context.alreadyDismissedOrSubmitted && placement.frequency_rule !== "always") {
      return false;
    }

    // Device check
    if (placement.device_target === "desktop_only" && context.isMobile) {
      return false;
    }
    if (placement.device_target === "mobile_only" && !context.isMobile) {
      return false;
    }

    // URL targeting check
    const patterns = placement.target_urls || ["*"];
    if (patterns.includes("*")) {
      return true;
    }

    return patterns.some((pattern) => {
      if (pattern.endsWith("*")) {
        const prefix = pattern.slice(0, -1);
        return context.currentPath.startsWith(prefix);
      }
      return context.currentPath === pattern;
    });
  }

  /**
   * Submit form with honeypot spam protection, consent ledger entry, and incentive fulfillment
   */
  async submitForm(
    storeId: string,
    params: {
      formId: string;
      email: string;
      submittedData?: Record<string, any>;
      consentGranted: boolean;
      consentText?: string;
      honeypotField?: string | null;
      ipHash?: string | null;
      customerId?: string | null;
    }
  ): Promise<{
    success: boolean;
    discountCode?: string | null;
    message: string;
    submissionId?: string;
    isSpam?: boolean;
  }> {
    // 1. Honeypot check: If invisible bot field has content, mark as spam
    const isSpam = Boolean(params.honeypotField && params.honeypotField.trim().length > 0);

    const email = params.email.trim().toLowerCase();
    if (!email || !email.includes("@")) {
      throw new Error("A valid email address is required");
    }

    // Fetch form
    const form = await this.getFormWithDetails(storeId, params.formId);
    if (!form || form.status !== "active") {
      throw new Error("This form is currently not active");
    }

    const consentText =
      params.consentText ||
      "I agree to receive email marketing communications and special offers.";

    // Insert submission
    const { data: submission, error: subErr } = await this.supabase
      .from("capture_submissions")
      .insert({
        store_id: storeId,
        form_id: form.id,
        customer_id: params.customerId || null,
        email,
        submitted_data: params.submittedData || {},
        consent_granted: params.consentGranted,
        consent_text: consentText,
        ip_hash: params.ipHash || null,
        status: isSpam ? "spam" : "unread",
      })
      .select()
      .single();

    if (subErr) throw subErr;

    // Record GDPR consent ledger if consent granted and not spam
    if (params.consentGranted && !isSpam) {
      await this.supabase.from("consent_records").insert({
        store_id: storeId,
        submission_id: submission.id,
        customer_id: params.customerId || null,
        email,
        purpose: "marketing_email",
        consent_text: consentText,
        consent_version: "v1.0",
        status: "granted",
      });
    }

    return {
      success: true,
      discountCode: isSpam ? null : form.discount_code,
      message: form.success_message,
      submissionId: submission.id,
      isSpam,
    };
  }

  /**
   * List submissions for store
   */
  async getSubmissions(
    storeId: string,
    options?: { formId?: string; status?: SubmissionStatus; limit?: number }
  ): Promise<CaptureSubmission[]> {
    let query = this.supabase
      .from("capture_submissions")
      .select("*")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false });

    if (options?.formId) {
      query = query.eq("form_id", options.formId);
    }
    if (options?.status) {
      query = query.eq("status", options.status);
    }
    if (options?.limit) {
      query = query.limit(options.limit);
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data || []) as CaptureSubmission[];
  }

  /**
   * Export submissions as RFC 4180 CSV
   */
  async exportSubmissionsCSV(storeId: string, formId?: string): Promise<string> {
    const submissions = await this.getSubmissions(storeId, { formId, limit: 500 });
    const headers = ["Submission ID", "Email", "Date", "Consent Granted", "Status", "Additional Fields"];
    const rows = submissions.map((s) => [
      s.id,
      s.email,
      s.created_at,
      s.consent_granted ? "YES" : "NO",
      s.status,
      JSON.stringify(s.submitted_data || {}).replace(/"/g, '""'),
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map((row) => row.map((val) => `"${val}"`).join(",")),
    ].join("\n");

    return csvContent;
  }

  /**
   * Get aggregated capture analytics
   */
  async getCaptureAnalytics(storeId: string): Promise<CaptureAnalytics> {
    const { count: formsCount } = await this.supabase
      .from("capture_forms")
      .select("*", { count: "exact", head: true })
      .eq("store_id", storeId)
      .eq("status", "active");

    const { count: subsCount } = await this.supabase
      .from("capture_submissions")
      .select("*", { count: "exact", head: true })
      .eq("store_id", storeId);

    const { count: consentCount } = await this.supabase
      .from("consent_records")
      .select("*", { count: "exact", head: true })
      .eq("store_id", storeId)
      .eq("status", "granted");

    const recent = await this.getSubmissions(storeId, { limit: 10 });

    return {
      activeFormsCount: formsCount || 0,
      totalSubmissionsCount: subsCount || 0,
      totalConsentRecordsCount: consentCount || 0,
      recentSubmissions: recent,
    };
  }
}
