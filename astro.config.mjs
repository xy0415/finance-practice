import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
export default defineConfig({site:'https://xy0415.github.io',base:'/finance-practice',integrations:[react()],vite:{plugins:[tailwindcss()]}});
