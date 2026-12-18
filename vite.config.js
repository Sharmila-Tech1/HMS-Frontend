import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';

const resolveProxyTarget = (apiBaseUrl) => {
    const raw = (apiBaseUrl || '').trim();
    if (/^https?:\/\//i.test(raw)) {
        try {
            return new URL(raw).origin;
        } catch {
            // Fall through to default backend
        }
    }
    return 'https://hospitalmanagement-backend-pp87.onrender.com';
};

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), '');
    const proxyTarget = resolveProxyTarget(env.VITE_API_BASE_URL);

    return {
        server: {
            host: true,
            port: 5173,
            proxy: {
                '/api': {
                    target: proxyTarget,
                    changeOrigin: true,
                    secure: false,
                },
                '/uploads': {
                    target: proxyTarget,
                    changeOrigin: true,
                    secure: false,
                },
            },
        },
        plugins: [react(), tailwindcss()],
        resolve: {
            alias: {
                '@': fileURLToPath(new URL('./src', import.meta.url)),
            },
        },
        build: {
            chunkSizeWarningLimit: 600,
            rollupOptions: {
                output: {
                    manualChunks(id) {
                        if (id.includes('node_modules/three')) {
                            return 'vendor-three';
                        }
                        if (id.includes('node_modules/framer-motion')) {
                            return 'vendor-motion';
                        }
                        if (id.includes('node_modules/lucide-react')) {
                            return 'vendor-icons';
                        }
                        if (id.includes('node_modules/react') ||
                            id.includes('node_modules/react-dom') ||
                            id.includes('node_modules/react-router-dom') ||
                            id.includes('node_modules/zustand')) {
                            return 'vendor-react-core';
                        }
                    },
                },
            },
        },
    };
});
