import fs from 'fs';
const pkg = JSON.parse(fs.readFileSync('C:\\IHUI-AI\\package.json', 'utf8'));
console.log('dependencies:', Object.keys(pkg.dependencies || {}).length);
console.log('devDependencies:', Object.keys(pkg.devDependencies || {}).length);