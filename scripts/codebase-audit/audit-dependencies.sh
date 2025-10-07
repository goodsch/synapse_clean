#!/bin/bash
# Dependency Audit - Find unused dependencies and version conflicts

PROJECT_ROOT="/home/chris/dev/projects/claude/synapse"

echo "📦 Dependency Analysis"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# Find all package.json files
echo ""
echo "Package.json locations:"
find "$PROJECT_ROOT" -name "package.json" -not -path "*/node_modules/*"

# Analyze main package.json
MAIN_PKG="$PROJECT_ROOT/package.json"
if [ -f "$MAIN_PKG" ]; then
  echo ""
  echo "Main package.json analysis:"

  # Count dependencies
  deps=$(node -e "const pkg = require('$MAIN_PKG'); console.log(Object.keys(pkg.dependencies || {}).length)")
  devDeps=$(node -e "const pkg = require('$MAIN_PKG'); console.log(Object.keys(pkg.devDependencies || {}).length)")

  echo "  Dependencies: $deps"
  echo "  DevDependencies: $devDeps"
  echo "  Total: $((deps + devDeps))"

  # Check for common unused dependencies
  echo ""
  echo "Potentially unused dependencies (not imported):"
  node -e "
    const fs = require('fs');
    const pkg = require('$MAIN_PKG');
    const allDeps = {...(pkg.dependencies || {}), ...(pkg.devDependencies || {})};

    Object.keys(allDeps).forEach(dep => {
      // Skip common build tools
      if (['nodemon', 'eslint', 'jest', 'babel', 'webpack', 'vite'].some(tool => dep.includes(tool))) return;

      // Search for imports
      const { execSync } = require('child_process');
      try {
        const result = execSync(\`grep -r \"require.*\${dep}\\|from.*\${dep}\\|import.*\${dep}\" $PROJECT_ROOT/src 2>/dev/null || true\`).toString();
        if (!result.trim()) {
          console.log(\`  - \${dep}\`);
        }
      } catch (e) {}
    });
  "
fi

# Check for Python dependencies
if [ -f "$PROJECT_ROOT/requirements.txt" ]; then
  echo ""
  echo "Python requirements.txt found:"
  wc -l "$PROJECT_ROOT/requirements.txt"
fi

if [ -f "$PROJECT_ROOT/Pipfile" ]; then
  echo ""
  echo "Pipfile found (Python dependencies)"
fi

# Check for duplicate dependencies across package.json files
echo ""
echo "Dependency version conflicts:"
find "$PROJECT_ROOT" -name "package.json" -not -path "*/node_modules/*" -exec node -e "
  const fs = require('fs');
  const files = process.argv.slice(1);
  const deps = new Map();

  files.forEach(file => {
    try {
      const pkg = JSON.parse(fs.readFileSync(file, 'utf8'));
      const allDeps = {...(pkg.dependencies || {}), ...(pkg.devDependencies || {})};

      Object.entries(allDeps).forEach(([name, version]) => {
        if (!deps.has(name)) {
          deps.set(name, []);
        }
        deps.get(name).push({file, version});
      });
    } catch (e) {}
  });

  // Find conflicts
  deps.forEach((locations, dep) => {
    if (locations.length > 1) {
      const versions = [...new Set(locations.map(l => l.version))];
      if (versions.length > 1) {
        console.log(\`\${dep}: \${versions.join(' vs ')}\`);
        locations.forEach(l => console.log(\`  - \${l.file}: \${l.version}\`));
      }
    }
  });
" {} +

echo ""
echo "✅ Dependency Analysis Complete"
