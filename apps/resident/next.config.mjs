/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@hkdn/contracts'],
  basePath: process.env.NEXT_BASE_PATH || '',
};

export default nextConfig;
