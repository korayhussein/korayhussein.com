// Google Drive Final Delivery Redirect (Edge Runtime)
// All crawler requests & image streams are served directly by the Cloudflare Worker to keep Vercel Fast Origin Transfer near 0.

export const config = {
  runtime: "edge"
};

const WORKER_BASE = "https://koray-gdrive-delivery.korayhussein.workers.dev";

export default function handler(request) {
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type"
      }
    });
  }
  const parsedUrl = new URL(request.url || "/", "https://korayhussein.com");
  const target = `${WORKER_BASE}/${parsedUrl.search}`;
  return new Response(null, {
    status: 302,
    headers: {
      "Location": target,
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=3600"
    }
  });
}
