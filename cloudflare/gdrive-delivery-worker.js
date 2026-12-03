// Google Drive Final Delivery Crawler & CORS Streaming Proxy (Cloudflare Workers)
// Crawls public/anyone-with-link Google Drive folders into Looks, Tones, Sub-Looks & Grid Layouts

function extractFolderId(rawInput) {
  if (!rawInput) return "";
  const str = String(rawInput).trim();
  const folderMatch = str.match(/\/folders\/([a-zA-Z0-9_-]+)/i);
  if (folderMatch && folderMatch[1]) return folderMatch[1];
  const idParamMatch = str.match(/[?&]id=([a-zA-Z0-9_-]+)/i);
  if (idParamMatch && idParamMatch[1]) return idParamMatch[1];
  if (/^[a-zA-Z0-9_-]{10,80}$/.test(str)) return str;
  return "";
}

function decodeHtmlEntities(str) {
  return String(str || "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/gi, "'");
}

function detectDeliveryTone(rawName) {
  if (!rawName) return null;
  const s = String(rawName).trim().toLowerCase().replace(/[^a-z0-9&+ -]/g, " ");
  if (/\b(bnw[ -]*faded?|faded?[ -]*bnw|bnwfaded|fadedbnw|faded|matte|vintage)\b/i.test(s)) {
    return { key: "bnw-faded", label: "Faded B&W", short: "FADED", order: 3 };
  }
  if (/\b(high[ -]*key|highkey)\b/i.test(s)) {
    return { key: "high-key", label: "High Key", short: "HIGH KEY", order: 4 };
  }
  if (/\b(bnw|b[&/]?w|bw|black[ -]*(and|&)[ -]*white|monochrome|mono|greyscale|grayscale)\b/i.test(s)) {
    return { key: "bnw", label: "Black & White", short: "BNW", order: 2 };
  }
  if (/\b(warm|sepia|golden)\b/i.test(s)) {
    return { key: "warm", label: "Warm Tone", short: "WARM", order: 5 };
  }
  if (/\b(colou?rs?|rgb|original|natural)\b/i.test(s)) {
    return { key: "colour", label: "Colour", short: "COLOUR", order: 1 };
  }
  return null;
}

function isGridFilename(filename) {
  return /(^|[\s_-])grid([\s_.-]|\d|$)/i.test(String(filename || ""));
}

function isDigitalsFolderName(rawName) {
  const s = String(rawName || "").trim();
  if (!s) return false;
  return /^(?:\d+[_\s.-]*)?(?:agency\s+|raw\s+|unedited\s+|client\s+)?(?:digitals?|polaroids?)(?:\s*(?:&|and|\+|\/|-)\s*(?:digitals?|polaroids?))?$/i.test(s);
}

function isSupportedImageFile(filename) {
  const fn = String(filename || "").trim();
  if (!fn || fn.startsWith(".") || /^thumbs\.db$/i.test(fn)) return false;
  if (/\.(zip|rar|7z|pdf|psd|psb|dng|cr2|cr3|nef|arw|raf|orf|rw2|xmp|txt|md)$/i.test(fn)) return false;
  return /\.(jpe?g|png|webp|avif|heic|tiff?|gif)$/i.test(fn) || !fn.includes(".");
}

function naturalSortStrings(a, b) {
  return String(a || "").localeCompare(String(b || ""), undefined, { numeric: true, sensitivity: "base" });
}

async function fetchEmbeddedFolderEntries(folderId) {
  const url = `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(folderId)}`;
  const res = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; KorayHusseinGallery/1.0)"
    }
  });
  if (!res.ok) {
    throw new Error(`Google Drive folder request failed (${res.status}). Ensure folder sharing is set to "Anyone with the link".`);
  }
  const html = await res.text();
  if (/accounts\.google\.com\/ServiceLogin/i.test(html)) {
    throw new Error('This Google Drive folder is private. Change sharing to "Anyone with the link" to preview it.');
  }

  const re = /href="https:\/\/drive\.google\.com\/(drive\/folders\/|file\/d\/)([^"/?]+)[^"]*"[\s\S]*?<div class="flip-entry-title">([^<]+)<\/div>/g;
  const entries = [];
  const seen = new Set();
  let match;
  while ((match = re.exec(html)) !== null) {
    const isFolder = match[1].includes("folders");
    const id = match[2];
    const title = decodeHtmlEntities(match[3]).trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    entries.push({ isFolder, id, title });
  }
  entries.sort((a, b) => {
    if (a.isFolder !== b.isFolder) return a.isFolder ? -1 : 1;
    return naturalSortStrings(a.title, b.title);
  });
  return entries;
}

async function crawlDriveTree(rootFolderId, mode = "delivery") {
  const isDigitalsMode = mode === "digitals";
  const collectedFiles = [];
  const visited = new Set([rootFolderId]);
  const MAX_DEPTH = 4;
  const CONCURRENCY = 4;
  let effectiveFolderId = rootFolderId;

  const topEntries = await fetchEmbeddedFolderEntries(rootFolderId);
  const digitalsSubfolders = topEntries.filter(e => e.isFolder && isDigitalsFolderName(e.title));
  const queue = [];

  if (isDigitalsMode && digitalsSubfolders.length > 0) {
    if (digitalsSubfolders.length === 1) {
      effectiveFolderId = digitalsSubfolders[0].id;
    }
    digitalsSubfolders.forEach(entry => {
      visited.add(entry.id);
      queue.push({
        folderId: entry.id,
        pathParts: digitalsSubfolders.length > 1 ? [entry.title] : [],
        depth: 1
      });
    });
  } else {
    for (const entry of topEntries) {
      if (entry.isFolder) {
        if (!isDigitalsMode && isDigitalsFolderName(entry.title)) {
          continue;
        }
        if (0 < MAX_DEPTH && !visited.has(entry.id)) {
          visited.add(entry.id);
          queue.push({
            folderId: entry.id,
            pathParts: [entry.title],
            depth: 1
          });
        }
      } else if (isSupportedImageFile(entry.title)) {
        collectedFiles.push({
          fileId: entry.id,
          filename: entry.title,
          pathParts: []
        });
      }
    }
  }

  while (queue.length > 0) {
    const batch = queue.splice(0, CONCURRENCY);
    const results = await Promise.all(
      batch.map(async (node) => {
        const entries = await fetchEmbeddedFolderEntries(node.folderId);
        return { node, entries };
      })
    );

    for (const { node, entries } of results) {
      for (const entry of entries) {
        if (entry.isFolder) {
          if (!isDigitalsMode && isDigitalsFolderName(entry.title)) {
            continue;
          }
          if (node.depth < MAX_DEPTH && !visited.has(entry.id)) {
            visited.add(entry.id);
            queue.push({
              folderId: entry.id,
              pathParts: [...node.pathParts, entry.title],
              depth: node.depth + 1
            });
          }
        } else if (isSupportedImageFile(entry.title)) {
          collectedFiles.push({
            fileId: entry.id,
            filename: entry.title,
            pathParts: node.pathParts
          });
        }
      }
    }
  }

  return { collectedFiles, effectiveFolderId };
}

function buildDeliveryCatalog(folderId, collectedFiles, mode = "delivery", selfOrigin = "https://koray-gdrive-delivery.korayhussein.workers.dev") {
  const cleanOrigin = String(selfOrigin || "https://koray-gdrive-delivery.korayhussein.workers.dev").replace(/\/+$/, "");
  const defaultSectionTitle = mode === "digitals" ? "Digitals" : "Final Edits";
  const toneCatalogMap = new Map();
  const looksMap = new Map();
  const gridsMap = new Map();

  const registerTone = (toneInfo) => {
    if (!toneCatalogMap.has(toneInfo.key)) {
      toneCatalogMap.set(toneInfo.key, toneInfo);
    }
  };

  for (const file of collectedFiles) {
    const folderParts = file.pathParts || [];
    let detectedTone = null;
    const lookSegments = [];
    let hasExplicitGridFolder = false;

    for (const part of folderParts) {
      const toneMatch = detectDeliveryTone(part);
      if (toneMatch) {
        detectedTone = toneMatch;
      } else if (/^grids?(\s*layouts?)?$/i.test(part.trim())) {
        hasExplicitGridFolder = true;
      } else {
        lookSegments.push(part.trim());
      }
    }

    const effectiveTone = detectedTone || { key: "colour", label: "Colour", short: "COLOUR", order: 1 };
    const lookTitle = lookSegments.length > 0 ? lookSegments.join(" · ") : defaultSectionTitle;
    const lookKey = lookTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "look-1";
    const isGrid = hasExplicitGridFolder || isGridFilename(file.filename);

    registerTone(effectiveTone);

    const proxyOriginalUrl = `${cleanOrigin}/?fileId=${encodeURIComponent(file.fileId)}&original=1`;
    const fileRecord = {
      fileId: file.fileId,
      filename: file.filename,
      toneKey: effectiveTone.key,
      toneLabel: effectiveTone.label,
      previewUrl: `${cleanOrigin}/?fileId=${encodeURIComponent(file.fileId)}&sz=w720`,
      fullPreviewUrl: `${cleanOrigin}/?fileId=${encodeURIComponent(file.fileId)}&sz=w1600`,
      originalUrl: proxyOriginalUrl,
      downloadUrl: proxyOriginalUrl
    };

    if (isGrid) {
      const scopeTag = detectedTone ? "toned" : "root";
      const gridGroupKey = `${lookKey}::${scopeTag}::${file.filename.toLowerCase()}`;
      if (!gridsMap.has(gridGroupKey)) {
        gridsMap.set(gridGroupKey, {
          id: gridGroupKey,
          filename: file.filename,
          title: file.filename.replace(/\.[^.]+$/, ""),
          lookTitle,
          lookKey,
          tonesMap: new Map(),
          versions: {}
        });
      }
      const gEntry = gridsMap.get(gridGroupKey);
      gEntry.tonesMap.set(effectiveTone.key, effectiveTone);
      gEntry.versions[effectiveTone.key] = fileRecord;
    } else {
      if (!looksMap.has(lookKey)) {
        looksMap.set(lookKey, {
          id: lookKey,
          title: lookTitle,
          tonesMap: new Map(),
          itemsMap: new Map()
        });
      }
      const lookObj = looksMap.get(lookKey);
      lookObj.tonesMap.set(effectiveTone.key, effectiveTone);

      const baseKey = file.filename.toLowerCase();
      if (!lookObj.itemsMap.has(baseKey)) {
        lookObj.itemsMap.set(baseKey, {
          filename: file.filename,
          title: file.filename.replace(/\.[^.]+$/, ""),
          lookTitle,
          versions: {}
        });
      }
      lookObj.itemsMap.get(baseKey).versions[effectiveTone.key] = fileRecord;
    }
  }

  const sortTones = (arr) => arr.sort((a, b) => (a.order - b.order) || naturalSortStrings(a.label, b.label));

  const looks = Array.from(looksMap.values())
    .sort((a, b) => naturalSortStrings(a.title, b.title))
    .map((lookObj, idx) => {
      const lookTones = sortTones(Array.from(lookObj.tonesMap.values()));
      const toneKeysOrder = lookTones.map(t => t.key);
      const items = Array.from(lookObj.itemsMap.values())
        .sort((a, b) => naturalSortStrings(a.filename, b.filename))
        .map(item => {
          const itemToneKeys = toneKeysOrder.filter(k => !!item.versions[k]);
          return {
            filename: item.filename,
            title: item.title,
            lookTitle: item.lookTitle,
            defaultTone: itemToneKeys[0] || Object.keys(item.versions)[0] || "colour",
            toneKeys: itemToneKeys,
            versions: item.versions
          };
        });
      return {
        id: lookObj.id || `look-${idx + 1}`,
        title: lookObj.title,
        tones: lookTones,
        items
      };
    });

  const grids = Array.from(gridsMap.values())
    .sort((a, b) => {
      const lookCmp = naturalSortStrings(a.lookTitle, b.lookTitle);
      if (lookCmp !== 0) return lookCmp;
      return naturalSortStrings(a.filename, b.filename);
    })
    .map(g => {
      const gTones = sortTones(Array.from(g.tonesMap.values()));
      const gToneKeys = gTones.map(t => t.key);
      return {
        id: g.id,
        filename: g.filename,
        title: g.title,
        lookTitle: g.lookTitle,
        lookKey: g.lookKey,
        defaultTone: gToneKeys[0] || Object.keys(g.versions)[0] || "colour",
        toneKeys: gToneKeys,
        tones: gTones,
        versions: g.versions
      };
    });

  const availableTones = sortTones(Array.from(toneCatalogMap.values()));
  const totalPortraits = looks.reduce((sum, l) => sum + l.items.length, 0);

  return {
    folderId,
    folderUrl: `https://drive.google.com/drive/folders/${folderId}`,
    availableTones,
    looks,
    grids,
    totalPortraits,
    totalGrids: grids.length,
    totalFiles: collectedFiles.length
  };
}

function sendJson(status, data, cacheControl) {
  const effectiveCacheControl = cacheControl || (status >= 400 ? "no-store, max-age=0" : "");
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      ...(effectiveCacheControl ? { "Cache-Control": effectiveCacheControl } : {})
    }
  });
}

const R2_THUMB_PUBLIC_BASE = "https://pub-c64c2ecfb504495cb6e4b8d1dde437c0.r2.dev";
const VERCEL_THUMB_ORIGIN = "https://korayhussein.com";

function buildProxyImageResponse(requestMethod, upstream, cacheControl, thumbSource, isOriginal) {
  const contentType = upstream.headers.get("content-type") || "image/jpeg";
  const contentLength = upstream.headers.get("content-length");
  const contentDisposition = upstream.headers.get("content-disposition");

  const responseHeaders = {
    "Content-Type": contentType,
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
    "Cache-Control": cacheControl,
    "X-Thumb-Source": thumbSource
  };
  if (contentLength) responseHeaders["Content-Length"] = contentLength;
  if (contentDisposition && isOriginal) {
    responseHeaders["Content-Disposition"] = contentDisposition;
  }

  if (requestMethod === "HEAD") {
    if (upstream.body && upstream.body.cancel) upstream.body.cancel();
    return new Response(null, { status: 200, headers: responseHeaders });
  }

  return new Response(upstream.body, {
    status: 200,
    headers: responseHeaders
  });
}

async function handleProxyImage(requestMethod, fileId, rawSz, isOriginal) {
  if (!/^[a-zA-Z0-9_-]{10,80}$/.test(fileId)) {
    return sendJson(400, { error: "Invalid fileId" });
  }
  const szMatch = String(rawSz || "w1600").match(/^w(\d{3,4})$/i);
  const clampedW = szMatch ? Math.min(4096, Math.max(400, parseInt(szMatch[1], 10))) : 1600;
  const bucketW = clampedW <= 800 ? 720 : (clampedW <= 1300 ? 1200 : (clampedW <= 1800 ? 1600 : 3000));
  const originalUrl = `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&confirm=t`;
  const fetchHeaders = {
    "User-Agent": "Mozilla/5.0 (compatible; KorayHusseinGallery/1.0)"
  };

  if (isOriginal) {
    const upstream = await fetch(originalUrl, { redirect: "follow", headers: fetchHeaders });
    const upstreamType = upstream.headers.get("content-type") || "";
    if (!upstream.ok || /^text\/html/i.test(upstreamType)) {
      if (upstream.body && upstream.body.cancel) await upstream.body.cancel();
      return sendJson(upstream.status || 404, { error: "Failed to fetch image from Google Drive" });
    }
    return buildProxyImageResponse(requestMethod, upstream, "private, max-age=3600, no-transform", "gdrive-original", true);
  }

  // Tier 1: Permanent R2 cache hit (~40ms global CDN)
  try {
    const r2Url = `${R2_THUMB_PUBLIC_BASE}/_delivery_thumbs/${encodeURIComponent(fileId)}_w${bucketW}.jpg`;
    const r2Res = await fetch(r2Url, {
      method: requestMethod === "HEAD" ? "HEAD" : "GET",
      cf: {
        cacheEverything: true,
        cacheTtlByStatus: { "200-299": 31536000, "400-599": 0 }
      }
    });
    const r2Type = r2Res.headers.get("content-type") || "";
    if (r2Res.ok && r2Type.startsWith("image/")) {
      return buildProxyImageResponse(requestMethod, r2Res, "public, max-age=31536000, immutable", "r2-cache", false);
    }
    if (r2Res.body && r2Res.body.cancel) await r2Res.body.cancel();
  } catch (e) {}

  // Tier 2: Fast native Google Drive thumbnail (< 50 MB masters)
  const gdriveThumbUrl = `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w${bucketW}`;
  let upstream = await fetch(gdriveThumbUrl, {
    redirect: "follow",
    headers: fetchHeaders,
    cf: {
      cacheEverything: true,
      cacheTtlByStatus: { "200-299": 604800, "400-599": 0 }
    }
  });
  let upstreamType = upstream.headers.get("content-type") || "";
  if (upstream.ok && !/^text\/html/i.test(upstreamType)) {
    return buildProxyImageResponse(requestMethod, upstream, "public, max-age=604800, s-maxage=604800", "gdrive-thumb", false);
  }
  if (upstream.body && upstream.body.cancel) await upstream.body.cancel();

  // Tier 3: On-demand sharp resizer + permanent R2 cache (> 50 MB masters where Drive returns 404)
  try {
    const sharpUrl = `${VERCEL_THUMB_ORIGIN}/api/delivery-thumb?fileId=${encodeURIComponent(fileId)}&w=${bucketW}`;
    const thumbRes = await fetch(sharpUrl, { redirect: "follow", headers: fetchHeaders });
    const thumbType = thumbRes.headers.get("content-type") || "";
    if (thumbRes.ok && thumbType.startsWith("image/")) {
      return buildProxyImageResponse(requestMethod, thumbRes, "public, max-age=31536000, immutable", "sharp-r2", false);
    }
    if (thumbRes.body && thumbRes.body.cancel) await thumbRes.body.cancel();
  } catch (e) {}

  // Tier 4: Graceful fallback to original stream if resizer is unavailable
  const fallbackRes = await fetch(originalUrl, { redirect: "follow", headers: fetchHeaders });
  const fallbackType = fallbackRes.headers.get("content-type") || "";
  if (!fallbackRes.ok || /^text\/html/i.test(fallbackType)) {
    if (fallbackRes.body && fallbackRes.body.cancel) await fallbackRes.body.cancel();
    return sendJson(fallbackRes.status || upstream.status || 404, { error: "Failed to fetch image from Google Drive" });
  }
  return buildProxyImageResponse(requestMethod, fallbackRes, "public, max-age=3600", "gdrive-original", false);
}

export default {
  async fetch(request) {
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
    if (request.method !== "GET" && request.method !== "HEAD") {
      return sendJson(405, { error: "Method not allowed" });
    }

    try {
      const parsedUrl = new URL(request.url);
      const fileId = (parsedUrl.searchParams.get("fileId") || "").trim();
      if (fileId) {
        const sz = parsedUrl.searchParams.get("sz") || "w2000";
        const isOriginal = parsedUrl.searchParams.get("original") === "1";
        return await handleProxyImage(request.method, fileId, sz, isOriginal);
      }

      const rawFolder = parsedUrl.searchParams.get("folderId") || parsedUrl.searchParams.get("url") || "";
      const mode = (parsedUrl.searchParams.get("mode") || "delivery").trim().toLowerCase() === "digitals" ? "digitals" : "delivery";
      const isFresh = parsedUrl.searchParams.get("fresh") === "1";
      const folderId = extractFolderId(rawFolder);
      if (!folderId) {
        return sendJson(400, { error: "Missing or invalid Google Drive folder URL or folderId" });
      }

      const { collectedFiles, effectiveFolderId } = await crawlDriveTree(folderId, mode);
      if (!collectedFiles || collectedFiles.length === 0) {
        return sendJson(404, {
          error: "No supported images found in that Google Drive folder. Check that sharing is set to 'Anyone with the link'."
        });
      }

      const catalog = buildDeliveryCatalog(effectiveFolderId, collectedFiles, mode, parsedUrl.origin);
      return sendJson(
        200,
        catalog,
        isFresh ? "no-store, max-age=0" : "public, s-maxage=300, stale-while-revalidate=3600"
      );
    } catch (err) {
      console.error("[koray-gdrive-delivery] Error:", err);
      return sendJson(500, { error: err.message || "Google Drive delivery lookup failed" });
    }
  }
};
