import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { BackupEngine } from "@/lib/connectors/engine";
import { ConnectorRegistry } from "@/lib/connectors/registry";

export const dynamic = "force-dynamic";
export const maxDuration = 300; // 5 minutes max duration for serverless/edge

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization");
    const cronSecret = process.env.CRON_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      const urlSecret = request.nextUrl.searchParams.get("key");
      if (urlSecret !== cronSecret) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
    }

    const adminClient = createAdminClient();
    const now = new Date();

    // 1. Fetch enabled backup schedules
    const { data: schedules, error: schedErr } = await adminClient
      .from("store_backup_schedules")
      .select("*")
      .eq("is_enabled", true);

    if (schedErr) {
      return NextResponse.json({ error: schedErr.message }, { status: 500 });
    }

    if (!schedules || schedules.length === 0) {
      return NextResponse.json({ message: "No active backup schedules found", processed: 0 });
    }

    const results: Array<{
      storeId: string;
      status: "success" | "skipped" | "failed";
      backupId?: string;
      error?: string;
    }> = [];

    const engine = new BackupEngine(adminClient);
    const registry = new ConnectorRegistry(adminClient);

    for (const schedule of schedules) {
      const lastRun = schedule.last_run_at ? new Date(schedule.last_run_at) : null;
      let isDue = false;

      if (!lastRun) {
        isDue = true;
      } else {
        const diffHours = (now.getTime() - lastRun.getTime()) / (1000 * 60 * 60);
        switch (schedule.frequency) {
          case "daily":
            isDue = diffHours >= 23;
            break;
          case "weekly":
            isDue = diffHours >= 24 * 6.8;
            break;
          case "fortnightly":
            isDue = diffHours >= 24 * 13.8;
            break;
          case "monthly":
            isDue = diffHours >= 24 * 27.8;
            break;
          default:
            isDue = diffHours >= 23;
        }
      }

      if (!isDue) {
        results.push({ storeId: schedule.store_id, status: "skipped" });
        continue;
      }

      try {
        // Run backup
        const backupResult = await engine.createBackup({
          storeId: schedule.store_id,
          backupType: "scheduled",
        });

        // Update schedule run timestamp
        await adminClient
          .from("store_backup_schedules")
          .update({
            last_run_at: now.toISOString(),
            updated_at: now.toISOString(),
          })
          .eq("id", schedule.id);

        // Retention enforcement: clean up oldest backups beyond retention_count
        const retentionLimit = schedule.retention_count || 10;
        const { data: storeBackups } = await adminClient
          .from("store_backups")
          .select("id, storage_object_path, provider")
          .eq("store_id", schedule.store_id)
          .order("created_at", { ascending: false });

        if (storeBackups && storeBackups.length > retentionLimit) {
          const excessBackups = storeBackups.slice(retentionLimit);
          for (const oldBackup of excessBackups) {
            try {
              const adapter = await registry.getAdapter(schedule.store_id, oldBackup.provider as any);
              await adapter.deleteBackupObject(oldBackup.storage_object_path);
            } catch (delStorageErr: any) {
              console.warn("Failed to delete expired remote backup object:", delStorageErr.message);
            }
            await adminClient
              .from("store_backups")
              .delete()
              .eq("id", oldBackup.id);
          }
        }

        results.push({
          storeId: schedule.store_id,
          status: "success",
          backupId: backupResult.id,
        });
      } catch (backupErr: any) {
        console.error(`Scheduled backup failed for store ${schedule.store_id}:`, backupErr);
        results.push({
          storeId: schedule.store_id,
          status: "failed",
          error: backupErr.message,
        });
      }
    }

    return NextResponse.json({
      message: "Scheduled backups evaluation completed",
      processed: results.length,
      results,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
