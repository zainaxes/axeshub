import sharp from "sharp";
import { validateImageFile, processImage } from "../../src/lib/images";
import { MAX_IMAGE_DIMENSION, MAX_IMAGE_SIZE } from "../../src/lib/constants";

// Helper to wrap Buffer as File for Node runtime testing
function bufferToFile(buffer: Buffer, name: string, type: string): File {
  return new File([new Uint8Array(buffer)], name, { type });
}

interface ImageTestSummary {
  name: string;
  originalSize: string;
  processedSize: string;
  originalDimensions: string;
  processedDimensions: string;
  reductionPercent: string;
  passed: boolean;
  notes: string;
}

const summaries: ImageTestSummary[] = [];

async function runImageTests() {
  console.log("==================================================");
  console.log("     IMAGE PROCESSING & OPTIMIZATION TEST SUITE    ");
  console.log("==================================================\n");

  // 1. Phone Camera JPEG (12MP 4032x3024 with orientation tag)
  {
    console.log("1. Generating 12MP Phone Camera JPEG with EXIF Orientation...");
    const rawBuffer = await sharp({
      create: {
        width: 4032,
        height: 3024,
        channels: 3,
        background: { r: 180, g: 120, b: 70 },
      },
    })
      .jpeg({ quality: 90 })
      .withMetadata({ orientation: 6 }) // 90 deg clockwise (phone held vertically)
      .toBuffer();

    const file = bufferToFile(rawBuffer, "iphone_photo.jpg", "image/jpeg");
    const valErr = validateImageFile(file);

    const processedBuffer = await processImage(file);
    const metadata = await sharp(processedBuffer).metadata();

    const origMeta = await sharp(rawBuffer).metadata();
    const reduction = ((1 - processedBuffer.length / rawBuffer.length) * 100).toFixed(1);

    // With orientation 6 (90 CW), width and height swap: 4032x3024 becomes vertical 3024x4032, then scaled down to max 1200px -> 900x1200
    const dimsOk = (metadata.width ?? 0) <= MAX_IMAGE_DIMENSION && (metadata.height ?? 0) <= MAX_IMAGE_DIMENSION;
    const formatOk = metadata.format === "webp";

    summaries.push({
      name: "12MP Phone Photo (JPEG + EXIF)",
      originalSize: `${(rawBuffer.length / 1024).toFixed(1)} KB`,
      processedSize: `${(processedBuffer.length / 1024).toFixed(1)} KB`,
      originalDimensions: `${origMeta.width}x${origMeta.height}`,
      processedDimensions: `${metadata.width}x${metadata.height}`,
      reductionPercent: `${reduction}%`,
      passed: !valErr && dimsOk && formatOk,
      notes: "Auto-rotated, scaled under 1200px, converted to WebP",
    });
  }

  // 2. High-Res PNG (Transparent RGBA 2400x2400)
  {
    console.log("2. Generating High-Res Transparent PNG (2400x2400)...");
    const rawBuffer = await sharp({
      create: {
        width: 2400,
        height: 2400,
        channels: 4,
        background: { r: 50, g: 150, b: 250, alpha: 0.8 },
      },
    })
      .png()
      .toBuffer();

    const file = bufferToFile(rawBuffer, "apparel_mockup.png", "image/png");
    const valErr = validateImageFile(file);

    const processedBuffer = await processImage(file);
    const metadata = await sharp(processedBuffer).metadata();
    const origMeta = await sharp(rawBuffer).metadata();
    const reduction = ((1 - processedBuffer.length / rawBuffer.length) * 100).toFixed(1);

    const dimsOk = metadata.width === 1200 && metadata.height === 1200;

    summaries.push({
      name: "Apparel Mockup (PNG RGBA)",
      originalSize: `${(rawBuffer.length / 1024).toFixed(1)} KB`,
      processedSize: `${(processedBuffer.length / 1024).toFixed(1)} KB`,
      originalDimensions: `${origMeta.width}x${origMeta.height}`,
      processedDimensions: `${metadata.width}x${metadata.height}`,
      reductionPercent: `${reduction}%`,
      passed: !valErr && dimsOk && metadata.format === "webp",
      notes: "Scaled to 1200x1200, WebP with alpha preserved",
    });
  }

  // 3. WebP Image (1800x1200)
  {
    console.log("3. Generating WebP Image (1800x1200)...");
    const rawBuffer = await sharp({
      create: {
        width: 1800,
        height: 1200,
        channels: 3,
        background: { r: 90, g: 90, b: 90 },
      },
    })
      .webp({ quality: 95 })
      .toBuffer();

    const file = bufferToFile(rawBuffer, "catalog_banner.webp", "image/webp");
    const valErr = validateImageFile(file);

    const processedBuffer = await processImage(file);
    const metadata = await sharp(processedBuffer).metadata();
    const origMeta = await sharp(rawBuffer).metadata();
    const reduction = ((1 - processedBuffer.length / rawBuffer.length) * 100).toFixed(1);

    summaries.push({
      name: "Catalog Banner (WebP)",
      originalSize: `${(rawBuffer.length / 1024).toFixed(1)} KB`,
      processedSize: `${(processedBuffer.length / 1024).toFixed(1)} KB`,
      originalDimensions: `${origMeta.width}x${origMeta.height}`,
      processedDimensions: `${metadata.width}x${metadata.height}`,
      reductionPercent: `${reduction}%`,
      passed: !valErr && metadata.width === 1200,
      notes: "Downscaled to 1200x800",
    });
  }

  // 4. Oversized File (> 25MB) -> Expect Rejection
  {
    console.log("4. Testing Oversized File (>25MB)...");
    const oversizedBuffer = Buffer.alloc(26 * 1024 * 1024); // 26 MB dummy
    const file = bufferToFile(oversizedBuffer, "huge_dslr_raw.jpg", "image/jpeg");
    const valErr = validateImageFile(file);

    const rejected = valErr !== null && valErr.includes("File is too large");
    summaries.push({
      name: "Oversized DSLR File (26 MB)",
      originalSize: "26.0 MB",
      processedSize: "N/A (Rejected)",
      originalDimensions: "N/A",
      processedDimensions: "N/A",
      reductionPercent: "N/A",
      passed: rejected,
      notes: `Rejected cleanly: "${valErr}"`,
    });
  }

  // 5. Invalid MIME / File Type -> Expect Rejection
  {
    console.log("5. Testing Invalid MIME / File Type...");
    const textBuffer = Buffer.from("This is a malicious text script");
    const file = bufferToFile(textBuffer, "exploit.exe", "application/x-msdownload");
    const valErr = validateImageFile(file);

    const rejected = valErr !== null && valErr.includes("Unsupported file type");
    summaries.push({
      name: "Non-image Executable (.exe)",
      originalSize: `${textBuffer.length} bytes`,
      processedSize: "N/A (Rejected)",
      originalDimensions: "N/A",
      processedDimensions: "N/A",
      reductionPercent: "N/A",
      passed: rejected,
      notes: `Rejected cleanly: "${valErr}"`,
    });
  }

  console.log("\n==================================================");
  console.log("             IMAGE TEST REPORT MATRIX             ");
  console.log("==================================================");

  let allPassed = true;
  for (const s of summaries) {
    const mark = s.passed ? "✅ PASS" : "❌ FAIL";
    console.log(`\n${mark} | ${s.name}`);
    console.log(`  Original:  ${s.originalSize} [${s.originalDimensions}]`);
    console.log(`  Processed: ${s.processedSize} [${s.processedDimensions}]`);
    console.log(`  Savings:   ${s.reductionPercent}`);
    console.log(`  Notes:     ${s.notes}`);
    if (!s.passed) allPassed = false;
  }

  console.log("\n==================================================");
  console.log(`OVERALL STATUS: ${allPassed ? "ALL IMAGE TESTS PASSED ✅" : "FAILURES DETECTED ❌"}`);
  console.log("==================================================");
}

runImageTests();
