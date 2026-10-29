import { describe, it, expect } from 'vitest';
import { isPrivateOrReservedIp, fetchLinkPreview } from '../src/link-preview.js';

describe('SSRF Protection: isPrivateOrReservedIp', () => {
  it('blocks loopback IP addresses (127.0.0.0/8, ::1)', () => {
    expect(isPrivateOrReservedIp('127.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('127.0.0.254')).toBe(true);
    expect(isPrivateOrReservedIp('::1')).toBe(true);
  });

  it('blocks private IPv4 ranges (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16)', () => {
    expect(isPrivateOrReservedIp('10.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('10.255.255.255')).toBe(true);
    expect(isPrivateOrReservedIp('172.16.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('172.31.255.255')).toBe(true);
    expect(isPrivateOrReservedIp('172.15.0.1')).toBe(false); // Public
    expect(isPrivateOrReservedIp('172.32.0.1')).toBe(false); // Public
    expect(isPrivateOrReservedIp('192.168.1.1')).toBe(true);
    expect(isPrivateOrReservedIp('192.168.0.254')).toBe(true);
  });

  it('blocks cloud metadata service (169.254.169.254) and link-local', () => {
    expect(isPrivateOrReservedIp('169.254.169.254')).toBe(true);
    expect(isPrivateOrReservedIp('169.254.1.1')).toBe(true);
  });

  it('blocks broadcast, multicast, and 0.0.0.0/8', () => {
    expect(isPrivateOrReservedIp('0.0.0.0')).toBe(true);
    expect(isPrivateOrReservedIp('224.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('255.255.255.255')).toBe(true);
  });

  it('blocks private IPv6 ranges (fe80::, fc00::, ::ffff:127.0.0.1)', () => {
    expect(isPrivateOrReservedIp('fe80::1')).toBe(true);
    expect(isPrivateOrReservedIp('fc00::1')).toBe(true);
    expect(isPrivateOrReservedIp('fd00::1')).toBe(true);
    expect(isPrivateOrReservedIp('::ffff:127.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('::ffff:10.0.0.1')).toBe(true);
  });

  it('allows public IPv4 and IPv6 addresses', () => {
    expect(isPrivateOrReservedIp('8.8.8.8')).toBe(false); // Google DNS
    expect(isPrivateOrReservedIp('1.1.1.1')).toBe(false); // Cloudflare DNS
    expect(isPrivateOrReservedIp('93.184.216.34')).toBe(false); // example.com
    expect(isPrivateOrReservedIp('2606:4700:4700::1111')).toBe(false);
  });
});

describe('fetchLinkPreview', () => {
  it('rejects invalid or non-http protocols', async () => {
    await expect(fetchLinkPreview('not-a-url')).rejects.toThrow('Invalid URL');
    await expect(fetchLinkPreview('ftp://example.com')).rejects.toThrow('Protocol not supported');
    await expect(fetchLinkPreview('file:///etc/passwd')).rejects.toThrow('Protocol not supported');
    await expect(fetchLinkPreview('javascript:alert(1)')).rejects.toThrow('Protocol not supported');
  });

  it('rejects requests directed at private IP addresses directly', async () => {
    await expect(fetchLinkPreview('http://127.0.0.1:8080')).rejects.toThrow(/SSRF/);
    await expect(fetchLinkPreview('http://169.254.169.254/latest/meta-data')).rejects.toThrow(/SSRF/);
    await expect(fetchLinkPreview('http://10.0.0.5/admin')).rejects.toThrow(/SSRF/);
    await expect(fetchLinkPreview('http://192.168.1.1/router')).rejects.toThrow(/SSRF/);
  });

  it('rejects localhost hostnames', async () => {
    await expect(fetchLinkPreview('http://localhost:3000')).rejects.toThrow(/SSRF/);
  });
});
