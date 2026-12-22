import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  AUDIT_ACTION_META,
  BUSINESS_ACTION_TYPES,
  SYSTEM_ACTION_TYPES,
} from "@/lib/audit";
import { getAdminSession } from "@/lib/auth";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const scope = (searchParams.get("scope") || "business").toLowerCase();
    const action = searchParams.get("action");
    const group = searchParams.get("group");
    const limitParam = Number(searchParams.get("limit") || "150");
    const take = Number.isFinite(limitParam)
      ? Math.min(Math.max(limitParam, 1), 300)
      : 150;

    // System scope (technical logs, raw DB events & JSON payloads) is ADMIN-only
    if (scope === "system") {
      const session = await getAdminSession();
      if (!session || session.role !== "ADMIN") {
        return NextResponse.json(
          { error: "Akses ditolak. Log sistem khusus Admin Sistem." },
          { status: 403 }
        );
      }

      let actionFilter: string[] | undefined;
      if (!group || group === "SYSTEM") {
        actionFilter = SYSTEM_ACTION_TYPES;
      } else if (group === "AUTH" || group === "CMS_CONFIG" || group === "OPERATIONAL") {
        actionFilter = Object.entries(AUDIT_ACTION_META)
          .filter(([, meta]) => meta.techGroup === group)
          .map(([key]) => key);
      } else if (group === "ALL_RAW") {
        actionFilter = undefined;
      }

      const logs = await prisma.auditLog.findMany({
        where: {
          ...(action && action !== "ALL"
            ? { action }
            : actionFilter && actionFilter.length > 0
              ? { action: { in: actionFilter } }
              : {}),
        },
        orderBy: { createdAt: "desc" },
        take,
      });

      return NextResponse.json({ logs });
    }

    // Business scope (operational/financial logs for cashier & owner) — strictly excludes SYSTEM events
    let allowedActions = BUSINESS_ACTION_TYPES;
    if (group && group !== "ALL") {
      allowedActions = Object.entries(AUDIT_ACTION_META)
        .filter(([, meta]) => meta.scope === "BUSINESS" && meta.group === group)
        .map(([key]) => key);
    }

    const whereAction =
      action && action !== "ALL" && BUSINESS_ACTION_TYPES.includes(action)
        ? { action }
        : { action: { in: allowedActions } };

    const logs = await prisma.auditLog.findMany({
      where: whereAction,
      select: {
        id: true,
        action: true,
        summary: true,
        actorName: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take,
    });

    return NextResponse.json({ logs });
  } catch (error) {
    console.error("[GET /api/admin/audit] Error:", error);
    return NextResponse.json(
      { error: "Gagal memuat catatan aktivitas." },
      { status: 500 }
    );
  }
}
