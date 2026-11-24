/**
 * Hosted prototype (D-DEMO-HOSTING): when API_PROXY_TARGET is set, the admin
 * app proxies /svc/<service>/* to the single demo API service, so the browser
 * only ever talks to this origin and the httpOnly refresh cookie stays
 * first-party. Locally (pnpm dev) the app calls the services on :4001-4003.
 *
 * @type {import('next').NextConfig}
 */
const nextConfig = {
  reactStrictMode: true,
  webpack: (config, { isServer, webpack }) => {
    if (!isServer) {
      config.plugins.push(
        new webpack.NormalModuleReplacementPlugin(/^node:/, (resource) => {
          resource.request = resource.request.replace(/^node:/, '');
        })
      );
      config.resolve.fallback = {
        ...config.resolve.fallback,
        net: false,
        tls: false,
        fs: false,
        child_process: false,
        'fs/promises': false,
        dns: false,
        'dns/promises': false,
        crypto: false,
        'timers/promises': false,
        async_hooks: false,
        os: false,
        http: false,
        https: false,
        stream: false,
        zlib: false,
        path: false,
      };
    }
    return config;
  },
  async rewrites() {
    const target = process.env.API_PROXY_TARGET;
    if (!target) return [];
    const base = target.replace(/\/+$/, '');
    return ['identity', 'organization', 'cards', 'profiles', 'social', 'search', 'messaging'].map((service) => ({
      source: `/svc/${service}/:path*`,
      destination: `${base}/${service}/:path*`,
    }));
  },
};

export default nextConfig;
