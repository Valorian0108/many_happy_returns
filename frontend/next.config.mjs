/** @type {import('next').NextConfig} */
const nextConfig = {
  webpack: (config) => {
    // wagmi's Base Account connector optionally imports x402 payment modules.
    // We never use x402 payments, so stub the whole optional scope out.
    config.resolve.alias["@x402"] = false;
    return config;
  },
};

export default nextConfig;
