#!/usr/bin/env bash
# Exit immediately if a command exits with a non-zero status
set -o errexit

echo "==> [1/2] Building Hadescore LMS Backend (NestJS)..."
cd backend
npm install
npm run build
cd ..

echo "==> [2/2] Building Hadescore LMS Frontend (Next.js)..."
cd frontend
npm install
npm run build
cd ..

echo "==> Hadescore LMS build completed successfully!"
