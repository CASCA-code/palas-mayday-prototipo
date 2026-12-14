#!/bin/sh
# Copia el laboratorio web a www/ con la estructura que esperan sus rutas relativas (../compartido, ../vendor).
set -e
cd "$(dirname "$0")"
rm -rf www && mkdir -p www
cp -R ../palas-lab www/palas-lab
cp -R ../compartido www/compartido
mkdir -p www/vendor && cp -R ../vendor/supabase ../vendor/fsrs www/vendor/
mkdir -p www/vendor/whisper && cp ../vendor/whisper/*.js ../vendor/whisper/*.mjs ../vendor/whisper/*.wasm ../vendor/whisper/LICENSE* www/vendor/whisper/ 2>/dev/null || true
cat > www/index.html <<'EOF'
<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=palas-lab/index.html"><title>PALAS Lab</title>
EOF
echo "www listo"
