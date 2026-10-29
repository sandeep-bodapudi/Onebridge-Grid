/**
 * F25: Admin Ops Console (port 3004, basePath: '/ops').
 * Dedicated ops console for KYB verification, NFC fulfilment, moderation queue, tenant directory.
 *
 * @type {import('next').NextConfig}
 */
const nextConfig = {
  reactStrictMode: true,
  basePath: '/ops',
};

export default nextConfig;
