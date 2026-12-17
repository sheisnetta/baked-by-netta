import { productionDeploy } from "../deploy-mode.mjs";
import { getStore } from "@netlify/blobs";

export default async (request) => {
  if (request.method !== "GET") {
    return new Response("Method not allowed", { status: 405 });
  }

  try {
    const store = getStore({name:productionDeploy?"baked-by-netta-reviews":"baked-by-netta-reviews-test",consistency:"strong"});
    const { blobs } = await store.list({ prefix: "review-" });
    const reviews = [];

    for (const blob of blobs) {
      const item = await store.get(blob.key, { type: "json" });
      if (!item) continue;
      const id=String(item.id||"");
      const saved=/^[A-Za-z0-9_-]{1,100}$/.test(id)
        ? await store.get("owner-reply-"+id+".json",{type:"json"}) : null;
      const ownerReply=saved&&typeof saved.text==="string"&&saved.text.trim()?{text:saved.text,updatedAt:saved.updatedAt}:null;
      reviews.push({...item,ownerReply});
    }

    reviews.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    return Response.json(
      { reviews },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return Response.json(
      { reviews: [], error: "Reviews are temporarily unavailable." },
      { status: 503 }
    );
  }
};
