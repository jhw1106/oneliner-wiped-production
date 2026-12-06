// The excuse you blurt out after wiping production —
// a make.fun one-liner entry.
//
// This is a small Node program using only the standard library. It keeps
// the entry — a single original excuse, blurted out by a developer in the
// first second after deleting the production database — as a string
// constant, runs a few sanity checks on it, writes it to entry.txt inside
// the directory named by MAKEFUN_OUTPUT_DIR (or /output when that variable
// is unset), and then reads the file back to make sure the bytes on disk
// are exactly the excuse, nothing added and nothing lost.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const excuseLine =
  "It's fine, the replica will catch up in a second... wait. The replica IS the database I just dropped, isn't it?";

const MAX_LINE_CHARS = 140;
const MAX_LINE_BYTES = MAX_LINE_CHARS * 4;
const MIN_WORDS = 10;
const MAX_WORDS = 30;

function abort(reason: string): never {
  console.error("entry rejected:", reason);
  process.exit(1);
}

function checkExcuse(line: string): { chars: number; bytes: number } {
  if (line.trim() === "") {
    abort("the excuse line is blank");
  }
  if (line.includes("\n") || line.includes("\r")) {
    abort("the excuse must fit on one line");
  }
  // A control character would survive the one-line check yet break the
  // gate's UTF-8 text reading, so refuse it here instead of letting the
  // judge read a corrupted line.
  if (/[\u0000-\u001f\u007f]/.test(line)) {
    abort("the excuse contains a control character");
  }
  const chars = Array.from(line).length;
  if (chars < 1 || chars > MAX_LINE_CHARS) {
    abort(`the excuse is ${chars} characters; the limit is 1-${MAX_LINE_CHARS}`);
  }
  const bytes = Buffer.byteLength(line, "utf8");
  if (bytes > MAX_LINE_BYTES) {
    abort(`the excuse is ${bytes} bytes; the UTF-8 cap is ${MAX_LINE_BYTES}`);
  }
  // The brief asks for one spoken line: an excuse far outside a natural
  // spoken length is not the entry this competition asks for, so refuse it
  // here instead of letting the judge read a ramble or a fragment.
  const words = line.trim().split(/\s+/).length;
  if (words < MIN_WORDS || words > MAX_WORDS) {
    abort(`the excuse is ${words} words; the brief asks for one spoken line (${MIN_WORDS}-${MAX_WORDS})`);
  }
  return { chars, bytes };
}

function main(): void {
  const { chars, bytes } = checkExcuse(excuseLine);

  const targetDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  if (!existsSync(targetDir)) {
    mkdirSync(targetDir, { recursive: true });
  }
  const targetPath = join(targetDir, "entry.txt");

  // Write the excuse exactly as it stands — no trailing newline, no extra
  // whitespace, so the file content is the excuse and only the excuse.
  writeFileSync(targetPath, excuseLine, { encoding: "utf8" });

  // Read the file back and compare byte for byte against the excuse. Doing
  // the comparison on raw buffers catches encoding drift that a decoded
  // string comparison would silently smooth over.
  const onDisk = readFileSync(targetPath);
  const wanted = Buffer.from(excuseLine, "utf8");
  if (onDisk.length !== wanted.length || !onDisk.equals(wanted)) {
    abort("entry.txt on disk does not match the excuse byte-for-byte");
  }
  if (onDisk.includes(0x0a) || onDisk.includes(0x0d)) {
    abort("entry.txt contains a newline byte");
  }

  console.log(
    `entry.txt written to ${targetDir} (${chars} characters, ${bytes} bytes, verified byte-for-byte)`,
  );
}

main();
