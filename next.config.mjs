/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Lets a phone on the same Wi-Fi use the dev server (http://<Mac's IP>:3003).
  // Add more with DEV_ORIGINS=192.168.1.20,192.168.1.21 in .env.local. Dev mode only.
  allowedDevOrigins: ["192.168.100.51", ...(process.env.DEV_ORIGINS?.split(",").filter(Boolean) ?? [])],
};
export default nextConfig;
