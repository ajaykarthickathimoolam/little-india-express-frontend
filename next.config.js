/** @type {import('next').NextConfig} */
const nextConfig = {
  // API proxy lives in src/app/api/backend/[...path]/route.ts
  // so BACKEND_URL is read at runtime (not only at build time).
};

module.exports = nextConfig;
