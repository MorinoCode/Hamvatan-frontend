module.exports = {
  ci: {
    collect: {
      numberOfRuns: 3,
      startServerCommand: 'npm run preview',
      url: [
        'http://localhost:4173/',
        'http://localhost:4173/news',
        'http://localhost:4173/jobs',
        'http://localhost:4173/classifieds',
        'http://localhost:4173/businesses',
        'http://localhost:4173/login',
        'http://localhost:4173/signup',
      ],
      settings: {
        preset: 'desktop',
        staticDistDir: './dist',
        headful: false,
      },
    },
    assert: {
      assertions: {
        'categories:performance': ['error', { minScore: 0.9 }],
        'categories:accessibility': ['error', { minScore: 0.9 }],
        'categories:best-practices': ['error', { minScore: 0.9 }],
        'categories:seo': ['error', { minScore: 0.9 }],
        'largest-contentful-paint': ['error', { maxNumericValue: 2500 }],
        'cumulative-layout-shift': ['error', { maxNumericValue: 0.1 }],
        'interaction-to-next-paint': ['error', { maxNumericValue: 200 }],
        'first-contentful-paint': ['error', { maxNumericValue: 1800 }],
        'time-to-first-byte': ['error', { maxNumericValue: 800 }],
        'total-byte-weight': ['error', { maxNumericValue: 1000000 }],
        'third-party-summary': ['warn', { maxNumericValue: 50000 }],
        'redirects': ['error', { maxNumericValue: 0 }],
        'server-response-time': ['error', { maxNumericValue: 200 }],
        'render-blocking-resources': ['error', { maxNumericValue: 500 }],
        'uses-long-cache-ttl': ['warn', { maxNumericValue: 0 }],
        'efficient-encoding-images': ['warn', { maxNumericValue: 0 }],
        'uses-responsive-images': ['warn', { maxNumericValue: 0 }],
        'unused-javascript': ['warn', { maxNumericValue: 100000 }],
        'unused-css-rules': ['warn', { maxNumericValue: 50000 }],
      },
    },
    upload: {
      target: 'temporary-public-storage',
    },
    server: {
      command: 'npx lhci-server',
      port: 9001,
    },
  },
}