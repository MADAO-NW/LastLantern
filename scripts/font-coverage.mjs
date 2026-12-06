// 只用 Node 内置 zlib 解析 WOFF2 字体的 cmap 表，返回字体覆盖的 Unicode 码点集合
// 供 i18n 单测检查中英文词条的每个字符都有字形
import fs from 'node:fs';
import zlib from 'node:zlib';

// WOFF2 规范中已知表的标签顺序（flags 低 6 位为索引）
const KNOWN_TAGS = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT', 'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB', 'EBSC', 'JSTF', 'MATH', 'CBDT', 'CBLC', 'COLR', 'CPAL', 'SVG ', 'sbix', 'acnt', 'avar', 'bdat', 'bloc', 'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar', 'gvar', 'hsty', 'just', 'lcar', 'mort', 'morx', 'opbd', 'prop', 'trak', 'Zapf', 'Silf', 'Glat', 'Gloc', 'Feat', 'Sill'];

/**
 * 读取 WOFF2 文件并返回其 cmap 覆盖的码点集合。
 * @param {string} file WOFF2 文件路径
 * @returns {Set<number>} 码点集合
 */
export function readWoff2Codepoints(file) {
    const buf = fs.readFileSync(file);
    if (buf.toString('ascii', 0, 4) !== 'wOF2') throw new Error(`不是 WOFF2 文件：${file}`);
    const numTables = buf.readUInt16BE(12);
    const totalCompressedSize = buf.readUInt32BE(20);
    let p = 48;
    const readBase128 = () => {
        let value = 0;
        for (let i = 0; i < 5; i++) {
            const byte = buf[p++];
            value = (value << 7) | (byte & 0x7f);
            if (!(byte & 0x80)) return value >>> 0;
        }
        throw new Error('UIntBase128 编码异常');
    };
    const tables = [];
    let offset = 0;
    for (let i = 0; i < numTables; i++) {
        const flags = buf[p++];
        const tagIndex = flags & 0x3f;
        let tag;
        if (tagIndex === 63) {
            tag = buf.toString('ascii', p, p + 4);
            p += 4;
        } else {
            tag = KNOWN_TAGS[tagIndex];
        }
        const origLength = readBase128();
        const transform = (flags >> 6) & 3;
        let length = origLength;
        // glyf/loca 的 transform 0 表示已变换；其它表的非 0 表示已变换，都会多一个 transformLength
        const transformed = tag === 'glyf' || tag === 'loca' ? transform === 0 : transform !== 0;
        if (transformed) length = readBase128();
        tables.push({ tag, offset, origLength });
        offset += length;
    }
    const data = zlib.brotliDecompressSync(buf.subarray(p, p + totalCompressedSize));
    const cmapEntry = tables.find((t) => t.tag === 'cmap');
    if (!cmapEntry) throw new Error('字体缺少 cmap 表');
    const cmap = data.subarray(cmapEntry.offset, cmapEntry.offset + cmapEntry.origLength);
    const codepoints = new Set();
    const subtableCount = cmap.readUInt16BE(2);
    for (let i = 0; i < subtableCount; i++) {
        const subOffset = cmap.readUInt32BE(4 + i * 8 + 4);
        const format = cmap.readUInt16BE(subOffset);
        if (format === 12) {
            const groups = cmap.readUInt32BE(subOffset + 12);
            for (let g = 0; g < groups; g++) {
                const start = cmap.readUInt32BE(subOffset + 16 + g * 12);
                const end = cmap.readUInt32BE(subOffset + 20 + g * 12);
                for (let c = start; c <= end; c++) codepoints.add(c);
            }
        } else if (format === 4) {
            const segCountX2 = cmap.readUInt16BE(subOffset + 6);
            for (let k = 0; k < segCountX2; k += 2) {
                const end = cmap.readUInt16BE(subOffset + 14 + k);
                const start = cmap.readUInt16BE(subOffset + 16 + segCountX2 + k);
                for (let c = start; c <= end && c !== 0xffff; c++) codepoints.add(c);
            }
        }
    }
    return codepoints;
}
