import fs from "fs";
import path from "path";
import zlib from "zlib";

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buffer: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i++) {
    crc = CRC32_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function getDosDateTime(date: Date): { dosTime: number; dosDate: number } {
  const year = Math.max(1980, date.getFullYear());
  const dosDate = ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  const dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
  return { dosTime, dosDate };
}

const EXCLUDED_TOP_DIRS = new Set([
  "node_modules",
  "dist",
  "build",
  "coverage",
  "backups",
  "workspace",
  ".aistudio"
]);

const EXCLUDED_FILE_NAMES = new Set([
  "database.json",
  "push_subscriptions.json",
  "vapid.json",
  ".DS_Store",
  "Thumbs.db"
]);

function shouldExclude(relPath: string, isDir: boolean): boolean {
  const normalized = relPath.split(path.sep).join("/");
  const segments = normalized.split("/");
  const baseName = segments[segments.length - 1];

  if (segments.length > 0 && EXCLUDED_TOP_DIRS.has(segments[0])) {
    return true;
  }
  if (EXCLUDED_FILE_NAMES.has(baseName)) {
    return true;
  }
  if (!isDir) {
    if (baseName.startsWith(".env") && baseName !== ".env.example") return true;
    if (
      baseName.endsWith(".zip") ||
      baseName.endsWith(".tar.gz") ||
      baseName.endsWith(".bundle") ||
      baseName.endsWith(".log")
    ) {
      return true;
    }
  }
  return false;
}

interface RepoFileEntry {
  archivePath: string;
  fullPath: string;
  mtime: Date;
}

function collectFiles(rootDir: string, currentDir: string, rootFolderName: string, out: RepoFileEntry[]): void {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    const fullPath = path.join(currentDir, entry.name);
    const relPath = path.relative(rootDir, fullPath);
    const isDir = entry.isDirectory();

    if (shouldExclude(relPath, isDir)) {
      continue;
    }

    if (isDir) {
      collectFiles(rootDir, fullPath, rootFolderName, out);
    } else if (entry.isFile()) {
      const stat = fs.statSync(fullPath);
      const posixRel = relPath.split(path.sep).join("/");
      out.push({
        archivePath: `${rootFolderName}/${posixRel}`,
        fullPath,
        mtime: stat.mtime
      });
    }
  }
}

export function buildRepositoryZipBuffer(
  rootDir: string = process.cwd(),
  rootFolderName: string = "pgcnc-system-zgloszen-repo"
): Buffer {
  const entries: RepoFileEntry[] = [];
  collectFiles(rootDir, rootDir, rootFolderName, entries);

  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const rawData = fs.readFileSync(entry.fullPath);
    const compressedData = zlib.deflateRawSync(rawData, { level: 6 });
    const useDeflate = compressedData.length < rawData.length;
    const payload = useDeflate ? compressedData : rawData;
    const compressionMethod = useDeflate ? 8 : 0;

    const nameBuffer = Buffer.from(entry.archivePath, "utf8");
    const fileCrc = crc32(rawData);
    const { dosTime, dosDate } = getDosDateTime(entry.mtime);
    const utf8Flag = 0x0800;

    // Local file header (30 bytes + filename)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // signature
    localHeader.writeUInt16LE(20, 4); // version needed to extract (2.0)
    localHeader.writeUInt16LE(utf8Flag, 6); // general purpose bit flag (UTF-8)
    localHeader.writeUInt16LE(compressionMethod, 8);
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(fileCrc, 14);
    localHeader.writeUInt32LE(payload.length, 18);
    localHeader.writeUInt32LE(rawData.length, 22);
    localHeader.writeUInt16LE(nameBuffer.length, 26);
    localHeader.writeUInt16LE(0, 28); // extra field length

    localParts.push(localHeader, nameBuffer, payload);

    // Central directory header (46 bytes + filename)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0); // signature
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(utf8Flag, 8);
    centralHeader.writeUInt16LE(compressionMethod, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(fileCrc, 16);
    centralHeader.writeUInt32LE(payload.length, 20);
    centralHeader.writeUInt32LE(rawData.length, 24);
    centralHeader.writeUInt16LE(nameBuffer.length, 28);
    centralHeader.writeUInt16LE(0, 30); // extra field len
    centralHeader.writeUInt16LE(0, 32); // comment len
    centralHeader.writeUInt16LE(0, 34); // disk number start
    centralHeader.writeUInt16LE(0, 36); // internal attrs
    centralHeader.writeUInt32LE(0, 38); // external attrs
    centralHeader.writeUInt32LE(offset, 42); // relative offset of local header

    centralParts.push(centralHeader, nameBuffer);
    offset += localHeader.length + nameBuffer.length + payload.length;
  }

  const centralDirectorySize = centralParts.reduce((sum, b) => sum + b.length, 0);

  // End of central directory record (22 bytes)
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // signature
  eocd.writeUInt16LE(0, 4); // disk number
  eocd.writeUInt16LE(0, 6); // central dir start disk
  eocd.writeUInt16LE(entries.length, 8); // entries on this disk
  eocd.writeUInt16LE(entries.length, 10); // total entries
  eocd.writeUInt32LE(centralDirectorySize, 12);
  eocd.writeUInt32LE(offset, 16); // offset of start of central directory
  eocd.writeUInt16LE(0, 20); // comment length

  return Buffer.concat([...localParts, ...centralParts, eocd]);
}
