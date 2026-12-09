/** @type {import('next').NextConfig} */
const nextConfig = {
  generateBuildId: async () => {
    return process.env.VERCEL_DEPLOYMENT_ID || Date.now().toString();
  },
  // The Hackathon opening deck is read from disk by its stage route.
  outputFileTracingIncludes: {
    "/stage-76803f8f95/hackathon": ["./stage-decks/**/*"],
  },
  // basePath: '/c24-website',
  // assetPrefix: '/c24-website',
};

export default nextConfig;
