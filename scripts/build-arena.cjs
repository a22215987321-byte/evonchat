const fs = require('node:fs');
const path = require('node:path');

// The imported arena keeps its own pinned Three.js 0.170.0 bundle. Never
// resolve the main application's different Three version by accident.
const args = process.argv.slice(2);
const moduleArgument = args.indexOf('--modules');
const modules = process.env.EVONCHAT_ARENA_MODULES || (moduleArgument >= 0 ? args[moduleArgument + 1] : '');
if (!modules) throw new Error('Provide --modules <arena node_modules> or EVONCHAT_ARENA_MODULES.');
const moduleRoot = path.resolve(modules);
const threePackage = JSON.parse(fs.readFileSync(path.join(moduleRoot, 'three/package.json'), 'utf8'));
const esbuildPackage = JSON.parse(fs.readFileSync(path.join(moduleRoot, 'esbuild/package.json'), 'utf8'));
if (threePackage.version !== '0.170.0' || esbuildPackage.version !== '0.24.0') throw new Error('Expected Three.js 0.170.0 and esbuild 0.24.0.');
const { build } = require(path.join(moduleRoot, 'esbuild/lib/main.js'));
const root = path.resolve(__dirname, '..');
build({
  entryPoints: [path.join(root, 'assets/arena/app.js')],
  outfile: path.join(root, 'public/games/floating-arena-v1/app.bundle.js'),
  nodePaths: [moduleRoot],
  plugins: [{
    name: 'arena-three-170',
    setup(builder) {
      builder.onResolve({ filter: /^three(?:\/|$)/ }, ({ path: specifier }) => {
        if (specifier === 'three') return { path: path.join(moduleRoot, 'three/build/three.module.js') };
        if (specifier.startsWith('three/addons/')) return { path: path.join(moduleRoot, 'three/examples/jsm', specifier.slice('three/addons/'.length)) };
        throw new Error(`Unsupported arena Three import: ${specifier}`);
      });
    },
  }],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  minify: true,
  sourcemap: false,
  legalComments: 'inline',
}).then(() => console.log('Built floating-arena-v1 with Three.js 0.170.0')).catch(error => { console.error(error); process.exitCode = 1; });
