import dns from 'node:dns/promises';
import net from 'node:net';

export interface LinkPreview {
  url: string;
  title?: string;
  description?: string;
  image?: string;
  siteName?: string;
}

/**
 * Checks if an IPv4 or IPv6 address belongs to private, loopback, link-local,
 * or cloud metadata ranges (SSRF protection).
 */
export function isPrivateOrReservedIp(ip: string): boolean {
  if (!net.isIP(ip)) return true;

  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    const [b0, b1] = parts;

    // 0.0.0.0/8 (Broadcast / Current network)
    if (b0 === 0) return true;
    // 127.0.0.0/8 (Loopback)
    if (b0 === 127) return true;
    // 10.0.0.0/8 (Private RFC 1918)
    if (b0 === 10) return true;
    // 172.16.0.0/12 (Private RFC 1918: 172.16.0.0 - 172.31.255.255)
    if (b0 === 172 && b1 >= 16 && b1 <= 31) return true;
    // 192.168.0.0/16 (Private RFC 1918)
    if (b0 === 192 && b1 === 168) return true;
    // 169.254.0.0/16 (Link-local / Cloud metadata service e.g. AWS 169.254.169.254)
    if (b0 === 169 && b1 === 254) return true;
    // 100.64.0.0/10 (Carrier grade NAT)
    if (b0 === 100 && b1 >= 64 && b1 <= 127) return true;
    // 224.0.0.0/4 (Multicast) & 240.0.0.0/4 (Reserved)
    if (b0 >= 224) return true;

    return false;
  }

  // IPv6 checks
  const normalized = ip.toLowerCase();
  // Loopback (::1) or Unspecified (::)
  if (normalized === '::1' || normalized === '::') return true;
  // Link-local (fe80::/10)
  if (normalized.startsWith('fe8') || normalized.startsWith('fe9') || normalized.startsWith('fea') || normalized.startsWith('feb')) {
    return true;
  }
  // Unique local (fc00::/7)
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
  // IPv4-mapped IPv6 (::ffff:192.0.2.128)
  if (normalized.includes('::ffff:')) {
    const ipv4Part = normalized.split('::ffff:')[1];
    if (ipv4Part && net.isIPv4(ipv4Part)) {
      return isPrivateOrReservedIp(ipv4Part);
    }
    return true;
  }

  return false;
}

const MAX_HTML_BYTES = 1024 * 1024; // 1 MB limit
const TIMEOUT_MS = 3000; // 3 seconds timeout

/**
 * Server-side link preview fetcher with full SSRF protection.
 * Enforces http/https, resolves DNS to verify non-private IPs,
 * limits body to 1 MB, and aborts after 3 seconds.
 */
export async function fetchLinkPreview(rawUrl: string): Promise<LinkPreview> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid URL');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Protocol not supported (http or https required)');
  }

  const hostname = parsed.hostname;

  // Resolve hostname IPs and check for private / loopback addresses
  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new Error(`SSRF: IP ${hostname} is private or reserved`);
    }
  } else {
    try {
      const records = await dns.lookup(hostname, { all: true });
      if (!records || records.length === 0) {
        throw new Error(`Cannot resolve hostname: ${hostname}`);
      }
      for (const rec of records) {
        if (isPrivateOrReservedIp(rec.address)) {
          throw new Error(`SSRF: Hostname ${hostname} resolves to private/reserved IP ${rec.address}`);
        }
      }
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('SSRF:')) throw err;
      throw new Error(`DNS resolution failed for ${hostname}`, { cause: err });
    }
  }

  const res = await fetch(parsed.toString(), {
    headers: {
      'User-Agent': 'OneBridge-Bot/1.0 (+https://onebridgecard.com)',
      Accept: 'text/html,application/xhtml+xml',
    },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new Error(`HTTP error ${res.status}`);
  }

  // Stream or read with 1 MB limit
  const reader = res.body?.getReader();
  let receivedBytes = 0;
  const chunks: Uint8Array[] = [];

  if (reader) {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        receivedBytes += value.length;
        if (receivedBytes > MAX_HTML_BYTES) {
          chunks.push(value.subarray(0, MAX_HTML_BYTES - (receivedBytes - value.length)));
          reader.cancel().catch(() => undefined);
          break;
        }
        chunks.push(value);
      }
    }
  }

  const totalBuffer = Buffer.concat(chunks);
  const html = totalBuffer.toString('utf-8');

  // Parse OpenGraph and Meta tags
  const extractMeta = (prop: string): string | undefined => {
    // Matches property="og:..." content="..." or name="..." content="..."
    const p1 = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']+)["']`, 'i');
    const m1 = p1.exec(html);
    if (m1 && m1[1]) return m1[1].trim();

    const p2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${prop}["']`, 'i');
    const m2 = p2.exec(html);
    if (m2 && m2[1]) return m2[1].trim();

    return undefined;
  };

  const titleMatch = /<title[^>]*>([^<]+)<\/title>/i.exec(html);
  const tagTitle = titleMatch ? titleMatch[1].trim() : undefined;

  const title = extractMeta('og:title') || tagTitle;
  const description = extractMeta('og:description') || extractMeta('description');
  const image = extractMeta('og:image');
  const siteName = extractMeta('og:site_name');

  return {
    url: extractMeta('og:url') || rawUrl,
    title,
    description,
    image,
    siteName,
  };
}
