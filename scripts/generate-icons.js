#!/usr/bin/env node
// Run: node scripts/generate-icons.js
// Generates simple placeholder icons. Replace with real icons before publishing.

const fs = require('fs')
const path = require('path')

const iconsDir = path.join(__dirname, '../public/icons')
if (!fs.existsSync(iconsDir)) fs.mkdirSync(iconsDir, { recursive: true })

function svgIcon(size) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${size * 0.18}" fill="#0a0a0f"/>
  <defs>
    <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#6c63ff"/>
      <stop offset="100%" stop-color="#a855f7"/>
    </linearGradient>
  </defs>
  <rect x="${size*0.12}" y="${size*0.12}" width="${size*0.76}" height="${size*0.76}" rx="${size*0.12}" fill="url(#g)"/>
  <text x="50%" y="58%" font-family="Arial Black, sans-serif" font-size="${size*0.42}" font-weight="900" fill="white" text-anchor="middle" dominant-baseline="middle">A</text>
</svg>`
}

const sizes = [32, 180, 192, 512]
sizes.forEach(size => {
  fs.writeFileSync(path.join(iconsDir, `icon-${size}.svg`), svgIcon(size))
  console.log(`Created icon-${size}.svg`)
})

console.log('\nNote: Convert SVGs to PNG before deploying.')
console.log('Use: https://cloudconvert.com/svg-to-png or sharp/canvas in Node')
console.log('\nFor quick testing, rename any icon-192.svg to icon-192.png')
