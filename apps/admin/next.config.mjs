/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@hkdn/contracts'],
  // This app is always served below /admin through the API gateway. Keep the
  // prefix in the Next build itself so direct requests and generated links
  // resolve to the same route in the production container.
  basePath: '/admin',
};

export default nextConfig;
