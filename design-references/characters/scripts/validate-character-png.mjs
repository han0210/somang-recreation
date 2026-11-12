#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { PNG } from "pngjs";

const inputPaths = process.argv.slice(2);

if (inputPaths.length === 0) {
  console.error(
    "Usage: node design-references/characters/scripts/validate-character-png.mjs <file.png> [...]",
  );
  process.exit(2);
}

const results = inputPaths.map(validatePng);
const hasFailure = results.some((result) => !result.pass);

console.log(JSON.stringify(results, null, 2));

process.exitCode = hasFailure ? 1 : 0;

function validatePng(inputPath) {
  const failures = [];
  const warnings = [];
  const absolutePath = path.resolve(inputPath);

  if (path.extname(inputPath).toLowerCase() !== ".png") {
    failures.push("File extension is not .png.");
  }

  if (!fs.existsSync(absolutePath)) {
    return {
      file: inputPath,
      pass: false,
      failures: ["File does not exist."],
      warnings,
    };
  }

  let png;
  try {
    png = PNG.sync.read(fs.readFileSync(absolutePath), {
      skipRescale: true,
    });
  } catch (error) {
    return {
      file: inputPath,
      pass: false,
      failures: [`PNG decode failed: ${error.message}`],
      warnings,
    };
  }

  if (png.width !== 256 || png.height !== 256) {
    failures.push(`Expected 256x256; found ${png.width}x${png.height}.`);
  }

  if (png.colorType !== 6) {
    failures.push(`Expected decoded RGBA color type 6; found ${png.colorType}.`);
  }

  const alphaValues = new Set();
  let opaquePixelCount = 0;
  let transparentPixelCount = 0;
  let minX = png.width;
  let minY = png.height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < png.height; y += 1) {
    for (let x = 0; x < png.width; x += 1) {
      const alpha = png.data[(png.width * y + x) * 4 + 3];
      alphaValues.add(alpha);
      if (alpha === 0) transparentPixelCount += 1;
      if (alpha > 0) {
        opaquePixelCount += 1;
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }
  }

  if (opaquePixelCount === 0) {
    failures.push("No visible pixels were found.");
  }
  if (transparentPixelCount === 0) {
    failures.push("No transparent pixels were found.");
  }

  const nonBinaryAlpha = [...alphaValues].filter(
    (alpha) => alpha !== 0 && alpha !== 255,
  );
  if (nonBinaryAlpha.length > 0) {
    failures.push(
      `Alpha is not binary; found ${nonBinaryAlpha.length} intermediate value(s).`,
    );
  }

  let bounds = null;
  let centerOffsetX = null;
  if (opaquePixelCount > 0) {
    bounds = {
      minX,
      minY,
      maxX,
      maxY,
      width: maxX - minX + 1,
      height: maxY - minY + 1,
    };
    centerOffsetX = Number((((minX + maxX) / 2) - 127.5).toFixed(2));

    if (minX === 0 || maxX === png.width - 1 || minY === 0 || maxY === png.height - 1) {
      failures.push("Visible pixels touch a canvas edge; cropping is possible.");
    }
    if (Math.abs(minY - 20) > 4) {
      warnings.push(`Top visible pixel is Y=${minY}; target is approximately Y=20.`);
    }
    if (Math.abs(maxY - 252) > 2) {
      warnings.push(`Lowest visible pixel is Y=${maxY}; target is approximately Y=252.`);
    }
    if (Math.abs(centerOffsetX) > 3) {
      warnings.push(
        `Visible-bounds center is offset ${centerOffsetX}px from canvas center.`,
      );
    }
  }

  return {
    file: inputPath,
    pass: failures.length === 0,
    image: {
      width: png.width,
      height: png.height,
      colorType: png.colorType,
      alphaValues: [...alphaValues].sort((a, b) => a - b),
      opaquePixelCount,
      transparentPixelCount,
      visibleBounds: bounds,
      centerOffsetX,
    },
    failures,
    warnings,
    note:
      "Read-only checks only. Visual identity, pose, outfit, pixel quality, and unwanted visible shadows require human review.",
  };
}
