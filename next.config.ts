import type { NextConfig } from 'next';
const config: NextConfig = {
  poweredByHeader: false,
  async redirects() {
    return ['/demos', '/topics'].map((source) => ({
      source,
      destination: '/',
      permanent: false,
    }));
  },
};
export default config;
