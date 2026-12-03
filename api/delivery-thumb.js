import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { Readable } from "node:stream";
import sharp from "sharp";

sharp.cache(false);
sharp.concurrency(2);

function getS3Client() {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;

  if (!accountId || !accessKeyId || !secretAccessKey) {
    return null;
  }

  return new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  });
}

async function streamToMasterBuffer(webBody, targetWidth = 1600, quality = 84) {
  const source = Readable.fromWeb(webBody);
  const transformer = sharp({ limitInputPixels: false, failOn: "none" })
    .rotate()
    .resize({ width: targetWidth, withoutEnlargement: true })
    .jpeg({ quality, progressive: true, mozjpeg: true });

  source.on("error", (err) => transformer.destroy(err));
  source.pipe(transformer);
  return await transformer.toBuffer();
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  let query = req.query || {};
  if (!query.fileId && req.url) {
    try {
      const parsed = new URL(req.url, "http://localhost");
      query = {
        fileId: parsed.searchParams.get("fileId") || "",
        w: parsed.searchParams.get("w") || "",
      };
    } catch (e) {}
  }

  const fileId = String(query.fileId || "").trim();
  if (!/^[a-zA-Z0-9_-]{10,80}$/.test(fileId)) {
    return res.status(400).json({ error: "Invalid fileId" });
  }

  const rawW = parseInt(query.w || "720", 10) || 720;
  const bucketW = rawW <= 800 ? 720 : (rawW <= 1300 ? 1200 : (rawW <= 1800 ? 1600 : 3000));

  const bucketName = process.env.R2_BUCKET_NAME || "korayhussein-proofs";
  const publicBaseUrl = (process.env.R2_PUBLIC_URL || "https://pub-c64c2ecfb504495cb6e4b8d1dde437c0.r2.dev").replace(/\/+$/, "");
  const existingUrl = `${publicBaseUrl}/_delivery_thumbs/${encodeURIComponent(fileId)}_w${bucketW}.jpg`;

  // Fast-check R2 cache first so we never re-download the master image unnecessarily
  try {
    const existingRes = await fetch(existingUrl, { method: req.method === "HEAD" ? "HEAD" : "GET" });
    const existingType = existingRes.headers.get("content-type") || "";
    if (existingRes.ok && existingType.startsWith("image/")) {
      res.setHeader("Content-Type", existingType || "image/jpeg");
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      res.setHeader("X-Thumb-Generated", "r2-existing");
      if (req.method === "HEAD") {
        const len = existingRes.headers.get("content-length");
        if (len) res.setHeader("Content-Length", len);
        return res.status(200).end();
      }
      const ab = await existingRes.arrayBuffer();
      const buf = Buffer.from(ab);
      res.setHeader("Content-Length", String(buf.length));
      return res.status(200).send(buf);
    }
    if (existingRes.body && existingRes.body.cancel) await existingRes.body.cancel();
  } catch (e) {}

  try {
    const originalUrl = `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&confirm=t`;
    const upstream = await fetch(originalUrl, {
      redirect: "follow",
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; KorayHusseinGallery/1.0)",
      },
    });
    const upstreamType = upstream.headers.get("content-type") || "";
    if (!upstream.ok || /^text\/html/i.test(upstreamType) || !upstream.body) {
      if (upstream.body && upstream.body.cancel) await upstream.body.cancel();
      return res.status(upstream.status || 404).json({ error: "Failed to fetch master image from Google Drive" });
    }

    if (bucketW === 3000) {
      const w3000Buf = await streamToMasterBuffer(upstream.body, 3000, 92);
      const s3 = getS3Client();
      if (s3) {
        try {
          await s3.send(new PutObjectCommand({
            Bucket: bucketName,
            Key: `_delivery_thumbs/${fileId}_w3000.jpg`,
            Body: w3000Buf,
            ContentType: "image/jpeg",
            CacheControl: "public, max-age=31536000, immutable",
          }));
        } catch (r2Err) {
          console.warn("R2 w3000 upload warning:", r2Err && r2Err.message ? r2Err.message : r2Err);
        }
      }
      res.setHeader("Content-Type", "image/jpeg");
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      res.setHeader("Content-Length", String(w3000Buf.length));
      res.setHeader("X-Thumb-Generated", "sharp-r2");
      if (req.method === "HEAD") {
        return res.status(200).end();
      }
      return res.status(200).send(w3000Buf);
    }

    const w1600Buf = await streamToMasterBuffer(upstream.body);
    const w720Buf = await sharp(w1600Buf)
      .resize({ width: 720, withoutEnlargement: true })
      .jpeg({ quality: 82, progressive: true, mozjpeg: true })
      .toBuffer();

    let w1200Buf = null;
    if (bucketW === 1200) {
      w1200Buf = await sharp(w1600Buf)
        .resize({ width: 1200, withoutEnlargement: true })
        .jpeg({ quality: 83, progressive: true, mozjpeg: true })
        .toBuffer();
    }

    const s3 = getS3Client();
    if (s3) {
      try {
        const uploads = [
          s3.send(new PutObjectCommand({
            Bucket: bucketName,
            Key: `_delivery_thumbs/${fileId}_w1600.jpg`,
            Body: w1600Buf,
            ContentType: "image/jpeg",
            CacheControl: "public, max-age=31536000, immutable",
          })),
          s3.send(new PutObjectCommand({
            Bucket: bucketName,
            Key: `_delivery_thumbs/${fileId}_w720.jpg`,
            Body: w720Buf,
            ContentType: "image/jpeg",
            CacheControl: "public, max-age=31536000, immutable",
          })),
        ];
        if (w1200Buf) {
          uploads.push(s3.send(new PutObjectCommand({
            Bucket: bucketName,
            Key: `_delivery_thumbs/${fileId}_w1200.jpg`,
            Body: w1200Buf,
            ContentType: "image/jpeg",
            CacheControl: "public, max-age=31536000, immutable",
          })));
        }
        await Promise.allSettled(uploads);
      } catch (r2Err) {
        console.warn("R2 thumbnail upload warning:", r2Err && r2Err.message ? r2Err.message : r2Err);
      }
    }

    const outBuf = bucketW === 720 ? w720Buf : (bucketW === 1200 && w1200Buf ? w1200Buf : w1600Buf);
    res.setHeader("Content-Type", "image/jpeg");
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.setHeader("Content-Length", String(outBuf.length));
    res.setHeader("X-Thumb-Generated", "sharp-r2");

    if (req.method === "HEAD") {
      return res.status(200).end();
    }
    return res.status(200).send(outBuf);
  } catch (err) {
    console.error("Delivery thumbnail generation error:", err);
    return res.status(500).json({ error: err.message || "Thumbnail generation failed" });
  }
}
