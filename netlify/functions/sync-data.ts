import type { Config } from "@netlify/functions";
import { eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { appData } from "../../db/schema.js";

const DATA_ID = "global";

function emptyData() {
  return { products: [], sales: [], movements: [], _meta: { updatedAt: null } };
}

function normalizeData(value: unknown) {
  const data = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return {
    products: Array.isArray(data.products) ? data.products : [],
    sales: Array.isArray(data.sales) ? data.sales : [],
    movements: Array.isArray(data.movements) ? data.movements : [],
    _meta:
      data._meta && typeof data._meta === "object"
        ? { updatedAt: (data._meta as Record<string, unknown>).updatedAt || null }
        : { updatedAt: null },
  };
}

export default async (req: Request) => {
  if (req.method === "GET") {
    const [row] = await db.select().from(appData).where(eq(appData.id, DATA_ID)).limit(1);
    return Response.json(row ? normalizeData(row.data) : emptyData());
  }

  if (req.method === "PUT") {
    const payload = normalizeData(await req.json().catch(() => emptyData()));
    const [row] = await db
      .insert(appData)
      .values({ id: DATA_ID, data: payload, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: appData.id,
        set: { data: payload, updatedAt: new Date() },
      })
      .returning();

    return Response.json(normalizeData(row.data));
  }

  return new Response("Method not allowed", { status: 405 });
};

export const config: Config = {
  path: "/api/sync-data",
};
