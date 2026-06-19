/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: {
    // Suppress img element warnings — we use arbitrary external URLs for OG images/favicons
    ignoreDuringBuilds: false,
  },
};

export default nextConfig;
